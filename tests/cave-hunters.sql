-- Disposable migrated database only. Ordinary rare rolls always miss, so
-- matching a bonus material alone must never produce a rare-find banner.
begin;
create or replace function tinymist.hunt_rare_reward(sp int,mob_level int,hero_level int,event_hunt boolean,roll double precision)
returns text language sql immutable strict set search_path = '' as $$ select null::text $$;

do $test$
declare
 uid uuid:=gen_random_uuid(); p tinymist.players; h tinymist.hunts; run record;
 state jsonb; replay jsonb; turn jsonb; ticket uuid; blocked boolean:=false;
begin
 if tinymist.mob_level_at(11,3000000)<>3 or tinymist.mob_level_at(11,6000000)<>6
    or tinymist.mob_level_at(0,2999971)<>tinymist.mob_level_at(0,-29)+2
    or tinymist.mob_level_at(-1000000,5000000)<>20 then raise exception 'Wrong level scaling'; end if;
 if exists(select from (values (11,0),(11,3000000),(0,3000010),(13,3000000),(-66,-15),(-66,2999985),
      (12,3000012),(12,6000012),(14,2999997),(0,4999999)) cell(x,y)
      where tinymist.hunt_spawn_open(x,y) or tinymist.mob_can_roam_to(x,y,1)) then
   raise exception 'Hunter can occupy a landing, vein, wall or invalid floor'; end if;

 insert into auth.users(id,raw_app_meta_data)
   values(uid,'{"tinymist_name":"Cave hunt","tinymist_telegram_id":"712"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','712'))::text,true);
 insert into tinymist.players(id,name,x,y,level) values(uid,'Cave hunt',10,3000009,3) returning * into p;
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
   values(1,428572,11,3000010,4,3,15,15,'-infinity');
 perform tinymist.tick_mob_aggro(p);
 if exists(select from tinymist.hunts where aggro_target=uid) then raise exception 'Alert through rock'; end if;
 begin
   perform tinymist.encounter_action(uid,'battle_start','{"x":11,"y":3000010}');
 exception when raise_exception then
   if sqlerrm<>'Something blocks the way' then raise; end if;
   blocked:=true;
 end;
 if not blocked then raise exception 'Diagonal attack through rock'; end if;
 delete from tinymist.hunts where (x,y)=(11,3000010);

 -- A player can break through directly over an existing patrol before
 -- anyone below gets another movement tick. Entry must still be usable.
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp)
   values(2,428570,14,2999996,4,3,15,15);
 insert into tinymist.tiles(x,y,base,dug) values(14,-4,6,5);
 update tinymist.players set x=13,y=-4 where id=uid returning * into p;
 p:=tinymist.cave_action(p,'cave_down',14,-4);
 if (p.x,p.y)<>(14,2999996) or tinymist.mob_at(14,2999996)
    or not exists(select from tinymist.hunts where (x,y)=(14,2999996) and respawn_pending)
    then raise exception 'Hunter blocked the new shaft'; end if;
 delete from tinymist.tiles where (x,y)=(14,-4);

 -- A bend around rock and a straight deep tunnel both cross a region
 -- boundary. The original hunter must still own the fight and respawn.
 for run in select * from (values
   (14,2999996,14,2999998,7,4,3,900,true,'crystal','{"essence":2,"cinder":1,"crystal":2}'::jsonb),
   (12,6000000,10,6000000,6,11,6,700,true,'obsidian','{"stone":4,"cinder":1,"obsidian":3}'::jsonb),
   (14,2999996,14,2999998,7,4,3,900,false,'crystal','{"essence":2,"cinder":1,"crystal":1}'::jsonb)
 ) c(hx,hy,px,py,span,sp,lvl,ms,flawless,bonus,loot) loop
   -- Keep each scripted pursuit independent of the snapshot's other spawns.
   delete from tinymist.encounters where player_id=uid;
   delete from tinymist.hunts where region_y>100000;
   update tinymist.players set x=run.px,y=run.py,level=3,items='{"scr_ash":1}',resources='{}',
     streak=0,next_regen='infinity' where id=uid returning * into p;
   insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
     values(floor(run.hx::float8/run.span),floor(run.hy::float8/run.span),run.hx,run.hy,run.sp,run.lvl,1,
       case when run.flawless then 1 else 2 end,'-infinity') returning * into h;
   perform tinymist.tick_mob_aggro(p);
   if not exists(select from tinymist.hunts where aggro_target=uid and (x,y)=(run.hx,run.hy))
      or tinymist.encounter_active(uid) then raise exception 'Missing warning'; end if;
   for i in 1..5 loop
     update tinymist.hunts set next_step='-infinity' where aggro_target=uid;
     exit when tinymist.tick_mob_aggro(p) is not null;
     select * into strict h from tinymist.hunts where aggro_target=uid;
     if not tinymist.cave_open(h.x,h.y)
       or (i=1 and (h.x,h.y)<>(run.hx-1,run.hy))
       or h.next_step-clock_timestamp() not between (run.ms-250)*interval '1 ms' and run.ms*interval '1 ms'
       then raise exception 'Bad pursuit step: %',h; end if;
   end loop;
   state:=public.tm_world('sync');
   if state#>>'{battle,opponent,id}' is distinct from tinymist.mob_id(h.region_x,h.region_y)
      or state#>>'{battle,status}' is distinct from 'active'
      or (state#>>'{battle,flawless}')::boolean is distinct from run.flawless
      or (state#>>'{player,hp}')::int<>p.hp then raise exception 'Lost hunter after crossing region: %',state->'battle'; end if;
   perform tinymist.clear_hunt_landing(h.x,h.y);
   if not tinymist.mob_at(h.x,h.y) then raise exception 'Relocation interrupted an active battle'; end if;
   ticket:=(state->>'nextRequest')::uuid;
   turn:=jsonb_build_object('id',state#>>'{battle,id}','round',1,'move','scr_ash');
   state:=public.tm_world('battle_move',turn,ticket);
   replay:=public.tm_world('battle_move',turn,ticket);
   if state#>>'{battle,result,outcome}' is distinct from 'victory'
      or state#>'{battle,result,loot}' is distinct from run.loot
      or state#>>'{battle,result,rareLoot}' is distinct from (case when run.flawless then run.bonus end)
      or state#>'{player,resources}' is distinct from run.loot
      or state#>>'{player,streak}' is distinct from '1'
      or state->'player' is distinct from replay->'player'
      or state#>'{battle,result}' is distinct from replay#>'{battle,result}'
      then raise exception 'Incorrect cave payout: %',state#>'{battle,result}'; end if;
   update tinymist.hunts set next_step='-infinity',returns_at=now()-interval '1 second'
     where (region_x,region_y)=(h.region_x,h.region_y) and respawn_pending;
   if not found then raise exception 'No respawn pending'; end if;
   perform tinymist.respawn_hunts(run.px,run.py);
   if not exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(h.region_x,h.region_y)
     and not q.respawn_pending and q.species=run.sp and (q.x,q.y)<>(h.x,h.y)
     and q.hp=q.max_hp and q.level=tinymist.mob_level_at(q.x,q.y) and tinymist.cave_open(q.x,q.y)
     and (floor(q.x::float8/run.span),floor(q.y::float8/run.span))=(q.region_x,q.region_y))
     then raise exception 'Hunter failed to return home'; end if;
 end loop;
end
$test$;

do $map$
declare floor_one jsonb; floor_two jsonb; entry tinymist.players;
begin
 delete from tinymist.hunts where region_y>100000;
 floor_one:=tinymist.nearby_mobs(11,3000000);
 floor_two:=tinymist.nearby_mobs(12,6000012);
 if jsonb_array_length(floor_one)<20 or jsonb_array_length(floor_two)<=jsonb_array_length(floor_one) then
   raise exception 'Missing underground hunters'; end if;
 for i in 1..3 loop
   update tinymist.hunts set next_step='-infinity' where region_y>100000;
   perform tinymist.roam_hunts(11,3000000);
   perform tinymist.roam_hunts(12,6000012);
   if exists(select from tinymist.hunts h where h.region_y>100000 and h.x is not null
     and (not tinymist.cave_open(h.x,h.y) or tinymist.hunt_landing(h.x,h.y)
       or tinymist.cave_vein(h.x,h.y) is not null or not tinymist.hunt_is_hostile(h.species)
       or h.level<>tinymist.mob_level_at(h.spawn_x,h.spawn_y)))
     then raise exception 'Underground patrol entered a reserved tile or spawned with the wrong stats'; end if;
 end loop;
 select * into strict entry from tinymist.players where name='Cave hunt';
 delete from tinymist.encounters where player_id=entry.id;
 update tinymist.players set x=12,y=6000012 where id=entry.id returning * into entry;
 perform tinymist.tick_mob_aggro(entry);
 if exists(select from tinymist.hunts where aggro_target=entry.id)
   then raise exception 'No safe landing on stairs'; end if;
end
$map$;
rollback;
