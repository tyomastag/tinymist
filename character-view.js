// Artwork shared by the world, character profiles, and the combat screen.
const TinymistCharacter = (() => {
  function drawGhost(c, x, y, time, motion = {}) {
    const { size = 1, vx = 0, vy = 0,
      lookX = Math.sin(time * 1.32) * 0.8, lookY = Math.sin(time * 0.94) * 0.38 + 0.45 } = motion;
    const bob = Math.sin(time * 3.1) * 2.6;
    const breathe = Math.sin(time * 2.4) * 0.045;
    const shadowScale = 1 - (bob + 2.6) * 0.035;
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    c.fillStyle = 'rgba(9,11,13,0.48)';
    c.beginPath();
    c.ellipse(0, 7, 10 * shadowScale, 4.2 * shadowScale, 0, 0, Math.PI * 2);
    c.fill();
    c.translate(0, -6 + bob);
    c.rotate(Math.max(-0.28, Math.min(0.28, vx * 0.0022)));
    const stretch = 1 + Math.min(0.22, Math.hypot(vx, vy) * 0.0014);
    c.scale(stretch + breathe, 1 / Math.sqrt(stretch) - breathe * 0.6);

    // A pale travelling hood keeps the ghost distinct against dark stone.
    c.lineJoin='round'; c.lineCap='round';
    function paint(d,fill,stroke='#131a20',width=1.2) {
      const path=new Path2D(d);
      c.fillStyle=fill; c.fill(path);
      if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(path); }
    }
    const sway=Math.sin(time*2.7)*1.5;
    paint('M-6-3Q-7 4-11 8Q-4 7-2 10L1 7Q5 10 10 9Q6 4 6-4Z','#a2afa7');
    paint('M-2 1L-3 6 1 4 4 7 3 2Z','#d4d7c6',null);
    paint('M-4-1Q-12 0-15 '+(4+sway)+'L-10 4-11 7Q-8 3-3 3Z','#787956');
    paint('M-10-5Q-11-16-2-20L4-23 4-19Q13-13 10-4C8 3-6 4-10-5Z','#efeee4');
    paint('M-9-5Q-10-14 1-19Q-7-11-3-7L5 0Q-7 2-9-5Z','#b6bab5',null);
    c.save(); c.translate(lookX*2,lookY*.94);
    paint('M-7-6Q-6-13 1-14Q8-13 8-6Q7 0 0-1Q-7-1-7-6Z','#20262b','#333c3e',.9);
    const eye=(time+.6)%4.8<.12 ? .22 : 2;
    for (const x of [-2.5,3.5]) {
      c.fillStyle='#fff3d4'; c.beginPath(); c.ellipse(x,-7+lookY*.6,1.15,eye,0,0,Math.PI*2); c.fill();
    }
    c.restore();
    paint('M-7-1Q1 2 7-1L6 2Q2 5-7 2Z','#95986b');
    c.restore();
  }

  const portraits = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let portraitFrame = null;

  function drawPortraits(now) {
    for (const [canvas, actor] of portraits) {
      if (!canvas.isConnected) { portraits.delete(canvas); continue; }
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, canvas.width, canvas.height);
      const time = reducedMotion.matches ? 1 : now / 1000;
      if (actor.kind === 'mob' || actor.kind === 'shadow') {
        if (AtlasActors.groundedKind(actor)) {
          const motion = canvas.actorMotion;
          const p = motion ? Math.max(0, Math.min(1, (now-motion.start)/motion.duration)) : 1;
          const active = motion && (p < 1 || motion.state === 'death');
          const state = active ? motion.state : 'idle';
          const progress = reducedMotion.matches ? (state === 'death' ? 1 : active ? .55 : 0) :
            (active ? p : (time/1.65)%1);
          AtlasActors.draw(c, actor, 120, 203, 198, {
            state, progress, direction: 7, time, portrait: true, reduced: reducedMotion.matches,
            age: motion ? Math.max(0, (now-motion.start)/1000) : null
          });
        } else {
          AtlasActors.draw(c, actor, 120, 203 + Math.sin(time * 2.4) * 4, 198);
        }
      } else {
        drawGhost(c, 120, 159, time, { size: 4.65 });
      }
    }
    portraitFrame = portraits.size ? requestAnimationFrame(drawPortraits) : null;
  }

  function portrait(actor) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 240;
    canvas.className = 'tinymist-portrait';
    canvas.setAttribute('aria-hidden', 'true');
    if (AtlasActors.groundedKind(actor)) {
      canvas.playActorPose = (state, duration=440) => {
        canvas.actorMotion = { state, duration, start:performance.now() };
      };
    }
    portraits.set(canvas, actor ?? { kind: 'player' });
    portraitFrame ??= requestAnimationFrame(drawPortraits);
    return canvas;
  }

  function element(tag, classes, label) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    if (label != null) node.textContent = label;
    return node;
  }

  function profile({ actor, stats, equipment, onSpend, openBag }) {
    const root = element('div', 'character-profile');
    const stage = element('div', 'character-stage comic-card');
    const left = element('div', 'kit-side');
    const right = element('div', 'kit-side');
    equipment.forEach((entry, index) => {
      const choose = entry.id
        ? () => TinymistUI.showItemDetails(entry, openBag)
        : openBag && (() => openBag(null));
      const card = TinymistUI.itemCard(entry, { choose });
      card.removeAttribute('aria-pressed');
      if (entry.id) card.setAttribute('aria-haspopup', 'dialog');
      const slot = element('div', 'kit-hero-slot');
      slot.append(card, element('span', 'kit-label', entry.slot));
      (index < 3 ? left : right).append(slot);
    });
    const display = element('div', 'character-display');
    display.append(element('div', 'character-level', 'Level ' + actor.level));
    const art = element('div', 'character-art');
    art.append(portrait(actor));
    display.append(art);
    if (actor.murder) display.append(element('span', 'pill-tag hostile', 'Murder'));
    const health = element('div', 'character-health', '♥ ' + actor.hp + ' / ' + stats.maxHp);
    const track = element('div', 'character-health-track');
    const fill = element('span');
    fill.style.width = Math.max(0, Math.min(100, 100 * actor.hp / stats.maxHp)) + '%';
    track.append(fill);
    display.append(health, track);
    stage.append(left, display, right);
    const attributes = element('div', 'character-attributes');
    for (const [key, name, effect, bonus] of [
      ['str', 'Strength', 'damage', 'bonusStr'],
      ['spd', 'Speed', 'crit / escape', 'bonusSpd'],
      ['def', 'Defense', 'armor', 'bonusDef']
    ]) {
      const stat = element('div', 'character-stat comic-card');
      stat.append(element('span', 'character-stat-label', name),
        element('strong', '', stats[key] ?? '—'), element('small', '', effect));
      if (stats[bonus]) stat.append(element('small', '', '+' + stats[bonus] + ' from gear'));
      if (onSpend && actor.statPoints>0) {
        const plus = element('button', 'stat-plus', '+1');
        plus.type = 'button';
        plus.setAttribute('aria-label', 'Increase ' + name);
        plus.addEventListener('click', () => onSpend(key));
        stat.append(plus);
      }
      attributes.append(stat);
    }
    root.append(stage, attributes);
    return root;
  }

  function inventory({ items, filter, selected, onFilter, onSelect }) {
    const root = element('div', 'inventory-view');
    const filters = TinymistUI.tabs('Bag category', [
      ['all', 'All'], ['resource', 'Materials'], ['supplies', 'Supplies'], ['gear', 'Gear']
    ], filter, onFilter);
    const grid = element('div', 'kit-grid');
    const shown = items.filter(item => filter === 'all' || item.group === filter);
    function detailFor(item) {
      return item ? TinymistUI.itemDetail(item) :
        element('p', 'inventory-hint', shown.length ? 'Select an item to inspect it.' : 'Nothing here yet.');
    }
    let detail = detailFor(shown.find(item => item.id === selected));
    for (const item of shown) {
      const choose = () => {
        onSelect(item.id);
        for (const button of grid.querySelectorAll('button')) {
          TinymistUI.selectItem(button, button === node);
        }
        const next = detailFor(item);
        detail.replaceWith(next);
        detail = next;
        if (document.activeElement !== node || !node.matches(':focus-visible')) {
          detail.scrollIntoView({ block: 'nearest' });
        }
      };
      const node = TinymistUI.itemCard(item, { choose, selected: selected === item.id });
      const entry = element('div', 'kit-entry');
      const label = item.name.replace(' Healing Potion', ' Potion');
      entry.append(node, element('span', 'kit-label', label));
      grid.append(entry);
    }
    for (let i = shown.length; i < 15; i++) grid.append(TinymistUI.itemCard());
    root.append(filters, grid, detail);
    return root;
  }

  return { drawGhost, portrait, profile, inventory };
})();

function createTinymistPortrait(actor) {
  return TinymistCharacter.portrait(actor);
}
