import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const game = read('dark_fantasy_vector_rpg_mmo.html');
const section = (start, end) => game.slice(game.indexOf(start), game.indexOf(end, game.indexOf(start)));
const { get, resident, followsHerbs } = runInNewContext([
  ...['village.js','highlands.js','cave-map.js','block-slopes.js','cave-expedition.js',
    'fluid-world.js','buckets.js','mob-pursuit.js'].map(read),
  section('function hash2D(', 'function getSvgIcon('),
  section('const BIOMES =', 'const RESOURCES ='),
  'const delve = TinymistDelve, floorOf = delve.depth;',
  section('const tileCache =', 'function isLiquid('),
  '({ get:getTile, ...TinymistMob })'
].join('\n'), { Math });

test('woodland, marsh and mineral patches agree with the shared seed and leave the old stairs clear', () => {
  for (const [x,y,kind] of [
    [-2,5,'pine'], [-1,6,'runestone'], [-2,6,'mushrooms_cyan'], // fixed starter resources
    [4,-5,'pine'], [6,-3,'pine'], [9,-9,'reeds'], [18,23,'cavemouth'],
    [-25,29,'cavemouth'], [9,-35,'crystals'], [24,-18,undefined]
  ]) assert.equal(get(x,y).prop?.type,kind, x + ',' + y);
  assert.equal(get(24,-18).slope.i,2);
  assert.equal(get(-11,1).liquid.kind,'lava');
  for (let x=-3;x<=3;x++) assert.equal(get(x,8).prop,null);

  let forest=0, trees=0, dry=0, dryNodes=0, cuts=0;
  for (let y=-40; y<=40; y++) for (let x=-40; x<=40; x++) {
    const t=get(x,y);
    if (t.slope) { cuts++; assert.equal(t.prop,null); }
    if ([6,7,8,9,31].includes(t.biome.id)) {
      forest++;
      if (['pine','snowpine','deadtree'].includes(t.prop?.type)) trees++;
    }
    if ([17,18,21].includes(t.biome.id)) { dry++; if (t.prop) dryNodes++; }
  }
  assert.ok(cuts>25);
  assert.ok(trees/forest>.18);
  assert.ok(dryNodes/dry<.12);
});

test('common residents match their biome and herbs attract only nearby grazers', () => {
  assert.deepEqual([8,10,19,16,22].map(b=>resident(b,.25)),[3,1,0,3,2]);
  assert.deepEqual([8,10,19,16,22].map(b=>resident(b,.8)),[2,2,4,4,4]);
  const player={ x:4,y:0, resources:{herb:3} };
  for (let species=0; species<=12; species++) {
    assert.equal(followsHerbs({species,x:0,y:0},player),[5,6,9].includes(species));
  }
  assert.equal(followsHerbs({species:5,x:0,y:1},player),false);
  player.resources.herb--;
  assert.equal(followsHerbs({species:5,x:1,y:0},player),false);
});

test('a passive grazer stops beside the player and cannot move through a resource', () => {
  const update = runInNewContext(read('mob-pursuit.js') + '\n' +
    section('function updateEntityAI(ent, dt)', 'let lastTime = performance.now()') + '\nupdateEntityAI', {
    player:{ x:4,y:0,level:1,resources:{herb:3} }, battlePanel:{isOpen:()=>false},
    getTile:(x,y)=>({x,y,elev:1,discovered:true,prop:x===2 && y===0 ? {type:'pine'} : null}),
    canStep:()=>true, isInSettlement:()=>false, getEntityAt:()=>null, getLootBagAt:()=>null,
    AtlasActors:{isMsharik:()=>true}, DIRS_8:[{dx:1,dy:0},{dx:-1,dy:0},{dx:0,dy:1},{dx:0,dy:-1}]
  });
  const mob={kind:'mob',species:5,level:1,aggro:false,x:0,y:0,homeX:0,homeY:0,
    renderX:0,renderY:0,renderElev:1,moveCooldown:0};
  update(mob,6);
  assert.deepEqual([mob.x,mob.y,mob.alerted],[1,0,false]);
  update(mob,6);
  assert.deepEqual([mob.x,mob.y],[1,0]);
  mob.x=3;
  update(mob,6);
  assert.deepEqual([mob.x,mob.y,mob.alerted],[3,0,false]);
});
