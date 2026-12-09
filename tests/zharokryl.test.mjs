import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const src = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
const images=[];
const actors=vm.runInNewContext(src('actors.js')+'\nAtlasActors',{Image:class {
  complete=true; naturalWidth=1700;
  set src(path){images.push(path);}
}});

test('preserves the guard species and maps old and new names in live snapshots',()=>{
  const actor={kind:'mob',name:'Жарокрыл'};
  assert.equal(actors.groundedKind(actor),'zharokryl');
  assert.ok(actors.isZharokryl({kind:'mob',species:0}));
  assert.ok(actors.isZharokryl({kind:'mob',name:'Пепельный страж'}));
  assert.equal(actors.nextCreatureMove(actor,'rock'),null);
  assert.match(src('dark_fantasy_vector_rpg_mmo.html'),/species:0, name: 'Жарокрыл', aggro: true, color: '#e26a3d', drop: 'coal'/);
});
test('loads the reference sprite for all directions, motion and each combat action',()=>{
  let frame;
  const c={globalAlpha:1,save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},fill(){},drawImage(_img,...args){frame=args.slice(0,2).join(',');}};
  const a={kind:'mob',species:0};
  const draw=(state,direction,progress)=>{actors.draw(c,a,120,203,198,{state,direction,progress});return frame;};
  assert.equal(new Set(Array.from({length:8},(_,d)=>draw('idle',d,0))).size,8);
  assert.deepEqual([.08,.32,.57,.82].map(p=>draw('crawl',2,p)),['0,520','340,520','680,520','1020,520']);
  assert.deepEqual(['attack','hit','defend','death','alert'].map(s=>draw(s,7,.8)),['1360,520','0,780','340,780','680,780','1020,780']);
  assert.deepEqual(images,['assets/zharokryl-reference.webp']);
});
