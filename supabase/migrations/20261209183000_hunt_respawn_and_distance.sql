-- Death starts the existing 45-second cooldown at the defeat tile. Move only
-- after cooldown so legacy and timed combat can settle victory at that tile.
alter table tinymist.hunts add column respawn_pending boolean not null default false;
update tinymist.hunts set respawn_pending=true,next_step=returns_at where x is not null and returns_at>now();

create function tinymist.mob_level_at(tx int,ty int) returns int
language sql immutable strict set search_path = '' as $$
 select least(20,1+greatest(0,floor((sqrt(tx::float8*tx+ty::float8*ty)-10)/10)::int))
$$;

-- Rebalance untouched living creatures now, without changing any active fight.
update tinymist.hunts h set level=tinymist.mob_level_at(h.x,h.y),
  hp=6+3*tinymist.mob_level_at(h.x,h.y),max_hp=6+3*tinymist.mob_level_at(h.x,h.y)
where h.x is not null and not h.respawn_pending and h.hp=h.max_hp
  and h.next_step<=clock_timestamp()+interval '8 seconds'
  and h.level<>tinymist.mob_level_at(h.x,h.y)
  and not exists(select from tinymist.encounters e
    where (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
      and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes');

create function tinymist.mark_hunt_respawn() returns trigger
language plpgsql set search_path = '' as $$
begin
 if new.returns_at>old.returns_at and new.returns_at>clock_timestamp() and new.hp=new.max_hp then
   new.respawn_pending:=true;
   new.next_step:=new.returns_at;
 end if;
 return new;
end $$;

create trigger mark_hunt_respawn before update of returns_at on tinymist.hunts
for each row execute function tinymist.mark_hunt_respawn();

create function tinymist.hunt_spawn_open(tx int,ty int) returns boolean
language sql stable strict set search_path = '' as $$
 select tx between -1000000 and 1000000 and ty between -1000000 and 1000000
   and not tinymist.terrain_protected(tx,ty)
   and tinymist.height_at(tx,ty)>0
   and tinymist.walkable(tx,ty,tinymist.height_at(tx,ty))
   and not exists(select from tinymist.hunts h where (h.x,h.y)=(tx,ty))
   and not exists(select from tinymist.players p where (p.x,p.y)=(tx,ty) and p.seen>now()-interval '30 seconds')
   and not exists(select from tinymist.bags b where (b.x,b.y)=(tx,ty))
   and coalesce((select t.prop is null and not t.built and cardinality(t.placed)=0
     from tinymist.tiles t where (t.x,t.y)=(tx,ty)),(tinymist.natural_tile(tx,ty)).prop is null)
   and exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
     where tx+d.dx between -1000000 and 1000000 and ty+d.dy between -1000000 and 1000000
       and tinymist.walkable(tx+d.dx,ty+d.dy,tinymist.height_at(tx,ty)))
$$;

create or replace function tinymist.mob_at(tx integer,ty integer) returns boolean
language sql stable strict set search_path = '' as $$
  select exists (
    select from tinymist.hunts h where (h.x,h.y)=(tx,ty)
      and h.returns_at<=now() and not h.respawn_pending
      and not exists (select from tinymist.tiles t where (t.x,t.y)=(tx,ty)
        and (t.built or cardinality(t.placed)>0 or tinymist.water(tx,ty)))
      and not exists (select from tinymist.players p where (p.x,p.y)=(tx,ty) and p.seen>now()-interval '30 seconds')
      and not exists (select from tinymist.bags b where (b.x,b.y)=(tx,ty))
  )
$$;

create or replace function tinymist.populate_hunts(px integer,py integer) returns void
language plpgsql set search_path = '' as $$
declare r record; cell record; sx int; sy int; lvl int; spawn_found boolean;
begin
  for r in
    select rx,ry
      from generate_series(floor((px-18)/12.0)::int,floor((px+18)/12.0)::int) rx
      cross join generate_series(floor((py-18)/12.0)::int,floor((py+18)/12.0)::int) ry
      where not exists (select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
      order by rx,ry
  loop
    spawn_found:=false;
    for cell in
      select x,y from generate_series(r.rx*12,r.rx*12+11) x
      cross join generate_series(r.ry*12,r.ry*12+11) y
      order by tinymist.hash(x,y,733)
    loop
      sx:=cell.x; sy:=cell.y;
      if not tinymist.hunt_spawn_open(sx,sy) or not pg_try_advisory_xact_lock(sx,sy) then continue; end if;
      if not tinymist.hunt_spawn_open(sx,sy) then continue; end if;
      lvl:=tinymist.mob_level_at(sx,sy);
      insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp)
        values (r.rx,r.ry,sx,sy,floor(tinymist.hash(r.rx,r.ry,627)*5)::int,lvl,6+lvl*3,6+lvl*3)
        on conflict (region_x,region_y) do nothing;
      spawn_found:=true;
      exit;
    end loop;
    if not spawn_found then
      -- A lake or built-up region need not be scanned again on each poll.
      insert into tinymist.hunts(region_x,region_y,species,level,hp,max_hp,next_step,respawn_pending)
        values(r.rx,r.ry,floor(tinymist.hash(r.rx,r.ry,627)*5)::int,1,9,9,clock_timestamp()+interval '60 seconds',true)
        on conflict (region_x,region_y) do nothing;
    end if;
  end loop;
end $$;

create function tinymist.respawn_hunts(px int,py int) returns void
language plpgsql set search_path = '' as $$
declare h tinymist.hunts; cell record; lvl int; stamp timestamptz:=clock_timestamp();
begin
 for h in
   select * from tinymist.hunts q
   where q.respawn_pending and q.returns_at<=stamp and q.next_step<=stamp
     and q.region_x between floor((px-18)/12.0)::int and floor((px+18)/12.0)::int
     and q.region_y between floor((py-18)/12.0)::int and floor((py+18)/12.0)::int
   order by q.region_x,q.region_y for update skip locked
 loop
   -- Keep the region and prefer the previous habitat, but never reuse the
   -- defeat tile. A blocked region retries later instead of spawning illegally.
   update tinymist.hunts set next_step=stamp+case when h.x is null then interval '60 seconds' else interval '5 seconds' end
     where (region_x,region_y)=(h.region_x,h.region_y);
   for cell in
     select cx,cy from generate_series(h.region_x*12,h.region_x*12+11) cx
       cross join generate_series(h.region_y*12,h.region_y*12+11) cy
     where h.x is null or (cx,cy)<>(h.x,h.y)
     order by case when abs(cx-h.spawn_x)+abs(cy-h.spawn_y)<=5 then 0 else 1 end,random()
   loop
     if not tinymist.hunt_spawn_open(cell.cx,cell.cy) or not pg_try_advisory_xact_lock(cell.cx,cell.cy) then continue; end if;
     if not tinymist.hunt_spawn_open(cell.cx,cell.cy) then continue; end if;
     lvl:=tinymist.mob_level_at(cell.cx,cell.cy);
     update tinymist.hunts set x=cell.cx,y=cell.cy,spawn_x=cell.cx,spawn_y=cell.cy,
       level=lvl,hp=6+lvl*3,max_hp=6+lvl*3,next_move=null,steps='[]',
       respawn_pending=false,next_step=stamp+interval '3 seconds'+random()*interval '3 seconds'
       where (region_x,region_y)=(h.region_x,h.region_y);
     exit;
   end loop;
 end loop;
end $$;

create or replace function tinymist.nearby_mobs(px int,py int) returns jsonb
language plpgsql set search_path = '' as $$
declare nearby jsonb;
begin
  perform tinymist.populate_hunts(px,py);
  perform tinymist.respawn_hunts(px,py);
  perform tinymist.roam_hunts(px,py);
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind','mob','id',tinymist.mob_id(h.region_x,h.region_y),'steps',h.steps,
    'x',h.x,'y',h.y,'name',s.name,'color',s.color,'drop',s.resource,
    'level',h.level,'hp',h.hp,'maxHp',h.max_hp,
    'str',h.level+2,'spd',h.level+2,'def',h.level+2
  ) order by h.region_x,h.region_y),'[]') into nearby
  from tinymist.hunts h cross join lateral tinymist.hunt_species(h.species) s
  where h.x between px-18 and px+18 and h.y between py-18 and py+18 and tinymist.mob_at(h.x,h.y);
  return nearby;
end $$;

revoke all on function tinymist.mob_level_at(int,int),tinymist.mark_hunt_respawn(),
  tinymist.hunt_spawn_open(int,int),tinymist.respawn_hunts(int,int) from public,anon,authenticated;
