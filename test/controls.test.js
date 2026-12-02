import test from 'node:test';
import assert from 'node:assert/strict';
import { predictView } from '../src/controls.js';

const v = (pred, checked = false) => ({ frame: 'ground', pred: { fBA: 0, fAB: 0, fAC: 0, ...pred }, checked });
const f = (sub) => `<i class="vec">f</i><sub>${sub}</sub>`;

test('before Check: the instruction, Check waits for three picks, the count as the hint', () => {
  const a = predictView(v({}));
  assert.deepEqual(a, { text: 'Click an end of each ? to choose friction’s direction', cls: 'info', checkDisabled: true, retryHidden: true, hintHtml: '0 of 3 chosen.' });
  const b = predictView(v({ fBA: 1, fAC: -1 }));
  assert.equal(b.checkDisabled, true); assert.equal(b.hintHtml, '2 of 3 chosen.');
  const c = predictView(v({ fBA: 1, fAB: 1, fAC: -1 }));
  assert.equal(c.checkDisabled, false); assert.equal(c.hintHtml, '3 of 3 chosen.');
});

test('all right: ok pill and the summary hint', () => {
  const a = predictView(v({ fBA: 1, fAB: -1, fAC: 1 }, true));
  assert.deepEqual(a, { text: 'All 3 right', cls: 'ok', checkDisabled: true, retryHidden: false,
    hintHtml: 'B slips up A’s face; A slides left into the spring.' });
});

test('two wrong: bad pill, one hint per wrong pick, in the order f_BA, f_AB, f_AC', () => {
  const a = predictView(v({ fBA: -1, fAB: -1, fAC: -1 }, true));
  assert.equal(a.text, '1 of 3 right'); assert.equal(a.cls, 'bad'); assert.equal(a.retryHidden, false); assert.equal(a.checkDisabled, true);
  assert.equal(a.hintHtml, `B is about to slide up A’s face: A’s friction on B points down the face. A slides left into the spring: the floor’s friction on A points right.`);
});

test('the third-law hint names both forces', () => {
  const a = predictView(v({ fBA: 1, fAB: 1, fAC: 1 }, true));
  assert.equal(a.text, '2 of 3 right');
  assert.equal(a.hintHtml, `Third law: ${f('AB')} is opposite ${f('BA')}.`);
});

test('all wrong: none right', () => {
  assert.equal(predictView(v({ fBA: -1, fAB: 1, fAC: -1 }, true)).text, '0 of 3 right');
});
