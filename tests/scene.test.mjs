import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('../scene.js',import.meta.url),'utf8');
const Scene=runInNewContext(source+'\nTinymistScene');

function setup() {
  const layer=()=>({
    width:300, height:150, clears:0,
    getContext() { return this; },
    setTransform(...args) { this.matrix=args; },
    clearRect() { this.clears++; },
    fillRect() { this.clears++; }
  });
  const land=layer(),actors=layer();
  const scene=Scene.create(land,actors);
  const view={width:390,height:844,dpr:3,x:0,y:-11,zoom:1.26,
    tile:{x:0,y:0},path:[],steps:0,level:0,mode:'walk',selection:null,grid:false,roof:true};
  return {scene,view,land,actors};
}

test('landscape and actors have one projection at high density and on resize',()=>{
  const {scene,view,land,actors}=setup();
  assert.equal(scene.frame(view,0),true);
  for (const canvas of [land,actors]) {
    assert.equal(canvas.width,780);
    assert.equal(canvas.height,1688);
    assert.deepEqual(canvas.matrix,[2.52,0,0,2.52,390,844+11*2.52]);
  }
  assert.equal(scene.frame({...view,x:.03},16),false);
  assert.deepEqual(land.matrix,actors.matrix);
  assert.equal(scene.frame({...view,x:.2},32),true);
  assert.deepEqual(land.matrix,actors.matrix);
  assert.equal(scene.frame({...view,width:844,height:390,dpr:1},48),true);
  assert.equal(land.width,844);
  assert.equal(actors.height,390);
  assert.deepEqual(land.matrix,actors.matrix);
});

test('idle terrain refreshes on its own clock and edits bypass the timer',()=>{
  const {scene,view,land,actors}=setup();
  for(let i=0;i<7;i++) assert.equal(scene.frame(view,i*16),i===0);
  assert.equal(land.clears,1);
  assert.equal(actors.clears,7);
  assert.equal(scene.frame(view,100),true);
  scene.invalidate();
  assert.equal(scene.frame(view,101),true);
  assert.equal(scene.frame(view,102),false);
});

test('camera, targeting, path and roof changes immediately redraw the landscape',()=>{
  for (const change of [{x:2},{y:-6},{zoom:1.29},{tile:{x:1,y:0}},{path:[]},{steps:2},
    {mode:'mine'},{selection:{x:1,y:1}},{grid:true},{level:.4},{roof:false}]) {
    const {scene,view}=setup();
    scene.frame(view,0);
    assert.equal(scene.frame({...view,...change},15),true,Object.keys(change)[0]);
  }
});
