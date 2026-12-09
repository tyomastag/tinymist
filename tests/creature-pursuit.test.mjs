import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

const src = p => readFileSync(new URL('../'+p, import.meta.url), 'utf8');
test('strength sets the hostile mob notice range and pace', () => {
  const {pursuit} = runInNewContext(src('mob-pursuit.js')+'\nTinymistMob');
  const tiers = [[14,6,.9],[10,4,1.65],[8,2,2.4],[6,0,0]];
  for (const [level,radius,seconds] of tiers) {
    const actual = pursuit({aggro:true,level},10);
    assert.deepEqual([actual.radius,actual.seconds],[radius,seconds]);
  }
  assert.equal(pursuit({aggro:false,level:50},1).radius,0);
});
test('online mob snapshots carry alert and increase active pursuit polling', () => {
  assert.match(src('dark_fantasy_vector_rpg_mmo.html'), /aggro:\s*snapshot\.aggro\s*\?\?/);
  assert.match(src('online-world.js'), /snapshot\.mobs\?\.some\(mob\s*=>\s*mob\.alerted\)/);
});

test('offline stronger hunters advance sooner; weak and neutral mobs do not ambush', () => {
  const update = src('dark_fantasy_vector_rpg_mmo.html').split('function updateEntityAI(ent, dt) {')[1]
    .split('let lastTime = performance.now()')[0];
  const player={x:5,y:0,level:10,graceTimer:0};
  const getTile=(x,y)=>({x,y,elev:0,discovered:true});
  const events=[];
  const loop=runInNewContext(src('mob-pursuit.js')+'\n(function updateEntityAI(ent, dt) {'+update+')',{
    player, getTile, battlePanel:{isOpen:()=>false}, lootBags:[],
    isInSettlement:(x,y)=>x===6 && y===0,
    canStep:(from,dx,dy)=>from.x+dx!==-1,
    startCombat:ent=>events.push(ent.level),
    AtlasActors:{isMsharik:()=>false}, getEntityAt:()=>null,getLootBagAt:()=>null,
    DIRS_8:[{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}]
  });
  const mob=(level,aggro=true,x=0)=>({kind:'mob',level,aggro,x,y:0,homeX:x,homeY:0,renderX:x,renderY:0,renderElev:0,moveCooldown:3});
  const strong=mob(14);
  loop(strong,.05);
  assert.equal(strong.alerted,true);
  assert.equal(strong.x,0,'warns before taking the first step');
  loop(strong,.65);
  assert.equal(strong.x,1);
  assert.equal(strong.moveCooldown,.9);
  const closeWeak=mob(8,true,4);
  loop(closeWeak,.05);
  assert.deepEqual(events,[]);
  loop(closeWeak,.65);
  assert.deepEqual(events,[8]);
  for (const other of [mob(6,true,4),mob(18,false,4)]) {
    loop(other,1);
    assert.equal(other.alerted,false);
  }
  player.x=6;
  loop(strong,1);
  assert.equal(strong.alerted,false,'safe settlement ends pursuit');
  assert.deepEqual(events,[8]);
});
