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
  return { pursuit };
})();
