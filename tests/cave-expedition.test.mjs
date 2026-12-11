import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const game = read('dark_fantasy_vector_rpg_mmo.html');
const rules = ['village.js','cave-map.js','cave-expedition.js','mob-pursuit.js','mob-rewards.js','hunt-board.js']
  .map(read).join('\n');
const { delve, pursuit, preview } = runInNewContext(rules +
  '\n({delve: TinymistDelve, pursuit: TinymistMob.pursuit, preview: TinymistHunts.previewText})');
const { stride } = delve;

function world() {
  const tiles = new Map();
  return function getTile(x,y) {
    const key = x + ',' + y;
    if (!tiles.has(key)) tiles.set(key, delve.depth(y) ? delve.tile(x,y,.5) :
      {x,y,elev:1,biome:{},discovered:true});
    return tiles.get(key);
  };
}

test('openings require an actual tunnel and a dry, unfilled column. Ladders track the live surface', () => {
  const get = world();
  const t = get(11,0), below = get(11,stride);
  assert.equal(delve.entrance(t), true);
  assert.equal(delve.landing(below,get), true);
  const shaft = get(12,0);
  shaft.elev = -3;
  shaft.terrain = {baseElev:1, dug:4, placed:[]};
  assert.equal(delve.entrance(shaft), false);
  shaft.elev--;
  shaft.terrain.dug++;
  assert.equal(delve.landing(get(12,stride),get), true);
  shaft.terrain.placed.push('earth');
  assert.equal(delve.landing(get(12,stride),get), false);
  shaft.terrain.placed.pop();
  shaft.flooded = true;
  assert.equal(delve.entrance(shaft), false);
  shaft.flooded = false;
  shaft.prop = { type: 'barrier', playerBuilt:true };
  assert.equal(delve.entrance(shaft), false);
  assert.equal(delve.entrance({...shaft, prop:null, x:0}), false);
  assert.equal(delve.entrance({...shaft, prop:null, x:7, y:3}), false);
  assert.equal(delve.entrance({...shaft, prop:null, x:11, y:2}), false);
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
    {getTile:get,localY:delve.localY,isTileWater:()=>false});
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
