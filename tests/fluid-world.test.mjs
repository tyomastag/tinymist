import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const fluid = runInNewContext(['village.js','fluid-world.js'].map(read).join('\n')+'\nTinymistFluid');

function field(height=1) {
  const tiles=new Map(), pours=[];
  function get(x,y) {
    const key=x+','+y;
    if (!tiles.has(key)) tiles.set(key,{x,y,elev:height,biome:{},prop:null});
    return tiles.get(key);
  }
  function dig(x,y,elev) {
    return Object.assign(get(x,y),{elev,terrain:{dug:height-elev,placed:[]}});
  }
  function run() {
    const edited=[...tiles.values()].filter(t=>t.terrain);
    const cells=fluid.solve({edited,pours,get});
    const map=new Map(cells.map(cell=>[cell.x+','+cell.y,cell]));
    assert.equal(map.size,cells.length,'one result per coordinate');
    return {cells,at:(x,y)=>map.get(x+','+y)};
  }
  return {get,dig,pours,run};
}

test('natural pools stay contained, and only exposed vents supply lava',()=>{
  const {get,run}=field();
  const pond=Object.assign(get(3,6),{biome:{water:true},elev:0});
  const fissure=get(-11,1);
  const vent=Object.assign(get(22,-12),{prop:{type:'ashvent',depletedUntil:90000}});
  assert.equal(fluid.source(pond),'water');
  assert.equal(fluid.source(fissure),'lava');
  assert.equal(fluid.source(vent),'lava');
  assert.equal(fluid.source({...fissure,terrain:{dug:1,placed:[]}}),null);
  assert.equal(fluid.source({...fissure,prop:{type:'lanternpost'}}),null);
  assert.equal(fluid.source({...vent,x:2,y:4}),null);
  assert.equal(fluid.source({...vent,caveDepth:1}),null);
  assert.equal(fluid.source({...pond,elev:1}),null);
  assert.equal(run().cells.length,0);
});

test('water reaches six cardinal steps, lava three, with stable flow directions',()=>{
  for (const [kind,radius] of [['water',6],['lava',3]]) {
    const {pours,run}=field();
    pours.push({x:20,y:20,kind});
    const {cells,at}=run();
    assert.equal(cells.length,1+2*radius*(radius+1));
    for (const c of cells) {
      assert.equal(c.kind,kind);
      assert.equal(c.distance,Math.abs(c.x-20)+Math.abs(c.y-20));
      assert.equal(c.poured,c.distance===0);
      if (c.distance) assert.equal(at(c.x-c.dx,c.y-c.dy).distance,c.distance-1);
    }
    // At a tie, the branch to the north advanced before the eastern branch.
    assert.deepEqual([at(21,19).dx,at(21,19).dy],[1,0]);
    pours.pop();
    assert.equal(run().cells.length,0);
  }
});

test('the sea fills a downhill trench until a dam is built and returns when it is removed',()=>{
  const {get,dig,run}=field(2);
  const sea=dig(20,20,-2);
  sea.biome.water=true;
  dig(21,20,0);
  const dam=dig(22,20,-2);
  const end=dig(22,21,-2);
  dig(23,21,-1);
  assert.equal(run().at(22,21).distance,3);
  assert.equal(run().at(23,21),undefined,'no uphill flow');
  dam.terrain.placed.push('earth');
  dam.elev++;
  end.flooded=true;
  assert.equal(run().cells.length,1,'standing water cannot feed itself');
  dam.terrain.placed.pop();
  dam.elev--;
  assert.equal(run().at(22,21).kind,'water');
  assert.equal(get(22,21).flooded,true,'the solver leaves terrain untouched');
});

test('poured lava keeps spreading beyond a channel fed by a nearer vent',()=>{
  const {dig,pours,run,get}=field(2);
  get(20,19).prop={type:'ashvent'};
  for (let x=19;x<=20;x++) dig(x,20,1);
  get(21,20).elev=1;
  pours.push({x:18,y:20,kind:'lava'});
  const {at}=run();
  assert.equal(at(20,20).distance,1);
  assert.equal(at(21,20).distance,3);
});

test('equally close pours take precedence over a natural spring in stable coordinate order',()=>{
  const {dig,pours,run,get}=field();
  Object.assign(get(20,19),{biome:{water:true},elev:0});
  dig(20,20,0);
  pours.push({x:21,y:20,kind:'water'},{x:19,y:20,kind:'water'});
  assert.equal(run().at(20,20).dx,1);
  pours.reverse();
  assert.equal(run().at(20,20).dx,1);
});

test('opening a channel beside the western vent releases lava until the channel is sealed',()=>{
  const {dig,run}=field();
  const first=dig(-11,2,0);
  dig(-11,3,-1);
  assert.equal(run().at(-11,3).kind,'lava');
  assert.equal(run().cells.length,2);
  first.terrain.placed.push('earth');
  first.elev++;
  assert.equal(run().cells.length,0);
});

test('contact cools a lava stream to stone and stops that branch before it reaches water',()=>{
  const {get,pours,run}=field(4);
  for (let x=20;x<=29;x++) get(x,20).elev=1;
  pours.push({x:20,y:20,kind:'water'},{x:29,y:20,kind:'lava'});
  const {at}=run();
  assert.equal(at(26,20).kind,'water');
  assert.equal(at(27,20).kind,'stone');
  assert.equal(at(28,20).kind,'lava');
  assert.equal(at(29,20).kind,'lava');
  pours.shift();
  assert.equal(run().at(26,20).kind,'lava');
});

test('poured lava near a pond and natural lava reached by a stream cool into obsidian',()=>{
  const {get,pours,run}=field();
  Object.assign(get(20,20),{biome:{water:true},elev:0});
  pours.push({x:21,y:20,kind:'lava'});
  assert.equal(run().cells.length,1);
  assert.equal(run().at(21,20).kind,'obsidian');
  assert.equal(run().at(21,20).poured,true);
  pours[0]={x:-13,y:1,kind:'water'};
  const cooled=run().at(-11,1);
  assert.equal(cooled.kind,'obsidian');
  assert.equal(cooled.poured,false);
  assert.equal(cooled.distance,0);
});

test('sources, village roads, plants, slopes and built columns interrupt streams',()=>{
  const {get,pours,run}=field();
  pours.push({x:9,y:1,kind:'water'});
  get(9,2).slope={i:1};
  get(10,1).prop={type:'pine'};
  assert.equal(run().cells.length,1);
  get(10,1).prop=null;
  get(10,1).terrain={dug:2,placed:['clay']};
  assert.equal(run().cells.length,1);
  pours[0]={x:1000000,y:-1000000,kind:'lava'};
  assert.equal(run().cells.length,10,'flow stays within the world');
});
