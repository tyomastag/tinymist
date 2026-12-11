import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../cave-map.js', import.meta.url), 'utf8');
const caves = vm.runInNewContext(`${source}\nTinymistCaves`, { Math });
const stride = 3000000;

test('cave bands retain surface coordinates at both world boundaries', () => {
  for (const d of [0, 1, 2]) {
    for (const sy of [-1000000, -1, 0, 1, 1000000]) {
      const y = sy + stride * d;
      assert.equal(caves.depth(y), d);
      assert.equal(caves.localY(y), sy);
      assert.equal(caves.open(-1000001, y), false);
      assert.equal(caves.open(1000001, y), false);
      if (d) assert.equal(caves.mouth(11, y), false);
    }
  }
  for (const y of [-1000001, 0, 1000001, 1999999, 4000001, 4999999, 7000001]) {
    assert.equal(caves.depth(y), 0);
    assert.equal(caves.open(12, y), false);
    assert.equal(caves.stairs(12, y), false);
    assert.equal(caves.vein(12, y), null);
  }
});

// Flood whole chambers, including the truncated chambers at a world edge.
// Count cardinal steps only, so a diagonal slit can never masquerade as a route.
function explore(d, cx, cy, radius, start) {
  const x0 = Math.max(-1000000, (cx - radius) * 13 - 7);
  const x1 = Math.min(1000000, (cx + radius) * 13 + 5);
  const y0 = Math.max(-1000000, (cy - radius) * 13 - 7);
  const y1 = Math.min(1000000, (cy + radius) * 13 + 5);
  const width = x1 - x0 + 1;
  const index = (x, y) => x - x0 + width * (y - y0);
  const steps = new Int32Array(width * (y1 - y0 + 1)).fill(-1);
  let floors = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!caves.open(x, y + stride * d)) continue;
      steps[index(x, y)] = 0;
      floors++;
    }
  }
  const queue = [start ? index(...start) : steps.indexOf(0)];
  assert.equal(steps[queue[0]], 0);
  steps[queue[0]] = 1;
  for (const cell of queue) {
    for (const next of [cell - width, cell + width, cell - 1, cell + 1]) {
      if (steps[next] !== 0 || Math.abs(next % width - cell % width) > 1) continue;
      steps[next] = steps[cell] + 1;
      queue.push(next);
    }
  }
  assert.equal(queue.length, floors, `disconnected floor ${d} near ${cx}, ${cy}`);
  return (x, y) => steps[index(x, y)] - 1;
}

test('connected tunnels lead to both landings and stay connected at clipped boundaries', () => {
  const distance = explore(1, 0, 0, 5, [11, 0]);
  explore(2, 0, 0, 5, [12, 12]);
  for (const d of [1, 2]) {
    for (const cx of [-76923, 76923]) {
      for (const cy of [-76923, 76923]) explore(d, cx, cy, 3);
    }
  }
  for (const [x, y] of [[11, 0], [0, 10]]) {
    assert.ok(caves.mouth(x, y));
    assert.ok(caves.open(x, y + stride));
  }
  assert.equal(caves.vein(13, stride), 'iron');
  assert.equal(distance(13, 0), 2);
  // A short, winding route to the first shaft, with no mining required.
  assert.ok(distance(12, 12) > 13 && distance(12, 12) <= 24);
  assert.ok(caves.stairs(12, 12 + stride) && caves.stairs(12, 12 + 2 * stride));
});

test('both floors have chambers, rock, clear shafts and richer veins at depth', () => {
  const floors = [0, 0], rare = [0, 0], veins = [0, 0];
  let mouths = 0, shafts = 0, different = 0;
  for (let sy = -60; sy <= 60; sy++) {
    for (let x = -60; x <= 60; x++) {
      const mouth = caves.mouth(x, sy);
      const stairs = caves.stairs(x, sy + stride);
      assert.equal(stairs, caves.stairs(x, sy + 2 * stride));
      if (stairs) shafts++;
      if (mouth) {
        mouths++;
        assert.ok(!stairs && caves.open(x, sy + stride));
      }
      const open = [caves.open(x, sy + stride), caves.open(x, sy + 2 * stride)];
      if (open[0] !== open[1]) different++;
      for (const i of [0, 1]) {
        const y = sy + (i + 1) * stride;
        if (open[i]) floors[i]++;
        if (stairs) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) assert.ok(caves.open(x + dx, y + dy));
          }
        }
        const ore = caves.vein(x, y);
        if (!ore) continue;
        assert.ok(open[i] && !stairs && !(i === 0 && mouth));
        veins[i]++;
        if (['crystal', 'obsidian', 'essence'].includes(ore)) rare[i]++;
      }
    }
  }
  const area = 121 * 121;
  assert.ok(shafts > 5 && mouths > 40 && mouths < 200);
  assert.ok(different > area * 0.25);
  for (const i of [0, 1]) {
    assert.ok(floors[i] / area > 0.35 && floors[i] / area < 0.46);
    assert.ok(veins[i] / floors[i] > 0.065 && veins[i] / floors[i] < 0.14);
  }
  assert.ok(rare[1] > 2 * rare[0]);
});

test('natural entrances are spread out across the world and spare the starter roads', () => {
  const town = [];
  for (const [ox, oy] of [[0, 0], [0, -169], [0, 169], [169, 0], [-169, 0],
    [-127340, -863289], [878993, 121977], [-999915, 999915], [999915, -999915]]) {
    let count = 0;
    for (let x = ox - 84; x <= ox + 84; x++) {
      for (let y = oy - 84; y <= oy + 84; y++) {
        if (!caves.mouth(x, y)) continue;
        count++;
        if (Math.abs(x) <= 14 && Math.abs(y) <= 14) town.push([x, y]);
        for (let dx = -2; dx <= 2; dx++) {
          for (let dy = -2; dy <= 2; dy++) {
            if (dx || dy) assert.ok(!caves.mouth(x + dx, y + dy), `cluster near ${x},${y}`);
          }
        }
      }
    }
    // Potential entrances, before the surface filters out water and props.
    assert.ok(count >= 185 && count <= 285, `${count} candidates near ${ox},${oy}`);
  }
  assert.deepEqual(town, [[0, 10], [11, 0]]);
});

test('negative coordinates match the Postgres map on both sides of chamber seams', () => {
  assert.ok(caves.mouth(-5, -16));
  for (const d of [1, 2]) {
    assert.ok(caves.stairs(-14, -27 + stride * d));
    assert.equal(caves.open(-5, -5 + stride * d), false);
  }
  for (const [x, y, d, id] of [
    [-13, -13, 1, 'coal'], [-16, -12, 1, 'iron'], [-21, -15, 1, 'crystal'],
    [-15, -46, 1, 'obsidian'], [-13, -6, 2, 'essence'], [-12, -7, 2, 'obsidian'],
  ]) assert.equal(caves.vein(x, y + stride * d), id);
});
