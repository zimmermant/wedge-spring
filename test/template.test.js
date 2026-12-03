import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// The template and the stylesheet are text, so their conventions are pinned as text.
const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const html = readFileSync(join(src, 'index.template.html'), 'utf8');
const css = readFileSync(join(src, 'styles.css'), 'utf8');
const count = (s, re) => (s.match(re) || []).length;

test('the template has each inline marker exactly once', () => {
  assert.equal(count(html, /<!--INLINE_CSS-->/g), 1);
  assert.equal(count(html, /<!--INLINE_JS-->/g), 1);
});

test('the title and the heading are exactly "When does B slip?"', () => {
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], 'When does B slip?');
  assert.equal(html.match(/<h1>([^<]*)<\/h1>/)[1], 'When does B slip?');
  assert.match(readFileSync(join(src, 'app.js'), 'utf8'), /const APP_TITLE = 'When does B slip\?';/);
});

test('every id app.js looks up literally exists in the template', () => {
  const app = readFileSync(join(src, 'app.js'), 'utf8');
  const ids = [...app.matchAll(/(?:getElementById|\$)\('([\w-]+)'\)/g)].map(m => m[1]);
  assert.ok(ids.length >= 7, `only ${ids.length} ids found in app.js`);
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `#${id} is missing from the template`);
});

test('no inputs, no calculation, no point diagram, no components toggle', () => {
  for (const s of ['type="range"', 'id="calc"', 'fbd-point', 'fbd-extended', 'id="comps"', '-slider', 'example-link', 'from-link']) assert.ok(!html.includes(s), s);
});

test('the prediction row, the frame switch, Push and Reset', () => {
  assert.match(html, /<span id="pred-status" class="status info" aria-live="polite">/);
  assert.match(html, /<div id="hint" class="hint" aria-live="polite"><\/div>/);
  assert.match(html, /<button type="button" id="check" class="btn primary" disabled>Check<\/button>/);
  assert.match(html, /<button type="button" id="retry" class="btn" hidden>Try again<\/button>/);
  assert.match(html, /<button type="button" id="frame-ground" class="on" aria-pressed="true">Ground<\/button>/);
  assert.match(html, /<button type="button" id="frame-block" class="" aria-pressed="false">Block B<\/button>/);
  assert.ok(!html.includes('frame-wedge') && !html.includes('Wedge A<'), 'Wedge A is gone');
  assert.match(html, /<button type="button" id="push" class="btn small">▶ Push<\/button>/);
  assert.match(html, /<button type="button" id="reset" class="btn small">Reset<\/button>/);
});

test('the given line is only the weight (Todd, 2026-12-03: the rest is on the figure), 490 joined to lb by &nbsp;', () => {
  assert.equal(html.match(/<p id="given" class="given">([\s\S]*?)<\/p>/)[1], 'Each block weighs 490&nbsp;lb.');
});

test('the figure is a labelled group with the 740 x 345 viewBox, empty in the template (a redraw clears it)', () => {
  assert.match(html, /<svg id="fig" viewBox="0 0 740 345" role="group" aria-label="[^"]+"><\/svg>/);
});

test('the page is one 740 px centred column, flush (no page background, card or outer margin)', () => {
  assert.match(css, /\.page \{ max-width: 740px; margin: 0 auto; \}/);
  assert.match(css, /body \{[^}]*margin: 0;[^}]*padding: 0;/);
  assert.match(css, /body \{[^}]*background: #ffffff;/);
  assert.match(css, /\.panel \{ border: 0; padding: 0; background: transparent; \}/);
});

test('every interactive element visibly responds: buttons, segmented buttons and the friction rings', () => {
  for (const sel of ['.btn', '.seg button']) for (const st of [':hover', ':active', ':focus-visible']) assert.ok(css.includes(`${sel}${st}`), `${sel}${st}`);
  assert.ok(css.includes('.btn:disabled'));
  assert.ok(css.includes('.seg button.on'));
  for (const sel of ['.hit:hover .halo', '.hit:focus-visible .halo', '.vec::after']) assert.ok(css.includes(sel), sel);
  assert.match(css, /\.hit:focus-visible \.halo \{[^}]*stroke: #2b6cb0;[^}]*stroke-width: 2\.5;/);
});

test('subscripts keep the 12 px floor', () => {
  assert.ok(!css.includes('.given sub'), 'the given line has no subscripts now: no rule for them');
  assert.match(css, /\.hint sub \{ font-size: 12px;/);
});

test('an aria-disabled button (Push while moving) looks disabled, as a disabled one does', () => {
  assert.match(css, /\.btn:disabled, \.btn\[aria-disabled="true"\] \{ opacity: \.45; cursor: not-allowed;/);
});

test('no leftover CSS from wedge_fbd: no rule for the From-the-link note or the lit partner pairs', () => {
  for (const s of ['#from-link', '.pair-on', '[data-pair]']) assert.ok(!css.includes(s), s);
});
