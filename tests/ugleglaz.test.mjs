import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const requests=[];
const actorCode=readFileSync(new URL('../actors.js',import.meta.url),'utf8');
const actors=vm.runInNewContext(actorCode+'\nAtlasActors',{Image:class {
  complete=true; naturalWidth=1600;
  set src(value){requests.push(value);}
}});
const actor={kind:'mob',name:'Cindereye'};
test('map and encounter resolve the same renamed mob, with compatibility for the old name',()=>{
  assert.equal(actors.groundedKind(actor),'ugleglaz');
  assert.equal(actors.groundedKind({kind:'mob',species:4}),'ugleglaz');
  assert.equal(actors.groundedKind({kind:'mob',name:'Shadow Reaper'}),'ugleglaz');
  assert.equal(actors.groundedKind({kind:'player',name:actor.name}),null);
  assert.equal(actors.nextCreatureMove(actor,'rock'),null);
});
test('uses all angles, four move frames and distinct combat poses',()=>{
  assert.equal(new Set(Array.from({length:8},(_,d)=>actors.selectUgleglazFrame('idle',d,0).key)).size,8);
  assert.deepEqual([.08,.32,.57,.82].map(p=>actors.selectUgleglazFrame('crawl',2,p).key),['m0','m1','m2','m3']);
  assert.equal(actors.selectUgleglazFrame('crawl',6,.5).mirror,true);
  for(const s of ['attack','hit','defend','death','alert']) assert.equal(actors.selectUgleglazFrame(s,7,.8).key,s);
});
test('draws the new battle art from the atlas',()=>{
  let sampled;
  const c={globalAlpha:1,save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},fill(){},drawImage(_img,...args){sampled=args;}};
  actors.draw(c,actor,120,203,198,{state:'death',direction:7,progress:1});
  assert.deepEqual(requests,['assets/ugleglaz-reference.webp?v=ash-1']);
  assert.deepEqual(sampled.slice(0,4),[640,780,255,204]);
});

test('ash drifts upward, shrinks and fades instead of jumping with sprite frames',()=>{
  const early=actors.ugleglazAsh(1.0)[0];
  const later=actors.ugleglazAsh(1.1)[0];
  assert.ok(later.y<early.y);
  assert.ok(later.r<early.r);
  assert.ok(later.alpha<early.alpha);
  assert.equal(actors.ugleglazAsh(0,false,Infinity).length,0);
  assert.equal(actors.ugleglazAsh(0,false,2).length,0);
  assert.deepEqual(actors.ugleglazAsh(0,true),actors.ugleglazAsh(2,true));
});
