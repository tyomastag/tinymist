-- Exercise proximity, private delivery and the path an observer receives at the town gate.
begin;
create temporary table tm_social_players(n int primary key,id uuid default gen_random_uuid());
insert into tm_social_players(n) values (1),(2),(3);
insert into auth.users(id,raw_app_meta_data)
 select id,jsonb_build_object('tinymist_name','Тест '||n,'tinymist_telegram_id',n::text) from tm_social_players;
insert into tinymist.players(id,name,x,y)
 select id,'Тест '||n,0,case n when 1 then 2 when 2 then 3 else 0 end from tm_social_players;
grant select on tm_social_players to authenticated;

create function pg_temp.social(n int, act text default 'sync',args jsonb default '{}',ticket uuid default null)
 returns jsonb language plpgsql as $$
begin
 perform set_config('request.jwt.claims', jsonb_build_object('sub',a.id,'app_metadata',
   jsonb_build_object('tinymist_telegram_id',a.n::text))::text,true) from tm_social_players a where a.n=social.n;
 return public.tm_world(act,args,coalesce(ticket,(public.tm_world()->>'nextRequest')::uuid));
end $$;
create function pg_temp.verify(ok boolean, why text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Social check failed: %',why; end if; end $$;
set local role authenticated;
do $$
declare
 target jsonb:=jsonb_build_object('id',(select id from tm_social_players where n=2));
 args jsonb:=target||'{"text":"У ворот"}';
 s jsonb; k uuid;
begin
 k:=(pg_temp.social(1)->>'nextRequest')::uuid;
 perform pg_temp.social(1,'message',args,k);
 perform pg_temp.social(1,'message',args,k);
 s:=pg_temp.social(2);
 perform pg_temp.verify(s#>>'{messages,0,text}'='У ворот' and jsonb_array_length(s->'messages')=1,'private message and replay');
 perform pg_temp.verify(pg_temp.social(3)->'messages'='[]','third player cannot read private mail');
 begin
   perform pg_temp.social(1,'poke',target);
   raise exception 'Pushed player out of safe town';
 exception when raise_exception then
   if sqlerrm<>'You cannot nudge a player across this boundary' then raise; end if;
 end;
 s:=pg_temp.social(1,'move','{"dx":0,"dy":1}');
 perform pg_temp.verify(s#>>'{player,y}'='3','occupied gate is passable');
end $$;
reset role;
update tinymist.players set next_move='-infinity' where id=(select id from tm_social_players where n=1);
set local role authenticated;
do $$
declare s jsonb; peer jsonb; target jsonb:=jsonb_build_object('id',(select id from tm_social_players where n=2));
begin
 perform pg_temp.social(1,'move','{"dx":0,"dy":1}');
 select p into peer from jsonb_array_elements(pg_temp.social(2)->'players') p where p->>'id'=(select id::text from tm_social_players where n=1);
 perform pg_temp.verify(peer->>'y'='4' and jsonb_array_length(peer->'steps')=2 and
   peer#>>'{steps,0,2}'='2' and peer#>>'{steps,1,2}'='3','observer sees both steps through gate');
 perform pg_temp.social(1,'poke',target);
 s:=pg_temp.social(2);
 perform pg_temp.verify(s#>>'{player,y}'='2' and s#>>'{player,hp}'='12' and s#>>'{player,steps,0,4}'='2','poke moves one tile without damage');
end $$;
reset role;
update tinymist.players set x=0,y=5 where id=(select id from tm_social_players where n=2);
set local role authenticated;
do $$
declare attacker jsonb; defender jsonb; round_args jsonb;
begin
 attacker:=pg_temp.social(1,'attack',jsonb_build_object('id',(select id from tm_social_players where n=2)));
 defender:=pg_temp.social(2);
 perform pg_temp.verify(attacker#>>'{duel,status}'='active' and defender#>>'{duel,status}'='active'
   and attacker#>>'{duel,id}'=defender#>>'{duel,id}' and defender#>>'{player,hp}'='12','attack opens the same duel without dealing damage');
 round_args:=jsonb_build_object('id',attacker#>>'{duel,id}','round',1);
 perform pg_temp.social(1,'duel_move',round_args||'{"move":"rock"}');
 defender:=pg_temp.social(2);
 perform pg_temp.verify(defender#>>'{duel,opponentReady}'='true' and defender#>>'{duel,myMove}' is null
   and defender#>>'{player,hp}'='12','round waits for defender');
 defender:=pg_temp.social(2,'duel_move',round_args||'{"move":"scissors"}');
 attacker:=pg_temp.social(1);
 perform pg_temp.verify(attacker#>>'{duel,round}'='2' and defender#>>'{duel,round}'='2'
   and attacker#>>'{duel,lastRound,mine}'='rock' and defender#>>'{duel,lastRound,mine}'='scissors'
   and (defender#>>'{player,hp}')::int<12,'both choices resolve round and apply damage');
end $$;
rollback;
