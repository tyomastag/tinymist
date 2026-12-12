// The same silhouettes appear in the bag, on blueprints and in loot.
const TinymistItemArt = (() => {
  const brass = '#dda858', silver = '#96a7ab', light = '#f9e6ae', iron = '#515969';
  const edge = (color, d) => `<path fill="${color}" d="${d}"/>`;
  const facet = (color, d) => `<path fill="${color}" stroke="none" d="${d}"/>`;
  const line = (color, d, width = 1.5) => `<path fill="none" stroke="${color}" stroke-width="${width}" d="${d}"/>`;
  const slot = d => line('#80847f', d, 1.8);
  const gem = (color, tip) =>
    edge(color, 'M16 3L22 9L16 15L10 9Z') + facet(tip, 'M12 9L16 5V11Z');
  function block(top, left, right) {
    return edge(left, 'M3 11L16 4L29 10V22L15 29L3 22Z') +
      facet(right, 'M15 17L28 11V21L15 28Z') +
      edge(top, 'M3 11L16 4L29 10L15 17Z') + line('#24202b', 'M15 17V28');
  }
  function cloak(dark, cloth, trim) {
    return edge(dark, 'M10 10Q11 4 16 3Q22 5 23 11L26 14Q26 21 30 25L21 24L19 28L13 26L4 29L7 15Z') +
      facet(cloth, 'M14 11Q12 21 7 27L13 23L14 17L17 23L18 17L24 23L21 11Z') +
      edge(cloth, 'M6 13L11 5L16 3L22 6L26 14L18 17L14 14L6 16Z') +
      facet('#25242a', 'M11 10L16 6L21 11L16 14Z') +
      facet(trim, 'M7 13L12 6L17 4L11 10ZM16 13L19 16L16 20L13 16Z');
  }
  function boot(base, leather, cuff) {
    return edge(base, 'M7 7L20 6L19 16Q20 19 25 20Q29 21 28 26L23 28H14L12 26V28H6L7 20L9 16Z') +
      facet(leather, 'M11 10H19L17 16L23 21L18 22L16 20L9 22L13 18Z') +
      edge(cuff, 'M5 6L22 4L21 10L10 12L6 10Z') +
      line(light, 'M8 7L15 6M16 14L12 15M24 22L26 23') +
      line('#2c2025', 'M7 24L14 23L18 25L27 24');
  }
  function scroll(mark) {
    return edge('#dfc798', 'M5 4H24Q29 4 28 10H24L25 25Q25 29 21 29H8Q3 29 3 23L7 22L8 10Q1 11 3 6Z') +
      facet('#ae8057', 'M9 10L21 9L10 12L9 21L8 22ZM23 10L24 26L20 24Z') +
      line('#503435','M7 10Q6 6 4 8M9 9L28 10M3 23H18Q17 28 22 28M23 9Q22 6 25 6') + mark;
  }
  const grip = edge('#975038', 'M3 26L11 18L15 21L7 29L3 29Z') + facet(brass, 'M3 26H7V29H4Z');
  const hilt = edge(brass, 'M4 13L12 16L18 22L19 28L14 24L8 18Z') + facet(light, 'M7 15L11 16L16 22Z');
  const shaft = edge('#925538', 'M3 26L21 6L25 10L6 29L3 29Z') + line(brass, 'M6 24L9 26M10 20L12 22');
  const cork = edge('#b28150', 'M12 3H20L19 10H13Z') + edge(brass, 'M11 7H21V11H11Z') +
    line(light, 'M13 8H16');
  const art = {
    wood: edge('#844736', 'M5 15L18 6Q24 3 28 11L29 16L15 26Z') +
      facet('#b47341', 'M8 14L19 7Q22 6 25 9L13 18Z') +
      edge('#a46943', 'M14 12L12 7L16 5L20 9') +
      line('#482b2c', 'M15 21L25 15M13 18L20 14') +
      edge('#d59f65', 'M3 17Q4 12 9 14Q16 16 16 23Q15 28 10 27Q2 25 3 17Z') +
      facet(light, 'M4 19Q5 11 13 18L8 17Z') + line('#804630', 'M10 20Q6 17 8 21Q10 25 12 22'),
    stone: edge('#77818a', 'M3 17L9 8L19 5L28 12L29 22L21 27L7 26Z') +
      facet('#474953','M15 25L19 17L27 13L28 21L21 26Z') +
      facet('#bdc6bf','M4 17L10 9L19 6L26 12L19 16L12 14Z') +
      line('#46424b','M4 17L12 14L19 17L27 12M18 7L15 11L17 12M20 17L18 19L19 21L16 25') +
      facet('#f5f0d9','M6 15L10 9L17 7L12 10Z'),
    herb: edge('#527c5c','M15 24Q4 25 3 13Q13 13 15 21Q10 9 17 3Q22 10 17 20Q19 11 29 10Q29 20 17 23L16 29L13 29Z') +
      facet('#9ebf63','M4 14Q12 14 14 22L9 18L10 21ZM16 18Q12 10 17 5ZM18 21Q20 14 27 12L23 16L25 16Z') +
      facet('#cfe98e','M19 19Q21 14 26 13ZM14 12L17 5L16 10Z'),
    bone: edge('#b9a681', 'M10 22C13 30 2 32 4 24C0 21 4 16 8 18L19 8C16 1 25 1 26 6C33 7 29 16 24 12Z') +
      facet('#f6e8c4', 'M5 22Q2 19 8 20L21 8Q19 3 24 4L23 10L9 21L7 26L6 22Z'),
    raw_iron: edge('#91604c','M3 19L7 9 20 5 28 11 29 22 17 28 6 25Z') +
      facet('#d28c58','M4 18L8 10 20 6 25 10 15 16Z') + line('#f5c990','M6 22L12 17 16 19 23 12M19 23L24 19',2.4),
    charcoal: edge('#46484d','M3 17L10 9 25 8 29 16 21 24 6 25Z') +
      line('#8b918e','M5 17L20 16 25 10M13 21L19 20M8 14L18 13') + facet('#deb078','M7 25L10 22 17 24Z'),
    smelt_iron: edge('#c07d45','M7 19Q3 14 12 6L13 12Q18 9 17 3Q28 11 24 19Z') +
      edge(silver,'M3 22L7 17 22 14 29 19 26 25 10 29Z') + facet('#e5e3d2','M4 22L8 18 22 15 27 19 11 23Z') + line(iron,'M10 28L12 23 27 19'),
    iron: edge(iron, 'M3 17L8 8L19 5L27 11L29 21L16 27L5 24Z') +
      edge('#ae6344', 'M4 16L8 8L18 5L26 10L17 17L10 14Z') +
      facet('#efb070', 'M6 14L9 9L17 7L14 11L17 14L11 12ZM23 14L26 13L27 18L18 24Z') +
      facet('#d6864f', 'M7 18L12 17L16 20L10 23Z') + line(light,'M9 10L13 9M24 15L21 19'),
    coal: edge('#353342', 'M3 17L7 8L19 4L26 10L29 20L24 26L11 27Z') +
      facet('#161621', 'M11 26L13 17L21 12L27 20L24 25Z') +
      facet('#768393','M4 16L8 9L18 6L22 9L14 13L10 11ZM17 14L24 11L27 18L23 14Z') +
      facet('#fb8958', 'M6 18L12 21L18 16L17 21L22 23L15 22L11 24Z'),
    crystal: edge('#2c7ca0','M4 14L10 15L17 2L22 11L21 17L28 13L26 23L14 30L6 24Z') +
      facet('#72d8ed', 'M10 17L17 4L16 13L14 28ZM20 21L27 15L22 23L17 26ZM6 16L11 19L11 25Z') +
      facet('#e0fff8','M17 5L21 11L16 14ZM6 16L10 17L11 20ZM22 21L27 15L25 21Z') +
      line('#174963','M10 15L14 28L21 17M10 15L16 13L21 11'),
    essence: edge('#664586','M15 2Q25 6 22 16L26 11Q32 24 18 29Q3 30 5 13L10 17Q9 11 14 9L13 13Q18 9 15 2Z') +
      facet('#a183dd','M8 18L13 21Q10 15 19 10Q22 15 20 20L25 17Q23 27 16 27Q9 26 8 18Z') +
      facet('#fff1ff','M12 22L15 21L17 15L18 20L21 21L17 23L16 27L15 23Z'),

    earth: block('#bb9265','#906545','#5b3e31') +
      facet('#7e9c51', 'M4 11L15 5L25 9L20 9L16 13L14 10L11 14Z') +
      facet('#54392d','M6 16L10 18L10 21L8 20ZM11 21L14 22L13 25Z'),
    clay: block('#e69b70','#bb6450','#873b35') + line('#76382e', 'M8 9L12 11L11 13L13 15L12 19M23 14L22 17L25 18L26 22'),
    obsidian: block('#77618e','#433956','#2c233f') + facet('#b69ad9','M6 11L16 6L23 9L15 8ZM16 18L23 15L17 24Z') +
      line('#e1c4ef','M5 14L10 16L9 18L13 21'),
    bld_block: block('#b8bdb8','#7d8587','#505360') + line('#363540','M4 17L15 23L28 16M10 15V20M21 21V25M10 8L22 13'),
    bld_board: block('#d5a766','#9f6b49','#774432') + line('#492f2b','M4 17L15 23L28 16M7 9L19 15M12 7L24 12M17 25L23 22'),
    bld_brick: block('#d79068','#b65644','#753638') + line('#422c32','M4 17L15 23L28 16M7 19V24M21 14V19M8 9L20 14M13 7L24 12'),
    bld_glass: block('#a7f0e2','#5fb8b1','#2d717a') + facet('#e1fff9', 'M5 11L16 6L18 7L9 13ZM5 15L11 18L5 20ZM18 18L26 13L18 23Z'),
    bld_lantern: edge('#735346','M5 29L7 8L5 4L10 2L12 6L24 4L25 8L11 10L10 28Z') +
      line('#e8b361','M9 6L8 15M12 7L21 6M21 8V13') +
      edge(brass, 'M14 15L21 10L28 15L26 23L21 26L16 23Z') +
      facet('#fffbc2','M17 16L25 15L23 22L19 22Z') + line('#76422e','M14 15L28 15M16 23H26'),
    bld_barrier: edge('#e0d1b3','M6 27L3 6L10 12L11 19L13 10L18 3L20 18L24 11L29 8L25 27Z') +
      facet('#998568','M6 12L9 14L10 25L7 22ZM14 12L17 10L17 23L13 21ZM23 18L27 13L24 25Z') +
      edge('#a26b41', 'M3 20L29 16L28 21L4 25Z') + line(light,'M9 19L11 24M22 17L24 22'),

    pick_stone: shaft + edge('#7f8286', 'M5 6L10 3L20 6L28 14L29 24L21 15L11 10L7 11Z') +
      facet('#c7c7b9','M6 6L11 4L20 7L16 9L11 7L8 9ZM22 10L27 14L28 20Z') +
      line('#c08754','M15 11L19 6M18 13L22 8',2),
    pick_iron: shaft + edge(silver,'M3 4Q13 1 22 7Q30 11 29 27L21 15L14 10Z') +
      facet('#e1eeec','M7 5Q17 4 22 8L17 9ZM22 9Q28 13 28 21L25 14Z') +
      edge(brass, 'M14 11L20 4L25 8L20 15Z'),
    hammer_break: shaft + edge(iron, 'M8 3L15 2L29 15L28 22L24 25L6 10Z') +
      facet(silver,'M9 4L15 3L28 16L26 19L18 10L12 6L7 10Z') +
      edge(brass, 'M12 14L19 6L24 11L17 19Z') + facet('#acefee','M15 14L20 9L21 11L17 16Z'),
    wep_bone: grip + edge('#d4be92','M9 19L13 12L19 11L20 8L28 3L26 12L20 18L18 17L15 23Z') +
      facet('#fff4ca','M13 18L25 7L21 13L17 15L15 20Z') + hilt,
    wep_iron: grip + edge(silver,'M10 16L25 2L30 8Q28 17 17 23Z') +
      facet(iron,'M12 16L24 5L27 9L16 18Z') +
      facet('#f0efdb','M17 21Q26 15 29 8Q27 17 17 22Z') + hilt,
    wep_hammer: edge('#874737','M13 8L19 8L18 29H13Z') + line(brass,'M14 23L18 21M14 26L18 24') +
      edge(iron,'M2 5L12 6L16 3L20 6L30 5L27 17L20 16L16 19L12 16L5 17Z') +
      facet(silver,'M3 6L12 7L8 10L6 15ZM20 7L29 6L26 9L22 9Z') +
      edge(brass,'M16 3L21 8L19 16L16 19L12 16L11 8Z') + facet('#91363f','M16 6L19 10L16 15L13 10Z'),
    wep_crystal: grip + edge('#399fba','M10 16L16 8L29 2L24 15L16 22Z') +
      facet('#94efff','M12 16L17 9L27 4L15 19Z') + facet('#f2ffff','M14 15L17 9L26 5L20 10Z') + hilt,
    wep_scythe: edge('#896098','M9 28L22 2L26 4L13 30Z') +
      edge('#613f83','M2 22Q4 5 19 5L27 7L30 15L22 12L17 15L16 12Q9 11 2 22Z') +
      facet('#d4a0f3','M4 17Q10 7 19 10L17 13L15 11Q10 10 4 17Z') +
      facet('#bdf9e1','M21 5L24 9L20 12L19 9Z'),

    arm_traveler: cloak('#384b45','#769358','#ebc473'),
    arm_ghost: cloak('#473552','#80699d','#9dffe2') +
      facet('#92e2cc','M7 14L3 6L9 10L13 16ZM25 14L29 6L23 10L19 16ZM14 17L16 26L18 17Z'),
    arm_stone: edge('#76747a','M4 9L11 4L16 8L21 4L28 9L25 15L24 26L16 29L7 26L6 16Z') +
      facet('#b3bab9','M5 10L10 6L14 10L7 14ZM17 11L22 6L26 9L22 14ZM10 15L19 15L16 19L10 18Z') +
      line('#353945','M7 14L14 10L22 14L25 11M8 21L16 24L24 21M16 11L17 16L14 18L16 22'),
    arm_iron: edge(iron,'M6 9L10 4Q16 10 22 4L26 9L23 25L16 29L9 25Z') +
      edge(silver,'M3 14L5 6L10 3L13 11L8 16ZM29 14L27 6L22 3L19 11L24 16Z') +
      facet('#e4e6d9','M4 12L6 6L10 5L8 9ZM22 5L26 7L28 11ZM10 15L15 12L15 22L10 19Z') +
      line(brass,'M10 22L16 25L22 22M14 10L16 12L18 10',2),
    boot_scout: boot('#693b29','#a66240','#cb9658'),
    boot_shadow: boot('#3a354a','#655f87','#9996ba') +
      facet('#a6d5f7', 'M10 18L3 14L8 15L3 7L11 12L14 10Z'),
    boot_ash: edge('#a83f35','M16 27Q2 21 2 4L9 11L9 5Q15 9 16 17Q17 9 23 5L23 11L30 4Q30 21 16 27Z') +
      facet('#ec863c','M4 9L11 15L11 10L15 17V24L7 17L11 18ZM28 9L21 15L21 10L17 17V24L25 17L21 18Z') +
      facet(light,'M16 15L19 20L16 28L13 20Z'),
    art_glove: edge('#63636c','M8 24L3 14L6 12L10 15L8 5L12 4L14 11L14 2L18 3L19 11L21 4L24 6L23 13L27 9L29 13L24 24Z') +
      facet('#b6bfc4','M11 6L15 14L11 12ZM16 4L19 12L16 11ZM22 7L22 14L19 13ZM9 18L6 14L11 16L14 22Z') +
      edge(brass, 'M8 23L25 21L24 29L8 28Z') + edge('#ca364c','M17 12L21 16L17 23L13 17Z'),
    art_ring: line('#090b0d','M16 9A9 9 0 1 0 16.1 9',7) +
      line(brass,'M16 9A9 9 0 1 0 16.1 9',4) + line(light,'M8 15Q6 21 12 25') + gem('#51b8d5','#d7feff'),
    art_amulet: line(brass,'M5 4Q7 11 16 13Q25 11 27 4',2) +
      edge(brass,'M16 9L25 15L22 24L16 30L10 24L7 15Z') +
      edge('#9965bc','M16 12L22 17L16 26L10 17Z') + facet('#efcbff','M12 17L16 14V22Z'),

    pot_small: edge('#789499','M13 7H19V12C28 15 27 29 16 29C5 29 4 15 13 12Z') +
      facet('#b9354b','M9 18Q12 16 16 18L23 17Q26 27 16 28Q7 27 9 18Z') +
      facet('#fe7061','M9 17Q13 16 17 18L22 17L16 20L13 19L12 24Q8 23 9 17Z') + cork +
      line('#ffffdf','M10 18L12 15M13 25L15 26',2),
    pot_large: edge('#80949f', 'M12 8H20V11L28 16L25 26L17 30L6 26L4 17L12 11Z') +
      facet('#ba263e','M6 17L12 14L25 17L23 25L17 28L8 25Z') +
      facet('#f25351','M6 17L13 15L22 17L12 20L11 24L8 23Z') +
      line(brass,'M6 23L16 27L25 24M7 14L16 19L25 14',2) +
      facet(light,'M16 15L20 19L16 25L12 19Z') + cork,
    scr_sight: scroll(edge('#74d6b7','M9 16Q16 8 23 16Q16 24 9 16Z') + facet('#282132','M16 12L18 16L16 20L14 16Z')),
    scr_ash: scroll(edge('#e35e30','M15 11Q22 15 20 19Q18 23 13 20Q11 19 12 15L15 16Z')),
    scr_shadow: scroll(edge('#66538c','M20 21Q9 23 12 14Q13 11 17 11Q14 17 20 21Z')),
    scr_return: scroll(edge('#458dba','M9 17L16 11L23 17H18V21H14V17Z')),

    slot_weapon: slot('M5 27L10 22M5 17L15 27M9 19L21 6L27 4L26 10L13 23Z'),
    slot_armor: slot('M5 12L10 5Q16 10 22 5L27 12L23 16V24L16 27L9 24V16ZM11 7L8 14M21 7L24 14M10 20L16 23L22 20'),
    slot_boots: slot('M6 6H21L19 16L26 20V26H14L12 24V26H7L9 16ZM8 12H20M12 16H16'),
    slot_artifact: slot('M10 11A9 9 0 1 0 22 11M16 4L22 9L16 14L10 9Z'),
    slot_tool: slot('M5 27L18 13M4 6Q24 1 27 23L18 13ZM20 10L23 7'),
    lock: line(silver,'M10 15V10C10 2 22 2 22 10V15',3) +
      edge(iron,'M6 13H26V25L16 29L6 25Z') + facet(brass,'M16 15L19 19L17 21V25H15V21L13 19Z')
  };

  function icon(key, size = 32) {
    if (!Object.hasOwn(art, key)) return null;
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" stroke="#090b0d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${art[key]}</svg>`;
  }
  return { icon };
})();
