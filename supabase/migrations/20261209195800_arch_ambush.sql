-- Natural Horned Arches can start one immediate encounter after a successful harvest.
-- Event hunts use IDs outside the ordinary 12x12 regional ID space.
alter table tinymist.encounters add column ambush_region_x integer;
create sequence tinymist.arch_hunt_id as integer start with 1000001;
revoke all on sequence tinymist.arch_hunt_id from public,anon,authenticated;

create function tinymist.arch_ambush(p tinymist.players,tx int,ty int,roll float8) returns text
language plpgsql set search_path = '' as $$
declare cell record; rx int; ry int; lvl int; hp int; stamp timestamptz:=clock_timestamp();
begin
 if roll is null or roll<0 or roll>=.20 or tinymist.safe(p.x,p.y) or
    greatest(abs(p.x-tx),abs(p.y-ty))>1 or tinymist.encounter_active(p.id) or tinymist.duel_active(p.id)
    or not exists(select from tinymist.tiles t where (t.x,t.y)=(tx,ty) and t.prop='arch'
          and not t.built and t.cooldown>stamp) then return null; end if;
 if exists(select from tinymist.hunts h join tinymist.encounters e
      on (e.ambush_region_x,e.region_y)=(h.region_x,h.region_y)
      where h.region_x>=1000001 and (h.spawn_x,h.spawn_y)=(tx,ty)
        and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes') then return null; end if;
 for cell in
   select p.x+dx x,p.y+dy y from generate_series(-1,1) dx cross join generate_series(-1,1) dy
   where (dx,dy)<>(0,0) and greatest(abs(p.x+dx-tx),abs(p.y+dy-ty))<=1
   order by abs(p.x+dx-tx)+abs(p.y+dy-ty),abs(dx)+abs(dy),dx,dy
 loop
   if tinymist.safe(cell.x,cell.y) or not tinymist.walkable(cell.x,cell.y,tinymist.height_at(p.x,p.y))
     or (cell.x<>p.x and cell.y<>p.y and
        (not tinymist.walkable(cell.x,p.y,tinymist.height_at(p.x,p.y)) or
         not tinymist.walkable(p.x,cell.y,tinymist.height_at(p.x,p.y))))
     or not pg_try_advisory_xact_lock(cell.x,cell.y) then continue; end if;
   if exists(select from tinymist.hunts h where (h.x,h.y)=(cell.x,cell.y))
     or exists(select from tinymist.players q where (q.x,q.y)=(cell.x,cell.y) and q.seen>stamp-interval '30 seconds')
     or exists(select from tinymist.bags q where (q.x,q.y)=(cell.x,cell.y))
     or exists(select from tinymist.tiles t where (t.x,t.y)=(cell.x,cell.y) and (t.built or cardinality(t.placed)>0))
     or ((cell.x,cell.y)<>(tx,ty) and coalesce((select t.prop from tinymist.tiles t where (t.x,t.y)=(cell.x,cell.y)),
          (tinymist.natural_tile(cell.x,cell.y)).prop) is not null) then continue; end if;
   rx:=nextval('tinymist.arch_hunt_id'); ry:=floor(cell.y/12.0)::int;
   lvl:=greatest(2,tinymist.mob_level_at(cell.x,cell.y)); hp:=tinymist.hunt_spawn_hp(7,lvl);
   insert into tinymist.hunts(region_x,region_y,x,y,spawn_x,spawn_y,species,level,hp,max_hp,next_step,returns_at)
      values(rx,ry,cell.x,cell.y,tx,ty,7,lvl,hp,hp,'infinity',statement_timestamp());
   delete from tinymist.encounters where player_id=p.id;
   insert into tinymist.encounters(player_id,x,y,generation,enemy_move,ambush_region_x)
      values(p.id,cell.x,cell.y,statement_timestamp(),'rock',rx);
   return 'Из Рогатой арки выскочил Шелестень!';
 end loop;
 return null;
end
$$;

create function tinymist.cleanup_arch_ambushes(px int,py int) returns void
language plpgsql set search_path = '' as $$
begin
 update tinymist.hunts h set x=null,y=null,respawn_pending=true
 where h.region_x>=1000001 and h.x is not null
   and h.spawn_x between px-20 and px+20 and h.spawn_y between py-20 and py+20
   and not exists(select from tinymist.encounters e where (e.ambush_region_x,e.region_y)=(h.region_x,h.region_y)
     and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes');
 delete from tinymist.hunts h
 where h.region_x>=1000001 and h.x is null
   and h.spawn_x between px-20 and px+20 and h.spawn_y between py-20 and py+20
   and not exists(select from tinymist.encounters e where (e.ambush_region_x,e.region_y)=(h.region_x,h.region_y)
     and e.deadline>statement_timestamp()-interval '4 minutes');
end
$$;

do $arch$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.world(text,jsonb,uuid)',
    $s$p:=tinymist.terrain_action(p,p_action,(p_args->>'x')::int,(p_args->>'y')::int,p_args->>'id');$s$,
    $s$p:=tinymist.terrain_action(p,p_action,(p_args->>'x')::int,(p_args->>'y')::int,p_args->>'id');
   if p_action='harvest' then
     msg:=tinymist.arch_ambush(p,(p_args->>'x')::int,(p_args->>'y')::int,random());
   end if;$s$),
  ('tinymist.nearby_mobs(integer,integer)',
    $s$perform tinymist.populate_hunts(px,py);$s$,
    $s$perform tinymist.cleanup_arch_ambushes(px,py);
  perform tinymist.populate_hunts(px,py);$s$),
  ('tinymist.encounter_snapshot(uuid)',
    $s$(h.region_x,h.region_y)=(e.region_x,e.region_y)$s$,
    $s$(h.region_x,h.region_y)=(coalesce(e.ambush_region_x,e.region_x),e.region_y)$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
    $s$(e.region_x,e.region_y) for update;$s$,
    $s$(coalesce(e.ambush_region_x,e.region_x),e.region_y) for update;$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
    $s$h:=tinymist.lock_hunt_target(tx,ty);$s$,
    $s$select q.* into h from tinymist.encounters e join tinymist.hunts q
    on (q.region_x,q.region_y)=(e.ambush_region_x,e.region_y)
    where e.player_id=p.id and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes'
      and (q.x,q.y)=(tx,ty) and q.returns_at=e.generation for update of q;
  if not found then h:=tinymist.lock_hunt_target(tx,ty); end if;$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
    $s$(e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)$s$,
    $s$(coalesce(e.ambush_region_x,e.region_x),e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
    raise exception 'Unexpected ambush function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$arch$;

revoke all on function tinymist.arch_ambush(tinymist.players,int,int,float8),tinymist.cleanup_arch_ambushes(int,int)
 from public,anon,authenticated;
