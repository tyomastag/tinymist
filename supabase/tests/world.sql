-- Run with psql -v ON_ERROR_STOP=1 against a disposable migrated development DB.
-- These two Auth fixtures and all world changes roll back together.
begin;
create temporary table tm_test_accounts (n integer primary key,id uuid default gen_random_uuid());
insert into tm_test_accounts(n) values (1),(2);
insert into auth.users(id,raw_app_meta_data)
 select id,jsonb_build_object('tinymist_name','Тест '||n,'tinymist_telegram_id',n::text) from tm_test_accounts;
grant select on tm_test_accounts to authenticated;
create function pg_temp.login(n int) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',a.id,'app_metadata',
   jsonb_build_object('tinymist_telegram_id',a.n::text))::text,true)::text
 from tm_test_accounts a where a.n=login.n
$$;
create function pg_temp.check_that(ok boolean,description text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Failed: %',description; end if; end $$;
create function pg_temp.ticket() returns uuid language sql as $$
 select (public.tm_world()->>'nextRequest')::uuid
$$;
set local role authenticated;
select pg_temp.login(2);
select pg_temp.check_that(public.tm_world('join')->'explored'='[0,0]'::jsonb,'initial map');
select pg_temp.login(1);
select pg_temp.check_that(jsonb_array_length(public.tm_world('join')->'players')>=1,'other player visible');
do $$
declare request_id uuid:=pg_temp.ticket(); s jsonb;
begin
 s:=public.tm_world('craft','{"id":"pick_stone"}',request_id);
 perform pg_temp.check_that(s#>>'{player,equipped,tool}'='pick_stone','craft and equip');
 s:=public.tm_world('craft','{"id":"pick_stone"}',request_id);
 perform pg_temp.check_that(s#>'{player,ownedEquip}'='["pick_stone"]'::jsonb,'retry has one result');
 s:=public.tm_world('move','{"dx":0,"dy":1}',pg_temp.ticket());
 perform pg_temp.check_that(s#>>'{player,y}'='1','walk');
 begin
   perform public.tm_world('craft','{"id":"pick_stone"}',request_id);
   raise exception 'Old ticket accepted after another committed action';
 exception when serialization_failure then null;
 end;
 s:=public.tm_world('join');
 perform pg_temp.check_that(s->'explored'='[0,0,0,1]'::jsonb,'map and location on rejoin');
 begin
   perform public.tm_world('attack',jsonb_build_object('id',(select id from tm_test_accounts where n=2)),pg_temp.ticket());
   raise exception 'Safe-zone attack was accepted';
 exception when raise_exception then
   if sqlerrm<>'Duskwatch protects you from attacks' then raise; end if;
 end;
end $$;
reset role;
-- Test terrain work just beyond the protected town apron.
update tinymist.players set x=-9,y=5 where id=(select id from tm_test_accounts where n=1);
update tinymist.players set x=-10,y=5 where id=(select id from tm_test_accounts where n=2);
insert into tinymist.tiles(x,y,base) values (-9,4,1);
set local role authenticated;
do $$
declare s jsonb;
begin
 perform pg_temp.login(1);
 s:=public.tm_world('dig','{"x":-9,"y":4}',pg_temp.ticket());
 perform pg_temp.check_that(s#>>'{player,resources,earth}'='1','dig credits material');
 s:=public.tm_world('build','{"x":-9,"y":4,"id":"earth"}',pg_temp.ticket());
 perform pg_temp.check_that(not ((s#>'{player,resources}') ? 'earth'),'build consumes material');
 perform pg_temp.login(2);
 s:=public.tm_world('sync');
 perform pg_temp.check_that(exists(select from jsonb_array_elements(s->'edits') e
   where e->>'x'='-9' and e->>'y'='4' and e#>>'{terrain,placed,0}'='earth'),'shared construction');
end $$;
reset role;
-- Keep the resource and duel fixtures next to the original quarry.
update tinymist.players set x=-1,y=5 where id=(select id from tm_test_accounts where n=1);
update tinymist.players set x=0,y=5,hp=1 where id=(select id from tm_test_accounts where n=2);
set local role authenticated;
do $$
declare s jsonb; bag_id uuid; target uuid:=(select id from tm_test_accounts where n=2);
begin
 perform pg_temp.login(1);
 s:=public.tm_world('harvest','{"x":-2,"y":5}',pg_temp.ticket());
 perform pg_temp.check_that(s#>>'{player,resources,wood}'='3','harvest and tool bonus');
 s:=public.tm_world('attack',jsonb_build_object('id',target),pg_temp.ticket());
 perform pg_temp.check_that(s#>>'{duel,status}'='active','attack starts a duel');
 s:=public.tm_world('duel_move',jsonb_build_object('id',s#>>'{duel,id}','round',1,'move','rock'),pg_temp.ticket());
 perform pg_temp.login(2);
 s:=public.tm_world('duel_move',jsonb_build_object('id',s#>>'{duel,id}','round',1,'move','scissors'),pg_temp.ticket());
 select (e->>'id')::uuid into bag_id from jsonb_array_elements(s->'lootBags') e where (e->>'ownerId')::uuid=target;
 perform pg_temp.check_that(bag_id is not null,'defeat drops persistent bag');
 perform pg_temp.login(2);
 s:=public.tm_world('join');
 perform pg_temp.check_that(s#>>'{player,y}'='0' and s#>'{player,resources}'='{}'::jsonb,'victim respawn and inventory loss');
 perform pg_temp.login(1);
 s:=public.tm_world('loot',jsonb_build_object('id',bag_id),pg_temp.ticket());
 perform pg_temp.check_that(s#>>'{player,items,pot_small}'='2','loot transferred exactly once');
 perform pg_temp.check_that(not exists(select from jsonb_array_elements(s->'lootBags') e where (e->>'id')::uuid=bag_id),'claimed bag removed');
 s:=public.tm_world('join');
 perform pg_temp.check_that(s#>>'{player,resources,wood}'='5' and s#>>'{player,items,pot_small}'='2','loot and progress survive rejoin');
end $$;
reset role;
update tinymist.players set x=0,y=6 where id=(select id from tm_test_accounts where n=1);
-- This assertion tests retries, not the current choice of natural habitat.
update tinymist.hunts set x=0,y=7,spawn_x=0,spawn_y=7,next_step='infinity'
  where (region_x,region_y)=(0,0);
set local role authenticated;
do $$
declare s jsonb; replay jsonb; k uuid:=pg_temp.ticket();
begin
 s:=public.tm_world('sync');
 perform pg_temp.check_that(exists(select from jsonb_array_elements(s->'mobs') m where m->>'x'='0' and m->>'y'='7'),'creature visible');
 s:=public.tm_world('hunt','{"x":0,"y":7,"move":"rock"}',k);
 perform pg_temp.check_that(s->>'message' is not null,'hunt resolved');
 replay:=public.tm_world('hunt','{"x":0,"y":7,"move":"rock"}',k);
 perform pg_temp.check_that(s->'message'=replay->'message' and s->'player'=replay->'player','hunt retry');
end $$;
rollback;
