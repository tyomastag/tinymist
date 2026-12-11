-- Floors share the world's existing coordinate keys. Keep the rope anchor on
-- the player so it survives a disconnect and cannot be supplied by a client.
alter table tinymist.players add column cave_origin jsonb;

create function tinymist.in_bounds(tx integer, ty integer) returns boolean
language sql immutable strict set search_path = '' as $$
 select tx between -1000000 and 1000000 and tinymist.cave_local_y(ty) between -1000000 and 1000000
$$;

create or replace function tinymist.height_at(tx integer, ty integer) returns integer
language sql stable strict set search_path = '' as $$
 select case when tinymist.cave_depth(ty)>0 then 1 else
   coalesce((select tinymist.height(t) from tinymist.tiles t where (x,y)=(tx,ty)),tinymist.elevation(tx,ty)) end
$$;

create or replace function tinymist.walkable(tx integer, ty integer, from_height integer) returns boolean
language sql stable strict set search_path = '' as $$
 select case when not tinymist.in_bounds(tx,ty) then false
   when tinymist.cave_depth(ty)>0 then tinymist.cave_open(tx,ty)
   else not (tinymist.safe(tx,ty) and (((abs(tx)=4 or abs(ty)=3) and tx<>0 and ty<>0)
     or (abs(tx)=2 and abs(ty)=1)))
     and abs(tinymist.height_at(tx,ty)-from_height)<=1 and not tinymist.water(tx,ty)
     and not exists(select from tinymist.tiles where x=tx and y=ty and prop='barrier')
   end
$$;

-- Test the live surface column in both directions. A filled or flooded
-- shaft closes immediately, even for an explorer already below it.
create function tinymist.cave_entrance(tx integer, ty integer) returns boolean
language plpgsql stable strict set search_path = '' as $$
declare t tinymist.tiles;
begin
 if tinymist.cave_depth(ty)<>0 or not tinymist.in_bounds(tx,ty)
    or tinymist.terrain_protected(tx,ty) or not tinymist.cave_open(tx,ty+3000000) then return false; end if;
 select * into t from tinymist.tiles where (x,y)=(tx,ty);
 if not found then t:=tinymist.natural_tile(tx,ty); end if;
 if t.base<=0 or t.built or cardinality(t.placed)>0 or tinymist.water(tx,ty) then return false; end if;
 if t.prop is not null then return t.prop='cavemouth'; end if;
 return t.dug>=5 or (t.dug=0 and tinymist.cave_mouth(tx,ty));
end $$;

-- A shaft may be much deeper than a legal step. Look for an intact lip
-- with at least one way out. An obstructed rope returns to Duskwatch.
create function tinymist.cave_landing(tx integer, ty integer, nearby boolean, out lx integer, out ly integer)
language plpgsql set search_path = '' as $$
declare h integer;
begin
 if tx is not null and ty is not null then
   for lx,ly in
     select tx+dx,ty+dy from (values (0,0),(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,-1),(-1,1),(1,1)) d(dx,dy)
     where nearby or (dx,dy)=(0,0) order by abs(dx)+abs(dy),dx,dy
   loop
     if not tinymist.in_bounds(lx,ly) or tinymist.cave_depth(ly)<>0
        or not pg_try_advisory_xact_lock(lx,ly) then continue; end if;
     h:=tinymist.height_at(lx,ly);
     if h<=0 or not tinymist.walkable(lx,ly,h) or tinymist.mob_at(lx,ly)
        or exists(select from tinymist.tiles t where (t.x,t.y)=(lx,ly)
          and (t.built or t.dug>0 or cardinality(t.placed)>0)) then continue; end if;
     if exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
       where tinymist.walkable(lx+dx,ly+dy,h) and not tinymist.mob_at(lx+dx,ly+dy)) then return; end if;
   end loop;
 end if;
 lx:=0; ly:=0;
end $$;

create function tinymist.cave_action(p tinymist.players, action text, tx integer, ty integer)
returns tinymist.players language plpgsql set search_path = '' as $$
declare
 depth integer:=tinymist.cave_depth(p.y); dest_y integer;
 mineral text; tier integer; stamp timestamptz;
begin
 if action='cave_escape' then
   if depth=0 then
     if not exists(select from tinymist.tiles t where (t.x,t.y)=(p.x,p.y) and t.dug>cardinality(t.placed))
       then raise exception 'You can only climb out of a pit or cave'; end if;
     select * into p.x,p.y from tinymist.cave_landing(p.x,p.y,true);
   else
     select * into p.x,p.y from tinymist.cave_landing((p.cave_origin->>'x')::int,(p.cave_origin->>'y')::int,false);
   end if;
   p.cave_origin:=null;
   return p;
 end if;
 if tx is null or ty is null or not tinymist.in_bounds(tx,ty)
    or tx not between p.x-1 and p.x+1 or ty not between p.y-1 and p.y+1
    then raise exception 'Move closer to that tile'; end if;
 if depth>0 and tx<>p.x and ty<>p.y and
    (not tinymist.cave_open(tx,p.y) or not tinymist.cave_open(p.x,ty))
    then raise exception 'The path is blocked'; end if;

 if action='cave_mine' then
   if depth=0 or not tinymist.cave_open(tx,ty) then raise exception 'There is no vein here'; end if;
   mineral:=tinymist.cave_vein(tx,ty);
   if mineral is null then raise exception 'There is no vein here'; end if;
   perform pg_advisory_xact_lock(tx,ty);
   stamp:=clock_timestamp();
   if tinymist.mob_at(tx,ty) then raise exception 'This tile is occupied'; end if;
   insert into tinymist.tiles(x,y,base,prop,cooldown)
     values(tx,ty,1,'cave_vein',stamp+interval '180 seconds')
     on conflict(x,y) do update set cooldown=excluded.cooldown
       where tinymist.tiles.cooldown<=stamp;
   if not found then raise exception 'This vein is depleted'; end if;
   select s.tier into tier from tinymist.stats(p) s;
   return tinymist.reward(tinymist.resource(p,mineral,1+depth+tier),6);
 elsif action='cave_down' then
   dest_y:=ty+3000000;
   if depth=0 then
     perform pg_advisory_xact_lock(tx,ty);
     if not tinymist.cave_entrance(tx,ty) then raise exception 'There is no open shaft here'; end if;
     p.cave_origin:=jsonb_build_object('x',p.x,'y',p.y);
   elsif depth<>1 or not tinymist.cave_stairs(tx,ty) then raise exception 'There are no stairs down here'; end if;
 elsif action='cave_up' then
   dest_y:=ty-3000000;
   if depth=1 then
     perform pg_advisory_xact_lock(tx,dest_y);
     if not tinymist.cave_entrance(tx,dest_y) then raise exception 'No open shaft above. Use your rope.'; end if;
     select * into p.x,p.y from tinymist.cave_landing(tx,dest_y,true);
     p.cave_origin:=null;
     return p;
   elsif depth<>2 or not tinymist.cave_stairs(tx,ty) then raise exception 'There are no stairs up here'; end if;
 else raise exception 'Unknown cave action';
 end if;
 perform pg_advisory_xact_lock(tx,dest_y);
 if not tinymist.cave_open(tx,dest_y) or tinymist.mob_at(tx,dest_y) then raise exception 'The path is blocked'; end if;
 p.x:=tx; p.y:=dest_y;
 return p;
end $$;

revoke all on function tinymist.in_bounds(integer,integer),tinymist.cave_entrance(integer,integer),
 tinymist.cave_landing(integer,integer,boolean),tinymist.cave_action(tinymist.players,text,integer,integer)
 from public,anon,authenticated;

-- Reuse the locked, single-use world request, including combat/trade guards
-- and receipts. Players in the upper caves need the current surface edits
-- as well, so reconnects can find dug exits and see newly sealed shafts.
do $travel$
declare change record; source text;
begin
 for change in select * from (values
  ('tinymist.update_player(tinymist.players)',
   $s$streak=p.streak,$s$,
   $s$cave_origin=p.cave_origin,streak=p.streak,$s$),
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$'streak',p.streak,$s$,
   $s$'caveOrigin',p.cave_origin,'streak',p.streak,$s$),
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$and t.y between p.y-32 and p.y+32$s$,
   $s$and (t.y between p.y-32 and p.y+32
       or (tinymist.cave_depth(p.y)=1 and t.y between p.y-3000000-32 and p.y-3000000+32))$s$),
  -- Keep the compass pointed at the same bag as a return scroll, even
  -- across floors. All other bags still require local visibility.
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$'isPlayerBag',true,'x',b.x,'y',b.y)) from tinymist.bags b
     where b.x between p.x-32 and p.x+32 and b.y between p.y-32 and p.y+32$s$,
   $s$'isPlayerBag',true,'x',b.x,'y',b.y) order by b.created_at desc) from tinymist.bags b
     where (b.x between p.x-32 and p.x+32 and b.y between p.y-32 and p.y+32)
       or b.id=(select recent.id from tinymist.bags recent where recent.owner=p.id
                order by recent.created_at desc limit 1)$s$),
  ('tinymist.respawn(tinymist.players)',
   $s$p.streak:=0;$s$,
   $s$p.cave_origin:=null;
 p.streak:=0;$s$),
  ('tinymist.manage_item(tinymist.players,text,text)',
   $s$elsif action='return' then$s$,
   $s$elsif action='return' then
   p.cave_origin:=null;$s$),
  ('tinymist.poke(tinymist.players,tinymist.players)',
   $s$abs(tx)>1000000 or abs(ty)>1000000$s$,
   $s$not tinymist.in_bounds(tx,ty)$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$abs(tx)>1000000 or abs(ty)>1000000$s$,
   $s$not tinymist.in_bounds(tx,ty)$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$'join','sync','move','claim_spoils',$s$,
   $s$'join','sync','move','cave_down','cave_up','cave_escape','cave_mine','claim_spoils',$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$elsif p_action in ('build','dig','harvest') then$s$,
   $s$elsif p_action in ('cave_down','cave_up','cave_escape','cave_mine') then
   p:=tinymist.cave_action(p,p_action,(p_args->>'x')::int,(p_args->>'y')::int);
 elsif p_action in ('build','dig','harvest') then
   if tinymist.cave_depth(p.y)>0 then raise exception 'Underground, you can only mine veins'; end if;$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$if p_action in ('move','return') then$s$,
   $s$if p_action in ('move','return','cave_down','cave_up','cave_escape') then$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$if p_action in ('join','sync','move') then$s$,
   $s$if p_action in ('join','sync','move','cave_down','cave_up','cave_mine') then$s$)
 ) edits(signature,needle,patch)
 loop
   source:=pg_get_functiondef(change.signature::regprocedure);
   if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
     raise exception 'Unexpected travel function shape: %',change.signature;
   end if;
   execute replace(source,change.needle,change.patch);
 end loop;
end
$travel$;
