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

test('preserves the mummy has a distinct identity and does not replace the guard',()=>{
  const actor={kind:'mob',name:'Shroudwight'};
  assert.equal(actors.groundedKind(actor),'shelesten');
  assert.ok(actors.isShelesten({kind:'mob',species:7}));
  assert.ok(!actors.isShelesten({kind:'mob',species:0}));
  assert.equal(actors.nextCreatureMove(actor,'rock'),null);
  assert.match(src('dark_fantasy_vector_rpg_mmo.html'),/species:7, name: 'Shroudwight', aggro:false, color:'#d7c6a5', drop:'bone'/);
});
test('loads the reference sprite for all directions and distinct ribbon combat actions',()=>{
  let frame;
  const c={globalAlpha:1,save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},fill(){},drawImage(_img,...args){frame=args.slice(0,2).join(',');}};
  const a={kind:'mob',species:7};
  const draw=(state,direction,progress)=>{actors.draw(c,a,120,203,198,{state,direction,progress});return frame;};
  assert.equal(new Set(Array.from({length:8},(_,d)=>draw('idle',d,0))).size,8);
  assert.deepEqual([.08,.32,.57,.82].map(p=>draw('crawl',2,p)),['0,520','330,520','660,520','990,520']);
  assert.deepEqual(['attack','hit','defend','death','alert'].map(s=>draw(s,7,.8)),['1320,520','0,780','330,780','660,780','990,780']);
  assert.deepEqual(images,['assets/shelesten-reference.webp']);
});
