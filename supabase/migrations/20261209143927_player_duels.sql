alter table tinymist.players
  add column murder_until timestamptz,
  add column next_ambush timestamptz not null default '-infinity';

create table tinymist.duels (
  id uuid primary key default gen_random_uuid(),
  attacker uuid not null references tinymist.players on delete cascade,
  defender uuid not null references tinymist.players on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  deadline timestamptz not null default clock_timestamp() + interval '45 seconds',
  round integer not null default 1,
  attacker_move text,
  defender_move text,
  last_attack text,
  last_defense text,
  last_damage integer,
  last_winner uuid,
  winner uuid,
  check (attacker <> defender)
);
create index duels_attacker_latest on tinymist.duels (attacker, created_at desc);
create index duels_defender_latest on tinymist.duels (defender, created_at desc);
create index duels_deadline on tinymist.duels (deadline);
alter table tinymist.duels enable row level security;
revoke all on tinymist.duels from public, anon, authenticated;

create or replace function tinymist.visible(p tinymist.players) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',p.id,'name',p.name,'x',p.x,'y',p.y,'hp',p.hp,'level',p.level,
    'maxHp',s.max_hp,'murder',coalesce(p.murder_until>statement_timestamp(),false),
    'murderUntil',p.murder_until)
  from tinymist.stats(p) s
$$;

create function tinymist.duel_peer(uid uuid, duel_id uuid) returns uuid
language sql stable set search_path = '' as $$
  select case when d.attacker=uid then d.defender else d.attacker end
  from tinymist.duels d where d.id=duel_id and uid in (d.attacker,d.defender)
$$;

create function tinymist.duel_active(uid uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select from tinymist.duels d where uid in (d.attacker,d.defender)
    and d.winner is null and d.deadline>statement_timestamp())
$$;

create function tinymist.duel_snapshot(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id',d.id,'status',case when d.winner is not null then 'finished'
      when d.deadline<=statement_timestamp() then 'expired' else 'active' end,
    'opponent',tinymist.visible(opponent),'attacker',uid=d.attacker,'round',d.round,
    'myMove',case when uid=d.attacker then d.attacker_move else d.defender_move end,
    'opponentReady',(case when uid=d.attacker then d.defender_move else d.attacker_move end) is not null,
    'deadline',d.deadline,'won',uid=d.winner,
    'lastRound',case when d.last_damage is not null then jsonb_build_object(
      'round',d.round-1,'mine',case when uid=d.attacker then d.last_attack else d.last_defense end,
      'theirs',case when uid=d.attacker then d.last_defense else d.last_attack end,
      'damage',d.last_damage,'won',uid=d.last_winner) end)
  from tinymist.duels d join tinymist.players opponent
    on opponent.id=case when uid=d.attacker then d.defender else d.attacker end
  where uid in (d.attacker,d.defender) and d.deadline>statement_timestamp()-interval '2 minutes'
  order by d.created_at desc,d.id limit 1
$$;

-- Both participants' player rows are already locked in UUID order by the world RPC.
-- The first player's choice remains private until the other submits for the same round.
create function tinymist.duel_action(uid uuid, action text, args jsonb) returns text
language plpgsql set search_path = '' as $$
declare
  d tinymist.duels; a tinymist.players; b tinymist.players; striker tinymist.players; hit tinymist.players;
  chosen text:=args->>'move'; stamp timestamptz:=clock_timestamp(); height int;
  target uuid:=(args->>'id')::uuid; damage int:=0;
begin
  if action='attack' then
    select * into strict a from tinymist.players where id=uid;
    select * into b from tinymist.players where id=target;
    if not found or b.id=uid or b.seen<stamp-interval '30 seconds' then raise exception 'Игрок недоступен'; end if;
    if tinymist.safe(a.x,a.y) or tinymist.safe(b.x,b.y) then raise exception 'Дозор защищает от нападения'; end if;
    if greatest(abs(a.x-b.x),abs(a.y-b.y))>1 then raise exception 'Подойдите к игроку'; end if;
    height:=tinymist.height_at(a.x,a.y);
    if not tinymist.walkable(b.x,b.y,height) or (a.x<>b.x and a.y<>b.y and
      (not tinymist.walkable(b.x,a.y,height) or not tinymist.walkable(a.x,b.y,height))) then
      raise exception 'Между вами преграда';
    end if;
    if tinymist.duel_active(a.id) or tinymist.duel_active(b.id) then raise exception 'Игрок уже в поединке'; end if;
    if stamp<a.next_attack or exists (select from tinymist.duels old where old.winner is null
      and old.deadline between stamp-interval '30 seconds' and stamp
      and (old.attacker in (uid,target) or old.defender in (uid,target))) then
      raise exception 'Подождите перед следующим нападением';
    end if;
    delete from tinymist.duels where deadline < stamp-interval '2 minutes';
    insert into tinymist.duels(attacker,defender) values(uid,target);
    return 'Поединок начался. Выберите первый приём.';
  end if;

  if action is distinct from 'duel_move' then raise exception 'Неизвестное действие поединка'; end if;
  select * into d from tinymist.duels where id=target and uid in (attacker,defender) for update;
  if not found or d.winner is not null or d.deadline<=stamp then raise exception 'Поединок завершён'; end if;
  if (args->>'round')::int is distinct from d.round then raise exception 'Раунд уже закончился'; end if;
  if chosen is null or chosen not in ('rock','scissors','paper') then raise exception 'Выберите боевой приём'; end if;
  if uid=d.attacker then
    if d.attacker_move is not null then raise exception 'Вы уже сделали ход'; end if;
    d.attacker_move:=chosen;
  else
    if d.defender_move is not null then raise exception 'Вы уже сделали ход'; end if;
    d.defender_move:=chosen;
  end if;
  if d.attacker_move is null or d.defender_move is null then
    update tinymist.duels set attacker_move=d.attacker_move,defender_move=d.defender_move where id=d.id;
    return 'Ход принят. Ждём соперника.';
  end if;

  if d.attacker_move<>d.defender_move then
    if (d.attacker_move,d.defender_move) in (('rock','scissors'),('paper','rock'),('scissors','paper')) then
      d.last_winner:=d.attacker;
    else d.last_winner:=d.defender;
    end if;
    select * into strict striker from tinymist.players where id=d.last_winner;
    select * into strict hit from tinymist.players where id in (d.attacker,d.defender) and id<>striker.id;
    select greatest(1,s.str-floor(h.def/3.0)::int) into damage from tinymist.stats(striker) s,tinymist.stats(hit) h;
    if hit.equipped->>'artifact'='art_glove' then damage:=greatest(1,round(damage*0.85)); end if;
    damage:=least(damage,hit.hp);
    hit.hp:=hit.hp-damage; hit.next_regen:=stamp+interval '60 seconds';
    if hit.hp=0 then
      hit:=tinymist.respawn(hit);
      striker:=tinymist.reward(striker,10);
      perform tinymist.update_player(striker);
      d.winner:=striker.id;
      if d.winner=d.attacker then
        update tinymist.players set murder_until=stamp+interval '30 minutes' where id=d.winner;
      end if;
    end if;
    perform tinymist.update_player(hit);
  else d.last_winner:=null;
  end if;
  update tinymist.duels set round=d.round+1,attacker_move=null,defender_move=null,
    last_attack=d.attacker_move,last_defense=d.defender_move,last_damage=damage,last_winner=d.last_winner,
    winner=d.winner,deadline=case when d.winner is null then stamp+interval '45 seconds' else stamp end
  where id=d.id;
  return case when d.winner is null then 'Раунд завершён' when d.winner=uid then 'Вы победили!' else 'Вы возродились в Дозоре' end;
end $$;

-- Marked players crossing a live creature's reach attract a real server-side hit.
create function tinymist.murder_ambush(uid uuid) returns text
language plpgsql set search_path = '' as $$
declare
  p tinymist.players; mob record; height int; damage int; stamp timestamptz:=clock_timestamp();
begin
  select * into strict p from tinymist.players where id=uid;
  if p.murder_until is null or p.murder_until<=stamp or p.next_ambush>stamp or tinymist.safe(p.x,p.y) then return null; end if;
  height:=tinymist.height_at(p.x,p.y);
  select h.level,s.name into mob from tinymist.hunts h cross join lateral tinymist.hunt_species(h.species) s
  where h.x between p.x-1 and p.x+1 and h.y between p.y-1 and p.y+1 and tinymist.mob_at(h.x,h.y)
    and tinymist.walkable(h.x,h.y,height) and (h.x=p.x or h.y=p.y or
      (tinymist.walkable(h.x,p.y,height) and tinymist.walkable(p.x,h.y,height)))
  order by abs(h.x-p.x)+abs(h.y-p.y),h.x,h.y limit 1;
  if not found then return null; end if;
  select greatest(1,round((mob.level+2)*0.85-s.def*0.35)::int) into damage from tinymist.stats(p) s;
  damage:=least(damage,p.hp);
  p.hp:=p.hp-damage; p.next_regen:=stamp+interval '60 seconds';
  if p.hp=0 then p:=tinymist.respawn(p); end if;
  perform tinymist.update_player(p);
  update tinymist.players set next_ambush=stamp+interval '10 seconds' where id=uid;
  return format('%s нападает на вас из-за метки Murder! −%s ОЗ.',mob.name,damage);
end $$;

revoke all on function tinymist.duel_peer(uuid,uuid), tinymist.duel_active(uuid),
  tinymist.duel_snapshot(uuid), tinymist.duel_action(uuid,text,jsonb), tinymist.murder_ambush(uuid)
  from public, anon, authenticated;
