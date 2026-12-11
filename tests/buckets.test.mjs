import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const buckets=runInNewContext(['village.js','fluid-world.js','buckets.js'].map(read).join('\n')+
  '\nTinymistBuckets',{performance});

function scene(items={},snapshot) {
  const tiles=new Map(), rewards=[];
  const player={x:-10,y:0,items};
  function get(x,y) {
    const key=x+','+y;
    if (!tiles.has(key)) {
      const t={x,y,elev:1,biome:{}};
      buckets.spring(t);
      tiles.set(key,t);
    }
    return tiles.get(key);
  }
  const state=buckets.create(get);
  state.load(snapshot);
  const refresh=()=>state.solve([...tiles.values()].filter(t=>t.terrain),false);
  refresh();
  function act(t,action,id,tier=2) {
    const ok=state.act(t,action,id,player,tier,(kind,n)=>rewards.push([kind,n]));
    if (ok) refresh();
    return ok;
  }
  return {state,player,rewards,get,act,refresh};
}

test('scooping a spring and a restored pour preserves the number of buckets',()=>{
  const {act,get,state,player}=scene({bucket:1});
  assert.equal(act(get(-11,1),'scoop'),true);
  assert.equal(act(get(-11,1),'scoop'),false);
  assert.equal(act(get(-10,0),'pour','lava_bucket'),false,'protected road');
  assert.equal(act(get(-11,5),'pour','lava_bucket'),false,'out of range');
  assert.equal(act(get(-11,-1),'pour','lava_bucket'),true);
  assert.equal(get(-10,-1).flooded,true);
  const restored=scene({...player.items},JSON.parse(JSON.stringify(state.save())));
  assert.equal(restored.act(restored.get(-10,-1),'scoop'),false,'not a source');
  assert.equal(restored.act(restored.get(-11,-1),'scoop'),true);
  assert.equal(restored.get(-10,-1).flooded,false);
  assert.equal(restored.player.items.lava_bucket,1);
  assert.equal(restored.player.items.bucket,0);
  assert.equal(buckets.kindAt(restored.get(-11,1)),'lava');
});

test('obsidian requires an iron tool, survives reloading and cannot pay twice',()=>{
  const {get,player,rewards,state,act}=scene({water_bucket:1});
  const spring=get(-11,1);
  assert.equal(act(get(-10,1),'pour','water_bucket'),true);
  assert.equal(spring.flooded,false);
  assert.equal(buckets.kindAt(spring),'obsidian');
  assert.equal(act(spring,'quarry',null,1),false);
  assert.equal(act(spring,'quarry'),true);
  assert.deepEqual(rewards,[['obsidian',1]]);
  const restored=scene(player.items,state.save());
  assert.equal(restored.act(restored.get(-11,1),'quarry'),false);
  assert.ok(restored.get(-11,1).liquid.readyAt>Date.now());
  assert.equal(restored.act(restored.get(-10,1),'scoop'),true);
  assert.equal(buckets.kindAt(restored.get(-11,1)),'lava');
});

test('a dam on a poured source drains the footprint and stays drained after removing the dam',()=>{
  const {get,state,act,refresh}=scene({water_bucket:1});
  const head=get(-10,1);
  assert.ok(act(head,'pour','water_bucket'));
  const next=get(-10,2);
  assert.ok(next.flooded);
  state.dam(head);
  head.terrain={dug:0,placed:['clay']};
  refresh();
  assert.ok(!next.flooded);
  delete head.terrain;
  refresh();
  assert.ok(!next.flooded);
  assert.equal(state.save().pours.length,0);
});
