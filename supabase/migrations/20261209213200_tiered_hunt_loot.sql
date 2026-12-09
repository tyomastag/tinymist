-- Ordinary victories scale only the existing main resource. Event summons
-- retain one unit; PvP, flee, loss and XP are unchanged.
create function tinymist.hunt_loot_amount(mob_level int, hero_level int, event_hunt boolean)
returns int language sql immutable strict set search_path = '' as $$
 select case when event_hunt then 1
   else 1 + least(4,greatest(0,mob_level/3))
          + case when mob_level-hero_level>=3 then 1 else 0 end end
$$;
revoke all on function tinymist.hunt_loot_amount(int,int,boolean) from public,anon,authenticated;

do $loot$
declare p record; f text;
begin
 for p in select * from (values
  ('tinymist.hunt(uuid,integer,integer,text)',
    $s$enemy_move text; damage int; points int; message text; reflected boolean := false;$s$,
    $s$enemy_move text; damage int; points int; loot_amount int; message text; reflected boolean := false;$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
    $s$p:=tinymist.resource(p,species.resource,1);$s$,
    $s$loot_amount:=tinymist.hunt_loot_amount(h.level,p.level,h.region_x>=1000001);
        p:=tinymist.resource(p,species.resource,loot_amount);$s$),
  ('tinymist.hunt(uuid,integer,integer,text)',
    $s$message:=format('Победа! %s повержен. +%s ОП и добыча в сумке.',species.name,points);$s$,
    $s$message:=format('Победа! %s повержен. +%s ОП. Добыча в сумке: ×%s.',species.name,points,loot_amount);$s$),
  ('tinymist.encounter_action(uuid,text,jsonb)',
    $s$select jsonb_build_object(s.resource,1) into loot from tinymist.hunt_species(h.species) s;$s$,
    $s$select jsonb_build_object(s.resource,tinymist.hunt_loot_amount(h.level,p.level,h.region_x>=1000001))
        into loot from tinymist.hunt_species(h.species) s;$s$)
 ) a(signature,needle,patch)
 loop
  f:=pg_get_functiondef(p.signature::regprocedure);
  if length(f)-length(replace(f,p.needle,''))<>length(p.needle) then
   raise exception 'Unexpected reward function shape: %',p.signature;
  end if;
  execute replace(f,p.needle,p.patch);
 end loop;
end
$loot$;
