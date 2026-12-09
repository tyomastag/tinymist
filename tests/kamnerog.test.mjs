import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const frames=vm.runInNewContext(source('actors.js')+'\nAtlasActors');
test('mountain guard has a distinct identity and a neutral spawn',()=>{
  assert.equal(frames.groundedKind({kind:'mob',species:8}),'kamnerog');
  assert.equal(frames.groundedKind({kind:'mob',name:'Stonehorn'}),'kamnerog');
  assert.equal(frames.groundedKind({kind:'mob',species:6}),'cloverhorn');
  assert.match(source('dark_fantasy_vector_rpg_mmo.html'),/species:8, name:'Stonehorn', aggro:false/);
});
test('uses all angles, four attack stages, the rush and a five-frame fall',()=>{
  const keys=(state,ps)=>ps.map(p=>frames.kamnerogFrame(state,7,p).key);
  assert.equal(new Set(Array.from({length:8},(_,d)=>frames.kamnerogFrame('idle',d,0).key)).size,8);
  assert.deepEqual(keys('attack',[.1,.3,.6,.85]),['a0','a1','a2','a3']);
  assert.deepEqual(keys('death',[.08,.24,.43,.63,1]),['d0','d1','d2','d3','d4']);
  assert.deepEqual(keys('feint',[.6]),['rush']);
  assert.equal(frames.kamnerogFrame('attack',7,.6).mirror,true);
});

test('battle portraits use one idle pose and stable horn scale, not total crop size',()=>{
  const crops=[];
  const image=class { complete=true; naturalWidth=1500; };
  const ctx={globalAlpha:1,save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},fill(){},
    drawImage(...args){crops.push(args.slice(1));}};
  const actors=vm.runInNewContext(source('actors.js')+'\nAtlasActors',{Image:image});
  function crop(state,progress) {
    actors.draw(ctx,{kind:'mob',species:8},120,203,198,{state,progress,direction:7,portrait:true});
    return crops.at(-1);
  }
  assert.deepEqual(crop('idle',0),crop('idle',.85));
  const actions=[['idle',0,107],['attack',.1,92],['attack',.3,93],['attack',.6,93],
    ['attack',.85,91],['hit',.4,90],['defend',.4,97],['feint',.4,100],['alert',.6,105]];
  const sizes=actions.map(([state,p,horn])=>{const [,,sw,,dx,,dw]=crop(state,p);
    assert.ok(dw<76 && Math.abs(dx)<76,'frame fits fixed panel');
    return horn * dw / sw;
  });
  assert.ok(Math.max(...sizes)-Math.min(...sizes)<1,'visible horn scale stays consistent');
});
