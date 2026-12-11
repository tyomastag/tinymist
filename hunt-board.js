const TinymistHunts = (() => {
  const { maxStreak, spoils, preview, trophy } = TinymistRewards;
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function meter(value, max = maxStreak) {
    const row = node('span', 'hunt-meter');
    row.setAttribute('aria-hidden', 'true');
    for (let i = 1; i <= max; i++) row.append(node('i', i <= value ? 'lit' : ''));
    return row;
  }
  function describe(loot, item) {
    return Object.entries(loot).map(([id, n]) => item(id).name + ' ×' + n).join(' · ');
  }
  function prize(streak, item, claim) {
    const wrap = node('section', 'hunt-prize comic-card');
    const title = node('div', 'hunt-title');
    title.append(node('strong', '', 'Hunt streak · ' + streak + '/' + maxStreak), meter(streak));
    wrap.append(title);
    if (!streak) {
      wrap.append(node('p', '', 'Win a hunt for a trophy. Claim your streak reward or risk it for a better one.'));
      const tiers = node('div', 'hunt-tiers');
      for (let i = 1; i <= maxStreak; i++) {
        const tier = node('div', '');
        const [id, count] = Object.entries(spoils[i])[0];
        tier.append(TinymistUI.itemCard({ ...item(id), count }), node('span', '', i + (i === 1 ? ' win' : ' wins')),
          node('small', '', item(id).name));
        tier.title = describe(spoils[i], item);
        tiers.append(tier);
      }
      wrap.append(tiers);
    } else {
      const row = node('div', 'hunt-payout');
      const [id, count] = Object.entries(spoils[streak])[0];
      const label = node('div', '');
      label.append(node('strong', '', describe(spoils[streak], item)));
      const button = node('button', 'btn btn-amber', 'Claim');
      button.type = 'button';
      button.onclick = () => claim(streak);
      row.append(TinymistUI.itemCard({ ...item(id), count }), label, button);
      wrap.append(row);
      wrap.append(node('p', 'hunt-next', streak === maxStreak ? 'Top reward. Claim it to start a new streak.' :
        'Next win · ' + describe(spoils[streak + 1], item)));
    }
    wrap.append(node('p', 'hunt-risk', 'Fleeing or falling costs you the unclaimed reward.'));
    return wrap;
  }
  function previewText(enemy, level, item, amount) {
    const find = preview(enemy, level);
    if (!find) return '';
    const bonus = enemy.caveDepth ? TinymistDelve.bonus(enemy.caveDepth) : null;
    const guaranteed = bonus ? item(bonus.id).name + ' ×' + bonus.count + ' · ' : '';
    const flawless = TinymistRewards.flawlessEligible(enemy, level);
    return guaranteed + `${item(enemy.drop).name} ×${amount} · ${item(trophy(enemy)).name} · ${find.chance}% ${item(find.id).name}` +
      (flawless ? ' (guaranteed if you take no damage)' : '');
  }
  function board({ player, targets, item, claim, track, inspectCache, lootAmount }) {
    const content = document.createDocumentFragment();
    content.append(prize(player.streak, item, claim));
    const header = node('div', 'hunt-title hunt-nearby');
    header.append(node('strong', '', 'Nearby'), node('span', '', 'On explored ground'));
    content.append(header);
    if (!targets.length) content.append(node('p', 'hunt-empty', TinymistCaves.depth(player.y) ? 'Explore more tunnels to pick up a trail.' : 'Follow a road past the walls and explore the mist to find creatures and buried caches.'));
    for (const { mob, tile, distance } of targets) {
      const card = node('article', 'hunt-target comic-card');
      const info = node('div', '');
      const title = node('strong', '', mob ? mob.name + ' · Lv. ' + mob.level : 'Buried cache');
      const label = node('span', '', distance + (distance === 1 ? ' tile' : ' tiles') + ' · ' + tile.biome.name);
      info.append(title, label);
      const button = node('button', 'btn btn-primary', mob ? 'Hunt' : 'Track');
      button.type = 'button';
      if (mob) {
        card.append(TinymistCharacter.portrait(mob));
        info.append(node('p', '', previewText(mob, player.level, item, lootAmount(mob.level, player.level))));
        button.onclick = () => track(mob);
        button.setAttribute('aria-label', 'Hunt ' + mob.name);
      } else {
        const art = node('canvas', 'hunt-cache-art');
        art.width = art.height = 96;
        const c = art.getContext('2d');
        c.scale(2.6, 2.6);
        TinymistSupplies.drawCache(c, 18, 22, .1);
        card.append(art);
        info.append(node('p', '', 'Dig for a supply kit'));
        button.onclick = () => inspectCache(tile);
        button.setAttribute('aria-label', 'Track buried cache');
      }
      card.append(info, button);
      content.append(card);
    }
    return content;
  }
  return { meter, describe, prize, previewText, board };
})();
