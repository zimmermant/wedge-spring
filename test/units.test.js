import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stubElement, installSvgDocument } from './stub-dom.js';
import { createScene } from '../src/scene.js';
import { drawFbd } from '../src/fbd.js';
import { VIEW_DEFAULTS } from '../src/view.js';
import { UNITS, NUMBER, bareNumbers, plainSpaceNumbers, unlistedNumerals } from './unit-rule.js';
import { nb } from './nb.js';

// The unit lint: every number the page can show is followed by its unit. It builds the page's text for every
// reachable state (the 27 pick states and 8 checked states, in both frames) and fails on any bare number or any plain
// space before a unit. Not linted, with reasons: the 12-5-13 triangle's side labels (text.tri: a slope's ratio, not a
// quantity) and the prediction row's counts ("2 of 3 right": counts of directions, not quantities).
installSvgDocument();
const here = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(join(here, '..', 'src', 'index.template.html'), 'utf8');

const NON_ASCII_NUMERIC_OK = new Map([]);
const ALLOWED = new Set(NON_ASCII_NUMERIC_OK.keys());

const PICKS = [];
for (const a of [0, 1, -1]) for (const b of [0, 1, -1]) for (const c of [0, 1, -1]) PICKS.push({ fBA: a, fAB: b, fAC: c });
const STATES = [];
for (const frame of ['ground', 'wedge']) {
  for (const pred of PICKS) STATES.push({ ...VIEW_DEFAULTS, frame, pred, checked: false });
  for (const pred of PICKS.filter(p => p.fBA && p.fAB && p.fAC)) STATES.push({ ...VIEW_DEFAULTS, frame, pred, checked: true });
}
// Numbers one state shows in the figure: the caption's P, k, mu', mu_s, the 30 degrees, and x after Check.
const MEASURED_PER_STATE = { scene: 5 };
const FLOOR_SHARE = 0.85;

const seen = { strings: 0, numbers: 0 };
const offenders = [];
const plainSpace = [];
function lint(str, where) {
  assert.equal(typeof str, 'string', where);
  seen.strings++;
  seen.numbers += (str.match(NUMBER) || []).length;
  const odd = unlistedNumerals(str, ALLOWED);
  assert.deepEqual(odd, [], `${where}: numeric character(s) ${odd.join(' ')} not allow-listed: "${str}"`);
  for (const b of bareNumbers(str)) offenders.push(`${where}: ${b}`);
  for (const b of plainSpaceNumbers(str)) plainSpace.push(`${where}: ${b}`);
}
function verdict(source) {
  const mine = offenders.filter(o => o.startsWith(source));
  assert.deepEqual(mine.slice(0, 5), [], `${mine.length} number(s) without a unit; first ones: ${mine.slice(0, 5).join(' || ')}`);
  const sp = plainSpace.filter(o => o.startsWith(source));
  assert.deepEqual(sp.slice(0, 5), [], `${sp.length} number(s) with a plain space before the unit; first ones: ${sp.slice(0, 5).join(' || ')}`);
}

test('the rule: UNITS is ordered longest-first and lists lb/ft, lb, ft and their words', () => {
  for (const u of ['lb/ft', 'lb', 'ft', 'pounds', 'feet', '°']) assert.ok(UNITS.includes(u), u);
  for (let i = 0; i < UNITS.length; i++) for (let j = i + 1; j < UNITS.length; j++) assert.ok(!UNITS[j].startsWith(UNITS[i]) || UNITS[j] === UNITS[i], `${UNITS[i]} before ${UNITS[j]}`);
});

test('the rule: a unit must end at a word boundary ("2 ftx" is a bare number)', () => {
  assert.equal(bareNumbers(nb('2~ftx')).length, 1);
  assert.deepEqual(bareNumbers(nb('2~ft.')), []);
});

test('the rule: a non-ASCII numeral is reported unless allow-listed', () => {
  assert.deepEqual(unlistedNumerals('x₁', new Set()), ['₁']);
  assert.deepEqual(unlistedNumerals('x₁', new Set(['₁'])), []);
  assert.deepEqual(unlistedNumerals('x = 12', new Set()), []);
});

test('the rule: a unit after a no-break space passes; a bare number and a plain space fail; a coefficient after its symbol passes', () => {
  assert.deepEqual(bareNumbers(nb('P = 1976~lb')), []);
  assert.deepEqual(bareNumbers(nb('x = 1.65~ft')), []);
  assert.deepEqual(bareNumbers(nb('k = 800~lb/ft')), []);
  assert.deepEqual(bareNumbers('μAB = 0.50'), []);
  assert.deepEqual(bareNumbers('μAC = 0.20'), []);
  assert.deepEqual(bareNumbers('μ = 0.20'), []);
  assert.equal(bareNumbers('P = 1976').length, 1);
  assert.equal(bareNumbers('s = 0.50').length, 1, 'a coefficient needs its μ');
  assert.equal(plainSpaceNumbers('P = 1976 lb').length, 1);
});

test('the lint itself: a bare number and a plain space each make lint() fail its verdict', () => {
  const s0 = seen.strings, n0 = seen.numbers, o0 = offenders.length, p0 = plainSpace.length;
  lint('self 7', 'selftest-bare'); lint('self 7 lb', 'selftest-plain');
  assert.throws(() => verdict('selftest-bare'), /without a unit/);
  assert.throws(() => verdict('selftest-plain'), /plain space/);
  offenders.length = o0; plainSpace.length = p0; seen.strings = s0; seen.numbers = n0;
});

const fullText = (n) => n.textContent + n.children.map(c => c.textContent).join('');
const cls = (n) => (n.attrs.class || '').split(/\s+/);

test('unit lint: every text of the figure (scene and free-body diagrams) in every state', () => {
  const before = seen.numbers;
  for (const v of STATES) {
    const svg = stubElement('svg');
    createScene(svg, { drawFbd: (s, view) => drawFbd(s, view, () => {}) }).render(v, 0);
    for (const n of svg.children) if (n.tag === 'text' && !cls(n).includes('tri')) lint(fullText(n), `scene ${JSON.stringify(v)}`);
  }
  const got = seen.numbers - before, avg = got / STATES.length;
  assert.ok(got >= Math.floor(FLOOR_SHARE * MEASURED_PER_STATE.scene * STATES.length), `only ${got} numbers (${avg.toFixed(2)} per state)`);
  assert.ok(avg <= MEASURED_PER_STATE.scene / FLOOR_SHARE + 1, `${avg.toFixed(2)} per state: recalibrate MEASURED_PER_STATE.scene`);
  verdict('scene');
});

// Visible text of the template: tags dropped, plus the attributes a reader or a screen reader gets.
function templateStrings(html) {
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/&nbsp;/g, nb('~'));
  const out = [];
  for (const m of body.matchAll(/\b(?:aria-label|title|alt)="([^"]*)"/g)) out.push(`attr: ${m[1]}`);
  const visible = body.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<svg\b[\s\S]*?<\/svg>/g, ' ');
  for (const run of visible.replace(/<\/?(?:b|i|sub|label)\b[^>]*>/g, '').split(/<[^>]*>/)) {
    const t = run.replace(/[ \t\r\n]+/g, ' ').trim();
    if (t) out.push(`text: ${t}`);
  }
  return out;
}

test('unit lint: the template (the given line, buttons, aria text); a triangle\'s side ratio is not a quantity', () => {
  const strs = templateStrings(template).map(s => s.replace(/5-12-13/g, 'five-twelve-thirteen'));
  assert.ok(strs.some(s => s.includes(nb('490~lb'))), 'the given line was linted');
  for (const s of strs) lint(s, 'template');
  verdict('template');
});

test('the lint saw enough', () => {
  assert.ok(seen.strings > 10 * STATES.length, `strings checked: ${seen.strings}`);
});
