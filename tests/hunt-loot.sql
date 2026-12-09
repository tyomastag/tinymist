-- Run only against a disposable migrated database. All fixtures roll back.
begin;
do $loot$
declare
 uid uuid:=gen_random_uuid(); p tinymist.players; s jsonb; retry jsonb;
 token uuid; e_id uuid; args jsonb; mode text; expected int;
begin
 if exists(select from (values (1,1,false,1),(2,1,false,1),(3,2,false,2),
   (4,1,false,3),(5,5,false,2),(6,3,false,4),(8,6,false,3),(9,9,false,4),
   (11,8,false,5),(12,12,false,5),(12,8,false,6),(20,1,false,6),(16,1,true,1))
   v(mob,hero,ambush,want) where tinymist.hunt_loot_amount(mob,hero,ambush)<>want)
   then raise exception 'Unexpected reward tier/relative bonus/cap'; end if;

 insert into auth.users(id,raw_app_meta_data)
 values(uid,'{"tinymist_name":"Проверка добычи","tinymist_telegram_id":"481"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','481'))::text,true);
 insert into tinymist.players(id,name,x,y,level,xp,resources)
 values(uid,'Проверка добычи',1324,1324,1,29,'{}');
 insert into tinymist.tiles(x,y,base,prop)
 select x,y,3,null from generate_series(1323,1329) x cross join generate_series(1323,1329) y;
 -- A neutral regular hunter: no auto-aggro race during controlled test setup.
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step,next_move)
 values(110,110,1325,1324,3,4,1,18,'infinity','rock');

 -- Timed win: inventory and battle sheet use the same pre-XP hero level.
 select q.* into p from tinymist.players q where q.id=uid;
 s:=tinymist.world('battle_start','{"x":1325,"y":1324}',p.next_request);
 e_id:=(s#>>'{battle,id}')::uuid;
 update tinymist.encounters set enemy_move='rock' where id=e_id;
 token:=(s->>'nextRequest')::uuid; args:=jsonb_build_object('id',e_id,'round',1,'move','paper');
 s:=tinymist.world('battle_move',args,token);
 retry:=tinymist.world('battle_move',args,token);
 if s#>>'{battle,result,outcome}' is distinct from 'victory' or s#>>'{battle,result,loot,crystal}' is distinct from '3'
   or s#>>'{player,resources,crystal}' is distinct from '3' or (s#>>'{player,level}')::int<=1
   or retry#>>'{player,resources,crystal}' is distinct from '3' or retry#>>'{battle,result,loot,crystal}' is distinct from '3'
   then raise exception 'Timed kill reward/result/replay mismatch: %',s; end if;
 if s#>>'{battle,result,xp}' is distinct from '46' then raise exception 'XP changed'; end if;

 -- Same mob position, a distinct generation. Legacy one-shot uses the same helper.
 update tinymist.players set next_attack='-infinity' where id=uid;
 update tinymist.hunts set hp=1,level=9,max_hp=33,next_step='infinity',
   returns_at=clock_timestamp()-interval '1 second',respawn_pending=false,next_move='rock'
  where (region_x,region_y)=(110,110);
 token:=(s->>'nextRequest')::uuid; args:='{"x":1325,"y":1324,"move":"paper"}';
 s:=tinymist.world('hunt',args,token);
 retry:=tinymist.world('hunt',args,token);
 expected:=3+tinymist.hunt_loot_amount(9,2,false);
 if s#>>'{player,resources,crystal}' is distinct from expected::text
    or retry#>>'{player,resources,crystal}' is distinct from expected::text
    or s->>'message' not like '%×5%' then raise exception 'Legacy kill/replay mismatch: %',s; end if;

 -- Flee (timed) and defeated (timed/legacy) never grant the hunted resource.
 foreach mode in array array['flee','loss','legacy loss'] loop
   delete from tinymist.bags where owner=uid;
   update tinymist.players set x=1324,y=1324,hp=1,resources='{}',items='{}',next_attack='-infinity',
      next_regen='infinity' where id=uid returning * into p;
   update tinymist.hunts set hp=33,level=9,max_hp=33,next_step='infinity',
      returns_at=clock_timestamp()-interval '1 second',respawn_pending=false,next_move='rock'
    where (region_x,region_y)=(110,110);
   if mode='legacy loss' then
     s:=tinymist.world('hunt','{"x":1325,"y":1324,"move":"scissors"}',p.next_request);
     if s#>>'{player,x}' is distinct from '0' then raise exception 'Legacy defeat not exercised: %',s; end if;
   else
     s:=tinymist.world('battle_start','{"x":1325,"y":1324}',p.next_request);
     e_id:=(s#>>'{battle,id}')::uuid;
     update tinymist.encounters set enemy_move='rock' where id=e_id;
     token:=(s->>'nextRequest')::uuid;
     if mode='flee' then
       s:=tinymist.world('battle_flee',jsonb_build_object('id',e_id),token);
       if s#>>'{battle,result,outcome}' is distinct from 'fled' then raise exception 'Flee not exercised'; end if;
     else
       s:=tinymist.world('battle_move',jsonb_build_object('id',e_id,'round',1,'move','scissors'),token);
       if s#>>'{battle,result,outcome}' is distinct from 'defeat' then raise exception 'Timed defeat not exercised'; end if;
     end if;
   end if;
   if s#>>'{player,resources,crystal}' is not null or s#>>'{battle,result,loot,crystal}' is not null
     then raise exception 'Unwon battle paid out: %',mode; end if;
 end loop;
end
$loot$;
rollback;
