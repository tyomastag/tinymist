-- Only the RPC is exposed. Clients send intents and never supply rewards, saves or tile data.
create schema tinymist;
revoke all on schema tinymist from public, anon, authenticated;
alter default privileges in schema tinymist revoke execute on functions from public;

create table tinymist.players (
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  x integer not null default 0,
  y integer not null default 0,
  hp integer not null default 12,
  level integer not null default 1,
  xp integer not null default 0,
  xp_next integer not null default 30,
  stat_points integer not null default 0,
  strength integer not null default 4,
  speed integer not null default 4,
  defense integer not null default 4,
  resources jsonb not null default '{"wood":2,"stone":2,"herb":2}',
  items jsonb not null default '{"pot_small":1}',
  owned text[] not null default '{}',
  equipped jsonb not null default '{}',
  discovered text[] not null default '{wood,stone,herb}',
  seen timestamptz not null default now(),
  next_request uuid not null default gen_random_uuid(),
  next_move timestamptz not null default '-infinity',
  next_attack timestamptz not null default '-infinity',
  next_regen timestamptz not null default now() + interval '1 minute'
);
create index tm_players_area on tinymist.players (x, y);
create index tm_players_seen on tinymist.players (seen);
create table tinymist.visits (
  player_id uuid not null references tinymist.players on delete cascade,
  x integer not null, y integer not null,
  primary key (player_id,x,y)
);
create table tinymist.tiles (
  x integer not null, y integer not null,
  base integer not null,
  dug integer not null default 0,
  placed text[] not null default '{}',
  prop text,
  built boolean not null default false,
  seed double precision not null default 0,
  cooldown timestamptz,
  primary key (x,y)
);
create table tinymist.bags (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references tinymist.players on delete cascade,
  name text not null, x integer not null, y integer not null,
  resources jsonb not null, items jsonb not null, owned text[] not null,
  created_at timestamptz not null default now()
);
create index tm_bags_area on tinymist.bags (x,y);
create index tm_bags_owner on tinymist.bags (owner,created_at desc);
create table tinymist.receipts (
  player_id uuid primary key references tinymist.players on delete cascade,
  request_id uuid not null,
  action text not null, args jsonb not null, message text
);
create table tinymist.recipes (
  id text primary key, slot text, cost jsonb not null, amount int not null,
  strength int not null, speed int not null, defense int not null, tier int not null
);
insert into tinymist.recipes values
  ('pick_stone', 'tool', '{"wood":2,"stone":2}', 1, 1, 0, 0, 1),
  ('pick_iron', 'tool', '{"wood":2,"iron":3,"coal":1}', 1, 2, 0, 0, 2),
  ('hammer_break', 'tool', '{"iron":4,"coal":2,"crystal":2}', 1, 4, 0, 0, 3),
  ('wep_bone', 'weapon', '{"wood":2,"bone":2}', 1, 2, 0, 0, 0),
  ('wep_iron', 'weapon', '{"iron":3,"coal":2}', 1, 4, 0, 0, 0),
  ('wep_hammer', 'weapon', '{"iron":4,"stone":3,"coal":2}', 1, 6, 0, 0, 0),
  ('wep_crystal', 'weapon', '{"crystal":3,"iron":2}', 1, 8, 0, 0, 0),
  ('wep_scythe', 'weapon', '{"crystal":4,"essence":4,"bone":3}', 1, 11, 0, 0, 0),
  ('arm_traveler', 'armor', '{"wood":2,"herb":2}', 1, 0, 0, 2, 0),
  ('arm_stone', 'armor', '{"stone":4,"bone":2}', 1, 0, 0, 4, 0),
  ('arm_iron', 'armor', '{"iron":4,"coal":3}', 1, 0, 0, 7, 0),
  ('arm_ghost', 'armor', '{"essence":4,"crystal":3,"iron":2}', 1, 0, 0, 10, 0),
  ('boot_scout', 'boots', '{"wood":2,"herb":2}', 1, 0, 2, 0, 0),
  ('boot_shadow', 'boots', '{"essence":2,"bone":2}', 1, 0, 5, 0, 0),
  ('boot_ash', 'boots', '{"coal":3,"essence":3,"crystal":2}', 1, 0, 8, 0, 0),
  ('art_glove', 'artifact', '{"iron":3,"bone":3,"essence":2}', 1, 2, 0, 0, 0),
  ('art_ring', 'artifact', '{"crystal":2,"iron":2}', 1, 0, 4, 0, 0),
  ('art_amulet', 'artifact', '{"essence":4,"crystal":3}', 1, 3, 3, 3, 0),
  ('pot_small', null, '{"herb":2}', 1, 0, 0, 0, 0),
  ('pot_large', null, '{"herb":3,"crystal":1}', 1, 0, 0, 0, 0),
  ('scr_sight', null, '{"wood":1,"crystal":1,"herb":1}', 1, 0, 0, 0, 0),
  ('scr_ash', null, '{"wood":1,"coal":2}', 1, 0, 0, 0, 0),
  ('scr_shadow', null, '{"essence":2,"coal":1}', 1, 0, 0, 0, 0),
  ('scr_return', null, '{"essence":2,"wood":1}', 1, 0, 0, 0, 0),
  ('bld_block', null, '{"stone":2}', 2, 0, 0, 0, 0),
  ('bld_board', null, '{"wood":1}', 3, 0, 0, 0, 0),
  ('bld_brick', null, '{"clay":2,"coal":1}', 4, 0, 0, 0, 0),
  ('bld_glass', null, '{"crystal":1,"obsidian":1}', 3, 0, 0, 0, 0),
  ('bld_lantern', null, '{"wood":2,"coal":1}', 1, 0, 0, 0, 0),
  ('bld_barrier', null, '{"bone":2,"wood":1}', 1, 0, 0, 0, 0);
create table tinymist.biomes (id int primary key, props text[] not null);
insert into tinymist.biomes values
  (0, '{reeds}'),
  (1, '{reeds,lanternpost}'),
  (2, '{}'),
  (3, '{arch,cross,runestone,citadel}'),
  (4, '{deadtree,reeds,lanternpost}'),
  (5, '{mushrooms_cyan,mushrooms_violet,arch}'),
  (6, '{pine,spire,lanternpost}'),
  (7, '{pine,runestone,mushrooms_cyan}'),
  (8, '{deadtree,pine,arch}'),
  (9, '{deadtree,cross,altar}'),
  (10, '{deadtree,mushrooms_violet,reeds}'),
  (11, '{deadtree,reeds,altar}'),
  (12, '{altar,cross,runestone}'),
  (13, '{lanternpost,arch,mushrooms_cyan}'),
  (14, '{deadtree,ashvent,ribcage}'),
  (15, '{obelisk,cavemouth,spire}'),
  (16, '{crystals,obelisk,arch}'),
  (17, '{ribcage,cross,altar}'),
  (18, '{ribcage,runestone,deadtree}'),
  (19, '{obelisk,crystals,ashvent}'),
  (20, '{citadel,arch,runestone}'),
  (21, '{citadel,spire,deadtree}'),
  (22, '{lanternpost,cross,runestone}'),
  (23, '{citadel,spire,arch}'),
  (24, '{ashvent,obelisk,ribcage}'),
  (25, '{obelisk,pine,runestone}'),
  (26, '{crystals,spire,runestone}'),
  (27, '{cavemouth,mushrooms_cyan,obelisk}'),
  (28, '{obelisk,altar,spire}'),
  (29, '{snowpine,cross,runestone}'),
  (30, '{crystals,snowpine,obelisk}'),
  (31, '{snowpine,arch,lanternpost}');
create table tinymist.props (id text primary key, resource text not null, amount integer not null);
insert into tinymist.props values
  ('deadtree', 'wood', 2),
  ('pine', 'wood', 2),
  ('snowpine', 'wood', 2),
  ('reeds', 'herb', 2),
  ('mushrooms_cyan', 'herb', 2),
  ('mushrooms_violet', 'herb', 2),
  ('cross', 'stone', 2),
  ('runestone', 'stone', 2),
  ('citadel', 'iron', 2),
  ('obelisk', 'iron', 2),
  ('ribcage', 'bone', 2),
  ('altar', 'bone', 2),
  ('ashvent', 'coal', 2),
  ('cavemouth', 'coal', 2),
  ('crystals', 'crystal', 2),
  ('arch', 'essence', 2),
  ('spire', 'essence', 2),
  ('lanternpost', 'essence', 1),
  ('barrier', 'bone', 1);

-- Match the original game's Math.imul, signed XOR and float64 multiply.
create function tinymist.hash(x int,y int,seed int) returns float8
language plpgsql immutable strict set search_path = '' as $$
declare h bigint := (x::bigint*374761393 + y::bigint*668265263 + seed::bigint*1442695041) & 4294967295;
begin
  h := h # (h >> 13);
  if h >= 2147483648 then h := h - 4294967296; end if;
  h := ((h::float8 * 1274126177)::bigint & 4294967295);
  return (h # (h >> 16))::float8 / 4294967296;
end $$;

create function tinymist.noise(x float8,y float8,seed int) returns float8
language plpgsql immutable strict set search_path = '' as $$
declare
  xi int := floor(x); yi int := floor(y);
  xf float8 := x-xi; yf float8 := y-yi;
  a float8 := tinymist.hash(xi,yi,seed); b float8 := tinymist.hash(xi,yi+1,seed);
begin
  xf := xf*xf*(3-2*xf); yf := yf*yf*(3-2*yf);
  a := a + (tinymist.hash(xi+1,yi,seed)-a)*xf;
  b := b + (tinymist.hash(xi+1,yi+1,seed)-b)*xf;
  return a+(b-a)*yf;
end $$;
create function tinymist.fbm(x float8,y float8,seed int) returns float8
language sql immutable strict set search_path = '' as $$
  select (tinymist.noise(x,y,seed)*0.5 + tinymist.noise(x*2.02,y*2.02,seed+97)*0.25
       + tinymist.noise(x*(2.02::float8*2.02),y*(2.02::float8*2.02),seed+194)*0.125)/0.875
$$;
create function tinymist.safe(x int,y int) returns boolean language sql immutable strict
set search_path = '' as $$ select x between -4 and 4 and y between -3 and 3 $$;
create function tinymist.approach(x int,y int) returns text language sql immutable strict
set search_path = '' as $$
 select case
   when tinymist.safe(x,y) then 'bank'
   when (y=5 and x in (2,3)) or (y=6 and x between 2 and 4) or (y=7 and x=3) then 'pond'
   when (x,y)=(-2,5) then 'pine' when (x,y)=(-1,6) then 'runestone'
   when (x,y)=(-2,6) then 'mushrooms_cyan'
   when (abs(x)<=5 and abs(y)<=4) or (abs(x)<=1 and abs(y)<=7)
     or (abs(y)<=1 and abs(x)<=8) or (x between -2 and 4 and y between 4 and 7) then 'bank' end
$$;
create function tinymist.elevation(x int,y int) returns int language plpgsql immutable strict
set search_path = '' as $$
declare n float8; a text := tinymist.approach(x,y);
begin
 if a is not null then return case when a='pond' then 0 else 1 end; end if;
 n := tinymist.fbm(x*0.075::float8,y*0.075::float8,101);
 return case when n<0.31 then 0 when n<0.53 then 1 when n<0.71 then 2 when n<0.84 then 3 else 4 end;
end $$;
create function tinymist.biome(e int,t float8,m float8,c float8) returns int
language plpgsql immutable strict set search_path = '' as $$
declare h float8 := t*1.7 + m*2.1 + c*1.9;
begin
 if e=0 then return case when c>0.56 then 2 when m>0.54 then 1 else 0 end; end if;
 if t<0.29 then return case when e>=3 then 30 when m>0.54 then 31 else 29 end; end if;
 if e>=3 then return case when c>0.62 then 19 when m>0.58 then 16 when t>0.58 then 26 when c>0.45 then 28 else 15 end; end if;
 if c>0.60 then return case when t>0.58 then 24 when m>0.54 then 11 when m<0.40 then 14 else 12 end; end if;
 if m>0.60 then return case when t<0.44 then 7 when c>0.46 then 5 when e=1 then 4 else 13 end; end if;
 if m<0.36 then return case when t>0.62 then 21 when c>0.45 then 17 when e=1 then 18 else 6 end; end if;
 h:=h-floor(h);
 return case when h<0.12 then 3 when h<0.23 then 8 when h<0.34 then 9 when h<0.45 then 10 when h<0.56 then 20 when h<0.67 then 22 when h<0.78 then 23 when h<0.89 then 25 else 27 end;
end $$;
create function tinymist.natural_tile(tx int,ty int) returns tinymist.tiles
language plpgsql stable strict set search_path = '' as $$
declare t tinymist.tiles; a text; b int; options text[];
begin
 t.x:=tx; t.y:=ty; t.base:=tinymist.elevation(tx,ty); t.placed:='{}'; t.dug:=0; t.built:=false;
 a:=tinymist.approach(tx,ty); t.seed:=tinymist.hash(tx,ty,909);
 if a is not null then
   if a not in ('pond','bank') then t.prop:=a; end if;
 elsif t.seed < (case when t.base=0 then 0.07 else 0.20 end) then
   b:=tinymist.biome(t.base,
     tinymist.fbm(tx*0.052::float8+24.3,ty*0.052::float8-15.1,202),
     tinymist.fbm(tx*0.056::float8-11.4,ty*0.056::float8+37.8,303),
     tinymist.fbm(tx*0.062::float8+63.2,ty*0.062::float8+9.7,404));
   select props into options from tinymist.biomes where id=b;
   t.prop:=options[1+floor(tinymist.hash(tx,ty,919)*cardinality(options))::int];
   t.seed:=tinymist.hash(tx,ty,929);
 end if;
 return t;
end $$;

create function tinymist.height(t tinymist.tiles) returns int
language sql immutable strict set search_path = '' as $$ select t.base - t.dug + cardinality(t.placed) $$;
create function tinymist.height_at(tx int,ty int) returns int language sql stable strict
set search_path = '' as $$
 select coalesce((select tinymist.height(t) from tinymist.tiles t where (x,y)=(tx,ty)),tinymist.elevation(tx,ty))
$$;
-- Only excavated cells can connect a dry tile to natural water.
create function tinymist.water(tx int,ty int) returns boolean language plpgsql stable strict
set search_path = '' as $$
begin
 if tinymist.height_at(tx,ty)>0 then return false; end if;
 if tinymist.elevation(tx,ty)=0 then return true; end if;
 return exists (
   with recursive connected(x,y) as (
     values (tx,ty) union
     select n.x,n.y from connected c cross join (values (-1,0),(1,0),(0,-1),(0,1)) d(dx,dy)
     join tinymist.tiles n on n.x=c.x+d.dx and n.y=c.y+d.dy
       and n.base>0 and tinymist.height(n)<=0
   )
   select 1 from connected c cross join (values (-1,0),(1,0),(0,-1),(0,1)) d(dx,dy)
   where tinymist.elevation(c.x+d.dx,c.y+d.dy)=0 and tinymist.height_at(c.x+d.dx,c.y+d.dy)<=0
 );
end $$;
create function tinymist.walkable(tx int,ty int,from_height int) returns boolean language sql stable strict
set search_path = '' as $$
 select not (tinymist.safe(tx,ty) and (((abs(tx)=4 or abs(ty)=3) and tx<>0 and ty<>0)
   or (abs(tx)=2 and abs(ty)=1)))
   and abs(tinymist.height_at(tx,ty)-from_height)<=1 and not tinymist.water(tx,ty)
   and not exists(select from tinymist.tiles where x=tx and y=ty and prop='barrier')
$$;

create function tinymist.stats(p tinymist.players, out str int, out spd int, out def int, out max_hp int, out tier int)
returns record language sql stable set search_path = '' as $$
 select a,b,c,a+b+c,t from (
   select p.strength+coalesce(sum(r.strength),0)::int a, p.speed+coalesce(sum(r.speed),0)::int b,
     p.defense+coalesce(sum(r.defense),0)::int c,coalesce(max(r.tier),0) t
   from jsonb_each_text(p.equipped) eq join tinymist.recipes r on r.id=eq.value
 ) bonuses
$$;
create function tinymist.quantity(stack jsonb,id text,change int) returns jsonb
language plpgsql immutable strict set search_path = '' as $$
declare n int := coalesce((stack->>id)::int,0)+change;
begin
 if n<0 then raise exception 'Недостаточно материалов'; end if;
 if n=0 then return stack-id; end if;
 return jsonb_set(stack,array[id],to_jsonb(n));
end $$;
create function tinymist.resource(p tinymist.players,id text,n int) returns tinymist.players
language plpgsql immutable strict set search_path = '' as $$
begin
 p.resources:=tinymist.quantity(p.resources,id,n);
 if not id=any(p.discovered) then p.discovered:=array_append(p.discovered,id); end if;
 return p;
end $$;
create function tinymist.reward(p tinymist.players,points int) returns tinymist.players
language plpgsql immutable strict set search_path = '' as $$
begin
 p.xp:=p.xp+points;
 while p.xp>=p.xp_next loop
   p.xp:=p.xp-p.xp_next; p.level:=p.level+1; p.stat_points:=p.stat_points+5;
   p.xp_next:=round(p.xp_next*1.45+15);
 end loop;
 return p;
end $$;
create function tinymist.update_player(p tinymist.players) returns void language sql
set search_path = '' as $$
 update tinymist.players set x=p.x,y=p.y,hp=p.hp,level=p.level,xp=p.xp,xp_next=p.xp_next,
  stat_points=p.stat_points,strength=p.strength,speed=p.speed,defense=p.defense,
  resources=p.resources,items=p.items,owned=p.owned,equipped=p.equipped,discovered=p.discovered,
  next_request=p.next_request,next_move=p.next_move,next_attack=p.next_attack,next_regen=p.next_regen,seen=p.seen,name=p.name where id=p.id
$$;
create function tinymist.manage_item(p tinymist.players,action text,id text) returns tinymist.players
language plpgsql set search_path = '' as $$
declare r tinymist.recipes; part record; max_hp int;
begin
 if action in ('craft','equip','heal') then
   select * into r from tinymist.recipes where recipes.id=manage_item.id;
   if not found then raise exception 'Неизвестный предмет'; end if;
 end if;
 if action='craft' then
   if r.slot is not null and id=any(p.owned) then raise exception 'Предмет уже есть'; end if;
   for part in select * from jsonb_each_text(r.cost) loop
     p.resources:=tinymist.quantity(p.resources,part.key,-part.value::int);
   end loop;
   if r.slot is not null then
     p.owned:=array_append(p.owned,id);
     p.equipped:=jsonb_set(p.equipped,array[r.slot],to_jsonb(id));
     p.hp:=p.hp+2;
   else p.items:=tinymist.quantity(p.items,id,r.amount); end if;
 elsif action='equip' then
   if not id=any(p.owned) or r.slot is null then raise exception 'Предмета нет в сумке'; end if;
   p.equipped:=jsonb_set(p.equipped,array[r.slot],to_jsonb(id));
 elsif action='unequip' then
   if id is null or not p.equipped ? id then raise exception 'Слот пуст'; end if;
   p.equipped:=p.equipped-id;
 elsif action='heal' then
   select s.max_hp into max_hp from tinymist.stats(p) s;
   if id not in ('pot_small','pot_large') or p.hp>=max_hp then raise exception 'Лечение недоступно'; end if;
   p.items:=tinymist.quantity(p.items,id,-1);
   p.hp:=p.hp+case when id='pot_small' then 8 else 20 end;
 elsif action='stat' then
   if id is null or id not in ('str','spd','def') or p.stat_points<1 then raise exception 'Очки характеристик недоступны'; end if;
   p.stat_points:=p.stat_points-1;
   if id='str' then p.strength:=p.strength+1; elsif id='spd' then p.speed:=p.speed+1; else p.defense:=p.defense+1; end if;
   p.hp:=p.hp+1;
 elsif action='return' then
   p.items:=tinymist.quantity(p.items,'scr_return',-1);
   select b.x,b.y into p.x,p.y from tinymist.bags b where owner=p.id order by created_at desc limit 1;
   p.x:=coalesce(p.x,0); p.y:=coalesce(p.y,0);
 end if;
 select s.max_hp into max_hp from tinymist.stats(p) s;
 p.hp:=least(p.hp,max_hp);
 return p;
end $$;

create function tinymist.terrain_action(p tinymist.players,action text,tx int,ty int,material text) returns tinymist.players
language plpgsql set search_path = '' as $$
declare
 t tinymist.tiles; part tinymist.props; distance int; tier int; reward text; needed int; seam float8;
 stamp timestamptz:=clock_timestamp(); height int;
begin
 if tx is null or ty is null or tx not between -1000000 and 1000000 or ty not between -1000000 and 1000000 then raise exception 'Некорректная клетка'; end if;
 distance:=greatest(abs(tx-p.x),abs(ty-p.y));
 if tinymist.safe(tx,ty) or distance>1 or (action<>'harvest' and distance=0) then raise exception 'Действие доступно у соседней клетки за воротами'; end if;
 perform pg_advisory_xact_lock(tx,ty);
 if action<>'harvest' and (tinymist.mob_at(tx,ty) or exists (select from tinymist.bags where x=tx and y=ty) or exists(select from tinymist.players where x=tx and y=ty and seen>stamp-interval '30 seconds')) then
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

create function tinymist.pickup(p tinymist.players,bag_id uuid) returns tinymist.players
language plpgsql set search_path = '' as $$
declare b tinymist.bags; r record; eq text;
begin
 select * into b from tinymist.bags where id=bag_id for update;
 if not found then raise exception 'Мешок уже подобран'; end if;
 if greatest(abs(p.x-b.x),abs(p.y-b.y))>1 then raise exception 'Подойдите к мешку'; end if;
 for r in select * from jsonb_each_text(b.resources) loop p:=tinymist.resource(p,r.key,r.value::int); end loop;
 for r in select * from jsonb_each_text(b.items) loop p.items:=tinymist.quantity(p.items,r.key,r.value::int); end loop;
 foreach eq in array b.owned loop
   if not eq=any(p.owned) then p.owned:=array_append(p.owned,eq); end if;
 end loop;
 delete from tinymist.bags where id=b.id;
 return p;
end $$;

create function tinymist.respawn(p tinymist.players) returns tinymist.players
language plpgsql set search_path = '' as $$
begin
 if p.resources<>'{}' or p.items<>'{}' or cardinality(p.owned)>0 then
   insert into tinymist.bags(owner,name,x,y,resources,items,owned)
   values(p.id,p.name,p.x,p.y,p.resources,p.items,p.owned);
 end if;
 p.resources:='{}'; p.items:='{}'; p.owned:='{}'; p.equipped:='{}';
 p.x:=0; p.y:=0; p.hp:=p.strength+p.speed+p.defense;
 p.next_regen:=clock_timestamp()+interval '60 seconds';
 return p;
end $$;

create function tinymist.visible(p tinymist.players) returns jsonb language sql stable set search_path = '' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'x',p.x,'y',p.y,'hp',p.hp,'level',p.level,'maxHp',s.max_hp)
 from tinymist.stats(p) s
$$;
create function tinymist.snapshot(p tinymist.players,include_history boolean,msg text) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
 return jsonb_build_object(
   'nextRequest',p.next_request,
   'player',tinymist.visible(p)||jsonb_build_object('resources',p.resources,'items',p.items,'ownedEquip',p.owned,
     'equipped',p.equipped,'xp',p.xp,'xpNext',p.xp_next,'statPoints',p.stat_points,
     'baseStr',p.strength,'baseSpd',p.speed,'baseDef',p.defense),
   'discovered',p.discovered,
   'explored',case when include_history then coalesce((select jsonb_agg(pos.coordinate order by v.x,v.y,pos.idx)
     from tinymist.visits v cross join lateral (values (1,v.x),(2,v.y)) pos(idx,coordinate)
     where v.player_id=p.id),'[]'::jsonb) else '[]'::jsonb end,
   'players',coalesce((select jsonb_agg(tinymist.visible(other)) from tinymist.players other
     where other.id<>p.id and other.seen>now()-interval '30 seconds'
       and other.x between p.x-32 and p.x+32 and other.y between p.y-32 and p.y+32),'[]'::jsonb),
   'edits',coalesce((select jsonb_agg(jsonb_build_object('x',t.x,'y',t.y,'elev',tinymist.height(t),
     'terrain',case when t.dug<>0 or cardinality(t.placed)>0 then jsonb_build_object('baseElev',t.base,'dug',t.dug,'placed',t.placed) end,
     'prop',case when t.prop is not null then jsonb_build_object('type',t.prop,'seed',t.seed,'playerBuilt',t.built,
          'depletedUntil',coalesce(floor(extract(epoch from t.cooldown)*1000),0)) end,'isBridge',false))
     from tinymist.tiles t where t.x between p.x-32 and p.x+32 and t.y between p.y-32 and p.y+32),'[]'::jsonb),
   'lootBags',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'owner',b.name,'ownerId',b.owner,
     'isPlayerBag',true,'x',b.x,'y',b.y)) from tinymist.bags b
     where b.x between p.x-32 and p.x+32 and b.y between p.y-32 and p.y+32),'[]'::jsonb),
   'mobs',tinymist.nearby_mobs(p.x,p.y),
   'message',msg
 );
end $$;

-- Authenticate and lock participants in a stable order before inspecting balances or locations.
create function tinymist.world(p_action text,p_args jsonb,p_request uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 uid uuid:=auth.uid(); p tinymist.players; victim tinymist.players; target uuid;
 telegram_name text; stamp timestamptz; dx int; dy int; tx int; ty int; height int;
 actor_stats record; target_stats record; damage int; msg text; receipt tinymist.receipts;
begin
 select coalesce(nullif(left(u.raw_app_meta_data->>'tinymist_name',48),''),'Призрак') into telegram_name
 from auth.users u where u.id=uid and u.raw_app_meta_data->>'tinymist_telegram_id' ~ '^[1-9][0-9]{0,18}$'
   and u.raw_app_meta_data->>'tinymist_telegram_id'=auth.jwt()->'app_metadata'->>'tinymist_telegram_id';
 if not found then raise exception using errcode='42501',message='Войдите через Telegram'; end if;
 if p_action is null or p_args is null or jsonb_typeof(p_args)<>'object' or octet_length(p_args::text)>512
    or p_action not in ('join','sync','move','craft','equip','unequip','heal','stat','return','attack','loot','build','dig','harvest','hunt') then
   raise exception 'Неизвестное действие';
 end if;
 if p_action='join' then
   insert into tinymist.players(id,name) values(uid,telegram_name) on conflict do nothing;
   insert into tinymist.visits values(uid,0,0) on conflict do nothing;
 elsif p_action not in ('sync') and p_request is null then raise exception 'Требуется идентификатор действия'; end if;
 if p_action='attack' then target:=(p_args->>'id')::uuid; end if;
 perform id from tinymist.players where id in (uid,target) order by id for update;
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
 elsif p_action='attack' then
   select * into victim from tinymist.players where id=target;
   if not found or target=uid or victim.seen<stamp-interval '30 seconds' then raise exception 'Игрок недоступен'; end if;
   if tinymist.safe(p.x,p.y) or tinymist.safe(victim.x,victim.y) then raise exception 'Дозор защищает от нападения'; end if;
   if greatest(abs(p.x-victim.x),abs(p.y-victim.y))>1 then raise exception 'Подойдите к игроку'; end if;
   height:=tinymist.height_at(p.x,p.y);
   if not tinymist.walkable(victim.x,victim.y,height) or (p.x<>victim.x and p.y<>victim.y and
      (not tinymist.walkable(victim.x,p.y,height) or not tinymist.walkable(p.x,victim.y,height))) then
     raise exception 'Между вами преграда';
   end if;
   if stamp<p.next_attack then raise exception 'Подождите перед следующим ударом'; end if;
   select * into actor_stats from tinymist.stats(p);
   select * into target_stats from tinymist.stats(victim);
   damage:=greatest(1,actor_stats.str-floor(target_stats.def/3.0)::int);
   if victim.equipped->>'artifact'='art_glove' then damage:=greatest(1,round(damage*0.85)); end if;
   p.next_attack:=stamp+interval '900 milliseconds';
   victim.hp:=victim.hp-damage; victim.next_regen:=stamp+interval '60 seconds';
   msg:='Удар · −'||damage||' ОЗ';
   if victim.hp<=0 then
     victim:=tinymist.respawn(victim); p:=tinymist.reward(p,10); msg:='Победа. Проверьте клетку на добычу';
   end if;
   perform tinymist.update_player(victim);
 elsif p_action='hunt' then
   -- PvE resolves its own inventory/combat changes while this player's row remains locked.
   perform tinymist.update_player(p);
   msg:=tinymist.hunt(uid,(p_args->>'x')::int,(p_args->>'y')::int,p_args->>'move');
   select * into p from tinymist.players where id=uid;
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
 end if;
 return tinymist.snapshot(p,p_action='join',msg);
end $$;

alter table tinymist.players enable row level security;
alter table tinymist.visits enable row level security;
alter table tinymist.tiles enable row level security;
alter table tinymist.bags enable row level security;
alter table tinymist.receipts enable row level security;
revoke all on all tables in schema tinymist from public,anon,authenticated;
revoke all on all functions in schema tinymist from public,anon,authenticated;
grant usage on schema tinymist to authenticated;
grant execute on function tinymist.world(text,jsonb,uuid) to authenticated;
create function public.tm_world(p_action text default 'sync',p_args jsonb default '{}',p_request uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
 select tinymist.world(p_action,p_args,p_request)
$$;
revoke all on function public.tm_world(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.tm_world(text,jsonb,uuid) to authenticated;
