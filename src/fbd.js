import { el, COLORS } from './svg.js';
import { solve, FRICTION_TRUTH, P_DEG, RAD } from './physics.js';
import { forceArrow, sceneText, vecMark } from './scene.js';
import { grade } from './view.js';

// The extended free-body diagrams, right part of the figure (x 440-740): block B above, wedge A below, each the scene's
// shape at 0.8. One force scale K for every arrow. Friction is the student's prediction until they check: before the
// check no true friction direction is drawn anywhere. After it: the true frictions (never shorter than a slot's reach,
// so a small one still shows its way), a wrong pick dashed red beside it, and a tick or a cross by each label.
// Names: the first subscript is the body acted on (N_AB is on A from B).
export const K = 0.03;                 // units per lb
const REACH = 30;                       // a friction slot's half-length: where its two rings sit
const AREA = { x0: 442, x1: 738, y0: 2, y1: 343 };
const N_SVG = { x: 5 / 13, y: -12 / 13 };      // A's outward normal, svg coordinates (y down)
const DOWN_SVG = { x: 12 / 13, y: 5 / 13 };    // down A's face

// B: top-left, top-right (P's corner), low end of its slanted bottom, high end. A: bottom-left, top-left, low right end
// of its face, bottom-right. The scene's shapes scaled by 0.8.
const B_X = 505;
const B_Y = 40;
const A_X = 540;
const A_Y = 190;
export const FBD_BODIES = Object.freeze({
  B: Object.freeze([[B_X, B_Y], [B_X + 152, B_Y], [B_X + 152, B_Y + 0.8 * (30.5 + 190 * 5 / 12)], [B_X, B_Y + 0.8 * 30.5]]),
  A: Object.freeze([[A_X, A_Y + 81.6], [A_X, A_Y], [A_X + 148, A_Y + 148 * 5 / 12], [A_X + 148, A_Y + 81.6]])
});
const onB = (t) => { const [p, q] = [FBD_BODIES.B[3], FBD_BODIES.B[2]]; return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t }; };
const onA = (x) => ({ x, y: A_Y + (x - A_X) * 5 / 12 });
const A_BOTTOM = A_Y + 81.6;

const toTip = (p, u, L) => ({ from: { x: p.x - u.x * L, y: p.y - u.y * L }, to: { x: p.x, y: p.y } });

// The non-friction forces (W, as in wedge_fbd, pushes down on each body's top so its label sits outside the body): [{ id, body, from, to, sym, sub, grad }] in viewBox units.
export function fbdArrows() {
  const r = solve(), c = Math.cos(P_DEG * RAD), s = Math.sin(P_DEG * RAD), down = { x: 0, y: 1 };
  const mk = (id, body, a, sym, sub, grad) => ({ id, body, ...a, sym, sub, grad });
  const B = FBD_BODIES.B;
  return [
    mk('P', 'B', toTip({ x: B[1][0], y: B[1][1] }, { x: -c, y: s }, K * r.P), 'P', '', 'F'),
    mk('WB', 'B', toTip({ x: 595, y: B_Y }, down, K * 490), 'W', 'B', 'W'),
    mk('NBA', 'B', toTip(onB(0.2), N_SVG, K * r.NBA), 'N', 'BA', 'N'),
    mk('Fs', 'A', toTip({ x: A_X, y: 240 }, { x: 1, y: 0 }, K * r.Fs), 'F', 's', 'S'),
    mk('WA', 'A', toTip(onA(556), down, K * 490), 'W', 'A', 'W'),
    mk('NAB', 'A', toTip(onA(670), { x: -N_SVG.x, y: -N_SVG.y }, K * r.NAB), 'N', 'AB', 'N'),
    mk('NAC', 'A', toTip({ x: 660, y: A_BOTTOM }, { x: 0, y: -1 }, K * r.NAC), 'N', 'AC', 'N')
  ];
}

// The three friction slots: where the student's choice sits, along its surface.
export function frictionSlots() {
  const r = solve();
  return [
    { key: 'fBA', origin: onB(0.62), axis: DOWN_SVG, reach: REACH, mag: r.fBA },
    { key: 'fAB', origin: onA(600), axis: DOWN_SVG, reach: REACH, mag: r.fAB },
    { key: 'fAC', origin: { x: 595, y: A_BOTTOM }, axis: { x: 1, y: 0 }, reach: REACH, mag: r.fAC }
  ];
}
const FBD_ON = { fBA: 'friction on B from A', fAB: 'friction on A from B', fAC: 'friction on A from floor C' };
const FBD_WAY = { fBA: { 1: 'down A’s face', '-1': 'up A’s face' }, fAB: { 1: 'down A’s face', '-1': 'up A’s face' }, fAC: { 1: 'right', '-1': 'left' } };
const COLOR_OF = { F: COLORS.F[1], W: COLORS.W[1], N: COLORS.N[1], S: COLORS.S[1], f: COLORS.f[1] };

// ---- layout ----------------------------------------------------------------------------------------------------------
// A label is centred on x with its baseline at y; its box includes the vector arrow drawn over the letter.
const labelBox = (x, y, sub) => { const h = 10 + sub.length * 4.5; return { x0: x - h, x1: x + h, y0: y - 23, y1: y + 7 }; };
const sqBox = (x, y, r) => ({ x0: x - r, x1: x + r, y0: y - r, y1: y + r });
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function hitsPoly(b, poly) {
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) if (inPoly(b.x0 + (b.x1 - b.x0) * i / 4, b.y0 + (b.y1 - b.y0) * j / 2, poly)) return true;
  return poly.some(([x, y]) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1);
}
// An arrow's painted bounding rectangle (head half-width 8): what the browser harness measures it as.
const segRect = (s) => ({ x0: Math.min(s.from.x, s.to.x) - 8, x1: Math.max(s.from.x, s.to.x) + 8, y0: Math.min(s.from.y, s.to.y) - 8, y1: Math.max(s.from.y, s.to.y) + 8 });
function hitsSeg(b, s, pad = 5) {
  if (overlap(b, segRect(s))) return true;
  for (let i = 0; i <= 24; i++) {
    const x = s.from.x + (s.to.x - s.from.x) * i / 24, y = s.from.y + (s.to.y - s.from.y) * i / 24;
    if (x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad) return true;
  }
  return false;
}
const inArea = (b) => b.x0 >= AREA.x0 && b.x1 <= AREA.x1 && b.y0 >= AREA.y0 && b.y1 <= AREA.y1;

// Candidate spots around an arrow (label centres), nearest first: beside the tail, beyond the tail, beside the middle,
// beside the tip.
function spotsFor(a) {
  const L = Math.hypot(a.to.x - a.from.x, a.to.y - a.from.y), u = { x: (a.to.x - a.from.x) / L, y: (a.to.y - a.from.y) / L }, p = { x: -u.y, y: u.x };
  const mid = { x: (a.from.x + a.to.x) / 2, y: (a.from.y + a.to.y) / 2 }, out = [];
  for (const d of [20, 28, 38, 50]) {
    for (const base of [a.from, mid, a.to]) for (const sg of [1, -1]) out.push({ x: base.x + p.x * d * sg, y: base.y + p.y * d * sg });
    out.push({ x: a.from.x - u.x * d, y: a.from.y - u.y * d });
  }
  // then clear of the arrow's rectangle: above, below, left and right of it
  const r = segRect(a), cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  // (a spot is the label box's centre: place() puts the baseline 7.5 below it, the box 15.5 above and 14.5 below)
  for (const d of [0, 4, 10, 20]) for (const dx of [0, -12, 12, -24, 24, -36, 36]) {
    out.push({ x: cx + dx, y: r.y0 - 15 - d }, { x: cx + dx, y: r.y1 + 16 + d });
  }
  for (const d of [0, 10, 20]) out.push({ x: r.x0 - 20 - d, y: cy }, { x: r.x1 + 20 + d, y: cy });
  // and beside its corners (a friction label tucked between its arrow and a ring)
  for (const d of [0, 10]) for (const y of [r.y0, r.y1]) out.push({ x: r.x1 + 20 + d, y }, { x: r.x0 - 20 - d, y });
  return out;
}

// How bad a label box is among what is taken: 10 outside the area, 1 per thing it touches, 0.5 if it does not suit.
const badness = (box, taken, suits) => (inArea(box) ? 0 : 10) + (suits(box) ? 0 : 0.5) + taken.boxes.filter(b => overlap(box, b)).length
  + taken.polys.filter(p => hitsPoly(box, p)).length + taken.segs.filter(s => hitsSeg(box, s)).length;
const spotBoxes = (a, sub) => spotsFor(a).map(c => { const x = Number(c.x.toFixed(2)), y = Number((c.y + 7.5).toFixed(2)); return { x, y, box: labelBox(x, y, sub) }; });
// Places one label among what is taken. -> { x, y, box }, the first free spot that also suits(box) (or the least bad,
// which the tests catch).
function place(a, sub, taken, suits = () => true) {
  let best = null, bestBad = Infinity;
  for (const s of spotBoxes(a, sub)) {
    const bad = badness(s.box, taken, suits);
    if (bad === 0) return s;
    if (bad < bestBad) { best = s; bestBad = bad; }
  }
  return best;
}
// Every free spot that suits, in place()'s order.
const freeSpots = (a, sub, taken, suits) => spotBoxes(a, sub).filter(s => badness(s.box, taken, suits) === 0);
function placeMark(near, taken) {
  const cy = (near.y0 + near.y1) / 2 + 3, out = [[near.x1 + 13, cy], [near.x0 - 13, cy], [(near.x0 + near.x1) / 2, near.y0 - 12], [(near.x0 + near.x1) / 2, near.y1 + 12]];
  for (const [x, y] of out) {
    const box = sqBox(x, y, 10);
    if (inArea(box) && !taken.boxes.some(b => overlap(box, b)) && !taken.polys.some(p => hitsPoly(box, p)) && !taken.segs.some(s => hitsSeg(box, s, 2))) return { x, y, box };
  }
  const [x, y] = out[0];
  return { x, y, box: sqBox(x, y, 10) };
}

// A friction label must read as its own body's: its centre at most 0.6 times as far from its body as from the other, and
// f_BA and f_AB side by side, never stacked in the gap between the bodies (stacked, they read as one pair).
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a[0] - t * dx, p.y - a[1] - t * dy); };
const polyD = (p, P) => Math.min(...P.map((a, i) => segD(p, a, P[(i + 1) % P.length])));
const OWN = { fBA: ['B', 'A'], fAB: ['A', 'B'], fAC: ['A', 'B'] };
const PARTNER = { fBA: 'fAB', fAB: 'fBA' };
function suitsFriction(key, labels) {
  const [own, other] = OWN[key], mate = labels.find(l => l.id === PARTNER[key]);
  return (b) => {
    const c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
    return polyD(c, FBD_BODIES[own]) <= 0.6 * polyD(c, FBD_BODIES[other]) && (!mate || b.x1 <= mate.box.x0 || mate.box.x1 <= b.x0);
  };
}

// The diagram titles (16-unit bold, anchored at their start); the labels keep clear of them.
const FBD_TITLES = [{ text: 'block B', x: 446, y: 22 }, { text: 'wedge A', x: 446, y: 190 }];

const slotEnd = (sl, sign, L) => ({ x: sl.origin.x + sl.axis.x * sign * L, y: sl.origin.y + sl.axis.y * sign * L });
const trueLen = (sl) => Math.max(K * sl.mag, sl.reach);

// Everything the diagrams draw for a view, positioned: { arrows, labels, obstacles, slots }.
//   arrows: [{ id, from, to, grad, cls, dashed }]; labels: [{ id, x, y, box, sym, sub, color }];
//   obstacles: [{ id, box, kind: 'ring' | 'ask' | 'mark', ... }].
// The seven fixed labels never move: they keep clear of every ring, ? and possible friction arrow of every state.
export function fbdLayout(view) {
  const fixed = fbdArrows(), slots = frictionSlots(), polys = [FBD_BODIES.A, FBD_BODIES.B];
  const arrows = fixed.map(a => ({ id: a.id, from: a.from, to: a.to, grad: a.grad, cls: `force-${a.id}` }));
  const obstacles = [], labels = [];
  // the reserve: both rings, the ?, and both possible friction arrows of every slot
  const titles = FBD_TITLES.map(T => ({ x0: T.x, x1: T.x + 9.5 * T.text.length, y0: T.y - 14, y1: T.y + 5 }));
  const reserve = { boxes: [...titles], segs: [] };
  for (const sl of slots) {
    for (const sg of [1, -1]) {
      const e = slotEnd(sl, sg, sl.reach);
      reserve.boxes.push(sqBox(e.x, e.y, 13));
      reserve.segs.push({ from: sl.origin, to: slotEnd(sl, sg, Math.max(trueLen(sl), sl.reach + 4)) });
    }
    reserve.boxes.push(sqBox(sl.origin.x, sl.origin.y, 9));
  }
  const taken = { boxes: [...reserve.boxes], polys, segs: [...arrows, ...reserve.segs] };
  // the fixed labels: placed once against the reserve, so no state's friction can land on one. A placed label is NOT
  // added to taken.boxes: the seven fixed labels' first free spots lie far apart (pushing them was an unreachable line,
  // so the audit had it deleted); test/fbd.test.js "labels clear in every state" fails if two ever meet.
  for (const a of fixed) {
    const p = place(a, a.sub, taken);
    labels.push({ id: a.id, x: p.x, y: p.y, box: p.box, sym: a.sym, sub: a.sub, color: COLOR_OF[a.grad] });
  }
  // this state's friction: rings and ? before Check, the picks; after Check the truth, wrong picks, marks
  const g = view.checked ? grade(view.pred) : null;
  const now = { boxes: [...titles, ...labels.map(l => l.box)], polys, segs: [...arrows] };
  for (const sl of slots) {
    const pick = view.pred[sl.key];
    if (!view.checked) {
      for (const sg of [1, -1]) { const e = slotEnd(sl, sg, sl.reach); obstacles.push({ id: `ring-${sl.key}${sg}`, kind: 'ring', key: sl.key, sign: sg, x: e.x, y: e.y, box: sqBox(e.x, e.y, 13) }); }
      if (pick === 0) obstacles.push({ id: `ask-${sl.key}`, kind: 'ask', key: sl.key, x: sl.origin.x, y: sl.origin.y, box: sqBox(sl.origin.x, sl.origin.y, 9) });
      else arrows.push({ id: sl.key, from: sl.origin, to: slotEnd(sl, pick, sl.reach + 4), grad: 'f', cls: `fric-pick fric-${sl.key}` });
    } else {
      const t = FRICTION_TRUTH[sl.key];
      arrows.push({ id: sl.key, from: sl.origin, to: slotEnd(sl, t, trueLen(sl)), grad: 'f', cls: `fric-true fric-${sl.key}` });
      if (pick !== t) {
        const off = { x: -sl.axis.y * 7, y: sl.axis.x * 7 }, o = { x: sl.origin.x + off.x, y: sl.origin.y + off.y };
        arrows.push({ id: `${sl.key}-wrong`, from: o, to: { x: o.x + sl.axis.x * pick * sl.reach, y: o.y + sl.axis.y * pick * sl.reach }, cls: `fric-wrong fric-wrong-${sl.key}`, dashed: true });
      }
    }
  }
  now.boxes.push(...obstacles.map(o => o.box));
  now.segs = arrows;
  // f_BA and f_AB as a pair: the first free f_BA spot that leaves f_AB a free spot beside it (placed one at a time, f_BA
  // can take the only spot that suits f_AB and leave it stacked under f_BA)
  const fric = arrows.filter(x => x.grad === 'f'), ba = fric.find(x => x.id === 'fBA'), ab = fric.find(x => x.id === 'fAB'), pair = {};
  if (ba && ab) {
    for (const s of freeSpots(ba, 'BA', now, suitsFriction('fBA', labels))) {
      const q = freeSpots(ab, 'AB', { ...now, boxes: [...now.boxes, s.box] }, suitsFriction('fAB', [{ id: 'fBA', box: s.box }]))[0];
      if (q) { pair.fBA = s; pair.fAB = q; break; }
    }
  }
  for (const a of fric) {
    const sub = a.id.slice(1), suits = suitsFriction(a.id, labels);
    const p = pair[a.id] && badness(pair[a.id].box, now, suits) === 0 ? pair[a.id] : place(a, sub, now, suits);
    labels.push({ id: a.id, x: p.x, y: p.y, box: p.box, sym: 'f', sub, color: COLORS.f[1] });
    now.boxes.push(p.box);
    if (g) {
      const ok = !g.wrong.includes(a.id), m = placeMark(p.box, now);
      obstacles.push({ id: `mark-${a.id}`, kind: 'mark', ok, x: m.x, y: m.y, box: m.box });
      now.boxes.push(m.box);
    }
  }
  return { arrows, labels, obstacles, slots };
}

// ---- drawing ---------------------------------------------------------------------------------------------------------
function fbdLabel(svg, l) {
  const t = sceneText(svg, l.x, l.y, l.sym, `lab lab-${l.id}`, { italic: true, serif: true, fill: l.color, anchor: 'middle' });
  if (l.sub) { const ts = el('tspan', { 'font-size': 13, 'font-style': 'normal', dy: 4 }, t); ts.textContent = l.sub; }
  if (l.sym !== 'W') vecMark(svg, l.x - (l.sub ? l.sub.length * 3.6 : 0), l.y - 16, l.color);
}
function dashedArrow(svg, a) {
  const g = el('g', { class: `g ${a.cls}` }, svg);
  el('line', { x1: a.from.x, y1: a.from.y, x2: a.to.x, y2: a.to.y, stroke: COLORS.fBad[1], 'stroke-width': 2.4, 'stroke-dasharray': '5 3', 'stroke-linecap': 'round' }, g);
  const L = Math.hypot(a.to.x - a.from.x, a.to.y - a.from.y), ux = (a.to.x - a.from.x) / L, uy = (a.to.y - a.from.y) / L, bx = a.to.x - ux * 10, by = a.to.y - uy * 10;
  el('polygon', { points: `${a.to.x},${a.to.y} ${bx - uy * 5},${by + ux * 5} ${bx + uy * 5},${by - ux * 5}`, fill: COLORS.fBad[1], opacity: 0.85 }, g);
}
function mark(svg, o) {
  const g = el('g', { class: `vb ${o.ok ? 'mark-ok' : 'mark-bad'}`, role: 'img', 'aria-label': `${FBD_ON[o.id.slice(5)]}: ${o.ok ? 'right' : 'wrong'}` }, svg);
  el('circle', { cx: o.x, cy: o.y, r: 9, fill: o.ok ? '#1e6b2e' : '#b3261e' }, g);
  const d = o.ok ? `M ${o.x - 4.5} ${o.y} L ${o.x - 1} ${o.y + 3.5} L ${o.x + 4.5} ${o.y - 3.5}` : `M ${o.x - 3.5} ${o.y - 3.5} L ${o.x + 3.5} ${o.y + 3.5} M ${o.x + 3.5} ${o.y - 3.5} L ${o.x - 3.5} ${o.y + 3.5}`;
  el('path', { d, fill: 'none', stroke: '#ffffff', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
}

// drawFbd(svg, view, onPick): the frame, the bodies, the fixed forces, the friction slots (before Check: clickable rings;
// after: the truth), and the labels.
export function drawFbd(svg, view, onPick) {
  const L = fbdLayout(view), deco = el('g', { class: 'vb fbd-frame' }, svg);
  el('line', { x1: 436, y1: 6, x2: 436, y2: 339, stroke: '#e3e6ea', 'stroke-width': 1.5 }, deco);
  for (const T of FBD_TITLES) sceneText(svg, T.x, T.y, T.text, 'body', { fill: COLORS.muted, weight: 700 });
  for (const [k, fill] of [['B', '#f1e1d2'], ['A', '#f6e8da']]) {
    el('polygon', { class: `bg fbd-${k}`, points: FBD_BODIES[k].map(p => p.join(',')).join(' '), fill, stroke: COLORS.wood, 'stroke-width': 1.3 }, svg);
  }
  for (const o of L.obstacles.filter(x => x.kind === 'ask')) {
    const sl = L.slots.find(s => s.key === o.key), a = slotEnd(sl, -1, sl.reach), b = slotEnd(sl, 1, sl.reach);
    const q = el('g', { class: 'vb ask' }, svg);
    el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#d1461f', 'stroke-width': 3, 'stroke-dasharray': '5 3', 'stroke-linecap': 'round' }, q);
    el('circle', { cx: o.x, cy: o.y, r: 8, fill: '#ffffff', stroke: COLORS.f[1], 'stroke-width': 1.5 }, q);
    el('path', { d: `M ${o.x - 2.6} ${o.y - 2.4} C ${o.x - 2.6} ${o.y - 6.2} ${o.x + 3.2} ${o.y - 6.2} ${o.x + 3.2} ${o.y - 2.6} C ${o.x + 3.2} ${o.y} ${o.x} ${o.y} ${o.x} ${o.y + 2}`,
      fill: 'none', stroke: COLORS.f[1], 'stroke-width': 1.8, 'stroke-linecap': 'round' }, q);
    el('circle', { cx: o.x, cy: o.y + 4.8, r: 1.1, fill: COLORS.f[1] }, q);
  }
  for (const a of L.arrows) {
    if (a.dashed) dashedArrow(svg, a);
    else forceArrow(svg, a.from.x, a.from.y, a.to.x, a.to.y, a.grad, a.cls);
  }
  for (const o of L.obstacles.filter(x => x.kind === 'ring')) {
    const pick = view.pred[o.key], sl = L.slots.find(s => s.key === o.key);
    const h = el('g', { class: 'hit', 'data-key': o.key, 'data-sign': String(o.sign), tabindex: '0', role: 'button', 'aria-pressed': String(pick === o.sign),
      'aria-label': `${FBD_ON[o.key]}: point ${FBD_WAY[o.key][o.sign]}` }, svg);
    el('circle', { class: 'halo', cx: o.x, cy: o.y, r: 12, fill: 'rgba(209, 70, 31, 0.10)', stroke: '#d1461f', 'stroke-width': 2.2 }, h);
    if (pick === 0) {
      const v = { x: sl.axis.x * o.sign, y: sl.axis.y * o.sign }, tx = o.x + v.x * 4, ty = o.y + v.y * 4, bx = tx - v.x * 13, by = ty - v.y * 13;
      el('polygon', { points: `${tx},${ty} ${bx - v.y * 6.5},${by + v.x * 6.5} ${bx + v.y * 6.5},${by - v.x * 6.5}`, fill: '#d1461f' }, h);
    }
    const go = () => onPick(o.key, o.sign);
    h.addEventListener('click', go);
    h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { if (e.preventDefault) e.preventDefault(); go(); } });
  }
  for (const o of L.obstacles.filter(x => x.kind === 'mark')) mark(svg, o);
  for (const l of L.labels) fbdLabel(svg, l);
}
