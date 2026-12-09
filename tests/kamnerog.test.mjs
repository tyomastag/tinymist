import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const frames=vm.runInNewContext(source('actors.js')+'\nAtlasActors');
test('mountain guard has a distinct identity and a neutral spawn',()=>{
  assert.equal(frames.groundedKind({kind:'mob',species:8}),'kamnerog');
  assert.equal(frames.groundedKind({kind:'mob',name:'Камнерог'}),'kamnerog');
  assert.equal(frames.groundedKind({kind:'mob',species:6}),'cloverhorn');
  assert.match(source('dark_fantasy_vector_rpg_mmo.html'),/species:8, name:'Камнерог', aggro:false/);
});
test('uses all angles, four attack stages, the rush and a five-frame fall',()=>{
  const keys=(state,ps)=>ps.map(p=>frames.kamnerogFrame(state,7,p).key);
  assert.equal(new Set(Array.from({length:8},(_,d)=>frames.kamnerogFrame('idle',d,0).key)).size,8);
  assert.deepEqual(keys('attack',[.1,.3,.6,.85]),['a0','a1','a2','a3']);
  assert.deepEqual(keys('death',[.08,.24,.43,.63,1]),['d0','d1','d2','d3','d4']);
  assert.deepEqual(keys('feint',[.6]),['rush']);
  assert.equal(frames.kamnerogFrame('attack',7,.6).mirror,true);
});
