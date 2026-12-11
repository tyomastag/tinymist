/* One arena renders local fights and authoritative online encounters. */
function createCombatPanel({ onMove, onClose, onClaim, onRecipes, itemData, createPortrait }) {
  const signs = {
    rock: ['Rock', 'Beats Scissors', '<path d="M5 22 3 13l7-7 11 1 7 8-4 9-11 3Z" fill="#849294" stroke="#1b2022" stroke-width="2"/><path d="m3 13 10 5 8-11m-8 11 0 9m0-9 15-3" stroke="#c1c6b6" stroke-width="1.25" fill="none"/>'],
    scissors: ['Scissors', 'Beats Paper', '<path d="M11 19 25 6 22 17l-8 5m0-8L7 6l12 6 6 11" fill="none" stroke="#d4d7cb" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"/><circle cx="10" cy="23" r="4" fill="none" stroke="#b89960" stroke-width="2.5"/><circle cx="25" cy="24" r="4" fill="none" stroke="#b89960" stroke-width="2.5"/>'],
    paper: ['Paper', 'Beats Rock', '<path d="M7 4h13l6 6v17H7Z" fill="#d9c596" stroke="#3b3426" stroke-width="2"/><path d="M20 4v7h6M11 15h11m-11 5h8" stroke="#706246" stroke-width="1.3" fill="none"/>']
  };
  const counters = { rock: 'paper', scissors: 'rock', paper: 'scissors' };
  const outcomes = {
    victory: 'Victory',
    defeat: 'Defeat',
    fled: 'You escaped',
    draw: 'Draw',
    expired: 'Duel ended'
  };
  function element(tag, cls, label) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label != null) node.textContent = label;
    return node;
  }
  function button(cls, label, action) {
    const node = element('button', cls, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }
  function moveName(id) {
    if (id === 'flee') return 'Flee';
    if (id === 'burst') return 'Burst';
    if (id === 'mend') return 'Mend';
    return signs[id]?.[0] || (id && itemData(id).name) || '—';
  }
  function moveLine(id, auto) {
    return moveName(id) + (auto ? ' · auto' : '');
  }

  const overlay = element('div', 'game-overlay battle-overlay');
  overlay.hidden = true;
  const panel = element('section', 'comic-card game-panel battle-panel');
  panel.role = 'dialog';
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'battle-title');
  panel.tabIndex = -1;
  overlay.append(panel);
  (document.getElementById('game') || document.body).append(overlay);

  const header = element('header', 'battle-header');
  const title = element('h2', '', 'Duel');
  title.id = 'battle-title';
  const round = element('span', 'battle-round');
  header.append(title, round);
  panel.append(header);

  const arena = element('div', 'battle-arena');
  function fighter(side) {
    const card = element('div', 'battle-fighter battle-fighter-' + side);
    const stage = element('div', 'battle-stage');
    const art = element('div', 'battle-art');
    const name = element('h3', 'battle-name');
    const details = element('div', 'battle-vitals');
    const level = element('span', 'battle-level');
    const hp = element('span', 'battle-hp');
    const health = element('div', 'battle-bar');
    const fill = element('div', 'battle-bar-fill');
    health.setAttribute('aria-hidden', 'true');
    details.append(level, hp);
    health.append(fill);
    stage.append(art);
    card.append(stage, name, details, health);
    return { card, stage, art, name, level, hp, fill };
  }
  const self = fighter('self');
  const enemy = fighter('enemy');
  const marker = element('span', 'battle-arena-mark', 'VS');
  marker.setAttribute('aria-hidden', 'true');
  arena.append(self.card, marker, enemy.card);
  panel.append(arena);

  const controls = element('div', 'battle-controls');
  const clockRow = element('div', 'battle-clock');
  const status = element('p', 'battle-status');
  status.role = 'status';
  const timer = element('span', 'battle-timer');
  timer.setAttribute('aria-label', 'Time remaining');
  const clockTrack = element('div', 'battle-clock-track');
  clockTrack.setAttribute('aria-hidden', 'true');
  const clockFill = element('div', 'battle-clock-fill');
  clockTrack.append(clockFill);
  clockRow.append(status, timer, clockTrack);
  const primary = element('div', 'battle-choices');
  let view, deadline, tickHandle, opener, lastLog = '', lastExtras = '', lastResult = '', lastHit = '';
  const choices = new Map(Object.entries(signs).map(([id, [label, hint, svg]]) => {
    const action = button('btn btn-ghost battle-choice', '', () => onMove(id));
    const icon = element('span', 'battle-choice-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 32 32" width="32" height="32">' + svg + '</svg>';
    action.append(icon, element('strong', '', label), element('span', 'battle-counter', hint));
    action.setAttribute('aria-label', label);
    action.setAttribute('aria-description', hint);
    action.dataset.move = id;
    primary.append(action);
    return [id, action];
  }));
  const extras = element('div', 'battle-extras');
  const challenge = element('p', 'battle-challenge');
  const focus = element('div', 'battle-focus');
  const gauge = element('div', 'battle-gauge');
  const burst = button('btn btn-amber', '', () => onMove('burst'));
  const mend = button('btn btn-mint', '', () => onMove('mend'));
  const hint = element('p', 'battle-focus-hint');
  focus.append(gauge, burst, mend, hint);
  controls.append(challenge, clockRow, primary, focus, extras);
  panel.append(controls);

  const outcome = element('section', 'battle-outcome');
  panel.append(outcome);

  const journal = element('section', 'battle-journal');
  const journalHeading = element('h3', '', 'Battle log');
  journalHeading.id = 'battle-journal-title';
  const history = element('ol', 'battle-log');
  history.tabIndex = 0;
  history.setAttribute('aria-labelledby', journalHeading.id);
  const emptyLog = element('p', 'battle-empty-log', 'Moves and damage will appear after the first turn.');
  journal.append(journalHeading, emptyLog, history);
  panel.append(journal);

  function updateFighter(slot, actor, isSelf) {
    const identity = JSON.stringify([actor.id, actor.kind, actor.name, actor.species, actor.drop, actor.equipped, actor.skin]);
    if (identity !== slot.identity) {
      slot.identity = identity;
      const data = isSelf ? { ...actor, kind: 'player', self: true } : actor;
      const portrait = createPortrait?.(data) || (
        typeof createTinymistPortrait === 'function' && createTinymistPortrait(data)
      );
      slot.art.replaceChildren(portrait || element('span', 'battle-fallback', actor.name?.[0] || (isSelf ? 'Y' : '?')));
    }
    const hp = Math.max(0, actor.hp ?? 0);
    const maxHp = Math.max(1, actor.maxHp ?? 1);
    slot.name.textContent = actor.name || (isSelf ? 'You' : 'Opponent');
    slot.level.textContent = actor.level ? 'Lv. ' + actor.level : '';
    slot.hp.textContent = hp + ' / ' + maxHp + ' HP';
    slot.fill.style.width = Math.min(100, 100 * hp / maxHp) + '%';
    slot.card.classList.toggle('low', hp / maxHp <= .25);
  }

  function tick() {
    if (!view || view.result) return;
    const remaining = Math.max(0, deadline - Date.now());
    timer.textContent = deadline ? Math.ceil(remaining / 1000) + 's' : '—';
    clockFill.style.width = Math.min(100, remaining / 100) + '%';
    clockRow.classList.toggle('urgent', remaining <= 3000 && !!deadline);
    for (const action of choices.values()) action.disabled = !!(view.busy || view.myMove || (deadline && !remaining));
    for (const action of [burst, mend, ...extras.querySelectorAll('button')]) {
      action.disabled = !!(view.busy || view.myMove || action.dataset.disabled === 'true' || (deadline && !remaining));
    }
  }

  const creatureCues = {
    lunge:'The Mossling crouches, ready to lunge.',
    guard:'The Mossling tucks in its feet and braces.',
    headbutt:'The Cloverhorn lowers its horns for a charge.',
    feint:'The Cloverhorn draws back a hoof, ready to feint.',
    brace:'The Cloverhorn digs in its hooves and braces.'
  };
  function renderChoices() {
    const chosen = view.myMove;
    const advantage = view.revealedMove;
    const cue = creatureCues[view.opponent?.cue] || '';
    const label = chosen ? 'Move locked in · ' + moveName(chosen) :
      advantage ? 'Enemy move revealed · ' + moveName(advantage) :
      view.opponentReady ? 'Your opponent is ready. Make your move.' : cue || 'Choose your move';
    if (status.textContent !== label) status.textContent = label;
    const find = view.flawless && TinymistRewards.preview(view.opponent, view.player.level);
    challenge.hidden = !find;
    if (find) challenge.textContent = 'Flawless hunt · Take no damage to earn ' + itemData(find.id).name + '.';
    focus.hidden = view.kind !== 'pve' || view.focus == null;
    if (!focus.hidden) {
      const { equipped, str } = view.player;
      const powers = TinymistRewards.powers(equipped, str);
      if (focus.dataset.value !== String(view.focus)) {
        focus.dataset.value = String(view.focus);
        gauge.replaceChildren(element('strong', '', 'Focus ' + view.focus + '/2'), TinymistHunts.meter(view.focus, 2));
      }
      burst.textContent = 'Burst · ' + powers.burst + ' dmg';
      mend.textContent = 'Mend · +' + powers.mend + ' HP';
      burst.dataset.disabled = String(!view.allowed.includes('burst'));
      mend.dataset.disabled = String(!view.allowed.includes('mend'));
      hint.textContent = view.focus === 2 ? 'Spend 2 Focus to strike or heal without being hit.' :
        'Win or tie a round to gain 1 Focus.';
    }
    for (const [id, action] of choices) {
      action.classList.toggle('chosen', chosen === id);
      action.classList.toggle('advantage', !chosen && counters[advantage] === id);
      action.setAttribute('aria-pressed', String(chosen === id));
    }
    const moves = JSON.stringify(view.moves || []);
    if (moves !== lastExtras) {
      lastExtras = moves;
      extras.replaceChildren(...(view.moves || []).map(move => {
        const label = move.id === 'flee' && view.streak ? 'Flee · lose streak' : move.label || moveName(move.id);
        const action = button('btn btn-ghost battle-extra', label, () => onMove(move.id));
        action.dataset.disabled = String(!!move.disabled);
        return action;
      }));
      extras.hidden = !extras.childElementCount;
    }
  }

  function renderLog() {
    const log = view.log || [];
    const key = JSON.stringify(log);
    if (key === lastLog) return;
    const atEnd = history.scrollHeight - history.scrollTop - history.clientHeight < 16;
    lastLog = key;
    emptyLog.hidden = !!log.length;
    history.hidden = !log.length;
    history.replaceChildren(...log.map(entry => {
      const row = element('li', 'battle-entry');
      const attacks = element('div', 'battle-entry-moves');
      const wasHit = entry.dealt ?? entry.won;
      const damage = entry.damage || 0;
      const bothChose = entry.mine && entry.theirs;
      if (entry.round != null) attacks.append(element('b', 'battle-entry-round', String(entry.round).padStart(2, '0')));
      if (entry.mine) attacks.append(element('span', 'battle-entry-own', moveLine(entry.mine, entry.autoMine)));
      if (bothChose) attacks.append(element('span', 'battle-entry-vs', '×'));
      if (entry.theirs) attacks.append(element('span', 'battle-entry-foe', moveLine(entry.theirs, entry.autoTheirs)));
      if (attacks.childElementCount) row.append(attacks);
      const note = globalThis.TinyMistLegacy?.copy(entry.text || entry.message) ?? (entry.text || entry.message);
      if (note) row.append(element('p', '', note));
      if (damage) {
        const damageLabel = wasHit === true ? 'You dealt ' + damage + ' damage' :
          wasHit === false ? 'You took ' + damage + ' damage' : 'Damage · ' + damage;
        row.append(element('p', wasHit === false ? 'battle-entry-damage' : '', damageLabel));
      } else if (bothChose && !note) {
        row.append(element('p', '', 'Draw'));
      }
      return row;
    }));
    if (atEnd) history.scrollTop = history.scrollHeight;
  }

  function animateHit() {
    const latest = view.log?.at(-1);
    const key = JSON.stringify([view.id, view.log?.length || 0, latest, view.result?.outcome]);
    if (key === lastHit) return;
    lastHit = key;
    const portrait = enemy.art.firstElementChild;
    if (portrait?.playActorPose) {
      if (view.result?.outcome === 'victory') portrait.playActorPose('death',650);
      else if (!latest) portrait.playActorPose('alert',400);
      else if (latest.damage && (latest.dealt ?? latest.won)) portrait.playActorPose('hit',380);
      else if (latest.theirs) {
        const pose=latest.theirs==='paper' ? 'defend' :
          latest.theirs==='scissors' && (AtlasActors.isCloverhorn(view.opponent) || AtlasActors.isKamnerog(view.opponent) || AtlasActors.fieldKind(view.opponent)) ? 'feint' : 'attack';
        portrait.playActorPose(pose,490);
      }
    }
    if (!latest?.damage || view.result) return;
    const marker = element('span', 'battle-damage', '−' + latest.damage);
    const target = (latest.dealt ?? latest.won) ? enemy : self;
    target.stage.querySelector('.battle-damage')?.remove();
    target.stage.append(marker);
    marker.addEventListener('animationend', () => marker.remove(), { once: true });
  }

  function renderResult() {
    const result = view.result;
    if (!result) return;
    const key = JSON.stringify([result, view.streak]);
    if (key === lastResult) return;
    lastResult = key;
    const resultHeader = element('div', 'battle-result-header');
    const headline = element('h3', 'battle-result-title', outcomes[result.outcome] || 'Battle results');
    const experience = element('span', 'battle-xp', '+' + (result.xp || 0) + ' XP');
    resultHeader.append(headline, experience);
    outcome.dataset.outcome = result.outcome;
    outcome.replaceChildren(resultHeader);
    const badges = element('div', 'battle-rewards');
    if (result.levelUps > 0) badges.append(element('span', '', 'Level +' + result.levelUps));
    if (result.murder) badges.append(element('span', 'battle-murder', 'Murder · 30 min'));
    if (view.lostStreak && ['defeat', 'fled'].includes(result.outcome)) {
      badges.append(element('span', 'battle-murder', 'Hunt streak lost · ' + view.lostStreak + '/4'));
    }
    if (result.rareLoot && result.loot?.[result.rareLoot] > 0)
      badges.append(element('span', 'battle-rare', (result.flawless ? 'Flawless hunt · ' : 'Rare find · ') + itemData(result.rareLoot).name));
    if (badges.childElementCount) outcome.append(badges);
    const detail = result.detail || result.message;
    if (detail) outcome.append(element('p', 'battle-result-detail', detail));
    const items = Object.entries(result.loot || {}).filter(([, count]) => count > 0);
    const label = {
      received: 'Loot secured', inventory: 'Loot secured',
      available: 'Loot bag on the battlefield', bag: 'Loot bag on the battlefield',
      dropped: 'Your gear is in a bag where you fell'
    }[result.lootMode];
    if (items.length) {
      outcome.append(element('h4', 'battle-loot-title', label || 'Loot'));
      const grid = element('ul', 'battle-loot');
      for (const [id, quantity] of items) {
        const data = itemData(id);
        const item = element('li', 'battle-loot-cell');
        item.append(TinymistUI.itemCard({ ...data, count: quantity }),
          element('span', 'battle-loot-name', data.name));
        grid.append(item);
      }
      outcome.append(grid);
    } else {
      outcome.append(element('p', 'battle-result-detail', 'No loot.'));
    }
    if (view.kind === 'pve' && view.streak && result.outcome === 'victory') {
      outcome.append(TinymistHunts.prize(view.streak, itemData, onClaim));
    }
    const actions = element('div', 'battle-result-actions');
    const trophy = Object.keys(result.loot || {}).find(id => TinymistField.resources[id]);
    if (trophy && result.outcome === 'victory' && result.lootMode === 'inventory') {
      actions.append(button('btn btn-ghost battle-return', itemData(trophy).name + ' recipes', () => {
        onClose();
        onRecipes(trophy);
      }));
    }
    actions.append(button('btn btn-primary battle-return', 'Back to the map', () => onClose()));
    outcome.append(actions);
  }

  overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (view?.result) onClose();
    }
    if (event.key !== 'Tab') return;
    const tabStops = [...panel.querySelectorAll('button:not(:disabled), [tabindex="0"]')].filter(node => node.getClientRects().length);
    if (!tabStops.length) { event.preventDefault(); return; }
    const first = tabStops[0], last = tabStops.at(-1), focused = document.activeElement;
    if (!tabStops.includes(focused) || (event.shiftKey ? focused === first : focused === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });

  function update(next) {
    const changed = next?.id !== view?.id;
    const finished = !!next?.result && !view?.result;
    if (!next) {
      if (!view) return;
      clearInterval(tickHandle);
      tickHandle = null;
      view = null;
      overlay.hidden = true;
      self.art.replaceChildren();
      enemy.art.replaceChildren();
      self.identity = enemy.identity = null;
      if (opener?.isConnected && !opener.closest('[hidden]')) opener.focus({ preventScroll: true });
      opener = null;
      return;
    }
    if (changed) {
      if (overlay.hidden) opener = document.activeElement;
      lastLog = lastExtras = lastResult = lastHit = '';
      for (const slot of [self, enemy]) slot.stage.querySelector('.battle-damage')?.remove();
      panel.scrollTop = 0;
    }
    view = next;
    overlay.hidden = false;
    overlay.classList.toggle('battle-result-open', !!view.result);
    deadline = typeof view.deadline === 'number' ? view.deadline : Date.parse(view.deadline) || 0;
    title.textContent = view.kind === 'pvp' ? 'Duel' : 'Encounter';
    round.textContent = view.result ? 'Results' : 'Round ' + (view.round || 1);
    panel.classList.toggle('battle-ended', !!view.result);
    outcome.hidden = !view.result;
    controls.hidden = !!view.result;
    const fighterState = view.player || {}, opponentState = view.opponent || {};
    updateFighter(self, view.result?.outcome === 'defeat' ? { ...fighterState, hp: 0 } : fighterState, true);
    updateFighter(enemy, view.result?.outcome === 'victory' ? { ...opponentState, hp: 0 } : opponentState, false);
    renderLog();
    animateHit();
    if (view.result) {
      self.stage.querySelector('.battle-damage')?.remove();
      enemy.stage.querySelector('.battle-damage')?.remove();
      clearInterval(tickHandle);
      tickHandle = null;
      renderResult();
      if (finished || changed) {
        panel.scrollTop = 0;
        outcome.querySelector('.battle-return.btn-primary').focus({ preventScroll: true });
      }
    } else {
      renderChoices();
      tick();
      if (!tickHandle) tickHandle = setInterval(tick, 100);
      if (changed) panel.focus({ preventScroll: true });
    }
  }
  return { update, isOpen: () => !overlay.hidden };
}
