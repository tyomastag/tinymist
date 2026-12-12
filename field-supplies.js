// A kit unpacks into ordinary, tradeable supplies. Buried caches draw from the same four recipes.
const TinymistSupplies = (() => {
  function kit(id, name, rank, cost, contents) {
    return { id, name, icon: id, cat: 'alchemy', rank, cost, contents,
      stars: rank === 'A' ? 3 : 2, unlock: [Object.keys(cost)[0]] };
  }
  const kits = [
    kit('kit_dawn', 'Dawn Kit', 'B', { bloom: 1, herb: 2 }, { pot_small: 2, scr_sight: 1 }),
    kit('kit_ember', 'Ember Kit', 'B', { cinder: 1, wood: 2 }, { scr_ash: 2 }),
    kit('kit_bone', 'Bone Kit', 'A', { marrow: 1, herb: 2 }, { pot_large: 1, scr_shadow: 1 }),
    kit('kit_mist', 'Mist Kit', 'A', { wisp: 1, wood: 2 }, { scr_return: 1, scr_sight: 1 })
  ];
  function icon(id, size) {
    const kit = kits.find(k => k.id === id);
    if (!kit) return null;
    const mark = TinymistField.icon(kit.unlock[0], 16);
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" stroke="#090b0d" stroke-width="2" stroke-linejoin="round">
      <path d="M10 10V6Q10 3 16 3T22 6V10" fill="none" stroke="#dfae70" stroke-width="3"/>
      <path fill="#975936" d="M4 10Q4 7 9 7H24Q28 7 28 11L29 25L24 28H7L3 25Z"/>
      <path fill="#ce9151" d="M4 9Q14 5 28 9L29 16L16 21L3 16Z"/>
      <path fill="#543933" d="M10 8L9 28M23 8L24 28" stroke-width="3"/>
      <g transform="translate(8 10)">${mark}</g>
    </svg>`;
  }
  function buried(tile, hash) {
    return !tile.caveDepth && tile.elev > 0 && !tile.prop && !tile.terrain?.dug && !tile.terrain?.placed?.length &&
      hash(tile.x, tile.y, 883) < .035 && !TinymistVillage.terrainProtected(tile.x, tile.y);
  }
  // The cache marker doubles as the small treasure icon in the atlas.
  let chest;
  function drawCache(c, x, y, time) {
    chest ||= [
      ['M-16 7L-10 3L6 2L16 6L5 10L-12 9Z', '#17151970'],
      ['M-12 -2L-10 -9L-6 -11L8 -10L13 -5L12 6L5 9L-12 6Z', '#4b2b2b', '#15131b'],
      ['M-12 -2L-11 -7L-7 -11L9 -10L6 -6L5 0Z', '#995039', '#15131b'],
      ['M-10 -7L-7 -10L6 -9L4 -7Z', '#c57a46'],
      ['M5 8V-1Q6 -12 10 -9L13 -5L12 6Z', '#543137', '#15131b'],
      ['M-11 -1L4 1V6L-11 4Z', '#793d34'],
      ['M-10 5V-5L-7 -10H-4L-7 -5V5ZM0 6V-5L3 -10H6L3 -5V7Z', '#c78d47'],
      ['M-11 4L5 6L12 4L12 6L5 8L-11 6ZM-12 -3L5 -1L13 -4V-2L5 1L-12 -1Z', '#dda34c'],
      ['M-11 -3L-2 -2L-9 -1ZM-9 -6L-7 -10H-5L-7 -6ZM1 -5L4 -10L5 -9L3 -5Z', '#ffe29b'],
      ['M-7 -2L-4 -5L0 -2L-1 2L-4 4L-7 1Z', '#f4c368', '#291e20'],
      ['M-4 -3L-2 -1L-4 2L-5 -1Z', '#63342c'],
      ['M-15 7L-13 4L-10 4L-8 8ZM9 8L11 5L15 6L16 8Z', '#77635a', '#241e23']
    ].map(([d,fill,outline]) => [new Path2D(d), fill, outline]);
    c.save();
    c.translate(x, y);
    const pulse = .5 + .5 * Math.sin(time * 3);
    const glow = c.createRadialGradient(0,-2,2,0,-2,21);
    glow.addColorStop(0,'#ffb441a8');
    glow.addColorStop(1,'#fb842500');
    c.fillStyle = glow;
    c.fillRect(-21,-23,42,42);
    c.lineJoin = 'round';
    c.lineWidth = 1.4;
    for (const [path,fill,outline] of chest) {
      c.fillStyle = fill;
      c.fill(path);
      if (outline) { c.strokeStyle = outline; c.stroke(path); }
    }
    c.translate(9,-13);
    const size = .75 + .25 * pulse;
    c.scale(size, size);
    c.beginPath();
    c.moveTo(-5,0); c.lineTo(-1,-1); c.lineTo(0,-6); c.lineTo(1,-1);
    c.lineTo(5,0); c.lineTo(1,1); c.lineTo(0,6); c.lineTo(-1,1); c.closePath();
    c.strokeStyle = '#572f1d'; c.stroke();
    c.fillStyle = '#fff2b3'; c.fill();
    c.restore();
  }
  return { kits, icon, buried, drawCache };
})();
