-- Ordinary rare rolls always miss inside this transaction. Every rare find
-- below must come from the challenge, independent of other random draws.
begin;
create or replace function tinymist.hunt_rare_reward(sp int,mob_level int,hero_level int,event_hunt boolean,roll double precision)
returns text language sql immutable strict set search_path = '' as $$ select null::text $$;

create function pg_temp.play(state jsonb, move text) returns jsonb language sql as $$
 select public.tm_world('battle_move',jsonb_build_object(
   'id',state#>>'{battle,id}','round',state#>'{battle,round}','move',move,'flawless',true),
   (state->>'nextRequest')::uuid)
$$;

do $test$
declare
 uid uuid:=gen_random_uuid(); ticket uuid; s jsonb; last_turn jsonb; replay jsonb; challenge record;
 target jsonb:='{"x":1325,"y":1324,"flawless":true}';
begin
 insert into auth.users(id,raw_app_meta_data)
 values(uid,'{"tinymist_name":"Trophy test","tinymist_telegram_id":"713"}');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'app_metadata',
   jsonb_build_object('tinymist_telegram_id','713'))::text,true);
 insert into tinymist.players(id,name,x,y,hp,level,items,resources,next_regen)
 values(uid,'Trophy test',1324,1324,8,5,'{"scr_shadow":1,"scr_ash":1}','{}','infinity')
 returning next_request into ticket;
 insert into tinymist.tiles(x,y,base)
 select x,y,3 from generate_series(1323,1329) x cross join generate_series(1323,1329) y;
 insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp,next_step)
 values(110,110,1325,1324,6,2,10,10,'infinity');

 -- A wounded hero can start the challenge. A reflected loss deals two
 -- damage to the Cloverhorn, then the scroll deals the remaining eight.
 s:=public.tm_world('battle_start',target,ticket);
 if s#>>'{battle,flawless}' is distinct from 'true' then raise exception 'Missing challenge at level gap 3'; end if;
 s:=pg_temp.play(pg_temp.play(s,'scr_shadow'),'scissors');
 if s#>>'{battle,flawless}' is distinct from 'true' or s#>>'{player,hp}' is distinct from '8'
   or s#>>'{battle,opponent,hp}' is distinct from '8' then raise exception 'Ward broke the challenge'; end if;
 last_turn:=public.tm_world('join');
 s:=pg_temp.play(last_turn,'scr_ash');
 replay:=pg_temp.play(last_turn,'scr_ash');
 if s#>>'{battle,result,flawless}' is distinct from 'true'
   or s#>>'{battle,result,rareLoot}' is distinct from 'pot_small'
   or s#>'{battle,result,loot}' is distinct from '{"herb":1,"bloom":1,"pot_small":1}'::jsonb
   or s#>>'{player,items,pot_small}' is distinct from '1' or s#>>'{player,streak}' is distinct from '1'
   or replay->'player' is distinct from s->'player' or replay#>'{battle,result}' is distinct from s#>'{battle,result}'
   then raise exception 'Missing or repeated flawless payout'; end if;

 for challenge in select * from (values
    (2,2,12,12,true,false), -- full Root Golem, rare material
    (2,2,12,12,true,true),  -- damage followed by healing
    (2,2,11,12,false,false), -- another player already hit it
    (6,2,12,12,false,false), -- level gap 4
    (1,1,9,9,false,false)    -- starter level
 ) c(hero,lvl,hp,max_hp,eligible,take_hit)
 loop
   update tinymist.players set hp=12,level=challenge.hero,resources='{}',items='{"scr_ash":2,"pot_small":1}'
     where id=uid returning next_request into ticket;
   update tinymist.hunts set species=3,hp=challenge.hp,max_hp=challenge.max_hp,level=challenge.lvl,
     returns_at='-infinity',respawn_pending=false,next_step='infinity'
     where (region_x,region_y)=(110,110);
   s:=public.tm_world('battle_start',target,ticket);
   if (s#>>'{battle,flawless}')::boolean is distinct from challenge.eligible then
     raise exception 'Wrong eligibility for %',challenge; end if;
   if challenge.take_hit then
     update tinymist.encounters set enemy_move='rock' where player_id=uid;
     s:=pg_temp.play(s,'scissors');
     if s#>>'{battle,flawless}' is distinct from 'false' or (s#>>'{player,hp}')::int>=12
       then raise exception 'Damage did not end the challenge'; end if;
     s:=pg_temp.play(s,'pot_small');
     if s#>>'{battle,flawless}' is distinct from 'false' or s#>>'{player,hp}' is distinct from '12'
       then raise exception 'Healing reset the challenge'; end if;
   end if;
   s:=pg_temp.play(pg_temp.play(s,'scr_ash'),'scr_ash');
   if s#>>'{battle,result,outcome}' is distinct from 'victory' then raise exception 'Missing victory'; end if;
   if challenge.eligible and not challenge.take_hit then
     if s#>>'{battle,result,flawless}' is distinct from 'true'
       or s#>>'{battle,result,rareLoot}' is distinct from 'essence'
       or s#>>'{player,resources,essence}' is distinct from '1'
       then raise exception 'Missing guaranteed material'; end if;
   elsif s#>'{battle,result}' ?| array['flawless','rareLoot'] or s#>'{player,resources}' ? 'essence' then
     raise exception 'Unqualified victory guaranteed loot for %',challenge;
   end if;
 end loop;
end
$test$;
rollback;
