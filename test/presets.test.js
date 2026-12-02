import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePresets, VIEW_PRESETS } from '../src/presets.js';

test('only the frame is a preset', () => {
  assert.deepEqual(VIEW_PRESETS, { frame: ['ground', 'wedge'] });
});

test('frame read, trimmed and case-insensitive', () => {
  assert.deepEqual(parsePresets('?frame=WEDGE'), { view: { frame: 'wedge' } });
  assert.deepEqual(parsePresets('?frame=%20ground%20'), { view: { frame: 'ground' } });
});

test('an unknown frame is dropped', () => {
  assert.deepEqual(parsePresets('?frame=moon'), { view: {} });
  assert.deepEqual(parsePresets('?frame='), { view: {} });
});

test('foreign keys ignored (links from the other wedge pages)', () => {
  assert.deepEqual(parsePresets('?theta=25&mu=0.10&fbd=point'), { view: {} });
  assert.deepEqual(parsePresets('?theta=25&frame=wedge&mode=pull'), { view: { frame: 'wedge' } });
});

test('empty and missing search', () => {
  assert.deepEqual(parsePresets(''), { view: {} });
  assert.deepEqual(parsePresets(undefined), { view: {} });
});
