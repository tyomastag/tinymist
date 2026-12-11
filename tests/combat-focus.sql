-- Run against a disposable migrated database. All fixtures roll back.
begin;
create function pg_temp.turn(state jsonb, move text) returns jsonb language sql as $$
 select public.tm_world('battle_move',jsonb_build_object(
   'id',state#>>'{battle,id}','round',state#>'{battle,round}','move',move,'focus',2),
   (state->>'nextRequest')::uuid)
$$;

do $test$
declare
 uid uuid:=gen_random_uuid(); p tinymist.players; s jsonb; before_move jsonb; replay jsonb;
 gear record; target jsonb:='{"x":1325,"y":1324}';
begin
 insert into auth.users(id,raw_app_meta_data)
 values(uid,'{"tinymist_name":"Focus test","tinymist_telegram_id":"712"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','712'))::text,true);
 insert into tinymist.players(id,name,x,y,hp,items,next_regen)
 values(uid,'Focus test',1324,1324,6,'{"scr_sight":1,"scr_shadow":1}','infinity') returning * into p;
 insert into tinymist.tiles(x,y,base)
 select x,y,3 from generate_series(1323,1329) x cross join generate_series(1323,1329) y;
 -- A durable Mossling alternates Rock and Paper, starting with Rock.
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
 values(110,110,1325,1324,5,1,60,60,'infinity');

 begin
   perform public.tm_world('hunt', target||'{"move":"burst","focus":2}', p.next_request);
   raise exception 'Legacy hunt allowed a free Burst';
 exception when raise_exception then
   if sqlerrm<>'Burst requires a charged battle turn' then raise; end if;
 end;
 s:=public.tm_world('battle_start',target,p.next_request);
 if s#>>'{battle,focus}' is distinct from '0' or s#>'{battle,allowed}' ?| array['burst','mend']
   then raise exception 'Unexpected opening charge'; end if;
 begin
   perform pg_temp.turn(s,'burst');
   raise exception 'Accepted forged Focus';
 exception when raise_exception then
   if sqlerrm<>'You need 2 Focus' then raise; end if;
 end;
 s:=pg_temp.turn(s,'rock'); -- draw
 s:=pg_temp.turn(s,'rock'); -- loss
 if s#>>'{battle,focus}' is distinct from '1' then raise exception 'Draw or loss miscounted'; end if;
 s:=pg_temp.turn(s,'paper'); -- win
 if s#>>'{battle,focus}' is distinct from '2' or not (s#>'{battle,allowed}' ?& array['burst','mend'])
   then raise exception 'Focus actions missing on win'; end if;
 s:=pg_temp.turn(s,'paper'); -- another draw while capped
 before_move:=pg_temp.turn(s,'scr_sight');
 s:=pg_temp.turn(before_move,'burst');
 replay:=pg_temp.turn(before_move,'burst');
 if s#>>'{battle,focus}' is distinct from '0' or s#>>'{battle,log,-1,damage}' is distinct from '5'
   or s#>>'{battle,log,-1,theirs}' is not null or s#>>'{battle,revealedMove}' is distinct from 'rock'
   or s#>>'{player,hp}' is distinct from before_move#>>'{player,hp}'
   or replay#>'{battle,log}' is distinct from s#>'{battle,log}'
   or replay#>'{battle,opponent,hp}' is distinct from s#>'{battle,opponent,hp}'
   then raise exception 'Burst damage, reveal, debit or replay failed'; end if;
 s:=pg_temp.turn(s,'scr_shadow');
 s:=pg_temp.turn(s,'scissors'); -- reflected loss
 if s#>>'{battle,focus}' is distinct from '0' or s#>>'{battle,log,-1,won}' is distinct from 'true'
   then raise exception 'Reflected loss charged Focus'; end if;
 s:=pg_temp.turn(pg_temp.turn(s,'paper'),'rock');
 before_move:=s;
 s:=pg_temp.turn(s,'mend');
 if (s#>>'{player,hp}')::int is distinct from (before_move#>>'{player,hp}')::int+6
   or s#>>'{battle,focus}' is distinct from '0' or s#>>'{battle,opponent,cue}' is distinct from 'guard'
   or s#>'{battle,opponent,hp}' is distinct from before_move#>'{battle,opponent,hp}'
   then raise exception 'Mend failed'; end if;
 s:=pg_temp.turn(pg_temp.turn(s,'paper'),'rock');
 s:=pg_temp.turn(s,'mend');
 s:=pg_temp.turn(pg_temp.turn(s,'paper'),'rock');
 if s#>>'{player,hp}' is distinct from '12' or s#>'{battle,allowed}' ? 'mend'
   then raise exception 'Mend should cap at max HP'; end if;
 begin
   perform pg_temp.turn(s,'mend');
   raise exception 'Accepted Mend at full HP';
 exception when raise_exception then
   if sqlerrm<>'Already at full health' then raise; end if;
 end;
 update tinymist.encounters set deadline=clock_timestamp()-interval '1 second' where player_id=uid;
 s:=pg_temp.turn(s,'burst');
 if s#>>'{battle,log,-1,autoMine}' is distinct from 'true' or s#>>'{battle,log,-1,mine}'='burst'
   or s#>>'{battle,focus}' is distinct from '2' then raise exception 'Timeout spent Focus'; end if;
 -- A poll advances an expired round without consuming the request token.
 -- A delayed flee for the old round must not wipe the hunter's streak.
 before_move:=s;
 update tinymist.players set streak=2 where id=uid;
 update tinymist.encounters set deadline=clock_timestamp()-interval '1 second' where player_id=uid;
 s:=public.tm_world();
 begin
   perform public.tm_world('battle_flee',jsonb_build_object(
     'id',before_move#>>'{battle,id}','round',before_move#>'{battle,round}'),(before_move->>'nextRequest')::uuid);
   raise exception 'Stale flee accepted after timeout';
 exception when raise_exception then
   if sqlerrm<>'This round has already ended' then raise; end if;
 end;
 update tinymist.hunts set hp=1 where (region_x,region_y)=(110,110);
 before_move:=s;
 s:=pg_temp.turn(s,'burst');
 replay:=pg_temp.turn(before_move,'burst');
 if s#>>'{battle,result,outcome}' is distinct from 'victory' or s#>>'{battle,log,-1,damage}' is distinct from '1'
   or s#>>'{battle,result,loot,bloom}' is distinct from '1' or replay#>>'{player,resources,bloom}' is distinct from '1'
   or replay#>>'{player,streak}' is distinct from '3' or replay#>>'{player,xp}' is distinct from '22'
   then raise exception 'Lethal Burst payout or replay failed'; end if;

 -- Opening Focus, individual bonuses and stacking. Direct fixture changes only
 -- between fights, followed by ordinary timed battle actions.
 for gear in select * from (values
   ('{"artifact":"art_spark"}'::jsonb,1,5,6),
   ('{"weapon":"wep_ember","armor":"arm_briar"}',0,11,9),
   ('{"weapon":"wep_ember","armor":"arm_briar","artifact":"art_echo"}',1,16,12)
 ) g(equipment,opening,damage,healing)
 loop
   update tinymist.players set equipped=gear.equipment,hp=1 where id=uid returning * into p;
   update tinymist.hunts set hp=max_hp,returns_at='-infinity',respawn_pending=false,next_step='infinity'
     where (region_x,region_y)=(110,110);
   s:=public.tm_world('battle_start',target,p.next_request);
   if (s#>>'{battle,focus}')::int is distinct from gear.opening then raise exception 'Wrong opening Focus'; end if;
   s:=pg_temp.turn(s,'rock');
   if gear.opening=0 then s:=pg_temp.turn(s,'paper'); end if;
   s:=pg_temp.turn(s,'burst');
   if (s#>>'{battle,log,-1,damage}')::int is distinct from gear.damage then raise exception 'Wrong Burst bonus'; end if;
   if gear.opening=0 then s:=pg_temp.turn(pg_temp.turn(s,'rock'),'paper');
   else s:=pg_temp.turn(pg_temp.turn(s,'paper'),'rock'); end if;
   s:=pg_temp.turn(s,'mend');
   if (s#>>'{player,hp}')::int is distinct from gear.healing+1 then raise exception 'Wrong Mend bonus'; end if;
   s:=public.tm_world('battle_flee',jsonb_build_object(
     'id',s#>>'{battle,id}','round',s#>'{battle,round}'),(s->>'nextRequest')::uuid);
   if s#>>'{battle,result,outcome}' is distinct from 'fled' then raise exception 'Current flee failed'; end if;
 end loop;
end
$test$;
rollback;
