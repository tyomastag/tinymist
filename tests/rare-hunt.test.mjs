import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('each regular mob can grant one thematic find, but easy fights are 1% and event fights are excluded',()=>{
  const pick=vm.runInNewContext(src('mob-rewards.js')+'\nTinymistRewards.rare');
  for(const [species,id,percent,item] of [[0,'obsidian',6,false],[1,'crystal',4,false],[2,'iron',5,false],[3,'essence',5,false],[4,'crystal',6,false],[5,'pot_small',3,true],[6,'pot_small',4,true],[7,'scr_sight',5,true],[8,'iron',5,false],[9,'pot_large',5,true],[10,'scr_shadow',5,true],[11,'obsidian',6,false],[12,'essence',5,false]]) {
    const mob={kind:'mob',species,level:6};
    const reward=pick(mob,6,(percent-.1)/100);
    assert.deepEqual([reward.id,reward.item],[id,item]);
    assert.equal(pick(mob,6,percent/100),null);
    assert.equal(pick(mob,10,.01),null);
    assert.equal(pick(mob,10,.009).id,id);
    assert.equal(pick({...mob,archAmbush:true},6,0),null);
  }
  assert.equal(pick({kind:'shadow',species:1,level:8},8,0),null);
  assert.equal(pick({kind:'mob',species:100,level:8},8,0),null);
});
