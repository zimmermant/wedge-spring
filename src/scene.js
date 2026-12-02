import { el, clear, text, COLORS } from './svg.js';
import { solve, P_DEG, RAD } from './physics.js';
import { fmtFixed, withUnit } from './format.js';

// The figure, viewBox 0 0 740 345. On the left (x 0-432) the scene, as in Todd's figure: a wall, the spring, wedge A on
// floor C with its 5-12-13 face falling to the right, block B on that face, P at B's top-right corner 30 degrees below the
// horizontal, the spring's compression x under the floor, and the motion arrows of the chosen frame. On the right
// (x 440-740) the free-body diagrams (fbd.js).
// Texts are top-level text.t (>= 16 units); measured graphics are top-level g (first child: the line the harness reads);
// objects are scenery (bg) and decoration is vb. Positions are computed with the push's shifts applied, no transforms.
// A's face: through A's top-left corner (150, 188), falling 5 for every 12 to the right.
function faceY(x) {
  return 188 + (x - 150) * 5 / 12;
}
export const SCENE = Object.freeze({
  floor: 290,
  wallX: 30,                                                   // the wall's face
  springY: 232,
  A: Object.freeze([[150, 290], [150, 188], [335, faceY(335)], [335, 290]]),     // bottom-left, top-left, low right end, bottom-right
  B: Object.freeze([[168, 165], [358, 165], [358, faceY(358)], [168, faceY(168)]]), // top-left, top-right (P's corner), low, high
  freeEnd: 180,                                                // where the spring's end would be at its free length
  pLen: 70
});
const SHIFT_A = 22;          // units A moves left in one push (ground frame)
const SLIP_B = 18;           // units B slides up A's face relative to A
const UP_FACE = { x: -12 / 13, y: -5 / 13 };   // up A's face, in svg coordinates (y down)

// Where the push has moved things, u in 0..1. From the ground: A moves left and B slides up its face as well. From
// wedge A: A is still, and the wall and floor move right (everything minus A's motion).
export function sceneShifts(frame, u) {
  const a = -SHIFT_A * u, bx = a + UP_FACE.x * SLIP_B * u, by = UP_FACE.y * SLIP_B * u;
  if (u === 0) return { wall: 0, floor: 0, A: 0, B: [0, 0] };
  return frame === 'wedge' ? { wall: -a, floor: -a, A: 0, B: [bx - a, by] } : { wall: 0, floor: 0, A: a, B: [bx, by] };
}

// ▶ Push: out (eased) over 0-900 ms, held to 1300 ms, back (eased) to 1900 ms.
export const PUSH_TOTAL_MS = 1900;
const ease = (t) => t * t * (3 - 2 * t);
export function pushPhase(ms) {
  if (!(ms > 0) || ms >= PUSH_TOTAL_MS) return 0;
  if (ms < 900) return ease(ms / 900);
  if (ms <= 1300) return 1;
  return ease(1 - (ms - 1300) / 600);
}

// The tapered arrow outline (as in the friction sims): 7 points, the middle one is the tip.
export function arrowPoints(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (len < 1) return '';
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const head = Math.min(16, len * 0.55), hw = 8, tw = 1.6, sw = 3.6, notch = 3;
  const bx = x2 - ux * head, by = y2 - uy * head;
  const p = [[x1 + px * tw, y1 + py * tw], [bx + px * sw, by + py * sw], [bx + ux * notch + px * hw, by + uy * notch + py * hw],
    [x2, y2], [bx + ux * notch - px * hw, by + uy * notch - py * hw], [bx - px * sw, by - py * sw], [x1 - px * tw, y1 - py * tw]];
  return p.map(q => q.map(c => Number(c.toFixed(2))).join(',')).join(' ');
}

// A filled force arrow: a top-level g whose FIRST child is the (invisible) line the harness reads as the arrow.
export function forceArrow(svg, x1, y1, x2, y2, grad, cls) {
  const p = arrowPoints(x1, y1, x2, y2);
  if (!p) return null;
  const g = el('g', { class: `g ${cls}`, filter: 'url(#arrow-shadow)' }, svg);
  el('line', { x1, y1, x2, y2, stroke: 'none' }, g);
  el('polygon', { points: p, fill: `url(#grad-${grad})`, stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, g);
  return g;
}

// A text the harness measures (class t), with any extra classes.
export function sceneText(svg, x, y, str, cls, opts = {}) {
  const t = text(svg, x, y, str, { size: 16, ...opts });
  t.setAttribute('class', `t ${cls}`);
  return t;
}

// The arrow drawn over a vector's letter (never U+20D7, which is a box in some fonts): decoration, class vb.
export function vecMark(svg, x, y, color) {
  const g = el('g', { class: 'vb' }, svg);
  el('path', { d: `M ${x - 5} ${y} H ${x + 5} M ${x + 2} ${y - 2.6} L ${x + 5} ${y} L ${x + 2} ${y + 2.6}`,
    fill: 'none', stroke: color, 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
  return g;
}

// A dashed motion arrow: a top-level g (first child its line) and a dashed head.
function motionArrow(svg, x1, y1, x2, y2, cls) {
  const g = el('g', { class: `g motion ${cls}` }, svg);
  el('line', { x1, y1, x2, y2, stroke: COLORS.motion, 'stroke-width': 2.2, 'stroke-dasharray': '6 4', 'stroke-linecap': 'round' }, g);
  const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, bx = x2 - ux * 9, by = y2 - uy * 9;
  el('polygon', { points: `${x2},${y2} ${bx - uy * 5},${by + ux * 5} ${bx + uy * 5},${by - ux * 5}`, fill: COLORS.motion }, g);
}

// A label with a subscript: "μ′" + "s" + " = 0.50".
function subText(svg, x, y, sym, sub, rest, cls, opts = {}) {
  const t = sceneText(svg, x, y, sym, cls, opts);
  const s = el('tspan', { dy: 4, 'font-size': 12 }, t); s.textContent = sub;
  const r = el('tspan', { dy: -4 }, t); r.textContent = rest;
  return t;
}

function sceneDefs(svg) {
  const defs = el('defs', {}, svg);
  for (const k of ['F', 'f', 'fBad', 'N', 'W', 'S']) {
    const lg = el('linearGradient', { id: `grad-${k}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': COLORS[k][0] }, lg);
    el('stop', { offset: 1, 'stop-color': COLORS[k][1] }, lg);
  }
  const f = el('filter', { id: 'arrow-shadow', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
  el('feDropShadow', { dx: 0, dy: 1.5, stdDeviation: 1.2, 'flood-opacity': 0.3 }, f);
  const clip = el('clipPath', { id: 'scene-clip' }, defs);
  el('rect', { x: 0, y: 0, width: 432, height: 345 }, clip);
}

const shiftPts = (P, dx, dy) => P.map(([x, y]) => `${x + dx},${y + dy}`).join(' ');

function drawScene(svg, view, u) {
  const sh = sceneShifts(view.frame, u), S = SCENE, sol = solve();
  el('rect', { class: 'bg sky', x: 0, y: 0, width: 432, height: 345, fill: COLORS.sky }, svg);
  el('rect', { class: 'bg floor', x: 0, y: S.floor, width: 432, height: 345 - S.floor, fill: COLORS.ground }, svg);
  // floor hatching, moving with the floor (clipped to the scene)
  const hatch = el('g', { class: 'bg hatch clip-ok', 'clip-path': 'url(#scene-clip)' }, svg);
  const off = ((sh.floor % 14) + 14) % 14;
  for (let x = -14 + off; x < 446; x += 14) el('line', { x1: x, y1: S.floor + 2, x2: x - 8, y2: S.floor + 12, stroke: COLORS.line }, hatch);
  el('line', { class: 'bg', x1: 0, y1: S.floor, x2: 432, y2: S.floor, stroke: COLORS.line, 'stroke-width': 2 }, svg);
  // the wall
  const wx = S.wallX + sh.wall;
  el('rect', { class: 'bg wall', x: wx - 16, y: 110, width: 16, height: S.floor - 110, fill: '#9aa3ae' }, svg);
  el('line', { class: 'bg', x1: wx, y1: 110, x2: wx, y2: S.floor, stroke: COLORS.steel, 'stroke-width': 2 }, svg);
  // the spring: a zigzag from the wall face to A's left face
  const a0 = S.A[0][0] + sh.A, y = S.springY, x0 = wx + 6, x1 = a0 - 6, n = 10;
  let d = `M ${wx} ${y} L ${x0} ${y}`;
  for (let i = 0; i < n; i++) {
    const xa = x0 + (x1 - x0) * (i + 0.25) / n, xb = x0 + (x1 - x0) * (i + 0.75) / n;
    d += ` L ${Number(xa.toFixed(2))} ${y - 14} L ${Number(xb.toFixed(2))} ${y + 14}`;
  }
  d += ` L ${x1} ${y} L ${a0} ${y}`;
  el('path', { class: 'bg spring', d, fill: 'none', stroke: COLORS.steel, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, svg);
  // A and B
  el('polygon', { class: 'bg block-A', points: shiftPts(S.A, sh.A, 0), fill: COLORS.blockA, stroke: COLORS.wood, 'stroke-width': 1.5 }, svg);
  el('polygon', { class: 'bg block-B', points: shiftPts(S.B, sh.B[0], sh.B[1]), fill: COLORS.blockB, stroke: COLORS.wood, 'stroke-width': 1.5 }, svg);
  const [bx, by] = sh.B;
  // the 12-5-13 triangle on the face (B's side)
  el('polygon', { class: 'vb', points: shiftPts([[230, 221.3], [278, 221.3], [278, 241.3]], bx, by), fill: 'none', stroke: COLORS.ink, 'stroke-width': 1.2 }, svg);
  sceneText(svg, 254 + bx, 216 + by, '12', 'tri', { anchor: 'middle' });
  sceneText(svg, 284 + bx, 240 + by, '5', 'tri');
  sceneText(svg, 248 + sh.A, 262, '13', 'tri', { anchor: 'middle' });
  sceneText(svg, 192 + sh.A, 278, 'A', 'letter', { italic: true, serif: true, weight: 700, size: 18 });
  sceneText(svg, 322 + bx, 206 + by, 'B', 'letter', { italic: true, serif: true, weight: 700, size: 18 });
  subText(svg, 296 + bx, 157 + by, 'μ′', 's', ' = 0.50', 'given', { anchor: 'middle' });
  sceneText(svg, 92, 274, withUnit('k = 800', 'lb/ft'), 'given', { anchor: 'middle' });
  // P at B's top-right corner, 30 degrees below the horizontal, with its reference line and angle
  const tx = S.B[1][0] + bx, ty = S.B[1][1] + by, c = Math.cos(P_DEG * RAD), s = Math.sin(P_DEG * RAD);
  el('line', { class: 'vb', x1: tx + 2, y1: ty, x2: tx + 64, y2: ty, stroke: COLORS.muted, 'stroke-width': 1 }, svg);
  el('path', { class: 'vb', d: `M ${tx + 36} ${ty} A 36 36 0 0 0 ${Number((tx + 36 * c).toFixed(2))} ${Number((ty - 36 * s).toFixed(2))}`, fill: 'none', stroke: COLORS.muted }, svg);
  sceneText(svg, tx + 36, ty + 17, '30°', 'angle', { size: 16, anchor: 'middle' });   // under the arc's foot: the angle itself lies inside P's bounding rectangle
  forceArrow(svg, tx + S.pLen * c, ty - S.pLen * s, tx, ty, 'F', 'force-P');
  sceneText(svg, tx + S.pLen * c - 12, ty - S.pLen * s - 6, 'P', 'letter', { italic: true, serif: true, fill: COLORS.F[1], anchor: 'end' });
  vecMark(svg, tx + S.pLen * c - 17, ty - S.pLen * s - 22, COLORS.F[1]);
  // under the floor: mu_s, C, and the spring's compression x (hidden while moving)
  subText(svg, 330, 314, 'μ', 's', ' = 0.20', 'given', { anchor: 'middle' });
  sceneText(svg, 414, 314, 'C', 'letter', { italic: true, serif: true, weight: 700, size: 18 });
  if (u === 0) {
    const m = el('g', { class: 'vb xdim-mark' }, svg);
    for (const xx of [S.A[0][0], S.freeEnd]) el('line', { x1: xx, y1: S.floor + 2, x2: xx, y2: S.floor + 24, stroke: COLORS.xdim, 'stroke-width': 1.4, 'stroke-dasharray': xx === S.freeEnd ? '3 2' : null }, m);
    el('line', { x1: S.freeEnd, y1: S.floor + 17, x2: S.A[0][0] + 9, y2: S.floor + 17, stroke: COLORS.xdim, 'stroke-width': 1.6 }, m);
    el('polygon', { points: `${S.A[0][0] + 1},${S.floor + 17} ${S.A[0][0] + 10},${S.floor + 13} ${S.A[0][0] + 10},${S.floor + 21}`, fill: COLORS.xdim }, m);
    sceneText(svg, S.freeEnd + 6, 314, view.checked ? withUnit(`x = ${fmtFixed(sol.x, 2)}`, 'ft') : 'x', 'xdim', { fill: COLORS.xdim, weight: 600 });
  }
  // the motion arrows of the frame
  if (view.frame === 'wedge') {
    motionArrow(svg, 232 + bx, 146 + by, 232 + bx + UP_FACE.x * 60, 146 + by + UP_FACE.y * 60, 'motion-B');
    sceneText(svg, 150 + bx, 116 + by, 'B slides up A’s face', 'motion-cap', { fill: COLORS.motion, size: 16 });
    motionArrow(svg, 40, 336, 90, 336, 'motion-floor');
    sceneText(svg, 98, 341, 'floor and wall move right', 'motion-cap', { fill: COLORS.motion, size: 16 });
  } else {
    motionArrow(svg, 140 + sh.A, 162, 90 + sh.A, 162, 'motion-A');
    sceneText(svg, 92 + sh.A, 150, 'A moves left', 'motion-cap', { fill: COLORS.motion, anchor: 'middle', size: 16 });
    motionArrow(svg, 232 + bx, 146 + by, 180 + bx, 124 + by, 'motion-B');
    sceneText(svg, 150 + bx, 116 + by, 'B moves left and up', 'motion-cap', { fill: COLORS.motion, size: 16 });
  }
  sceneText(svg, 8, 22, `Scene: P ≈ ${withUnit(String(Math.round(sol.P)), 'lb')}, B about to slip`, 'caption', { fill: COLORS.muted, weight: 600 });
}

// createScene(svg, { drawFbd }) -> { render(view, u) }: clears the figure, draws the scene for the view at push phase u,
// then the free-body diagrams.
// renderScene(view, u) redraws the scene alone (the push's frames): the diagrams do not move, so their nodes stay, and a
// ring under the pointer is not replaced between a mousedown and its mouseup (the click would be lost).
export function createScene(svg, handlers = {}) {
  let nScene = 0;                                              // defs + scene nodes, at the front of the figure
  return {
    render(view, u = 0) {
      clear(svg);
      sceneDefs(svg);
      drawScene(svg, view, u);
      nScene = svg.children.length;
      if (handlers.drawFbd) handlers.drawFbd(svg, view);
    },
    renderScene(view, u = 0) {
      const scratch = el('g');
      sceneDefs(scratch);
      drawScene(scratch, view, u);
      const old = Array.from(svg.children).slice(0, nScene), before = svg.children[nScene] || null;
      for (const n of old) svg.removeChild(n);
      const fresh = Array.from(scratch.children);
      for (const n of fresh) svg.insertBefore(n, before);
      nScene = fresh.length;
    }
  };
}
