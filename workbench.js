// The same blueprint can be opened from the workbench, a trophy or the HUD.
const TinymistBench = (() => {
  const sources = {
    earth: 'Dig dry ground beyond the gate roads.',
    clay: 'Dig by water or check layer 1.',
    wood: 'Gather from firs and deadwood.',
    stone: 'Gather at runestones or dig below the soil.',
    herb: 'Pick mushrooms or reeds, or hunt Mosslings.',
    bone: 'Search ribcages and altars or hunt Briarbones.',
    raw_iron: 'Mine rusty seams near (1,\u00a08) with a Stone Pickaxe.',
    iron: 'Smelt Iron Ore or mine veins in the Hollows.',
    coal: 'Burn wood or mine dark seams near (−1,\u00a08).',
    crystal: 'Mine from layer 8 or explore the Hollows.',
    essence: 'Search spires, arches and the Cinderdeep.',
    obsidian: 'Cool a lava source with water, then use an Iron Pickaxe.',
    bloom: 'Hunt Mosslings near the gates or Cloverhorns in the fields.',
    cinder: 'Hunt Emberwings, Cindereyes, Stingflies or Flintfangs.',
    wisp: 'Hunt Blueshades, Rotlings or Shroudwights.',
    marrow: 'Hunt Briarbones or search the highlands for Stonehorns.',
    heart: 'Win four hunts in a row and claim your reward.'
  };
  function element(tag, cls, text) {
    const n = document.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function comparison(recipe, previous) {
    const deltas = [];
    let hp = 0;
    for (const key of ['str', 'spd', 'def']) {
      const n = (recipe.bonus?.[key] || 0) - (previous?.bonus?.[key] || 0);
      if (n) deltas.push((n > 0 ? '+' : '') + n + ' ' + key.toUpperCase());
      hp += n;
    }
    if (hp) deltas.push((hp > 0 ? '+' : '') + hp + ' max HP');
    return deltas.join(' · ') || 'Same base stats';
  }
  function render({ state, recipes, player, discovered, item, unlocked, slots, affordable, craft, redraw, pin, pinned, hunt }) {
    const root = document.createDocumentFragment();
    const update = changes => {
      Object.assign(state, { selected: null }, changes);
      redraw();
    };
    const showRecipe = recipe => {
      update({ tab: recipe.cat, selected: recipe.id, slot: '', material: null, ready: false });
      const card = document.querySelector('[data-recipe="' + recipe.id + '"]');
      card?.querySelector('.recipe-info').focus({ preventScroll: true });
      card?.scrollIntoView({ block: 'nearest' });
    };
    const tools = element('div', 'bench-tools');
    if (state.material) {
      const clear = element('button', 'btn btn-ghost', 'All blueprints');
      clear.onclick = () => update({ material: null, slot: '', ready: false });
      tools.append(clear);
    } else {
      root.append(TinymistUI.tabs('Workbench category', [
        ['equip', 'Gear'], ['tool', 'Tools'], ['alchemy', 'Alchemy'], ['build', 'Building']
      ], state.tab, tab => update({ tab, slot: '', ready: false })));
      if (state.tab === 'equip') {
        const select = element('select', '');
        select.setAttribute('aria-label', 'Equipment slot');
        select.add(new Option('All gear', ''));
        for (const [id, name] of slots) if (id !== 'tool') select.add(new Option(name, id));
        select.value = state.slot;
        select.onchange = () => update({ slot: select.value });
        tools.append(select);
      } else {
        tools.append(element('span', '', 'Tap a recipe for details'));
      }
    }
    const owned = r => !!r.slot && player.ownedEquip.includes(r.id);
    const ready = r => !owned(r) && affordable(r.cost) && unlocked.has(r.id);
    const rank = r => r.id === pinned ? -1 : ready(r) ? 0 : owned(r) ? 3 : unlocked.has(r.id) ? 1 : 2;
    const list = recipes.filter(r => state.material ? r.cost[state.material] :
      r.cat === state.tab && (!state.slot || state.slot === r.slot)).sort((a, b) => rank(a) - rank(b));
    const toggle = element('button', 'btn btn-ghost', 'Ready · ' + list.filter(ready).length);
    toggle.setAttribute('aria-pressed', String(state.ready));
    toggle.onclick = () => update({ ready: !state.ready });
    tools.append(toggle);
    root.append(tools);
    const shown = state.ready ? list.filter(ready) : list;
    if (!shown.length) root.append(element('p', 'inventory-hint', 'Turn off Ready to see missing materials.'));
    for (const rec of shown) {
      const data = item(rec.id);
      const isOpen = state.selected === rec.id;
      const isPinned = rec.id === pinned;
      const card = element('article', 'recipe-card comic-card');
      card.dataset.recipe = rec.id;
      const info = element('button', 'recipe-info');
      info.setAttribute('aria-expanded', String(isOpen));
      info.setAttribute('aria-label', 'Inspect ' + rec.name);
      info.append(TinymistUI.itemCard(data));
      const text = element('span', 'recipe-summary');
      const count = !rec.output && rec.yield > 1 ? ' ×' + rec.yield : '';
      const name = element('strong', 'recipe-name', rec.name + count);
      name.append(element('span', '', isPinned ? 'Pinned' : isOpen ? '▴' : '▾'));
      text.append(name);
      if (rec.output) {
        const yieldLabel = 'Makes ' + rec.yield + ' ' + item(rec.output).name;
        text.append(element('span', 'recipe-desc', yieldLabel));
        info.setAttribute('aria-description', yieldLabel);
      }
      const costs = element('span', 'recipe-costs');
      for (const [id, n] of Object.entries(rec.cost)) {
        const has = player.resources[id] || 0;
        costs.append(element('span', 'cost-chip ' + (has >= n ? 'ok' : 'no'), item(id).name + ' ' + has + '/' + n));
      }
      text.append(costs);
      info.append(text);
      const make = element('button', 'btn btn-amber', owned(rec) ? 'Owned' : unlocked.has(rec.id) ? 'Craft' : 'Locked');
      make.disabled = !ready(rec);
      make.onclick = () => craft(rec.id);
      info.onclick = () => {
        const prior = state.selected && document.querySelector('[data-recipe="' + state.selected + '"]');
        if (prior && prior !== card) {
          prior.querySelector('.recipe-tips')?.remove();
          prior.querySelector('.recipe-info').setAttribute('aria-expanded', 'false');
          prior.querySelector('.recipe-name span').textContent = pinned === state.selected ? 'Pinned' : '▾';
        }
        const expand = info.getAttribute('aria-expanded') === 'false';
        info.setAttribute('aria-expanded', String(expand));
        state.selected = expand ? rec.id : null;
        if (!isPinned) name.lastElementChild.textContent = expand ? '▴' : '▾';
        if (expand) {
          showTips();
          card.scrollIntoView({ block: 'nearest' });
        } else card.querySelector('.recipe-tips')?.remove();
      };
      card.append(info, make);
      function showTips() {
        const tips = element('div', 'recipe-tips');
        const detail=[data.slot, !rec.output && data.description].filter(Boolean).join(' · ');
        if (detail) tips.append(element('p','recipe-desc',detail));
        const current = player.equipped[rec.slot];
        if (current && current !== rec.id) {
          const old = recipes.find(r => r.id === current);
          tips.append(element('strong', '', 'Compared with ' + old.name + ' · ' + comparison(rec, old)));
        }
        if (!unlocked.has(rec.id)) {
          tips.append(element('strong', '', 'Find ' + rec.unlock.filter(id => !discovered.has(id)).map(id => item(id).name).join(' and ') + ' to unlock.'));
        }
        const missing = owned(rec) ? [] : Object.entries(rec.cost).filter(([id, n]) => (player.resources[id] || 0) < n);
        for (const [id] of missing) tips.append(element('p', '', item(id).name + ' · ' + sources[id]));
        if (!missing.length && !owned(rec) && rec.slot) tips.append(element('p', '', 'Equips automatically. Old gear stays in your bag.'));
        for (const [id] of missing) {
          const source = recipes.find(recipe => recipe.output === id);
          if (!source) continue;
          const link = element('button', 'btn btn-ghost', source.name + ' ›');
          link.setAttribute('aria-label', 'View ' + source.name + ' recipe');
          link.onclick = () => showRecipe(source);
          tips.append(link);
        }
        if (!owned(rec)) {
          const goal = element('button', 'btn btn-ghost', isPinned ? 'Unpin' : 'Pin recipe');
          goal.onclick = () => pin(isPinned ? null : rec.id);
          tips.append(goal);
        }
        if (missing.some(([id]) => TinymistField.resources[id])) {
          const board = element('button', 'btn btn-mint', 'Hunt board');
          board.onclick = hunt;
          tips.append(board);
        }
        card.append(tips);
      }
      if (isOpen) showTips();
      root.append(card);
    }
    return root;
  }
  return { render, sources, comparison };
})();
