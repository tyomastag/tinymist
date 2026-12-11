// Locations use the same tile keys as the shared world. Project to local Y only for display.
const TinymistDelve = (() => {
  const { depth, localY, open, stairs, vein, mouth } = TinymistCaves;
  const stride = 3000000;
  const floors = [
    { name: 'Surface' },
    { name: 'Glowstone Hollows', top: '#5d9896' },
    { name: 'The Cinderdeep', top: '#da845b' }
  ];
  const directions = [[0,-1],[1,0],[0,1],[-1,0]];
  const inPit = t => (t.terrain?.dug || 0) > (t.terrain?.placed?.length || 0);
  function entrance(t) {
    if (t.caveDepth || t.flooded || t.biome.water || t.terrain?.placed?.length ||
        TinymistVillage.terrainProtected(t.x, t.y)) return false;
    if (!t.prop && !t.terrain?.dug) return t.elev > 0 && (t.mouth ?? mouth(t.x,t.y));
    const clear = t.prop ? t.prop.type === 'cavemouth' : t.terrain.dug >= 5;
    return clear && open(t.x, t.y + stride);
  }
  function tile(x, y, seed) {
    const caveDepth = depth(y);
    return { x, y, elev: 1, caveDepth, biome: floors[caveDepth], detailSeed: seed,
      discovered: false, rock: !open(x, y), stairs: stairs(x, y), vein: vein(x, y), prop: null };
  }
  function landing(t, get) {
    return t.stairs || (t.caveDepth === 1 && !t.rock && entrance(get(t.x, localY(t.y))));
  }

  // Lantern light travels through tunnels. The first solid edge is visible, the room behind it isn't.
  function reveal(x, y, get) {
    const queue = [get(x, y)];
    const seen = new Set(queue);
    queue[0].discovered = true;
    for (let i = 0, end = 1, radius = 10; radius; radius--, end = queue.length) {
      for (; i < end; i++) {
        const t = queue[i];
        for (const [dx, dy] of directions) {
          const n = get(t.x + dx, t.y + dy);
          if (!n.caveDepth || seen.has(n)) continue;
          seen.add(n);
          n.discovered = true;
          if (!n.rock) queue.push(n);
        }
      }
    }
  }

  function hunterGround(t, get) {
    if (t.rock || t.vein || landing(t, get)) return false;
    const y = localY(t.y);
    return !(Math.abs(t.x-12) <= 1 && Math.abs(y-12) <= 1) &&
      !(t.caveDepth === 1 && ((Math.abs(t.x-11) <= 1 && Math.abs(y) <= 1) ||
        (Math.abs(t.x) <= 1 && Math.abs(y-10) <= 1)));
  }

  // Reverse distances let several creatures follow the same bends without walking through rock.
  function scent(start, get) {
    const distance = new Map([[start, 0]]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const t = queue[i], n = distance.get(t) + 1;
      if (n > (start.caveDepth === 1 ? 6 : 7)) break;
      for (const [dx, dy] of directions) {
        const next = get(t.x + dx, t.y + dy);
        if (!next.caveDepth || distance.has(next) || !hunterGround(next, get)) continue;
        distance.set(next, n);
        queue.push(next);
      }
    }
    return distance;
  }
  function bonus(d) {
    return d === 1 ? { id: 'crystal', count: 1 } : { id: 'obsidian', count: 2 };
  }
  return { stride, depth, localY, floors, entrance, landing, inPit, tile, reveal, hunterGround, scent, bonus };
})();
