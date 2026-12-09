-- A hunting ground is generated once per 12×12 region. All visitors see the same
-- creature, health and respawn timer, including players who join during a fight.
create table tinymist.hunts (
  region_x integer not null,
  region_y integer not null,
  x integer, y integer,
  species integer not null,
  level integer not null,
  hp integer not null,
  max_hp integer not null,
  returns_at timestamptz not null default '-infinity',
  next_move text,
  primary key (region_x,region_y),
  unique (x,y)
);

create table tinymist.hunt_wards (
  player_id uuid primary key references tinymist.players on delete cascade,
  x integer not null,
  y integer not null,
  expires_at timestamptz not null
);

create function tinymist.hunt_species(i integer, out name text, out color text, out resource text)
language sql immutable strict set search_path = '' as $$
  select s.name, s.color, s.resource from (values
    (0,'Пепельный страж','#d95d5d','coal'), (1,'Болотный дух','#6be8d4','herb'),
    (2,'Костяной гончий','#e6dec8','bone'), (3,'Кристальный голем','#63c5eb','crystal'),
    (4,'Теневой жнец','#c084fc','essence')
  ) s(id,name,color,resource) where s.id=i
$$;

create function tinymist.populate_hunts(px integer,py integer) returns void
language plpgsql set search_path = '' as $$
declare
  r record; cell tinymist.tiles; sx integer; sy integer; lvl integer;
begin
  for r in
    select rx,ry
      from generate_series(floor((px-18)/12.0)::int,floor((px+18)/12.0)::int) rx
      cross join generate_series(floor((py-18)/12.0)::int,floor((py+18)/12.0)::int) ry
      where not exists (select from tinymist.hunts h where (h.region_x,h.region_y)=(rx,ry))
      order by rx,ry
  loop
    for attempt in 0..15 loop
      sx := r.rx*12 + floor(tinymist.hash(r.rx,r.ry,700+attempt)*12)::int;
      sy := r.ry*12 + floor(tinymist.hash(r.rx,r.ry,800+attempt)*12)::int;
      if attempt=0 and (r.rx,r.ry)=(0,0) then sx:=0; sy:=7; end if;
      cell := tinymist.natural_tile(sx,sy);
      if not tinymist.safe(sx,sy) and cell.base>0 and cell.prop is null then exit; end if;
      sx:=null; sy:=null;
    end loop;
    lvl := least(8,1+floor(sqrt(sx::float8*sx+sy::float8*sy)/10)::int);
    insert into tinymist.hunts(region_x,region_y,x,y,species,level,hp,max_hp)
      values (r.rx,r.ry,sx,sy,floor(tinymist.hash(r.rx,r.ry,627)*5)::int,lvl,6+lvl*3,6+lvl*3)
      on conflict (region_x,region_y) do nothing;
  end loop;
end $$;

create function tinymist.mob_at(tx integer,ty integer) returns boolean
language sql stable strict set search_path = '' as $$
  select exists (
    select from tinymist.hunts h where (h.x,h.y)=(tx,ty) and h.returns_at <= now()
      and not exists (select from tinymist.tiles t where (t.x,t.y)=(tx,ty)
        and (t.built or cardinality(t.placed)>0 or tinymist.water(tx,ty)))
      and not exists (select from tinymist.players p where (p.x,p.y)=(tx,ty) and p.seen > now()-interval '30 seconds')
      and not exists (select from tinymist.bags b where (b.x,b.y)=(tx,ty))
  )
$$;

create function tinymist.nearby_mobs(px integer,py integer) returns jsonb
language plpgsql set search_path = '' as $$
declare nearby jsonb;
begin
  perform tinymist.populate_hunts(px,py);
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind','mob','x',h.x,'y',h.y,'name',s.name,'color',s.color,'drop',s.resource,
    'level',h.level,'hp',h.hp,'maxHp',h.max_hp,
    'str',h.level+2,'spd',h.level+2,'def',h.level+2
  ) order by h.x,h.y),'[]') into nearby
  from tinymist.hunts h cross join lateral tinymist.hunt_species(h.species) s
  where h.x between px-18 and px+18 and h.y between py-18 and py+18 and tinymist.mob_at(h.x,h.y);
  return nearby;
end $$;

create function tinymist.hunt(player_id uuid, tx integer, ty integer, move text) returns text
language plpgsql set search_path = '' as $$
declare
  p tinymist.players; h tinymist.hunts; stats record; species record;
  enemy_move text; damage int; points int; message text; reflected boolean := false;
begin
  select * into strict p from tinymist.players where id=player_id for update;
  if move is null or move not in ('rock','scissors','paper','scr_sight','scr_ash','scr_shadow') then return 'Выберите боевой приём.'; end if;
  if tx is null or ty is null or tinymist.safe(p.x,p.y) or
     greatest(abs(p.x::bigint-tx),abs(p.y::bigint-ty))<>1 then return 'Для боя подойдите вплотную за стенами Дозора.'; end if;
  if not tinymist.walkable(tx,ty,tinymist.height_at(p.x,p.y)) or
     (tx<>p.x and ty<>p.y and (not tinymist.walkable(tx,p.y,tinymist.height_at(p.x,p.y))
       or not tinymist.walkable(p.x,ty,tinymist.height_at(p.x,p.y)))) then return 'Между вами преграда.'; end if;
  if p.next_attack>now() then return 'Ещё рано для следующего удара.'; end if;
  select * into h from tinymist.hunts where (x,y)=(tx,ty) for update;
  if not found or not tinymist.mob_at(tx,ty) then return 'Противник исчез.'; end if;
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

revoke all on tinymist.hunts, tinymist.hunt_wards from public, anon, authenticated;
revoke all on function tinymist.hunt_species(integer), tinymist.populate_hunts(integer,integer),
  tinymist.mob_at(integer,integer), tinymist.nearby_mobs(integer,integer),
  tinymist.hunt(uuid,integer,integer,text) from public, anon, authenticated;
