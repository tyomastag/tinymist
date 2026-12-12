// Keep in sync with tinymist.elevation and tinymist.biome. Callers apply
// the village floor and its fixed approaches before sampling landmarks.
const TinymistHighlands = (() => {
  function elevation(x, y, fbm) {
    // Keep the existing waterline so old channels still reach their source.
    // Broad banks leave room for cave mouths below the terraced ridges.
    const n = fbm(x * .075, y * .075, 101);
    if (n < .31) return 0;
    if (n < .51) return 1;
    const h = Math.min(9, 2 + Math.floor((n - .51) * 20));
    const ax = Math.abs(x), ay = Math.abs(y);
    if (ax >= 18 || ay >= 17) return h;
    // Rise one block per step away from the roads and the village apron.
    const foothills = Math.max(2, ax - 7, ay - 6);
    const road = Math.min(ay + Math.max(0, ax - 10), ax + Math.max(0, ay - 9));
    return Math.min(h, foothills, 1 + road);
  }

  // Climate regions follow moisture and temperature contours across several
  // height bands. Corruption changes the flora within each climate.
  function biome(e, t, m, c) {
    if (!e) return c > .56 ? 2 : m > .54 ? 1 : 0;
    if (e >= 7 || (e >= 4 && t < .40)) return 30;
    if (t < .30) return m > .54 ? 31 : 29;
    if (e >= 4) {
      if (c > .64) return 19;
      if (m > .58) return 16;
      if (t > .61) return 26;
      return c > .54 ? 28 : 15;
    }
    if (m < .34) {
      if (c > .65) return 14;
      if (t > .56) return 21;
      return c > .50 ? 17 : 18;
    }
    if (m > .60) {
      if (t < .42) return 7;
      if (c > .60) return 11;
      if (c > .48) return 5;
      return e === 1 ? 4 : 13;
    }
    if (c > .59) return t > .60 ? 24 : 12;
    if (t < .39) return e === 1 ? 10 : 7;
    if (c < .34) return e === 1 || m > .50 ? 4 : 8;
    if (t > .56) {
      if (m > .54) return 8;
      if (m < .42) return e === 1 ? 23 : 6;
      return 3;
    }
    if (m < .41) return c > .49 ? 25 : 27;
    if (c > .51) return 9;
    if (m > .52) return 8;
    return e === 1 ? 22 : 20;
  }
  // One smooth, six-block field sets the edge of a stand, reed bed or
  // outcrop. The individual tile roll leaves gaps inside the dense patches.
  // Keep the volcanic rim intact so existing lava springs never move.
  function resource(x, y, biome, roll, noise, hash) {
    if (roll >= .47 || !biome.props.length) return null;
    const b = biome.id;
    const usual = () => biome.props[Math.floor(hash(x, y, 919) * biome.props.length)];
    if (biome.water) return roll < .07 ? usual() : null;
    if ([14,19,24].includes(b)) return roll < .20 ? usual() : null;

    const cover = Math.max(0, Math.min(1, (noise(x*.17, y*.17, 943) - .30) * 2.5));
    if ([6,7,8,9,31].includes(b)) {
      if (roll >= .08 + .39*cover) return null;
      if (cover < .15) return 'mushrooms_cyan';
      if (cover > .55) return b === 31 ? 'snowpine' : b === 9 ? 'deadtree' : 'pine';
    } else if ([4,5,10,11,13].includes(b)) {
      if (roll >= .07 + .24*cover) return null;
      if (cover > .65) return b === 5 || b === 13 ? 'mushrooms_cyan' : 'reeds';
    } else if ([15,16,25,26,27,28,30].includes(b)) {
      if (roll >= .025 + .29*cover) return null;
      if (cover > .65) {
        if (b === 27 || b === 15) return 'cavemouth';
        return b === 25 || b === 28 ? 'obelisk' : 'crystals';
      }
    } else if ([17,18,21].includes(b)) {
      if (roll >= .02 + .11*cover) return null;
    } else {
      if (roll >= .04 + .15*cover) return null;
      if (cover < .32) return b === 29 ? 'snowpine' : 'pine';
      if (cover < .54) return 'runestone';
    }
    return usual();
  }
  return { elevation, biome, resource };
})();
