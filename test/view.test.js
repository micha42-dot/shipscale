import test from 'node:test';
import assert from 'node:assert/strict';
import {ships} from '../data/catalog.js';
import {distance,munich} from '../geo.js';
import {initial,readView,viewHash} from '../view.js';

test('Shared links preserve projection and map angle independently', () => {
  for(const projection of ['spatial','ground']) for(const pitch of [0,49,72]){
    const settings={ship:ships[0],heading:118,bearing:37.5,address:'Munich & vicinity',
      pitch,projection,transparency:47,dims:false,refs:true,layer:'streets'};
    const {anchor,...rest}=readView(viewHash({...settings,anchor:munich}));
    assert.deepEqual(rest,settings);
    assert.ok(distance(anchor,munich)<.01);
  }
});

test('Shared links keep transparency between 0 and 100 percent', () => {
  const base='#ship=enterprise-d';
  assert.equal(readView(base).transparency,0);
  for(const [raw,expected] of [['-1',0],['0',0],['44.8',45],['100',100],['120',100],['invalid',0]]){
    assert.equal(readView(base+'&transparency='+raw).transparency,expected);
  }
});

test('Older and incomplete links default to 3D', () => {
  assert.equal(readView('#ship=enterprise-d&tilt=0').projection,'spatial');
  const view=readView('#ship=enterprise-d&projection=other&tilt=95&angle=invalid');
  assert.equal(view.projection,'spatial');
  assert.equal(view.pitch,72);
  assert.equal(view.heading,initial.heading);
  assert.equal(readView('#ship=unknown'),undefined);
});
