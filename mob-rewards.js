/* Hunt rules for solo play and previews. The shared world resolves actions in SQL. */
const TinymistRewards = (() => {
  const trophies = [
    'cinder', 'wisp', 'marrow', 'bloom', 'cinder', 'bloom', 'bloom',
    'wisp', 'marrow', 'bloom', 'wisp', 'cinder', 'cinder'
  ];
  const spoils = [
    null, { iron: 1 }, { iron: 2, coal: 1 },
    { crystal: 2, essence: 1 }, { heart: 1, crystal: 2, essence: 2 }
  ];
  const maxStreak = spoils.length - 1;
  function trophy(enemy) {
    if (enemy.kind !== 'mob' || enemy.archAmbush || !Number.isInteger(enemy.species)) return null;
    // Shared arch encounters reserve a separate range of region IDs.
    if (typeof enemy.id === 'string' && enemy.id.startsWith('mob:') && Number(enemy.id.split(':')[1]) >= 1000001) return null;
    return trophies[enemy.species] || null;
  }
  const finds = [
    ['obsidian',6,false], ['crystal',4,false], ['iron',5,false],
    ['essence',5,false], ['crystal',6,false], ['pot_small',3,true],
    ['pot_small',4,true], ['scr_sight',5,true], ['iron',5,false],
    ['pot_large',5,true], ['scr_shadow',5,true], ['obsidian',6,false], ['essence',5,false],
  ];
  function preview(enemy, heroLevel) {
    if (!trophy(enemy)) return null;
    const [id, percent, item] = finds[enemy.species];
    return { id, item, chance: heroLevel - enemy.level >= 4 ? 1 : percent };
  }
  function rare(enemy, heroLevel, roll) {
    const find = preview(enemy, heroLevel);
    return find && roll < find.chance / 100 ? { id: find.id, item: find.item } : null;
  }
  function flawlessEligible(enemy, heroLevel) {
    return !!trophy(enemy) && enemy.level >= 2 && heroLevel - enemy.level < 4 && enemy.hp === enemy.maxHp;
  }

  function powers({ artifact, weapon, armor }, strength) {
    const echo = artifact === 'art_echo';
    return {
      start: echo || artifact === 'art_spark' ? 1 : 0,
      burst: Math.max(4, Math.round(strength * .75) + 2) + (echo ? 3 : 0) + (weapon === 'wep_ember' ? 3 : 0),
      mend: 6 + (echo ? 3 : 0) + (armor === 'arm_briar' ? 3 : 0)
    };
  }
  return { rare, preview, flawlessEligible, trophy, spoils, maxStreak, powers };
})();
