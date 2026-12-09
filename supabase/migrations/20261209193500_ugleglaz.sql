-- Rename the existing species. Keep its ID, encounters, spawn rules and loot.
do $ugleglaz$
declare
  source text := pg_get_functiondef('tinymist.hunt_species(integer)'::regprocedure);
  old_entry constant text := $s$(4,'Теневой жнец','#c084fc','essence')$s$;
  new_entry constant text := $s$(4,'Углеглаз','#d44a46','essence')$s$;
begin
  if length(source)-length(replace(source,old_entry,'')) <> length(old_entry) then
    raise exception 'Unexpected species catalog';
  end if;
  execute replace(source,old_entry,new_entry);
end
$ugleglaz$;
