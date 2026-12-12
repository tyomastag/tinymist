// Pick a single map action. Ambushes, fights, liquid interactions and
// dismantling a placed structure always go through the inspection sheet.
const TinymistActions = (() => {
  function choose(mode,t,{occupied,here,protectedLand,pitWall,cache,now}) {
    if (occupied || (cache && mode!=='mine') || t.rock || TinymistVillage.blocks(t.settlement)) return 'inspect';
    if (t.vein) return mode!=='build' && !(t.prop?.depletedUntil>now) ? 'vein' : 'inspect';
    if (t.prop) {
      if (mode==='build' || t.prop.playerBuilt || t.prop.type==='arch' || t.liquid) return 'inspect';
      if (t.prop.depletedUntil>now) return mode==='mine' && !protectedLand ? 'clear' : 'inspect';
      return 'harvest';
    }
    if (t.liquid && (mode!=='build' || t.caveDepth)) return 'inspect';
    if (t.slope || t.caveDepth) return mode==='walk' && !here ? 'walk' : 'inspect';
    if (mode==='build') return protectedLand || here ? 'inspect' : 'build';
    if (t.flooded || (t.biome.water && t.elev<=0)) return 'inspect';
    if (mode==='mine') return protectedLand ? 'inspect' : 'dig';
    return here || pitWall ? 'inspect' : 'walk';
  }

  function buildList(player,blocks) {
    return [...blocks,'bld_lantern','bld_barrier']
      .filter(id=>(player.resources[id] || player.items[id])>0);
  }
  return { choose, buildList };
})();
