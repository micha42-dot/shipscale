import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model} from '../model.js';

const ship = ships.find(s => s.id === 'cerritos');
const {surfaces, axisScale} = model(ship, true);
const {coords} = surfaces[0];

test('Cerritos has a circular saucer and two long, raked warp nacelles', () => {
  assert.ok(Math.max(...axisScale) / Math.min(...axisScale) < 1.01);
  const saucer = [], engines = [[], []];
  for (let i = 0; i < coords.length; i += 3) {
    const x = coords[i], y = coords[i+1], z = coords[i+2] + ship.length / 2;
    if (y > 30) saucer.push(Math.hypot(x, z - ship.width / 2));
    if (y < -30 && Math.abs(x) > 65) engines[Number(x > 0)].push({y, z});
  }
  assert.ok(Math.abs(Math.max(...saucer) - ship.width / 2) < 1);
  for (const points of engines) {
    const start = Math.min(...points.map(p => p.z));
    const top = Math.max(...points.filter(p => p.y > -50).map(p => p.z));
    const bottom = Math.max(...points.filter(p => p.y < -65).map(p => p.z));
    assert.ok(Math.abs(start / ship.length - .25) < .02);
    assert.ok(Math.abs(top - ship.length) < .1);
    assert.ok(top - bottom > 24 && top - bottom < 36);
  }
});

// Intersect the actual triangle edges with a horizontal plane, independent
// of the particular number of stations used to model the support frames.
function section(y, side) {
  const points = [];
  for (let i = 0; i < coords.length; i += 3) {
    const j = i % 9 === 6 ? i - 6 : i + 3;
    const a = coords[i+1], b = coords[j+1];
    if ((a < y) === (b < y)) continue;
    const t = (y - a) / (b - a);
    const x = side * (coords[i] + t * (coords[j] - coords[i]));
    const z = coords[i+2] + t * (coords[j+2] - coords[i+2]) + ship.length / 2;
    if (x > 0) points.push({x, z});
  }
  return points.sort((a, b) => a.z - b.z);
}

test('Both Cerritos pylons have an open slot and sweep aft and outwards', () => {
  for (const side of [-1, 1]) {
    const upper = section(15, side), lower = section(-18, side);
    for (const points of [upper, lower]) {
      const gap = points.some((p, i) => i > 0 && p.z - points[i-1].z > 12);
      assert.ok(gap);
    }
    assert.ok(lower[0].z - upper[0].z > 15);
    assert.ok(lower[0].x > upper[0].x + 4);
    const pod = section(-46, side);
    assert.ok(pod.some(p => p.x < 5 && p.z > 310 && p.z < 330));
    assert.ok(pod.some(p => p.x > 45 && p.x < 70 && p.z > 340 && p.z < 390));
  }
});
