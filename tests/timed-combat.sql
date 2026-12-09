-- Production-compatible smoke scenarios. Fixtures and gameplay always roll back.
begin;
-- Use a distant fixture site so live structures and hunting do not affect the smoke test.
insert into tinymist.tiles(x,y,base) values (982008,982007,1),(982008,982008,1),(982008,982009,1);
insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp)
 values (81834,81833,982008,982007,0,1,1,9);
create temporary table tm_fighters(n int primary key,id uuid default gen_random_uuid());
insert into tm_fighters(n) values (1),(2);
insert into auth.users(id,raw_app_meta_data)
 select id,jsonb_build_object('tinymist_name','Тест боя '||n,'tinymist_telegram_id',n::text) from tm_fighters;
insert into tinymist.players(id,name,x,y,hp,owned,equipped)
 select id,'Тест боя '||n,982008,982007+n,12,'{pick_stone}','{"tool":"pick_stone"}' from tm_fighters;
grant select on tm_fighters to authenticated;
create function pg_temp.battle_check(ok boolean, why text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Timed battle check failed: %',why; end if; end $$;
create function pg_temp.combat(n int, act text default 'sync',args jsonb default '{}') returns jsonb language plpgsql as $$
begin
 perform set_config('request.jwt.claims', jsonb_build_object('sub',a.id,'app_metadata',
   jsonb_build_object('tinymist_telegram_id',a.n::text))::text,true) from tm_fighters a where a.n=combat.n;
 return public.tm_world(act,args,case when act not in ('join','sync') then (public.tm_world()->>'nextRequest')::uuid end);
end $$;
set local role authenticated;
do $$
declare a jsonb; b jsonb; turn jsonb;
begin
 a:=pg_temp.combat(1,'attack',jsonb_build_object('id',(select id from tm_fighters where n=2)));
 b:=pg_temp.combat(2);
 perform pg_temp.battle_check(a#>>'{battle,kind}'='pvp' and a#>>'{battle,id}'=b#>>'{battle,id}'
   and (a#>>'{battle,deadline}')::timestamptz between clock_timestamp()+interval '8 seconds' and clock_timestamp()+interval '10 seconds',
   'shared ten-second turn');
 perform pg_temp.battle_check(a#>>'{battle,opponent,str}'='5' and a#>>'{battle,opponent,skin}'='ghost'
   and a#>>'{battle,opponent,equipped,tool}'='pick_stone' and a#>'{battle,opponent,items}' is null,'public stats and equipped items without inventory');
 turn:=jsonb_build_object('id',a#>>'{battle,id}','round',1);
 perform pg_temp.combat(1,'battle_move',turn||'{"move":"rock"}');
 b:=pg_temp.combat(2);
 perform pg_temp.battle_check(b#>>'{battle,opponentReady}'='true' and b#>>'{battle,myMove}' is null
   and b#>'{battle,log}'='[]','first choice private');
end $$;
reset role;
update tinymist.duels set deadline=clock_timestamp()-interval '1 second' where attacker=(select id from tm_fighters where n=1);
set local role authenticated;
do $$
declare a jsonb; b jsonb;
begin
 b:=pg_temp.combat(2);
 a:=pg_temp.combat(1);
 perform pg_temp.battle_check(a#>>'{battle,round}'='2' and b#>>'{battle,round}'='2'
   and a#>>'{battle,log,0,mine}'='rock' and b#>>'{battle,log,0,autoMine}'='true'
   and b#>>'{battle,log,0,autoTheirs}'='false','timer keeps the submitted choice and makes one missing choice');
end $$;
reset role;
update tinymist.players set hp=1 where id=(select id from tm_fighters where n=2);
set local role authenticated;
do $$
declare a jsonb; b jsonb; turn jsonb;
begin
 a:=pg_temp.combat(1);
 turn:=jsonb_build_object('id',a#>>'{battle,id}','round',2);
 perform pg_temp.combat(1,'battle_move',turn||'{"move":"rock"}');
 b:=pg_temp.combat(2,'battle_move',turn||'{"move":"scissors"}');
 a:=pg_temp.combat(1);
 perform pg_temp.battle_check(b#>>'{battle,result,outcome}'='defeat' and b#>>'{battle,result,lootMode}'='dropped'
   and a#>>'{battle,result,outcome}'='victory' and a#>>'{battle,result,lootMode}'='bag'
   and a#>>'{battle,result,loot,pick_stone}'='1' and a#>>'{battle,result,xp}'='10','PvP XP and actual dropped loot');
end $$;
reset role;
update tinymist.hunts set hp=1 where (x,y)=(982008,982007);
update tinymist.players set items='{"scr_ash":1}',xp=29 where id=(select id from tm_fighters where n=1);
set local role authenticated;
do $$
declare battle jsonb; state jsonb; target jsonb;
begin
 battle:=pg_temp.combat(1,'battle_start','{"x":982008,"y":982007}')->'battle';
 perform pg_temp.battle_check(battle->>'kind'='pve' and battle->>'round'='1' and (battle->'allowed')?'scr_ash',
  'PvE starts same battle protocol with scrolls');
 target:=jsonb_build_object('id',battle->>'id','round',1,'move','scr_ash');
 state:=pg_temp.combat(1,'battle_move',target);
 perform pg_temp.battle_check(state#>>'{battle,result,outcome}'='victory' and state#>>'{battle,result,xp}'='22'
   and state#>>'{battle,result,lootMode}'='inventory' and state#>>'{battle,result,levelUps}'='1'
   and state#>>'{battle,log,0,damage}'='1' and not (state#>'{player,items}'?'scr_ash'),'logged PvE win debits scroll and awards one level');
end $$;
reset role;
update tinymist.hunts set returns_at='-infinity',hp=max_hp,respawn_pending=false where (x,y)=(982008,982007);
set local role authenticated;
select pg_temp.combat(1,'battle_start','{"x":982008,"y":982007}')->'battle'->>'status';
reset role;
update tinymist.encounters set deadline=clock_timestamp()-interval '1 second' where player_id=(select id from tm_fighters where n=1);
set local role authenticated;
select pg_temp.battle_check(pg_temp.combat(1)#>>'{battle,log,0,autoMine}'='true','PvE timeout makes a server choice');
rollback;
