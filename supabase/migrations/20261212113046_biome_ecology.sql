-- Only generate untouched cells. Harvest clocks, excavations and placed
-- blocks remain authoritative in tinymist.tiles. Match highlands.js.
create function tinymist.surface_biome(tx int, ty int, elevation int) returns int
language sql immutable strict set search_path = '' as $$
  select tinymist.biome(elevation,
    tinymist.fbm(tx*.052::float8+24.3,ty*.052::float8-15.1,202),
    tinymist.fbm(tx*.056::float8-11.4,ty*.056::float8+37.8,303),
    tinymist.fbm(tx*.062::float8+63.2,ty*.062::float8+9.7,404))
$$;
revoke all on function tinymist.surface_biome(int,int,int) from public,anon,authenticated;

create or replace function tinymist.natural_tile(tx int,ty int) returns tinymist.tiles
language plpgsql stable strict set search_path = '' as $$
declare
  t tinymist.tiles; approach text; b int; options text[]; cover float8;
begin
  t.x:=tx; t.y:=ty; t.base:=tinymist.elevation(tx,ty); t.placed:='{}'; t.dug:=0; t.built:=false;
  t.seed:=tinymist.hash(tx,ty,909);
  approach:=tinymist.approach(tx,ty);
  if approach is not null then
    if approach not in ('pond','bank') then t.prop:=approach; end if;
    return t;
  end if;
  if t.seed>=.47 or (t.base=0 and t.seed>=.07) then return t; end if;

  -- Skip climate sampling when the roll exceeds every biome's density.
  cover:=least(1,greatest(0,(tinymist.noise(tx*.17::float8,ty*.17::float8,943)-.30)*2.5));
  if t.seed>=.20 and t.seed>=.08+.39*cover then return t; end if;
  b:=tinymist.surface_biome(tx,ty,t.base);
  if b in (6,7,8,9,31) then
    if t.seed>=.08+.39*cover then return t; end if;
    if cover<.15 then t.prop:='mushrooms_cyan';
    elsif cover>.55 then t.prop:=case b when 31 then 'snowpine' when 9 then 'deadtree' else 'pine' end;
    end if;
  elsif b in (4,5,10,11,13) then
    if t.seed>=.07+.24*cover then return t; end if;
    if cover>.65 then t.prop:=case when b in (5,13) then 'mushrooms_cyan' else 'reeds' end; end if;
  elsif b in (15,16,25,26,27,28,30) then
    if t.seed>=.025+.29*cover then return t; end if;
    if cover>.65 then
      t.prop:=case when b in (15,27) then 'cavemouth' when b in (25,28) then 'obelisk' else 'crystals' end;
    end if;
  elsif b in (17,18,21) then
    if t.seed>=.02+.11*cover then return t; end if;
  elsif b in (14,19,24) then
    -- Preserve the volcanic rim and every existing lava spring.
    if t.seed>=.20 then return t; end if;
  elsif t.base>0 then
    if t.seed>=.04+.15*cover then return t; end if;
    if cover<.32 then t.prop:=case when b=29 then 'snowpine' else 'pine' end;
    elsif cover<.54 then t.prop:='runestone'; end if;
  end if;
  -- slope_at retains its original 20% roll even in the thicker forests.
  if tinymist.slope(tx,ty) is not null then t.prop:=null; return t; end if;
  if t.prop is null then
    select props into options from tinymist.biomes where id=b;
    t.prop:=options[1+floor(tinymist.hash(tx,ty,919)*cardinality(options))::int];
  end if;
  t.seed:=tinymist.hash(tx,ty,929);
  return t;
end $$;

-- Existing bucket sources were placed on clear tiles. Reserve that bare
-- ground if a new stand overlaps it. Recompute streams around new growth.
do $sources$
declare p record;
begin
  for p in select x,y from tinymist.pours order by x,y loop
    if (tinymist.natural_tile(p.x,p.y)).prop is not null then
      insert into tinymist.tiles(x,y,base) values(p.x,p.y,tinymist.elevation(p.x,p.y))
        on conflict(x,y) do nothing;
    end if;
    perform tinymist.lock_flow(p.x,p.y);
    perform tinymist.reflow(p.x,p.y);
  end loop;
end
$sources$;

-- Common residents fill the gaps between specialist habitats. A patrol keeps
-- its region ID, prior species and level rules through a respawn.
create function tinymist.resident(b int, roll float8) returns int
language sql immutable strict set search_path = '' as $$
  select case
    when b in (6,7,8,9,31) then case when roll<.65 then 3 else 2 end
    when b in (4,5,10,11,13) then case when roll<.70 then 1 else 2 end
    when b in (14,19,24) then case when roll<.60 then 0 else 4 end
    when b in (15,16,25,26,27,28,30) then case when roll<.45 then 3 when roll<.75 then 0 else 4 end
    else case when roll<.45 then 2 when roll<.75 then 1 else 4 end
  end
$$;
revoke all on function tinymist.resident(int,float8) from public,anon,authenticated;

-- Retain the existing spawn priorities and patrol locks. During a grazing
-- step the nearest live player carrying at least three herbs attracts
-- Mosslings, Cloverhorns and Bamboo Pandas. No herbs are consumed.
do $ecology$
declare change record; source text;
begin
  for change in select * from (values
    ('tinymist.hunt_spawn_species(int,int,int,int,int,int)',
      $s$else floor(tinymist.hash(rx,ry,627)*5)::int end$s$,
      $s$else tinymist.resident(tinymist.surface_biome(tx,ty,tinymist.elevation(tx,ty)),tinymist.hash(rx,ry,627)) end$s$),
    ('tinymist.roam_hunts(int,int)',
      $s$h tinymist.hunts; dest record;$s$,
      $s$lure_x int; lure_y int;
  h tinymist.hunts; dest record;$s$),
    ('tinymist.roam_hunts(int,int)',
      $s$for dest in select h.x+d.dx x,h.y+d.dy y$s$,
      $s$lure_x:=null;
    if h.species in (5,6,9) and abs(h.x-h.spawn_x)+abs(h.y-h.spawn_y)<=3 then
      select p.x,p.y into lure_x,lure_y from tinymist.players p
      where p.x between h.x-4 and h.x+4 and p.y between h.y-4 and h.y+4
        and abs(h.x-p.x)+abs(h.y-p.y)<=4 and (p.resources->>'herb')::int>=3
        and p.hp>0 and p.seen>stamp-interval '30 seconds'
      order by abs(h.x-p.x)+abs(h.y-p.y),p.id limit 1;
    end if;
    for dest in select h.x+d.dx x,h.y+d.dy y$s$),
    ('tinymist.roam_hunts(int,int)',
      $s$and tinymist.mob_can_roam_to(h.x+d.dx,h.y+d.dy,origin_height)$s$,
      $s$and (lure_x is null or abs(h.x+d.dx-lure_x)+abs(h.y+d.dy-lure_y)<abs(h.x-lure_x)+abs(h.y-lure_y))
        and tinymist.mob_can_roam_to(h.x+d.dx,h.y+d.dy,origin_height)$s$)
  ) as patches(signature,needle,patch)
  loop
    source:=pg_get_functiondef(change.signature::regprocedure);
    if length(source)-length(replace(source,change.needle,''))<>length(change.needle) then
      raise exception 'Unexpected ecology patch target %',change.signature;
    end if;
    execute replace(source,change.needle,change.patch);
  end loop;
end
$ecology$;
