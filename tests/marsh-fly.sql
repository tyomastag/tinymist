-- Disposable DB only: check flight art does not alter authoritative terrain physics.
begin;
do $fly$
declare
 h tinymist.hunts; p tinymist.players; draft jsonb; e_id uuid; uid uuid:=gen_random_uuid();
 sx int; sy int; rx int; ry int;
begin
 if not exists(select from tinymist.hunt_species(12) s where (s.name,s.resource)=('Stingfly','herb'))
   or not tinymist.hunt_is_hostile(12) or tinymist.hunt_is_hostile(8)
   then raise exception 'Fly identity/loot/hostility was not installed'; end if;
 if tinymist.marsh_fly_habitat(0,0) then raise exception 'Fly can spawn in protected territory'; end if;
 if (select count(*) from tinymist.hunts q where q.species=12)<>2 then
   raise exception 'Expected two free-region flies on clean DB'; end if;
 if exists(select from tinymist.hunts q where q.species=12 and
      (not tinymist.mob_at(q.x,q.y) or not tinymist.marsh_fly_habitat(q.x,q.y)
       or q.level<2 or q.hp<>tinymist.hunt_spawn_hp(12,q.level))) then raise exception 'Invalid fly seed'; end if;
 select * into strict h from tinymist.hunts q where q.species=12 order by q.region_x,q.region_y limit 1;
 sx:=h.x; sy:=h.y; rx:=h.region_x; ry:=h.region_y;
 if tinymist.hunt_spawn_species(sx,sy,h.level,rx,ry,12)<>12 then raise exception 'Relocation cannot keep fly species'; end if;
 if not exists(select from generate_series(-10,10) ax cross join generate_series(-10,10) ay
     where tinymist.hunt_spawn_species(sx,sy,h.level,ax,ay,null)=12) then raise exception 'Fly discovery unreachable'; end if;
 if exists(select from generate_series(-10,10) ax cross join generate_series(-10,10) ay
     where tinymist.hunt_spawn_species(0,0,h.level,ax,ay,null)=12) then raise exception 'Fly discovery escapes habitat'; end if;

 insert into auth.users(id,raw_app_meta_data) values(uid,'{"tinymist_name":"Проверка мухи","tinymist_telegram_id":"211"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',jsonb_build_object('tinymist_telegram_id','211'))::text,true);
 insert into tinymist.tiles(x,y,base,prop,built)
   values(sx+1,sy,tinymist.height_at(sx,sy),'barrier',true)
   on conflict (x,y) do update set base=excluded.base,dug=0,placed='{}',prop=excluded.prop,built=excluded.built;
 insert into tinymist.tiles(x,y,base,prop)
   values(sx+2,sy,tinymist.height_at(sx,sy),null)
   on conflict (x,y) do update set base=excluded.base,dug=0,placed='{}',prop=null,built=false;
 insert into tinymist.players(id,name,x,y,level) values(uid,'Проверка мухи',sx+2,sy,1);
 select q.* into p from tinymist.players q where id=uid;
 perform tinymist.tick_mob_aggro(p);
 if not exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry) and q.aggro_target=uid) then
   raise exception 'Fly fails to detect the player from two cells'; end if;
 update tinymist.hunts set next_step='-infinity' where (region_x,region_y)=(rx,ry);
 perform tinymist.tick_mob_aggro(p);
 if tinymist.encounter_active(uid) or exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry) and (q.x,q.y)<>(sx,sy))
   then raise exception 'Fly crossed a barrier'; end if;

 update tinymist.tiles set prop=null,built=false where (x,y)=(sx+1,sy);
 update tinymist.players set x=sx+1 where id=uid;
 update tinymist.hunts set next_step='-infinity' where (region_x,region_y)=(rx,ry);
 draft:=tinymist.world('sync','{}',null); e_id:=(draft#>>'{battle,id}')::uuid;
 if draft#>>'{battle,opponent,species}' is distinct from '12' or draft#>>'{battle,opponent,name}' is distinct from 'Stingfly'
     or draft#>>'{battle,status}' is distinct from 'active' or draft#>>'{player,hp}' is distinct from p.hp::text then
   raise exception 'Real fly encounter missing or phantom damage occurred: %',draft->'battle'; end if;
 if not exists(select from jsonb_array_elements(draft->'mobs') m where m->>'species'='12'
    and m->>'aggro'='true') then raise exception 'Hostile fly marker missing'; end if;
 update tinymist.hunts set hp=1 where (x,y)=(sx,sy);
 update tinymist.encounters set enemy_move='rock' where id=e_id;
 perform tinymist.encounter_action(uid,'battle_move',jsonb_build_object('id',e_id,'round',1,'move','paper'));
 draft:=tinymist.encounter_snapshot(uid);
 if draft#>>'{result,outcome}' is distinct from 'victory' or draft#>>'{result,loot,herb}' is distinct from tinymist.hunt_loot_amount(h.level,p.level,false)::text then
   raise exception 'Invalid fly reward: %',draft; end if;
 if exists(select from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry)
         and (not q.respawn_pending or q.returns_at<clock_timestamp()+interval '40 seconds')) then
   raise exception 'Standard wait is missing'; end if;
 update tinymist.hunts set next_step='-infinity',returns_at=clock_timestamp()-interval '1 second'
  where (region_x,region_y)=(rx,ry);
 perform tinymist.respawn_hunts(sx,sy);
 select * into strict h from tinymist.hunts q where (q.region_x,q.region_y)=(rx,ry);
 if h.respawn_pending or (h.x,h.y)=(sx,sy) or h.species<>12 or not tinymist.marsh_fly_habitat(h.x,h.y)
    then raise exception 'Fly did not relocate to dry marsh ground: %',h; end if;
end
$fly$;
rollback;
