import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const { delve, frame } = runInNewContext([
  ...['village.js','cave-map.js','block-slopes.js','cave-expedition.js','terrain-window.js'].map(read),
  '({delve:TinymistDelve,frame:TinymistWindow.frame})'
].join('\n'));
const { stride, localY } = delve;
const hero = (x,y) => ({x,y,renderX:x,renderY:localY(y)});
const cross = t => t.x-localY(t.y);

test('a narrow viewport skips lookups and retains row order within each diagonal',()=>{
  const box={x0:-18,x1:21,y0:-18,y1:21};
  const all=[];
  for (let y=box.y0;y<=box.y1;y++) for (let x=box.x0;x<=box.x1;x++) {
    all.push({x,y,elev:1,discovered:(x+3*y)%7!==1});
  }
  const cells=new Map(all.map(t=>[t.x+','+t.y,t]));
  let visits=0;
  const lookup=(x,y)=>{ visits++; return cells.get(x+','+y); };
  const args={...box,lookup,level:0,roof:true,player:hero(0,0)};
  const full=frame(args), baseline=visits;
  const expected=all.filter(t=>t.discovered).sort((a,b)=>a.x+a.y-b.x-b.y);
  assert.deepEqual(Array.from(full.items,e=>e.t),expected);
  for (const [min,max] of [[-13,13],[-5,-5],[-2,1],[5,18],[39,39],[-50,-41]]) {
    visits=0;
    const clipped=frame({...args,crossRange:{min,max}});
    const within=t=>cross(t)>=min && cross(t)<=max;
    const visible=expected.filter(within);
    assert.deepEqual(Array.from(clipped.items,e=>e.t),visible);
    assert.deepEqual([...clipped.pickable],visible);
    assert.deepEqual([...clipped.solid],visible);
    assert.equal(visits,1+2*all.filter(within).length);
    assert.ok(visits<baseline*.6);
  }
});

function world() {
  const tiles=new Map();
  return (x,y)=>{
    const key=x+','+y;
    if (!tiles.has(key)) {
      const t=delve.depth(y) ? delve.tile(x,y,.5) : {x,y,elev:1,biome:{},discovered:true};
      tiles.set(key,delve.shape(t,()=>({elev:1})));
    }
    return tiles.get(key);
  };
}

function compareViewport(args,min,max) {
  const full=frame(args);
  const clipped=frame({...args,crossRange:{min:min-7,max:max+7}});
  const inside=entry=>{
    const col=cross(entry.t ?? entry[0] ?? entry);
    return col>=min && col<=max;
  };
  for (const key of ['items','solid','pickable','holes','caps']) {
    assert.deepEqual([...clipped[key]].filter(inside),[...full[key]].filter(inside),key);
  }
  return clipped;
}

test('both edges preserve forked and deep cave openings as the roof fades',()=>{
  const lookup=world();
  for (const [x,y] of [[11,0],[12,-1],[0,10],[12,stride+12]]) {
    delve.survey(lookup(x,y),lookup,t=>t.discovered=true);
  }
  const bounds={x0:-6,x1:20,y0:-9,y1:20};
  for (const [x,y] of [[13,0],[12,-1],[0,12],[13,stride+12]]) {
    const t=lookup(x,y), landing=delve.openings(t,lookup)[0], edge=cross(landing);
    const level=delve.depth(t.y)+.75;
    for (const roof of [false,true]) for (const min of [edge,edge-5]) {
      const result=compareViewport({...bounds,lookup,player:hero(x,y),level,roof},min,min+5);
      assert.ok(result.solid.has(landing));
      assert.ok(result.pickable.has(landing));
      assert.ok(result.holes.has(landing));
    }
  }
});

test('a staircase dug through a high ridge keeps its lip visible past the clipping margin',()=>{
  const lookup=world();
  for (let i=0;i<10;i++) {
    const tread=lookup(-24+i,10);
    Object.assign(tread,{slope:null,elev:i-3,terrain:{baseElev:9,dug:12-i,placed:[]}});
    for (const y of [9,11]) lookup(-24+i,y).elev=9;
  }
  const lip=lookup(-14,10);
  lip.elev=7;
  lip.slope=null;
  const args={x0:-26,x1:-9,y0:6,y1:14,player:hero(-24,10),lookup,level:.6,roof:false};
  const result=compareViewport(args,cross(lip),cross(lip)+1);
  assert.ok(result.caps.has(lip));
});
