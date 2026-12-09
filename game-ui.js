// Shared game controls and item presentation.
const TinymistUI = (() => {
  function element(tag, classes, label) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    if (label != null) node.textContent = label;
    return node;
  }

  function itemCard(item, { choose, selected = false } = {}) {
    const card = element(choose ? 'button' : 'span', 'item-icon-box');
    if (!item) {
      card.classList.add('item-empty');
      card.setAttribute('aria-hidden', 'true');
      return card;
    }
    const art = element('span', 'item-art');
    art.innerHTML = item.art || '';
    art.setAttribute('aria-hidden', 'true');
    card.append(art);
    if (item.rank) card.append(element('span', 'rank-badge ' + item.rank, item.rank));
    if (item.count > 0 || item.equipped) {
      const badge = item.equipped ? '✓' : '×' + item.count;
      card.append(element('span', 'item-corner' + (item.equipped ? ' equipped' : ''), badge));
    }
    const label = [item.name, item.slot, item.rank && 'Грейд ' + item.rank,
      item.count > 0 && '×' + item.count, item.equipped && 'Надето'].filter(Boolean).join(' · ');
    card.title = label;
    card.setAttribute('aria-label', label);
    if (choose) {
      card.type = 'button';
      card.addEventListener('click', choose);
      selectItem(card, selected);
    } else card.setAttribute('role', 'img');
    return card;
  }

  function selectItem(card, selected) {
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
  }

  function itemDetail(item, action = item.action) {
    const panel = element('div', 'item-detail comic-card');
    const text = element('div', 'item-detail-text');
    text.append(element('strong', '', item.name + (item.count > 1 ? ' ×' + item.count : '')));
    const meta = [item.slot && 'Слот · ' + item.slot, item.rank && 'Грейд ' + item.rank,
      item.equipped && 'Надето'].filter(Boolean).join('  ·  ');
    if (meta) text.append(element('p', 'item-meta', meta));
    if (item.description) text.append(element('p', '', item.description));
    panel.append(itemCard(item), text);
    if (action) {
      const control = element('button', 'btn btn-mint', action.name);
      control.type = 'button';
      control.addEventListener('click', action.run);
      panel.append(control);
    }
    return panel;
  }

  let itemDialog;
  function showItemDetails(item, openBag) {
    if (!itemDialog) {
      itemDialog = element('dialog', 'item-dialog comic-card');
      itemDialog.setAttribute('aria-label', 'Предмет');
      itemDialog.addEventListener('keydown', event => event.stopPropagation());
      itemDialog.addEventListener('click', event => {
        if (event.target !== itemDialog) return;
        const rect = itemDialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) itemDialog.close();
      });
      document.getElementById('game').append(itemDialog);
    }
    const head = element('header', 'item-dialog-head');
    const close = element('button', 'close-x', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'Закрыть сведения о предмете');
    close.onclick = closeItemDetails;
    head.append(element('h2', '', 'Предмет'), close);
    const action = openBag && { name: 'Открыть в сумке', run() { closeItemDetails(); openBag(item.id); } };
    itemDialog.replaceChildren(head, itemDetail(item, action));
    itemDialog.showModal();
  }

  function closeItemDetails() { if (itemDialog?.open) itemDialog.close(); }

  function tabs(label, options, selected, change) {
    const group = element('div', 'tabs');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    for (const [id, name] of options) {
      const tab = element('button', 'tab-btn' + (selected === id ? ' active' : ''), name);
      tab.type = 'button';
      tab.setAttribute('aria-pressed', String(selected === id));
      tab.addEventListener('click', () => change(id));
      group.append(tab);
    }
    return group;
  }

  return { itemCard, selectItem, itemDetail, showItemDetails, closeItemDetails, tabs };
})();
