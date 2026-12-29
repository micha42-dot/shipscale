import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model, extent} from '../model.js';

const axes = ['width', 'height', 'length'];

test('Each ship has a unique ID, valid dimensions and a source URL', () => {
  const ids = new Set();
  assert.ok(ships.length);
  for (const ship of ships) {
    assert.match(ship.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(ship.id), ship.id);
    ids.add(ship.id);
    assert.ok(ship.name && ship.franchise && ship.shape, ship.id);
    assert.equal(new URL(ship.source).protocol, 'https:', ship.id);
    assert.ok(ship.estimated.every(key => axes.includes(key)), ship.id);
    for (const key of axes) {
      assert.ok(Number.isFinite(ship[key]) && ship[key] > 0, ship.id + ' ' + key);
    }
  }
});

test('All models are centered and to scale in top and side views', () => {
  for (const ship of ships) {
    const data = model(ship);
    // Final dimensions are exact by construction, even for a badly stretched
    // hull. Check the fit separately, especially across round engine nozzles.
    const [sx,sy,sz] = data.axisScale;
    const overall = Math.max(sx,sy,sz) / Math.min(sx,sy,sz);
    assert.ok(overall < 1.08, ship.id + ' axis ratio ' + overall);
    for (const {coords, index} of data.surfaces) {
      assert.equal((index?.length ?? coords.length / 3) % 3, 0, ship.id);
      if (index) assert.ok(index.every(i => i >= 0 && i < coords.length / 3), ship.id);
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const {coords} of [...data.surfaces, ...data.lines]) {
      assert.ok(coords.length && coords.length % 3 === 0, ship.id);
      for (let i = 0; i < coords.length; i++) {
        const axis = i % 3;
        min[axis] = Math.min(min[axis], coords[i]);
        max[axis] = Math.max(max[axis], coords[i]);
      }
    }
    for (const [i, key] of axes.entries()) {
      const half = ship[key] / 2;
      assert.ok(Math.abs(min[i] + half) < half * 1e-6, ship.id + ' min ' + key);
      assert.ok(Math.abs(max[i] - half) < half * 1e-6, ship.id + ' max ' + key);
    }

    const top = extent(data, 0, 0), side = extent(data, 90, 90);
    for (const [span, key] of [[top.w, 'width'], [top.h, 'length'], [side.w, 'length'], [side.h, 'height']]) {
      assert.ok(Math.abs(span / ship[key] - 1) < 1e-6, ship.id + ' ' + key);
    }
  }
});

test('The outer ring of Discovery is circular when viewed from above', () => {
  const ship = ships.find(s => s.id === 'discovery');
  const {coords} = model(ship, true).surfaces[0];
  // The nacelles are wider than the saucer and begin behind the forward third.
  let radius = 0, centre = 0;
  for (let i = 0; i < coords.length; i += 3) {
    const x = coords[i], z = coords[i+2];
    if (z < -ship.length/6 && x > radius) {
      radius = x;
      centre = z;
    }
  }
  // The plan view is about 40.7% as wide as the ship is long, with a
  // saucer diameter just over 30% of total length.
  assert.ok(Math.abs(ship.width / ship.length - .407) < .01);
  assert.ok(Math.abs(2 * radius / ship.length - .30) < .01);
  assert.ok(Math.abs((centre + ship.length/2) / radius - 1) < .01);
});

test('Both Y-wing exhaust nozzles are circular', () => {
  const ship = ships.find(s => s.id === 'ywing');
  const {coords} = model(ship, true).surfaces[0];
  for (const side of [-1,1]) {
    const xs = [], ys = [];
    for (let i = 0; i < coords.length; i += 3) {
      if (coords[i] * side > 0 && Math.abs(coords[i+2] - ship.length/2) < .001) {
        xs.push(coords[i]);
        ys.push(coords[i+1]);
      }
    }
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    assert.ok(width > 0 && Math.abs(width / height - 1) < .03);
  }
});
