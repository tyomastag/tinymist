import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const game = read('dark_fantasy_vector_rpg_mmo.html');
const section = (start, end) => game.slice(game.indexOf(start), game.indexOf(end, game.indexOf(start)));
const fn = name => section('function ' + name + '(', '\n      }') + '\n}';
const terrain = runInNewContext(read('terrain.js') + '\nTinymistTerrain');
const hash = runInNewContext(fn('hash2D') + '\nhash2D');
const tile = (x, y, dug = 0) => ({ x, y, biome: { water: false }, elev: 2 - dug, terrain: { dug, placed: [] } });
const layer = (t, offset = 0) => terrain.layerAt(t, offset, hash);

test('natural pockets span neighboring columns and pairs of layers at the correct tool tier', () => {
  for (const [depth, tier, ores] of [[2, 1, ['coal', 'raw_iron']], [6, 1, ['coal', 'raw_iron']],
    [8, 2, ['crystal', 'raw_iron']], [18, 3, ['crystal', 'raw_iron', 'obsidian']]]) {
    const counts = {};
    for (let x = -24; x < 24; x++) for (let y = -24; y < 24; y++) {
      const current = tile(x, y, depth);
      const rock = layer(current);
      counts[rock.id] = (counts[rock.id] || 0) + 1;
      assert.equal(rock.tier, tier);
      assert.deepEqual(layer(current, 1), rock);
      assert.deepEqual(layer(tile(x, y), depth), rock);
      if (rock.id === 'stone' || rock.id === 'obsidian') continue;
      assert.ok([[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) =>
        layer(tile(x + dx, y + dy, depth)).id === rock.id));
    }
    for (const id of ores) assert.ok(counts[id] > 100, id);
    if (depth < 18) assert.ok(counts.stone > 1000);
  }
});

test('traces match mineable rock and disappear under construction or water', () => {
  const t = tile(1, 8);
  assert.equal(terrain.trace(t, hash), 'raw_iron');
  assert.equal(layer(t, 2).id, 'raw_iron');
  for (const change of [{ flooded: true }, { prop: {} }, { caveDepth: 1 }, { slope: {} }, { liquid: {} }])
    assert.equal(terrain.trace({ ...t, ...change }, hash), null);
  assert.equal(terrain.trace(tile(-1, 8, 50), hash), null);
  t.terrain.placed.push('iron', 'raw_iron');
  assert.equal(terrain.trace(t, hash), null);
  assert.deepEqual({ ...layer(t) }, { id: 'raw_iron', tier: 0 });
  assert.deepEqual({ ...layer(t, 1) }, { id: 'iron', tier: 0 });
  assert.equal(layer(t, 4).id, 'raw_iron');
});

test('the south road leads from a stone pick through smelting to an iron pick', () => {
  const player = { hp: 12, ownedEquip: [], equipped: {}, resources: { wood: 6, stone: 2 }, items: {} };
  const { craftItem, breakBlock, unlockedRecipes } = runInNewContext([
    ...['field-catalog.js', 'field-supplies.js', 'buckets.js', 'village.js'].map(read),
    section('const RESOURCES =', 'const PROP_INFO ='),
    section('const RECIPES =', 'function getRecipe('),
    ...['getRecipe', 'canAfford', 'craftItem', 'notifyCraft', 'checkRecipeUnlocks', 'addResource',
      'getPlayerToolTier', 'breakBlock', 'editColumn'].map(fn),
    'checkRecipeUnlocks(true); ({ craftItem, breakBlock, unlockedRecipes })'
  ].join('\n'), {
    player, TinymistTerrain: terrain, hash2D: hash, online: null, bench: {}, pinnedRecipe: null,
    discoveredResources: new Set(['wood', 'stone']), unlockedRecipes: new Set(), hasNewBlueprint: false,
    mayEditTerrain: () => true, getPlayerStats: () => ({ maxHp: 14 }), finishTerrainAction() {},
    grantXP() {}, showToast() {}, saveWorld() {}, updateTopHUD() {}, renderDrawerContent() {}
  });
  const shaft = tile(-1, 8);
  breakBlock(shaft);
  breakBlock(shaft);
  breakBlock(shaft);
  assert.equal(shaft.terrain.dug, 2, 'bare hands stop before coal');
  craftItem('pick_stone');
  for (let i = 0; i < 4; i++) breakBlock(shaft);
  assert.equal(player.resources.coal, 2);
  assert.equal(player.resources.raw_iron, 2);
  assert.ok(unlockedRecipes.has('smelt_iron'));
  craftItem('smelt_iron');
  craftItem('smelt_iron');
  assert.equal(player.resources.iron, 3);
  assert.equal(player.resources.coal, 1);
  assert.equal(player.resources.raw_iron, 0);
  assert.ok(unlockedRecipes.has('pick_iron'));
  craftItem('pick_iron');
  assert.equal(player.equipped.tool, 'pick_iron');
  assert.equal(player.resources.iron, 0);
  assert.equal(player.resources.coal, 0);
  craftItem('charcoal');
  assert.equal(player.resources.coal, 1);
  assert.equal(player.resources.wood, 0);
  assert.deepEqual(player.items, {});
});
