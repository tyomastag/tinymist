import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const html=readFileSync(new URL('../dark_fantasy_vector_rpg_mmo.html',import.meta.url),'utf8');

test('offline loot matches server tiers and the capped stronger-opponent bonus',()=>{
  const helper=html.match(/function huntLootAmount\([^)]+\) \{[\s\S]+?\n      \}/)?.[0];
  assert.ok(helper,'ordinary PvE needs an offline counterpart to the server reward');
  const loot=vm.runInNewContext(helper+'\nhuntLootAmount');
  for(const [mob,amount] of [[1,1],[2,1],[3,2],[5,2],[6,3],[8,3],[9,4],[11,4],[12,5],[20,5]])
    assert.equal(loot(mob,20,false),amount);
  assert.equal(loot(6,4,false),3);
  assert.equal(loot(6,3,false),4);
  assert.equal(loot(20,1,false),6);
  assert.equal(loot(12,1,true),1);
  assert.match(html,/if \(victory\) \{[\s\S]{1,400}huntLootAmount\(enemy\.level, oldLevel, enemy\.archAmbush\)/);
});
