import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { caves, village, slope, landing } = runInNewContext(
  ['village.js','cave-map.js','block-slopes.js'].map(source).join('\n') +
  '\n({caves: TinymistCaves, village: TinymistVillage, ...TinymistSlopes})', { Math });
const stride = 3000000;
const dry = () => ({elev:1, prop:null});

function checkRoute(x,y,dx,dy,surface) {
  const d = caves.depth(y);
  const length = 3-d;
  assert.equal(Math.abs(dx)+Math.abs(dy),1);
  assert.equal(slope(x-dx,y-dy,surface),null);
  if (d) assert.ok(caves.open(x-dx,y-dy));
  else assert.equal(surface(x-dx,y-dy).elev,1);
  for (let j=0; j<length; j++) {
    const tx=x+j*dx, ty=y+j*dy;
    const step = slope(tx,ty,surface);
    assert.deepEqual({ ...step }, { x,y,dx,dy,i:j+1 });
    assert.ok(!landing(tx,ty+stride,surface));
    assert.ok(Math.abs(tx)<=1000000 && Math.abs(caves.localY(ty))<=1000000);
    if (d) {
      assert.ok(caves.open(tx,ty));
      assert.equal(caves.vein(tx,ty),null);
    } else {
      assert.ok(!village.terrainProtected(tx,ty));
      assert.equal(surface(tx,ty).prop,null);
    }
  }
  const lx=x+length*dx, ly=y+length*dy+stride;
  assert.ok(caves.open(lx,ly));
  assert.ok(landing(lx,ly,surface));
  assert.equal(slope(lx,ly,surface),null);
  // Reverse movement climbs the slope. The bottom must lead into the
  // cave and any existing route back underneath must still be reachable.
  const through = (x,y) => caves.open(x,y) && slope(x,y,surface)?.i !== 2;
  const back = through(lx-dx,ly-dy);
  const detour = [-1,1].some(sign => {
    const sx = lx + sign*dy, sy = ly - sign*dx;
    return through(sx,sy) && (!back || through(sx-dx,sy-dy));
  });
  assert.ok(detour || (!back && through(lx+dx,ly+dy)));
  if (d) {
    // Cutting down by two blocks must leave a route around the cut.
    for (let i=-1; i<=1; i++) for (let j=-1; j<=1; j++) {
      assert.ok(caves.open(x+dx+i,y+dy+j));
    }
  }
}

test('the gate roads and the first deep descent have consecutive cardinal steps', () => {
  checkRoute(11,0,1,0,dry);
  checkRoute(0,10,0,1,dry);
  checkRoute(12,stride+12,1,0,dry);
  assert.equal(slope(12,2*stride+12,dry),null);
  assert.equal(landing(11,0,dry),false);
});

test('generated cuts have clear approaches, avoid water and preserve underground through paths', () => {
  // A varied surface independent of the client renderer and saved world data.
  function surface(x,y) {
    const n = Math.abs((x*331+y*521+x*y) % 97);
    return { elev:n < 6 ? 0 : n < 68 ? 1 : 2, prop:n%5 ? null : {type:'pine'} };
  }
  const counts=[0,0], directions=new Set();
  for (const [ox,oy] of [[-170,-170],[30,30],[-1000000,999901]]) {
    for (let x=ox; x<ox+100; x++) for (let sy=oy; sy<oy+100; sy++) {
      for (let d=0;d<2;d++) {
        const y=sy+d*stride, t=slope(x,y,surface);
        if (t?.i !== 1) continue;
        counts[d]++;
        directions.add([d,t.dx,t.dy].join(','));
        checkRoute(x,y,t.dx,t.dy,surface);
        if (d) continue;
        for (let i=0;i<3;i++) {
          const u=x+t.dx*i, v=y+t.dy*i;
          assert.ok(surface(u,v).elev>0);
          for (const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]) assert.ok(surface(u+dx,v+dy).elev>0);
        }
      }
    }
  }
  assert.ok(counts[0]>80 && counts[1]>40);
  assert.equal(directions.size,8);
});
