import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model} from '../model.js';

test('Warp nacelles occupy the right fraction of the ship length on each side', () => {
  // Approximate side elevations from Ex Astris Scientia. Ignore the bow
  // and look only at the outboard strip clear of each saucer and pylon.
  for (const [id, fraction, clearOfBow] of [
    ['voyager', .286, .56], ['excelsior', .54, .40], ['enterprise-b', .54, .40],
    ['enterprise-e', .48, .47], ['discovery', .58, .30], ['rio-grande', .59, .30]
  ]) {
    const ship = ships.find(s => s.id === id);
    const {coords} = model(ship, true).surfaces[0];
    for (const side of [-1, 1]) {
      let bow = 1, stern = 0;
      for (let i = 0; i < coords.length; i += 3) {
        const x = side * coords[i] / ship.width, z = coords[i+2] / ship.length + .5;
        if (x < .43 || z < clearOfBow) continue;
        bow = Math.min(bow, z);
        stern = Math.max(stern, z);
      }
      assert.ok(Math.abs(stern - bow - fraction) < .035, id + ' nacelle length ' + (stern - bow));
    }
  }
});

test('Voyager has a continuous fantail behind the nacelles and an aft-set bridge', () => {
  const ship = ships.find(s => s.id === 'voyager');
  const {coords} = model(ship, true).surfaces[0];
  const engines = [[], []], bridge = [], deck = [];
  for (let i = 0; i < coords.length; i += 3) {
    const x = coords[i], y = coords[i+1], z = coords[i+2] + ship.length / 2;
    if (y > ship.height * .48) bridge.push(z);
    if (z > 215 && Math.abs(x) > 54) engines[Number(x > 0)].push({y,z});
    if (z > ship.length - 4) deck.push(Math.abs(x));
  }
  // The aft projection belongs to the centreline shuttlebay, not the engines.
  assert.ok(deck.length && Math.max(...deck) < 12);
  assert.ok(bridge.length && Math.abs((Math.min(...bridge) + Math.max(...bridge))/2 - 138) < 4);
  for (const engine of engines) {
    const zs = engine.map(p => p.z);
    assert.ok(Math.abs(Math.min(...zs) - 233) < 3);
    assert.ok(Math.abs(Math.max(...zs) - 331) < 3);
    assert.ok(engine.every(p => p.y < -4));
  }
});

test('Voyager narrows behind the saucer before the lowered pylons', () => {
  const ship = ships.find(s => s.id === 'voyager');
  const {coords} = model(ship, true).surfaces[0];
  // Intersect triangle edges rather than relying on a particular hull mesh.
  for (const [z, width] of [[45, 88], [130, 129], [200, 87], [227, 54]]) {
    let beam = 0;
    for (let i = 0; i < coords.length; i += 3) {
      const j = i % 9 === 6 ? i - 6 : i + 3;
      const a = coords[i+2] + ship.length/2, b = coords[j+2] + ship.length/2;
      if ((a < z) === (b < z)) continue;
      const x = coords[i] + (coords[j]-coords[i]) * (z-a) / (b-a);
      beam = Math.max(beam, 2 * Math.abs(x));
    }
    assert.ok(Math.abs(beam - width) < 4, 'beam at ' + z + ' m is ' + beam);
  }
});

test('Equinox has a recessed bow and Phoenix ends at the raised sensor pod', () => {
  for (const [id, end] of [['equinox', -1], ['nebula', 1]]) {
    const ship = ships.find(s => s.id === id);
    const {coords} = model(ship, true).surfaces[0];
    let points = 0;
    for (let i = 0; i < coords.length; i += 3) {
      if (end * coords[i+2] < ship.length * .48) continue;
      points++;
      if (id === 'equinox') assert.ok(Math.abs(coords[i]) > ship.width * .05);
      else assert.ok(coords[i+1] > ship.height * .25);
    }
    assert.ok(points > 0);
  }
});

test('Kelvin Enterprise has closely spaced, flared nacelles that taper aft', () => {
  const ship = ships.find(s => s.id === 'enterprise-kelvin');
  const {coords} = model(ship, true).surfaces[0];

  // Sample the raised engines above the secondary hull, clear of the pylons.
  function span(side, from, to) {
    let inner = Infinity, outer = -Infinity;
    for (let i = 0; i < coords.length; i += 3) {
      const x = side * coords[i], y = coords[i+1], z = coords[i+2] / ship.length + .5;
      if (x <= 0 || y <= 0 || z < from || z > to) continue;
      inner = Math.min(inner, x);
      outer = Math.max(outer, x);
    }
    assert.ok(outer > inner);
    return {center: (inner + outer) / 2, width: outer - inner};
  }

  for (const side of [-1, 1]) {
    const cowl = span(side, .47, .55);
    const tail = span(side, .92, .97);
    const spacing = 2 * cowl.center / ship.width;
    assert.ok(spacing > .45 && spacing < .60);
    assert.ok(cowl.width > ship.width * .20);
    assert.ok(tail.width < cowl.width * .65);
    assert.ok(Math.abs(tail.center - cowl.center) < 1);
  }
});
