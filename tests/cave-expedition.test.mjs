import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const game = read('dark_fantasy_vector_rpg_mmo.html');
const rules = ['village.js','cave-map.js','block-slopes.js','cave-expedition.js','terrain-window.js','mob-pursuit.js','mob-rewards.js','hunt-board.js']
  .map(read).join('\n');
const { delve, pursuit, preview, view } = runInNewContext(rules +
  '\n({delve: TinymistDelve, view:TinymistWindow, pursuit: TinymistMob.pursuit, preview: TinymistHunts.previewText})');
const { stride } = delve;

function world() {
  const tiles = new Map();
  return function getTile(x,y) {
    const key = x + ',' + y;
    if (!tiles.has(key)) {
      const t=delve.depth(y) ? delve.tile(x,y,.5) : {x,y,elev:1,biome:{},discovered:true};
      tiles.set(key,delve.shape(t,()=>({elev:1})));
    }
    return tiles.get(key);
  };
}

function navigation(getTile) {
  const sources = ['isWalkable','canStep','walkingStep','findPath8'].map(name => {
    const index = game.indexOf('function '+name+'(');
    return game.slice(index,game.indexOf('\n      }',index))+'\n}';
  });
  const DIRS_8 = [-1,0,1].flatMap(dx=>[-1,0,1].map(dy=>({dx,dy,cost:Math.hypot(dx,dy)}))).filter(d=>d.cost);
  return runInNewContext(rules+'\n'+sources.join('\n')+'\n({step:walkingStep,path:findPath8})',
    {getTile,delve,DIRS_8,localY:delve.localY,isLiquid:t=>t.flooded,getMobAt:()=>null,getShadowAt:()=>null,
      tileKey:(x,y)=>x+','+y});
}

test('normal movement and pathfinding traverse each block, reversing without a portal action',()=>{
  for (const [x,y,dx,dy,heights] of [[10,0,1,0,[1,0,-1,-2,-3]],[0,9,0,1,[1,0,-1,-2,-3]],
                                   [11,stride+12,1,0,[-3,-4,-5,-6]]]) {
    const get=world(), {step,path}=navigation(get);
    const start=get(x,y);
    start.discovered=true;
    delve.survey(get(x+dx,y+dy),get,t=>t.discovered=true);
    let at=start;
    for (let i=0;i<heights.length;i++) {
      if (i) at=step(at,dx,dy);
      assert.equal(at.x,x+i*dx);
      assert.equal(delve.localY(at.y),delve.localY(y)+i*dy);
      assert.equal(at.elev,heights[i]);
    }
    assert.equal(delve.depth(at.y),delve.depth(y)+1);
    assert.ok(delve.landing(at,get));
    assert.deepEqual(Array.from(path(x,y,at.x,at.y),p=>get(p.x,p.y).elev),heights.slice(1));
    for (let i=1;i<heights.length;i++) at=step(at,-dx,-dy);
    assert.equal(at,start);
  }
});

test('the east road bends around an old trench and preserves its depth',()=>{
  const get=world(), {path,step}=navigation(get);
  const trench=get(13,0);
  Object.assign(trench,{elev:-1,terrain:{baseElev:1,dug:2,placed:[]}});
  delve.shape(trench,()=>({elev:1}));
  const start=get(11,0), fork=get(12,0);
  delve.survey(start,get,t=>t.discovered=true);
  const bottom=delve.openings(start,get);
  assert.equal(bottom.length,1);
  assert.equal(bottom[0],get(12,stride-2));
  assert.deepEqual(Array.from(path(10,0,12,stride-2),p=>[p.x,p.y]),[[11,0],[12,0],[12,-1],[12,stride-2]]);
  assert.equal(step(bottom[0],0,1),get(12,-1));
  assert.equal(step(get(12,-1),0,1),fork);
  assert.equal(delve.lip(get(12,-1),get),get(10,0));
  assert.equal(step(fork,1,0),trench);
  assert.equal(trench.elev,-1);
});

test('a hand-cut staircase exposes an adjacent tunnel. Sealing the cut removes it from the route',()=>{
  const get=world(), {step,path}=navigation(get);
  const stair=[get(0,8),get(-1,8),get(-2,8),get(-3,8)];
  // Only the road reaches the upper end of this staircase.
  get(-1,7).elev=get(-1,9).elev=2;
  stair.slice(1).forEach((t,i)=>{
    t.elev=-i || 0;
    t.terrain={baseElev:2,dug:i+2,placed:[]};
  });
  const cut=stair[3];
  delve.survey(cut,get,t=>t.discovered=true);
  const end=get(-4,stride+8);
  assert.equal(step(cut,-1,0),end);
  assert.equal(step(end,1,0),cut);
  assert.equal(delve.lip(cut,get),stair[0]);
  assert.deepEqual(Array.from(path(end.x,end.y,0,8),p=>get(p.x,p.y).elev),[-2,-1,0,1]);
  const frame=view.frame({player:{x:-4,y:stride+8,renderX:-4,renderY:8},lookup:get,roof:true,
    level:1,x0:-5,x1:2,y0:7,y1:9});
  for (const t of [...stair,end]) assert.ok(frame.solid.has(t));
  for (const status of [{flooded:true},{prop:{type:'barrier'}},{terrain:{dug:4,placed:['earth']}}]) {
    const blocked={...cut,...status};
    assert.equal(delve.cut(blocked),false);
    assert.equal(step(blocked,-1,0),null);
  }
  assert.equal(delve.cut({...cut,x:0}),false);
  assert.equal(step({...cut,elev:-1},-1,0),null);
  const extension=get(-4,8);
  Object.assign(extension,{elev:-2,terrain:{baseElev:2,dug:4,placed:[]}});
  assert.equal(step(cut,-1,0),extension);
  assert.notEqual(step(end,1,0),cut);
  assert.ok(!delve.exits(end,get).includes(cut));
});

test('a miner can select all four walls at foot level and the entire exposed north face',()=>{
  const get=world(), hero=get(2,21);
  Object.assign(hero,{elev:-4,terrain:{baseElev:4,dug:8,placed:[]}});
  const offset=t=>t.elev*12;
  const x=2.5*48, y=21.5*44-offset(hero);
  const walls=view.pitWalls(hero,get,offset,48,44);
  assert.equal(walls.length,4);
  for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
    assert.equal(view.wallAt(walls,x+dx*48,y+dy*44),get(2+dx,21+dy));
  }
  assert.equal(view.wallAt(walls,x,y),undefined);
  assert.equal(view.wallAt(walls,x,y-85),get(2,20));
  assert.equal(view.wallAt(walls,x-48,y-44),undefined);
  assert.equal(delve.pitStep(hero,get(3,22)),null);
  assert.equal(view.pitWalls(get(3,21),get,offset,48,44).length,0);
  for (const props of [{slope:{}},{flooded:true},{biome:{water:true}},{liquid:{kind:'lava'}}]) {
    assert.equal(delve.pitStep(hero,{...get(3,21),...props}),null);
  }
  assert.equal(delve.pitStep({...hero,x:9,y:2},get(8,2)),null);
});

test('digging out of an eight-block shaft leaves the cave mouth usable and makes one-block steps',()=>{
  const get=world(), {step}=navigation(get), offset=t=>t.elev*12;
  let hero=get(2,21);
  Object.assign(hero,{elev:-4,terrain:{baseElev:4,dug:8,placed:[]}});
  for (const [x,base,count] of [[3,3,6],[4,3,5],[5,2,3],[6,2,2],[7,1,0]]) {
    const side=get(x,21);
    side.elev=base;
    if (x===5) {
      delve.survey(hero,get,t=>t.discovered=true);
      assert.equal(step(hero,1,0),get(x,21+stride));
      const walls=view.pitWalls(hero,get,offset,48,44);
      const caveY=21.5*44+36;
      assert.equal(view.wallAt(walls,(x+.5)*48,caveY),undefined);
      assert.equal(view.wallAt(walls,(x+1)*48,caveY),side);
      assert.equal(view.wallAt(walls,(x+1.5)*48,caveY),undefined);
    }
    for (let left=count;left>0;left--) {
      assert.notEqual(step(hero,1,0),side);
      const plan=delve.pitStep(hero,side);
      assert.equal(plan.remaining,left);
      assert.equal(plan.goal,hero.elev+1);
      side.elev--;
      side.terrain={baseElev:base,dug:base-side.elev,placed:[]};
    }
    assert.equal(delve.pitStep(hero,side).remaining,0);
    assert.ok(!view.pitWalls(hero,get,offset,48,44).some(w=>w.t===side));
    hero=step(hero,1,0);
    assert.equal(hero,side);
    assert.equal(hero.elev,x-6);
  }
  assert.equal(hero.elev,1);
});

test('a previously explored deep slope stays below intact ground',()=>{
  const get=world();
  delve.survey(get(12,stride+12),get,t=>t.discovered=true);
  const frame=view.frame({player:{x:12,y:12,renderX:12,renderY:12},lookup:get,roof:true,
    level:0,x0:10,x1:16,y0:10,y1:14});
  assert.ok(frame.items.every(({t})=>!t.caveDepth));
});

test('the automatic cutaway preserves height edits and exposes the lower floor before crossing',()=>{
  const get=world(),t=get(13,0);
  delve.survey(t,get,n=>n.discovered=true);
  const frame=view.frame({player:{x:13,y:0,renderX:13,renderY:0},lookup:get,roof:true,
    level:view.depthAt(t),x0:10,x1:16,y0:-1,y1:1});
  assert.ok(frame.solid.has(t));
  assert.ok(frame.solid.has(get(14,stride)));
  const upper=frame.items.find(({t})=>t===get(16,0));
  assert.ok(upper.alpha>0 && upper.alpha<.5);
  const edited={...t,elev:3,terrain:{baseElev:1,dug:0,placed:['stone','stone']}};
  delve.shape(edited,()=>({elev:1}));
  assert.equal(edited.elev,3);
  assert.equal(edited.slope,null);
  assert.equal(delve.shape({...get(13,stride),elev:1},()=>({elev:1})).elev,-3);
});

test('lantern light, hunters, and stepping follow open tiles and stay on one floor', () => {
  const get = world();
  delve.reveal(11,stride,get);
  assert.equal(get(13,stride).discovered,true);
  assert.equal(get(11,stride+2).rock,true);
  assert.equal(get(11,stride+2).discovered,true);
  assert.equal(get(11,2*stride).discovered,false);
  assert.equal(get(12,stride+12).discovered,false);
  const start = get(10,stride+5);
  const trail = delve.scent(start,get);
  for (const [t,n] of trail) {
    assert.equal(t.rock,false);
    assert.equal(t.caveDepth,1);
    assert.ok(n<=6);
    if (t!==start) {
      assert.ok(delve.hunterGround(t,get));
      assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([x,y])=>trail.get(get(t.x+x,t.y+y))===n-1));
    }
  }
  assert.ok(trail.size>1);
  assert.equal(trail.has(get(12,stride+5)),false,'a vein cannot host a hunter');
  assert.equal(trail.has(get(11,stride)),false,'entrance is safe');
  const source = ['isWalkable','canStep'].map(name => {
    const index = game.indexOf('function '+name+'(');
    return game.slice(index,game.indexOf('\n      }',index))+'\n}';
  });
  const step = runInNewContext(rules+'\n'+source.join('\n')+'\ncanStep',
    {getTile:get,localY:delve.localY,isLiquid:()=>false});
  assert.equal(step(get(11,stride),0,1),true);
  assert.equal(step(get(10,stride+2),1,0),false);
  assert.equal(step(get(10,stride+2),1,1),false);
  assert.equal(step(get(10,stride+2),0,1),true);
});

test('cave hunts remain hostile to higher levels and disclose guaranteed extra loot', () => {
  const item = id => ({ name:id });
  for (const [d,radius,seconds,drop,quantity] of [[1,6,.9,'crystal',1],[2,7,.7,'obsidian',2]]) {
    const enemy = {kind:'mob',species:11,aggro:true,caveDepth:d,drop:'stone',level:4};
    const settings = pursuit(enemy,20);
    assert.equal(settings.radius,radius);
    assert.equal(settings.seconds,seconds);
    assert.match(preview(enemy,20,item,2),new RegExp(drop+' ×'+quantity));
    assert.equal(delve.hunterGround(delve.tile(12,stride*d+12,0),world()),false);
  }
});
