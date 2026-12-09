import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const js = vm.createContext({});
vm.runInContext(await readFile(new URL('../peer-motion.js', import.meta.url), 'utf8'), js);
const elev = () => 1;

test('a remote sprite traverses every received tile and keeps its place across identical snapshots', () => {
  const actor = {};
  function receive(x, y, steps) {
    const peer = { x, y, steps };
    js.syncPeerMotion(actor, peer);
    Object.assign(actor, peer);
  }
  receive(0, 0, []);
  const steps = [[1000,0,0,1,0],[1150,1,0,1,1],[1300,1,1,2,1]];
  receive(2, 1, steps);
  js.advancePeerMotion(actor, .1, elev);
  assert.ok(actor.renderX > 0 && actor.renderX < 1);
  assert.equal(actor.renderY, 0);
  receive(2, 1, steps);
  js.advancePeerMotion(actor, .15, elev);
  assert.equal(actor.renderX, 1);
  assert.ok(actor.renderY > 0 && actor.renderY < 1);
  js.advancePeerMotion(actor, 1, elev);
  assert.deepEqual([actor.renderX, actor.renderY], [2, 1]);
  receive(0, 0, []);
  assert.deepEqual([actor.renderX, actor.renderY], [0, 0]);
});
