// The terrain is a column of natural strata with a stack of player-placed blocks on top.
const TinymistTerrain = (() => {
  const materials = {
    earth:     { name: 'Earth',           top: '#816348', side: '#58452f' },
    clay:      { name: 'Clay',           top: '#a76e54', side: '#754a36' },
    stone:     { name: 'Stone',          top: '#859193', side: '#536063' },
    coal:      { name: 'Coal',           top: '#474753', side: '#30313a' },
    raw_iron:  { name: 'Iron Ore',       top: '#ac8063', side: '#765041' },
    iron:      { name: 'Iron',          top: '#946a53', side: '#68493c' },
    crystal:   { name: 'Crystal',        top: '#578799', side: '#375766' },
    obsidian:  { name: 'Obsidian',        top: '#514866', side: '#322e40' },
    bld_block: { name: 'Dressed Stone', top: '#91968e', side: '#62675e' },
    bld_board: { name: 'Wooden Decking',  top: '#ad8560', side: '#785334' },
    bld_brick: { name: 'Brick',          top: '#bd7964', side: '#8b5143' },
    bld_glass: { name: 'Runeglass',   top: '#78a99f', side: '#476f72' }
  };
  // Unsmelted ore is an ingredient. Only finished iron can be built with.
  const blocks = Object.keys(materials).filter(id=>id!=='raw_iron');
  const minElevation = -48;
  const maxElevation = 48;
  const tools = ['Bare hands', 'Stone Pickaxe', 'Iron Pickaxe', 'Ruinhammer'];

  const grassGrowthMs = 180000;
  function canGrowGrass(tile) {
    return tile.elev > 0 && !tile.flooded && !tile.prop?.playerBuilt &&
      tile.terrain?.placed?.at(-1) === 'earth';
  }
  function grassGrowth(tile, now = Date.now()) {
    const since = tile.terrain?.earthSince;
    if (!canGrowGrass(tile) || !Number.isFinite(since)) return 0;
    return Math.max(0, Math.min(1, (now - since) / grassGrowthMs));
  }
  function restartGrass(tile, now = Date.now()) {
    if (tile.terrain) tile.terrain.earthSince = canGrowGrass(tile) ? now : null;
  }

  // Two layers per seam. Stagger the cells at each depth and move the center
  // within the cell so adjacent pockets can join across the boundary.
  // Keep the integer geometry in sync with tinymist.deposit.
  function deposit(x, y, depth, hash) {
    const band = Math.floor((depth - 2) / 2);
    const u = x + 3 * band, v = y + band;
    const cx = Math.floor(u / 4), cy = Math.floor(v / 4);
    const seed = 1408 + 4 * band;
    const kind = hash(cx, cy, seed);
    if (depth < 4 && kind >= .58) return 'stone';
    const dx = u - 4 * cx - 1 - Math.floor(2 * hash(cx, cy, seed + 1));
    const dy = v - 4 * cy - 1 - Math.floor(2 * hash(cx, cy, seed + 2));
    const radiusSq = hash(cx, cy, seed + 3) < .5 ? 1 : 2;
    if (dx * dx + dy * dy > radiusSq) return depth < 18 ? 'stone' : 'obsidian';
    if (depth < 8) return kind < (depth < 4 ? .33 : .47) ? 'coal' : 'raw_iron';
    return kind < .55 ? 'crystal' : 'raw_iron';
  }

  function layerAt(tile, offset, hash) {
    const stack = tile.terrain?.placed || [];
    if (offset < stack.length) return { id: stack[stack.length - 1 - offset], tier: 0 };
    const depth = (tile.terrain?.dug || 0) + offset - stack.length;
    if (depth === 0) return { id: tile.biome.water ? 'clay' : 'earth', tier: 0 };
    if (depth === 1) {
      const seam = hash(tile.x, tile.y, 911) * 0.9 + 0.07;
      return { id: seam < 0.47 ? 'clay' : 'stone', tier: 0 };
    }
    return { id: deposit(tile.x, tile.y, depth, hash), tier: depth < 8 ? 1 : depth < 18 ? 2 : 3 };
  }

  // A trace on natural ground is a promise, including after excavating.
  // Never hint through construction, standing water or the unbreakable floor.
  function trace(tile, hash) {
    if (tile.prop || tile.slope || tile.caveDepth || tile.biome.water ||
        tile.flooded || tile.liquid || tile.terrain?.placed?.length) return null;
    const depth = tile.terrain?.dug || 0;
    const end = depth + Math.min(3, tile.elev - minElevation);
    for (let d = Math.max(2, depth); d < end; d += 2 - d % 2) {
      const id = deposit(tile.x, tile.y, d, hash);
      if (id !== 'stone') return id;
    }
    return null;
  }

  return { materials, blocks, minElevation, maxElevation, tools, canGrowGrass, grassGrowth, restartGrass, layerAt, trace };
})();
