// The same blueprint can be opened from the workbench, a trophy or the HUD.
const TinymistBench = (() => {
  const sources = {
    earth: 'Dig dry ground beyond the gate roads.',
    clay: 'Dig by water or check layer 1.',
    wood: 'Gather from firs and deadwood.',
    stone: 'Gather at runestones or dig through the topsoil.',
    herb: 'Gather mushrooms or reeds, or hunt Mosslings.',
    bone: 'Gather at altars and ribcages or hunt Briarbones.',
    iron: 'Mine veins in the Hollows or layer 5 on the surface. Also earned on a 1–2 win streak.',
    coal: 'Mine veins in the Hollows, dig to layer 3 or claim a 2-win streak.',
    crystal: 'Hunt in the Hollows, mine veins or claim a 3–4 win streak.',
    essence: 'Mine veins in the Cinderdeep, claim a 3–4 win streak or gather from spires and arches.',
    obsidian: 'Cool a lava source with water and use an Iron Pickaxe, or mine a vein in the Cinderdeep.',
    bloom: 'Hunt Mosslings near the gates, Cloverhorns, Root Golems or Bamboo Pandas.',
    cinder: 'Hunt Emberwings, Cindereyes, marsh Stingflies or highland Flintfangs.',
    wisp: 'Hunt Blueshades or search ruins for Rotlings and Shroudwights.',
    marrow: 'Hunt Briarbones or search the highlands for Stonehorns.',
    heart: 'Win four creature hunts in a row, then claim the streak reward.'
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
    if (!shown.length) root.append(element('p', 'inventory-hint', 'No recipes ready. Turn off Ready to see what you need.'));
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
      const name = element('strong', 'recipe-name', rec.name);
      name.append(element('span', '', isPinned ? 'Pinned' : isOpen ? '▴' : '▾'));
      text.append(name);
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
        const detail=[data.slot,data.description].filter(Boolean).join(' · ');
        if (detail) tips.append(element('p','recipe-desc',detail));
        const current = player.equipped[rec.slot];
        if (current && current !== rec.id) {
          const old = recipes.find(r => r.id === current);
          tips.append(element('strong', '', 'Compared with ' + old.name + ' · ' + comparison(rec, old)));
        }
        if (!unlocked.has(rec.id)) {
          tips.append(element('strong', '', 'Discover ' + rec.unlock.filter(id => !discovered.has(id)).map(id => item(id).name).join(' and ') + ' to unlock.'));
        }
        const missing = Object.entries(rec.cost).filter(([id, n]) => (player.resources[id] || 0) < n);
        for (const [id] of missing) tips.append(element('p', '', item(id).name + ' · ' + sources[id]));
        if (!missing.length && !owned(rec)) tips.append(element('p', '', rec.slot ? 'Crafting equips this item. Your old gear stays in your bag.' : 'All materials ready.'));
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
