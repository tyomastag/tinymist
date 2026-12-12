import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const { iso, actions, terrain } = runInNewContext([
  ...['village.js','terrain.js','isometric.js','field-actions.js'].map(read),
  '({iso:TinymistIso, actions:TinymistActions, terrain:TinymistTerrain})'
].join('\n'));

test('diamond coordinates match the foot of every sprite and share all four edges', () => {
  for (const z of [-48,-7,-3,0,9,10,48]) {
    const center = iso.project(4,-3,z);
    assert.ok(iso.inside(0,0));
    let matrix;
    iso.plane({transform(...args){ matrix=args; }},center.x,center.y);
    const [a,b,c,d,e,f] = matrix;
    assert.equal(a*24+c*22+e,center.x);
    assert.equal(b*24+d*22+f,center.y);
    for (const [u,v] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      const next = iso.project(4+u,-3+v,z);
      const dx=next.x-center.x,dy=next.y-center.y;
      assert.ok(iso.inside(dx*.49,dy*.49));
      assert.ok(!iso.inside(dx*.51,dy*.51));
    }
  }
  for(let z=-48;z<48;z++) assert.ok(iso.lift(z+1)>iso.lift(z));
});

test('panned view contains tall and deep tiles in every quadrant at phone and desktop sizes',()=>{
  for (const [x,y] of [[-18,42],[99,-12],[800000,-900000]]) {
    const camera=iso.project(x+.4,y-.5,1);
    for (const [width,height] of [[320,568],[1440,900]]) {
      const view=iso.bounds(camera,width/2,height/2);
      for (let i=x-36;i<x+36;i++) for(let j=y-36;j<y+36;j++) for (const z of [-48,1,48]) {
        const pos=iso.project(i,j,z);
        if (Math.abs(pos.x-camera.x)>width/2+iso.w || Math.abs(pos.y-camera.y)>height/2+iso.h) continue;
        assert.ok(i>=view.x0 && i<=view.x1 && j>=view.y0 && j<=view.y1);
      }
    }
  }
});

test('shaft targets follow all four directions and leave a tunnel landing tappable',()=>{
  const hero={x:-3,y:7,elev:-3};
  for (const [dx,dy] of [[-1,0],[1,0],[0,1],[0,-1]]) {
    const t={x:hero.x+dx,y:hero.y+dy,elev:7};
    const floor=iso.project(t.x,t.y,hero.elev);
    for (const radius of [1,1.5]) {
      const [pick]=iso.wallTargets([{t,radius}],hero);
      assert.equal(pick.t,t);
      assert.equal(Math.hypot(pick.x-floor.x,pick.y-floor.y)>16,radius>1);
    }
  }
});

test('map modes gather directly, preserve structures and keep risky interactions explicit',()=>{
  const act=(mode,data={},context={})=>actions.choose(mode,{biome:{},elev:1,...data},{now:50,...context});
  const pine={prop:{type:'pine'}};
  const stump={prop:{type:'pine',depletedUntil:60}};
  assert.equal(act('walk'),'walk');
  assert.equal(act('mine'),'dig');
  assert.equal(act('build'),'build');
  assert.equal(act('mine',{}, {here:true}),'dig');
  assert.equal(act('build',{}, {here:true}),'inspect');
  assert.equal(act('walk',pine,{protectedLand:true}),'harvest');
  assert.equal(act('mine',pine),'harvest');
  assert.equal(act('walk',stump),'inspect');
  assert.equal(act('mine',stump),'clear');
  assert.equal(act('mine',stump,{protectedLand:true}),'inspect');
  assert.equal(act('mine',{vein:'iron',caveDepth:1}),'vein');
  assert.equal(act('mine',{caveDepth:1}),'inspect');
  assert.equal(act('walk',{}, {cache:true}),'inspect');
  assert.equal(act('mine',{}, {cache:true}),'dig');
  for(const mode of ['walk','mine','build']) {
    assert.equal(act(mode,pine,{occupied:true}),'inspect');
    assert.equal(act(mode,{prop:{type:'arch'}}),'inspect');
    assert.equal(act(mode,{prop:{type:'lanternpost',playerBuilt:true}}),'inspect');
    assert.equal(act(mode,{vein:'coal',caveDepth:1,prop:{depletedUntil:55}}),'inspect');
    assert.equal(act(mode,{settlement:'forge'}),'inspect');
  }
  for(const mode of ['mine','build']) assert.equal(act(mode,{}, {protectedLand:true}),'inspect');
});

test('the material strip only lists available placeable items, with raw ore reserved for smelting',()=>{
  const player={resources:{earth:0,wood:3,iron:2,raw_iron:3,stone:2},items:{bld_lantern:1,bld_board:3,water_bucket:1}};
  assert.deepEqual([...actions.buildList(player,terrain.blocks)],['stone','iron','bld_board','bld_lantern']);
});
