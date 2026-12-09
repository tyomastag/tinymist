import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const actors = vm.runInNewContext(`${readFileSync(new URL('../actors.js', import.meta.url), 'utf8')}\nAtlasActors`);

test('Mossling uses stable species identity and all eight camera directions', () => {
  assert.equal(actors.isMsharik({kind:'mob',species:5}), true);
  assert.equal(actors.isMsharik({kind:'mob',name:'Mossling'}), true);
  assert.equal(actors.isMsharik({kind:'mob',species:1,drop:'herb'}), false);
  assert.deepEqual([[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]].map(([x,y])=>actors.msharikDirection(x,y)), [0,1,2,3,4,5,6,7]);
  assert.equal(actors.msharikDirection(0,0,6),6);
});
test('all poses keep the body planted; death settles instead of bobbing', () => {
  for (const pose of ['idle','crawl','alert','attack','hit','defend','death']) {
    for (const p of [0,.25,.5,1]) {
      const f=actors.msharikPose(pose,p);
      assert.equal(f.ground,60);
      assert.ok(f.width>0 && f.height>0);
    }
  }
  const finalFrame=actors.msharikPose('death',1);
  assert.ok(finalFrame.height>=.70 && finalFrame.height<.90, 'the puddle retains a raised body');
  assert.equal(finalFrame.melt,1);
  assert.equal(actors.msharikPose('death',0).melt,0);
});
