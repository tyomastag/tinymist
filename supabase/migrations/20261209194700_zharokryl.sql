-- Keep the existing species ID, level, aggression and coal drop.
do $zharokryl$
declare
  source text := pg_get_functiondef('tinymist.hunt_species(integer)'::regprocedure);
  old_entry constant text := $s$(0,'Пепельный страж','#d95d5d','coal')$s$;
  new_entry constant text := $s$(0,'Жарокрыл','#e26a3d','coal')$s$;
begin
  if length(source)-length(replace(source,old_entry,'')) <> length(old_entry) then
    raise exception 'Unexpected species catalog';
  end if;
  execute replace(source,old_entry,new_entry);
end
$zharokryl$;
