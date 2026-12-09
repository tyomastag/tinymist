-- Equipment and effective attributes can be inspected through the nearby player profile.
create or replace function tinymist.visible(p tinymist.players) returns jsonb
language sql stable set search_path = '' as $$
 select tinymist.player_profile(p)||jsonb_build_object('steps',p.steps,'skin','ghost',
   'str',s.str,'spd',s.spd,'def',s.def,'equipped',p.equipped)
 from tinymist.stats(p) s
$$;

create function tinymist.random_move() returns text
language sql volatile set search_path = '' as $$
 select (array['rock','paper','scissors'])[1+floor(random()*3)::int]
$$;

create function tinymist.battle_loot(p tinymist.players) returns jsonb
language sql immutable set search_path = '' as $$
 select p.resources||p.items||coalesce((select jsonb_object_agg(id,1) from unnest(p.owned) id),'{}')
$$;

alter table tinymist.duels
 alter column deadline set default clock_timestamp()+interval '10 seconds',
 add column journal jsonb not null default '[]',
 add column loot jsonb not null default '{}',
 add column level_ups int not null default 0;

-- Give already-open duels the new turn limit while retaining submitted moves.
update tinymist.duels set deadline=statement_timestamp()+interval '10 seconds'
where winner is null and deadline>statement_timestamp()+interval '10 seconds';

-- An unanswered turn can be settled for up to two minutes after both clients disappear.
create or replace function tinymist.duel_active(uid uuid) returns boolean
language sql stable set search_path = '' as $$
 select exists (select from tinymist.duels d where uid in (d.attacker,d.defender)
    and d.winner is null and d.deadline>statement_timestamp()-interval '2 minutes')
$$;

create function tinymist.auto_duel(uid uuid) returns uuid
language sql stable set search_path = '' as $$
 select d.id from tinymist.duels d where uid in (d.attacker,d.defender) and d.winner is null
   and d.deadline between statement_timestamp()-interval '2 minutes' and clock_timestamp()
 order by d.created_at desc limit 1
$$;

create or replace function tinymist.duel_snapshot(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id',d.id,'status',case when d.winner is not null then 'finished'
      when d.deadline<=statement_timestamp()-interval '2 minutes' then 'expired' else 'active' end,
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
  where uid in (d.attacker,d.defender) and (d.deadline>statement_timestamp()-interval '2 minutes' or
    (d.winner is null and d.deadline>statement_timestamp()-interval '4 minutes'))
  order by d.created_at desc,d.id limit 1
$$;

-- Caller locks both players by id before reading or settling the duel.
create or replace function tinymist.duel_action(uid uuid, action text, args jsonb) returns text
language plpgsql set search_path = '' as $$
declare
 d tinymist.duels; a tinymist.players; b tinymist.players; striker tinymist.players; hit tinymist.players;
 chosen text:=args->>'move'; stamp timestamptz:=clock_timestamp(); height int;
 target uuid:=(args->>'id')::uuid; damage int:=0; attacker_auto boolean; defender_auto boolean;
 old_level int;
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
   if stamp<a.next_attack then raise exception 'Подождите перед следующим нападением'; end if;
   delete from tinymist.duels where deadline < stamp-interval '4 minutes';
   insert into tinymist.duels(attacker,defender) values(uid,target);
   return 'Поединок начался.';
 end if;

 select * into d from tinymist.duels where id=target and uid in (attacker,defender) for update;
 if action='auto' then
   if not found or d.winner is not null or d.deadline>stamp or d.deadline<=stamp-interval '2 minutes' then return null; end if;
 else
   if not found or d.winner is not null or d.deadline<=stamp-interval '2 minutes' then raise exception 'Поединок завершён'; end if;
   if (args->>'round')::int is distinct from d.round then raise exception 'Раунд уже закончился'; end if;
   if chosen is null or chosen not in ('rock','scissors','paper') then raise exception 'Выберите боевой приём'; end if;
   if stamp<d.deadline then
     if uid=d.attacker then
       if d.attacker_move is not null then raise exception 'Вы уже сделали ход'; end if;
       d.attacker_move:=chosen;
     else
       if d.defender_move is not null then raise exception 'Вы уже сделали ход'; end if;
       d.defender_move:=chosen;
     end if;
     if d.attacker_move is null or d.defender_move is null then
       update tinymist.duels set attacker_move=d.attacker_move,defender_move=d.defender_move where id=d.id;
       return null;
     end if;
   end if;
 end if;

 attacker_auto:=d.attacker_move is null;
 defender_auto:=d.defender_move is null;
 d.attacker_move:=coalesce(d.attacker_move,tinymist.random_move());
 d.defender_move:=coalesce(d.defender_move,tinymist.random_move());
 d.last_winner:=null;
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
     d.loot:=tinymist.battle_loot(hit);
     hit:=tinymist.respawn(hit);
     old_level:=striker.level;
     striker:=tinymist.reward(striker,10);
     d.level_ups:=striker.level-old_level;
     perform tinymist.update_player(striker);
     d.winner:=striker.id;
     if d.winner=d.attacker then
       update tinymist.players set murder_until=stamp+interval '30 minutes' where id=d.winner;
     end if;
   end if;
   perform tinymist.update_player(hit);
 end if;
 update tinymist.duels set round=d.round+1,attacker_move=null,defender_move=null,
   last_attack=d.attacker_move,last_defense=d.defender_move,last_damage=damage,last_winner=d.last_winner,
   winner=d.winner, loot=d.loot,level_ups=d.level_ups,
   journal=(case when jsonb_array_length(d.journal)>=100 then d.journal-0 else d.journal end)||
     jsonb_build_array(jsonb_build_object('round',d.round,'attack',d.attacker_move,'defense',d.defender_move,
       'damage',damage,'winner',d.last_winner,'attackAuto',attacker_auto,'defenseAuto',defender_auto)),
   deadline=case when d.winner is null then stamp+interval '10 seconds' else stamp end
 where id=d.id;
 return null;
end $$;

create function tinymist.timed_duel_snapshot(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
 select s.state||jsonb_build_object('kind','pvp','status',case when s.state->>'status'='active' then 'active' else 'finished' end,
   'opponent',s.state->'opponent'||jsonb_build_object('kind','player'),
   'serverTime',floor(extract(epoch from clock_timestamp())*1000),
   'allowed',jsonb_build_array('rock','scissors','paper'),'revealedMove',null,
   'log',coalesce((select jsonb_agg(jsonb_build_object(
     'round',r.step->'round','mine',case when self.attacker then r.step->'attack' else r.step->'defense' end,
     'theirs',case when self.attacker then r.step->'defense' else r.step->'attack' end,
     'damage',r.step->'damage','won',uid=(r.step->>'winner')::uuid,
     'autoMine',case when self.attacker then r.step->'attackAuto' else r.step->'defenseAuto' end,
     'autoTheirs',case when self.attacker then r.step->'defenseAuto' else r.step->'attackAuto' end)
     order by r.ordinality)
     from jsonb_array_elements(d.journal) with ordinality r(step,ordinality)),'[]'),
   'result',case when d.winner is not null then jsonb_build_object(
     'outcome',case when uid=d.winner then 'victory' else 'defeat' end,
     'xp',case when uid=d.winner then 10 else 0 end,'loot',d.loot,
     'lootMode',case when uid=d.winner then 'bag' else 'dropped' end,
     'levelUps',case when uid=d.winner then d.level_ups else 0 end,
     'murder',uid=d.winner and self.attacker)
     when s.state->>'status'='expired' then jsonb_build_object('outcome','draw','xp',0,'loot','{}'::jsonb,
       'message','Поединок завершён из-за отсутствия игроков.') end)
 from (select tinymist.duel_snapshot(uid) state) s
 join tinymist.duels d on d.id=(s.state->>'id')::uuid
 cross join lateral (select d.attacker=uid attacker) self
$$;

-- Personal sessions track turns independently. All sessions still strike the same hunt row.
create table tinymist.encounters (
 player_id uuid primary key references tinymist.players on delete cascade,
 id uuid not null unique default gen_random_uuid(),
 x int not null, y int not null,
 generation timestamptz not null,
 deadline timestamptz not null default clock_timestamp()+interval '10 seconds',
 round int not null default 1,
 enemy_move text not null,
 revealed boolean not null default false,
 journal jsonb not null default '[]',
 result jsonb
);
alter table tinymist.encounters enable row level security;
revoke all on tinymist.encounters from public,anon,authenticated;

create function tinymist.encounter_active(uid uuid) returns boolean
language sql stable set search_path = '' as $$
 select exists (select from tinymist.encounters e where e.player_id=uid and e.result is null
   and e.deadline>statement_timestamp()-interval '2 minutes')
$$;

create function tinymist.encounter_snapshot(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
 select jsonb_build_object('id',e.id,'kind','pve',
   'status',case when e.result is null and e.deadline>statement_timestamp()-interval '2 minutes' then 'active' else 'finished' end,
   'attacker',true,'round',e.round,'deadline',e.deadline,'revealedMove',case when e.revealed then e.enemy_move end,
   'serverTime',floor(extract(epoch from clock_timestamp())*1000),
   'myMove',null,'opponentReady',false,'log',e.journal,'result',coalesce(e.result,
     case when e.deadline<=statement_timestamp()-interval '2 minutes' then jsonb_build_object(
       'outcome','draw','xp',0,'loot','{}'::jsonb,'message','Бой завершён из-за отсутствия игрока.') end),
   'opponent',jsonb_build_object('kind','mob','name',species.name,'level',h.level,
     'maxHp',h.max_hp,'hp',case when h.returns_at<>e.generation or e.result->>'outcome'='victory' then 0 else h.hp end,
     'color',species.color,'drop',species.resource),
   'allowed',jsonb_build_array('rock','scissors','paper','flee')||(
      select coalesce(jsonb_agg(k order by ordinality),'[]')
      from unnest(array['pot_small','pot_large','scr_sight','scr_ash','scr_shadow']) with ordinality choices(k,ordinality)
      where (p.items->>k)::int>0 and (k not like 'pot_%' or p.hp<stats.max_hp)))
 from tinymist.encounters e join tinymist.hunts h on (h.x,h.y)=(e.x,e.y)
 join tinymist.players p on p.id=e.player_id
 cross join lateral tinymist.stats(p) stats
 cross join lateral tinymist.hunt_species(h.species) species
 where e.player_id=uid and (e.deadline>statement_timestamp()-interval '2 minutes' or
   (e.result is null and e.deadline>statement_timestamp()-interval '4 minutes'))
$$;

create function tinymist.encounter_action(uid uuid, action text, args jsonb) returns text
language plpgsql set search_path = '' as $$
declare
 p tinymist.players; after_move tinymist.players; e tinymist.encounters; h tinymist.hunts; after_hunt tinymist.hunts;
 tx int; ty int; height int; stamp timestamptz:=clock_timestamp();
 chosen text:=args->>'move'; enemy text; auto_play boolean; message text;
 dealt int:=0; taken int:=0; points int; loot jsonb; out_of_time boolean;
begin
 select * into strict p from tinymist.players where id=uid;
 if action='battle_start' then
   tx:=(args->>'x')::int; ty:=(args->>'y')::int;
   if tx is null or ty is null or tinymist.safe(p.x,p.y) or
      greatest(abs(p.x::bigint-tx),abs(p.y::bigint-ty))<>1 then raise exception 'Подойдите к противнику вплотную'; end if;
   height:=tinymist.height_at(p.x,p.y);
   if not tinymist.walkable(tx,ty,height) or (tx<>p.x and ty<>p.y and
     (not tinymist.walkable(tx,p.y,height) or not tinymist.walkable(p.x,ty,height))) then raise exception 'Между вами преграда'; end if;
   select * into h from tinymist.hunts where (x,y)=(tx,ty) for update;
   if not found or not tinymist.mob_at(tx,ty) then raise exception 'Противник исчез'; end if;
   if tinymist.encounter_active(uid) then raise exception 'Сначала завершите бой'; end if;
   delete from tinymist.encounters where player_id=uid;
   insert into tinymist.encounters(player_id,x,y,generation,enemy_move)
     values(uid,tx,ty,h.returns_at,tinymist.random_move());
   return null;
 end if;

 select * into e from tinymist.encounters where player_id=uid and result is null and deadline>stamp-interval '2 minutes';
 if not found or (action<>'auto' and e.id is distinct from (args->>'id')::uuid) then
   if action='auto' then return null; end if;
   raise exception 'Бой завершён';
 end if;
 out_of_time:=e.deadline<=stamp;
 if action='auto' and not out_of_time then return null; end if;
 if action='battle_move' and (args->>'round')::int is distinct from e.round then raise exception 'Раунд уже закончился'; end if;

 select * into strict h from tinymist.hunts where (x,y)=(e.x,e.y) for update;
 height:=tinymist.height_at(p.x,p.y);
 if h.returns_at<>e.generation or not tinymist.mob_at(e.x,e.y) or
   not tinymist.walkable(e.x,e.y,height) or (p.x<>e.x and p.y<>e.y and
   (not tinymist.walkable(p.x,e.y,height) or not tinymist.walkable(e.x,p.y,height))) then
   e.result:=jsonb_build_object('outcome','draw','xp',0,'loot','{}'::jsonb,
     'message','Противник больше недоступен.');
 elsif action='battle_flee' and not out_of_time then
   e.result:=jsonb_build_object('outcome','fled','xp',0,'loot','{}'::jsonb);
 else
   auto_play:=action='auto' or out_of_time;
   if auto_play then chosen:=tinymist.random_move(); end if;
   if chosen is null or chosen not in ('rock','scissors','paper','scr_sight','scr_ash','scr_shadow','pot_small','pot_large') then
     raise exception 'Выберите боевой приём';
   end if;
   if chosen in ('pot_small','pot_large') then
     after_move:=tinymist.manage_item(p,'heal',chosen);
     perform tinymist.update_player(after_move);
     message:=format('Восстановлено %s ОЗ',after_move.hp-p.hp);
   elsif chosen='scr_sight' then
     p.items:=tinymist.quantity(p.items,chosen,-1);
     perform tinymist.update_player(p);
     e.revealed:=true;
     message:='Следующий ход противника раскрыт';
   else
     -- Keep the prepared move private to this battle, even with multiple hunters.
     update tinymist.hunts set next_move=e.enemy_move where (x,y)=(e.x,e.y);
     update tinymist.players set next_attack='-infinity' where id=uid;
     message:=tinymist.hunt(uid,e.x,e.y,chosen);
     select * into after_hunt from tinymist.hunts where (x,y)=(e.x,e.y);
     select * into after_move from tinymist.players where id=uid;
     update tinymist.hunts set next_move=case when after_hunt.returns_at=h.returns_at then h.next_move end where (x,y)=(e.x,e.y);
     if chosen<>'scr_shadow' then
       enemy:=e.enemy_move;
       e.enemy_move:=tinymist.random_move();
       e.revealed:=false;
     end if;
     if after_hunt.returns_at<>h.returns_at then
       dealt:=h.hp;
       points:=14+h.level*8;
       select jsonb_build_object(s.resource,1) into loot from tinymist.hunt_species(h.species) s;
       e.result:=jsonb_build_object('outcome','victory','xp',points,'loot',loot,'lootMode','inventory',
         'levelUps',after_move.level-p.level);
     elsif (p.x,p.y)<>(after_move.x,after_move.y) then
       taken:=p.hp;
       e.result:=jsonb_build_object('outcome','defeat','xp',0,'loot',tinymist.battle_loot(p),'lootMode','dropped');
     else
       dealt:=greatest(0,h.hp-after_hunt.hp);
       taken:=greatest(0,p.hp-after_move.hp);
     end if;
   end if;
   e.journal:=(case when jsonb_array_length(e.journal)>=100 then e.journal-0 else e.journal end)||
     jsonb_build_array(jsonb_build_object('round',e.round,'mine',chosen,'theirs',enemy,'damage',greatest(dealt,taken),
       'won',case when dealt>0 then true when taken>0 then false end,
       'autoMine',auto_play,'autoTheirs',false,'message',case when dealt=0 and taken=0 and enemy is null then message end));
   e.round:=e.round+1;
 end if;
 update tinymist.encounters set round=e.round,deadline=case when e.result is null then stamp+interval '10 seconds' else stamp end,
   enemy_move=e.enemy_move,revealed=e.revealed,journal=e.journal,result=e.result where id=e.id;
 return null;
end $$;

create or replace function tinymist.snapshot(p tinymist.players,include_history boolean,msg text) returns jsonb
language sql set search_path = '' as $$
 select tinymist.map_snapshot(p,include_history,msg) || jsonb_build_object(
   'messages',tinymist.mailbox(p.id),'duel',tinymist.duel_snapshot(p.id),
   'battle',(select state from (values (tinymist.timed_duel_snapshot(p.id)),(tinymist.encounter_snapshot(p.id))) b(state)
     where state is not null order by (state->>'status'='active') desc,(state->>'deadline')::timestamptz desc limit 1),
   'trade',tinymist.trade_snapshot(p.id),'tradeNotice',tinymist.trade_notice(p.id))
$$;

create or replace function tinymist.world(p_action text,p_args jsonb,p_request uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 uid uuid:=auth.uid(); p tinymist.players; peer tinymist.players; target uuid;
 telegram_name text; stamp timestamptz; dx int; dy int; tx int; ty int; height int;
 auto_duel_id uuid; duel_turn boolean; actor_stats record; msg text; receipt tinymist.receipts;
begin
 select coalesce(nullif(left(u.raw_app_meta_data->>'tinymist_name',48),''),'Призрак') into telegram_name
 from auth.users u where u.id=uid and u.raw_app_meta_data->>'tinymist_telegram_id' ~ '^[1-9][0-9]{0,18}$'
   and u.raw_app_meta_data->>'tinymist_telegram_id'=auth.jwt()->'app_metadata'->>'tinymist_telegram_id';
 if not found then raise exception using errcode='42501',message='Войдите через Telegram'; end if;
 if p_action is null or p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>4096
    or p_action not in ('join','sync','move','craft','equip','unequip','heal','stat','return','attack','loot','build','dig','harvest','hunt',
      'trade_invite','trade_accept','trade_decline','trade_cancel','trade_offer','trade_confirm',
      'message','poke','duel_move','battle_start','battle_move','battle_flee') then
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
 elsif p_action in ('duel_move','battle_move') then
   target:=tinymist.duel_peer(uid,(p_args->>'id')::uuid);
 elsif p_action in ('join','sync') then
   auto_duel_id:=tinymist.auto_duel(uid);
   target:=tinymist.duel_peer(uid,auto_duel_id);
 end if;
 perform id from tinymist.players where id in (uid,target) order by id for no key update;
 select * into p from tinymist.players where id=uid;
 if not found then raise exception 'Сначала войдите в мир'; end if;
 stamp:=clock_timestamp();
 duel_turn:=p_action='duel_move' or (p_action='battle_move' and target is not null);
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
 if p_action not in ('join','sync','message') and not duel_turn and tinymist.duel_active(uid) then
   raise exception 'Сначала завершите поединок';
 end if;
 if p_action not in ('join','sync','message','battle_move','battle_flee') and tinymist.encounter_active(uid) then
   raise exception 'Сначала завершите бой';
 end if;
 if p_action in ('poke','trade_invite','trade_accept') and tinymist.duel_active(target) then
   raise exception 'Игрок участвует в поединке';
 end if;
 if p_action in ('attack','poke','trade_invite','trade_accept') and tinymist.encounter_active(target) then
   raise exception 'Игрок сражается с монстром';
 end if;
 if p_action not in ('join','sync','message','attack','trade_offer','trade_confirm','trade_cancel')
    and tinymist.trade_snapshot(uid)->>'status'='open' then raise exception 'Сначала завершите обмен'; end if;
 if p_action='poke' and tinymist.trade_snapshot(target)->>'status'='open' then raise exception 'Игрок занят обменом'; end if;
 if not tinymist.duel_active(uid) and not tinymist.encounter_active(uid) and p.hp < (select s.max_hp from tinymist.stats(p) s) and p.next_regen<=stamp then
   p.hp:=p.hp+1; p.next_regen:=stamp+interval '60 seconds';
 end if;
 p.name:=telegram_name;
 if p_action in ('join','sync') and auto_duel_id is not null then
   msg:=tinymist.duel_action(uid,'auto',jsonb_build_object('id',auto_duel_id));
   select * into strict p from tinymist.players where id=uid;
   p.name:=telegram_name;
 elsif p_action in ('join','sync') and tinymist.encounter_active(uid) then
   msg:=tinymist.encounter_action(uid,'auto','{}');
   select * into strict p from tinymist.players where id=uid;
   p.name:=telegram_name;
 elsif p_action='move' then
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
 elsif p_action='attack' or duel_turn then
   perform tinymist.update_player(p);
   msg:=tinymist.duel_action(uid,p_action,p_args);
   if p_action='attack' then
     perform tinymist.cancel_trades(uid,target);
   end if;
   select * into strict p from tinymist.players where id=uid;
 elsif p_action in ('battle_start','battle_move','battle_flee') then
   perform tinymist.update_player(p);
   msg:=tinymist.encounter_action(uid,p_action,p_args);
   if p_action='battle_start' then perform tinymist.cancel_trades(uid); end if;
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

revoke all on function tinymist.random_move(),tinymist.battle_loot(tinymist.players),
 tinymist.auto_duel(uuid),tinymist.timed_duel_snapshot(uuid),tinymist.encounter_active(uuid),
 tinymist.encounter_snapshot(uuid),tinymist.encounter_action(uuid,text,jsonb) from public,anon,authenticated;
