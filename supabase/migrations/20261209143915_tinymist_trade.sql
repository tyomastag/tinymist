-- A trade holds offers, not inventory. Both original inventories are validated and
-- exchanged in the final confirmation transaction, under both players' row locks.
create table tinymist.trades (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references tinymist.players on delete cascade,
  recipient_id uuid not null references tinymist.players on delete cascade,
  status text not null default 'pending' check (status in ('pending','open')),
  sender_offer jsonb not null default '{}',
  recipient_offer jsonb not null default '{}',
  sender_ready boolean not null default false,
  recipient_ready boolean not null default false,
  revision integer not null default 0,
  expires_at timestamptz not null default (now()+interval '60 seconds'),
  check (sender_id <> recipient_id)
);
create index tm_trades_sender on tinymist.trades(sender_id);
create index tm_trades_recipient on tinymist.trades(recipient_id);
create table tinymist.trade_notices (
  player_id uuid primary key references tinymist.players on delete cascade,
  trade_id uuid not null,
  message text not null,
  expires_at timestamptz not null
);
alter table tinymist.trades enable row level security;
alter table tinymist.trade_notices enable row level security;
revoke all on tinymist.trades, tinymist.trade_notices from public, anon, authenticated;

create function tinymist.trade_peer(uid uuid, trade_id uuid) returns uuid
language sql stable set search_path = '' as $$
  select case when t.sender_id=uid then t.recipient_id else t.sender_id end
    from tinymist.trades t where t.id=trade_id and uid in (t.sender_id,t.recipient_id)
$$;

create function tinymist.trade_snapshot(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',t.id,'status',t.status,'incoming',t.recipient_id=uid,
    'peerId',p.id,'peerName',p.name,'revision',t.revision,
    'mine',case when t.sender_id=uid then t.sender_offer else t.recipient_offer end,
    'theirs',case when t.sender_id=uid then t.recipient_offer else t.sender_offer end,
    'myReady',case when t.sender_id=uid then t.sender_ready else t.recipient_ready end,
    'theirReady',case when t.sender_id=uid then t.recipient_ready else t.sender_ready end)
  from tinymist.trades t join tinymist.players p on p.id=case when t.sender_id=uid then t.recipient_id else t.sender_id end
  where uid in (t.sender_id,t.recipient_id) and t.expires_at>now()
$$;

create function tinymist.trade_notice(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',trade_id,'message',message) from tinymist.trade_notices
    where player_id=uid and expires_at>now()
$$;

create function tinymist.close_trade(t tinymist.trades, actor uuid, notice text) returns void
language plpgsql set search_path = '' as $$
begin
  delete from tinymist.trades where id=t.id;
  if found and t.expires_at>now() then
    insert into tinymist.trade_notices values
      (case when actor=t.sender_id then t.recipient_id else t.sender_id end,t.id,notice,now()+interval '5 minutes')
    on conflict (player_id) do update set trade_id=excluded.trade_id,message=excluded.message,expires_at=excluded.expires_at;
  end if;
end $$;

create function tinymist.cancel_trades(uid uuid, other_uid uuid default null) returns void
language plpgsql set search_path = '' as $$
declare t tinymist.trades;
begin
  for t in select * from tinymist.trades where uid in (sender_id,recipient_id)
    or other_uid in (sender_id,recipient_id) order by id for update loop
    perform tinymist.close_trade(t,case when uid in (t.sender_id,t.recipient_id) then uid else other_uid end,
      'Обмен прерван. Предметы остались у владельцев.');
  end loop;
end $$;

-- Negative transfer removes only owned stock, positive transfer discovers incoming
-- resources. Gear has unique ownership per player and must be unequipped to trade.
create function tinymist.trade_inventory(p tinymist.players, offer jsonb, direction int) returns tinymist.players
language plpgsql stable set search_path = '' as $$
declare entry record; qty int; recipe tinymist.recipes;
begin
  if jsonb_typeof(offer) is distinct from 'object' or direction not in (-1,1) then raise exception 'Некорректное предложение'; end if;
  for entry in select * from jsonb_each(offer) loop
    if jsonb_typeof(entry.value)<>'number' or entry.value::text !~ '^[1-9][0-9]{0,9}$' then raise exception 'Укажите целое положительное количество'; end if;
    if entry.value::text::bigint>2147483647 then raise exception 'Слишком большое количество'; end if;
    qty:=entry.value::text::int;
    select * into recipe from tinymist.recipes r where r.id=entry.key;
    if not found then
      p:=tinymist.resource(p,entry.key,direction*qty);
    elsif recipe.slot is null then
      p.items:=tinymist.quantity(p.items,entry.key,direction*qty);
    elsif direction=-1 then
      if qty<>1 or not entry.key=any(p.owned) or p.equipped->>recipe.slot=entry.key then
        raise exception 'Передать можно только снаряжение из сумки. Надетое снаряжение сначала снимите.';
      end if;
      p.owned:=array_remove(p.owned,entry.key);
    else
      if qty<>1 or entry.key=any(p.owned) then raise exception 'Такое снаряжение уже есть у получателя'; end if;
      p.owned:=array_append(p.owned,entry.key);
    end if;
  end loop;
  return p;
end $$;

-- The world dispatcher locks both player rows in UUID order before entering.
create function tinymist.trade_action(uid uuid, action text, args jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  peer uuid; t tinymist.trades; p tinymist.players; other tinymist.players;
  mine jsonb; theirs jsonb; am_sender boolean; height int;
begin
  if action='trade_invite' then peer:=(args->>'target')::uuid;
  else
    select * into t from tinymist.trades where id=(args->>'id')::uuid and uid in (sender_id,recipient_id) for update;
    if not found or t.expires_at<=clock_timestamp() then raise exception 'Этот обмен уже закрыт'; end if;
    am_sender:=t.sender_id=uid;
    peer:=case when am_sender then t.recipient_id else t.sender_id end;
    if action='trade_decline' then
      if am_sender or t.status<>'pending' then raise exception 'Приглашение недоступно'; end if;
      perform tinymist.close_trade(t,uid,'Игрок отклонил предложение обмена.');
      return 'Предложение отклонено';
    elsif action='trade_cancel' then
      perform tinymist.close_trade(t,uid,'Игрок отменил обмен. Предметы остались у владельцев.');
      return 'Обмен отменён';
    end if;
  end if;
  select * into strict p from tinymist.players where id=uid;
  select * into other from tinymist.players where id=peer;
  if not found or peer=uid or other.seen<clock_timestamp()-interval '30 seconds' then raise exception 'Игрок недоступен'; end if;
  if greatest(abs(p.x-other.x),abs(p.y-other.y))>1 then raise exception 'Для обмена подойдите к игроку'; end if;
  height:=tinymist.height_at(p.x,p.y);
  if (p.x,p.y)<>(other.x,other.y) and (not tinymist.walkable(other.x,other.y,height) or
    (p.x<>other.x and p.y<>other.y and (not tinymist.walkable(p.x,other.y,height) or not tinymist.walkable(other.x,p.y,height)))) then
    raise exception 'Между вами преграда';
  end if;
  if action='trade_invite' then
    delete from tinymist.trades where (sender_id in (uid,peer) or recipient_id in (uid,peer)) and expires_at<=clock_timestamp();
    if exists (select from tinymist.trades where sender_id in (uid,peer) or recipient_id in (uid,peer)) then
      raise exception 'У одного из игроков уже есть предложение обмена';
    end if;
    insert into tinymist.trades(sender_id,recipient_id) values(uid,peer);
    return 'Предложение обмена отправлено';
  elsif action='trade_accept' then
    if am_sender or t.status<>'pending' then raise exception 'Приглашение недоступно'; end if;
    update tinymist.trades set status='open',expires_at=clock_timestamp()+interval '5 minutes' where id=t.id;
    return 'Обмен открыт';
  end if;
  if t.status<>'open' then raise exception 'Дождитесь принятия предложения'; end if;
  if (args->>'revision')::int is distinct from t.revision then raise exception 'Предложение изменилось. Проверьте предметы ещё раз'; end if;
  mine:=case when am_sender then t.sender_offer else t.recipient_offer end;
  theirs:=case when am_sender then t.recipient_offer else t.sender_offer end;
  if action='trade_offer' then
    perform tinymist.trade_inventory(p,args->'offer',-1);
    if mine=args->'offer' then return 'Предложение сохранено'; end if;
    update tinymist.trades set
      sender_offer=case when am_sender then args->'offer' else sender_offer end,
      recipient_offer=case when am_sender then recipient_offer else args->'offer' end,
      sender_ready=false,recipient_ready=false,revision=revision+1,expires_at=clock_timestamp()+interval '5 minutes'
      where id=t.id;
    return 'Предложение обновлено';
  elsif action='trade_confirm' then
    if mine='{}' and theirs='{}' then raise exception 'Добавьте предметы для обмена'; end if;
    p:=tinymist.trade_inventory(p,mine,-1);
    other:=tinymist.trade_inventory(other,theirs,-1);
    p:=tinymist.trade_inventory(p,theirs,1);
    other:=tinymist.trade_inventory(other,mine,1);
    if not (case when am_sender then t.recipient_ready else t.sender_ready end) then
      update tinymist.trades set sender_ready=sender_ready or am_sender,recipient_ready=recipient_ready or not am_sender,
        expires_at=clock_timestamp()+interval '5 minutes' where id=t.id;
      return 'Вы подтвердили обмен';
    end if;
    perform tinymist.update_player(p);
    perform tinymist.update_player(other);
    perform tinymist.close_trade(t,uid,'Обмен завершён. Предметы переданы.');
    return 'Обмен завершён. Предметы переданы.';
  end if;
  raise exception 'Неизвестное действие обмена';
end $$;
revoke all on function tinymist.trade_peer(uuid,uuid), tinymist.trade_snapshot(uuid), tinymist.trade_notice(uuid),
  tinymist.close_trade(tinymist.trades,uuid,text), tinymist.cancel_trades(uuid,uuid),
  tinymist.trade_inventory(tinymist.players,jsonb,int), tinymist.trade_action(uuid,text,jsonb) from public,anon,authenticated;
