-- Keep these pure map functions in sync with cave-map.js. A floor has the
-- same horizontal extent as the surface and its own disjoint band of y.
create or replace function tinymist.cave_depth(y integer) returns integer
language sql immutable strict parallel safe set search_path = '' as $$
  select case when y between 2000000 and 4000000 then 1
              when y between 5000000 and 7000000 then 2 else 0 end
$$;

create or replace function tinymist.cave_local_y(y integer) returns integer
language sql immutable strict parallel safe set search_path = '' as $$
  select y - 3000000 * tinymist.cave_depth(y)
$$;

-- An edge has one shared gate and two independent bends. Carve the full
-- change of offset at every step so diagonal turns are walkable on foot.
create or replace function tinymist.cave_open(x integer, y integer) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  d integer := tinymist.cave_depth(y);
  sy integer := y - d * 3000000;
  cx integer; cy integer; dx integer; dy integer; radius integer;
  lx integer; ly integer; along integer; across integer; n integer; lane integer;
  roll integer; gate integer; bend integer; origin integer; slope integer;
  step integer; a integer; b integer; width integer;
begin
  if d = 0 or x not between -1000000 and 1000000 then return false; end if;
  cx := floor((x + 7)::float8 / 13);
  cy := floor((sy + 7)::float8 / 13);
  dx := x - 13 * cx + 1;
  dy := sy - 13 * cy + 1;
  radius := case when cx = 0 and cy = 1 then 3
                 else 1 + floor(tinymist.hash(cx, cy, 840 + d) * 3)::integer end;
  if abs(dx) <= radius and abs(dy) <= radius and abs(dx) + abs(dy) <= radius + 1 then
    return true;
  end if;
  for axis in 0..1 loop
    if axis = 0 then
      along := dx; across := dy; lane := cy;
    else
      along := dy; across := dx; lane := cx;
    end if;
    n := abs(along);
    continue when n = 0;
    lx := cx - (along < 0 and axis = 0)::integer;
    ly := cy - (along < 0 and axis = 1)::integer;
    roll := floor(tinymist.hash(lx, ly, 830 + 2 * d + axis) * 16777216);
    -- Alternate cross passages always connect. Others may end in rock.
    continue when axis = d % 2 and (lane & 1) = 0 and (roll & 1) = 0 and n > 4;
    -- Keep turns from falling outside the world in clipped edge chambers.
    if abs(lane) = 76923 then
      gate := 0; bend := 0;
    else
      gate := roll % 9 - 4;
      bend := (roll >> (case when along < 0 then 4 else 7 end)) % 7 - 3;
    end if;
    if n <= 3 then
      origin := 0; slope := bend; step := n;
    else
      origin := bend; slope := gate - bend; step := n - 3;
    end if;
    a := origin + slope * (step - 1) / 3;
    b := origin + slope * step / 3;
    width := roll >> (10 + n);
    if across between least(a, b) - (width & 1) and greatest(a, b) + ((width >> 1) & 1) then
      return true;
    end if;
  end loop;
  return false;
end
$$;

-- A shaft sits at a chamber center on both floors, with a clear 3 x 3 landing.
create or replace function tinymist.cave_stairs(x integer, y integer) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare d integer := tinymist.cave_depth(y); sy integer := y - d * 3000000;
begin
  if d = 0 or x not between -1000000 and 1000000 then return false; end if;
  if x = -1000000 or sy = -1000000 then return false; end if;
  if (x + 1) % 13 <> 0 or (sy + 1) % 13 <> 0 then return false; end if;
  if x = 12 and sy = 12 then return true; end if;
  return (abs(x) > 24 or abs(sy) > 24) and tinymist.hash(x, sy, 850) < 0.2;
end
$$;

-- Surface candidates only. The caller also checks water, props and building.
create or replace function tinymist.cave_mouth(x integer, y integer) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare gx integer; gy integer; spot integer;
begin
  if x not between -1000000 and 1000000 or y not between -1000000 and 1000000 then return false; end if;
  if (x = 11 and y = 0) or (x = 0 and y = 10) then return true; end if;
  if abs(x) <= 14 and abs(y) <= 14 then return false; end if;
  -- Try one spot in the inner 5 x 5 of each 7 x 7 patch.
  gx := floor((x + 3)::float8 / 7);
  gy := floor((y + 3)::float8 / 7);
  spot := floor(tinymist.hash(gx, gy, 851) * 25);
  return x = gx * 7 + spot % 5 - 2 and y = gy * 7 + spot / 5 - 2
     and tinymist.cave_open(x, y + 3000000) and not tinymist.cave_stairs(x, y + 3000000);
end
$$;

create or replace function tinymist.cave_vein(x integer, y integer) returns text
language plpgsql immutable strict set search_path = '' as $$
declare d integer := tinymist.cave_depth(y); roll float8;
begin
  if d = 0 then return null; end if;
  if x = 13 and y = 3000000 then return 'iron'; end if;
  roll := tinymist.hash(x, y, 852);
  if roll >= (case when d = 1 then 0.085 else 0.11 end)::float8
     or not tinymist.cave_open(x, y) or tinymist.cave_stairs(x, y) then return null; end if;
  if d = 1 then
    if tinymist.cave_mouth(x, y - 3000000) then return null; end if;
    return case when roll < 0.035 then 'iron' when roll < 0.065 then 'coal'
                when roll < 0.080 then 'crystal' else 'obsidian' end;
  end if;
  return case when roll < 0.018 then 'iron' when roll < 0.033 then 'coal'
              when roll < 0.065 then 'crystal' when roll < 0.095 then 'obsidian'
              else 'essence' end;
end
$$;

revoke all on function tinymist.cave_depth(integer), tinymist.cave_local_y(integer),
  tinymist.cave_open(integer, integer), tinymist.cave_stairs(integer, integer),
  tinymist.cave_mouth(integer, integer), tinymist.cave_vein(integer, integer)
  from public, anon, authenticated;
