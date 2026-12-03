import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePresets, VIEW_PRESETS } from '../src/presets.js';

test('only the frame is a preset', () => {
  assert.deepEqual(VIEW_PRESETS, { frame: ['ground', 'block'] });
});

test('frame read, trimmed and case-insensitive', () => {
  assert.deepEqual(parsePresets('?frame=BLOCK'), { view: { frame: 'block' } });
  assert.deepEqual(parsePresets('?frame=%20ground%20'), { view: { frame: 'ground' } });
});

test('an unknown frame is dropped', () => {
  assert.deepEqual(parsePresets('?frame=moon'), { view: {} });
  assert.deepEqual(parsePresets('?frame='), { view: {} });
  assert.deepEqual(parsePresets('?frame=wedge'), { view: {} }, 'the old Wedge A frame is gone: Ground');
});

test('foreign keys ignored (links from the other wedge pages)', () => {
  assert.deepEqual(parsePresets('?theta=25&mu=0.10&fbd=point'), { view: {} });
  assert.deepEqual(parsePresets('?theta=25&frame=block&mode=pull'), { view: { frame: 'block' } });
});

test('empty and missing search', () => {
  assert.deepEqual(parsePresets(''), { view: {} });
  assert.deepEqual(parsePresets(undefined), { view: {} });
});
