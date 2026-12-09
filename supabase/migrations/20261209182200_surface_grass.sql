alter table tinymist.tiles add column earth_since timestamptz;

create function tinymist.track_earth_surface() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(new.placed[cardinality(new.placed)],'') <> 'earth'
    or tinymist.height(new) <= 0 or new.built then
    new.earth_since := null;
  elsif tg_op = 'INSERT' then
    new.earth_since := clock_timestamp();
  elsif new.placed is distinct from old.placed or new.dug is distinct from old.dug
     or new.base is distinct from old.base or new.built is distinct from old.built
     or old.earth_since is null then
    new.earth_since := clock_timestamp();
  else
    new.earth_since := old.earth_since;
  end if;
  return new;
end $$;

revoke all on function tinymist.track_earth_surface() from public,anon,authenticated;

create trigger track_earth_surface before insert or update on tinymist.tiles
for each row execute function tinymist.track_earth_surface();

-- Give legacy, eligible earth surfaces a shared starting point.
update tinymist.tiles t set earth_since=clock_timestamp()
where t.placed[cardinality(t.placed)]='earth' and tinymist.height(t)>0 and not t.built;

-- Extend the current map response without replacing any later map logic.
do $$
declare definition text:=pg_get_functiondef('tinymist.map_snapshot(tinymist.players,boolean,text)'::regprocedure);
  anchor constant text:='''placed'',t.placed)';
begin
  if length(definition)-length(replace(definition,anchor,''))<>length(anchor) then
    raise exception 'Unexpected map snapshot terrain format';
  end if;
  execute replace(definition,anchor,
    '''placed'',t.placed,''earthSince'',floor(extract(epoch from t.earth_since)*1000))');
end $$;
