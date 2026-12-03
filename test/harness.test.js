import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FRICTION_TRUTH } from '../src/physics.js';
import { VIEW_PRESETS, parsePresets } from '../src/presets.js';

// The browser harness holds its OWN COPY of some source values (viewBox, ids, the friction keys and their true ends,
// the frames). It cannot import them (it is pasted into a page), so this test LOADS the harness file (it only defines
// things; nothing runs against a page) and compares SIM with the source and the template.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const harnessSource = readFileSync(join(root, 'tools', 'browser-harness.js'), 'utf8');
const template = readFileSync(join(root, 'src', 'index.template.html'), 'utf8');
const appSource = readFileSync(join(root, 'src', 'app.js'), 'utf8');
const context = { window: {} };
vm.runInNewContext(harnessSource, context, { filename: 'browser-harness.js' });
const H = context.window.H;
const SIM = JSON.parse(JSON.stringify(H.SIM));

test('harness: it loads and exposes its API', () => {
  for (const fn of ['install', 'sweep', 'queries', 'sensitivity', 'budget', 'all', 'checkFigure', 'checkPage', 'views']) assert.equal(typeof H[fn], 'function', fn);
});

test('harness: the viewBox is the template\'s', () => {
  const t = template.match(/<svg id="fig" viewBox="0 0 (\d+) (\d+)"/);
  assert.ok(t);
  assert.deepEqual([SIM.viewBox.w, SIM.viewBox.h], [Number(t[1]), Number(t[2])]);
});

test('harness: every id it looks up exists in the template', () => {
  const ids = [SIM.figId, SIM.controlsId, SIM.resetId, SIM.checkId, SIM.retryId, SIM.pushId, ...SIM.frames.map(f => `frame-${f}`)];
  for (const id of ids) assert.ok(template.includes(`id="${id}"`), `#${id} is in the harness but not in the template`);
});

test('harness: the frames are VIEW_PRESETS.frame, and the true ends are FRICTION_TRUTH', () => {
  assert.deepEqual(SIM.frames, VIEW_PRESETS.frame);
  assert.deepEqual(SIM.viewTruth, Object.fromEntries(Object.entries(FRICTION_TRUTH).map(([k, s]) => [k, String(s)])));
});

test('harness: the sweep visits 27 pick states x 2 frames, 8 checked x 2, 2 push phases x 2: 74 combos', () => {
  const v = H.views();
  assert.equal(v.length, 74);
  assert.equal(v.filter(x => !x.check && x.u === 0).length, 54);
  assert.equal(v.filter(x => x.check).length, 16);
  assert.equal(v.filter(x => x.u > 0).length, 4);
  const keyOf = (x) => JSON.stringify(x);
  assert.equal(new Set(v.map(keyOf)).size, 74, 'no state twice');
  for (const x of v.filter(y => y.check)) for (const k of Object.keys(SIM.viewTruth)) assert.ok(['1', '-1'].includes(x.picks[k]), 'a checked state picks every friction');
  assert.deepEqual([...new Set(v.filter(x => x.u > 0).map(x => x.u))].sort(), [0.5, 1]);
});

test('harness: query probes expect the frame the real preset parser gives', () => {
  const qs = SIM.probes.filter(p => p.query);
  assert.ok(qs.some(p => p.query === '?frame=block'));
  assert.ok(qs.some(p => p.query === '?theta=25&fbd=point'));
  for (const p of qs) assert.equal(parsePresets(p.query).view.frame || 'ground', p.expect.frame, p.query);
});

test('harness: the push hook it uses exists in app.js only behind ?harness=1', () => {
  assert.equal(SIM.animHook, '__wsSetAnim');
  assert.match(appSource, /harness=1[\s\S]{0,80}__wsSetAnim/);
});

test('harness: minimum text 12 px, figure 600 px, both budget windows, real floors', () => {
  assert.equal(SIM.minTextPx, 12);
  assert.equal(SIM.minFigPx, 600);
  assert.deepEqual(SIM.viewport.map(v => [v.width, v.height]), [[800, 750], [1280, 720]]);
  assert.equal(SIM.aboveFold, 650);
  assert.ok(SIM.floors.texts >= 4 && SIM.floors.graphics >= 4);
});

test('harness: the rule texts name what it checks', () => {
  assert.match(harnessSource, /THE RULES/);
  for (const word of ['TOP-LEVEL', 'BLIND SPOT', 'floors', 'clearSpot']) assert.ok(harnessSource.includes(word), word);
});

test('harness: rule 3 tests a text against an arrow\'s own outline, and the sensitivity check gates on a text on a shaft', () => {
  assert.match(harnessSource, /const on = shapes\.has\(g\) \? hits\(x\.b, g\.b\) && shapes\.get\(g\)\.some\(p => polyHits\(p, x\.b\)\) : hits\(x\.b, g\.b\);/);
  assert.match(harnessSource, /r\.flagged = [^;]*r\.shaftCaught/);
});
