import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = source('dark_fantasy_vector_rpg_mmo.html');
const rules = runInNewContext(source('mob-rewards.js') + '\nTinymistRewards');
const supplies = runInNewContext(['village.js','field-catalog.js','field-supplies.js']
  .map(source).join('\n') + '\nTinymistSupplies');

function gameFunction(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name);
  return html.slice(start, html.indexOf('\n      }', start)) + '\n}';
}

test('regular hunts have a trophy and an optional flawless find but event targets never qualify', () => {
  const drops = ['cinder','wisp','marrow','bloom','cinder','bloom','bloom','wisp','marrow','bloom','wisp','cinder','cinder'];
  for (const [species, id] of drops.entries()) {
    const mob = { kind: 'mob', species, level: 2, hp: 10, maxHp: 10 };
    assert.equal(rules.trophy(mob), id);
    assert.equal(rules.flawlessEligible(mob, 5), true);
    assert.equal(rules.flawlessEligible(mob, 6), false);
    assert.equal(rules.flawlessEligible({ ...mob, hp: 9 }, 2), false);
    assert.equal(rules.flawlessEligible({ ...mob, level: 1 }, 1), false);
    for (const event of [{ archAmbush: true }, { id: 'mob:1000001:2' }, { kind: 'shadow' }]) {
      assert.equal(rules.trophy({ ...mob, ...event }), null);
      assert.equal(rules.flawlessEligible({ ...mob, ...event }, 2), false);
    }
  }
});

test('solo win and draw charge Focus, damage breaks flawless, Mend and Burst keep the next move', () => {
  const player = { hp: 6, equipped: { armor: 'arm_briar', weapon: 'wep_ember' }, items: {} };
  const combat = { active: true, enemy: { hp: 20 }, flawless: true, focus: 0, round: 1, nextEnemyMove: 'rock', log: [] };
  const resolve = runInNewContext(gameFunction('resolveLocalRound') + '\nresolveLocalRound', {
    player, combat, TinymistRewards: rules, roundTimeMs: 10000,
    RPS_NAMES: { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' },
    RPS_COUNTER: { rock: 'paper', paper: 'scissors', scissors: 'rock' },
    getPlayerStats: () => ({ maxHp: 20, str: 8 }), localStrike: () => 3,
    AtlasActors: { nextCreatureMove: () => 'rock' }, renderCombatUI() {}, updateTopHUD() {}
  });
  resolve('burst');
  assert.equal(combat.round, 1, 'cannot use uncharged Burst');
  resolve('paper');
  resolve('rock');
  assert.equal(combat.focus, 2);
  assert.equal(combat.flawless, true);
  combat.revealedMove = 'rock';
  resolve('burst');
  assert.deepEqual([combat.focus, combat.enemy.hp, combat.revealedMove], [0, 6, 'rock']);
  resolve('scissors');
  assert.equal(combat.flawless, false);
  assert.equal(combat.focus, 0);
  resolve('rock');
  resolve('rock');
  resolve('mend');
  assert.deepEqual([combat.focus, player.hp, combat.flawless], [0, 12, false]);
});

test('solo claims pay the displayed tier only once and cannot interrupt a hunt', () => {
  const player = { streak: 4 };
  const received = {};
  const ctx = {
    player, online: null, activeDrawer: null, visibleBattle: { result: null },
    TinymistRewards: rules, TinymistHunts: { describe() {} },
    addResource(id, n) { received[id] = (received[id] || 0) + n; },
    describeItem() {}, showToast() {}, saveWorld() {}, updateTopHUD() {}
  };
  const claim = runInNewContext(gameFunction('claimSpoils') + '\nclaimSpoils', ctx);
  claim(4);
  ctx.visibleBattle = null;
  claim(3);
  assert.deepEqual(received, {});
  claim(4);
  claim(4);
  assert.equal(player.streak, 0);
  assert.deepEqual(received, { heart: 1, crystal: 2, essence: 2 });
});

test('cache locations agree with SQL, exclude structures and cannot be reopened by filling a hole', () => {
  const hash = runInNewContext(gameFunction('hash2D') + '\nhash2D');
  const tile = { x: 1325, y: 1324, elev: 3 };
  assert.ok(supplies.buried(tile, hash));
  for (const change of [{ x: 1324 }, { elev: 0 }, { prop: { type: 'pine' } },
    { terrain: { placed: ['earth'] } }, { terrain: { dug: 1 } }]) {
    assert.equal(supplies.buried({ ...tile, ...change }, hash), false);
  }
  assert.equal(supplies.buried({ x: 0, y: 9, elev: 1 }, () => 0), false);
});

test('alchemy kits unpack directly into matching solo and shared consumables', () => {
  const sql = source('supabase/migrations/20261211210858_supply_caches.sql');
  const player = { items: { pot_small: 1 } };
  const unpack = runInNewContext(gameFunction('unpackKit') + '\nunpackKit', { player });
  for (const kit of supplies.kits) {
    const [, cost, contents] = sql.match(new RegExp("'" + kit.id + "',\\s*'([^']+)',\\s*'([^']+)'"));
    assert.deepEqual({ ...kit.cost }, JSON.parse(cost));
    assert.deepEqual({ ...kit.contents }, JSON.parse(contents));
    assert.match(supplies.icon(kit.id, 32), /^<svg/);
    unpack(kit);
  }
  assert.deepEqual(player.items, { pot_small: 3, scr_sight: 2, scr_ash: 2, pot_large: 1, scr_shadow: 1, scr_return: 1 });
});

test('exploring outside Duskwatch populates new regions and preserves wounded patrols', () => {
  const player = { x: 0, y: 0 };
  const mobs = [];
  const spawn = runInNewContext(gameFunction('populateFrontier') + '\npopulateFrontier', {
    player, mobs, tileKey: (x, y) => [x,y].join(','),
    spawnSingleMob(x, y, radius, gap, defeated, region) { mobs.push({ x, y, region, hp: 10, maxHp: 10 }); }
  });
  spawn();
  assert.equal(mobs.length, 0);
  player.x = 34;
  spawn();
  assert.ok(mobs.length);
  spawn();
  assert.equal(new Set(mobs.map(m => m.region)).size, mobs.length);
  const wounded = mobs[0];
  wounded.hp = 5;
  player.x = 0;
  spawn();
  assert.deepEqual(mobs, [wounded]);
});
