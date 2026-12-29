import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {model} from '../model.js';

test('Warp nacelles occupy the right fraction of the ship length on each side', () => {
  // Approximate side elevations from Ex Astris Scientia. Ignore the bow
  // and look only at the outboard strip clear of each saucer and pylon.
  for (const [id, fraction, clearOfBow] of [
    ['voyager', .32, .56], ['excelsior', .54, .40], ['enterprise-b', .54, .40],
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
