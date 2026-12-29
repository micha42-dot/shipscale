import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model} from '../model.js';

function hull(id) {
  const ship = ships.find(s => s.id === id);
  return {ship, coords: model(ship, true).surfaces[0].coords};
}

test('The three base edges of the Ha’tak pyramid measure 450 metres', () => {
  const {ship, coords} = hull('hatak');
  const corners = new Map();
  // Find the faces incident on the apex, independent of the ring and fins.
  for (let i = 0; i < coords.length; i += 9) {
    const face = [i, i+3, i+6];
    if (!face.some(j => coords[j+1] === ship.height / 2)) continue;
    for (const j of face) {
      if (coords[j+1] === ship.height / 2) continue;
      const point = [coords[j], coords[j+2]];
      corners.set(point.join(','), point);
    }
  }
  assert.equal(corners.size, 3);
  const base = [...corners.values()];
  for (const [i, [x, z]] of base.entries()) {
    const [u, v] = base[(i+1) % 3];
    assert.ok(Math.abs(Math.hypot(u-x, v-z) - 450) < .1);
  }
});

test('Sulaco and Donnager have four distinct, round engine bells', () => {
  for (const id of ['sulaco', 'donnager']) {
    const {ship, coords} = hull(id);
    const aft = [];
    for (let i = 0; i < coords.length; i += 3) {
      if (Math.abs(coords[i+2] - ship.length/2) < .001) aft.push([coords[i], coords[i+1]]);
    }
    // The upper masts shift the Sulaco's bounding box above its drive axis.
    const heights = aft.map(p => p[1]);
    const axis = (Math.min(...heights) + Math.max(...heights)) / 2;
    for (const side of [-1, 1]) for (const row of [-1, 1]) {
      const points = aft.filter(([x,y]) => side*x >= 0 && row*(y-axis) >= 0);
      const xs = points.map(([x]) => Math.abs(x));
      const ys = points.map(([,y]) => Math.abs(y-axis));
      assert.ok(xs.length && Math.min(...xs, ...ys) > 0, id);
      const width = Math.max(...xs) - Math.min(...xs);
      const height = Math.max(...ys) - Math.min(...ys);
      assert.ok(Math.abs(width / height - 1) < .025, id);
      assert.ok(width > ship.width * .35 && width < ship.width * .49, id);
      const cx = Math.min(...xs) + width/2, cy = Math.min(...ys) + height/2;
      for (let i = 0; i < xs.length; i++) {
        const radius = Math.hypot(xs[i] - cx, ys[i] - cy);
        assert.ok(Math.abs(2 * radius / width - 1) < .025, id);
      }
    }
  }
});

test('Klingon and Romulan outboard nacelles match their side profiles', () => {
  // Relative lengths measured on the Ex Astris Scientia elevations.
  for (const [id, fraction] of [['ktinga', .34], ['vorcha', .45], ['neghvar', .52], ['warbird', .34]]) {
    const {ship, coords} = hull(id);
    for (const side of [-1, 1]) {
      const zs = [];
      for (let i = 0; i < coords.length; i += 3) {
        if (side * coords[i] > ship.width * .44) zs.push(coords[i+2]);
      }
      const ratio = (Math.max(...zs) - Math.min(...zs)) / ship.length;
      assert.ok(Math.abs(ratio - fraction) < .025, id + ' nacelle ratio ' + ratio);
    }
  }
});
