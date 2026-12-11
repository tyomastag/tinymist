import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const game = read('dark_fantasy_vector_rpg_mmo.html');
const section = (start,end) => game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)));
const { surface, village, slope, fbm } = runInNewContext([
  ...['village.js','highlands.js','cave-map.js','block-slopes.js'].map(read),
  section('function hash2D(', 'function getSvgIcon('),
  section('const BIOMES =', 'const RESOURCES ='),
  'const isInSettlement = TinymistVillage.contains;',
  section('function naturalSurface(', 'function isTileWater('),
  '({surface:naturalSurface, village:TinymistVillage, slope:TinymistSlopes.slope, fbm:fbm2D})'
].join('\n'), { Math });

test('the north road climbs into snow and the southern bank still takes hand-cut stairs', () => {
  assert.deepEqual([9,10,11,12].map(y => surface(0,-y).elev),[1,2,3,4]);
  assert.equal(surface(0,-12).biome.id,30);
  for (const x of [-1,-2,-3]) {
    const t = surface(x,8);
    assert.equal(t.elev,2);
    assert.equal(t.prop,null);
  }
  assert.equal(surface(3,6).biome.water,true);
});

test('dry land connects to the summits and cave mouths by ordinary cardinal steps', () => {
  const radius = 72, width = radius * 2 + 1;
  const cells = [], biomes = new Set(), cuts = [];
  let same = 0, pairs = 0, cliffs = 0, land = 0, ridges = 0;
  for (let y=-radius; y<=radius; y++) for (let x=-radius; x<=radius; x++) {
    const t = surface(x,y), i = cells.length;
    biomes.add(t.biome.id);
    if (!village.outskirts(x,y) && !village.contains(x,y)) {
      assert.equal(t.biome.water, fbm(x*.075,y*.075,101) < .31);
    }
    const cut = slope(x,y,surface);
    if (cut?.i === 1) cuts.push(i-cut.dx-width*cut.dy);
    // No shortcuts across cave cuts, walls or water.
    if (cut || t.biome.water || village.blocks(t.settlement)) {
      cells.push(null);
      continue;
    }
    cells.push(t);
    land++;
    if (t.elev >= 5) ridges++;
    if (t.elev >= 7) assert.equal(t.biome.id,30);
    for (const other of [x > -radius && cells[i-1],cells[i-width]]) {
      if (!other) continue;
      pairs++;
      if (other.biome.id === t.biome.id) same++;
      if (Math.abs(t.elev-other.elev) > 1) cliffs++;
    }
  }
  const reached = new Set([radius*(width+1)]);
  let climbed = 0, highest = 0;
  for (const i of reached) {
    const t = cells[i];
    if (t.elev >= 5) climbed++;
    highest = Math.max(highest,t.elev);
    for (const j of [i-1,i+1,i-width,i+width]) {
      const other = cells[j];
      if (other && Math.abs(other.x-t.x) <= 1 && Math.abs(other.elev-t.elev) <= 1) reached.add(j);
    }
  }
  assert.equal(highest,9);
  assert.ok(reached.size > .95 * land && climbed > .95 * ridges);
  assert.ok(ridges > .08 * land && cliffs > .003 * pairs);
  assert.ok(cuts.length > 70 && cuts.filter(i=>reached.has(i)).length > .9 * cuts.length);
  assert.equal(biomes.size,32);
  assert.ok(same > .7 * pairs, 'the majority of neighbors share a climate region');
});
