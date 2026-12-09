-- Terrain-only protection. Keep PvP, harvest, and non-road constructions unchanged.
create function tinymist.gate_road(x int,y int) returns boolean language sql immutable strict
set search_path = '' as $$
 select not tinymist.safe(x,y) and ((y=0 and x between -10 and 10) or (x=0 and y between -9 and 9))
$$;

create function tinymist.terrain_protected(x int,y int) returns boolean language sql immutable strict
set search_path = '' as $$
 select (x between -8 and 8 and y between -7 and 7) or tinymist.gate_road(x,y)
$$;

revoke all on function tinymist.gate_road(int,int),tinymist.terrain_protected(int,int) from public,anon,authenticated;

create or replace function tinymist.approach(x int,y int) returns text language sql immutable strict
set search_path = '' as $$
 select case
   when tinymist.safe(x,y) or tinymist.gate_road(x,y) then 'bank'
   when (y=5 and x in (2,3)) or (y=6 and x between 2 and 4) or (y=7 and x=3) then 'pond'
   when (x,y)=(-2,5) then 'pine' when (x,y)=(-1,6) then 'runestone'
   when (x,y)=(-2,6) then 'mushrooms_cyan'
   when (abs(x)<=5 and abs(y)<=4) or (abs(x)<=1 and abs(y)<=7)
     or (abs(y)<=1 and abs(x)<=8) or (x between -2 and 4 and y between 4 and 7) then 'bank' end
$$;
create or replace function tinymist.terrain_action(p tinymist.players,action text,tx int,ty int,material text) returns tinymist.players
language plpgsql set search_path = '' as $$
declare
 t tinymist.tiles; part tinymist.props; distance int; tier int; reward text; needed int; seam float8;
 stamp timestamptz:=clock_timestamp(); height int;
begin
 if tx is null or ty is null or tx not between -1000000 and 1000000 or ty not between -1000000 and 1000000 then raise exception 'Некорректная клетка'; end if;
 distance:=greatest(abs(tx-p.x),abs(ty-p.y));
 if tinymist.safe(tx,ty) or distance>1 or (action='build' and distance=0) then raise exception 'Действие недоступно на этой клетке'; end if;
 if action in ('dig','build') and tinymist.terrain_protected(tx,ty) and not tinymist.safe(tx,ty) then
   raise exception 'Подходы к Дозору защищены от раскопок и строительства';
 end if;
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

-- Repair plain excavation on the four roads only, leaving previous edits elsewhere intact.
update tinymist.tiles t set dug=0
where t.x between -10 and 10 and t.y between -9 and 9
  and tinymist.gate_road(t.x,t.y) and t.dug>0
  and t.base between 1 and 2 and t.placed='{}' and t.prop is null and not t.built;

-- Stop deployment if live road data has an unexpected obstacle instead of deleting it.
do $$
declare dx int; dy int; i int; x_old int; y_old int; x_new int; y_new int;
begin
 for dx,dy in select * from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy) loop
   for i in 1..case when dx=0 then 9 else 10 end loop
     x_old:=(i-1)*dx; y_old:=(i-1)*dy; x_new:=i*dx; y_new:=i*dy;
     if not tinymist.walkable(x_new,y_new,tinymist.height_at(x_old,y_old))
       or not tinymist.walkable(x_old,y_old,tinymist.height_at(x_new,y_new)) then
       raise exception 'Watch road blocked at (%,%)',x_new,y_new;
     end if;
   end loop;
 end loop;
end $$;
