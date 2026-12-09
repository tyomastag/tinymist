// Server snapshots drive both sides. Local state only tracks drafts, focus and acknowledged notices.
function createInteractionPanels({ send, itemName, onOpen, notify }) {
  const game = document.getElementById('game');
  function el(tag, cls, label) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label != null) node.textContent = label;
    return node;
  }
  function button(label, cls, click, disabled = false) {
    const node = el('button', 'btn ' + cls, label);
    node.type = 'button';
    node.disabled = disabled;
    node.addEventListener('click', click);
    return node;
  }

  const overlay = el('div', 'interaction-overlay');
  overlay.hidden = true;
  const card = el('section', 'interaction-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'interaction-title');
  card.tabIndex = -1;
  overlay.append(card);
  game.append(overlay);
  const inboxButton = button('Сообщения', 'interaction-inbox btn-ghost', () => {
    chat = { inbox: true };
    render();
  });
  inboxButton.hidden = true;
  game.append(inboxButton);
  const invitation = el('aside', 'interaction-invite glass');
  invitation.hidden = true;
  invitation.setAttribute('aria-label', 'Предложение обмена');
  const inviteText = el('p');
  inviteText.setAttribute('role', 'status');
  const inviteActions = el('div', 'interaction-actions');
  const decline = button('Отклонить', 'btn-ghost', () => act('trade_decline', { id: world.trade.id }));
  const accept = button('Принять', 'btn-mint', () => act('trade_accept', { id: world.trade.id }));
  inviteActions.append(decline, accept);
  invitation.append(inviteText, inviteActions);
  game.append(invitation);

  let world = {}, chat, pending, lastView = '', lastKey = '', closedDuel, lastTradeNotice, opener;
  const drafts = new Map(), read = new Map();
  const moves = { rock: 'Камень', scissors: 'Ножницы', paper: 'Бумага' };
  let offerItem = '', offerQuantity = '1';

  function act(action, args) {
    if (pending) return;
    if (!send(action, args)) {
      notify?.('Дождитесь ответа на предыдущее действие');
      return;
    }
    pending = { action, args };
    render();
  }
  function head(title, sub, close) {
    const row = el('div', 'interaction-head'), group = el('div');
    const heading = el('h2', '', title);
    heading.id = 'interaction-title';
    group.append(heading);
    if (sub) group.append(el('p', 'interaction-sub', sub));
    row.append(group);
    if (close) {
      const x = button('×', 'interaction-close btn-ghost', close);
      x.setAttribute('aria-label', 'Закрыть');
      row.append(x);
    }
    card.append(row);
  }
  function actions(...buttons) {
    const row = el('div', 'interaction-actions');
    row.append(...buttons);
    card.append(row);
  }
  function sendButton(label, cls, action, args, disabled = false) {
    return button(label, cls, () => act(action, args), !!pending || disabled);
  }

  function offerColumn(name, ready, offer, remove) {
    const side = el('section', 'interaction-side');
    side.append(el('h3', '', name), el('span', 'interaction-ready' + (ready ? ' yes' : ''), ready ? 'Подтверждено' : 'Без подтверждения'));
    if (!Object.keys(offer).length) side.append(el('p', 'interaction-sub', 'Пока пусто'));
    for (const [id, quantity] of Object.entries(offer)) {
      const row = el('div', 'interaction-offer-row');
      row.append(el('span', '', itemName(id)), el('b', '', '×' + quantity));
      if (remove) {
        const x = button('×', 'interaction-remove btn-ghost', () => remove(id), !!pending);
        x.setAttribute('aria-label', 'Убрать из обмена · ' + itemName(id));
        row.append(x);
      }
      side.append(row);
    }
    return side;
  }
  function tradePanel(t) {
    const id = { id: t.id };
    if (t.status === 'pending') {
      head('Предложение обмена', 'Ожидаем ответа от ' + t.peerName + '.');
      actions(sendButton('Отозвать предложение', 'btn-ghost', 'trade_cancel', id));
      return;
    }
    head('Обмен предметами', 'Партнёр · ' + t.peerName);
    const rev = { ...id, revision: t.revision };
    const sides = el('div', 'interaction-sides');
    sides.append(offerColumn('Вы отдаёте', t.myReady, t.mine, key => {
      const offer = { ...t.mine };
      delete offer[key];
      act('trade_offer', { ...rev, offer });
    }), offerColumn('Вы получаете', t.theirReady, t.theirs));
    card.append(sides);
    const own = world.player;
    const stock = { ...own.resources, ...own.items };
    const worn = Object.values(own.equipped);
    for (const key of own.ownedEquip) if (!worn.includes(key)) stock[key] = 1;
    const keys = Object.keys(stock).filter(key => stock[key] > (t.mine[key] || 0));
    if (keys.length) {
      const picker = el('form', 'interaction-picker');
      const select = el('select'), quantity = el('input');
      select.setAttribute('aria-label', 'Предмет из сумки');
      select.dataset.control = 'item';
      for (const key of keys) {
        const option = el('option', '', itemName(key) + ' · ' + (stock[key] - (t.mine[key] || 0)));
        option.value = key;
        select.append(option);
      }
      select.value = keys.includes(offerItem) ? offerItem : keys[0];
      quantity.type = 'number'; quantity.min = '1'; quantity.step = '1'; quantity.required = true;
      quantity.inputMode = 'numeric'; quantity.dataset.control = 'quantity';
      quantity.setAttribute('aria-label', 'Количество');
      function setLimit() { quantity.max = stock[select.value] - (t.mine[select.value] || 0); }
      setLimit();
      quantity.value = offerQuantity === '' ? '' : Math.min(Number(quantity.max), Number(offerQuantity));
      select.addEventListener('change', () => {
        offerItem = select.value; offerQuantity = quantity.value = '1'; setLimit();
      });
      quantity.addEventListener('input', () => { offerQuantity = quantity.value; });
      const add = el('button', 'btn btn-primary', 'Добавить');
      add.type = 'submit'; select.disabled = quantity.disabled = add.disabled = !!pending;
      picker.append(select, quantity, add);
      picker.addEventListener('submit', event => {
        event.preventDefault();
        const key = select.value, count = quantity.valueAsNumber;
        if (count > 0 && Number.isInteger(count) && count <= Number(quantity.max)) {
          act('trade_offer', { ...rev, offer: { ...t.mine, [key]: (t.mine[key] || 0) + count } });
        }
      });
      card.append(picker);
    }
    const info = t.myReady ? 'Ждём подтверждения партнёра.' : t.theirReady ? 'Партнёр подтвердил обмен. Проверьте предметы и подтвердите свою сторону.' : 'Обмен состоится после подтверждения с обеих сторон.';
    card.append(el('p', 'interaction-sub', info));
    actions(sendButton('Отменить обмен', 'btn-ghost', 'trade_cancel', id), sendButton(t.myReady ? 'Вы подтвердили' : 'Подтвердить', 'btn-mint', 'trade_confirm', rev,
      t.myReady || !(Object.keys(t.mine).length + Object.keys(t.theirs).length)));
  }

  function fighter(name, hp, maxHp, self) {
    const side = el('div', 'interaction-fighter');
    const track = el('div', 'fighter-hp-bar'), fill = el('div', 'fighter-hp-fill' + (self ? ' player' : ''));
    fill.style.width = Math.max(0, Math.min(100, 100 * hp / maxHp)) + '%';
    track.append(fill);
    side.append(el('strong', '', name), track, el('span', 'fighter-hp-txt', hp + ' / ' + maxHp + ' ОЗ'));
    return side;
  }
  function closeDuel() { closedDuel = world.duel.id; render(); }
  function duelPanel(d) {
    const active = d.status === 'active';
    const title = active ? 'Поединок' : d.status === 'expired' ? 'Время вышло' : d.won ? 'Победа' : 'Поражение';
    head(title, active ? `Раунд ${d.round} · ${d.attacker ? 'Вы напали на ' + d.opponent.name : d.opponent.name + ' нападает на вас'}` : 'Противник · ' + d.opponent.name);
    if (active) {
      const arena = el('div', 'combat-arena');
      arena.append(fighter('Вы', world.player.hp, world.player.maxHp, true), el('span', 'vs-badge', 'VS'), fighter(d.opponent.name, d.opponent.hp, d.opponent.maxHp, false));
      card.append(arena);
    }
    if (d.lastRound) {
      const r = d.lastRound, result = r.won == null ? 'Ничья' : r.won ? `Вы нанесли ${r.damage} урона` : `Вы получили ${r.damage} урона`;
      const summary = el('div', 'interaction-round');
      summary.append(el('h3', '', `Раунд ${r.round} · ${result}`), el('p', 'interaction-sub', `Вы — ${moves[r.mine]}. ${d.opponent.name} — ${moves[r.theirs]}.`));
      card.append(summary);
    }
    if (!active) {
      let result = 'Один из игроков не выбрал ход вовремя. Бой окончен.';
      if (d.status === 'finished') {
        result = d.won ? (d.attacker ? 'Вы получили метку Murder на 30 минут. Монстры поблизости будут нападать на вас.' : 'Вы защитились от нападения.') : 'Вы вернулись в Дозор. На месте боя остался мешок с вашими вещами.';
      }
      card.append(el('p', 'interaction-sub', result));
      actions(button('Вернуться к карте', 'btn-primary', closeDuel));
      return;
    }
    const text = d.myMove ? `Ваш ход — ${moves[d.myMove]}. Ожидаем противника.` : d.opponentReady ? 'Противник сделал ход. Выберите свой приём.' : 'Выберите приём. Ходы откроются одновременно.';
    const status = el('p', 'interaction-turn', text);
    status.setAttribute('role', 'status');
    card.append(status);
    const row = el('div', 'rps-row');
    for (const [key, name] of Object.entries(moves)) {
      const btn = sendButton(name, 'rps-btn', 'duel_move', { id: d.id, round: d.round, move: key }, !!d.myMove);
      const existing = document.querySelector(`#combatOverlay [data-move="${key}"] svg`);
      if (existing) btn.prepend(existing.cloneNode(true));
      if (key === d.myMove) btn.classList.add('hint');
      row.append(btn);
    }
    card.append(row);
    if (d.deadline) {
      const timer = el('p', 'interaction-sub');
      timer.dataset.deadline = '';
      card.append(timer);
    }
  }

  function conversations() {
    const peers = new Map(), self = world.player?.id;
    for (const msg of world.messages || []) {
      const outgoing = msg.fromId === self;
      const id = outgoing ? msg.toId : msg.fromId;
      let peer = peers.get(id);
      if (!peer) peer = { id, name: outgoing ? msg.toName : msg.fromName, messages: [] };
      peer.messages.push(msg);
      if (!outgoing) peer.newestIncoming = msg.id;
      peers.delete(id);
      peers.set(id, peer);
    }
    return [...peers.values()].reverse();
  }
  function unread(peer) { return peer.newestIncoming != null && peer.newestIncoming !== read.get(peer.id); }
  function write(peer) {
    chat = { id: peer.id, name: peer.name };
    render();
  }
  function closeChat() { chat = null; render(); }
  function inboxPanel(peers) {
    head('Личные сообщения', '', closeChat);
    for (const peer of peers) {
      const row = button('', 'interaction-thread btn-ghost', () => write(peer));
      row.append(el('strong', '', peer.name), el('span', 'interaction-sub', peer.messages.at(-1).text));
      if (unread(peer)) row.append(el('span', 'interaction-new', 'Новое'));
      card.append(row);
    }
  }
  function createChat() {
    head('Личные сообщения', 'Собеседник · ' + chat.name, closeChat);
    const log = el('div', 'interaction-log');
    log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Переписка');
    const form = el('form', 'interaction-compose'), field = el('textarea');
    field.maxLength = 240; field.rows = 2; field.required = true;
    field.placeholder = 'Ваше сообщение'; field.setAttribute('aria-label', 'Ваше сообщение');
    field.value = drafts.get(chat.id) || '';
    const submit = el('button', 'btn btn-mint', 'Отправить');
    submit.type = 'submit';
    field.addEventListener('input', () => {
      drafts.set(chat.id, field.value);
      submit.disabled = !!pending || !field.value.trim();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (field.value.trim()) act('message', { id: chat.id, text: field.value.trim() });
    });
    form.append(field, submit);
    card.append(log, form);
  }
  function updateChat(peer) {
    const log = card.querySelector('.interaction-log');
    const messages = peer?.messages || [];
    const newest = String(messages.at(-1)?.id || 'empty');
    if (log.dataset.newest !== newest) {
      const atEnd = log.scrollTop + log.clientHeight >= log.scrollHeight - 8;
      log.replaceChildren();
      if (!messages.length) log.append(el('p', 'interaction-sub', 'Переписка пока пуста.'));
      for (const msg of messages) {
        const mine = msg.fromId === world.player.id;
        const bubble = el('div', 'interaction-bubble' + (mine ? ' mine' : ''));
        bubble.append(el('b', '', mine ? 'Вы' : msg.fromName), el('div', '', msg.text));
        log.append(bubble);
      }
      if (atEnd || !log.dataset.newest) log.scrollTop = log.scrollHeight;
      log.dataset.newest = newest;
    }
    const field = card.querySelector('textarea');
    const value = drafts.get(chat.id) || '';
    if (field.value !== value) field.value = value;
    card.querySelector('.interaction-compose button').disabled = !!pending || !value.trim();
  }
  function render() {
    const duel = world.duel?.id !== closedDuel ? world.duel : null;
    const incoming = world.trade?.incoming && world.trade.status === 'pending';
    const trade = incoming ? null : world.trade, peers = conversations();
    const view = duel ? 'duel' : trade ? 'trade' : chat?.id ? 'chat' : chat?.inbox ? 'inbox' : '';
    const key = [view, duel?.id || trade?.id || chat?.id].join('/');
    const changed = key !== lastKey;
    const peer = view === 'chat' ? peers.find(p => p.id === chat.id) : null;
    if (peer?.newestIncoming != null) read.set(peer.id, peer.newestIncoming);
    const count = peers.filter(unread).length;
    inboxButton.hidden = !!view || peers.length === 0;
    inboxButton.classList.toggle('has-unread', count > 0);
    inboxButton.textContent = count ? `Сообщения · ${count}` : 'Сообщения';
    const own = world.player;
    const signature = JSON.stringify([key, pending?.action,
      view === 'duel' && [duel, own.hp, own.maxHp],
      view === 'trade' && [trade, own.resources, own.items, own.ownedEquip, own.equipped],
      view === 'inbox' && peers.map(p => [p.id, p.messages.at(-1).id, unread(p)])]);
    if (changed) {
      if (view) {
        if (overlay.hidden) opener = document.activeElement;
        if (view === 'trade') { offerItem = ''; offerQuantity = '1'; }
        onOpen?.();
      }
      overlay.hidden = !view;
    }
    if (view === 'chat') {
      if (changed) { card.replaceChildren(); createChat(); }
      updateChat(peer);
    } else if (signature !== lastView) {
      const focused = document.activeElement?.dataset.control;
      card.replaceChildren();
      if (view === 'duel') duelPanel(duel);
      else if (view === 'trade') tradePanel(trade);
      else if (view === 'inbox') inboxPanel(peers);
      if (!changed && focused) card.querySelector(`[data-control="${focused}"]:not(:disabled)`)?.focus({ preventScroll: true });
      if (!changed && view && !overlay.contains(document.activeElement)) card.focus({ preventScroll: true });
    }
    if (view === 'duel' && duel.status === 'active' && duel.deadline) {
      const left = Math.max(0, Math.ceil((Date.parse(duel.deadline) - Date.now()) / 1000));
      card.querySelector('[data-deadline]').textContent = `До конца хода · ${left} с`;
    }
    invitation.hidden = !incoming || !!duel;
    if (!invitation.hidden) {
      const host = view ? card : game;
      if (invitation.parentNode !== host) host.prepend(invitation);
      const text = world.trade.peerName + ' предлагает обменяться предметами.';
      if (inviteText.textContent !== text) inviteText.textContent = text;
      decline.disabled = accept.disabled = !!pending;
    }
    if (changed && view) card.focus({ preventScroll: true });
    if (changed && !view && opener?.isConnected) opener.focus({ preventScroll: true });
    lastKey = key; lastView = signature;
  }
  overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (world.duel && world.duel.status !== 'active' && world.duel.id !== closedDuel) closeDuel();
      else if (chat && (world.trade?.status !== 'open') && (!world.duel || world.duel.id === closedDuel)) closeChat();
      event.stopPropagation();
    }
    if (event.key !== 'Tab') return;
    const controls = card.querySelectorAll('button:not(:disabled), select:not(:disabled), input:not(:disabled), textarea:not(:disabled)');
    if (!controls.length) { event.preventDefault(); return; }
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && [first, card].includes(document.activeElement)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  return {
    update(snapshot, action) {
      world = snapshot;
      if (action === pending?.action && pending) {
        if (action === 'message' && drafts.get(pending.args.id)?.trim() === pending.args.text) drafts.delete(pending.args.id);
        pending = null;
      }
      if (snapshot.tradeNotice && snapshot.tradeNotice.id !== lastTradeNotice) {
        lastTradeNotice = snapshot.tradeNotice.id;
        notify?.(snapshot.tradeNotice.message);
      }
      render();
    },
    rejected() { pending = null; render(); },
    write,
    isOpen: () => !overlay.hidden
  };
}
