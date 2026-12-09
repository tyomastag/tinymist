-- Disposable DB only: verify legacy IDs stay, panda is neutral, and stock PvE works.
begin;
do $four$
declare
 h tinymist.hunts; p tinymist.players; draft jsonb; e_id uuid; uid uuid:=gen_random_uuid();
 sx int; sy int; spawn_count int;
begin
 if exists (
   select from (values (1,'Синетень','herb'),(2,'Листвокост','bone'),(3,'Корнеголем','crystal'),
                       (9,'Бамбуковая панда','herb')) expected(species,name,resource)
   left join lateral tinymist.hunt_species(expected.species) actual on true
   where (actual.name,actual.resource) is distinct from (expected.name,expected.resource)
 ) then raise exception 'Unexpected mob identity or drop'; end if;
 if tinymist.hunt_spawn_hp(1,3)<>15 or tinymist.hunt_spawn_hp(2,3)<>15
   or tinymist.hunt_spawn_hp(3,3)<>15 then raise exception 'Legacy mob HP changed'; end if;
 select count(*) into spawn_count from tinymist.hunts where species=9;
 if spawn_count<>3 then raise exception 'Expected three seeded pandas in disposable game, got %',spawn_count; end if;
 for h in select q.* from tinymist.hunts q where species=9 loop
   if h.level<2 or not tinymist.panda_habitat(h.x,h.y)
     or tinymist.hunt_spawn_species(h.x,h.y,h.level,h.region_x,h.region_y,9)<>9
     or not tinymist.mob_at(h.x,h.y) or h.hp<>tinymist.hunt_spawn_hp(9,h.level) then
      raise exception 'Not a valid initial panda: %',h;
   end if;
 end loop;
 select * into strict h from tinymist.hunts where species=9 order by region_x,region_y limit 1;
 sx:=h.x; sy:=h.y;
 insert into auth.users(id) values(uid);
 insert into tinymist.tiles(x,y,base,prop)
 values(sx+1,sy,tinymist.height_at(sx,sy),null)
 on conflict (x,y) do update set base=excluded.base,dug=0,placed='{}',prop=null,built=false;
 insert into tinymist.players(id,name,x,y,level) values(uid,'Панда тест',sx+1,sy,1);
 select q.* into p from tinymist.players q where id=uid;
 update tinymist.hunts set next_step='-infinity' where species=9 and (x,y)=(sx,sy);
 perform tinymist.tick_mob_aggro(p);
 if tinymist.encounter_active(uid) then raise exception 'Panda cannot initiate combat'; end if;
 update tinymist.hunts set next_step='infinity' where species=9 and (x,y)=(sx,sy);
 draft:=tinymist.nearby_mobs(sx,sy);
 if not exists(select from jsonb_array_elements(draft) e where e->>'species'='9'
       and e->>'name'='Бамбуковая панда' and e->>'aggro'='false' and e->>'alerted'='false') then
   raise exception 'Panda not visible with neutral traits';
 end if;
 perform tinymist.encounter_action(uid,'battle_start',jsonb_build_object('x',sx,'y',sy));
 draft:=tinymist.encounter_snapshot(uid); e_id:=(draft->>'id')::uuid;
 if draft#>>'{opponent,species}' is distinct from '9' or draft#>>'{opponent,name}' is distinct from 'Бамбуковая панда'
     or draft->>'status' is distinct from 'active' then raise exception 'Panda missing normal battle snapshot: %',draft; end if;
 update tinymist.hunts set hp=1 where (x,y)=(sx,sy);
 update tinymist.encounters set enemy_move='rock' where id=e_id;
 perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',1,'move','paper'));
 draft:=tinymist.encounter_snapshot(uid);
 if draft#>>'{result,outcome}' is distinct from 'victory' or draft#>>'{result,loot,herb}' is distinct from tinymist.hunt_loot_amount(h.level,p.level,false)::text then
   raise exception 'Bad panda reward: %',draft; end if;
 if (select not respawn_pending or returns_at<clock_timestamp()+interval '40 seconds' from tinymist.hunts where (region_x,region_y)=(h.region_x,h.region_y)) then
   raise exception 'Panda respawn delay changed'; end if;
 update tinymist.hunts set next_step='-infinity',returns_at=clock_timestamp()-interval '1 second'
 where (region_x,region_y)=(h.region_x,h.region_y);
 perform tinymist.respawn_hunts(sx,sy);
 select * into strict h from tinymist.hunts q where (q.region_x,q.region_y)=(floor(sx/12.0),floor(sy/12.0));
 if h.respawn_pending or (h.x,h.y)=(sx,sy) or h.species<>9 or h.level<2 or not tinymist.panda_habitat(h.x,h.y)
   then raise exception 'Panda failed to relocate in forest: %',h; end if;
end
$four$;
rollback;
