import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model} from '../model.js';

// Intersect the actual triangle edges with a transverse plane. A station
// between two hull rings may have no vertices of its own.
function section(id, fraction) {
  const ship = ships.find(s => s.id === id);
  const z = (fraction - .5) * ship.length;
  const points = [];
  for (const {coords, index} of model(ship, true).surfaces) {
    const n = index?.length ?? coords.length / 3;
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = i + j, b = i + (j + 1) % 3;
        const p = 3 * (index?.[a] ?? a), q = 3 * (index?.[b] ?? b);
        if ((coords[p+2] > z) === (coords[q+2] > z)) continue;
        const t = (z - coords[p+2]) / (coords[q+2] - coords[p+2]);
        const at = k => coords[p+k] + t * (coords[q+k] - coords[p+k]);
        points.push({x: at(0) / ship.width, y: at(1) / ship.height});
      }
    }
  }
  assert.ok(points.length, id);
  return points;
}

test('UNSC frigates retain an open channel between the forward rails', () => {
  for (const id of ['forward', 'amber-clad']) {
    for (const fraction of [.05, .15, .22]) {
      const ys = section(id, fraction).map(p => p.y);
      assert.ok(Math.min(...ys) < -.4 && Math.max(...ys) > .05, id);
      assert.ok(ys.every(y => y < -.22 || y > -.06), id);
    }
  }
});

test('Covenant carriers have a broad bow and a narrower waist', () => {
  for (const id of ['solace', 'shadow-of-intent']) {
    const beam = fraction => 2 * Math.max(...section(id, fraction).map(p => p.x));
    assert.ok(beam(.2) > .8, id);
    assert.ok(beam(.4) < .68, id);
    assert.ok(beam(.7) > .95, id);
  }
});
