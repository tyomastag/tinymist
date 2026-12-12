-- Refined materials belong in the resource stack, where existing tool,
-- building and equipment recipes already spend them. Keep kit rolls separate.
alter table tinymist.recipes add column resource_output text;
insert into tinymist.recipes(id,cost,resource_output,amount,strength,speed,defense,tier) values
 ('charcoal',   '{"wood":2}',              'coal',1,0,0,0,0),
 ('smelt_iron', '{"raw_iron":2,"coal":1}', 'iron',3,0,0,0,0);

-- Match terrain.js even across negative cell boundaries. Each pocket occupies
-- two adjacent depths, so one exposed iron seam can feed a batch at the forge.
create function tinymist.deposit(x int, y int, depth int) returns text
language plpgsql immutable strict set search_path = '' as $$
declare
  band int := (depth - 2) / 2;
  u int := x + 3 * band;
  v int := y + band;
  cx int := floor(u / 4.0);
  cy int := floor(v / 4.0);
  seed int := 1408 + 4 * band;
  kind float8 := tinymist.hash(cx, cy, seed);
  dx int;
  dy int;
  radius_sq int;
begin
  if depth < 4 and kind >= .58 then return 'stone'; end if;
  dx := u - 4 * cx - 1 - floor(2 * tinymist.hash(cx, cy, seed + 1));
  dy := v - 4 * cy - 1 - floor(2 * tinymist.hash(cx, cy, seed + 2));
  radius_sq := case when tinymist.hash(cx, cy, seed + 3) < .5 then 1 else 2 end;
  if dx * dx + dy * dy > radius_sq then
    return case when depth < 18 then 'stone' else 'obsidian' end;
  end if;
  if depth < 8 then
    return case when kind < (case when depth < 4 then .33 else .47 end)
                then 'coal' else 'raw_iron' end;
  end if;
  return case when kind < .55 then 'crystal' else 'raw_iron' end;
end $$;
revoke all on function tinymist.deposit(int,int,int) from public,anon,authenticated;

-- Preserve the existing world action locks, item costs, depth checks, caches
-- and placed-block refunds. Abort the migration if a patch no longer matches.
do $mining$
declare change record; source text;
begin
  for change in select * from (values
    ('tinymist.manage_item(tinymist.players,text,text)',
      $s$elsif r.contents is not null then$s$,
      $s$elsif r.resource_output is not null then p:=tinymist.resource(p,r.resource_output,r.amount);
   elsif r.contents is not null then$s$),
    ('tinymist.terrain_action(tinymist.players,text,int,int,text)',
      $s$when t.dug<8 then case t.dug%4 when 3 then 'coal' when 1 then 'iron' else 'stone' end
         when t.dug<18 then case when t.dug%4=0 then 'crystal' when seam<0.5 then 'iron' else 'stone' end
         else case when seam<0.52 then 'obsidian' when seam<0.77 then 'crystal' else 'iron' end end;$s$,
      $s$else tinymist.deposit(tx,ty,t.dug) end;$s$)
  ) edits(signature,needle,patch)
  loop
    source:=pg_get_functiondef(change.signature::regprocedure);
    if length(source)-length(replace(source,change.needle,'')) <> length(change.needle) then
      raise exception 'Unexpected mining function shape: %',change.signature;
    end if;
    execute replace(source,change.needle,change.patch);
  end loop;
end
$mining$;
