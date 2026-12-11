-- Elevations are absolute across the three strata. The Y bands remain
-- storage keys, so existing saves, veins, bags and visits keep their IDs.
-- A built or previously excavated surface column wins over generated stone.
create function tinymist.live_slope(tx int,ty int) returns jsonb
language plpgsql stable strict set search_path = '' as $$
declare s jsonb:=tinymist.slope(tx,ty);
begin
 if s is not null and tinymist.cave_depth(ty)=0
    and exists(select from tinymist.tiles t where (t.x,t.y)=(tx,ty)
      and (t.built or t.dug>0 or cardinality(t.placed)>0)) then return null; end if;
 return s;
end $$;

create or replace function tinymist.height_at(tx int,ty int) returns int
language plpgsql stable strict set search_path = '' as $$
declare d int:=tinymist.cave_depth(ty); s jsonb;
begin
 if d=2 then return -6; end if;
 s:=tinymist.live_slope(tx,ty);
 if d=1 then return -3-coalesce((s->>'i')::int,0); end if;
 if s is not null then return 1-(s->>'i')::int; end if;
 return coalesce((select tinymist.height(t) from tinymist.tiles t where (x,y)=(tx,ty)),
   tinymist.elevation(tx,ty));
end $$;

create or replace function tinymist.walkable(tx int,ty int,from_height int) returns boolean
language sql stable strict set search_path = '' as $$
 select case when not tinymist.in_bounds(tx,ty) then false
   when tinymist.cave_depth(ty)>0 then tinymist.cave_open(tx,ty)
     and abs(tinymist.height_at(tx,ty)-from_height)<=1
   else not (tinymist.safe(tx,ty) and (((abs(tx)=4 or abs(ty)=3) and tx<>0 and ty<>0)
     or (abs(tx)=2 and abs(ty)=1)))
     and abs(tinymist.height_at(tx,ty)-from_height)<=1 and not tinymist.water(tx,ty)
     and not exists(select from tinymist.tiles where x=tx and y=ty and prop='barrier')
   end
$$;

-- An excavation exposes the side of a tunnel when the two walking
-- surfaces are at most a block apart. A capped or flooded cut is sealed.
create function tinymist.surface_cut(tx int,ty int) returns boolean
language sql stable strict set search_path = '' as $$
 select exists(
   select from tinymist.tiles t where (t.x,t.y)=(tx,ty) and t.base>0
     and t.dug>0 and tinymist.height(t) in (-2,-3) and cardinality(t.placed)=0
     and not t.built and t.prop is null and not tinymist.terrain_protected(tx,ty)
     and not tinymist.water(tx,ty)
 )
$$;

-- Movement is always a single local step. Only a cardinal edge can
-- leave the current stratum. The client cannot choose a destination Y.
create function tinymist.walk_step(p tinymist.players,dx int,dy int) returns tinymist.players
language plpgsql set search_path = '' as $$
declare
 d int:=tinymist.cave_depth(p.y); h int:=tinymist.height_at(p.x,p.y);
 tx int:=p.x+dx; ty int:=p.y+dy; upper_y int:=ty-3000000;
 s jsonb; back jsonb; rise boolean:=false; descend boolean:=false;
begin
 if not tinymist.in_bounds(tx,ty) then raise exception 'You have reached the edge of the world'; end if;
 if dx=0 or dy=0 then
   if d>0 then
     back:=tinymist.live_slope(tx,upper_y);
     rise:=coalesce((back->>'i')::int=4-d and (back->>'dx')::int=-dx and (back->>'dy')::int=-dy,false)
       or (d=1 and h=-3 and tinymist.surface_cut(tx,upper_y)
           and not tinymist.walkable(p.x,p.y-3000000,tinymist.height_at(tx,upper_y)));
   end if;
   if rise then
     ty:=upper_y;
   elsif d<2 then
     s:=tinymist.live_slope(p.x,p.y);
     descend:=coalesce((s->>'i')::int=3-d and (s->>'dx')::int=dx and (s->>'dy')::int=dy,false)
       or (d=0 and h in (-2,-3) and tinymist.surface_cut(p.x,p.y)
           and not tinymist.walkable(tx,ty,h) and tinymist.height_at(tx,ty+3000000)=-3);
     if descend then ty:=ty+3000000; end if;
   end if;
 end if;

 perform pg_advisory_xact_lock(tx,ty);
 if not tinymist.walkable(tx,ty,h) or (dx<>0 and dy<>0 and
    (not tinymist.walkable(tx,p.y,h) or not tinymist.walkable(p.x,ty,h))) then
   raise exception 'The path is blocked';
 end if;
 if rise and back is null and not tinymist.surface_cut(tx,ty) then raise exception 'The path is blocked'; end if;
 if rise or descend then
   -- A new excavation may have broken through next to an old patrol.
   -- clear_hunt_landing leaves any live encounter intact.
   perform tinymist.clear_hunt_landing(tx,ty);
   if d=0 then
     p.cave_origin:=case when s is null then jsonb_build_object('x',p.x,'y',p.y,'cut',true)
       when s->>'turn'='true' then jsonb_build_object('x',10,'y',0)
       else jsonb_build_object('x',(s->>'x')::int-dx,'y',(s->>'y')::int-dy) end;
   elsif rise and d=1 then p.cave_origin:=null;
   end if;
 end if;
 if tinymist.mob_at(tx,ty) then raise exception 'The path is blocked'; end if;
 p.x:=tx; p.y:=ty;
 return p;
end $$;

create or replace function tinymist.cave_action(p tinymist.players,action text,tx int,ty int)
returns tinymist.players language plpgsql set search_path = '' as $$
declare
 d int:=tinymist.cave_depth(p.y); s jsonb;
 mineral text; tier int; stamp timestamptz; h int;
begin
 if action='cave_escape' then
   if d>0 then
     select * into p.x,p.y from tinymist.cave_landing(
       (p.cave_origin->>'x')::int,(p.cave_origin->>'y')::int,
       coalesce((p.cave_origin->>'cut')::boolean,false));
   else
     s:=tinymist.live_slope(p.x,p.y);
     if s is not null then
       select * into p.x,p.y from tinymist.cave_landing(
         (s->>'x')::int-case when s->>'turn'='true' then 1 else (s->>'dx')::int end,
         (s->>'y')::int-case when s->>'turn'='true' then 0 else (s->>'dy')::int end,false);
     elsif exists(select from tinymist.tiles t where (t.x,t.y)=(p.x,p.y) and t.dug>cardinality(t.placed))
        or not exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) a(dx,dy)
           where tinymist.walkable(p.x+dx,p.y+dy,tinymist.height_at(p.x,p.y))) then
       select * into p.x,p.y from tinymist.cave_landing(p.x,p.y,true);
     else raise exception 'You can only climb out of a pit or cave';
     end if;
   end if;
   p.cave_origin:=null;
   return p;
 end if;
 if action is distinct from 'cave_mine' then raise exception 'Unknown cave action'; end if;
 if tx is null or ty is null or not tinymist.in_bounds(tx,ty)
    or tx not between p.x-1 and p.x+1 or ty not between p.y-1 and p.y+1
    then raise exception 'Move closer to that tile'; end if;
 if d=0 then raise exception 'There is no vein here'; end if;
 h:=tinymist.height_at(p.x,p.y);
 if not tinymist.walkable(tx,ty,h) or (tx<>p.x and ty<>p.y and
    (not tinymist.walkable(tx,p.y,h) or not tinymist.walkable(p.x,ty,h))) then
   raise exception 'The path is blocked';
 end if;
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
 select s0.tier into tier from tinymist.stats(p) s0;
 return tinymist.reward(tinymist.resource(p,mineral,1+d+tier),6);
end $$;


-- Never seed patrols on the route, or let a roaming hunter stop the
-- first step in either direction. A manual cut can lead to any adjacent
-- open block on the first stratum, unlike a directional natural ramp.
create or replace function tinymist.hunt_landing(tx int,ty int) returns boolean
language sql stable strict set search_path = '' as $$
 select case
   when tinymist.live_slope(tx,ty) is not null or tinymist.slope_landing(tx,ty) then true
   when tinymist.cave_depth(ty)=0 then tinymist.surface_cut(tx,ty)
   when tinymist.cave_depth(ty)=1 then exists(
       select from tinymist.tiles t where t.x between tx-1 and tx+1
         and t.y between ty-3000001 and ty-2999999
         and abs(t.x-tx)+abs(t.y-(ty-3000000))=1
         and tinymist.surface_cut(t.x,t.y))
   else false end
$$;

-- Adjacent strata are read-only previews. Reading a cutaway never
-- populates, moves, attacks or grants interaction range to distant mobs.
create function tinymist.hunt_view(px int,py int,radius int) returns jsonb
language sql stable strict set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
   'kind','mob','id',tinymist.mob_id(h.region_x,h.region_y),'steps',h.steps,
   'x',h.x,'y',h.y,'species',h.species,'name',s.name,
   'aggro',tinymist.hunt_is_hostile(h.species),'alerted',h.aggro_until>clock_timestamp(),'color',s.color,'drop',s.resource,
   'level',h.level,'hp',h.hp,'maxHp',h.max_hp,
   'str',h.level+2,'spd',h.level+2,'def',h.level+2
 ) order by h.region_x,h.region_y),'[]'::jsonb)
 from tinymist.hunts h cross join lateral tinymist.hunt_species(h.species) s
 where h.x between px-radius and px+radius and h.y between py-radius and py+radius
   and tinymist.mob_at(h.x,h.y)
$$;

create or replace function tinymist.nearby_mobs(px int,py int) returns jsonb
language plpgsql set search_path = '' as $$
begin
 perform tinymist.cleanup_arch_ambushes(px,py);
 perform tinymist.populate_hunts(px,py);
 perform tinymist.respawn_hunts(px,py);
 perform tinymist.roam_hunts(px,py);
 return tinymist.hunt_view(px,py,18);
end $$;

revoke all on function tinymist.live_slope(int,int),tinymist.surface_cut(int,int),
 tinymist.walk_step(tinymist.players,int,int),tinymist.hunt_view(int,int,int)
 from public,anon,authenticated;

-- Keep the existing RPC's ticket, lock, combat and cooldown checks.
-- Each patch must match once in the previously applied function.
do $walk$
declare change record; source text;
begin
 for change in select * from (values
  ('tinymist.water(int,int)',
   $s$if tinymist.height_at(tx,ty)>0 then return false; end if;$s$,
   $s$if tinymist.cave_depth(ty)>0 or tinymist.height_at(tx,ty)>0
    or tinymist.live_slope(tx,ty) is not null then return false; end if;$s$),
  ('tinymist.terrain_action(tinymist.players,text,int,int,text)',
   $s$perform pg_advisory_xact_lock(tx,ty);$s$,
   $s$perform pg_advisory_xact_lock(tx,ty);
 if tinymist.live_slope(tx,ty) is not null then raise exception 'Keep the slope clear'; end if;$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$(depth>0 and tinymist.hunt_landing(p.x,p.y) and
        (tinymist.cave_stairs(p.x,p.y) or tinymist.cave_entrance(p.x,tinymist.cave_local_y(p.y))))$s$,
   $s$tinymist.hunt_landing(p.x,p.y)$s$),
  ('tinymist.record_step()',
   $s$greatest(abs(new.x-old.x),abs(new.y-old.y))=1$s$,
   $s$greatest(abs(new.x-old.x),abs(tinymist.cave_local_y(new.y)-tinymist.cave_local_y(old.y)))=1$s$),
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$'elev',tinymist.height(t),$s$,
   $s$'elev',tinymist.height_at(t.x,t.y),$s$),
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$and (t.y between p.y-32 and p.y+32
       or (tinymist.cave_depth(p.y)=1 and t.y between p.y-3000000-32 and p.y-3000000+32))$s$,
   $s$and abs(tinymist.cave_local_y(t.y)-tinymist.cave_local_y(p.y))<=32$s$),
  ('tinymist.map_snapshot(tinymist.players,boolean,text)',
   $s$'mobs',tinymist.nearby_mobs(p.x,p.y),$s$,
   $s$'mobs',tinymist.nearby_mobs(p.x,p.y),
   'previewMobs',(case when tinymist.cave_depth(p.y)>0 then tinymist.hunt_view(p.x,p.y-3000000,8) else '[]'::jsonb end)
      || (case when tinymist.cave_depth(p.y)<2 then tinymist.hunt_view(p.x,p.y+3000000,8) else '[]'::jsonb end),
   'previewPlayers',coalesce((select jsonb_agg(tinymist.visible(other)) from tinymist.players other
     where other.id<>p.id and other.seen>now()-interval '30 seconds'
       and other.x between p.x-8 and p.x+8
       and (other.y between p.y-3000008 and p.y-2999992 or other.y between p.y+2999992 and p.y+3000008)),'[]'::jsonb),$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$tx:=p.x+dx; ty:=p.y+dy;
   if not tinymist.in_bounds(tx,ty) then raise exception 'You have reached the edge of the world'; end if;
   perform pg_advisory_xact_lock(tx,ty);
   height:=tinymist.height_at(p.x,p.y);
   if tinymist.mob_at(tx,ty) or not tinymist.walkable(tx,ty,height) or (dx<>0 and dy<>0 and
      (not tinymist.walkable(tx,p.y,height) or not tinymist.walkable(p.x,ty,height))) then raise exception 'The path is blocked'; end if;
   p.x:=tx; p.y:=ty;$s$,
   $s$p:=tinymist.walk_step(p,dx,dy);$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$'join','sync','move','cave_down','cave_up','cave_escape','cave_mine',$s$,
   $s$'join','sync','move','cave_escape','cave_mine',$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$elsif p_action in ('cave_down','cave_up','cave_escape','cave_mine') then$s$,
   $s$elsif p_action in ('cave_escape','cave_mine') then$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$if p_action in ('move','return','cave_down','cave_up','cave_escape') then$s$,
   $s$if p_action in ('move','return','cave_escape') then$s$),
  ('tinymist.world(text,jsonb,uuid)',
   $s$if p_action in ('join','sync','move','cave_down','cave_up','cave_mine') then$s$,
   $s$if p_action in ('join','sync','move','cave_mine') then$s$)
 ) a(signature,needle,patch)
 loop
   source:=pg_get_functiondef(change.signature::regprocedure);
   if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
     raise exception 'Unexpected movement function shape: %',change.signature;
   end if;
   execute replace(source,change.needle,change.patch);
 end loop;
end
$walk$;
