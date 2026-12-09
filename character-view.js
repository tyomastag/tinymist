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

    const wispA = time * 2.1;
    c.fillStyle = '#0a0c0e'; c.strokeStyle = '#2e363d'; c.lineWidth = 0.9;
    for (const side of [-1, 1]) {
      const wx = side * (12.5 + Math.cos(wispA + side) * 1.5);
      const wy = -7 + Math.sin(wispA * 1.2 + side) * 2.2;
      c.beginPath(); c.ellipse(wx, wy, 2.3, 1.4, side * 0.5, 0, Math.PI * 2); c.fill(); c.stroke();
    }

    const lobes = [
      { x: -5.5, y: -2.5, r: 6.8 }, { x: 5.2, y: -3.2, r: 6.5 }, { x: 0.5, y: -6.8, r: 7.4 },
      { x: -4.2, y: 3.2, r: 5.2 },  { x: 4.2, y: 3.0, r: 5.0 },  { x: 0.0, y: 0.5, r: 7.8 }
    ];
    c.fillStyle = '#0a0c0e';
    for (const lb of lobes) { c.beginPath(); c.arc(lb.x, lb.y, lb.r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#2e363d';
    for (const lb of [lobes[0], lobes[1], lobes[2]]) {
      c.beginPath(); c.arc(lb.x - 1.2, lb.y - 1.4, lb.r * 0.58, Math.PI * 0.9, Math.PI * 1.85); c.fill();
    }

    const ex = lookX * 2.4, ey = 2.2 + lookY * 1.4;
    const blinkPhase = (time + 0.6) % 4.8;
    const openness = blinkPhase < 0.16 ? Math.max(0.10, Math.abs(blinkPhase - 0.08) / 0.08) : 1;
    c.translate(ex, ey);
    c.scale(1, openness);
    c.translate(-ex, -ey);
    c.fillStyle = '#f2f7f5';
    c.beginPath(); c.ellipse(ex, ey, 4.6, 2.6, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0a0c0e';
    c.beginPath(); c.rect(ex - 6, ey - 4.2, 12, 3.2); c.fill();
    c.fillStyle = '#090b0d';
    c.beginPath(); c.arc(ex + lookX * 1.1, ey + 0.5 + lookY * 0.4, 1.15, 0, Math.PI * 2); c.fill();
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
        drawGhost(c, 120, 155, time, { size: 5.4 });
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
    display.append(element('div', 'character-level', 'Уровень ' + actor.level));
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
      ['str', 'Сила', 'урон', 'bonusStr'],
      ['spd', 'Скорость', 'крит/побег', 'bonusSpd'],
      ['def', 'Защита', 'броня', 'bonusDef']
    ]) {
      const stat = element('div', 'character-stat comic-card');
      stat.append(element('span', 'character-stat-label', name),
        element('strong', '', stats[key] ?? '—'), element('small', '', effect));
      if (stats[bonus]) stat.append(element('small', '', '+' + stats[bonus] + ' снаряжение'));
      if (onSpend) {
        const plus = element('button', 'stat-plus', '+1');
        plus.type = 'button';
        plus.disabled = actor.statPoints <= 0;
        plus.setAttribute('aria-label', 'Повысить · ' + name);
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
    const filters = TinymistUI.tabs('Раздел сумки', [
      ['all', 'Все'], ['resource', 'Ресурсы'], ['supplies', 'Припасы'], ['gear', 'Снаряжение']
    ], filter, onFilter);
    const grid = element('div', 'kit-grid');
    const shown = items.filter(item => filter === 'all' || item.group === filter);
    function detailFor(item) {
      return item ? TinymistUI.itemDetail(item) :
        element('p', 'inventory-hint', shown.length ? 'Выберите предмет, чтобы осмотреть его.' : 'В этом разделе пока пусто.');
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
      entry.append(node, element('span', 'kit-label', item.name));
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
