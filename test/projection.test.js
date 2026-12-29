import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {mercator, munich, offset, project, pinch} from '../geo.js';
import {model, shipView, transform} from '../model.js';
import {referencePoints} from '../overlays.js';

test('Touch zoom and rotation keep both fingertips anchored on tilted maps', () => {
  const projectPhone = state => project(state, 390, 786, 162, 260);
  for (const pitch of [0, 49, 72]) {
    let state = {center:munich, anchor:munich, heading:237, scale:.35, bearing:355, pitch};
    const start = [[70,130], [295,342]], end = [[222,80], [95,395]];
    const locations = start.map(pt => projectPhone(state).world(...pt));
    const points = [...start];
    for (const i of [0, 1]) {
      const change = pinch(state, projectPhone(state), points[i], end[i], points[1-i], 110);
      state = {...state, ...change};
      points[i] = end[i];
      assert.ok(state.bearing >= 0 && state.bearing < 360);
      locations.forEach((place, j) => {
        const [x,y] = projectPhone(state).xy(place);
        assert.ok(Math.hypot(x-points[j][0], y-points[j][1]) < .001);
      });
    }
    assert.equal(pinch(state,projectPhone(state),end[0],end[1],end[0],110), undefined);
  }
});

// Map an arbitrary model vertex through the raster coordinates and CSS matrix.
function screenPoint(view, units) {
  const ox = 237.8, oy = 418.25;
  const [a,b,c,d,e,f] = view.matrix({ox, oy, units});
  const rotate = transform(view.angle, view.pitch);
  return (x,y,z) => {
    const [u,v] = rotate(x,y,z);
    const px = ox + u / units, py = oy + v / units;
    return [a*px + c*py + e, b*px + d*py + f];
  };
}

for (const projection of ['ground', 'spatial']) {
  test(`${projection} projection matches map positions, reference points and altitude`, () => {
    for (const id of ['ranger', 'enterprise-d', 'death-star-2']) {
      const ship = ships.find(s => s.id === id);
      const {length:L, width:W, height:H} = ship;
      const vertices = model(ship, true).surfaces[0].coords;
      const sydney = mercator(151.2, -33.9);
      for (const [heading,bearing,pitch,anchor,center = anchor] of [
        [90, 0, 0, munich], [237, 36, 49, munich],
        [13.5, 306, 72, sydney, offset(sydney, 0, L/4, -W/3)]
      ]) {
        const state = {ship, projection, heading, bearing, pitch, center, anchor, scale:550/L};
        const p = project(state, 1280, 760, 745, 334);
        const view = shipView(p, state);
        const screen = screenPoint(view, L/820);
        const check = ([x,y], [u,v]) => assert.ok(Math.hypot(x-u,y-v) < .0001,
          `${id} at ${pitch}°: [${x}, ${y}] vs [${u}, ${v}]`);

        assert.equal(view.ground, projection === 'ground');
        const refs = referencePoints(state);
        const axes = [[0,-L/2], [0,L/2], [-W/2,0], [W/2,0]];
        axes.forEach(([x,z], i) => check(screen(x,-H/2,z), p.xy(refs[i].point)));
        check(screen(0,H/2,0), p.xy(anchor, view.ground ? 0 : H));
        for (let i = 0; i < vertices.length; i += 3*101) {
          const [x,y,z] = vertices.subarray(i,i+3);
          check(screen(x,y,z), p.local(x,z,view.ground ? 0 : y + H/2));
        }
      }
    }
  });
}
