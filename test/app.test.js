import test from 'node:test';
import assert from 'node:assert/strict';
import { stubElement } from './stub-dom.js';
import { nb } from './nb.js';

// Runs src/app.js against a stub page, as the browser does on load: the module wires everything and draws once.
// Each call imports a fresh copy (the query string defeats the module cache).
const IDS = ['fig', 'pred-status', 'check', 'retry', 'hint', 'frame-ground', 'frame-block', 'push', 'reset'];
let boots = 0;
async function boot(search = '', clock = null, reduced = false) {
  const els = {};
  const focusable = (n) => { n.focus = function () { globalThis.document.activeElement = this; }; return n; };
  for (const id of IDS) els[id] = focusable(stubElement(id === 'fig' ? 'svg' : 'div'));
  globalThis.document = {
    title: '',
    getElementById: (id) => { assert.ok(els[id], `app.js looked up #${id}, which the stub page lacks`); return els[id]; },
    createElementNS: (ns, name) => focusable(stubElement(name)),
    activeElement: null
  };
  globalThis.location = { search };
  globalThis.window = {};
  globalThis.matchMedia = (q) => ({ matches: reduced && q === '(prefers-reduced-motion: reduce)' });
  if (clock) { globalThis.requestAnimationFrame = (fn) => { clock.frames.push(fn); return clock.frames.length; }; globalThis.performance = { now: () => clock.t }; }
  else delete globalThis.requestAnimationFrame;
  await import(`../src/app.js?boot=${++boots}`);
  return { els };
}
const walk = (n, out = []) => { out.push(n); n.children.forEach(c => walk(c, out)); return out; };
const cls = (n) => (n.attrs.class || '').split(/\s+/);
const has = (els, c) => walk(els.fig).some(n => cls(n).includes(c));
const end = (els, key, sign) => walk(els.fig).find(n => n.attrs['data-key'] === key && n.attrs['data-sign'] === String(sign));
const pickAll = (els, p = { fBA: 1, fAB: -1, fAC: 1 }) => { for (const [k, s] of Object.entries(p)) end(els, k, s).fire('click'); };
const xLabel = (els) => els.fig.children.filter(n => n.tag === 'text' && cls(n).includes('xdim')).map(n => n.textContent);
const pressed = (els, id) => els[id].attrs['aria-pressed'];

test('loads in the default state: titled, drawn, Ground pressed, nothing picked, Check disabled', async () => {
  const { els } = await boot('');
  assert.equal(document.title, 'When does B slip?');
  assert.ok(has(els, 'block-A') && has(els, 'force-NAB') && has(els, 'hit'));
  assert.equal(pressed(els, 'frame-ground'), 'true'); assert.equal(pressed(els, 'frame-block'), 'false');
  assert.equal(els.check.disabled, true); assert.equal(els.retry.hidden, true);
  assert.equal(els['pred-status'].textContent, 'Click an end of each ? to choose friction’s direction');
  assert.equal(els.hint.innerHTML, '0 of 3 chosen.');
});

test('?frame=block presses Block B and draws B\'s frame', async () => {
  const { els } = await boot('?frame=block');
  assert.equal(pressed(els, 'frame-block'), 'true'); assert.ok(has(els, 'motion-floor'));
});

test('an old ?frame=wedge link opens on Ground (Wedge A is gone)', async () => {
  const { els } = await boot('?frame=wedge');
  assert.equal(pressed(els, 'frame-ground'), 'true'); assert.equal(pressed(els, 'frame-block'), 'false'); assert.ok(has(els, 'motion-B'));
});

test('foreign keys ignored: a link from the other wedge pages loads the default page', async () => {
  const { els } = await boot('?theta=25&mu=0.10&fbd=point&frame=moon');
  assert.equal(pressed(els, 'frame-ground'), 'true'); assert.ok(has(els, 'hit')); assert.ok(!has(els, 'fric-true'));
});

test('a click picks, Check waits for three, then grades', async () => {
  const { els } = await boot('');
  end(els, 'fBA', 1).fire('click');
  assert.ok(has(els, 'fric-fBA')); assert.equal(els.check.disabled, true); assert.equal(els.hint.innerHTML, '1 of 3 chosen.');
  els.check.fire('click');
  assert.ok(!has(els, 'fric-true'), 'Check by keyboard with one pick does nothing');
  end(els, 'fAB', -1).fire('click'); end(els, 'fAC', -1).fire('click');
  assert.equal(els.check.disabled, false);
  els.check.fire('click');
  assert.ok(has(els, 'fric-true') && !has(els, 'hit'));
  assert.equal(els['pred-status'].textContent, '2 of 3 right');
  assert.equal(els['pred-status'].attrs.class, 'status bad');
  assert.equal(els.retry.hidden, false); assert.equal(els.check.disabled, true);
  assert.deepEqual(xLabel(els), [nb('x = 1.65~ft')]);
});

test('Try again clears the check and the picks', async () => {
  const { els } = await boot('');
  pickAll(els); els.check.fire('click'); els.retry.fire('click');
  assert.equal(els.retry.hidden, true); assert.ok(!has(els, 'fric-true') && !has(els, 'fric-pick') && has(els, 'hit'));
  assert.deepEqual(xLabel(els), ['x']);
});

test('the frame buttons switch the view; picks and grading stay', async () => {
  const { els } = await boot('');
  pickAll(els); els.check.fire('click'); els['frame-block'].fire('click');
  assert.equal(pressed(els, 'frame-block'), 'true'); assert.ok(has(els, 'motion-floor') && has(els, 'fric-true'));
  els['frame-ground'].fire('click'); assert.ok(has(els, 'motion-A'));
});

test('Reset returns to the loaded view: the link\'s frame, no picks, not checked', async () => {
  const { els } = await boot('?frame=block');
  els['frame-ground'].fire('click'); pickAll(els); els.check.fire('click'); els.reset.fire('click');
  assert.equal(pressed(els, 'frame-block'), 'true'); assert.ok(has(els, 'hit') && !has(els, 'fric-true'));
  assert.equal(els.retry.hidden, true);
});

test('push runs on the animation clock: Pushing… while moving, the x dimension hidden, then back', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  els.push.fire('click');
  assert.equal(els.push.attrs['aria-disabled'], 'true'); assert.equal(els.push.textContent, 'Pushing…');
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  step(0); step(500);
  assert.deepEqual(xLabel(els), [], 'x hidden while moving');
  els.push.fire('click'); assert.equal(clock.frames.length, 1, 'a second click does not start a second push');
  step(2250); assert.equal(els.push.attrs['aria-disabled'], 'true', 'still Pushing… while P fades back in');
  step(2350);
  assert.equal(els.push.attrs['aria-disabled'], 'false'); assert.equal(els.push.textContent, '▶ Push'); assert.deepEqual(xLabel(els), ['x']);
  assert.equal(clock.frames.length, 0, 'the push stops');
});

// P fades (Todd, 2026-12-03): gone before the blocks slide back, back in once they are home.
const pOpacity = (els) => { const p = walk(els.fig).find(n => cls(n).includes('force-P')); return p.attrs.opacity === undefined ? 1 : Number(p.attrs.opacity); };
test('push: P fades out at the end of the hold, is hidden while the blocks return, and fades back in once home', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0); step(500);
  assert.equal(pOpacity(els), 1, 'full while pushed out');
  step(1150); assert.ok(Math.abs(pOpacity(els) - 0.5) < 0.01, `half at 1150: ${pOpacity(els)}`);
  step(1600); assert.equal(pOpacity(els), 0, 'gone while returning');
  step(2100); assert.ok(Math.abs(pOpacity(els) - 0.5) < 0.01, 'half way back in');
  step(2350); assert.equal(pOpacity(els), 1, 'full once done');
});

test('a ring click mid-fade redraws with the fade (P does not flash back)', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0); step(1600);
  end(els, 'fBA', 1).fire('click');
  assert.ok(has(els, 'fric-fBA')); assert.equal(pOpacity(els), 0);
});

test('Reset or a frame switch mid-fade brings P back at once', async () => {
  for (const id of ['reset', 'frame-block']) {
    const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
    const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
    els.push.fire('click'); step(0); step(1600);
    els[id].fire('click');
    assert.equal(pOpacity(els), 1, id);
  }
});

test('reduced motion: P never fades', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock, true);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0);
  for (const t of [600, 1150, 1250]) { step(t); assert.equal(pOpacity(els), 1, `${t}`); }
});

test('reset during a push stops it at the start; the stale frame does nothing; Push works again', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0); step(400);
  const stale = clock.frames.slice();
  els.reset.fire('click');
  assert.equal(els.push.attrs['aria-disabled'], 'false'); assert.equal(els.push.textContent, '▶ Push'); assert.deepEqual(xLabel(els), ['x']);
  clock.frames.length = 0; stale.forEach(fn => fn(600));
  assert.deepEqual(xLabel(els), ['x'], 'the cancelled push does not redraw');
  assert.equal(clock.frames.length, 0, 'and does not ask for another frame');
  els.push.fire('click'); assert.equal(els.push.attrs['aria-disabled'], 'true');
});

test('a frame switch during a push stops it too', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0); step(400);
  els['frame-block'].fire('click');
  assert.equal(els.push.attrs['aria-disabled'], 'false'); assert.deepEqual(xLabel(els), ['x']);
});

test('reduced motion: the push jumps to the end, holds, and jumps back (no tween)', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock, true);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0);
  const A = () => walk(els.fig).find(n => cls(n).includes('block-A')).attrs.points.split(' ')[0];
  assert.equal(A(), '128,290', 'at the end at once');
  step(1200); assert.equal(A(), '128,290');
  step(1350); assert.equal(A(), '150,290'); assert.equal(els.push.attrs['aria-disabled'], 'false');
});

test('push is a no-op without an animation clock and never throws', async () => {
  const { els } = await boot('');
  els.push.fire('click');
  assert.notEqual(els.push.attrs['aria-disabled'], 'true');
});

test('keyboard pick keeps focus on that ring after the redraw', async () => {
  const { els } = await boot('');
  const e = end(els, 'fAB', 1);
  e.focus(); e.fire('keydown', { key: 'Enter', preventDefault() {} });
  const now = document.activeElement;
  assert.ok(now && now !== e, 'the old element is gone after the redraw');
  assert.equal(now.attrs['data-key'], 'fAB'); assert.equal(now.attrs['data-sign'], '1');
});

// ---- keyboard focus survives the controls that hide or disable themselves --------------------------------------
test('Check moves focus to Try again (Check disables itself)', async () => {
  const { els } = await boot('');
  pickAll(els); els.check.focus(); els.check.fire('click');
  assert.equal(document.activeElement, els.retry);
});

test('Try again moves focus to the first ring (Try again hides itself)', async () => {
  const { els } = await boot('');
  pickAll(els); els.check.fire('click'); els.retry.focus(); els.retry.fire('click');
  const now = document.activeElement;
  assert.equal(now.attrs['data-key'], 'fBA'); assert.equal(now.attrs['data-sign'], '1');
});

test('Push stays focusable while moving: aria-disabled, never disabled', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0); step(400);
  assert.notEqual(els.push.disabled, true); assert.equal(els.push.attrs['aria-disabled'], 'true');
  step(2350); assert.notEqual(els.push.disabled, true); assert.equal(els.push.attrs['aria-disabled'], 'false');
});

// ---- a click on a ring during a push is not lost -------------------------------------------------------------------
test('during a push the diagrams are not redrawn: a ring under the pointer survives the frames and its click picks', async () => {
  const clock = { t: 0, frames: [] }, { els } = await boot('', clock);
  const step = (t) => { clock.t = t; const f = clock.frames.splice(0); f.forEach(fn => fn(t)); };
  els.push.fire('click'); step(0); step(300);
  const ring = end(els, 'fBA', 1);
  step(500); step(700);
  assert.ok(walk(els.fig).includes(ring), 'the same ring element is still in the figure');
  ring.fire('click');
  assert.ok(has(els, 'fric-fBA'), 'the pick is drawn');
});

test('the harness hook exists only with ?harness=1', async () => {
  await boot('');
  assert.equal(typeof window.__wsSetAnim, 'undefined');
  const { els } = await boot('?harness=1');
  window.__wsSetAnim(1);
  assert.deepEqual(xLabel(els), []);
  window.__wsSetAnim(0);
  assert.deepEqual(xLabel(els), ['x']);
});

// The Livelier poll (Todd, 2026-12-02): the first Check sends f_BA's choice once (0 = down A's face, 1 = up).
function livelier() {
  const L = { state: 'open', sent: [], answer: (v) => L.sent.push(v), onState: (f) => f(L.state) };
  return L;
}

test('Livelier: the first complete Check sends f_BA\'s choice once; Try again and a second Check send nothing more', async () => {
  const { els } = await boot();
  const L = globalThis.window.Livelier = livelier();
  end(els, 'fBA', -1).fire('click'); end(els, 'fAB', -1).fire('click');
  els.check.fire('click');
  assert.deepEqual(L.sent, [], 'an incomplete Check sends nothing');
  end(els, 'fAC', 1).fire('click');
  els.check.fire('click');
  assert.deepEqual(L.sent, [1], 'up A\'s face is choice 1');
  els.retry.fire('click'); pickAll(els, { fBA: 1, fAB: -1, fAC: 1 }); els.check.fire('click');
  assert.deepEqual(L.sent, [1], 'the second Check does not replace the first answer');
});

test('Livelier: a down pick is choice 0', async () => {
  const { els } = await boot();
  const L = globalThis.window.Livelier = livelier();
  pickAll(els, { fBA: 1, fAB: 1, fAC: 1 }); els.check.fire('click');
  assert.deepEqual(L.sent, [0]);
});

test('Livelier: without it, Check works as before and nothing throws', async () => {
  const { els } = await boot();
  assert.equal(globalThis.window.Livelier, undefined);
  assert.doesNotThrow(() => { pickAll(els); els.check.fire('click'); });
  assert.ok(has(els, 'fric-true'));
});
