-- Run after all migrations against a disposable migrated development database.
begin;
create temporary table tm_traders(n int primary key,id uuid default gen_random_uuid());
insert into tm_traders(n) values (1),(2),(3);
insert into auth.users(id,raw_app_meta_data)
  select id,jsonb_build_object('tinymist_name','Торговец '||n,'tinymist_telegram_id',n::text) from tm_traders;
insert into tinymist.players(id,name) select id,'Торговец '||n from tm_traders;
update tinymist.players set owned='{pick_stone,wep_bone}',equipped='{"tool":"pick_stone"}' where id=(select id from tm_traders where n=1);
update tinymist.players set resources='{"iron":3}',discovered='{iron}' where id=(select id from tm_traders where n=2);
grant select on tm_traders to authenticated;
create function pg_temp.trade_login(n int) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',a.id,'app_metadata',jsonb_build_object('tinymist_telegram_id',a.n::text))::text,true)
  from tm_traders a where a.n=trade_login.n
$$;
create function pg_temp.act(n int, act text default 'sync',args jsonb default '{}',ticket uuid default null) returns jsonb language plpgsql as $$
begin
  perform pg_temp.trade_login(n);
  return public.tm_world(act,args,coalesce(ticket,(public.tm_world()->>'nextRequest')::uuid));
end $$;
create function pg_temp.check_trade(ok boolean, why text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Failed trade check: %',why; end if; end $$;
create function pg_temp.reject(n int, act text,args jsonb,expected text) returns void language plpgsql as $$
begin
  begin perform pg_temp.act(n,act,args);
  exception when raise_exception then
    if sqlerrm=expected then return; end if;
    raise;
  end;
  raise exception 'Expected % to reject: %',act,expected;
end $$;
set local role authenticated;
do $$
declare
  invite jsonb:=jsonb_build_object('target',(select id from tm_traders where n=2)); trade_args jsonb; s jsonb; ticket uuid;
begin
  s:=pg_temp.act(1,'trade_invite',invite);
  trade_args:=jsonb_build_object('id',s#>>'{trade,id}');
  perform pg_temp.check_trade(s#>>'{trade,incoming}'='false','outgoing invite');
  s:=pg_temp.act(2);
  perform pg_temp.check_trade(s#>>'{trade,status}'='pending' and s#>>'{trade,incoming}'='true','incoming invite');
  perform pg_temp.check_trade(pg_temp.act(3)->'trade'='null','other player cannot see offer');
  perform pg_temp.reject(1,'trade_accept',trade_args,'Приглашение недоступно');
  perform pg_temp.reject(3,'trade_accept',trade_args,'Этот обмен уже закрыт');
  perform pg_temp.act(2,'trade_decline',trade_args);
  s:=pg_temp.act(1);
  perform pg_temp.check_trade(s->'trade'='null' and s#>>'{tradeNotice,id}'=trade_args->>'id','decline reported');

  s:=pg_temp.act(1,'trade_invite',invite);
  trade_args:=jsonb_build_object('id',s#>>'{trade,id}');
  s:=pg_temp.act(2,'trade_accept',trade_args);
  perform pg_temp.check_trade(s#>>'{trade,status}'='open' and pg_temp.act(1)#>>'{trade,status}'='open','two-sided window');
  perform pg_temp.reject(1,'trade_offer',trade_args||'{"revision":0,"offer":{"pick_stone":1}}','Передать можно только снаряжение из сумки. Надетое снаряжение сначала снимите.');
  perform pg_temp.reject(1,'trade_offer',trade_args||'{"revision":0,"offer":{"wood":3}}','Недостаточно материалов');
  perform pg_temp.reject(1,'trade_offer',trade_args||'{"revision":0,"offer":{"wood":-1}}','Укажите целое положительное количество');
  perform pg_temp.act(1,'trade_offer',trade_args||'{"revision":0,"offer":{"wood":2,"wep_bone":1,"pot_small":1}}');
  s:=pg_temp.act(2);
  perform pg_temp.check_trade(s#>'{trade,theirs}'='{"wood":2,"wep_bone":1,"pot_small":1}','peer sees offer');
  perform pg_temp.act(1,'trade_confirm',trade_args||'{"revision":1}');
  s:=pg_temp.act(2,'trade_offer',trade_args||'{"revision":1,"offer":{"iron":3}}');
  perform pg_temp.check_trade(s#>>'{trade,theirReady}'='false' and s#>>'{trade,myReady}'='false','edits revoke confirmation');
  perform pg_temp.reject(1,'trade_confirm',trade_args||'{"revision":1}','Предложение изменилось. Проверьте предметы ещё раз');
  s:=pg_temp.act(2,'trade_confirm',trade_args||'{"revision":2}');
  perform pg_temp.check_trade(s#>'{player,resources}'='{"iron":3}','first confirmation has no transfer');
  ticket:=(pg_temp.act(1)->>'nextRequest')::uuid;
  s:=pg_temp.act(1,'trade_confirm',trade_args||'{"revision":2}',ticket);
  perform pg_temp.check_trade(s->'trade'='null' and s#>'{player,resources}'='{"stone":2,"herb":2,"iron":3}' and s#>'{player,items}'='{}'
    and s#>'{player,ownedEquip}'='["pick_stone"]' and s#>'{player,equipped}'='{"tool":"pick_stone"}' and (s->'discovered')?'iron','sender transfer');
  perform pg_temp.check_trade(pg_temp.act(1,'trade_confirm',trade_args||'{"revision":2}',ticket)->'player'=s->'player','completion retry is idempotent');
  s:=pg_temp.act(2);
  perform pg_temp.check_trade(s->'trade'='null' and s#>>'{tradeNotice,id}'=trade_args->>'id' and s#>'{player,resources}'='{"wood":2}' and s#>'{player,items}'='{"pot_small":2}'
    and s#>'{player,ownedEquip}'='["wep_bone"]' and s#>'{player,equipped}'='{}' and (s->'discovered')?'wood','recipient transfer');
  s:=pg_temp.act(1,'trade_invite',invite);
  trade_args:=jsonb_build_object('id',s#>>'{trade,id}');
  perform pg_temp.act(2,'trade_accept',trade_args);
  perform pg_temp.act(1,'trade_offer',trade_args||'{"revision":0,"offer":{"iron":1}}');
  perform pg_temp.act(1,'trade_confirm',trade_args||'{"revision":1}');
  perform pg_temp.act(2,'trade_cancel',trade_args);
  s:=pg_temp.act(1);
  perform pg_temp.check_trade(s#>>'{player,resources,iron}'='3' and s#>>'{tradeNotice,id}'=trade_args->>'id','cancel after confirmation preserves inventory');
  perform pg_temp.act(1,'trade_invite',invite);
end $$;
reset role;
update tinymist.trades set expires_at=now()-interval '1 second' where sender_id=(select id from tm_traders where n=1);
set local role authenticated;
do $$
declare s jsonb;
begin
  perform pg_temp.check_trade(pg_temp.act(2)->'trade'='null','expired invite vanishes');
  s:=pg_temp.act(3,'trade_invite',jsonb_build_object('target',(select id from tm_traders where n=2)));
  perform pg_temp.check_trade(s#>>'{trade,status}'='pending','expired invite frees participant');
end $$;
rollback;
