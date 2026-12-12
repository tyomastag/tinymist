// Server snapshots drive both sides. Local state only tracks drafts, focus and acknowledged notices.
function createInteractionPanels({ send, itemData, onOpen, notify }) {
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

  const overlay = el('div', 'game-overlay interaction-overlay');
  overlay.hidden = true;
  const card = el('section', 'comic-card game-panel interaction-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'interaction-title');
  card.tabIndex = -1;
  overlay.append(card);
  game.append(overlay);
  const inboxButton = button('Messages', 'interaction-inbox', () => {
    chat = { inbox: true };
    render();
  });
  inboxButton.hidden = true;
  inboxButton.className = 'interaction-inbox dock-btn';
  inboxButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6Q12 4 22 6V19H2ZM2 6L12 14L22 6"/></svg><span>Chat</span>';
  const badge=el('span','dock-badge');
  inboxButton.append(badge);
  game.querySelector('.bottom-dock').append(inboxButton);
  const invitation = el('aside', 'interaction-invite glass');
  invitation.hidden = true;
  invitation.setAttribute('aria-label', 'Trade invitation');
  const inviteText = el('p');
  inviteText.setAttribute('role', 'status');
  const inviteActions = el('div', 'interaction-actions');
  const decline = button('Decline', 'btn-ghost', () => act('trade_decline', { id: world.trade.id }));
  const accept = button('Accept', 'btn-mint', () => act('trade_accept', { id: world.trade.id }));
  inviteActions.append(decline, accept);
  invitation.append(inviteText, inviteActions);
  game.append(invitation);

  let world = {}, chat, pending, lastView = '', lastKey = '', lastTradeNotice, opener;
  const drafts = new Map(), read = new Map();
  let offerItem = '', offerQuantity = '1';

  function act(action, args) {
    if (pending) return;
    if (!send(action, args)) {
      notify?.('Wait for your last action to finish.');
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
      x.setAttribute('aria-label', 'Close');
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
    side.append(el('h3', '', name), el('span', 'interaction-ready' + (ready ? ' yes' : ''), ready ? 'Confirmed' : 'Not confirmed'));
    if (!Object.keys(offer).length) side.append(el('p', 'interaction-sub', 'Nothing offered yet'));
    for (const [id, quantity] of Object.entries(offer)) {
      const row = el('div', 'interaction-offer-row');
      const item = itemData(id);
      row.append(TinymistUI.itemCard({ ...item, count: quantity }),
        el('span', 'interaction-offer-name', item.name));
      if (remove) {
        const x = button('×', 'interaction-remove btn-ghost', () => remove(id), !!pending);
        x.setAttribute('aria-label', 'Remove from trade · ' + item.name);
        row.append(x);
      }
      side.append(row);
    }
    return side;
  }
  function tradePanel(t) {
    const id = { id: t.id };
    if (t.status === 'pending') {
      head('Trade invitation', 'Waiting for ' + t.peerName + '.');
      actions(sendButton('Withdraw invitation', 'btn-ghost', 'trade_cancel', id));
      return;
    }
    head('Trade', 'Trading with ' + t.peerName);
    const rev = { ...id, revision: t.revision };
    const sides = el('div', 'interaction-sides');
    sides.append(offerColumn('You offer', t.myReady, t.mine, key => {
      const offer = { ...t.mine };
      delete offer[key];
      act('trade_offer', { ...rev, offer });
    }), offerColumn('You receive', t.theirReady, t.theirs));
    card.append(sides);
    const own = world.player;
    const stock = { ...own.resources, ...own.items };
    const worn = Object.values(own.equipped);
    for (const key of own.ownedEquip) if (!worn.includes(key)) stock[key] = 1;
    const keys = Object.keys(stock).filter(key => stock[key] > (t.mine[key] || 0));
    if (keys.length) {
      const picker = el('form', 'interaction-picker');
      const select = el('select'), quantity = el('input');
      select.setAttribute('aria-label', 'Item from your bag');
      select.dataset.control = 'item';
      for (const key of keys) {
        const option = el('option', '', itemData(key).name + ' · ' + (stock[key] - (t.mine[key] || 0)));
        option.value = key;
        select.append(option);
      }
      select.value = keys.includes(offerItem) ? offerItem : keys[0];
      quantity.type = 'number'; quantity.min = '1'; quantity.step = '1'; quantity.required = true;
      quantity.inputMode = 'numeric'; quantity.dataset.control = 'quantity';
      quantity.setAttribute('aria-label', 'Quantity');
      function setLimit() { quantity.max = stock[select.value] - (t.mine[select.value] || 0); }
      setLimit();
      quantity.value = offerQuantity === '' ? '' : Math.min(Number(quantity.max), Number(offerQuantity));
      select.addEventListener('change', () => {
        offerItem = select.value; offerQuantity = quantity.value = '1'; setLimit();
      });
      quantity.addEventListener('input', () => { offerQuantity = quantity.value; });
      const add = el('button', 'btn btn-primary', 'Add');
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
    const info = t.myReady ? 'Waiting for the other player to confirm.' : t.theirReady ? 'The other player has confirmed. Review the offer and confirm your side.' : 'Both players must confirm to complete the trade.';
    card.append(el('p', 'interaction-sub', info));
    actions(sendButton('Cancel trade', 'btn-ghost', 'trade_cancel', id), sendButton(t.myReady ? 'You confirmed' : 'Confirm', 'btn-mint', 'trade_confirm', rev,
      t.myReady || !(Object.keys(t.mine).length + Object.keys(t.theirs).length)));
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
    head('Direct messages', '', closeChat);
    for (const peer of peers) {
      const row = button('', 'interaction-thread btn-ghost', () => write(peer));
      row.append(el('strong', '', peer.name), el('span', 'interaction-sub', peer.messages.at(-1).text));
      if (unread(peer)) row.append(el('span', 'interaction-new', 'New'));
      card.append(row);
    }
  }
  function createChat() {
    head('Direct messages', 'Chat with ' + chat.name, closeChat);
    const log = el('div', 'interaction-log');
    log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Conversation');
    const form = el('form', 'interaction-compose'), field = el('textarea');
    field.maxLength = 240; field.rows = 2; field.required = true;
    field.placeholder = 'Your message'; field.setAttribute('aria-label', 'Your message');
    field.value = drafts.get(chat.id) || '';
    const submit = el('button', 'btn btn-mint', 'Send');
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
      if (!messages.length) log.append(el('p', 'interaction-sub', 'No messages yet.'));
      for (const msg of messages) {
        const mine = msg.fromId === world.player.id;
        const bubble = el('div', 'interaction-bubble' + (mine ? ' mine' : ''));
        bubble.append(el('b', '', mine ? 'You' : msg.fromName), el('div', '', msg.text));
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
    const incoming = world.trade?.incoming && world.trade.status === 'pending';
    const trade = incoming ? null : world.trade, peers = conversations();
    const view = trade ? 'trade' : chat?.id ? 'chat' : chat?.inbox ? 'inbox' : '';
    const key = [view, trade?.id || chat?.id].join('/');
    const changed = key !== lastKey;
    const peer = view === 'chat' ? peers.find(p => p.id === chat.id) : null;
    if (peer?.newestIncoming != null) read.set(peer.id, peer.newestIncoming);
    const count = peers.filter(unread).length;
    inboxButton.hidden = !!view || peers.length === 0;
    inboxButton.classList.toggle('has-unread', count > 0);
    badge.classList.toggle('show',count>0);
    badge.textContent=String(count);
    inboxButton.setAttribute('aria-label', count ? `Messages · ${count} unread` : 'Messages');
    const own = world.player;
    const signature = JSON.stringify([key, pending?.action,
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
      if (view === 'trade') tradePanel(trade);
      else if (view === 'inbox') inboxPanel(peers);
      if (!changed && focused) card.querySelector(`[data-control="${focused}"]:not(:disabled)`)?.focus({ preventScroll: true });
      if (!changed && view && !overlay.contains(document.activeElement)) card.focus({ preventScroll: true });
    }
    invitation.hidden = !incoming || world.battle?.status === 'active';
    if (!invitation.hidden) {
      const host = view ? card : game;
      if (invitation.parentNode !== host) host.prepend(invitation);
      const text = world.trade.peerName + ' wants to trade.';
      if (inviteText.textContent !== text) inviteText.textContent = text;
      decline.disabled = accept.disabled = !!pending;
    }
    if (changed && view) card.focus({ preventScroll: true });
    if (changed && !view && opener?.isConnected) opener.focus({ preventScroll: true });
    lastKey = key; lastView = signature;
  }
  overlay.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (chat && world.trade?.status !== 'open') closeChat();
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
        notify?.(TinyMistLegacy.copy(snapshot.tradeNotice.message));
      }
      render();
    },
    rejected() { pending = null; render(); },
    write,
    isOpen: () => !overlay.hidden
  };
}
