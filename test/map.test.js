import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mercator, munich, project} from '../geo.js';
import {buildingAt, cartography} from '../map.js';

test('Height comparison selects a single building with a courtyard from a grouped feature', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, 'assets/8719-5686.pbf');
    return new Response(await readFile(new URL('../' + url, import.meta.url)));
  });
  const building = await buildingAt(mercator(11.58939761, 48.12960994));
  assert.equal(building.value, 5);
  assert.equal(building.footprint.length, 2);
  assert.deepEqual(building.footprint.map(ring => ring.length), [11, 7]);
  assert.equal(await buildingAt(mercator(11.58953279, 48.12935262)), undefined);
});

test('Rotated maps fit the tile cache and retain the Munich aerial image', t => {
  const requests = [], drawn = [];
  globalThis.Image = class {
    naturalWidth = 256;
    dataset = {};
    set src(url) { this.url = url; requests.push(url); }
  };
  globalThis.devicePixelRatio = 1;
  globalThis.document = {querySelector: () => ({})};
  t.after(() => {
    delete globalThis.Image;
    delete globalThis.devicePixelRatio;
    delete globalThis.document;
  });
  const ctx = {
    setTransform() {}, clearRect() {}, save() {}, transform() {}, restore() {},
    drawImage(image) { drawn.push(image.url); }
  };
  const draw = cartography({getContext: () => ctx}, () => {});
  const view = (center, scale) => project({
    center, anchor: center, scale, pitch: 72, bearing: 45, heading: 0
  }, 3840, 2160, 1920, 1080);

  const berlin = view(mercator(13.405, 52.52), 1);
  for (const layer of ['aerial', 'streets']) {
    requests.length = 0;
    draw(berlin, layer);
    assert.ok(requests.length > 0 && requests.length <= 240, layer);
    requests.length = 0;
    draw(berlin, layer);
    assert.equal(requests.length, 0);
  }
  draw(view(munich, .5), 'aerial');
  assert.ok(drawn.includes('assets/munich.jpg'));
  requests.length = 0;
  draw(view(munich, 5), 'aerial');
  assert.equal(requests.length, 0);
});
