-- Natural groves favor wood and exposed seams favor their local mineral.
-- Existing harvested nodes and player constructions keep their stored props.
update tinymist.biomes set props=array['pine', 'pine', 'spire', 'pine', 'lanternpost'] where id=6;
update tinymist.biomes set props=array['pine', 'runestone', 'pine', 'mushrooms_cyan', 'pine'] where id=7;
update tinymist.biomes set props=array['deadtree', 'pine', 'pine', 'arch', 'pine'] where id=8;
update tinymist.biomes set props=array['deadtree', 'deadtree', 'cross', 'altar', 'deadtree'] where id=9;
update tinymist.biomes set props=array['crystals', 'obelisk', 'crystals', 'arch'] where id=16;
update tinymist.biomes set props=array['cavemouth', 'mushrooms_cyan', 'cavemouth', 'obelisk'] where id=27;
update tinymist.biomes set props=array['snowpine', 'arch', 'snowpine', 'lanternpost', 'snowpine'] where id=31;

-- A harvested tree has a cooldown row, even on untouched ground. Lift it
-- with its neighbors. Never shift a structure, a dug column or a placed block.
update tinymist.tiles t set base=tinymist.elevation(x,y)
where tinymist.cave_depth(y)=0 and not built and dug=0 and cardinality(placed)=0
  and base<>tinymist.elevation(x,y);

-- Resolve existing patrols after the final surface and slope geometry is installed.
do $openings$
begin
 perform tinymist.clear_hunt_landing(h.x,h.y)
 from tinymist.hunts h where h.x is not null and h.region_x<1000001
   and not h.respawn_pending and tinymist.hunt_landing(h.x,h.y);
end
$openings$;
