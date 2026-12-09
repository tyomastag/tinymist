-- Private messages are delivered in the same authenticated snapshots as world state.
create table tinymist.messages (
  id bigint generated always as identity primary key,
  sender uuid not null references tinymist.players on delete cascade,
  recipient uuid not null references tinymist.players on delete cascade,
  body text not null check (length(body) between 1 and 240),
  sent_at timestamptz not null default clock_timestamp()
);
create index tm_messages_sender on tinymist.messages(sender,id desc);
create index tm_messages_recipient on tinymist.messages(recipient,id desc);
alter table tinymist.messages enable row level security;
revoke all on tinymist.messages from public, anon, authenticated;

create function tinymist.mailbox(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id::text,'fromId',m.sender,'fromName',s.name,
   'toId',m.recipient,'toName',r.name,'text',m.body) order by m.id),'[]'::jsonb)
 from (select * from (
   (select * from tinymist.messages where sender=uid order by id desc limit 40)
   union all
   (select * from tinymist.messages where recipient=uid order by id desc limit 40)
 ) recent order by id desc limit 40) m
 join tinymist.players s on s.id=m.sender join tinymist.players r on r.id=m.recipient
$$;

create function tinymist.send_message(p tinymist.players, peer tinymist.players, body text) returns text
language plpgsql set search_path = '' as $$
begin
 body:=btrim(body, E' \t\r\n');
 if body is null or length(body) not between 1 and 240 then raise exception 'Введите от 1 до 240 символов'; end if;
 if not (peer.seen>clock_timestamp()-interval '30 seconds' and
   greatest(abs(p.x-peer.x),abs(p.y-peer.y))<=32) and not exists (
   select from tinymist.messages where (sender,recipient) in ((p.id,peer.id),(peer.id,p.id))
 ) then raise exception 'Начать переписку можно с игроком поблизости'; end if;
 if (select sent_at from tinymist.messages where sender=p.id order by id desc limit 1)>clock_timestamp()-interval '1 second' then
   raise exception 'Подождите секунду перед следующим сообщением';
 end if;
 insert into tinymist.messages(sender,recipient,body) values(p.id,peer.id,body);
 return null;
end $$;

alter table tinymist.players add column next_poke timestamptz not null default '-infinity';
-- A bounded trail lets observers replay turns even when several moves fall between polls.
alter table tinymist.players add column steps jsonb not null default '[]';
create function tinymist.record_step() returns trigger
language plpgsql set search_path = '' as $$
declare stamp bigint; trail jsonb:=old.steps;
begin
 if greatest(abs(new.x-old.x),abs(new.y-old.y))=1 and
   (new.next_move<>old.next_move or new.next_poke<>old.next_poke) then
   stamp:=greatest(floor(extract(epoch from clock_timestamp())*1000)::bigint,
     (trail->-1->>0)::bigint+1);
   if jsonb_array_length(trail)>=16 then trail:=trail-0; end if;
   new.steps:=trail||jsonb_build_array(jsonb_build_array(stamp,old.x,old.y,new.x,new.y));
 else
   new.steps:='[]';
 end if;
 return new;
end $$;
create trigger tm_record_step before update of x,y on tinymist.players for each row
 when (old.x<>new.x or old.y<>new.y) execute function tinymist.record_step();

alter function tinymist.visible(tinymist.players) rename to player_profile;
create function tinymist.visible(p tinymist.players) returns jsonb language sql stable set search_path = '' as $$
 select tinymist.player_profile(p)||jsonb_build_object('steps',p.steps)
$$;
revoke all on function tinymist.record_step(),tinymist.visible(tinymist.players) from public,anon,authenticated;

create function tinymist.poke(p tinymist.players, peer tinymist.players) returns text
language plpgsql set search_path = '' as $$
declare
 dx int:=sign(peer.x-p.x); dy int:=sign(peer.y-p.y); tx int; ty int;
 h int:=tinymist.height_at(peer.x,peer.y); stamp timestamptz:=clock_timestamp();
begin
 if peer.seen<stamp-interval '30 seconds' then raise exception 'Игрок недоступен'; end if;
 if greatest(abs(peer.x-p.x),abs(peer.y-p.y))>1 then raise exception 'Подойдите к игроку'; end if;
 if dx=0 and dy=0 then dy:=1; end if;
 tx:=peer.x+dx; ty:=peer.y+dy;
 if p.next_poke>stamp or peer.next_poke>stamp then raise exception 'Подождите перед следующим толчком'; end if;
 if abs(tx)>1000000 or abs(ty)>1000000 or
   (tinymist.safe(peer.x,peer.y) and not tinymist.safe(tx,ty)) then
   raise exception 'Нельзя вытолкнуть игрока за границу';
 end if;
 perform pg_advisory_xact_lock(tx,ty);
 if not tinymist.walkable(peer.x,peer.y,tinymist.height_at(p.x,p.y)) or
    (p.x<>peer.x and p.y<>peer.y and
     (not tinymist.walkable(peer.x,p.y,tinymist.height_at(p.x,p.y)) or
      not tinymist.walkable(p.x,peer.y,tinymist.height_at(p.x,p.y)))) or
    not tinymist.walkable(tx,ty,h) or tinymist.mob_at(tx,ty) or
    (dx<>0 and dy<>0 and (not tinymist.walkable(tx,peer.y,h) or not tinymist.walkable(peer.x,ty,h))) then
   raise exception 'Некуда оттолкнуть игрока';
 end if;
 update tinymist.players set next_poke=stamp+interval '4 seconds' where id=p.id;
 update tinymist.players set next_poke=stamp+interval '4 seconds',x=tx,y=ty where id=peer.id;
 insert into tinymist.visits values(peer.id,tx,ty) on conflict do nothing;
 return peer.name||' отодвинулся на клетку';
end $$;

alter function tinymist.snapshot(tinymist.players,boolean,text) rename to map_snapshot;
create function tinymist.snapshot(p tinymist.players,include_history boolean,msg text) returns jsonb
language sql set search_path = '' as $$
 select tinymist.map_snapshot(p,include_history,msg) || jsonb_build_object(
   'messages',tinymist.mailbox(p.id),'duel',tinymist.duel_snapshot(p.id),
   'trade',tinymist.trade_snapshot(p.id),'tradeNotice',tinymist.trade_notice(p.id))
$$;

create or replace function tinymist.world(p_action text,p_args jsonb,p_request uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 uid uuid:=auth.uid(); p tinymist.players; peer tinymist.players; target uuid;
 telegram_name text; stamp timestamptz; dx int; dy int; tx int; ty int; height int;
 actor_stats record; msg text; receipt tinymist.receipts;
begin
 select coalesce(nullif(left(u.raw_app_meta_data->>'tinymist_name',48),''),'Призрак') into telegram_name
 from auth.users u where u.id=uid and u.raw_app_meta_data->>'tinymist_telegram_id' ~ '^[1-9][0-9]{0,18}$'
   and u.raw_app_meta_data->>'tinymist_telegram_id'=auth.jwt()->'app_metadata'->>'tinymist_telegram_id';
 if not found then raise exception using errcode='42501',message='Войдите через Telegram'; end if;
 if p_action is null or p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>4096
    or p_action not in ('join','sync','move','craft','equip','unequip','heal','stat','return','attack','loot','build','dig','harvest','hunt',
      'trade_invite','trade_accept','trade_decline','trade_cancel','trade_offer','trade_confirm',
      'message','poke','duel_move') then
   raise exception 'Неизвестное действие';
 end if;
 if p_action='join' then
   insert into tinymist.players(id,name) values(uid,telegram_name) on conflict do nothing;
   insert into tinymist.visits values(uid,0,0) on conflict do nothing;
 elsif p_action not in ('sync') and p_request is null then raise exception 'Требуется идентификатор действия'; end if;
 if p_action in ('attack','poke','message') then target:=(p_args->>'id')::uuid;
 elsif p_action='trade_invite' then target:=(p_args->>'target')::uuid;
 elsif p_action in ('trade_accept','trade_decline','trade_cancel','trade_offer','trade_confirm') then
   target:=tinymist.trade_peer(uid,(p_args->>'id')::uuid);
 elsif p_action='duel_move' then target:=tinymist.duel_peer(uid,(p_args->>'id')::uuid);
 end if;
 perform id from tinymist.players where id in (uid,target) order by id for no key update;
 select * into p from tinymist.players where id=uid;
 if not found then raise exception 'Сначала войдите в мир'; end if;
 stamp:=clock_timestamp();
 if p_action not in ('join','sync') then
   -- One single-use ticket per player. Only the last acknowledgement is needed:
   -- an older ticket can never match the current one and will never execute twice.
   if p_request<>p.next_request then
     select * into receipt from tinymist.receipts where player_id=uid and request_id=p_request
       and action=p_action and args=p_args;
     if found then return tinymist.snapshot(p,false,receipt.message); end if;
     raise exception using errcode='40001',message='Ход устарел. Мир изменился в другой вкладке';
   end if;
 end if;
 if p_action in ('message','poke','trade_invite','attack') then
   select * into peer from tinymist.players where id=target and id<>uid;
   if not found then raise exception 'Игрок недоступен'; end if;
 end if;
 if p_action not in ('join','sync','duel_move','message') and tinymist.duel_active(uid) then
   raise exception 'Сначала завершите поединок';
 end if;
 if p_action in ('poke','trade_invite','trade_accept') and tinymist.duel_active(target) then
   raise exception 'Игрок участвует в поединке';
 end if;
 if p_action not in ('join','sync','message','attack','trade_offer','trade_confirm','trade_cancel')
    and tinymist.trade_snapshot(uid)->>'status'='open' then raise exception 'Сначала завершите обмен'; end if;
 if p_action='poke' and tinymist.trade_snapshot(target)->>'status'='open' then raise exception 'Игрок занят обменом'; end if;
 if p.hp < (select s.max_hp from tinymist.stats(p) s) and p.next_regen<=stamp then
   p.hp:=p.hp+1; p.next_regen:=stamp+interval '60 seconds';
 end if;
 p.name:=telegram_name;
 if p_action='move' then
   dx:=(p_args->>'dx')::int; dy:=(p_args->>'dy')::int;
   if dx is null or dy is null or dx not between -1 and 1 or dy not between -1 and 1 or (dx=0 and dy=0) then raise exception 'Некорректный шаг'; end if;
   if stamp<p.next_move then raise exception 'Слишком быстрый шаг'; end if;
   tx:=p.x+dx; ty:=p.y+dy;
   if abs(tx)>1000000 or abs(ty)>1000000 then raise exception 'Достигнута граница мира'; end if;
   perform pg_advisory_xact_lock(tx,ty);
   height:=tinymist.height_at(p.x,p.y);
   if tinymist.mob_at(tx,ty) or not tinymist.walkable(tx,ty,height) or (dx<>0 and dy<>0 and
      (not tinymist.walkable(tx,p.y,height) or not tinymist.walkable(p.x,ty,height))) then raise exception 'Проход закрыт'; end if;
   p.x:=tx; p.y:=ty;
   select * into actor_stats from tinymist.stats(p);
   p.next_move:=stamp+greatest(100,160-actor_stats.spd*3)*interval '1 millisecond';
 elsif p_action in ('build','dig','harvest') then
   p:=tinymist.terrain_action(p,p_action,(p_args->>'x')::int,(p_args->>'y')::int,p_args->>'id');
 elsif p_action in ('craft','equip','unequip','heal','stat','return') then
   p:=tinymist.manage_item(p,p_action,p_args->>'id');
 elsif p_action='loot' then
   p:=tinymist.pickup(p,(p_args->>'id')::uuid); msg:='Добыча в вашей сумке';
 elsif p_action in ('attack','duel_move') then
   perform tinymist.update_player(p);
   msg:=tinymist.duel_action(uid,p_action,p_args);
   if p_action='attack' then
     perform tinymist.cancel_trades(uid,target);
   end if;
   select * into strict p from tinymist.players where id=uid;
 elsif p_action in ('trade_invite','trade_accept','trade_decline','trade_cancel','trade_offer','trade_confirm') then
   perform tinymist.update_player(p);
   msg:=tinymist.trade_action(uid,p_action,p_args);
   select * into strict p from tinymist.players where id=uid;
 elsif p_action='message' then
   msg:=tinymist.send_message(p,peer,p_args->>'text');
 elsif p_action='poke' then
   msg:=tinymist.poke(p,peer);
 elsif p_action='hunt' then
   -- PvE resolves its own inventory/combat changes while this player's row remains locked.
   perform tinymist.update_player(p);
   msg:=tinymist.hunt(uid,(p_args->>'x')::int,(p_args->>'y')::int,p_args->>'move');
   select * into p from tinymist.players where id=uid;
 end if;
 if p_action='move' and p.murder_until>stamp then
   perform tinymist.update_player(p);
   msg:=tinymist.murder_ambush(uid);
   select * into strict p from tinymist.players where id=uid;
 end if;
 if p_action in ('move','return') then insert into tinymist.visits values(uid,p.x,p.y) on conflict do nothing; end if;
 if p_action not in ('join','sync') then
   p.next_request:=gen_random_uuid();
   insert into tinymist.receipts values(uid,p_request,p_action,p_args,msg)
   on conflict(player_id) do update set request_id=excluded.request_id,action=excluded.action,
     args=excluded.args,message=excluded.message;
 end if;
 -- Idle polling only writes the heartbeat once every five seconds.
 if p_action not in ('sync','join') or p.seen<=stamp-interval '5 seconds'
   or p is distinct from (select old from tinymist.players old where old.id=uid) then
   p.seen:=stamp;
   perform tinymist.update_player(p);
   -- A position update also records the authoritative trail in a BEFORE trigger.
   select * into strict p from tinymist.players where id=uid;
 end if;
 return tinymist.snapshot(p,p_action='join',msg);
end $$;

revoke all on function tinymist.mailbox(uuid), tinymist.send_message(tinymist.players,tinymist.players,text),
 tinymist.poke(tinymist.players,tinymist.players), tinymist.snapshot(tinymist.players,boolean,text)
 from public,anon,authenticated;
