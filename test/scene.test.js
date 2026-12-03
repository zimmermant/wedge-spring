import test from 'node:test';
import assert from 'node:assert/strict';
import { stubElement, installSvgDocument } from './stub-dom.js';
import { createScene, sceneShifts, pushPhase, pushFade, PUSH_TOTAL_MS, SCENE } from '../src/scene.js';
import { VIEW_DEFAULTS } from '../src/view.js';
import { NBSP } from '../src/format.js';

installSvgDocument();

// The scene, x 0-432 of the 740 x 345 figure: wall, spring, wedge A on floor C, block B on A's 5-12-13 face, P at B's
// top-right corner, the spring's compression x under the floor, and the motion arrows of the chosen frame.
const near = (a, b, msg, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);
const cls = (n) => (n.attrs.class || '').split(/\s+/);
const walk = (n, out = []) => { out.push(n); n.children.forEach(c => walk(c, out)); return out; };
function draw(view = VIEW_DEFAULTS, u = 0, fade = 1) {
  const svg = stubElement('svg');
  createScene(svg).render(view, u, fade);
  return { svg, all: walk(svg), texts: svg.children.filter(n => n.tag === 'text') };
}
const pts = (s) => s.trim().split(/\s+/).map(p => p.split(',').map(Number));
const byClass = (all, c) => all.find(n => cls(n).includes(c));
const FRAMES = ['ground', 'block'], US = [0, 0.5, 1];
const view = (frame, checked = false) => ({ ...VIEW_DEFAULTS, frame, checked });

test('B\'s bottom lies on A\'s face (both lower corners on the line through A\'s top edge), in every frame and phase', () => {
  for (const f of FRAMES) for (const u of US) {
    const { all } = draw(view(f), u);
    const A = pts(byClass(all, 'block-A').attrs.points), B = pts(byClass(all, 'block-B').attrs.points);
    const [p, q] = [A[1], A[2]];                       // A's top edge: top-left, then the low right end
    const onLine = ([x, y]) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    near(onLine(B[2]) / 13, 0, `B low corner ${f} ${u}`, 0.05); near(onLine(B[3]) / 13, 0, `B high corner ${f} ${u}`, 0.05);
    near((q[1] - p[1]) / (q[0] - p[0]), 5 / 12, 'slope 5/12');
  }
});

test('B never touches the floor', () => {
  for (const f of FRAMES) for (const u of US) {
    const B = pts(byClass(draw(view(f), u).all, 'block-B').attrs.points);
    assert.ok(Math.max(...B.map(p => p[1])) < SCENE.floor, `${f} ${u}`);
  }
});

test('the spring spans the wall face to A\'s left face, in every frame and phase', () => {
  for (const f of FRAMES) for (const u of US) {
    const { all } = draw(view(f), u), sh = sceneShifts(f, u);
    const nums = byClass(all, 'spring').attrs.d.match(/-?\d+(\.\d+)?/g).map(Number);
    const xs = nums.filter((_, i) => i % 2 === 0);
    near(xs[0], SCENE.wallX + sh.wall[0], `starts at the wall ${f} ${u}`, 0.01);
    near(xs[xs.length - 1], SCENE.A[0][0] + sh.A[0], `ends at A ${f} ${u}`, 0.01);
    const ys = nums.filter((_, i) => i % 2 === 1);
    near(ys[0], SCENE.springY + sh.A[1], `at A's height ${f} ${u}`, 0.01);
  }
});

// the end points of an absolute svg path (M, L, H, V, A)
function pathPoints(d) {
  const tok = d.match(/[MLHVA]|-?\d+(?:\.\d+)?/g), out = [];
  let cmd = 'M', x = 0, y = 0;
  for (let i = 0; i < tok.length;) {
    if (/[MLHVA]/.test(tok[i])) { cmd = tok[i++]; continue; }
    if (cmd === 'H') x = Number(tok[i++]);
    else if (cmd === 'V') y = Number(tok[i++]);
    else if (cmd === 'A') { i += 5; x = Number(tok[i++]); y = Number(tok[i++]); }
    else { x = Number(tok[i++]); y = Number(tok[i++]); }
    out.push([x, y]);
  }
  return out;
}
const inClipOk = (n) => { for (let p = n; p; p = p.parent) if (cls(p).includes('clip-ok')) return true; return false; };

// every drawn coordinate, texts by an estimated box (0.55 em per character)
function extent(all) {
  const xs = [], ys = [];
  for (const n of all) {
    const a = n.attrs;
    if (n.tag === 'text') {
      const w = 0.55 * Number(a['font-size']) * n.textContent.length, x = Number(a.x);
      const x0 = a['text-anchor'] === 'middle' ? x - w / 2 : a['text-anchor'] === 'end' ? x - w : x;
      xs.push(x0, x0 + w); ys.push(Number(a.y) - Number(a['font-size']), Number(a.y) + 4);
      continue;
    }
    if (a.points) for (const [x, y] of pts(a.points)) { xs.push(x); ys.push(y); }
    for (const [k, arr] of [['x1', xs], ['x2', xs], ['cx', xs], ['y1', ys], ['y2', ys], ['cy', ys]]) if (a[k] !== undefined) arr.push(Number(a[k]));
    if (a.d) pathPoints(a.d).forEach(([x, y]) => { xs.push(x); ys.push(y); });
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

test('inside the scene: x 0-432, y 0-345, in every frame and phase, before and after Check', () => {
  for (const f of FRAMES) for (const u of US) for (const c of [false, true]) {
    const e = extent(draw(view(f, c), u).all.filter(n => !inClipOk(n)));
    assert.ok(e.x0 >= 0 && e.x1 <= 432 && e.y0 >= 0 && e.y1 <= 345, `${f} ${u} ${c}: ${JSON.stringify(e)}`);
  }
});

test('texts are top-level class t and at least 16 units; other top-level elements are g, bg, vb or defs', () => {
  for (const f of FRAMES) {
    const { svg, texts } = draw(view(f));
    assert.ok(texts.length >= 10);
    for (const t of texts) { assert.ok(cls(t).includes('t'), t.textContent); assert.ok(Number(t.attrs['font-size']) >= 16, t.textContent); }
    for (const n of svg.children.filter(c => c.tag !== 'text' && c.tag !== 'defs')) {
      assert.ok(['g', 'bg', 'vb'].some(k => cls(n).includes(k)), `${n.tag} ${n.attrs.class}`);
    }
    assert.equal(walk(svg).filter(n => n.tag === 'text' && n.parent !== svg).length, 0, 'no nested texts');
  }
});

test('the given values are printed: k, both coefficients, the 12-5-13 triangle, A, B, C and P', () => {
  const words = draw().texts.map(t => t.textContent + t.children.map(c => c.textContent).join(''));
  for (const w of [`k = 800${NBSP}lb/ft`, 'μAB = 0.50', 'μAC = 0.20', '12', '5', '13', 'A', 'B', 'C', 'P', '30°']) assert.ok(words.includes(w), `${w} in ${words.join(' | ')}`);
});

test('the caption names P at impending slip', () => {
  assert.ok(draw().texts.some(t => t.textContent === `Scene: P ≈ 1976${NBSP}lb, B about to slip`));
});

test('P at B\'s top-right corner, 30° below the horizontal, pointing left, in every frame and phase', () => {
  for (const f of FRAMES) for (const u of US) {
    const { all } = draw(view(f), u), sh = sceneShifts(f, u);
    const line = byClass(all, 'force-P').children[0].attrs;
    near(Number(line.x2), SCENE.B[1][0] + sh.B[0], 'tip x', 0.01); near(Number(line.y2), SCENE.B[1][1] + sh.B[1], 'tip y', 0.01);
    const dx = Number(line.x2) - Number(line.x1), dy = Number(line.y2) - Number(line.y1);
    assert.ok(dx < 0 && dy > 0, 'left and down');
    near(Math.atan2(dy, -dx) * 180 / Math.PI, 30, 'angle', 1e-6);
  }
});

test('the 30° label sits inside its angle (between P and the horizontal, past the arc), clear of P\'s outline and in the scene', () => {
  for (const f of FRAMES) for (const u of US) {
    const { all, texts } = draw(view(f), u), sh = sceneShifts(f, u);
    const tx = SCENE.B[1][0] + sh.B[0], ty = SCENE.B[1][1] + sh.B[1];
    const P = walk(byClass(all, 'force-P')).filter(n => n.attrs.points).flatMap(n => pts(n.attrs.points));
    const t = texts.find(n => n.textContent === '30°');
    const x = Number(t.attrs.x), y = Number(t.attrs.y), w = 30;       // 16-unit "30°": at most 30 wide, 13 above the baseline, 4 below
    const a = t.attrs['text-anchor'], x0 = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x, b = { x0, x1: x0 + w, y0: y - 13, y1: y + 4 };
    // inside the angle: every corner above the horizontal through P's tip and below P's line; beyond the 36-unit arc
    for (const [cx, cy] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) {
      const ang = Math.atan2(ty - cy, cx - tx) * 180 / Math.PI;
      assert.ok(ang > 0 && ang < 30, `${f} ${u}: corner ${cx},${cy} at ${ang.toFixed(1)}° is outside the 0-30° angle`);
      assert.ok(Math.hypot(cx - tx, cy - ty) > 36, `${f} ${u}: corner inside the arc`);
    }
    // clear of P's outline: no outline vertex in the box, and the box's top-left corner below P's lower edge
    assert.ok(!P.some(([px, py]) => px > b.x0 && px < b.x1 && py > b.y0 && py < b.y1), `${f} ${u}: P's outline enters the 30° box`);
    const at = ([p, q]) => (b.x0 - p[0]) * (b.x0 - q[0]) <= 0 ? p[1] + (q[1] - p[1]) * (b.x0 - p[0]) / (q[0] - p[0]) : -Infinity;
    const lower = Math.max(at([P[0], P[1]]), at([P[5], P[6]]));       // the shaft's two long edges (arrowPoints' order), at x0
    assert.ok(lower > -Infinity, `${f} ${u}: the box's left edge is off P's shaft`);
    assert.ok(b.y0 > lower, `${f} ${u}: 30° box top ${b.y0} above P's lower edge ${lower.toFixed(1)}`);
    assert.ok(b.x1 <= 432, `${f} ${u}: 30° box runs past the scene into the diagrams`);
  }
});

test('x dimension:"x" before Check, "x = 1.65 ft" after, gone while the push moves', () => {
  const lab = (v, u) => draw(v, u).texts.filter(t => cls(t).includes('xdim')).map(t => t.textContent);
  assert.deepEqual(lab(view('ground'), 0), ['x']);
  assert.deepEqual(lab(view('ground', true), 0), [`x = 1.65${NBSP}ft`]);
  assert.deepEqual(lab(view('block', true), 0.5), []);
  assert.equal(byClass(draw(view('ground'), 1).all, 'xdim-mark'), undefined);
  assert.ok(byClass(draw(view('ground'), 0).all, 'xdim-mark'));
});

test('motion captions by frame', () => {
  const caps = (f) => draw(view(f)).texts.filter(t => cls(t).includes('motion-cap')).map(t => t.textContent).sort();
  assert.deepEqual(caps('ground'), ['A moves left', 'B moves left and up']);
  assert.deepEqual(caps('block'), ['A slides down', 'floor and wall move right and down']);
});

test('motion arrows point the way their captions say', () => {
  const dir = (f, c) => { const l = byClass(draw(view(f)).all, c).children[0].attrs; return [Number(l.x2) - Number(l.x1), Number(l.y2) - Number(l.y1)]; };
  const [ax, ay] = dir('ground', 'motion-A'); assert.ok(ax < 0 && ay === 0);
  const [bx, by] = dir('ground', 'motion-B'); assert.ok(bx < 0 && by < 0);
  const [sx, sy] = dir('block', 'motion-A'); near(sy / sx, 5 / 12, 'A slides along the face'); assert.ok(sx > 0, 'down the face: right');
  const [fx, fy] = dir('block', 'motion-floor'); assert.ok(fx > 0 && fy > 0, 'right and down');
  near(fy / fx, (18 * 5 / 13) / (22 + 18 * 12 / 13), 'along the floor\'s motion in B\'s frame');
});

test('pushPhase: eased out to 900 ms, held to 1300 ms, eased back to 1900 ms, then 0 (P fades back in to 2300)', () => {
  assert.equal(PUSH_TOTAL_MS, 2300);
  assert.equal(pushPhase(0), 0); assert.equal(pushPhase(900), 1); assert.equal(pushPhase(1100), 1); assert.equal(pushPhase(1300), 1);
  assert.equal(pushPhase(1900), 0); assert.equal(pushPhase(2100), 0); assert.equal(pushPhase(5000), 0); assert.equal(pushPhase(-5), 0);
  near(pushPhase(450), 0.5, 'half way out'); near(pushPhase(1600), 0.5, 'half way back');
  assert.ok(pushPhase(100) < 100 / 900, 'eased: slow start');
});

// P fades (Todd, 2026-12-03): gone before the blocks slide back, back once they are home. Smooth, never a jump.
test('pushFade: 1 to 1000 ms, smoothly to 0 by 1300, 0 while the blocks return (to 1900), smoothly back to 1 by 2300', () => {
  for (const ms of [-5, 0, 500, 900, 1000, 2300, 5000]) assert.equal(pushFade(ms), 1, `${ms}`);
  for (const ms of [1300, 1450, 1600, 1900]) assert.equal(pushFade(ms), 0, `${ms}`);
  near(pushFade(1150), 0.5, 'half way out'); near(pushFade(2100), 0.5, 'half way in');
  assert.ok(pushFade(1030) > 0.97 && pushFade(1270) < 0.03, 'eased out: slow at both ends');
  assert.ok(pushFade(1940) < 0.03 && pushFade(2260) > 0.97, 'eased in: slow at both ends');
  for (let ms = 1000; ms < 2300; ms += 10) assert.ok(Math.abs(pushFade(ms + 10) - pushFade(ms)) < 0.06, `no jump at ${ms}`);
  for (let ms = 0; ms <= 2300; ms += 10) if (pushPhase(ms) < 1 && ms > 1300 && ms < 1900) assert.equal(pushFade(ms), 0, `P hidden while returning ${ms}`);
});

test('sceneShifts: ground moves A left 22 and B 18 up the face relative to A; the block frame subtracts B\'s motion', () => {
  const g = sceneShifts('ground', 1), b = sceneShifts('block', 1);
  assert.deepEqual(g.A, [-22, 0]); assert.deepEqual(g.wall, [0, 0]); assert.deepEqual(g.floor, [0, 0]);
  near(g.B[0], -22 - 18 * 12 / 13, 'B x'); near(g.B[1], -18 * 5 / 13, 'B y');
  assert.deepEqual(b.B, [0, 0]);
  near(b.A[0], 18 * 12 / 13, 'A x: down the face'); near(b.A[1], 18 * 5 / 13, 'A y: down the face');
  for (const k of ['floor', 'wall']) { near(b[k][0], -g.B[0], `${k} x`); near(b[k][1], -g.B[1], `${k} y`); }
  for (const f of FRAMES) assert.deepEqual(sceneShifts(f, 0), { wall: [0, 0], floor: [0, 0], A: [0, 0], B: [0, 0] });
  assert.deepEqual(sceneShifts('wedge', 1), sceneShifts('ground', 1), 'an unknown frame draws the ground frame');
});

// P's set: its arrow, label and vector mark, the 30° label, reference line and arc. The motion set: the dashed arrows
// and their captions. Both carry the fade; nothing else does.
const P_SET = (svg) => {
  const k = svg.children, a = k.findIndex(n => n.textContent === '30°'), p = k.findIndex(n => cls(n).includes('force-P'));
  return [k[a - 2], k[a - 1], k[a], k[p], k[p + 1], k[p + 2]];
};
test('the fade: P\'s set and the motion set carry opacity = fade below 1; at 1 nothing carries an opacity', () => {
  for (const f of FRAMES) {
    const full = draw(view(f), 1, 1);
    assert.ok(full.all.every(n => n.attrs.opacity === undefined), `${f}: no opacity at full`);
    const half = draw(view(f), 1, 0.5), set = P_SET(half.svg);
    assert.equal(set[4].textContent, 'P'); assert.ok(cls(set[5]).includes('vb'), 'the vector mark');
    assert.equal(set[0].tag, 'line'); assert.equal(set[1].tag, 'path');
    for (const n of set) assert.equal(Number(n.attrs.opacity), 0.5, `${f}: ${n.tag} ${n.textContent}`);
    const motion = half.svg.children.filter(n => cls(n).some(c => c === 'motion' || c === 'motion-cap'));
    assert.equal(motion.length, 4, `${f}: two arrows, two captions`);
    for (const n of motion) assert.equal(Number(n.attrs.opacity), 0.5, `${f}: ${n.textContent}`);
    const faded = half.all.filter(n => n.attrs.opacity !== undefined);
    assert.equal(faded.length, set.length + motion.length, `${f}: nothing else fades`);
    assert.ok(draw(view(f), 1, 0).all.filter(n => n.attrs.opacity !== undefined && Number(n.attrs.opacity) === 0).length === faded.length, `${f}: 0 is gone`);
  }
});

test('μAB sits inside B just above the contact face (within 14 units), clear of the 12-5 triangle; μAC under the floor', () => {
  for (const f of FRAMES) for (const u of US) {
    const { texts } = draw(view(f), u), sh = sceneShifts(f, u);
    const t = texts.find(n => n.textContent === 'μ'), sub = t.children[0].textContent;
    assert.equal(sub, 'AB');
    const x = Number(t.attrs.x) - sh.B[0], y = Number(t.attrs.y) - sh.B[1], w = 80, x0 = x - w / 2;   // anchor middle
    const face = (X) => 188 + (X - 150) * 5 / 12;
    assert.ok(x0 > 168 && x0 + w < 358 && y - 13 > 165, `${f} ${u}: inside B`);
    for (const X of [x0, x0 + w]) { const gap = face(X) - (y + 4); assert.ok(gap >= 0 && gap <= 14 + (X - x0) * 5 / 12, `${f} ${u}: gap ${gap} at ${X}`); }
    assert.ok(face(x0) - (y + 4) <= 14, `${f} ${u}: near the contact`);
    assert.ok(y + 4 < 221.3 - 4 || x0 + w < 230, `${f} ${u}: above the triangle`);
  }
  const mac = draw().texts.filter(n => n.textContent === 'μ').map(n => n.children[0].textContent);
  assert.deepEqual(mac.sort(), ['AB', 'AC']);
});

test('block frame: the floor, its hatching and the wall ride down with the floor; 13 and A ride with A', () => {
  for (const u of US) {
    const { all, texts } = draw(view('block'), u), sh = sceneShifts('block', u), fy = SCENE.floor + sh.floor[1];
    near(Number(byClass(all, 'floor').attrs.y), fy, `floor ${u}`);
    for (const h of byClass(all, 'hatch').children) { near(Number(h.attrs.y1), fy + 2, `hatch ${u}`); near(Number(h.attrs.y2), fy + 12, `hatch ${u}`); }
    const w = byClass(all, 'wall').attrs;
    near(Number(w.y), 110 + sh.wall[1], `wall top ${u}`); near(Number(w.y) + Number(w.height), fy, `wall on the floor ${u}`);
    const t13 = texts.find(t => t.textContent === '13'), tA = texts.find(t => t.textContent === 'A');
    near(Number(t13.attrs.x), 248 + sh.A[0], `13 x ${u}`); near(Number(t13.attrs.y), 262 + sh.A[1], `13 y ${u}`);
    near(Number(tA.attrs.x), 192 + sh.A[0], `A x ${u}`); near(Number(tA.attrs.y), 278 + sh.A[1], `A y ${u}`);
  }
});

test('block frame: labels under the floor ride with the floor\'s height; k stays centred on the spring', () => {
  for (const u of US) {
    const { texts, all } = draw(view('block'), u), sh = sceneShifts('block', u);
    const at = (s) => texts.find(n => n.textContent === s);
    near(Number(at('C').attrs.y), 314 + sh.floor[1], `C ${u}`);
    near(Number(texts.find(n => n.textContent === 'μ' && n.children[0].textContent === 'AC').attrs.y), 314 + sh.floor[1], `μAC ${u}`);
    const k = texts.find(n => n.textContent.startsWith('k = ')), xs = byClass(all, 'spring').attrs.d.match(/-?\d+(\.\d+)?/g).map(Number).filter((_, i) => i % 2 === 0);
    near(Number(k.attrs.x), (xs[0] + xs[xs.length - 1]) / 2, `k centred ${u}`, 0.01);
  }
});

test('render clears first, then calls drawFbd with the view', () => {
  const svg = stubElement('svg'), seen = [];
  const sc = createScene(svg, { drawFbd: (s, v) => seen.push([s, v.frame]) });
  sc.render(view('ground'), 0); const n = svg.children.length; sc.render(view('block'), 0);
  assert.equal(svg.children.length, n);
  assert.deepEqual(seen, [[svg, 'ground'], [svg, 'block']]);
});

test('renderScene redraws the scene only: the diagram nodes stay the same objects, after the scene, and the scene matches a full render', () => {
  const ser = (n) => `${n.tag}${JSON.stringify(n.attrs)}${n.textContent}[${n.children.map(ser).join('')}]`;
  const svg = stubElement('svg'), fbd = (s) => { s.appendChild(stubElement('g')).setAttribute('class', 'fbd-marker'); };
  const sc = createScene(svg, { drawFbd: fbd });
  sc.render(view('ground'), 0);
  const marker = svg.children[svg.children.length - 1];
  for (const [f, u, fade] of [['ground', 0.5, 1], ['block', 1, 0.4], ['ground', 0, 1]]) {
    sc.renderScene(view(f), u, fade);
    assert.equal(svg.children[svg.children.length - 1], marker, `the diagram node is untouched ${f} ${u}`);
    assert.equal(svg.children.filter(n => n === marker).length, 1);
    const ref = stubElement('svg');
    createScene(ref, { drawFbd: fbd }).render(view(f), u, fade);
    assert.deepEqual(svg.children.slice(0, -1).map(ser), ref.children.slice(0, -1).map(ser), `scene ${f} ${u}`);
  }
});
