import test from 'node:test';
import assert from 'node:assert/strict';
import { VIEW_DEFAULTS, createView, predictionComplete, grade } from '../src/view.js';

const ALL_RIGHT = { fBA: 1, fAB: -1, fAC: 1 };
const pickAll = (v, p) => { for (const k of Object.keys(p)) v.pick(k, p[k]); };

test('defaults: ground, nothing picked, not checked', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(VIEW_DEFAULTS)), { frame: 'ground', pred: { fBA: 0, fAB: 0, fAC: 0 }, checked: false });
  assert.deepEqual(createView().get(), { frame: 'ground', pred: { fBA: 0, fAB: 0, fAC: 0 }, checked: false });
});

test('predictionComplete needs all three', () => {
  assert.equal(predictionComplete({ fBA: 1, fAB: -1, fAC: 0 }), false);
  assert.equal(predictionComplete({ fBA: 1, fAB: 1, fAC: -1 }), true);
});

test('grade: right count, wrong keys in the order fBA, fAB, fAC', () => {
  assert.deepEqual(grade(ALL_RIGHT), { right: 3, wrong: [] });
  assert.deepEqual(grade({ fBA: -1, fAB: -1, fAC: -1 }), { right: 1, wrong: ['fBA', 'fAC'] });
  assert.deepEqual(grade({ fBA: -1, fAB: 1, fAC: -1 }), { right: 0, wrong: ['fBA', 'fAB', 'fAC'] });
});

test('check needs three picks', () => {
  const v = createView(); v.pick('fBA', 1); v.pick('fAB', -1); v.check();
  assert.equal(v.get().checked, false);
  v.pick('fAC', 1); v.check();
  assert.equal(v.get().checked, true);
});

test('pick refused after check', () => {
  const v = createView(); pickAll(v, ALL_RIGHT); v.check(); v.pick('fBA', -1);
  assert.equal(v.get().pred.fBA, 1);
});

test('retry clears picks and check, keeps the frame', () => {
  const v = createView({ frame: 'wedge' }); pickAll(v, ALL_RIGHT); v.check(); v.retry();
  assert.deepEqual(v.get(), { frame: 'wedge', pred: { fBA: 0, fAB: 0, fAC: 0 }, checked: false });
});

test('reset returns to the loaded frame, no picks, not checked', () => {
  const v = createView({ frame: 'wedge' }); v.set({ frame: 'ground' }); pickAll(v, ALL_RIGHT); v.check(); v.reset();
  assert.deepEqual(v.get(), { frame: 'wedge', pred: { fBA: 0, fAB: 0, fAC: 0 }, checked: false });
});

test('subscribers get copies, and only on a change', () => {
  const v = createView(), seen = [];
  v.subscribe(s => seen.push(s));
  v.pick('fBA', 1); v.pick('fBA', 1);
  assert.equal(seen.length, 1);
  seen[0].pred.fBA = -1; seen[0].frame = 'x';
  assert.equal(v.get().pred.fBA, 1); assert.equal(v.get().frame, 'ground');
});

test('get returns a copy', () => {
  const v = createView(), g = v.get(); g.pred.fAC = 1;
  assert.equal(v.get().pred.fAC, 0);
});

test('unsubscribe stops updates', () => {
  const v = createView(); let n = 0; const off = v.subscribe(() => n++);
  off(); v.set({ frame: 'wedge' });
  assert.equal(n, 0);
});
