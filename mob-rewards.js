/* Offline counterpart to tinymist.hunt_rare_profile. Live loot is rolled by the server. */
const TinymistRewards = (() => {
  const finds = [
    ['obsidian',6,false], ['crystal',4,false], ['iron',5,false],
    ['essence',5,false], ['crystal',6,false], ['pot_small',3,true],
    ['pot_small',4,true], ['scr_sight',5,true], ['iron',5,false],
    ['pot_large',5,true], ['scr_shadow',5,true], ['obsidian',6,false], ['essence',5,false],
  ];
  function rare(enemy, heroLevel, roll) {
    if (enemy.kind!=='mob' || enemy.archAmbush || !Number.isInteger(enemy.species)) return null;
    const find=finds[enemy.species];
    if (!find) return null;
    const [id,percent,item]=find;
    const chance = heroLevel - enemy.level >= 4 ? .01 : percent / 100;
    return roll < chance ? {id,item} : null;
  }
  return {rare};
})();
