-- Disposable DB only: verify distinct IDs, marker, actual combat and natural respawn.
begin;
do $two$
declare
 h tinymist.hunts; p tinymist.players; draft jsonb; e_id uuid; uid uuid:=gen_random_uuid();
 sx int; sy int; sp int; rx int; ry int; expect_name text; reward text;
begin
 if exists (
   select from (values (10,'Rotling','bone'),(11,'Flintfang','stone')) expected(species,name,resource)
   left join lateral tinymist.hunt_species(expected.species) actual on true
   where (actual.name,actual.resource) is distinct from (expected.name,expected.resource)
 ) then raise exception 'Unexpected mob identity or drop'; end if;
 if tinymist.new_hunt_habitat(10,0,0) or tinymist.new_hunt_habitat(11,0,0) then
   raise exception 'No spawn in protected territory'; end if;

 for sp in 10..11 loop
   if (select count(*) from tinymist.hunts q where q.species=sp)<>2 then
     raise exception 'Expected two fixtures per species on clean DB'; end if;
   if exists(select from tinymist.hunts q where q.species=sp and
       (not tinymist.mob_at(q.x,q.y) or not tinymist.new_hunt_habitat(sp,q.x,q.y)
        or q.hp<>tinymist.hunt_spawn_hp(sp,q.level))) then raise exception 'Invalid seed for %',sp; end if;
   select * into strict h from tinymist.hunts q where q.species=sp order by q.region_x,q.region_y limit 1;
   sx:=h.x; sy:=h.y; rx:=h.region_x; ry:=h.region_y;
   if tinymist.hunt_spawn_species(sx,sy,h.level,rx,ry,sp)<>sp then raise exception 'Species changed'; end if;
   if not exists(
      select from generate_series(-20,20) ax cross join generate_series(-20,20) ay
      where tinymist.hunt_spawn_species(sx,sy,h.level,ax,ay,null)=sp
   ) then raise exception 'Procedural spawn is unreachable'; end if;
   if exists(
      select from generate_series(-20,20) ax cross join generate_series(-20,20) ay
      where tinymist.hunt_spawn_species(0,0,h.level,ax,ay,null)=sp
   ) then raise exception 'Procedural spawn escapes habitat'; end if;
   select s.name,s.resource into expect_name,reward from tinymist.hunt_species(sp) s;
   uid:=gen_random_uuid();
   insert into auth.users(id,raw_app_meta_data) values(uid,'{"tinymist_name":"Проверка моба","tinymist_telegram_id":"221"}');
   perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',jsonb_build_object('tinymist_telegram_id','221'))::text,true);
   insert into tinymist.tiles(x,y,base,prop)
     values(sx+1,sy,tinymist.height_at(sx,sy),null)
     on conflict (x,y) do update set base=excluded.base,dug=0,placed='{}',prop=null,built=false;
   insert into tinymist.players(id,name,x,y,level) values(uid,'Проверка моба',sx+1,sy,1);
   select q.* into p from tinymist.players q where id=uid;
   perform tinymist.tick_mob_aggro(p);
   if not exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry) and q.aggro_target=uid) then
     raise exception 'First contact does not alert the new hostile hunter'; end if;
   update tinymist.hunts set next_step='-infinity' where (region_x,region_y)=(rx,ry);
   draft:=tinymist.world('sync','{}',null); e_id:=(draft#>>'{battle,id}')::uuid;
   if draft#>>'{battle,opponent,species}' is distinct from sp::text or draft#>>'{battle,opponent,name}' is distinct from expect_name
       or draft#>>'{battle,status}' is distinct from 'active' or draft#>>'{player,hp}' is distinct from p.hp::text then
     raise exception 'Real named encounter missing or phantom damage occurred: %',draft->'battle'; end if;
   if not exists(select from jsonb_array_elements(draft->'mobs') m where m->>'species'=sp::text
      and m->>'aggro'='true') then raise exception 'Hostile marker missing'; end if;
   update tinymist.hunts set hp=1 where (x,y)=(sx,sy);
   update tinymist.encounters set enemy_move='rock' where id=e_id;
   perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',1,'move','paper'));
   draft:=tinymist.encounter_snapshot(uid);
   if draft#>>'{result,outcome}' is distinct from 'victory' or draft#>>array['result','loot',reward] is distinct from tinymist.hunt_loot_amount(h.level,p.level,false)::text then
     raise exception 'Invalid reward for %: %',sp,draft; end if;
   if exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry)
           and (not q.respawn_pending or q.returns_at<clock_timestamp()+interval '40 seconds')) then
     raise exception 'Standard wait is missing'; end if;
   update tinymist.hunts set next_step='-infinity',returns_at=clock_timestamp()-interval '1 second'
    where (region_x,region_y)=(rx,ry);
   perform tinymist.respawn_hunts(sx,sy);
   select * into strict h from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry);
   if h.respawn_pending or (h.x,h.y)=(sx,sy) or h.species<>sp or not tinymist.new_hunt_habitat(sp,h.x,h.y)
      then raise exception 'Species % did not relocate to its habitat: %',sp,h; end if;
 end loop;
end
$two$;
rollback;
