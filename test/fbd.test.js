import test from 'node:test';
import assert from 'node:assert/strict';
import { stubElement, installSvgDocument } from './stub-dom.js';
import { drawFbd, fbdArrows, frictionSlots, fbdLayout, FBD_BODIES, FBD_TITLES, K } from '../src/fbd.js';
import { solve, FRICTION_TRUTH } from '../src/physics.js';
import { VIEW_DEFAULTS, grade } from '../src/view.js';

installSvgDocument();

// The extended free-body diagrams, x 440-740: block B above, wedge A below, one force scale K for every arrow.
const near = (a, b, msg, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);
const cls = (n) => (n.attrs.class || '').split(/\s+/);
const walk = (n, out = []) => { out.push(n); n.children.forEach(c => walk(c, out)); return out; };
const R = solve();
const KEYS = ['fBA', 'fAB', 'fAC'];
const PICKS = [];
for (const a of [0, 1, -1]) for (const b of [0, 1, -1]) for (const c of [0, 1, -1]) PICKS.push({ fBA: a, fAB: b, fAC: c });
const COMPLETE = PICKS.filter(p => KEYS.every(k => p[k] !== 0));
const STATES = [...PICKS.map(pred => ({ pred, checked: false })), ...COMPLETE.map(pred => ({ pred, checked: true }))];
function draw(pred = VIEW_DEFAULTS.pred, checked = false, onPick = () => {}) {
  const svg = stubElement('svg');
  drawFbd(svg, { ...VIEW_DEFAULTS, pred: { ...pred }, checked }, onPick);
  return { svg, all: walk(svg) };
}
const arrow = (id) => fbdArrows().find(a => a.id === id);
const len = (a) => Math.hypot(a.to.x - a.from.x, a.to.y - a.from.y);
const unit = (a) => { const L = len(a); return { x: (a.to.x - a.from.x) / L, y: (a.to.y - a.from.y) / L }; };
const N_SVG = { x: 5 / 13, y: -12 / 13 }, DOWN_SVG = { x: 12 / 13, y: 5 / 13 };

test('the force scale is 0.03 units per lb', () => { assert.equal(K, 0.03); });

test('arrow lengths are K × magnitude', () => {
  for (const [id, mag] of [['P', R.P], ['WB', 490], ['WA', 490], ['NBA', R.NBA], ['NAB', R.NAB], ['Fs', R.Fs], ['NAC', R.NAC]]) near(len(arrow(id)), K * mag, id, 0.01);
});

test('directions: N_BA along A\'s outward normal, N_AB opposite, F_s +x, N_AC up, W down, P 30° below horizontal to the left', () => {
  const u = (id) => unit(arrow(id));
  near(u('NBA').x, N_SVG.x, 'NBA x'); near(u('NBA').y, N_SVG.y, 'NBA y');
  near(u('NAB').x, -N_SVG.x, 'NAB x'); near(u('NAB').y, -N_SVG.y, 'NAB y');
  near(u('NAB').x + u('NBA').x, 0, 'partners x'); near(u('NAB').y + u('NBA').y, 0, 'partners y');
  assert.deepEqual([u('Fs').x, u('Fs').y], [1, 0]);
  assert.deepEqual([u('NAC').x, u('NAC').y], [0, -1]);
  for (const id of ['WA', 'WB']) assert.deepEqual([u(id).x, u(id).y], [0, 1]);
  near(u('P').x, -Math.cos(Math.PI / 6), 'P x'); near(u('P').y, 0.5, 'P y');
});

// The polygon's centroid (shoelace): the centre of a uniform block.
function centroid(poly) {
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length], c = x0 * y1 - x1 * y0;
    A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
  }
  return { x: cx / (3 * A), y: cy / (3 * A) };
}

// Todd, 2026-12-03: each weight starts at its block's centre and points down (and so stays inside the block).
test('W_B and W_A start at their blocks\' centroids and point down, inside the block', () => {
  for (const [id, body] of [['WB', 'B'], ['WA', 'A']]) {
    const a = arrow(id), c = centroid(FBD_BODIES[body]);
    near(a.from.x, c.x, `${id} tail x`, 0.01); near(a.from.y, c.y, `${id} tail y`, 0.01);
    assert.ok(edgeDist(a.to, FBD_BODIES[body]) > 3, `${id}: the tip stays inside the block`);
  }
});

// distance from a point to a polygon's nearest edge
function edgeDist(p, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy));
  }
  return best;
}

test('contact forces end on their surfaces and push on their bodies; P\'s tip is B\'s top-right corner', () => {
  for (const [id, body] of [['NBA', 'B'], ['NAB', 'A'], ['NAC', 'A'], ['Fs', 'A'], ['P', 'B']]) near(edgeDist(arrow(id).to, FBD_BODIES[body]), 0, id, 0.01);
  near(arrow('P').to.x, FBD_BODIES.B[1][0], 'P tip x'); near(arrow('P').to.y, FBD_BODIES.B[1][1], 'P tip y');
});

test('the bodies are the scene\'s shapes at 0.8: B\'s bottom on a 5-12 slope, A\'s face too', () => {
  const B = FBD_BODIES.B, A = FBD_BODIES.A;
  near((B[2][1] - B[3][1]) / (B[2][0] - B[3][0]), 5 / 12, 'B bottom');
  near((A[2][1] - A[1][1]) / (A[2][0] - A[1][0]), 5 / 12, 'A face');
  near(B[1][0] - B[0][0], 152, 'B width'); near(A[3][0] - A[0][0], 148, 'A width');
});

test('three slots: two along the face, f_AC along the floor, reach 30, the f_AC slot clear of N_AC', () => {
  const s = frictionSlots();
  assert.deepEqual(s.map(x => x.key), KEYS);
  for (const x of s) assert.equal(x.reach, 30);
  near(s[0].axis.x, DOWN_SVG.x, 'fBA axis'); near(s[1].axis.y, DOWN_SVG.y, 'fAB axis');
  assert.deepEqual([s[2].axis.x, s[2].axis.y], [1, 0]);
  assert.ok(Math.abs(arrow('NAC').to.x - s[2].origin.x) > 30 + 12 + 6, 'rings clear N_AC');
});

test('rings are buttons: role, tabindex, data-key, data-sign, aria-pressed and a label naming the force and way', () => {
  const { all } = draw({ fBA: 1, fAB: 0, fAC: 0 });
  const hits = all.filter(n => cls(n).includes('hit'));
  assert.equal(hits.length, 6);
  for (const h of hits) {
    assert.equal(h.attrs.role, 'button'); assert.equal(h.attrs.tabindex, '0');
    assert.ok(KEYS.includes(h.attrs['data-key'])); assert.ok(['1', '-1'].includes(h.attrs['data-sign']));
  }
  const on = hits.filter(h => h.attrs['aria-pressed'] === 'true');
  assert.deepEqual(on.map(h => [h.attrs['data-key'], h.attrs['data-sign']]), [['fBA', '1']]);
  const lab = (k, s) => hits.find(h => h.attrs['data-key'] === k && h.attrs['data-sign'] === s).attrs['aria-label'];
  assert.equal(lab('fBA', '1'), 'friction on B from A: point down A’s face');
  assert.equal(lab('fAB', '-1'), 'friction on A from B: point up A’s face');
  assert.equal(lab('fAC', '1'), 'friction on A from floor C: point right');
  assert.equal(lab('fAC', '-1'), 'friction on A from floor C: point left');
});

test('a click, Enter or Space on a ring picks it; other keys do nothing', () => {
  const got = [], { all } = draw(VIEW_DEFAULTS.pred, false, (k, s) => got.push([k, s]));
  const h = (k, s) => all.find(n => n.attrs['data-key'] === k && n.attrs['data-sign'] === s);
  h('fAB', '-1').fire('click');
  let prevented = 0; const ev = (key) => ({ key, preventDefault: () => { prevented++; } });
  h('fAC', '1').fire('keydown', ev('Enter')); h('fBA', '1').fire('keydown', ev(' ')); h('fBA', '-1').fire('keydown', ev('a'));
  assert.deepEqual(got, [['fAB', -1], ['fAC', 1], ['fBA', 1]]);
  assert.equal(prevented, 2);
});

test('no true friction before Check, in any of the 27 pick states; a pick draws its arrow and label', () => {
  for (const p of PICKS) {
    const { all } = draw(p);
    assert.equal(all.filter(n => cls(n).includes('fric-true')).length, 0);
    for (const k of KEYS) assert.equal(all.filter(n => cls(n).includes(`fric-${k}`)).length, p[k] === 0 ? 0 : 1, `${k} ${JSON.stringify(p)}`);
    assert.equal(all.filter(n => cls(n).includes('ask')).length, KEYS.filter(k => p[k] === 0).length, 'one ? per open slot');
  }
});

test('after Check: no rings, the true frictions at scale (never shorter than the slot), wrong picks dashed, one mark each', () => {
  const slot = Object.fromEntries(frictionSlots().map(s => [s.key, s]));
  for (const p of COMPLETE) {
    const { all } = draw(p, true), g = grade(p);
    assert.equal(all.filter(n => cls(n).includes('hit')).length, 0);
    for (const k of KEYS) {
      const t = all.find(n => cls(n).includes('fric-true') && cls(n).includes(`fric-${k}`)).children[0].attrs;
      const dx = Number(t.x2) - Number(t.x1), dy = Number(t.y2) - Number(t.y1), L = Math.hypot(dx, dy);
      near(dx / L, slot[k].axis.x * FRICTION_TRUTH[k], `${k} dir x`); near(dy / L, slot[k].axis.y * FRICTION_TRUTH[k], `${k} dir y`);
      near(L, Math.max(K * (k === 'fAC' ? R.fAC : R.fBA), 30), `${k} length`, 0.01);
    }
    assert.equal(all.filter(n => cls(n).includes('fric-wrong')).length, g.wrong.length);
    assert.equal(all.filter(n => cls(n).includes('mark-ok')).length, g.right);
    assert.equal(all.filter(n => cls(n).includes('mark-bad')).length, g.wrong.length);
  }
});

test('each ✓/✗ mark names its force for a screen reader', () => {
  const on = { fBA: 'friction on B from A', fAB: 'friction on A from B', fAC: 'friction on A from floor C' };
  for (const p of COMPLETE) {
    const { all } = draw(p, true), g = grade(p);
    const labels = all.filter(n => /mark-(ok|bad)/.test(cls(n))).map(n => n.attrs['aria-label']).sort();
    assert.deepEqual(labels, KEYS.map(k => `${on[k]}: ${g.wrong.includes(k) ? 'wrong' : 'right'}`).sort(), JSON.stringify(p));
  }
});

// ---- layout: every label box clear of the others, the bodies, the rings and the arrows ----------------------------------
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
function inPoly([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function boxHitsPoly(b, poly) {
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) if (inPoly([b.x0 + (b.x1 - b.x0) * i / 4, b.y0 + (b.y1 - b.y0) * j / 2], poly)) return true;
  return poly.some(([x, y]) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1);
}
function boxHitsSeg(b, s, pad = 4) {
  for (let i = 0; i <= 20; i++) {
    const x = s.from.x + (s.to.x - s.from.x) * i / 20, y = s.from.y + (s.to.y - s.from.y) * i / 20;
    if (x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad) return true;
  }
  return false;
}

function inPolyT(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
test('labels clear in every state: no label touches another label, a body, a ring, a ? bubble, a mark or any arrow', () => {
  for (const st of STATES) {
    const L = fbdLayout({ ...VIEW_DEFAULTS, ...st });
    const tag = JSON.stringify(st);
    for (let i = 0; i < L.labels.length; i++) {
      const a = L.labels[i].box;
      for (let j = i + 1; j < L.labels.length; j++) assert.ok(!overlap(a, L.labels[j].box), `${L.labels[i].id} and ${L.labels[j].id} ${tag}`);
      const ownW = { WB: 'B', WA: 'A' }[L.labels[i].id];        // a weight's label sits inside its own block, beside its arrow
      for (const body of ['A', 'B']) if (body !== ownW) assert.ok(!boxHitsPoly(a, FBD_BODIES[body]), `${L.labels[i].id} on body ${body} ${tag}`);
      if (ownW) for (const [x, y] of [[a.x0, a.y0], [a.x1, a.y0], [a.x0, a.y1], [a.x1, a.y1]]) assert.ok(inPolyT(x, y, FBD_BODIES[ownW]), `${L.labels[i].id} pokes out of ${ownW} ${tag}`);
      for (const r of L.obstacles) assert.ok(!overlap(a, r.box), `${L.labels[i].id} on ${r.id} ${tag}`);
      for (const s of L.arrows) assert.ok(!boxHitsSeg(a, s), `${L.labels[i].id} on arrow ${s.id} ${tag}`);
    }
    assert.equal(L.labels.length, 7 + KEYS.filter(k => st.checked || st.pred[k] !== 0).length, `label count ${tag}`);
  }
});

// The browser harness measures an arrow as its painted bounding RECTANGLE (head half-width 8), not its segment: a label
// beside a diagonal arrow can clear the segment yet sit inside the rectangle.
const arrowRect = (s) => ({ x0: Math.min(s.from.x, s.to.x) - 8, x1: Math.max(s.from.x, s.to.x) + 8, y0: Math.min(s.from.y, s.to.y) - 8, y1: Math.max(s.from.y, s.to.y) + 8 });
test('labels clear of every arrow\'s bounding rectangle in every state (the harness\'s rule)', () => {
  for (const st of STATES) {
    const L = fbdLayout({ ...VIEW_DEFAULTS, ...st });
    for (const l of L.labels) for (const s of L.arrows) assert.ok(!overlap(l.box, arrowRect(s)), `${l.id} inside the rectangle of arrow ${s.id} ${JSON.stringify(st)}`);
  }
});

test('each friction label reads as its own body\'s: at most 0.6 times as far from its body as from the other, f_BA and f_AB side by side, not stacked', () => {
  const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const polyD = (p, P) => Math.min(...P.map((a, i) => segD(p, a, P[(i + 1) % P.length])));
  const own = { fBA: 'B', fAB: 'A', fAC: 'A' }, other = { fBA: 'A', fAB: 'B', fAC: 'B' };
  for (const v of STATES) {
    const L = fbdLayout({ ...VIEW_DEFAULTS, ...v }), at = Object.fromEntries(L.labels.map(l => [l.id, l]));
    for (const k of KEYS) {
      if (!at[k]) continue;
      const b = at[k].box, c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
      const dOwn = polyD(c, FBD_BODIES[own[k]]), dOther = polyD(c, FBD_BODIES[other[k]]);
      assert.ok(dOwn <= 0.6 * dOther, `${JSON.stringify(v)} ${k}: ${dOwn.toFixed(1)} from its body, ${dOther.toFixed(1)} from the other`);
    }
    if (at.fBA && at.fAB) {
      const a = at.fBA.box, b = at.fAB.box;
      assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0, `${JSON.stringify(v)}: f_BA and f_AB labels stacked (x ${a.x0}-${a.x1} and ${b.x0}-${b.x1})`);
    }
  }
});

test('each ✓/✗ mark reads as its own label\'s: at most half as far from it as from any other friction label', () => {
  const gap = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
  for (const pred of COMPLETE) {
    const L = fbdLayout({ ...VIEW_DEFAULTS, pred, checked: true }), at = Object.fromEntries(L.labels.map(l => [l.id, l]));
    for (const m of L.obstacles.filter(o => o.kind === 'mark')) {
      const k = m.id.slice(5), own = gap(m.box, at[k].box), others = KEYS.filter(j => j !== k).map(j => gap(m.box, at[j].box));
      assert.ok(own <= 0.5 * Math.min(...others), `${JSON.stringify(pred)} ${k}: mark ${own.toFixed(1)} from its label, ${Math.min(...others).toFixed(1)} from another`);
    }
  }
});

test('labels clear of the titles "block B" and "wedge A" in every state', () => {
  const titles = FBD_TITLES.map(({ text: t, x, y }) => ({ t, b: { x0: x, x1: x + 9.5 * t.length, y0: y - 14, y1: y + 5 } }));
  assert.deepEqual(FBD_TITLES.map(T => T.text), ['block B', 'wedge A']);
  for (const st of STATES) for (const l of fbdLayout({ ...VIEW_DEFAULTS, ...st }).labels) {
    for (const T of titles) assert.ok(!overlap(l.box, T.b), `${l.id} on title ${T.t} ${JSON.stringify(st)}`);
  }
});

test('inside the diagram area: x 440-740, y 0-345, for every label, arrow, ring and mark', () => {
  for (const st of STATES) {
    const L = fbdLayout({ ...VIEW_DEFAULTS, ...st });
    for (const b of [...L.labels.map(l => l.box), ...L.obstacles.map(o => o.box)]) assert.ok(b.x0 >= 440 && b.x1 <= 740 && b.y0 >= 0 && b.y1 <= 345, JSON.stringify(b));
    for (const s of L.arrows) for (const p of [s.from, s.to]) assert.ok(p.x >= 440 && p.x <= 740 && p.y >= 0 && p.y <= 345, `${s.id} ${JSON.stringify(p)}`);
  }
});

test('drawn labels sit where the layout put them', () => {
  const st = { pred: { fBA: 1, fAB: -1, fAC: -1 }, checked: true };
  const L = fbdLayout({ ...VIEW_DEFAULTS, ...st }), { svg } = draw(st.pred, true);
  for (const l of L.labels) {
    const t = svg.children.find(n => n.tag === 'text' && cls(n).includes(`lab-${l.id}`));
    assert.ok(t, l.id); near(Number(t.attrs.x), l.x, `${l.id} x`, 0.01); near(Number(t.attrs.y), l.y, `${l.id} y`, 0.01);
  }
});

test('texts are top-level class t of at least 16 units; the titles name both bodies', () => {
  const { svg, all } = draw({ fBA: 1, fAB: 1, fAC: 1 }, true);
  const texts = all.filter(n => n.tag === 'text');
  for (const t of texts) { assert.equal(t.parent, svg); assert.ok(cls(t).includes('t')); assert.ok(Number(t.attrs['font-size']) >= 16); }
  const titles = texts.filter(t => cls(t).includes('body')).map(t => t.textContent);
  assert.deepEqual(titles, ['block B', 'wedge A']);
});
