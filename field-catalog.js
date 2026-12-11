// Hunt trophies and the gear they unlock. The first ingredient teaches each blueprint.
const TinymistField = (() => {
  const resources = {
    bloom:  { name: 'Dawnbloom',     rank: 'C', color: '#b3e583', desc: 'Its petals open in the dark and fold at sunrise.' },
    cinder: { name: 'Wild Cinder',   rank: 'B', color: '#ff9258', desc: 'A coal that flares at the sound of a heartbeat.' },
    marrow: { name: 'Fossil Marrow', rank: 'B', color: '#efcca4', desc: 'Hard as iron, light as hollow bone.' },
    wisp:   { name: 'Dusk Wisp',     rank: 'B', color: '#86e6f4', desc: 'A shred of mist that still remembers its shape.' },
    heart:  { name: 'Mistheart',     rank: 'S', color: '#e9a1f5', desc: 'Four victories sealed in a single violet stone.' },
  };

  const stats = { str: 'Strength', spd: 'Speed', def: 'Defense' };
  const depths = ['', 'layers 2–7', 'down to layer 17', 'any depth'];
  const stars = { C: 1, B: 2, A: 3, S: 3 };
  function gear(id, name, slot, rank, cost, bonus, perk = '', toolTier = 0) {
    const material = Object.keys(cost)[0];
    const unlock = ['wood', 'stone', 'herb'].includes(material) ? [] : [material];
    const effects = Object.entries(bonus).map(([key, n]) => `+${n} ${stats[key]}`);
    if (toolTier) effects.unshift(`+${toolTier} to harvests · ${depths[toolTier]}`);
    if (perk) effects.push(perk);
    return {
      id, name, cat: toolTier ? 'tool' : 'equip', slot, rank, stars: stars[rank], icon: id,
      desc: effects.join(' · '), cost, unlock, bonus, toolTier
    };
  }

  const recipes = [
    gear('wep_flint', 'Flint Spear', 'weapon', 'C',
      { stone: 1, wood: 1 }, { str: 1, spd: 1 }),
    gear('art_spark', 'Bloom Charm', 'artifact', 'C',
      { bloom: 1, herb: 1 }, { spd: 1 }, 'Start each hunt with 1 Focus'),
    gear('spade_root', 'Rootspade', 'tool', 'C',
      { bloom: 1, stone: 1 }, { def: 1 }, '', 1),

    gear('wep_ember', 'Emberbrand', 'weapon', 'B',
      { cinder: 1, iron: 2, coal: 1 }, { str: 4, spd: 1 }, '+3 Burst damage'),
    gear('arm_briar', 'Briar Mantle', 'armor', 'B',
      { bloom: 2, herb: 3, wood: 2 }, { def: 3, spd: 1 }, 'Mend restores 3 extra HP'),
    gear('boot_fen', 'Fen Waders', 'boots', 'B',
      { clay: 2, herb: 2, wood: 1 }, { spd: 2, def: 2 }),
    gear('pick_marrow', 'Marrow Pick', 'tool', 'B',
      { marrow: 1, bone: 2, wood: 2 }, { spd: 2 }, '', 2),

    gear('wep_ram', 'Ram’s Head', 'weapon', 'A',
      { marrow: 2, iron: 3, bone: 2 }, { str: 5, def: 3 }),
    gear('arm_veil', 'Veilcoat', 'armor', 'A',
      { wisp: 1, essence: 2, herb: 3 }, { def: 4, spd: 4 }),
    gear('boot_talon', 'Talon Boots', 'boots', 'A',
      { cinder: 1, bone: 2, iron: 3 }, { spd: 4, str: 3 }),
    gear('art_mask', 'Obsidian Mask', 'artifact', 'A',
      { obsidian: 3, coal: 2, iron: 2 }, { str: 4, def: 2 }),
    gear('drill_wisp', 'Wisp Drill', 'tool', 'A',
      { wisp: 2, crystal: 2, coal: 2 }, { spd: 2, def: 2 }, '', 3),

    gear('wep_eclipse', 'Eclipse Fang', 'weapon', 'S',
      { heart: 1, wisp: 2, crystal: 3 }, { str: 7, spd: 5 }),
    gear('arm_bastion', 'Hollow Bastion', 'armor', 'S',
      { heart: 1, marrow: 2, obsidian: 2 }, { def: 8, str: 3 }),
    gear('boot_comet', 'Comet Spurs', 'boots', 'S',
      { heart: 1, cinder: 2, essence: 3 }, { spd: 7, def: 3 }),
    gear('art_echo', 'Echo Crown', 'artifact', 'S',
      { heart: 1, bloom: 3, wisp: 2, crystal: 2 }, { str: 2, spd: 2, def: 2 },
      'Start each hunt with 1 Focus · +3 Burst damage · Mend restores 3 extra HP'),
  ];

  const art = {
    bloom: `
      <path d="M16 28C9 28 4 25 4 18c6 0 11 2 12 7 2-6 7-7 12-7-1 6-4 10-12 10Z" fill="#5f9a58"/>
      <path d="M16 6C20 0 26 5 23 10c8 2 4 10-2 8-1 7-9 7-10 0-7 1-9-7-2-9C7 3 14 2 16 6Z" fill="#b3e583"/>
      <circle cx="16" cy="13" r="4" fill="#ffb940"/><circle cx="15" cy="12" r="1.5" fill="#fff5bf" stroke="none"/>`,
    cinder: `
      <path d="M12 28C2 25 3 17 9 10l2 5c5-5 5-9 4-13 6 3 9 9 8 14l4-4c3 10-2 18-15 16Z" fill="#dc5232"/>
      <path d="M12 27c-4-3-3-8-1-9l2 3 6-10c0 6 8 10 1 16Z" fill="#ffaf44" stroke="none"/>
      <path d="M8 24l5-3 5 3 4-3 3 4-5 4H11Z" fill="#62414c"/>
      <path d="M15 27l2-2 2 1" stroke="#ffd574"/>`,
    marrow: `
      <path d="M4 20 17 6l10 8-10 13Z" fill="#c9956d"/>
      <path d="M8 19 19 8l3 2-9 12Z" fill="#f3d9aa" stroke="none"/>
      <path d="M17 7c-1-4 6-6 8-2 4-1 6 5 3 8l-3 3-4-3-1-3-5-1Z" fill="#efcca4"/>
      <path d="M4 19c4-5 16 3 13 9-5 4-16-3-13-9Z" fill="#ffe1b3"/>
      <ellipse cx="10.5" cy="23" rx="4" ry="2.4" transform="rotate(32 10.5 23)" fill="#a34944" stroke-width="1.5"/>`,
    wisp: `
      <path d="M27 3c-1 8-11 9-7 14 0-3 5-6 8-6-4 4 1 11-7 16C11 33 0 22 6 13c4-7 12-3 21-10Z" fill="#5799d4"/>
      <path d="M17 10c-4 7 8 9 3 15-6 6-17-2-11-10 2-3 4-3 8-5Z" fill="#91f6f7" stroke="none"/>
      <path d="M11 18v2m5-3v2" stroke-width="2.5"/><path d="M9 5V3m-1 1h2" stroke="#adfaff"/>`,
    heart: `
      <path d="M16 8l5-4 7 3 2 8-14 14L2 15l2-8 7-3Z" fill="#8f55c9"/>
      <path d="M4 14 6 8l5-2 5 5 6-5 5 3 1 5Z" fill="#efa3f1" stroke="none"/>
      <path d="M16 10l6 5-6 12-6-12Z" fill="#d96aca" stroke="#703486" stroke-width="1.5"/>
      <path d="M16 10v11l-4-6Z" stroke="none" fill="#ffdbef"/>
      <path d="M6 17 3 9l8 3 1 6Zm20 0 3-8-8 3-1 6Z" fill="#ffca65" stroke-width="1.5"/>`,

    wep_flint: `
      <path d="M4 26 19 11l3 3L6 29Z" fill="#a5774c"/>
      <path d="M14 13 20 6l9-3-3 10-7 5Z" fill="#829099"/>
      <path d="M16 13 21 7l6-2-9 10Z" fill="#d7e2de" stroke="none"/>
      <path d="m13 14 5 5-2 2-5-5Z" fill="#e1af5e"/>
      <path d="M13 16 4 14l4 4-5 3 9-2Z" fill="#db5e44" stroke-width="1.5"/>`,
    art_spark: `
      <path d="M7 5c0 6 6 11 9 11s9-5 9-11" stroke-width="5"/>
      <path d="M7 5c0 6 6 11 9 11s9-5 9-11" stroke="#bd8947" stroke-width="2.5"/>
      <path d="M16 9 28 15l-5 9-7 5-7-5-5-9Z" fill="#599454"/>
      <path d="m16 7 4 7 7 3-7 3-4 7-4-7-7-3 7-3Z" fill="#ffc859"/>
      <path d="m16 13 3 4-3 4-3-4Z" fill="#ffffcd" stroke="none"/>`,
    spade_root: `
      <path d="M8 21 19 9 18 5l3-2 8 7-3 4-4-2-10 12Z" fill="#ad7640"/>
      <path d="M3 29 4 18l7-6 10 10-7 6Z" fill="#78888b"/>
      <path d="M5 26v-7l5-4 2 2Z" fill="#cecec2" stroke="none"/>
      <path d="M18 14C12 15 9 10 10 6c5 0 8 3 8 8Zm-1 1c6-1 9 1 10 6-5 1-9-2-10-6Z" fill="#97d872"/>
      <path d="m16 16-6 6" stroke="#d7debd"/>`,
    wep_ember: `
      <path d="m4 26 10-12 4 4L6 29Z" fill="#844944"/>
      <path d="m11 17 1-8 3 2 4-7 2 3 7-5-1 10-4 1 1 4-8 5Z" fill="#d54a31"/>
      <path d="m13 18 5-7v4l8-10-4 7-1 4-6 4Z" fill="#ffb640" stroke="none"/>
      <path d="m6 13 6 3 4 4 4 7-6-2-7-7Z" fill="#ffbf52"/>
      <circle cx="12" cy="20" r="2" fill="#ff6441" stroke-width="1.5"/>`,
    arm_briar: `
      <path d="M10 5h12l4 5 3 16-10-3-3 6-4-6-10 3 4-16Z" fill="#447856"/>
      <path d="m10 5 6 5 6-5 5 8-11 8-11-8Z" fill="#85b862"/>
      <path d="M6 14 3 7l7 3-1-6 7 6 7-6-1 6 7-3-3 7-10 4Z" fill="#794034"/>
      <path d="m16 10 5 5-5 6-5-6Z" fill="#f2bc64"/>
      <path d="m16 13 2 2-2 3-2-3Z" stroke="none" fill="#fff6c1"/>`,
    boot_fen: `
      <path d="M8 7h13l-1 11 7 3 1 6H5l1-8Z" fill="#7d6646"/>
      <path d="M6 18h14l8 4v5H5Z" fill="#6a9981"/>
      <path d="M5 26h23M6 8l1-4 16 1-1 6L5 10Z" fill="#a5bb6f"/>
      <path d="M14 17C9 17 6 14 5 11c6-1 8 2 9 6Zm1 1c1-5 5-8 9-8 0 5-4 8-9 8Z" fill="#adcd73" stroke-width="1.5"/>`,
    pick_marrow: `
      <path d="M3 26 18 10l4 3L6 29Z" fill="#75503c"/>
      <path d="M5 5c7-4 17 1 21 7l2 9-8-7-7-4-8 1 5-4Z" fill="#f4d8ac"/>
      <path d="m18 4 6 5-5 7-6-4Z" fill="#a74a44"/>
      <path d="m16 10 5-2m-5 4 5-2" stroke="#ffcc89" stroke-width="1.5"/>
      <path d="m6 22 4 4" stroke="#e9c793"/>`,
    wep_ram: `
      <path d="m4 26 13-15 4 4L7 29Z" fill="#a67546"/>
      <path d="M9 14 8 7l10-4 10 8-2 10-6 3Z" fill="#655963"/>
      <path d="M14 16C4 18 1 7 11 4c4 0 6 2 6 5s-4 5-6 2l2-3c-5 1-3 6 1 8Zm4 3c-2 9 9 12 11 3 1-4-2-7-5-7s-4 4-2 6l3-2c-1 4-5 4-7 0Z" fill="#efcca4"/>
      <path d="m13 17 4-9 7 6-8 6Z" fill="#edb754"/>
      <circle cx="18" cy="15" r="1.5" stroke="none" fill="#a74a44"/>`,
    arm_veil: `
      <path d="M7 10 11 4h10l4 6-1 6 6 10-11-3-4 6-4-5-8 2 5-10Z" fill="#566aaa"/>
      <path d="M7 10 11 4l5 4 5-4 4 6-9 6Z" fill="#9ad7ec"/>
      <path d="M13 13C4 14 2 10 3 7l10 3m6 3c9 1 11-3 10-6l-10 3" fill="#6283b3"/>
      <path d="m16 10 3 5-3 10-3-10Z" stroke="none" fill="#a0f3f5"/>`,
    boot_talon: `
      <path d="m6 7 14-2-1 11 7 3-3 8H6Z" fill="#813d37"/>
      <path d="M8 13 3 9l6-1-4-5 10 1 6 3-7 3Z" fill="#f37743"/>
      <path d="M7 13h12v5H7Z" fill="#d89c51"/>
      <path d="M21 19c6-1 8 3 8 8l-9-4Zm-7 2c5-2 8 3 8 8l-9-4Z" fill="#f9daac"/>`,
    art_mask: `
      <path d="m4 5 8 3 4-5 4 5 8-3-2 15-10 9-10-9Z" fill="#615173"/>
      <path d="M16 6v20l8-7 2-11-6 3Z" fill="#392f4a" stroke="none"/>
      <path d="m6 11 8 4v4l-6-2Zm20 0-8 4v4l6-2Z" fill="#ffb35a"/>
      <path d="m16 7 2 4-2 3-2-3Z" fill="#fbdd8d" stroke="none"/>`,
    drill_wisp: `
      <path d="m3 29 3-13 8-6 8 8-6 8Z" fill="#95deee"/>
      <path d="m6 20 13 1M9 15l9 1M5 24l10 1" stroke="#335879" stroke-width="1.7"/>
      <path d="m9 10 5-5 13 13-5 5Z" fill="#8290b2"/>
      <path d="M14 6c8-8 21 3 12 12Z" fill="#426286"/>
      <path d="M19 11c5-4 8-3 9-8 2 7-1 11-5 12Z" fill="#8efaff" stroke-width="1.5"/>`,
    wep_eclipse: `
      <path d="M4 26 15 15l3 3L7 29Z" fill="#ae7abe"/>
      <path d="M9 16C13 5 21 3 29 3l-5 5c-1 5 1 7 4 8l-7 1-5 6Z" fill="#9b59ca"/>
      <path d="M11 16C16 9 19 7 25 5l-4 5-1 5-5 5Z" fill="#92f3ff" stroke="none"/>
      <path d="m6 12 8 5 6 10-6-2-8-7Z" fill="#ffc15a"/>
      <circle cx="12" cy="20" r="3" fill="#d28afb" stroke-width="1.5"/>`,
    arm_bastion: `
      <path d="M9 5h14l2 7-1 12-8 5-8-5-1-12Z" fill="#64567c"/>
      <path d="m3 16 1-9 5-4 6 8-5 6Zm26 0-1-9-5-4-6 8 5 6Z" fill="#d9b786"/>
      <path d="m6 12 1-5 4 4-2 2Zm20 0-1-5-4 4 2 2Z" fill="#ffecbd" stroke="none"/>
      <path d="m9 19 7 4 7-4v4l-7 4-7-4Z" fill="#a98676"/>
      <path d="m16 9 5 6-5 7-5-7Z" fill="#ef9af2"/>`,
    boot_comet: `
      <path d="M11 5h13l-3 12 7 5v5H10V15Z" fill="#8e57af"/>
      <path d="M11 17C6 16 3 10 3 3l6 5 3-4 2 7 11-5-4 9Z" fill="#f0763c"/>
      <path d="M15 14 5 7l4 7Z" stroke="none" fill="#ffe684"/>
      <path d="m10 12 3 5 6 3-6 2-3 6-2-6-6-2 6-3Z" fill="#ffca57"/>
      <path d="M17 23h9" stroke="#e8a4ff"/>`,
    art_echo: `
      <path d="m3 8 8 6 5-11 5 11 8-6-4 17H7Z" fill="#d89940"/>
      <path d="m6 11 3 10 7-13 7 13 3-10M7 23h18v4H7Z" fill="#ffda7c"/>
      <path d="m16 9 6 9-6 8-6-8Z" fill="#ce79dd"/>
      <path d="M16 13v9l-3-4Z" fill="#ffd7fb" stroke="none"/>
      <circle cx="5" cy="10" r="2.5" fill="#97e8df"/><circle cx="27" cy="10" r="2.5" fill="#97e8df"/>`,
  };

  function icon(key, size = 32) {
    if (!Object.hasOwn(art, key)) return null;
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" stroke="#090b0d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">${art[key]}</svg>`;
  }

  return { recipes, resources, icon };
})();
