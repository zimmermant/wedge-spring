// Browser verification harness for dist/wedge_spring.html. Not part of the build and not run by node: it needs a real
// layout engine (getBoundingClientRect, getScreenCTM, computed styles).
//
// Serve a folder that holds the project over http (check the port is free with `lsof -iTCP:<port>` first), open
// .../dist/wedge_spring.html?harness=1 in a window of one of the sizes in SIM.viewport, RELOAD, then paste:
//
//   eval(await (await fetch('<project path>/tools/browser-harness.js')).text()); H.install(); H.all()
//
// ?harness=1 makes the page expose window.__wsSetAnim(u), which sets the push's phase u (0..1) without the animation.
// H.all() is SYNCHRONOUS (no await). Pass = sweep.violationCount 0, sensitivity.flagged true, budget.ok true.
// Run it once per budget in SIM.viewport (resize the window, RELOAD, install, all). Probes that load the page with a
// query string are asynchronous: `await H.queries()` (pass = violationCount 0).
//
// THE RULES (what the checker sees, and what it cannot)
//   | element        | rule |
//   | texts          | only `text.t` (SVG text with class t) is measured for position; nested `tspan`s count only for rule 6 |
//   | graphics       | only TOP-LEVEL elements with class g are measured; a g inside another g is invisible to it, so put every |
//   |                | graphic in a top-level g (a `rect.g`, `line.g`, `polyline.g` or a `g.g` group) |
//   | arrow          | a `g` whose FIRST child is a `line`; a group that starts with a path or circle is never an arrow |
//   | pc             | `.g.pc` marker circles are tested only against arrows (rule 4); nothing else treats them specially |
//   | 12 px          | rule 6 = computed font-size x the figure's scale >= SIM.minTextPx. It cannot judge glyph size: subscript |
//   |                | digits pass at 12.3 px but draw visibly smaller. Look at them yourself |
//   | overlap        | two boxes overlap only if the intersection exceeds 0.5 viewBox units in x AND in y |
//   | floors         | fewer texts or top-level g than SIM.floors is itself a violation (a renamed class cannot pass vacuously) |
//   | page text      | in #controls and the prediction row every element must compute to >= SIM.minTextPx (checkPage) |
//   | arrow outline  | rule 3 tests a text against an arrow's own polygons (and its line, if stroked), not its rectangle, |
//   |                | so a label may sit in the open corner of a diagonal arrow's rectangle (the 30° in P's angle) |
//   | BLIND SPOT     | every other box is a bounding RECTANGLE, and rules 2 and 4 use the arrow's rectangle |
//   | BLIND SPOT     | the friction rings (`g.hit`), the "?" bubbles and the ✓/✗ marks are `vb` decoration: not measured here; |
//   |                | test/fbd.test.js "labels clear in every state" keeps labels off them |
//   | BLIND SPOT     | colour-only ties and label-to-graphic association are not checked; nor glyph size |
//   | clearSpot      | where sensitivity() plants its faults: checked empty in the default state only |
//
// What each phase proves
//   install      the figure renders >= SIM.minFigPx wide (it REFUSES below that); stores element references.
//   sweep        drives the REAL page through H.views(): for each, clicks Reset, the frame button, the ring end of every
//                pick, Check when the view says so, and sets the push phase through SIM.animHook. Then verifies the
//                page shows that state (frame pressed, rings pressed, Check enabled only with three picks, grading,
//                the x dimension hidden while moving) and runs checkFigure and checkPage.
//                The views: 27 pick states x 2 frames before Check, the 8 complete ones x 2 after Check, the push at
//                u = 0.5 and 1 in both frames: 74.
//   queries      (async) loads the page with each SIM.probes query in a hidden same-origin iframe of the window's size:
//                the same checks, plus the frame the link should press, plus the budget.
//   checkFigure  1 every text lies inside the viewBox; 2 no two texts overlap; 3 no text overlaps a graphic;
//                4 no arrow overlaps a marker circle; 5 every graphic lies inside the viewBox; 6 every text AND
//                tspan renders at >= SIM.minTextPx; 7 non-vacuity floors (counts of texts and graphics).
//   sensitivity  plants faults (a text over a graphic, a text on another text, a text past the viewBox, a 10-unit
//                text, a 10 px span in the controls) and requires the checks to NAME each, then a clean page after
//                removal; also that clearSpot is empty.
//   budget       H.budget() checks the window as it is; H.budget({ width, height }) also requires the window to BE that
//                size. Figure and controls end within SIM.aboveFold px, nothing overlaps the figure, no horizontal scroll.
(function () {
  // ---- SIM: everything specific to this simulation lives in this block --------------------------------
  // (drift) values are copies of source values: test/harness.test.js loads this file and fails if they stop matching
  // the template, FRICTION_TRUTH (src/physics.js), VIEW_PRESETS (src/presets.js) or app.js's harness hook.
  const SIM = {
    figId: 'fig',
    viewBox: { w: 740, h: 345 },                                   // (drift) the template's <svg viewBox>
    controlsId: 'controls', resetId: 'reset', checkId: 'check', retryId: 'retry', pushId: 'push', statusId: 'pred-status',
    frames: ['ground', 'block'],                                   // (drift) VIEW_PRESETS.frame; buttons #frame-<name>
    viewTruth: { fBA: '1', fAB: '-1', fAC: '1' },                  // (drift) FRICTION_TRUTH: the true end of each slot
    anims: [0.5, 1],                                               // the push phases the sweep checks (mid-way, full)
    animHook: '__wsSetAnim',                                       // (drift) app.js, only with ?harness=1
    probes: [
      { query: '?frame=block', expect: { frame: 'block' } },                      // the example link
      { query: '?theta=25&fbd=point', expect: { frame: 'ground' } }               // wedge_fbd's keys: ignored here
    ],
    clearSpot: { x: 436, y: 330 },                                 // between the scene and the diagrams, at the bottom
    minTextPx: 12, minFigPx: 600,
    floors: { texts: 8, graphics: 6 },
    aboveFold: 650,
    viewport: [
      { width: 800, height: 750, note: 'Canvas iframe / narrow window: figure and controls within 650 px' },
      { width: 1280, height: 720, note: 'laptop: figure and controls within 650 px' }
    ]
  };
  const TOL = 0.5;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const KEYS = Object.keys(SIM.viewTruth);
  const queryProbes = SIM.probes.filter(p => p.query);

  // Every state the sweep visits. picks: key -> '1' | '-1' | '0' (none).
  function views() {
    const combos = (signs) => KEYS.reduce((acc, k) => acc.flatMap(p => signs.map(s => ({ ...p, [k]: s }))), [{}]);
    const none = Object.fromEntries(KEYS.map(k => [k, '0']));
    const out = [];
    for (const frame of SIM.frames) for (const picks of combos(['0', '1', '-1'])) out.push({ frame, picks, check: false, u: 0 });
    for (const frame of SIM.frames) for (const picks of combos(['1', '-1'])) out.push({ frame, picks, check: true, u: 0 });
    for (const frame of SIM.frames) for (const u of SIM.anims) out.push({ frame, picks: none, check: false, u });
    return out;
  }
  const EXPECTED_COMBOS = views().length;

  let main = null;                                                  // the page's own context, set by install()
  const need = () => { if (!main) throw new Error('Run H.install() first.'); };

  // A context bundles one page's window, figure and controls, so the same checks run on the page itself and on a
  // hidden iframe's page (queries). Returns null if an element is missing.
  function makeCtx(win) {
    const doc = win.document;
    const $ = (id) => doc.getElementById(id);
    const fig = $(SIM.figId);
    const ui = { controls: $(SIM.controlsId), reset: $(SIM.resetId), check: $(SIM.checkId), retry: $(SIM.retryId), push: $(SIM.pushId), status: $(SIM.statusId), frames: {} };
    for (const f of SIM.frames) ui.frames[f] = $(`frame-${f}`);
    const missing = [fig, ui.controls, ui.reset, ui.check, ui.retry, ui.push, ui.status, ...Object.values(ui.frames)].some(e => !e);
    return missing ? null : { win, doc, fig, ui };
  }

  function install() {
    const f = document.getElementById(SIM.figId);
    const figPx = f ? f.getBoundingClientRect().width : 0;
    if (!f || figPx < SIM.minFigPx) {
      throw new Error(`The figure is only ${Math.round(figPx)} px wide: measurements are unreliable below ` +
        `${SIM.minFigPx} px. Set the window to one of SIM.viewport (${SIM.viewport.map(v => v.width + 'x' + v.height).join(', ')}) and reload.`);
    }
    const c = makeCtx(window);
    if (!c) throw new Error('A page element named in SIM is missing (figure, controls, reset, check, retry, push, status or a frame button).');
    if (typeof window[SIM.animHook] !== 'function') throw new Error(`window.${SIM.animHook} is missing: open the page with ?harness=1.`);
    main = c;
    return { ok: true, figPx: Math.round(figPx), viewport: [window.innerWidth, window.innerHeight] };
  }
  // ---- measuring -------------------------------------------------------------------------
  // The painted box in viewBox units: getBoundingClientRect through the figure's screen transform (handles any
  // letterboxing or zoom). Every element, text or graphic, is measured the same way, so the comparison is like for like.
  function box(c, el) {
    const m = c.fig.getScreenCTM(), r = el.getBoundingClientRect();
    return { x0: (r.left - m.e) / m.a, y0: (r.top - m.f) / m.d, x1: (r.right - m.e) / m.a, y1: (r.bottom - m.f) / m.d };
  }
  const hits = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > TOL && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > TOL;
  const outside = (b) => b.x0 < -TOL || b.y0 < -TOL || b.x1 > SIM.viewBox.w + TOL || b.y1 > SIM.viewBox.h + TOL;
  const r1 = (n) => Math.round(n * 10) / 10;
  const name = (el, b) => el.tagName === 'text'
    ? `text "${el.textContent}"`
    : `<${el.tagName}${el.getAttribute('class') ? '.' + el.getAttribute('class').replace(/\s+/g, '.') : ''}> @${r1(b.x0)},${r1(b.y0)}-${r1(b.x1)},${r1(b.y1)}`;
  // An arrow's own outline in viewBox units: each polygon, and its line when stroked (a thin quad of the stroke's width).
  function outlines(c, a) {
    const inv = c.fig.getScreenCTM().inverse(), out = [];
    const pt = (el, x, y) => { const p = c.fig.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(inv.multiply(el.getScreenCTM())); };
    for (const el of a.el.children) {
      if (el.tagName === 'polygon') out.push(el.getAttribute('points').trim().split(/\s+/).map(q => { const [x, y] = q.split(',').map(Number); return pt(el, x, y); }));
      if (el.tagName === 'line' && el.getAttribute('stroke') !== 'none') {
        const n = (k) => Number(el.getAttribute(k)), w = (parseFloat(el.getAttribute('stroke-width')) || 1) / 2;
        const L = Math.hypot(n('x2') - n('x1'), n('y2') - n('y1')) || 1, px = -(n('y2') - n('y1')) / L * w, py = (n('x2') - n('x1')) / L * w;
        out.push([[n('x1') + px, n('y1') + py], [n('x2') + px, n('y2') + py], [n('x2') - px, n('y2') - py], [n('x1') - px, n('y1') - py]].map(([x, y]) => pt(el, x, y)));
      }
    }
    return out;
  }
  // Does a polygon cross a box (the box shrunk by TOL, so a mere touch passes)? A vertex inside the box, a box corner
  // inside the polygon, or an edge of one crossing an edge of the other.
  function polyHits(poly, b) {
    const r = { x0: b.x0 + TOL, y0: b.y0 + TOL, x1: b.x1 - TOL, y1: b.y1 - TOL };
    if (r.x0 >= r.x1 || r.y0 >= r.y1) return false;
    if (poly.some(p => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1)) return true;
    const inPoly = (x, y) => { let k = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], q = poly[j]; if ((a.y > y) !== (q.y > y) && x < (q.x - a.x) * (y - a.y) / (q.y - a.y) + a.x) k = !k; } return k; };
    const C = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
    if (C.some(([x, y]) => inPoly(x, y))) return true;
    const cross = (p1, p2, p3, p4) => { const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return d(p3, p4, p1) * d(p3, p4, p2) < 0 && d(p1, p2, p3) * d(p1, p2, p4) < 0; };
    for (let i = 0; i < poly.length; i++) { const a = poly[i], q = poly[(i + 1) % poly.length];
      for (let k = 0; k < 4; k++) if (cross([a.x, a.y], [q.x, q.y], C[k], C[(k + 1) % 4])) return true; }
    return false;
  }
  const topLevelG = (c) => Array.from(c.fig.querySelectorAll('.g')).filter(e => !e.parentElement.closest('.g'));

  // Every geometry rule in one place; used by sweep, queries and sensitivity. Returns { violations, minPx, nTexts, nG }.
  function checkFigure(tag, c = main) {
    const out = [];
    const bad = (msg) => out.push(`${tag}: ${msg}`);
    const texts = Array.from(c.fig.querySelectorAll('text.t')).map(el => ({ el, b: box(c, el) }));
    const gs = topLevelG(c).map(el => ({ el, b: box(c, el) }));
    const pcs = gs.filter(g => g.el.classList.contains('pc'));
    const arrows = gs.filter(g => g.el.tagName === 'g' && g.el.firstElementChild && g.el.firstElementChild.tagName === 'line');

    for (const x of texts) if (outside(x.b)) bad(`${name(x.el, x.b)} outside the viewBox`);                       // 1
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {                          // 2
      if (hits(texts[i].b, texts[j].b)) bad(`${name(texts[i].el, texts[i].b)} overlaps ${name(texts[j].el, texts[j].b)}`);
    }
    const shapes = new Map(arrows.map(a => [a, outlines(c, a)]));
    for (const x of texts) for (const g of gs) {                                                                 // 3
      const on = shapes.has(g) ? hits(x.b, g.b) && shapes.get(g).some(p => polyHits(p, x.b)) : hits(x.b, g.b);
      if (on) bad(`${name(x.el, x.b)} overlaps ${name(g.el, g.b)}`);
    }
    for (const a of arrows) for (const p of pcs) {                                                               // 4
      if (hits(a.b, p.b)) bad(`${name(a.el, a.b)} overlaps circle ${name(p.el, p.b)}`);
    }
    for (const g of gs) if (outside(g.b)) bad(`${name(g.el, g.b)} outside the viewBox`);                         // 5
    if (texts.length < SIM.floors.texts) bad(`only ${texts.length} texts found (< ${SIM.floors.texts}): the checks are vacuous`);   // 7
    if (gs.length < SIM.floors.graphics) bad(`only ${gs.length} top-level .g found (< ${SIM.floors.graphics}): the checks are vacuous`);

    // 6: rendered size = computed font-size (user units) x the figure's scale, for every text AND tspan
    const scale = c.fig.getScreenCTM().a;
    let minPx = Infinity;
    for (const el of c.fig.querySelectorAll('text, tspan')) {
      const px = parseFloat(c.win.getComputedStyle(el).fontSize) * scale;
      if (px < minPx) minPx = px;
      if (!(px >= SIM.minTextPx)) bad(`${name(el, box(c, el))} renders at ${r1(px)} px (< ${SIM.minTextPx})`);
    }
    return { violations: out, minPx, nTexts: texts.length, nG: gs.length };
  }

  // The HTML rule (checkFigure is SVG only): every element in the controls and the prediction row computes to at least
  // SIM.minTextPx (a <sub> defaults to 83% of its parent).
  function checkPage(tag, c = main) {
    const out = [];
    const label = (el) => `<${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).replace(/\s+/g, '.') : ''}> "${(el.textContent || '').trim().slice(0, 24)}"`;
    for (const el of c.doc.querySelectorAll(`#${SIM.controlsId}, #${SIM.controlsId} *, .pred-row, .pred-row *, #hint, #hint *`)) {
      const px = parseFloat(c.win.getComputedStyle(el).fontSize);
      if (!(px >= SIM.minTextPx)) out.push(`${tag}: ${label(el)} computes to ${r1(px)} px (< ${SIM.minTextPx})`);
    }
    return out;
  }

  // ---- driving the real UI ---------------------------------------------------------------
  const click = (c, el) => el.dispatchEvent(new c.win.MouseEvent('click', { bubbles: true, cancelable: true }));
  const ring = (c, key, sign) => c.fig.querySelector(`.hit[data-key="${key}"][data-sign="${sign}"]`);

  // Reset, then the view's frame, picks, Check and push phase, each through the page's own controls.
  function applyView(c, v) {
    c.ui.reset.click();
    c.ui.frames[v.frame].click();
    for (const k of KEYS) if (v.picks[k] !== '0') { const r = ring(c, k, v.picks[k]); if (r) click(c, r); }
    if (v.check) c.ui.check.click();
    if (v.u > 0) c.win[SIM.animHook](v.u);
  }

  // What the page shows must be the view: returns problems.
  function verify(c, v, tag) {
    const probs = [];
    const bad = (m) => probs.push(`${tag}: ${m}`);
    for (const f of SIM.frames) {
      const on = f === v.frame;
      if (c.ui.frames[f].getAttribute('aria-pressed') !== String(on) || c.ui.frames[f].classList.contains('on') !== on) bad(`frame button ${f} should be ${on ? 'pressed' : 'unpressed'}`);
    }
    const nPicked = KEYS.filter(k => v.picks[k] !== '0').length;
    if (v.check) {
      if (c.fig.querySelector('.hit')) bad('a ring is still clickable after Check');
      if (c.fig.querySelectorAll('.fric-true').length !== KEYS.length) bad(`${c.fig.querySelectorAll('.fric-true').length} true friction arrows after Check, expected ${KEYS.length}`);
      const nRight = KEYS.filter(k => v.picks[k] === SIM.viewTruth[k]).length;
      const wantCls = nRight === KEYS.length ? 'ok' : 'bad';
      if (!c.ui.status.classList.contains(wantCls)) bad(`the pill should be ${wantCls} (${nRight} right), it is "${c.ui.status.className}"`);
      if (c.fig.querySelectorAll('.fric-wrong').length !== KEYS.length - nRight) bad(`${c.fig.querySelectorAll('.fric-wrong').length} dashed wrong picks, expected ${KEYS.length - nRight}`);
      if (c.ui.retry.hidden) bad('Try again is hidden after Check');
    } else {
      for (const k of KEYS) for (const s of ['1', '-1']) {
        const r = ring(c, k, s);
        if (!r) { bad(`no ring for ${k} ${s}`); continue; }
        if (r.getAttribute('aria-pressed') !== String(v.picks[k] === s)) bad(`ring ${k} ${s} aria-pressed ${r.getAttribute('aria-pressed')}`);
      }
      if (c.fig.querySelectorAll('.fric-pick').length !== nPicked) bad(`${c.fig.querySelectorAll('.fric-pick').length} picked arrows, expected ${nPicked}`);
      if (c.ui.check.disabled !== (nPicked < KEYS.length)) bad(`Check is ${c.ui.check.disabled ? 'disabled' : 'enabled'} with ${nPicked} picks`);
      if (!c.ui.retry.hidden) bad('Try again is showing before Check');
    }
    const xdim = c.fig.querySelector('.xdim-mark');
    if (!!xdim !== (v.u === 0)) bad(`the x dimension is ${xdim ? 'drawn' : 'absent'} at u = ${v.u}`);
    return probs;
  }
  const viewTag = (v) => `${v.frame} ${KEYS.map(k => `${k}=${v.picks[k]}`).join(' ')}${v.check ? ' checked' : ''}${v.u ? ` u=${v.u}` : ''}`;
  const restore = () => { main.ui.reset.click(); };

  function sweep() {
    need();
    const violations = [];
    let combos = 0, minTextPx = Infinity, minTexts = Infinity, minGs = Infinity;
    try {
      for (const v of views()) {
        const tag = viewTag(v);
        applyView(main, v);
        for (const p of verify(main, v, tag)) violations.push(p);
        const c = checkFigure(tag);
        for (const x of c.violations) violations.push(x);
        for (const x of checkPage(tag)) violations.push(x);
        minTextPx = Math.min(minTextPx, c.minPx);
        minTexts = Math.min(minTexts, c.nTexts);
        minGs = Math.min(minGs, c.nG);
        combos++;
      }
      if (combos !== EXPECTED_COMBOS) violations.push(`sweep ran ${combos} combos, expected ${EXPECTED_COMBOS}`);
    } finally {
      restore();
    }
    return { combos, violations, minTextPx: r1(minTextPx), minTexts, minGs };
  }

  // ---- probes that need a page load: a query string, in a hidden iframe ---------------------------
  function loadQuery(search) {
    return new Promise((resolve, reject) => {
      const fr = document.createElement('iframe');
      fr.style.cssText = `position:fixed;left:0;top:0;width:${window.innerWidth}px;height:${window.innerHeight}px;border:0;visibility:hidden;pointer-events:none`;
      const timer = setTimeout(() => { fr.remove(); reject(new Error(`the page did not load with ${search} within 10 s`)); }, 10000);
      fr.onload = () => { clearTimeout(timer); resolve(fr); };
      fr.src = window.location.pathname + search;
      document.body.appendChild(fr);
    });
  }

  async function queries() {
    need();
    const violations = [];
    let combos = 0;
    for (const p of queryProbes) {
      const fr = await loadQuery(p.query);
      try {
        const c = makeCtx(fr.contentWindow);
        const tag = `query ${p.query}`;
        if (!c) { violations.push(`${tag}: the page did not build its elements`); continue; }
        const none = Object.fromEntries(KEYS.map(k => [k, '0']));
        for (const x of verify(c, { frame: p.expect.frame, picks: none, check: false, u: 0 }, tag)) violations.push(x);
        for (const x of checkFigure(tag, c).violations) violations.push(x);
        for (const x of checkPage(tag, c)) violations.push(x);
        const b = budgetOf(c);
        if (!b.ok) violations.push(`${tag}: budget ${JSON.stringify(b)}`);
        combos++;
      } finally {
        fr.remove();
      }
    }
    return { combos, violationCount: violations.length, sample: violations.slice(0, 10) };
  }

  function plant(x, y, str, size, anchor) {
    const n = main.doc.createElementNS(SVG_NS, 'text');
    n.setAttribute('class', 't');
    n.setAttribute('x', x);
    n.setAttribute('y', y);
    n.setAttribute('font-size', size);
    if (anchor) n.setAttribute('text-anchor', anchor);
    n.textContent = str;
    main.fig.appendChild(n);
    return n;
  }

  function sensitivity() {
    need();
    restore();
    const planted = [];
    const put = (...a) => { const n = plant(...a); planted.push(n); return n; };
    let r;
    let tiny = null;
    try {
      const spot = SIM.clearSpot;
      const inside = (b) => spot.x >= b.x0 && spot.x <= b.x1 && spot.y >= b.y0 && spot.y <= b.y1;
      const clearSpotEmpty = ![...main.fig.querySelectorAll('text.t')].some(el => inside(box(main, el))) && !topLevelG(main).some(el => inside(box(main, el)));
      // 1: a text in the middle of the largest graphic: the checker must name that graphic
      const gs = topLevelG(main).map(el => ({ el, b: box(main, el) }));
      const area = (g) => (g.b.x1 - g.b.x0) * (g.b.y1 - g.b.y0);
      const big = gs.reduce((m, g) => (area(g) > area(m) ? g : m));
      put((big.b.x0 + big.b.x1) / 2 - 20, (big.b.y0 + big.b.y1) / 2 + 6, 'PROBE1', 16);
      // 2: exactly on an existing label (same anchor, same baseline)
      const first = main.fig.querySelector('text.t');
      put(first.getAttribute('x'), first.getAttribute('y'), 'PROBE2', 16, first.getAttribute('text-anchor'));
      put(SIM.viewBox.w - 5, SIM.clearSpot.y, 'PROBE3', 16);              // 3: runs past the right edge of the viewBox
      put(SIM.clearSpot.x, SIM.clearSpot.y, 'PROBE4', 10);                  // 4: renders below the minimum size
      // 6: on the shaft of the most diagonal arrow (its line's midpoint): the outline test must still name that arrow
      const arrs = gs.filter(g => g.el.tagName === 'g' && g.el.firstElementChild && g.el.firstElementChild.tagName === 'line');
      const diag = arrs.reduce((m, g) => (Math.min(g.b.x1 - g.b.x0, g.b.y1 - g.b.y0) > Math.min(m.b.x1 - m.b.x0, m.b.y1 - m.b.y0) ? g : m));
      const sp = diag.el.firstElementChild, mid = (k) => (Number(sp.getAttribute(k + '1')) + Number(sp.getAttribute(k + '2'))) / 2;
      put(mid('x'), mid('y') + 6, 'PROBE6', 16, 'middle');
      // 5: a 10 px span in the controls (checkPage must name it)
      tiny = main.doc.createElement('span');
      tiny.textContent = 'PLANTTINY';
      tiny.style.fontSize = '10px';
      main.ui.controls.appendChild(tiny);
      const tinyCaught = checkPage('probe').some(v => v.includes('PLANTTINY') && v.includes('computes to'));
      const all = checkFigure('probe').violations;
      const named = all.filter(v => v.includes('PROBE'));
      const of = (p) => named.filter(v => v.includes(p));
      const gName = name(big.el, big.b);
      const gCaught = of('PROBE1').some(v => v.endsWith(`overlaps ${gName}`));
      const textCaught = of('PROBE2').some(v => v.includes(`overlaps text "${first.textContent}"`) || v.includes(`"${first.textContent}" overlaps`));
      const clipCaught = of('PROBE3').some(v => v.includes('outside the viewBox'));
      const smallCaught = of('PROBE4').some(v => v.includes('renders at'));
      const shaftCaught = of('PROBE6').some(v => v.endsWith(`overlaps ${name(diag.el, diag.b)}`));
      const onlyPlanted = all.length === named.length;                       // no genuine element is flagged
      r = { gCaught, textCaught, clipCaught, smallCaught, shaftCaught, tinyCaught, clearSpotEmpty, onlyPlanted, named: named.length };
    } finally {
      for (const n of planted) n.remove();
      if (tiny) tiny.remove();
      restore();
    }
    r.cleanAfter = checkFigure('after').violations.length === 0 && checkPage('after').length === 0;
    r.flagged = r.gCaught && r.textCaught && r.clipCaught && r.smallCaught && r.shaftCaught && r.tinyCaught && r.clearSpotEmpty && r.onlyPlanted && r.cleanAfter;
    return r;
  }

  // The window-fit rules for one context (the page, or a query probe's iframe). Uses that window's real size.
  function budgetOf(c) {
    const bottom = (el) => Math.round(el.getBoundingClientRect().bottom);
    const inter = (a, b) => Math.round(Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
      Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
    const innerH = c.win.innerHeight, doc = c.doc.documentElement;
    const figRect = c.fig.getBoundingClientRect();
    const figBottom = bottom(c.fig), controlsBottom = bottom(c.ui.controls);
    const pageHeight = doc.scrollHeight;
    const sideOverlap = inter(c.ui.controls.parentElement.getBoundingClientRect(), figRect);
    const controlsClipped = c.ui.controls.scrollHeight > c.ui.controls.clientHeight + 1;
    const hscroll = doc.scrollWidth > doc.clientWidth;
    const controlsVisible = controlsBottom <= innerH;
    const fits = pageHeight <= innerH;
    const aboveFold = figBottom <= SIM.aboveFold && controlsBottom <= SIM.aboveFold;
    const ok = aboveFold && controlsVisible && !hscroll && sideOverlap === 0 && !controlsClipped;
    return { viewport: [c.win.innerWidth, innerH], figBottom, controlsBottom, aboveFold, hscroll, controlsVisible, ok, pageHeight, fits, sideOverlap, controlsClipped };
  }

  // budget() checks the window as it is. budget({ width, height }) also REQUIRES the window to be that size.
  function budget(want) {
    need();
    const here = { width: window.innerWidth, height: window.innerHeight };
    const listed = SIM.viewport.find(v => v.width === here.width && v.height === here.height);
    if (want && (want.width !== here.width || want.height !== here.height)) {
      return { ok: false, listed: !!listed, error: `the window is ${here.width}x${here.height}, not ${want.width}x${want.height}: resize the window, reload, run H.install() again` };
    }
    const r = budgetOf(main);
    r.listed = !!listed;
    r.note = listed ? listed.note : `${here.width}x${here.height} is not one of SIM.viewport: fine for a look, not a budget run`;
    return r;
  }

  function all() {
    const inst = install();
    const s = sweep();
    return {
      install: inst,
      sweep: { combos: s.combos, violationCount: s.violations.length, sample: s.violations.slice(0, 10), minTextPx: s.minTextPx, minTexts: s.minTexts, minGs: s.minGs },
      sensitivity: sensitivity(),
      budget: budget(),
      queries: queryProbes.length ? `${queryProbes.length} query probes not run here: await H.queries()` : 'none'
    };
  }

  window.H = { install, sweep, queries, sensitivity, budget, all, checkFigure, checkPage, views, SIM };
})();
