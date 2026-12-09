import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../village.js', import.meta.url), 'utf8');
const village = vm.runInNewContext(`${source}\nTinymistVillage`);

test('terrain-only apron extends four cells from every wall, with a road past each gate', () => {
  for (const [x, y] of [[8,7],[-8,-7],[6,2],[4,-7],[10,0],[-10,0],[0,9],[0,-9]]) {
    assert.equal(village.terrainProtected(x, y), true, `${x},${y}`);
    assert.equal(village.contains(x, y), false, 'no extension of PvP safe zone');
  }
  for (const [x, y] of [[9,1],[9,7],[1,8],[8,-8],[11,0],[0,-10]]) {
    assert.equal(village.terrainProtected(x, y), false, `${x},${y}`);
    assert.equal(village.gateRoad(x, y), false);
  }
  for (const [x, y] of [[-5,0],[10,0],[0,-8],[0,9]]) {
    assert.equal(village.gateRoad(x, y), true);
    assert.equal(village.outskirts(x, y), 'bank');
  }
  assert.equal(village.outskirts(3, 6), 'pond');
  assert.equal(village.outskirts(-2, 5), 'pine');
});
