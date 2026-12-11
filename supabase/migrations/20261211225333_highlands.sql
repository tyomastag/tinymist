-- Only natural terrain changes. Existing columns keep their saved base and stacks.
-- Match the coastlines and regional thresholds in highlands.js.
create or replace function tinymist.elevation(x integer, y integer) returns integer
language plpgsql immutable strict set search_path = '' as $$
declare
  a text := tinymist.approach(x,y);
  n float8;
  h int;
  ax int := abs(x);
  ay int := abs(y);
  foothills int;
  road int;
begin
  if a is not null then return case when a='pond' then 0 else 1 end; end if;
  n := tinymist.fbm(x*.075::float8,y*.075::float8,101);
  if n < .31 then return 0; end if;
  if n < .51 then return 1; end if;
  h := least(9, 2 + floor((n - .51) * 20)::int);
  if ax >= 18 or ay >= 17 then return h; end if;
  foothills := greatest(2, ax - 7, ay - 6);
  road := least(ay + greatest(0, ax - 10), ax + greatest(0, ay - 9));
  return least(h, foothills, 1 + road);
end
$$;

create or replace function tinymist.biome(e integer, t double precision, m double precision, c double precision)
returns integer language plpgsql immutable strict set search_path = '' as $$
begin
  if e=0 then return case when c > .56 then 2 when m > .54 then 1 else 0 end; end if;
  if e >= 7 or (e >= 4 and t < .40) then return 30; end if;
  if t < .30 then return case when m > .54 then 31 else 29 end; end if;
  if e >= 4 then
    return case when c > .64 then 19 when m > .58 then 16 when t > .61 then 26
                when c > .54 then 28 else 15 end;
  end if;
  if m < .34 then
    return case when c > .65 then 14 when t > .56 then 21 when c > .50 then 17 else 18 end;
  end if;
  if m > .60 then
    return case when t < .42 then 7 when c > .60 then 11 when c > .48 then 5
                when e=1 then 4 else 13 end;
  end if;
  if c > .59 then return case when t > .60 then 24 else 12 end; end if;
  if t < .39 then return case when e=1 then 10 else 7 end; end if;
  if c < .34 then return case when e=1 or m > .50 then 4 else 8 end; end if;
  if t > .56 then
    return case when m > .54 then 8 when m >= .42 then 3 when e=1 then 23 else 6 end;
  end if;
  if m < .41 then return case when c > .49 then 25 else 27 end; end if;
  if c > .51 then return 9; end if;
  if m > .52 then return 8; end if;
  return case when e=1 then 22 else 20 end;
end
$$;
