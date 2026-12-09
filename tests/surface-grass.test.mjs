import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../terrain.js', import.meta.url), 'utf8');
const terrain = vm.runInNewContext(`${source}\nTinymistTerrain`);

test('placed earth grows visibly in three minutes, without changing its material', () => {
  const tile = {elev: 2, terrain: {placed: ['earth'], earthSince: 1000}};
  assert.equal(terrain.grassGrowth(tile, 1000), 0);
  assert.equal(terrain.grassGrowth(tile, 91000), 0.5);
  assert.equal(terrain.grassGrowth(tile, 181000), 1);
  assert.equal(terrain.layerAt(tile, 0, ()=>0).id, 'earth');
  assert.equal(terrain.grassGrowth({...tile, flooded:true}, 181000), 0);
  assert.equal(terrain.grassGrowth({...tile, elev:0}, 181000), 0);
  assert.equal(terrain.grassGrowth({...tile, terrain:{...tile.terrain, placed:['earth','stone']}}, 181000), 0);
  assert.equal(terrain.grassGrowth({...tile, prop:{playerBuilt:true}}, 181000), 0);
});
