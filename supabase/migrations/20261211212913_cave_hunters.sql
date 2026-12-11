-- A cave hunt keeps its spawn region as its identity, even when it follows
-- a player into the next passage. Preserve the existing stored keys and the
-- active encounter index. Surface and arch fights keep their 12x12 grid.
alter table tinymist.encounters
  alter column region_x drop expression,
  alter column region_y drop expression;

create function tinymist.encounter_region() returns trigger
language plpgsql set search_path = '' as $$
begin
 if tinymist.cave_depth(new.y)>0 then
   -- battle_start already holds the hunt row lock.
   select h.region_x,h.region_y into strict new.region_x,new.region_y
   from tinymist.hunts h where (h.x,h.y)=(new.x,new.y);
 else
   new.region_x:=floor(new.x/12.0)::int;
   new.region_y:=floor(new.y/12.0)::int;
 end if;
 return new;
end $$;

create trigger encounter_region before insert or update of x,y on tinymist.encounters
 for each row execute function tinymist.encounter_region();

create or replace function tinymist.lock_hunt_target(tx int,ty int,target_id text default null)
returns tinymist.hunts language plpgsql set search_path = '' as $$
declare h tinymist.hunts; step jsonb; mark bigint;
begin
 if tinymist.cave_depth(ty)>0 then
   -- Accept an adjacent creature that moved since the client's last frame.
   -- Never switch to a different hunter which has since taken its place.
   select * into h from tinymist.hunts
    where x between tx-4 and tx+4 and y between ty-4 and ty+4
      and case when target_id is null then (x,y)=(tx,ty)
               else target_id=tinymist.mob_id(region_x,region_y) end
    for update;
   return h;
 end if;
 select * into h from tinymist.hunts
   where (region_x,region_y)=(floor(tx/12.0)::int,floor(ty/12.0)::int) for update;
 if not found or h.x is null then return null; end if;
 if (h.x,h.y)=(tx,ty) or target_id=tinymist.mob_id(h.region_x,h.region_y) then return h; end if;
 step:=h.steps->-1;
 mark:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if (step->>0)::bigint>=mark-5000 and ((step->>1)::int,(step->>2)::int)=(tx,ty) then return h; end if;
 return null;
end $$;

create or replace function tinymist.mob_level_at(tx int,ty int) returns int
language sql immutable strict set search_path = '' as $$
 select least(20,1+greatest(0,floor((sqrt(tx::float8*tx+sy::float8*sy)-10)/10)::int)
   +case tinymist.cave_depth(ty) when 1 then 2 when 2 then 5 else 0 end)
 from (select tinymist.cave_local_y(ty) as sy) p
$$;

create function tinymist.hunt_region_size(py int) returns int
language sql immutable strict set search_path = '' as $$
 select case tinymist.cave_depth(py) when 1 then 7 when 2 then 6 else 12 end
$$;

create function tinymist.cave_hunt_bonus(ty int) returns text
language sql immutable strict set search_path = '' as $$
 select case tinymist.cave_depth(ty) when 1 then 'crystal' when 2 then 'obsidian' end
$$;

create function tinymist.hunt_landing(tx int,ty int) returns boolean
language sql stable strict set search_path = '' as $$
 -- Reserve potential mouths too, so clearing a prop never reveals a
 -- hunter sitting on the landing. Only natural prop rolls can hide an
 -- unedited cavemouth, so most steps need no surface generation.
 select case when tinymist.cave_stairs(tx,ty) then true
   when tinymist.cave_depth(ty)=2 then false
   when tinymist.cave_mouth(tx,sy) then true
   when exists(select from tinymist.tiles t where (t.x,t.y)=(tx,sy)
     and (t.dug>=5 or t.prop='cavemouth')) then true
   when tinymist.hash(tx,sy,909)<0.20 then tinymist.cave_entrance(tx,sy)
   else false end
 from (select tinymist.cave_local_y(ty) sy) local
$$;

-- An existing surface patrol may already cover a new mouth. Likewise a
-- player can dig directly above a hunter on the first floor. Reuse normal
-- relocation, preserving active encounters and granting no kill rewards.
create function tinymist.clear_hunt_landing(tx int,ty int) returns void
language plpgsql set search_path = '' as $$
declare h tinymist.hunts;
begin
 select * into h from tinymist.hunts where (x,y)=(tx,ty)
   and region_x<1000001 and not respawn_pending for update skip locked;
 if found and not exists(select from tinymist.encounters e
    where (e.region_x,e.region_y,e.generation)=(h.region_x,h.region_y,h.returns_at)
      and e.result is null and e.deadline>statement_timestamp()-interval '2 minutes') then
   update tinymist.hunts set respawn_pending=true,next_step=clock_timestamp()
     where (region_x,region_y)=(h.region_x,h.region_y);
 end if;
end $$;

do $openings$
begin
 perform tinymist.clear_hunt_landing(h.x,h.y)
 from tinymist.hunts h where h.x is not null and h.region_x<1000001
   and not h.respawn_pending and tinymist.hunt_landing(h.x,h.y)
   and tinymist.cave_entrance(h.x,h.y);
end
$openings$;

-- Keep the starting chambers navigable, even when several hunters give chase.
create function tinymist.cave_hunter_open(tx int,ty int) returns boolean
language sql stable strict set search_path = '' as $$
 select case when not tinymist.cave_open(tx,ty) then false else
   not (ty between 2999999 and 3000001 and tx between 10 and 12)
   and not (ty between 3000009 and 3000011 and tx between -1 and 1)
   and not (tinymist.cave_local_y(ty) between 11 and 13 and tx between 11 and 13)
   and tinymist.cave_vein(tx,ty) is null
   and not tinymist.hunt_landing(tx,ty)
   and not exists(select from tinymist.hunts where (x,y)=(tx,ty))
   and not exists(select from tinymist.players where (x,y)=(tx,ty))
   and not exists(select from tinymist.bags where (x,y)=(tx,ty))
 end
$$;

-- Breadth-first search backwards through a small, bounded set of floor
-- tiles. Only alert reachable hunters. A bend may require a step *away*
-- from the player, and diagonal contact through a rock never counts.
create function tinymist.cave_chase_step(hx int,hy int,px int,py int,radius int) returns int[]
language plpgsql stable strict set search_path = '' as $$
declare
 xs int[]:=array[px]; ys int[]:=array[py]; lengths int[]:=array[0];
 seen boolean[]:=array_fill(false,array[2*radius+1,2*radius+1],array[px-radius,py-radius]);
 dx int[]:=array[0,0,-1,1]; dy int[]:=array[-1,1,0,0];
 head int:=1; nx int; ny int; distance int;
begin
 seen[px][py]:=true;
 while head<=cardinality(xs) loop
   if abs(xs[head]-hx)+abs(ys[head]-hy)=1 then return array[xs[head],ys[head]]; end if;
   distance:=lengths[head]+1;
   for i in 1..4 loop
     nx:=xs[head]+dx[i]; ny:=ys[head]+dy[i];
     if distance+abs(nx-hx)+abs(ny-hy)>radius or seen[nx][ny] then continue; end if;
     seen[nx][ny]:=true;
     if not tinymist.cave_hunter_open(nx,ny) then continue; end if;
     xs:=array_append(xs,nx); ys:=array_append(ys,ny); lengths:=array_append(lengths,distance);
   end loop;
   head:=head+1;
 end loop;
 return null;
end $$;

revoke all on function tinymist.encounter_region(),tinymist.hunt_region_size(int),
 tinymist.cave_hunt_bonus(int),tinymist.hunt_landing(int,int),tinymist.cave_hunter_open(int,int),
 tinymist.clear_hunt_landing(int,int),tinymist.cave_chase_step(int,int,int,int,int) from public,anon,authenticated;

-- Keep the existing spawn/respawn, advisory locks, battle lifecycle and
-- receipts. The three region_y ranges are disjoint even at the world edges.
do $hunters$
declare change record; signature regprocedure; source text;
begin
 for change in select * from (values
  ('tinymist.arch_ambush(tinymist.players,int,int,float8)',
   $s$if tinymist.safe(cell.x,cell.y) or$s$,
   $s$if tinymist.safe(cell.x,cell.y) or tinymist.hunt_landing(cell.x,cell.y) or$s$),
  ('tinymist.cave_action(tinymist.players,text,int,int)',
   $s$if not tinymist.cave_open(tx,dest_y) or tinymist.mob_at(tx,dest_y)$s$,
   $s$if depth=0 then perform tinymist.clear_hunt_landing(tx,dest_y); end if;
 if not tinymist.cave_open(tx,dest_y) or tinymist.mob_at(tx,dest_y)$s$),
  ('tinymist.hunt_spawn_open(int,int)',
   $s$select tx between -1000000 and 1000000 and ty between -1000000 and 1000000$s$,
   $s$select case when tinymist.cave_depth(ty)>0 then
    tinymist.cave_hunter_open(tx,ty)
    and exists(select from (values (1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
      where tinymist.cave_open(tx+d.dx,ty+d.dy))
   else tinymist.in_bounds(tx,ty) and not tinymist.hunt_landing(tx,ty)$s$),
  ('tinymist.hunt_spawn_open(int,int)',
   $s$and tinymist.walkable(tx+d.dx,ty+d.dy,tinymist.height_at(tx,ty)))$s$,
   $s$and tinymist.walkable(tx+d.dx,ty+d.dy,tinymist.height_at(tx,ty))) end$s$),
  ('tinymist.mob_can_roam_to(int,int,int)',
   $s$select abs(tx)<=1000000 and abs(ty)<=1000000$s$,
   $s$select case when tinymist.cave_depth(ty)>0 then tinymist.cave_hunter_open(tx,ty)
    else tinymist.in_bounds(tx,ty) and not tinymist.hunt_landing(tx,ty)$s$),
  ('tinymist.mob_can_roam_to(int,int,int)',
   $s$(tinymist.natural_tile(tx,ty)).prop is null)$s$,
   $s$(tinymist.natural_tile(tx,ty)).prop is null) end$s$),
  ('tinymist.hunt_spawn_species(int,int,int,int,int,int)',
   $s$select case when lvl=1 then 5$s$,
   $s$select case when tinymist.cave_depth(ty)>0 then
       case when tinymist.hunt_is_hostile(previous) then previous
            else (array[0,2,4,10,11,12])[1+floor(tinymist.hash(rx,ry,853)*6)::int] end
     when lvl=1 then 5$s$),

  ('tinymist.populate_hunts(int,int)',
   $s$declare r record;$s$,
   $s$declare span int:=tinymist.hunt_region_size(py); r record;$s$),
  ('tinymist.populate_hunts(int,int)',
   $s$from generate_series(floor((px-18)/12.0)::int,floor((px+18)/12.0)::int) rx
      cross join generate_series(floor((py-18)/12.0)::int,floor((py+18)/12.0)::int) ry$s$,
   $s$from generate_series(floor((px-18)::float8/span)::int,floor((px+18)::float8/span)::int) rx
      cross join generate_series(floor((py-18)::float8/span)::int,floor((py+18)::float8/span)::int) ry$s$),
  ('tinymist.populate_hunts(int,int)',
   $s$generate_series(r.rx*12,r.rx*12+11) x
      cross join generate_series(r.ry*12,r.ry*12+11) y$s$,
   $s$generate_series(r.rx*span,(r.rx+1)*span-1) x
      cross join generate_series(r.ry*span,(r.ry+1)*span-1) y$s$),
  ('tinymist.respawn_hunts(int,int)',
   $s$declare h tinymist.hunts;$s$,
   $s$declare span int:=tinymist.hunt_region_size(py); h tinymist.hunts;$s$),
  ('tinymist.respawn_hunts(int,int)',
   $s$q.region_x between floor((px-18)/12.0)::int and floor((px+18)/12.0)::int
     and q.region_y between floor((py-18)/12.0)::int and floor((py+18)/12.0)::int$s$,
   $s$q.region_x between floor((px-18)::float8/span)::int and floor((px+18)::float8/span)::int
     and q.region_y between floor((py-18)::float8/span)::int and floor((py+18)::float8/span)::int$s$),
  ('tinymist.respawn_hunts(int,int)',
   $s$generate_series(h.region_x*12,h.region_x*12+11) cx
       cross join generate_series(h.region_y*12,h.region_y*12+11) cy$s$,
   $s$generate_series(h.region_x*span,(h.region_x+1)*span-1) cx
       cross join generate_series(h.region_y*span,(h.region_y+1)*span-1) cy$s$),
  ('tinymist.respawn_hunts(int,int)',
   $s$and (h.species<>7 or$s$,
   $s$and (span<>12 or ((h.species<>7 or$s$),
  ('tinymist.respawn_hunts(int,int)',
   $s$and (h.species<>12 or tinymist.marsh_fly_habitat(cx,cy))$s$,
   $s$and (h.species<>12 or tinymist.marsh_fly_habitat(cx,cy))))$s$),
  ('tinymist.roam_hunts(int,int)',
   $s$where h.x+d.dx between h.region_x*12 and h.region_x*12+11
        and h.y+d.dy between h.region_y*12 and h.region_y*12+11$s$,
   $s$where (tinymist.cave_depth(py)>0 or
          (h.x+d.dx between h.region_x*12 and h.region_x*12+11
           and h.y+d.dy between h.region_y*12 and h.region_y*12+11))$s$),

  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$h tinymist.hunts; dest record;$s$,
   $s$depth int:=tinymist.cave_depth(p.y); step int[];
 h tinymist.hunts; dest record;$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$if p.hp<=0 or tinymist.safe(p.x,p.y)$s$,
   $s$if p.hp<=0 or tinymist.safe(p.x,p.y)
    or (depth>0 and tinymist.hunt_landing(p.x,p.y) and
        (tinymist.cave_stairs(p.x,p.y) or tinymist.cave_entrance(p.x,tinymist.cave_local_y(p.y))))$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$and a.radius>0 and greatest(abs(q.x-p.x),abs(q.y-p.y))<=a.radius$s$,
   $s$and case when depth>0 then abs(q.x-p.x)+abs(q.y-p.y)<=5+depth
         else a.radius>0 and greatest(abs(q.x-p.x),abs(q.y-p.y))<=a.radius end$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$if h.aggro_target is distinct from p.id or h.aggro_until<=stamp then$s$,
   $s$if depth>0 then
     step:=tinymist.cave_chase_step(h.x,h.y,p.x,p.y,5+depth);
     if step is null then continue; end if;
   end if;
   if h.aggro_target is distinct from p.id or h.aggro_until<=stamp then$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$select a.step_ms*interval '1 millisecond' into cadence$s$,
   $s$select case depth when 1 then 900 when 2 then 700 else a.step_ms end
     *interval '1 millisecond' into cadence$s$),
  ('tinymist.tick_mob_aggro(tinymist.players)',
   $s$where h.x+d.dx between h.region_x*12 and h.region_x*12+11
       and h.y+d.dy between h.region_y*12 and h.region_y*12+11
       and abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<=7
       and abs(h.x+d.dx-p.x)+abs(h.y+d.dy-p.y)<abs(h.x-p.x)+abs(h.y-p.y)$s$,
   $s$where case when depth>0 then
         (h.x+d.dx,h.y+d.dy)=(step[1],step[2])
         and abs(step[1]-h.spawn_x)+abs(step[2]-h.spawn_y)<=10
       else h.x+d.dx between h.region_x*12 and h.region_x*12+11
         and h.y+d.dy between h.region_y*12 and h.region_y*12+11
         and abs(h.x+d.dx-h.spawn_x)+abs(h.y+d.dy-h.spawn_y)<=7
         and abs(h.x+d.dx-p.x)+abs(h.y+d.dy-p.y)<abs(h.x-p.x)+abs(h.y-p.y) end$s$),

  -- Credit the guaranteed bonus inside the same lethal-hit branch as the
  -- normal loot. A rare find may be the very same material as this bonus.
  ('tinymist.hunt(uuid,int,int,text)',
   $s$p:=tinymist.resource(p,tinymist.hunt_trophy(h.species),1);$s$,
   $s$p:=tinymist.resource(p,tinymist.hunt_trophy(h.species),1);
          if tinymist.cave_depth(h.y)>0 then
            p:=tinymist.resource(p,tinymist.cave_hunt_bonus(h.y),tinymist.cave_depth(h.y));
          end if;$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$tx not between -1000000 and 1000000 or ty not between -1000000 and 1000000$s$,
   $s$not tinymist.in_bounds(tx,ty)$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$select r.id into rare_find from tinymist.hunt_rare_profile(h.species) r$s$,
   $s$if h.region_x<1000001 and tinymist.cave_depth(h.y)>0 then
         loot:=tinymist.quantity(loot,tinymist.cave_hunt_bonus(h.y),tinymist.cave_depth(h.y));
       end if;
       select r.id into rare_find from tinymist.hunt_rare_profile(h.species) r$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
   $s$end)=1;
       if rare_find is not null then loot:=loot||jsonb_build_object(rare_find,1); end if;$s$,
   $s$end)=1+coalesce((loot->>r.id)::int,0);
       if rare_find is not null then loot:=tinymist.quantity(loot,rare_find,1); end if;$s$)
 ) a(signature,needle,patch) order by a.signature
 loop
   if signature is distinct from change.signature::regprocedure then
     if source is not null then execute source; end if;
     signature:=change.signature::regprocedure;
     source:=pg_get_functiondef(signature);
   end if;
   if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
     raise exception 'Unexpected cave hunter function shape: %',change.signature;
   end if;
   source:=replace(source,change.needle,change.patch);
 end loop;
 execute source;
end
$hunters$;
