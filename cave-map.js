// Keep the geometry and roll thresholds in sync with tinymist.cave_*.
const TinymistCaves = (() => {
  const stride = 3000000;
  const depth = y => y >= 2000000 && y <= 4000000 ? 1 : y >= 5000000 && y <= 7000000 ? 2 : 0;
  const localY = y => y - stride * depth(y);

  // The world hash, also used by tinymist.hash in Postgres.
  function hash(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // Each pair of adjacent chambers agrees on the gate, but each side
  // bends independently. Fill the steps between offsets for 4-way movement.
  function arm(cx, cy, along, across, axis, d) {
    const n = Math.abs(along);
    if (!n) return false;
    const ex = cx - (along < 0 && axis === 0 ? 1 : 0);
    const ey = cy - (along < 0 && axis === 1 ? 1 : 0);
    const roll = Math.floor(hash(ex, ey, 830 + 2 * d + axis) * 16777216);
    // Keep every other cross passage intact. Shorten some others into dead ends.
    const lane = axis ? cx : cy;
    if (axis === d % 2 && (lane & 1) === 0 && (roll & 1) === 0 && n > 4) return false;
    // The last chamber on either edge is clipped by the world bounds.
    // Keep these lanes straight so no turn disappears past the boundary.
    const edge = Math.abs(lane) === 76923;
    const gate = edge ? 0 : roll % 9 - 4;
    const bend = edge ? 0 : ((roll >> (along < 0 ? 4 : 7)) % 7) - 3;
    const start = n <= 3 ? 0 : bend;
    const slope = n <= 3 ? bend : gate - bend;
    const step = n <= 3 ? n : n - 3;
    const a = start + Math.trunc(slope * (step - 1) / 3);
    const b = start + Math.trunc(slope * step / 3);
    const width = roll >> (10 + n);
    return across >= Math.min(a, b) - (width & 1) && across <= Math.max(a, b) + ((width >> 1) & 1);
  }

  function open(x, y) {
    const d = depth(y);
    if (!d || Math.abs(x) > 1000000) return false;
    const sy = y - d * stride;
    const cx = Math.floor((x + 7) / 13);
    const cy = Math.floor((sy + 7) / 13);
    const dx = x - 13 * cx + 1;
    const dy = sy - 13 * cy + 1;
    const radius = cx === 0 && cy === 1 ? 3 : 1 + Math.floor(hash(cx, cy, 840 + d) * 3);
    return (Math.abs(dx) <= radius && Math.abs(dy) <= radius && Math.abs(dx) + Math.abs(dy) <= radius + 1)
      || arm(cx, cy, dx, dy, 0, d) || arm(cx, cy, dy, dx, 1, d);
  }

  function stairs(x, y) {
    if (!depth(y) || Math.abs(x) > 1000000) return false;
    const sy = localY(y);
    if (x === -1000000 || sy === -1000000) return false;
    if ((x + 1) % 13 || (sy + 1) % 13) return false;
    if (x === 12 && sy === 12) return true;
    return (Math.abs(x) > 24 || Math.abs(sy) > 24) && hash(x, sy, 850) < 0.2;
  }

  // Try one spot inside each 7 x 7 patch. A one-tile margin on each side
  // prevents clusters. The surface must also be dry and clear.
  function mouth(x, y) {
    if (Math.abs(x) > 1000000 || Math.abs(y) > 1000000) return false;
    if ((x === 11 && y === 0) || (x === 0 && y === 10)) return true;
    if (Math.abs(x) <= 14 && Math.abs(y) <= 14) return false;
    const gx = Math.floor((x + 3) / 7);
    const gy = Math.floor((y + 3) / 7);
    const spot = Math.floor(hash(gx, gy, 851) * 25);
    return x === gx * 7 + spot % 5 - 2 && y === gy * 7 + Math.floor(spot / 5) - 2
      && open(x, y + stride) && !stairs(x, y + stride);
  }

  function vein(x, y) {
    const d = depth(y);
    if (!d) return null;
    if (x === 13 && y === stride) return 'iron';
    const roll = hash(x, y, 852);
    if (roll >= (d === 1 ? 0.085 : 0.11) || !open(x, y) || stairs(x, y)) return null;
    if (d === 1) {
      if (mouth(x, y - stride)) return null;
      if (roll < 0.035) return 'iron';
      if (roll < 0.065) return 'coal';
      if (roll < 0.080) return 'crystal';
      return 'obsidian';
    }
    if (roll < 0.018) return 'iron';
    if (roll < 0.033) return 'coal';
    if (roll < 0.065) return 'crystal';
    if (roll < 0.095) return 'obsidian';
    return 'essence';
  }

  return { depth, localY, open, stairs, mouth, vein };
})();
