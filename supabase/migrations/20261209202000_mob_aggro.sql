-- Hostile hunts pursue present players and start ordinary PvE at contact.
alter table tinymist.hunts
  add column aggro_target uuid,
  add column aggro_until timestamptz not null default '-infinity';

create function tinymist.mob_aggro_profile(mob_level int,player_level int,marked boolean,
 out radius int,out step_ms int)
returns record language sql immutable strict set search_path = '' as $$
 select case when mob_level-player_level<=-4 then 0
   else (case when mob_level<player_level then 2 when mob_level-player_level<=2 then 4 else 6 end)
        +case when marked then 1 else 0 end end,
   case when mob_level<player_level then 2400 when mob_level-player_level<=2 then 1650 else 900 end
$$;

create function tinymist.tick_mob_aggro(p tinymist.players) returns text
language plpgsql set search_path = '' as $$
declare
 h tinymist.hunts; dest record; origin_height int; player_height int;
 stamp timestamptz:=clock_timestamp(); mark bigint; cadence interval; result_text text;
begin
 -- The world RPC already holds the player's row lock. Never lock another
 -- player here; hunts and tiles are only taken with SKIP LOCKED / try-lock.
 if p.hp<=0 or tinymist.safe(p.x,p.y) or tinymist.encounter_active(p.id)
    or tinymist.duel_active(p.id) or tinymist.trade_snapshot(p.id)->>'status'='open'
    or exists(select from tinymist.encounters e where e.player_id=p.id
             and e.result is not null and e.deadline>stamp-interval '8 seconds')
    or exists(select from tinymist.duels e where p.id in (e.attacker,e.defender)
             and e.winner is not null and e.deadline>stamp-interval '8 seconds')
 then return null; end if;
 player_height:=tinymist.height_at(p.x,p.y);

 for h in
   select q.* from tinymist.hunts q
   cross join lateral tinymist.mob_aggro_profile(q.level,p.level,coalesce(p.murder_until>stamp,false)) a
   where q.species in (0,2,4) and q.hp>0 and not q.respawn_pending and q.returns_at<=stamp
     and q.x between p.x-7 and p.x+7 and q.y between p.y-7 and p.y+7
     and a.radius>0 and greatest(abs(q.x-p.x),abs(q.y-p.y))<=a.radius
     and (q.aggro_until<=stamp or q.aggro_target=p.id)
     -- Respect the legacy hunt's 30-second position hold; normal patrols are due within six seconds.
     and q.next_step<=stamp+interval '6 seconds'
     and (q.next_step<=stamp or q.aggro_until<=stamp or q.aggro_until<stamp+interval '2 seconds')
     and not tinymist.safe(q.x,q.y)
   order by greatest(abs(q.x-p.x),abs(q.y-p.y)),q.region_x,q.region_y
   for update of q skip locked
 loop
   if not pg_try_advisory_xact_lock(h.x,h.y)
      or not tinymist.mob_at(h.x,h.y)
      or exists(select from tinymist.encounters e
          where (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
            and e.result is null and e.deadline>stamp-interval '2 minutes')
      or (h.level<=2 and exists(select from tinymist.tiles t where t.built and t.prop='lanternpost'
           and abs(t.x-h.x)+abs(t.y-h.y)<=1))
   then continue; end if;

   if h.aggro_target is distinct from p.id or h.aggro_until<=stamp then
     -- Warn even if the player walked immediately into reach.
     update tinymist.hunts set aggro_target=p.id,aggro_until=stamp+interval '5 seconds',
       next_step=stamp+interval '650 milliseconds'
     where (region_x,region_y)=(h.region_x,h.region_y);
     continue;
   elsif h.aggro_until<stamp+interval '2 seconds' then
     update tinymist.hunts set aggro_until=stamp+interval '5 seconds'
     where (region_x,region_y)=(h.region_x,h.region_y);
   end if;
   if h.next_step>stamp then continue; end if;

   if greatest(abs(h.x-p.x),abs(h.y-p.y))=1
      and tinymist.walkable(h.x,h.y,player_height)
      and (h.x=p.x or h.y=p.y or
        (tinymist.walkable(h.x,p.y,player_height) and tinymist.walkable(p.x,h.y,player_height)))
   then
     perform tinymist.encounter_action(p.id,'battle_start',jsonb_build_object(
       'x',h.x,'y',h.y,'id',tinymist.mob_id(h.region_x,h.region_y)));
     select s.name into result_text from tinymist.hunt_species(h.species) s;
     return result_text||' нападает!';
   end if;

   select a.step_ms*interval '1 millisecond' into cadence
   from tinymist.mob_aggro_profile(h.level,p.level,coalesce(p.murder_until>stamp,false)) a;
   origin_height:=tinymist.height_at(h.x,h.y);
   update tinymist.hunts set next_step=stamp+cadence
   where (region_x,region_y)=(h.region_x,h.region_y);
   for dest in select h.x+d.dx x,h.y+d.dy y
     from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
     where h.x+d.dx between h.region_x*12 and h.region_x*12+11
       and h.y+d.dy between h.region_y*12 and h.region_y*12+11
       and abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<=7
       and abs(h.x+d.dx-p.x)+abs(h.y+d.dy-p.y)<abs(h.x-p.x)+abs(h.y-p.y)
       and tinymist.mob_can_roam_to(h.x+d.dx,h.y+d.dy,origin_height)
     order by greatest(abs(h.x+d.dx-p.x),abs(h.y+d.dy-p.y)),d.dx,d.dy
   loop
     if not pg_try_advisory_xact_lock(dest.x,dest.y)
       or not tinymist.mob_can_roam_to(dest.x,dest.y,origin_height) then continue; end if;
     mark:=greatest(floor(extract(epoch from stamp)*1000)::bigint,(h.steps->-1->>0)::bigint+1);
     update tinymist.hunts set x=dest.x,y=dest.y,
       steps=(case when jsonb_array_length(h.steps)>=16 then h.steps-0 else h.steps end)
         ||jsonb_build_array(jsonb_build_array(mark,h.x,h.y,dest.x,dest.y))
     where (region_x,region_y)=(h.region_x,h.region_y);
     exit;
   end loop;
 end loop;
 return null;
end
$$;

do $aggro$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.world(text,jsonb,uuid)',
   $s$ if p_action='move' and p.murder_until>stamp then
   perform tinymist.update_player(p);
   msg:=tinymist.murder_ambush(uid);
   select * into strict p from tinymist.players where id=uid;
 end if;$s$,
   $s$ -- Hostile mobs now use the same timed PvE encounter for every player.$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$ return tinymist.snapshot(p,p_action='join',msg);$s$,
   $s$ if p_action in ('join','sync','move') then
   msg:=coalesce(tinymist.tick_mob_aggro(p),msg);
 end if;
 return tinymist.snapshot(p,p_action='join',msg);$s$),
  ('tinymist.roam_hunts(integer,integer)',
   $s$and next_step<=stamp and returns_at<=stamp$s$,
   $s$and next_step<=stamp and returns_at<=stamp and aggro_until<=stamp$s$),
  ('tinymist.roam_hunts(integer,integer)',
   $s$and abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<=3$s$,
   $s$and (abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<=3
          or abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<abs(h.x-h.spawn_x)+abs(h.y-h.spawn_y))$s$),
  ('tinymist.respawn_hunts(integer,integer)',
   $s$respawn_pending=false,next_step=stamp+interval '3 seconds'+random()*interval '3 seconds'$s$,
   $s$respawn_pending=false,aggro_target=null,aggro_until='-infinity',
       next_step=stamp+interval '3 seconds'+random()*interval '3 seconds'$s$),
  ('tinymist.nearby_mobs(integer,integer)',
   $s$'x',h.x,'y',h.y,'species',h.species,'name',s.name,$s$,
   $s$'x',h.x,'y',h.y,'species',h.species,'name',s.name,
    'aggro',h.species in (0,2,4),'alerted',h.aggro_until>clock_timestamp(),$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
    raise exception 'Unexpected mob aggro function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$aggro$;

revoke all on function tinymist.mob_aggro_profile(int,int,boolean),tinymist.tick_mob_aggro(tinymist.players)
from public,anon,authenticated;
