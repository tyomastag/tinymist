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
  function drawCache(c, x, y, time) {
    c.save();
    c.translate(x, y);
    c.lineJoin = 'round';
    c.lineWidth = 2;
    c.strokeStyle = '#100f12';
    c.fillStyle = '#201c1c80';
    c.beginPath(); c.ellipse(0, 5, 14, 4, -.1, 0, Math.PI * 2); c.fill();
    c.rotate(-.13);
    c.fillStyle = '#ab6236';
    c.beginPath(); c.roundRect(-10, -5, 20, 11, 2); c.fill(); c.stroke();
    c.fillStyle = '#e3a051';
    c.beginPath(); c.roundRect(-10, -7, 20, 7, [4,4,0,0]); c.fill(); c.stroke();
    c.fillStyle = '#f6d472';
    c.fillRect(-8, -5, 2, 9); c.fillRect(6, -5, 2, 9);
    c.beginPath(); c.roundRect(-2.5, -2.5, 5, 6, 1); c.fill(); c.stroke();
    c.fillStyle = '#7b5c45';
    c.beginPath(); c.moveTo(-14, 7); c.lineTo(-8, 3); c.lineTo(-1, 6); c.lineTo(9, 4); c.lineTo(13, 7); c.fill(); c.stroke();
    c.translate(8, -10);
    const scale = 1 + .26 * Math.sin(time * 4);
    c.scale(scale, scale);
    c.fillStyle = '#ffeda9';
    c.beginPath(); c.moveTo(-5, 0); c.lineTo(-1, -1); c.lineTo(0, -6); c.lineTo(1, -1);
    c.lineTo(5, 0); c.lineTo(1, 1); c.lineTo(0, 6); c.lineTo(-1, 1); c.closePath();
    c.stroke(); c.fill(); c.restore();
  }
  return { kits, icon, buried, drawCache };
})();
