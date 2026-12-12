import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { recipes, resources, icon } = vm.runInNewContext(source('field-catalog.js') + '\nTinymistField');
const rewards = vm.runInNewContext(source('mob-rewards.js') + '\nTinymistRewards');

test('all bag items, blueprints and empty gear slots have distinct art at phone size', () => {
  const html = source('dark_fantasy_vector_rpg_mmo.html');
  const section = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)));
  const { keys, draw } = vm.runInNewContext([
    ...['item-art.js', 'field-catalog.js', 'field-supplies.js', 'fluid-view.js', 'buckets.js'].map(source),
    section('function getSvgIcon(', 'const BIOMES ='),
    section('const RESOURCES =', 'const PROP_INFO ='),
    section('const RECIPES =', 'function getRecipe('),
    section('const equipmentSlots =', 'function profileState('),
    `({ keys: [...Object.keys(RESOURCES), ...RECIPES.map(r => r.icon),
        ...Object.keys(TinymistBuckets.full), ...equipmentSlots.map(([id]) => 'slot_' + id)],
      draw: getSvgIcon })`
  ].join('\n'));
  const rendered = new Map();
  for (const id of keys) {
    const svg = draw(id, 24);
    assert.match(svg, /^<svg width="24" height="24".*<\/svg>$/s, id);
    assert.doesNotMatch(svg, /NaN|undefined/, id);
    assert.ok(!rendered.has(svg), `${id} shares artwork with ${rendered.get(svg)}`);
    rendered.set(svg, id);
  }
});

test('solo and shared equipment have identical costs, slots, stats and digging depths', () => {
  const sql = source('supabase/migrations/20261211210624_field_equipment.sql');
  const row = /\('([^']+)',\s*'([^']+)',\s*'([^']+)',\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+),\s*(\d+)\)/g;
  const server = new Map();
  for (const [, id, slot, cost, amount, str, spd, def, tier] of sql.matchAll(row)) {
    server.set(id, [slot, JSON.parse(cost), +amount, +str, +spd, +def, +tier]);
  }
  assert.equal(server.size, recipes.length);
  for (const { id, slot, cost, bonus, toolTier } of recipes) {
    assert.deepEqual(server.get(id), [slot, { ...cost }, 1,
      bonus.str || 0, bonus.spd || 0, bonus.def || 0, toolTier], id);
    assert.equal(slot === 'tool', toolTier > 0);
  }
});

test('every trophy has competing uses and every field item has its own icon', () => {
  const materials = new Set(['stone', 'wood', 'herb', 'bone', 'clay', 'iron', 'coal',
    'crystal', 'obsidian', 'essence', ...Object.keys(resources)]);
  const ids = [...Object.keys(resources), ...recipes.map(r => r.icon)];
  const art = ids.map(id => icon(id, 28));
  assert.equal(new Set(art).size, ids.length);
  for (const svg of art) assert.match(svg, /^<svg width="28" height="28"[^>]*>[\s\S]*<path [\s\S]*<\/svg>$/);
  assert.equal(icon('stone'), null);
  for (const resource of Object.keys(resources)) {
    const uses = new Set(recipes.filter(r => r.cost[resource]).map(r => r.slot));
    assert.ok(uses.size >= 2, resource);
  }
  for (const recipe of recipes) {
    for (const [ingredient, amount] of Object.entries(recipe.cost)) {
      assert.ok(materials.has(ingredient), ingredient);
      assert.ok(Number.isInteger(amount) && amount > 0, recipe.id);
    }
    assert.ok(recipe.unlock.every(id => recipe.cost[id]), recipe.id);
    assert.equal(recipe.icon, recipe.id);
  }
});

test('a first Mossling kill unlocks a craftable Focus charm, and trophy gear stacks', () => {
  const trophy = rewards.trophy({ kind: 'mob', species: 5 });
  const charm = recipes.find(r => r.id === 'art_spark');
  assert.deepEqual([...charm.unlock], [trophy]);
  assert.deepEqual({ ...charm.cost }, { [trophy]: 1, herb: 1 });
  assert.equal(rewards.powers({ [charm.slot]: charm.id }, 4).start, 1);
  const equipped = {};
  for (const id of ['wep_ember', 'arm_briar', 'art_echo']) {
    equipped[recipes.find(r => r.id === id).slot] = id;
  }
  const base = rewards.powers({}, 10);
  const boosted = rewards.powers(equipped, 10);
  assert.deepEqual([boosted.start, boosted.burst - base.burst, boosted.mend - base.mend], [1, 6, 6]);
});
