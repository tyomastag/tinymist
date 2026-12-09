// The terrain is a column of natural strata with a stack of player-placed blocks on top.
const TinymistTerrain = (() => {
  const materials = {
    earth:     { name: 'Земля',           top: '#816348', side: '#58452f' },
    clay:      { name: 'Глина',           top: '#a76e54', side: '#754a36' },
    stone:     { name: 'Камень',          top: '#859193', side: '#536063' },
    coal:      { name: 'Уголь',           top: '#474753', side: '#30313a' },
    iron:      { name: 'Железо',          top: '#946a53', side: '#68493c' },
    crystal:   { name: 'Кристалл',        top: '#578799', side: '#375766' },
    obsidian:  { name: 'Обсидиан',        top: '#514866', side: '#322e40' },
    bld_block: { name: 'Каменная кладка', top: '#91968e', side: '#62675e' },
    bld_board: { name: 'Дощатый настил',  top: '#ad8560', side: '#785334' },
    bld_brick: { name: 'Кирпич',          top: '#bd7964', side: '#8b5143' },
    bld_glass: { name: 'Рунное стекло',   top: '#78a99f', side: '#476f72' }
  };
  const minElevation = -48;
  const maxElevation = 48;
  const tools = ['Руками', 'Каменная кирка', 'Железная кирка', 'Молот разрушения'];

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

  function layerAt(tile, offset, noise) {
    const stack = tile.terrain?.placed || [];
    if (offset < stack.length) return { id: stack[stack.length - 1 - offset], tier: 0 };
    const depth = (tile.terrain?.dug || 0) + offset - stack.length;
    const seam = noise(tile.x, tile.y, 911 + Math.floor(depth / 3)) * 0.9 + (depth % 3) * 0.07;
    if (depth === 0) return { id: tile.biome.water ? 'clay' : 'earth', tier: 0 };
    if (depth === 1) return { id: seam < 0.47 ? 'clay' : 'stone', tier: 0 };
    if (depth < 8) {
      const id = depth % 4 === 3 ? 'coal' : depth % 4 === 1 ? 'iron' : 'stone';
      return { id, tier: 1 };
    }
    if (depth < 18) return { id: depth % 4 === 0 ? 'crystal' : seam < 0.5 ? 'iron' : 'stone', tier: 2 };
    return { id: seam < 0.52 ? 'obsidian' : seam < 0.77 ? 'crystal' : 'iron', tier: 3 };
  }

  // Sea level is shared by all natural water sources. Only excavated dry-land
  // columns can turn into new channels, so the search never expands the world.
  function flood(changedTiles, neighbor, isProtected) {
    const queue = [];
    const channels = [];
    for (const tile of changedTiles) {
      tile.flooded = false;
      if (tile.elev <= 0 && !tile.biome.water && !isProtected(tile.x, tile.y)) channels.push(tile);
    }
    const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const channelSet = new Set(channels);
    for (const tile of channels) {
      if (offsets.some(([dx, dy]) => {
        const n = neighbor(tile.x + dx, tile.y + dy);
        return n.biome.water && n.elev <= 0 && !isProtected(n.x, n.y);
      })) {
        tile.flooded = true;
        queue.push(tile);
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const source = queue[i];
      for (const [dx, dy] of offsets) {
        const n = neighbor(source.x + dx, source.y + dy);
        if (channelSet.has(n) && !n.flooded) {
          n.flooded = true;
          queue.push(n);
        }
      }
    }
  }

  return { materials, minElevation, maxElevation, tools, canGrowGrass, grassGrowth, restartGrass, layerAt, flood };
})();
