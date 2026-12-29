import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model} from '../model.js';

function hull(id) {
  const ship = ships.find(s => s.id === id);
  return {ship, coords: model(ship, true).surfaces[0].coords};
}

test('The Lucrehulk carries a full-size detachable core', () => {
  const {ship, coords} = hull('lucrehulk');
  const core = ships.find(s => s.id === 'core-ship');
  // The aft drives shift the centre of the bounding box away from the ring.
  let centerZ;
  for (let i = 0; i < coords.length; i += 3) {
    if (Math.abs(coords[i] - ship.width/2) < .01) centerZ = coords[i+2];
  }
  const xs = [];
  for (let i = 0; i < coords.length; i += 3) {
    if (Math.abs(coords[i+2] - centerZ) < ship.width*.02 && Math.abs(coords[i]) < ship.width*.22)
      xs.push(coords[i]);
  }
  const diameter = Math.max(...xs) - Math.min(...xs);
  assert.ok(Math.abs(diameter / core.width - 1) < .01);
});

test('The two Slave I drive bells face down in landing position', () => {
  const {ship, coords} = hull('slave1');
  for (const side of [-1, 1]) {
    const xs = [], zs = [];
    for (let i = 0; i < coords.length; i += 3) {
      if (coords[i] * side > 0 && Math.abs(coords[i+1] + ship.height/2) < .001) {
        xs.push(coords[i]);
        zs.push(coords[i+2]);
      }
    }
    const width = Math.max(...xs) - Math.min(...xs);
    const depth = Math.max(...zs) - Math.min(...zs);
    assert.ok(width > 0 && Math.abs(width / depth - 1) < .04);
  }
});

test('The Millennium Falcon has two narrow mandibles with a central opening', () => {
  const {ship, coords} = hull('falcon');
  for (const side of [-1, 1]) {
    const xs = [];
    for (let i = 0; i < coords.length; i += 3) {
      if (coords[i] * side >= 0 && coords[i+2] < -ship.length*.45)
        xs.push(coords[i] * side / ship.width);
    }
    assert.ok(xs.length && Math.min(...xs) > .04 && Math.max(...xs) < .23);
  }
});
