/* Offline counterpart to tinymist.hunt_aggro settings. The live server owns online encounters. */
const TinymistMob = (() => {
  const ignore = Object.freeze({radius:0,seconds:0});
  const tiers = [
    Object.freeze({radius:2,seconds:2.4}),
    Object.freeze({radius:4,seconds:1.65}),
    Object.freeze({radius:6,seconds:.9}),
  ];
  function pursuit(mob, playerLevel) {
    if (mob.aggro && mob.caveDepth) return mob.caveDepth === 1 ? tiers[2] : { radius: 7, seconds: .7 };
    const gap = mob.level - playerLevel;
    if (!mob.aggro || !Number.isFinite(gap) || gap <= -4) return ignore;
    return tiers[gap < 0 ? 0 : gap < 3 ? 1 : 2];
  }
  // Common species share the specialist habitats. A single regional roll
  // makes the mix reproducible when a distant region is revisited.
  function resident(biome, roll) {
    if ([6,7,8,9,31].includes(biome)) return roll < .65 ? 3 : 2;  // Golems and Briarbones
    if ([4,5,10,11,13].includes(biome)) return roll < .70 ? 1 : 2;
    if ([14,19,24].includes(biome)) return roll < .60 ? 0 : 4;
    if ([15,16,25,26,27,28,30].includes(biome)) return roll < .45 ? 3 : roll < .75 ? 0 : 4;
    return roll < .45 ? 2 : roll < .75 ? 1 : 4;
  }
  function followsHerbs(mob, player) {
    return [5,6,9].includes(mob.species) && !mob.aggro && player.resources?.herb >= 3 &&
      Math.abs(mob.x - player.x) + Math.abs(mob.y - player.y) <= 4;
  }
  return { pursuit, resident, followsHerbs };
})();
