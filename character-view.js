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
        AtlasActors.draw(c, actor, 120, 203 + Math.sin(time * 2.4) * 4, 198);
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

  function slot(item, icon, selected, isInventory = false) {
    const node = element(item?.select ? 'button' : 'div', 'kit-slot');
    const iconFrame = element('div', 'kit-icon');
    iconFrame.innerHTML = icon;
    node.append(iconFrame);
    if (!item) {
      node.classList.add('empty');
      node.setAttribute('aria-hidden', 'true');
      return node;
    }
    const { name, rank, count, equipped, select } = item;
    if (!isInventory && !item.id) node.classList.add('kit-unequipped');
    if (rank) {
      node.classList.add('kit-rank-' + rank);
      node.append(element('span', 'kit-rank', rank));
    }
    node.append(element('span', 'kit-label', name));
    if (count > 1) node.append(element('span', 'kit-count', '×' + count));
    if (equipped) {
      const marker = element('span', 'kit-equipped', '✓');
      marker.title = 'Надето';
      node.append(marker);
    }
    if (select) {
      node.type = 'button';
      node.addEventListener('click', select);
      node.classList.toggle('selected', selected);
      node.setAttribute('aria-pressed', String(selected));
    }
    if (isInventory) node.setAttribute('aria-label', name + (count > 1 ? ' ×' + count : '') + (equipped ? ' · Надето' : ''));
    return node;
  }

  function itemDetail(item, icon) {
    const panel = element('div', 'kit-details comic-card');
    const art = element('div', 'kit-icon');
    art.innerHTML = icon;
    const text = element('div', 'kit-detail-text');
    text.append(element('strong', '', item.name + (item.count > 1 ? ' ×' + item.count : '')));
    if (item.description) text.append(element('p', '', item.description));
    if (item.action) {
      const control = element('button', 'btn btn-mint', item.action.name);
      control.type = 'button';
      control.addEventListener('click', item.action.run);
      panel.append(art, text, control);
    } else panel.append(art, text);
    return panel;
  }

  function profile({ actor, stats, equipment, icon, onSpend, onSlot }) {
    const root = element('div', 'character-profile');
    const stage = element('div', 'character-stage comic-card');
    const left = element('div', 'kit-side');
    const right = element('div', 'kit-side');
    equipment.forEach((entry, index) => {
      const select = entry.id || onSlot ? () => {
        if (onSlot) onSlot(entry.id);
        else {
          const detail = root.querySelector('.kit-details');
          const next = itemDetail(entry, icon(entry.icon, 36));
          if (detail) detail.replaceWith(next);
          else stage.after(next);
        }
      } : null;
      const item = { ...entry, select };
      const node = slot(item, icon(entry.icon, 32), false);
      if (select) node.removeAttribute('aria-pressed');
      (index < 3 ? left : right).append(node);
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

  function inventory({ items, icon, filter, selected, onFilter, onSelect }) {
    const root = element('div', 'inventory-view');
    const filters = element('div', 'tabs inventory-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Раздел сумки');
    for (const [id, label] of [['all', 'Все'], ['resource', 'Ресурсы'], ['supplies', 'Припасы'], ['gear', 'Снаряжение']]) {
      const button = element('button', 'tab-btn' + (filter === id ? ' active' : ''), label);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(filter === id));
      button.addEventListener('click', () => onFilter(id));
      filters.append(button);
    }
    const grid = element('div', 'kit-grid');
    const shown = items.filter(item => filter === 'all' || item.group === filter);
    function detailFor(item) {
      return item ? itemDetail(item, icon(item.icon, 36)) :
        element('p', 'inventory-hint', shown.length ? 'Выберите предмет, чтобы осмотреть его.' : 'В этом разделе пока пусто.');
    }
    let detail = detailFor(shown.find(item => item.id === selected));
    for (const item of shown) {
      const choose = () => {
        onSelect(item.id);
        for (const button of grid.querySelectorAll('button')) {
          const current = button === node;
          button.classList.toggle('selected', current);
          button.setAttribute('aria-pressed', String(current));
        }
        const next = detailFor(item);
        detail.replaceWith(next);
        detail = next;
        if (document.activeElement !== node || !node.matches(':focus-visible')) {
          detail.scrollIntoView({ block: 'nearest' });
        }
      };
      const node = slot({ ...item, select: choose }, icon(item.icon, 32), selected === item.id, true);
      grid.append(node);
    }
    for (let i = shown.length; i < 15; i++) grid.append(slot(null, ''));
    root.append(filters, grid, detail);
    return root;
  }

  return { drawGhost, portrait, profile, inventory };
})();

function createTinymistPortrait(actor) {
  return TinymistCharacter.portrait(actor);
}
