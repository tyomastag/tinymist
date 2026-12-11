-- Use a migrated test database. All fixtures and rewards roll back.
begin;
do $test$
declare
 uid uuid:=gen_random_uuid(); peer uuid:=gen_random_uuid();
 p tinymist.players; recipient tinymist.players; state jsonb; retry jsonb;
 ticket uuid; fight uuid; args jsonb; expected jsonb; tier int; bag_id uuid;
begin
 if (select array_agg(tinymist.hunt_trophy(i) order by i) from generate_series(0,12) i)
    is distinct from array['cinder','wisp','marrow','bloom','cinder','bloom','bloom',
      'wisp','marrow','bloom','wisp','cinder','cinder'] then raise exception 'Unexpected trophy catalog'; end if;

 insert into auth.users(id,raw_app_meta_data)
   values(uid,'{"tinymist_name":"Hunter","tinymist_telegram_id":"897"}'),(peer,'{}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','897'))::text,true);
 insert into tinymist.players(id,name,x,y,resources)
   values(uid,'Hunter',1324,1324,'{}') returning * into p;
 insert into tinymist.tiles(x,y,base)
   select x,y,3 from generate_series(1323,1329) x cross join generate_series(1323,1329) y;
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
   values(110,110,1325,1324,5,1,1,9,'infinity');

 -- Timed win, request replay and reconnect. A rare potion may also drop.
 state:=public.tm_world('battle_start','{"x":1325,"y":1324}',p.next_request);
 fight:=(state#>>'{battle,id}')::uuid;
 update tinymist.encounters set enemy_move='rock' where id=fight;
 ticket:=(state->>'nextRequest')::uuid;
 args:=jsonb_build_object('id',fight,'round',1,'move','paper');
 state:=public.tm_world('battle_move',args,ticket);
 retry:=public.tm_world('battle_move',args,ticket);
 if state#>>'{battle,result,loot,bloom}' is distinct from '1'
    or state#>>'{player,resources,bloom}' is distinct from '1' or not (state->'discovered' ? 'bloom')
    or retry->'player' is distinct from state->'player'
    or public.tm_world('join')#>>'{player,streak}' is distinct from '1'
    then raise exception 'Trophy or streak not credited exactly once'; end if;

 -- Additional kills at the cap still pay their trophy. Exercise legacy hunts.
 for n in 2..5 loop
   update tinymist.players set next_attack='-infinity' where id=uid returning next_request into ticket;
   update tinymist.hunts set hp=1,returns_at='-infinity',respawn_pending=false,
     next_move='rock',next_step='infinity' where (region_x,region_y)=(110,110);
   state:=public.tm_world('hunt','{"x":1325,"y":1324,"move":"paper"}',ticket);
   if state#>>'{player,resources,bloom}' is distinct from n::text
      or state#>>'{player,streak}' is distinct from least(4,n)::text then raise exception 'Invalid streak cap'; end if;
 end loop;

 -- No missing, stale, forged or empty claims, even on a fresh request ID.
 ticket:=(state->>'nextRequest')::uuid;
 foreach args in array array['{}','{"streak":3}','{"streak":"4"}','{"streak":5}']::jsonb[] loop
   begin
     perform public.tm_world('claim_spoils',args,ticket);
     raise exception 'Invalid claim succeeded';
   exception when raise_exception then if sqlerrm not like 'Your hunt streak%' then raise; end if; end;
 end loop;
 for tier,expected in select * from (values (1,'{"iron":1}'::jsonb),(2,'{"iron":2,"coal":1}'),
   (3,'{"crystal":2,"essence":1}'),(4,'{"heart":1,"crystal":2,"essence":2}')) v loop
   update tinymist.players set streak=tier,resources='{"bloom":5}' where id=uid returning next_request into ticket;
   args:=jsonb_build_object('streak',tier,'loot',jsonb_build_object('heart',99));
   state:=public.tm_world('claim_spoils',args,ticket);
   retry:=public.tm_world('claim_spoils',args,ticket);
   if state#>'{player,resources}' is distinct from expected||'{"bloom":5}'::jsonb
      or state#>>'{player,streak}' is distinct from '0' or retry->'player' is distinct from state->'player'
      or retry->>'message' is distinct from state->>'message'
      then raise exception 'Claim or retry mismatch at tier %',tier; end if;
 end loop;
 if not (state->'discovered' ? 'heart') or state->>'message' not like '%Mistheart ×1%' then
   raise exception 'Missing reward discovery or notice'; end if;
 begin
   perform public.tm_world('claim_spoils','{"streak":0}',(state->>'nextRequest')::uuid);
   raise exception 'Empty claim succeeded';
 exception when raise_exception then if sqlerrm not like 'Your hunt streak%' then raise; end if; end;

 -- An arch ambush uses a separate generation and cannot advance the streak.
 update tinymist.players set streak=2 where id=uid returning next_request into ticket;
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
   values(1000001,110,1323,1324,7,2,1,12,'infinity');
 delete from tinymist.encounters where player_id=uid;
 insert into tinymist.encounters(player_id,x,y,generation,enemy_move,ambush_region_x)
   values(uid,1323,1324,'-infinity','rock',1000001) returning id into fight;
 state:=public.tm_world('battle_move',jsonb_build_object('id',fight,'round',1,'move','paper'),ticket);
 if state#>'{battle,result,loot}' is distinct from '{"bone":1}'::jsonb
    or state#>>'{player,streak}' is distinct from '2' or state#>>'{player,resources,wisp}' is not null
    then raise exception 'Ambush changed ordinary hunt rewards'; end if;

 update tinymist.hunts set hp=9,returns_at='-infinity',respawn_pending=false,next_step='infinity'
   where (region_x,region_y)=(110,110);
 ticket:=(state->>'nextRequest')::uuid;
 state:=public.tm_world('battle_start','{"x":1325,"y":1324}',ticket);
 ticket:=(state->>'nextRequest')::uuid;
 begin
   perform public.tm_world('claim_spoils','{"streak":2}',ticket);
   raise exception 'Claim during combat succeeded';
 exception when raise_exception then if sqlerrm<>'Finish your battle first' then raise; end if; end;
 state:=public.tm_world('battle_flee',jsonb_build_object('id',state#>>'{battle,id}'),ticket);
 if state#>>'{player,streak}' is distinct from '0' or state#>>'{player,resources,heart}' is distinct from '1'
   then raise exception 'Flee must clear the streak but keep claimed rewards'; end if;

 -- PvP loss clears progress. Dropped trophies can be recovered and traded.
 insert into tinymist.players(id,name,x,y,streak) values(peer,'Rival',1324,1325,1);
 update tinymist.players set streak=3,hp=1 where id=uid;
 perform tinymist.duel_action(peer,'attack',jsonb_build_object('id',uid));
 begin
   perform public.tm_world('claim_spoils','{"streak":3}',(state->>'nextRequest')::uuid);
   raise exception 'Claim during duel succeeded';
 exception when raise_exception then if sqlerrm<>'Finish your duel first' then raise; end if; end;
 args:=jsonb_build_object('id',tinymist.duel_snapshot(uid)->>'id','round',1);
 perform tinymist.duel_action(uid,'duel_move',args||'{"move":"rock"}');
 perform tinymist.duel_action(peer,'duel_move',args||'{"move":"paper"}');
 select * into p from tinymist.players where id=uid;
 select * into recipient from tinymist.players where id=peer;
 select id into strict bag_id from tinymist.bags where owner=uid;
 if p.streak<>0 or recipient.streak<>1 then raise exception 'Incorrect duel streak change'; end if;
 p.x:=1324; p.y:=1324;
 p:=tinymist.pickup(p,bag_id);
 args:='{"bloom":5,"heart":1}';
 p:=tinymist.trade_inventory(p,args,-1);
 recipient:=tinymist.trade_inventory(recipient,args,1);
 if p.resources ?| array['heart','bloom'] or not recipient.resources @> args
   or not recipient.discovered @> array['heart','bloom'] then raise exception 'Missing recovered or traded loot'; end if;

 update tinymist.players set x=1324,y=1324,hp=1,streak=4,next_regen='infinity',next_attack='-infinity'
   where id=uid returning next_request into ticket;
 update tinymist.hunts set next_move='rock' where (region_x,region_y)=(110,110);
 state:=public.tm_world('hunt','{"x":1325,"y":1324,"move":"scissors"}',ticket);
 if state#>>'{player,x}' is distinct from '0' or state#>>'{player,streak}' is distinct from '0'
    then raise exception 'Creature defeat did not clear the streak'; end if;
end
$test$;
rollback;
