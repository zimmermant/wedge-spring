// The GENERIC mutation rows: [file, what, find, replace, opts?]. They break files that you do NOT edit when you adopt the
// kit, so they stay as they are: build.js, test/unit-rule.js, the template's markers and the hover/active/focus CSS,
// the core of format.js, .gitignore, the harness API. wedge_spring: the rows for wedge_fbd's fields.js, state.js, sliders,
// link notes and calculation were removed (this page has none of them); its own rows are in rows-sim.mjs.
// Their finds are exact text of those files; if you change one of those files, the row tells you (CANNOT APPLY).
//   file     a src/ file name, 'build.js', or a test or tools path ('test/unit-rule.js')
//   what     one line: the behaviour that is broken (shown in the report)
//   find     text that occurs EXACTLY ONCE in the file (it is replaced once)
//   replace  the broken text; it must still parse and must change behaviour (see mutations.mjs)
//   opts     { max: N } raises the failing-test limit for a row on code that many tests use (say why in a comment);
//            { needsSnap: true } / { needsMark: true }: the row breaks snap (zero label, keyboard) or mark code, which only a project
//            with such an input can catch: mutations.mjs skips it when no FIELDS entry has `snap` / `mark`
// A row on a guard that your inputs can never reach is an EQUIVALENT MUTANT (it shows MISSED and no test could catch it):
// delete the guard from the code, not the test.
const BS = String.fromCharCode(92);          // a backslash, so this file holds no escape the tools might expand
const NBSP_CHAR = String.fromCharCode(0xa0); // the literal character, built here so this file does not contain it

export const GENERIC = [
  // ---- format.js: the one way a number reaches the screen --------------------------------------------
  ['format.js', 'fmt prints a hyphen-minus instead of U+2212',
    "const s = String(Number(n.toFixed(dp)));\n  return s.startsWith('-') ? MINUS + s.slice(1) : s;", "const s = String(Number(n.toFixed(dp)));\n  return s;", { max: 40 }],
  ['format.js', 'fmtFixed lets -0.00 through',
    "if (/^-0(\\.0*)?$/.test(s)) s = s.slice(1);", ''],
  ['format.js', 'withUnit joins with a plain space instead of a no-break space',
    'return `${text}${NBSP}${unit}`;', 'return `${text} ${unit}`;', { max: 40 }],
  ['format.js', 'NBSP is a plain space (the constant itself)',
    "export const NBSP = '" + BS + "u00a0';", "export const NBSP = ' ';", { max: 60 }],
  ['format.js', 'MINUS is a hyphen-minus',
    "export const MINUS = '−';", "export const MINUS = '-';", { max: 60 }],
  ['format.js', 'unfmt does not understand the true minus sign',
    "return Number(String(text).replace(MINUS, '-'));", 'return Number(String(text));', { max: 15 }],

  // ---- the repo hygiene file --------------------------------------------------------------------------
  ['.gitignore', 'questions.md is no longer ignored', 'questions.md\n', '', { max: 5 }],
  ['.gitignore', 'the specs folder is no longer ignored', 'docs/superpowers/\n', '', { max: 5 }],
  ['.gitignore', 'dist/ becomes ignored (GitHub Pages would serve nothing)', '# dist/ is NOT ignored on purpose', 'dist/\n# dist/ is NOT ignored on purpose', { max: 5 }],

  // ---- the harness's own API, and the no-literal-no-break-space rule ---------------------------------
  ['tools/browser-harness.js', 'the harness no longer exposes its queries()',
    'window.H = { install, sweep, queries, sensitivity, budget, all, checkFigure, checkPage, views, SIM };', 'window.H = { install, sweep, sensitivity, budget, all, checkFigure, checkPage, views, SIM };'],
  ['tools/browser-harness.js', 'the harness no longer exposes its views() (the sweep\'s state list)',
    'checkFigure, checkPage, views, SIM };', 'checkFigure, checkPage, SIM };'],
  ['tools/browser-harness.js', 'the harness no longer exposes checkPage()',
    'checkFigure, checkPage, views, SIM };', 'checkFigure, views, SIM };'],
  ['format.js', 'a literal no-break space sneaks into a source file (looks like a plain space)',
    "export const MINUS = '−';           // U+2212, the true minus sign", "export const MINUS = '−';           // U+2212, the" + NBSP_CHAR + "true minus sign"],
  ['test/nbsp.test.js', 'the scanner looks for the wrong character',
    'new RegExp(String.fromCharCode(0xa0))', 'new RegExp(String.fromCharCode(0xa1))'],

  // ---- app.js: wiring -----------------------------------------------------------------------------------
  ['app.js', 'the page title is never set',
    'document.title = APP_TITLE;', ''],
  // ---- the template and the stylesheet --------------------------------------------------------------
  ['index.template.html', 'a second CSS marker is left in the page',
    '</head>', '<!--INLINE_CSS--></head>'],
  ['index.template.html', 'the reset button loses its id',
    ' id="reset"', ' id="reset-all"', { max: 15 }],
  ['styles.css', 'the button no longer responds to hover',
    '.btn:hover:not([aria-disabled="true"]) { background: #e2e8f0; border-color: #4a5568; }', ''],
  ['styles.css', 'the button no longer responds to being pressed',
    '.btn:active { background: #cbd5e0; transform: translateY(1px); }', ''],
  ['styles.css', 'the column is 700 px wide, not 740',
    '.page { max-width: 740px; margin: 0 auto; }', '.page { max-width: 700px; margin: 0 auto; }'],

  // ---- build.js -----------------------------------------------------------------------------------------
  ['build.js', 'the duplicate-name check is removed',
    'if (seen.has(name)) {', 'if (false) {'],
  ['build.js', 'the destructuring guard is removed',
    'if (DESTRUCTURE.test(line)) {', 'if (false) {'],
  ['build.js', 'the multi-declarator guard is removed',
    'if (MULTI_DECL.test(line) && hasTopLevelComma(line)) {', 'if (false) {'],
  ['build.js', 'the size budget counts characters, not bytes',
    "const bytes = Buffer.byteLength(html, 'utf8');", 'const bytes = html.length;'],
  ['build.js', 'the external-URL check is removed',
    "if (/https?:" + BS + "/" + BS + "//.test(html.split(SVG_NS).join(''))) problems.push", 'if (false) problems.push'],
  ['build.js', 'CSS and JS are spliced as replacement patterns ($& is expanded)',
    "html.replace('<!--INLINE_CSS-->', () => `${BUILD_MARKER}" + BS + "n<style>" + BS + "n${css}" + BS + "n</style>`)", "html.replace('<!--INLINE_CSS-->', `${BUILD_MARKER}" + BS + "n<style>" + BS + "n${css}" + BS + "n</style>`)"],
  ['build.js', 'the bundle is not byte-reproducible (a random comment)',
    '"use strict";' + BS + 'n${parts.join(', '"use strict";' + BS + 'n// ${Math.random()}' + BS + 'n${parts.join('],
  ['build.js', 'the JavaScript marker is left in the page',
    "() => `<script>" + BS + "n${js}" + BS + "n</script>`", "() => `<!--INLINE_JS--><script>" + BS + "n${js}" + BS + "n</script>`"],
  ['build.js', 'a module is dropped from the module list',
    "'view.js', 'presets.js'", "'presets.js'"],
  ['build.js', 'the assembled bundle is not parsed',
    'new Script(js);', ''],
  ['build.js', 'a template without its markers is accepted',
    "if (!html.includes('<!--INLINE_CSS-->') || !html.includes('<!--INLINE_JS-->')) {", 'if (false) {'],
  ['build.js', 'a surviving import statement is not noticed',
    "if (/^" + BS + "s*import" + BS + "s/m.test(js)) problems.push('an import statement survived');", ''],
  ['build.js', 'a wrapped import is not stripped',
    'import' + BS + 's[^;]*from', 'import' + BS + 's[^;' + BS + 'n]*from'],
  ['build.js', 'a comma inside a template literal counts as a second declarator',
    `if (c === '"' || c === "'" || c === '\`') { quote = c; continue; }`, `if (c === '"' || c === "'") { quote = c; continue; }`],
  ['build.js', 'indented declarations are scanned too (function-local names collide)',
    'const DECL = /^(?:export' + BS + 's+)?', 'const DECL = /^' + BS + 's*(?:export' + BS + 's+)?', { max: 30 }],
  ['build.js', 'a stale page is not removed (the marker check says every .html is stale)',
    '    if (!readFileSync(join(dir, name), \'utf8\').includes(BUILD_MARKER)) continue;\n', ''],
  ['build.js', 'a stale page is removed even without the marker check on its extension',
    "if (!name.endsWith('.html') || keep.has(name)) continue;", "if (keep.has(name)) continue;"],
  ['build.js', 'a stale page is not removed at all',
    '    unlinkSync(join(dir, name));\n', ''],
  ['build.js', 'the page just built is treated as stale',
    "if (!name.endsWith('.html') || keep.has(name)) continue;", "if (!name.endsWith('.html')) continue;"],
  ['build.js', 'the pages carry no build marker',
    "() => `${BUILD_MARKER}" + BS + "n<style>", "() => `<style>"],

  // ---- test/unit-rule.js (the unit lint's own rule) -------------------------------------------------
  ['test/unit-rule.js', 'the whole-word lookahead is lost: "2 metre" counts as a unit',
    "(?![A-Za-z0-9" + BS + BS + "/])`);", "`);"],
  ['test/unit-rule.js', 'a plain space before a unit is no longer an offence',
    "after.startsWith(' ')", 'false'],
  ['test/unit-rule.js', 'the unit list is not longest-first (lb is put in front of lb/ft)',
    'export const UNITS = [', "export const UNITS = ['lb', "],
  ['test/unit-rule.js', 'a non-ASCII numeral (₁, ①) is no longer reported',
    "if (/" + BS + "p{N}/u.test(ch) && !/[0-9]/.test(ch) && !allow.has(ch)) bad.push(ch);", ''],
  ['test/unit-rule.js', 'an allow-listed numeral is reported anyway',
    '!/[0-9]/.test(ch) && !allow.has(ch)) bad.push(ch);', '!/[0-9]/.test(ch)) bad.push(ch);'],
  ['test/units.test.js', 'the lint stops counting numbers (it could pass by checking nothing)',
    'seen.numbers += (str.match(NUMBER) || []).length;', 'seen.numbers += 0;', { max: 20 }],
  // wedge: the allow-list is empty, so 'an allow-listed numeral that never occurs goes unnoticed' has nothing to break (deleted)
  ['test/nb.js', 'nb() converts nothing (expected strings keep their "~")',
    "s.replaceAll('~', NBSP)", 's', { max: 80 }],
];
