import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const actors=vm.runInNewContext(`${readFileSync(new URL('../actors.js',import.meta.url),'utf8')}\nAtlasActors`);
test('field ram has a stable species and separate battle sequence',()=>{
  const ram={kind:'mob',species:6};
  assert.equal(actors.groundedKind(ram),'cloverhorn');
  assert.equal(actors.groundedKind({kind:'mob',species:5}),'msharik');
  assert.equal(actors.groundedKind({kind:'mob',species:1}),'shadow');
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
test('reference frames keep exact facing and use the original terminal death pose',()=>{
  const keys=[0,1,2,3,4,5,6,7].map(d=>actors.selectCloverFrame('idle',d,0).key);
  assert.deepEqual(keys,['i0','s1','s2','s3','s4','s5','s6','s7']);
  assert.deepEqual([.08,.32,.57,.82].map(p=>actors.selectCloverFrame('crawl',1,p).key),['m0','m1','m2','m3']);
  assert.equal(actors.selectCloverFrame('crawl',7,.5).mirror,true);
  assert.equal(actors.selectCloverFrame('crawl',4,.5).key,'s4');
  assert.equal(actors.selectCloverFrame('death',7,1).key,'death');
  assert.equal(actors.selectCloverFrame('death',7,1).mirror,false);
});
