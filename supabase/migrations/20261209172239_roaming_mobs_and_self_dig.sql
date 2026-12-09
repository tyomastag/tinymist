alter table tinymist.hunts
  add column spawn_x int,
  add column spawn_y int,
  add column next_step timestamptz not null default (clock_timestamp()+interval '3 seconds'+random()*interval '3 seconds'),
  add column steps jsonb not null default '[]';

update tinymist.hunts set spawn_x=x,spawn_y=y where x is not null;

create function tinymist.set_hunt_spawn() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.spawn_x:=new.x;
  new.spawn_y:=new.y;
  return new;
end $$;

create trigger set_hunt_spawn before insert on tinymist.hunts
for each row execute function tinymist.set_hunt_spawn();

-- Patrols stay in their original hunting region. Stored region keys outlive movement.
alter table tinymist.encounters
  add column region_x int generated always as (floor(x/12.0)::int) stored,
  add column region_y int generated always as (floor(y/12.0)::int) stored;
create index tm_encounters_active_region on tinymist.encounters(region_x,region_y,deadline) where result is null;

create function tinymist.mob_id(rx int,ry int) returns text
language sql immutable strict set search_path = '' as $$
  select 'mob:'||rx||':'||ry
$$;

-- A legacy client can click the previous tile as the creature takes a step.
-- The old coordinate is valid briefly and only for this creature's region.
create function tinymist.lock_hunt_target(tx int,ty int,target_id text default null)
returns tinymist.hunts language plpgsql set search_path = '' as $$
declare h tinymist.hunts; step jsonb; mark bigint;
begin
  select * into h from tinymist.hunts
    where (region_x,region_y)=(floor(tx/12.0)::int,floor(ty/12.0)::int) for update;
  if not found or h.x is null then return null; end if;
  if (h.x,h.y)=(tx,ty) or target_id=tinymist.mob_id(h.region_x,h.region_y) then return h; end if;
  step:=h.steps->-1;
  mark:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
  if (step->>0)::bigint>=mark-5000 and ((step->>1)::int,(step->>2)::int)=(tx,ty) then return h; end if;
  return null;
end $$;

create function tinymist.mob_can_roam_to(tx int,ty int,origin_height int) returns boolean
language sql stable set search_path = '' as $$
  select abs(tx)<=1000000 and abs(ty)<=1000000 and not tinymist.safe(tx,ty)
    and tinymist.walkable(tx,ty,origin_height)
    and not exists(select from tinymist.hunts where (x,y)=(tx,ty))
    and not exists(select from tinymist.players where (x,y)=(tx,ty))
    and not exists(select from tinymist.bags where (x,y)=(tx,ty))
    and coalesce((select t.prop is null and not t.built and cardinality(t.placed)=0
      from tinymist.tiles t where (t.x,t.y)=(tx,ty)),(tinymist.natural_tile(tx,ty)).prop is null)
$$;

create function tinymist.roam_hunts(px int,py int) returns void
language plpgsql set search_path = '' as $$
declare
  h tinymist.hunts; dest record; origin_height int; mark bigint;
  stamp timestamptz:=clock_timestamp();
begin
  -- Snapshots may already hold a player or hunt lock. Skip busy hunts and tiles
  -- so a polling transaction never waits for a concurrent gameplay action here.
  for h in select * from tinymist.hunts
    where x between px-18 and px+18 and y between py-18 and py+18
      and next_step<=stamp and returns_at<=stamp
    order by region_x,region_y for update skip locked
  loop
    if not tinymist.mob_at(h.x,h.y) or exists (
      select from tinymist.encounters e where (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
        and e.result is null and e.deadline>stamp-interval '2 minutes'
    ) then continue; end if;
    if not pg_try_advisory_xact_lock(h.x,h.y) then continue; end if;

    -- Refresh the source and destination occupancy after taking the tile locks.
    if not tinymist.mob_at(h.x,h.y) then continue; end if;
    origin_height:=tinymist.height_at(h.x,h.y);
    update tinymist.hunts set next_step=stamp+interval '3 seconds'
      where (region_x,region_y)=(h.region_x,h.region_y);
    for dest in select h.x+d.dx x,h.y+d.dy y
      from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
      where h.x+d.dx between h.region_x*12 and h.region_x*12+11
        and h.y+d.dy between h.region_y*12 and h.region_y*12+11
        and abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<=3
        and tinymist.mob_can_roam_to(h.x+d.dx,h.y+d.dy,origin_height)
      order by random()
    loop
      if not pg_try_advisory_xact_lock(dest.x,dest.y) then continue; end if;
      if not tinymist.mob_can_roam_to(dest.x,dest.y,origin_height) then continue; end if;
      mark:=greatest(floor(extract(epoch from stamp)*1000)::bigint,(h.steps->-1->>0)::bigint+1);
      update tinymist.hunts set x=dest.x,y=dest.y,
        steps=(case when jsonb_array_length(h.steps)>=16 then h.steps-0 else h.steps end)
          ||jsonb_build_array(jsonb_build_array(mark,h.x,h.y,dest.x,dest.y))
      where (region_x,region_y)=(h.region_x,h.region_y);
      exit;
    end loop;
  end loop;
end $$;

create or replace function tinymist.nearby_mobs(px int,py int) returns jsonb
language plpgsql set search_path = '' as $$
declare nearby jsonb;
begin
  perform tinymist.populate_hunts(px,py);
  perform tinymist.roam_hunts(px,py);
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind','mob','id',tinymist.mob_id(h.region_x,h.region_y),'steps',h.steps,
    'x',h.x,'y',h.y,'name',s.name,'color',s.color,'drop',s.resource,
    'level',h.level,'hp',h.hp,'maxHp',h.max_hp,
    'str',h.level+2,'spd',h.level+2,'def',h.level+2
  ) order by h.region_x,h.region_y),'[]') into nearby
  from tinymist.hunts h cross join lateral tinymist.hunt_species(h.species) s
  where h.x between px-18 and px+18 and h.y between py-18 and py+18 and tinymist.mob_at(h.x,h.y);
  return nearby;
end $$;

create or replace function tinymist.hunt(player_id uuid, tx integer, ty integer, move text) returns text
language plpgsql set search_path = '' as $$
declare
  p tinymist.players; h tinymist.hunts; stats record; species record;
  enemy_move text; damage int; points int; message text; reflected boolean := false;
begin
  select * into strict p from tinymist.players where id=player_id for update;
  if move is null or move not in ('rock','scissors','paper','scr_sight','scr_ash','scr_shadow') then return 'Выберите боевой приём.'; end if;
  if tx is null or ty is null or tinymist.safe(p.x,p.y) or
     greatest(abs(p.x::bigint-tx),abs(p.y::bigint-ty))<>1 then return 'Для боя подойдите вплотную за стенами Дозора.'; end if;
  if p.next_attack>now() then return 'Ещё рано для следующего удара.'; end if;
  h:=tinymist.lock_hunt_target(tx,ty);
  if h.x is null or not tinymist.mob_at(h.x,h.y) then return 'Противник исчез.'; end if;
  tx:=h.x; ty:=h.y;
  if greatest(abs(p.x-tx),abs(p.y-ty))<>1 then return 'Для боя подойдите вплотную за стенами Дозора.'; end if;
  if not tinymist.walkable(tx,ty,tinymist.height_at(p.x,p.y)) or
     (tx<>p.x and ty<>p.y and (not tinymist.walkable(tx,p.y,tinymist.height_at(p.x,p.y))
       or not tinymist.walkable(p.x,ty,tinymist.height_at(p.x,p.y)))) then return 'Между вами преграда.'; end if;
  -- Legacy clients identify the next attack by coordinates. Preserve those
  -- coordinates between their actions without extending a timed encounter.
  if not exists (select from tinymist.encounters e where e.player_id=p.id and e.result is null
    and (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
    and e.deadline>statement_timestamp()-interval '2 minutes') then
    update tinymist.hunts set next_step=clock_timestamp()+interval '30 seconds' where (x,y)=(tx,ty);
  end if;
  select * into stats from tinymist.stats(p);
  select * into species from tinymist.hunt_species(h.species);
  enemy_move := coalesce(h.next_move,(array['rock','paper','scissors'])[1+floor(random()*3)::int]);
  p.next_attack := now() + interval '750 milliseconds';
  if move like 'scr_%' then p.items:=tinymist.quantity(p.items,move,-1); end if;
  if move='scr_sight' then
    update tinymist.hunts set next_move=enemy_move where (x,y)=(tx,ty);
    message:='Следующий приём противника · ' || case enemy_move when 'rock' then 'Камень' when 'paper' then 'Бумага' else 'Ножницы' end;
  elsif move='scr_shadow' then
    insert into tinymist.hunt_wards values (p.id,tx,ty,now()+interval '30 seconds')
      on conflict on constraint hunt_wards_pkey do update set x=excluded.x,y=excluded.y,expires_at=excluded.expires_at;
    message:='Тень отразит следующий удар этого противника в течение 30 секунд.';
  else
    update tinymist.hunts set next_move=null where (x,y)=(tx,ty);
    if move=enemy_move then
      message := 'Ничья! Выберите следующий приём.';
    elsif move='scr_ash' then
      damage:=greatest(4,round(stats.str*0.9+4)::int);
    elsif (move,enemy_move) in (('rock','scissors'),('paper','rock'),('scissors','paper')) then
      damage:=greatest(1,round(stats.str*0.85-(h.level+2)*0.35+random()*1.5)::int);
    else
      delete from tinymist.hunt_wards w where w.player_id=p.id and (w.x,w.y)=(tx,ty) and w.expires_at>=now()
        returning true into reflected;
      if reflected then damage:=greatest(2,round(stats.str*0.6)::int);
      else
        p.hp:=greatest(0,p.hp-greatest(1,round((h.level+2)*0.85-stats.def*0.35+random()*1.5)::int));
        p.next_regen:=now()+interval '60 seconds';
        if p.hp=0 then
          p:=tinymist.respawn(p);
          message:='Вы возродились в Дозоре. Вещи остались на месте боя.';
        else
          message:=format('%s атакует. У вас осталось %s ОЗ.',species.name,p.hp);
        end if;
      end if;
    end if;
    if damage is not null then
      if h.hp<=damage then
        points:=14+h.level*8;
        p:=tinymist.resource(p,species.resource,1);
        p:=tinymist.reward(p,points);
        update tinymist.hunts set hp=max_hp,returns_at=now()+ interval '45 seconds' where (x,y)=(tx,ty);
        message:=format('Победа! %s повержен. +%s ОП и добыча в сумке.',species.name,points);
      else
        update tinymist.hunts set hp=hp-damage where (x,y)=(tx,ty);
        message:=format('%s получает %s урона.',species.name,damage);
      end if;
    end if;
  end if;
  perform tinymist.update_player(p);
  return message;
end $$;

create or replace function tinymist.encounter_snapshot(uid uuid) returns jsonb
language sql stable set search_path = '' as $$
 select jsonb_build_object('id',e.id,'kind','pve',
   'status',case when e.result is null and e.deadline>statement_timestamp()-interval '2 minutes' then 'active' else 'finished' end,
   'attacker',true,'round',e.round,'deadline',e.deadline,'revealedMove',case when e.revealed then e.enemy_move end,
   'serverTime',floor(extract(epoch from clock_timestamp())*1000),
   'myMove',null,'opponentReady',false,'log',e.journal,'result',coalesce(e.result,
     case when e.deadline<=statement_timestamp()-interval '2 minutes' then jsonb_build_object(
       'outcome','draw','xp',0,'loot','{}'::jsonb,'message','Бой завершён из-за отсутствия игрока.') end),
   'opponent',jsonb_build_object('kind','mob','id',tinymist.mob_id(h.region_x,h.region_y),'name',species.name,'level',h.level,
     'maxHp',h.max_hp,'hp',case when h.returns_at<>e.generation or e.result->>'outcome'='victory' then 0 else h.hp end,
     'color',species.color,'drop',species.resource),
   'allowed',jsonb_build_array('rock','scissors','paper','flee')||(
      select coalesce(jsonb_agg(k order by ordinality),'[]')
      from unnest(array['pot_small','pot_large','scr_sight','scr_ash','scr_shadow']) with ordinality choices(k,ordinality)
      where (p.items->>k)::int>0 and (k not like 'pot_%' or p.hp<stats.max_hp)))
 from tinymist.encounters e join tinymist.hunts h on (h.region_x,h.region_y)=(e.region_x,e.region_y)
 join tinymist.players p on p.id=e.player_id
 cross join lateral tinymist.stats(p) stats
 cross join lateral tinymist.hunt_species(h.species) species
 where e.player_id=uid and (e.deadline>statement_timestamp()-interval '2 minutes' or
   (e.result is null and e.deadline>statement_timestamp()-interval '4 minutes'))
$$;

create or replace function tinymist.encounter_action(uid uuid, action text, args jsonb) returns text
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
   if tx is null or ty is null or tx not between -1000000 and 1000000 or ty not between -1000000 and 1000000 then
     raise exception 'Некорректная клетка';
   end if;
   if greatest(abs(p.x-tx),abs(p.y-ty))>4 then raise exception 'Подойдите к противнику вплотную'; end if;
   h:=tinymist.lock_hunt_target(tx,ty,args->>'id');
   if h.x is null or not tinymist.mob_at(h.x,h.y) then raise exception 'Противник исчез'; end if;
   tx:=h.x; ty:=h.y;
   if tinymist.safe(p.x,p.y) or greatest(abs(p.x-tx),abs(p.y-ty))<>1 then raise exception 'Подойдите к противнику вплотную'; end if;
   height:=tinymist.height_at(p.x,p.y);
   if not tinymist.walkable(tx,ty,height) or (tx<>p.x and ty<>p.y and
     (not tinymist.walkable(tx,p.y,height) or not tinymist.walkable(p.x,ty,height))) then raise exception 'Между вами преграда'; end if;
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

 select * into strict h from tinymist.hunts where (region_x,region_y)=(e.region_x,e.region_y) for update;
 height:=tinymist.height_at(p.x,p.y);
 if h.returns_at<>e.generation or not tinymist.mob_at(h.x,h.y) or
   not tinymist.walkable(h.x,h.y,height) or (p.x<>h.x and p.y<>h.y and
   (not tinymist.walkable(p.x,h.y,height) or not tinymist.walkable(h.x,p.y,height))) then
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
     update tinymist.hunts set next_move=e.enemy_move where (x,y)=(h.x,h.y);
     update tinymist.players set next_attack='-infinity' where id=uid;
     message:=tinymist.hunt(uid,h.x,h.y,chosen);
     select * into after_hunt from tinymist.hunts where (x,y)=(h.x,h.y);
     select * into after_move from tinymist.players where id=uid;
     update tinymist.hunts set next_move=case when after_hunt.returns_at=h.returns_at then h.next_move end where (x,y)=(h.x,h.y);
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

create or replace function tinymist.terrain_action(p tinymist.players,action text,tx int,ty int,material text) returns tinymist.players
language plpgsql set search_path = '' as $$
declare
 t tinymist.tiles; part tinymist.props; distance int; tier int; reward text; needed int; seam float8;
 stamp timestamptz:=clock_timestamp(); height int;
begin
 if tx is null or ty is null or tx not between -1000000 and 1000000 or ty not between -1000000 and 1000000 then raise exception 'Некорректная клетка'; end if;
 distance:=greatest(abs(tx-p.x),abs(ty-p.y));
 if tinymist.safe(tx,ty) or distance>1 or (action='build' and distance=0) then raise exception 'Действие недоступно на этой клетке'; end if;
 perform pg_advisory_xact_lock(tx,ty);
 if tinymist.mob_at(tx,ty) or exists (select from tinymist.bags where x=tx and y=ty) or
    exists(select from tinymist.players other where (other.x,other.y)=(tx,ty) and other.id<>p.id and other.seen>stamp-interval '30 seconds') then
   raise exception 'Клетка занята';
 end if;
 select * into t from tinymist.tiles where x=tx and y=ty;
 if not found then t:=tinymist.natural_tile(tx,ty); end if;
 select s.tier into tier from tinymist.stats(p) s;
 select * into part from tinymist.props where id=t.prop;
 height:=tinymist.height(t);
 if action='harvest' then
   if t.built or part.id is null or t.cooldown>stamp then raise exception 'Ресурс недоступен'; end if;
   p:=tinymist.resource(p,part.resource,part.amount+tier); p:=tinymist.reward(p,3);
   t.cooldown:=stamp+interval '45 seconds'+random()*interval '30 seconds';
 elsif action='dig' then
   if t.prop is not null then
     if t.built then
       p.items:=tinymist.quantity(p.items,case when t.prop='barrier' then 'bld_barrier' else 'bld_lantern' end,1);
     elsif part.id is not null and (t.cooldown is null or t.cooldown<=stamp) then
       p:=tinymist.resource(p,part.resource,part.amount);
     end if;
     t.prop:=null; t.built:=false; t.cooldown:=null;
   else
     if height<=-48 then raise exception 'Достигнута предельная глубина'; end if;
     if cardinality(t.placed)>0 then
       reward:=t.placed[cardinality(t.placed)]; t.placed:=t.placed[1:cardinality(t.placed)-1];
     else
       needed:=case when t.dug<2 then 0 when t.dug<8 then 1 when t.dug<18 then 2 else 3 end;
       if tier<needed then raise exception 'Нужен более прочный инструмент'; end if;
       seam:=tinymist.hash(tx,ty,911+t.dug/3)*0.9+(t.dug%3)*0.07;
       reward:=case when t.dug=0 then case when t.base=0 then 'clay' else 'earth' end
         when t.dug=1 then case when seam<0.47 then 'clay' else 'stone' end
         when t.dug<8 then case t.dug%4 when 3 then 'coal' when 1 then 'iron' else 'stone' end
         when t.dug<18 then case when t.dug%4=0 then 'crystal' when seam<0.5 then 'iron' else 'stone' end
         else case when seam<0.52 then 'obsidian' when seam<0.77 then 'crystal' else 'iron' end end;
       t.dug:=t.dug+1; p:=tinymist.reward(p,2);
     end if;
     if left(reward,4)='bld_' then p.items:=tinymist.quantity(p.items,reward,1);
     else p:=tinymist.resource(p,reward,1); end if;
   end if;
 elsif action='build' then
   if t.prop is not null then raise exception 'Сначала расчистите клетку'; end if;
   if material in ('bld_barrier','bld_lantern') then
     if tinymist.water(tx,ty) then raise exception 'Нужна сухая площадка'; end if;
     t.prop:=case when material='bld_barrier' then 'barrier' else 'lanternpost' end;
     t.seed:=random(); t.built:=true;
   else
     if material is null or material not in ('earth','clay','stone','coal','iron','crystal','obsidian','bld_block','bld_board','bld_brick','bld_glass') or height>=48 then raise exception 'Блок нельзя установить'; end if;
     t.placed:=array_append(t.placed,material);
   end if;
   if left(material,4)='bld_' then p.items:=tinymist.quantity(p.items,material,-1);
   else p.resources:=tinymist.quantity(p.resources,material,-1); end if;
 end if;
 insert into tinymist.tiles select t.*
 on conflict(x,y) do update set dug=excluded.dug,placed=excluded.placed,prop=excluded.prop,
   built=excluded.built,seed=excluded.seed,cooldown=excluded.cooldown;
 return p;
end $$;

revoke all on function tinymist.set_hunt_spawn(),tinymist.mob_id(int,int),tinymist.lock_hunt_target(int,int,text),tinymist.mob_can_roam_to(int,int,int),
  tinymist.roam_hunts(int,int) from public,anon,authenticated;
