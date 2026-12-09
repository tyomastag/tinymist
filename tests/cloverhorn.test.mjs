import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const actors=vm.runInNewContext(`${readFileSync(new URL('../actors.js',import.meta.url),'utf8')}\nAtlasActors`);
test('field ram has a stable species and separate battle sequence',()=>{
  const ram={kind:'mob',species:6};
  assert.equal(actors.groundedKind(ram),'cloverhorn');
  assert.equal(actors.groundedKind({kind:'mob',species:5}),'msharik');
  assert.equal(actors.groundedKind({kind:'mob',species:1}),null);
  assert.deepEqual(['rock','scissors','paper'].map(m=>actors.nextCreatureMove(ram,m)),['scissors','paper','rock']);
  assert.deepEqual(['rock','scissors','paper'].map(m=>actors.creatureCue(ram,m)),['headbutt','feint','brace']);
});
test('ram lowers horns in attack, keeps wool volume in death and short step elevation',()=>{
  const a=actors.cloverPose('attack',.22);
  assert.ok(a.tilt>0 && a.reach<0);
  assert.ok(actors.cloverPose('attack',.56).reach>3);
  assert.ok(actors.cloverPose('death',1).h>.62);
  for (let k=0;k<=20;k++) assert.ok(actors.cloverPose('crawl',k/20).lift<=2.1);
});
