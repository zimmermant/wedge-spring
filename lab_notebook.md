# Lab notebook: When does B slip? (wedge and spring)

## 2026-12-02 — The page answers a Livelier poll on f_BA

**Summary:** Todd will run this page in Livelier, which pushes simulations and polls to students' phones. The direction of friction on block B (f_BA) is now a multiple-choice poll the simulation answers. Built on `main` (9fff5e7) and republished to `zimmermant/wedge-spring`.
- Design: `docs/superpowers/specs/2026-12-02-livelier-poll-design.md` (local only).
- Plan: `docs/superpowers/plans/2026-12-02-livelier-poll.md` (local only).

**Protocol:** Livelier's help "A poll the simulation answers" (Todd pasted it), and the phone script in `/Applications/Livelier.app/Contents/Resources/app/widget-page.js` (PHONE_VALUES):
- `window.Livelier` has `answer(v)`, `state` ('open', 'locked', 'revealed') and `onState(fn)`.
- `answer(v)` posts `{ns:'html-slides', type:'answer', value}` to the parent.
- A choice poll takes the choice number, first = 0.

**Decisions (Todd):**
- **At Check:** f_BA's pick at the student's first complete Check is sent once. Picks before Check are free; Try again plus a second Check send nothing. Rejected: the first ring click (a misclick counts) and every click (students could copy the answer after Check).
- **Grading at once:** Check grades on the phone as before; nothing waits for the reveal.
- Choices: 0 = down A's face (the right answer), 1 = up A's face.

**Code:**
- `src/poll.js` is foam_beam's `pollSender`, copied. It holds the first answer and sends it once while the poll is open; one offered while the poll is closed goes when it opens.
- `pollAnswer(pred)` is in `src/view.js`.
- The app.js Check handler makes the sender at the first Check, so Livelier's object is on the page by then.
- `poll.js` is added to the build's module list before app.js.

**Problem:** the first audit missed 2 mutations.
1. "A later answer replaces the held one": a real gap. New test: two Checks while the poll is locked send the first answer when it opens.
2. "Null counts as an answer": equivalent, because holding null leaves `held` null. foam_beam's `value !== null` clause was deleted, and the row now removes the `held === null` guard in `flush`. A new row (dropping the `!ok` guard) gives teeth to the "without Livelier" app test.

**Checks:**
- Suite: 149 pass.
- Audit: 154 of 154 caught, 149 of 149 tests reached.
- Harness: 0 violations at 1280 × 720 and 800 × 750.
- Browser check, using Livelier's own phone script as the stand-in:
  - locked: nothing sent;
  - open: the first Check's answer, once;
  - Try again plus Check, and reveal: nothing more.
- Republish:
  - deletion guard: nothing missing
  - export suite: 149 pass
  - rebuilt page byte-identical
  - scans: clean

**Setup in Livelier (also in the README):**
1. Insert `dist/wedge_spring.html`.
2. On the same slide, add a multiple-choice poll: "Down A's face" first, "Up A's face" second.
3. Turn on "Answered by the simulation on the phones".

**Open:** not yet tried in Livelier itself, or on a real phone.

## 2026-12-02 — Deferred minors fixed and republished

**Summary:** On Todd's "Fix the deferred minors and republish", the six minors from the final review were fixed test-first on `main` (7815aae), then republished to `zimmermant/wedge-spring` (public commit d666d89) with the kit's guarded republish method. The website card image was refreshed (zimmermant.github.io commit 1c00c3d).
- Live: https://zimmermant.github.io/wedge-spring/dist/wedge_spring.html
- Card: https://zimmermant.github.io/simulations/

**Fixes:**
1. **30° inside its angle.** The label now sits between P and the horizontal, past the arc and under P's shaft (`src/scene.js`). The reference line runs to `tx + 72`.
2. **Harness, rule 3.** It now tests a text against an arrow's own outline (its polygons, and its line if stroked), not the arrow's bounding rectangle (`tools/browser-harness.js`: `outlines`, `polyHits`). Inside the angle and outside P's rectangle was impossible within the scene's width.
   - A new sensitivity probe (PROBE6, a text on the most diagonal arrow's shaft) gates `flagged`. It proves the rule still catches a label on an arrow.
   - Rules 2 and 4 still use rectangles.
3. **Friction labels by their own body** (`src/fbd.js`). After Check, f_BA and f_AB used to stack in the gap between the bodies and read as a pair.
   - Rule: a friction label's centre is at most 0.6 × as far from its own body as from the other.
   - f_BA and f_AB sit side by side (no x-overlap).
   - The pair is placed jointly (`freeSpots`). One at a time, f_BA took the only spot that suited f_AB in one pre-Check state.
   - New candidate spots beside an arrow box's corners.
   - Why 0.6 and not 0.5: 0.5 cannot be met before Check, because the rings and the pick arrow box in the f_AB label.
4. **Marks name their force:** aria-label "friction on A from B: wrong" (same wording as the rings).
5. **README:** full citations with links (Davis & Lorimer 2018, ASEE PEER PDF; Close 2005, UW ResearchWorks; Kızılcık et al. 2021, DOI). Plain f_BA notation instead of U+20D7.
6. **Leftovers:** removed `#from-link`, `.pair-on` and `[data-pair]` CSS; fixed stale comments in `src/styles.css` and `src/svg.js`; a comment on why fixed labels are not added to `taken.boxes`.

**New tests:**
- 30° inside the angle, past the arc, clear of P's shaft, and inside the scene.
- Friction labels by their own body, not stacked.
- Each mark at most half as far from its own label as from another. This one passed on first run: a guard, not a red-green test.
- Marks name their force.
- No leftover CSS.
- The harness source keeps the outline rule and the shaft gate.

**Checks:**
- Suite: 139 pass.
- Audit: 141 of 141 caught, 139 of 139 tests reached (`--coverage --strict`, 2 GB cap, run twice; a test was added during the first run).
- Harness, local and live, at 1280 × 720 and 800 × 750: 74 states each, 0 violations, sensitivity flagged (shaft probe caught), budget ok, queries 0.
- Republish:
  - deletion guard: nothing missing
  - export suite: 139 pass
  - rebuilt page byte-identical to `dist/`
  - scans: no local paths, keys or emails; no `docs/`, `.superpowers/` or `.claude/`
- Live file equal to `dist/` about 90 s after the push.

**Problem:** a quick hand mutation of `src/fbd.js` was run while the audit was mutating files. The audit had not reached fbd.js yet, and the tree was checked afterwards: the rebuilt page and harness were byte-identical to the harnessed copies.

**Open:**
- The ✓ of f_BA and the ✗ of f_AB sit near each other between the labels after Check. Each still hugs its own label (the new test).
- Not tried: Firefox, Safari, a real Canvas iframe.

## 2026-12-02 — Published to GitHub Pages

**Summary:** On Todd's "Publish it", first publish to the new public repo `zimmermant/wedge-spring` (public commit 0dddb78). Pages serves `main` `/`.
- Live: https://zimmermant.github.io/wedge-spring/dist/wedge_spring.html
- The root `index.html` redirects there.

**How:** the kit's `publishing.md` method for a first publish.
1. The root redirect and the README's live address and iframe snippet were committed here first (c1bd28a), so a later republish cannot delete them.
2. `git archive HEAD` into a scratch export, then checks there:
   - suite 134 pass
   - the rebuilt page byte-identical to `dist/`
   - scan for local paths, keys and emails: nothing
   - no `docs/`, `.superpowers/` or `.claude/`
3. `gh repo create --public --push`, then Pages enabled with `gh api`.

**Checks on the live site:**
- The live file was byte-identical to `dist/` about 50 s after the push.
- The root redirects to the page.
- Browser harness run from the live site, at 1280 × 720 and 800 × 750: 74 states each, 0 violations, sensitivity flagged, budget ok, queries 0.
- `?frame=wedge` opens with Wedge A pressed.

**Not tried:** Firefox, Safari, a real Canvas iframe.

**Deviation:** `build` was merged into `main` by fast-forward, not the kit's `--no-ff`. The history is linear either way.

**Next:**
- The deferred minors, listed in the build entry below.
- Republish with the kit's republish method; never push `main` directly, because `.gitignore` keeps `docs/` local and the export drops it.
- Done on Todd's "Add the card": the eighth card on https://zimmermant.github.io/simulations/ (zimmermant.github.io commit f71ad60). Its image is the page in its starting state, so it gives away no answer.

## 2026-12-02 (build)

**Summary:** Built the page on branch `build` in the worktree `../../.worktrees/wedge-spring-build`, following the plan (6 tasks, executed inline).
- Physics, view, presets and prediction row.
- Scene.
- Free-body diagrams with friction slots.
- The page wiring and Push.
- The browser harness.
- The mutation audit.
- README.

Output: `dist/wedge_spring.html`, 48 KB, self-contained.

**Verification:**
- `node --test test/*.test.js`: 128 pass.
- Browser harness at 800 × 750 and 1280 × 720:
  - 74 states each, 0 violations
  - sensitivity flagged
  - budget ok
  - both query probes clean
- Mutation audit (`--coverage --strict`): 122 of 122 caught, 128 of 128 tests reached.

**Decisions (mine, in the ledger as rulings):**
- **Reset** returns to the frame the page loaded with.
- **Free-body diagrams:**
  - W pushes down on each body's top.
  - The normals sit apart from the friction slots.
  - The ✓ and ✗ marks are paths.
- **Label placer:** it now treats every arrow as its bounding rectangle, the way the harness measures it, and keeps clear of the "block B" and "wedge A" titles.
- **The "30°" label** sits under the reference line, at the arc's foot. Inside the angle it would sit in P's rectangle, and the scene ends at x 432. Todd may prefer it inside the angle.
- **Code removed** because no input reaches it: withUnit's unused `join` parameter, and the fixed-label reserve.

**Problems:**
- The first harness run flagged the F_s, f_AB and "30°" labels inside their arrows' rectangles, then W_A on the "wedge A" title. Fixed in the placer, test first.
- The first audit missed 6 rows and left 41 tests unreached. Fixed with new rows, two new unit-rule tests, and the equivalent rows dropped.

**Sources:**
- Spec: `docs/superpowers/specs/2026-12-02-wedge-spring-design.md` (local only)
- Plan: `docs/superpowers/plans/2026-12-02-wedge-spring.md` (local only)
- README: `README.md`
- Model app: `../wedge_fbd`

**Final review (fresh Opus reviewer):** verdict "with fixes"; 0 Critical, 1 Important, 6 Minor. Physics checked by hand, and every Review Focus item held in a real browser.
- **Fixed (Important):** keyboard focus fell to the page after Check, Try again and Push.
  - Check now hands focus to Try again, and Try again to the first ring.
  - Push stays focusable while moving: it is `aria-disabled`, styled as disabled.
- **Fixed (re-graded from Minor):** ring clicks during a push were lost, because each frame replaced the rings. Push frames now redraw only the scene.
- **After the fixes:**
  - Suite: 134 of 134 pass.
  - Audit: 129 of 129 caught, 134 of 134 tests reached.
  - Harness: 0 violations at both sizes.
- **Deferred minors, for Todd:**
  - "30°" sits under its line.
  - The f_BA and f_AB labels stack between the diagrams after Check.
  - The ✓/✗ marks don't name their force for screen readers.
  - Leftover wedge_fbd CSS and comments.
  - README citations lack links.

**Next:**
- Merged `build` into `main` (fast-forward) on Todd's go-ahead, 2026-12-02. The merged tree passes 134 of 134 tests; the worktree and branch are removed.
- Preview: the `friction-sims` server (port 8771) serves `apps/`, so the page is at `/wedge_spring/dist/wedge_spring.html`.
- Publish only on Todd's go-ahead.

## 2026-12-02 (design)

**Summary:** New PHYS 291 Statics simulation for Todd's wedge-and-spring problem: wedge A against a spring (k = 800 lb/ft), block B on A's 5-12-13 face, P down-left at 30°, W = 490 lb each, μ′ₛ = 0.50 (A–B), μₛ = 0.20 (floor). The problem asks for P at impending slip and the spring's compression.

**Decisions (Todd):**
- Predict-and-check like `../wedge_fbd`: click the end of each "?" for f_BA, f_AB, f_AC; Check grades.
- Nothing variable (fixed textbook values).
- Extended free-body diagrams only (no Point diagram); no worked calculation.
- Title "When does B slip?"
- Approved the working prototype.

**Decisions (mine):** copy `../wedge_fbd` and rework; spring force named F_s; the textbook's assumption (A slides, so f_AC = μₛN_AC) recorded in the spec and README only.

**Physics check:** P ≈ 1976.36 lb, N_BA ≈ 2022.77 lb, f_BA ≈ 1011.38 lb, N_AC ≈ 1968.18 lb, f_AC ≈ 393.64 lb, F_s ≈ 1317.94 lb, x ≈ 1.647 ft. A alone balances.

**Problems:** the first mockup misread the figure (taken from the summary, not the image); fixed by reading the image itself. Point-diagram labels were crowded (moot: dropped).

**Sources:**
- Spec: `docs/superpowers/specs/2026-12-02-wedge-spring-design.md` (local only)
- Prototype: `docs/superpowers/specs/mockups/wedge-spring-working-mockup.html`
- Figure: `docs/superpowers/specs/mockups/files/wedge_spring_fig.png`
- Model app: `../wedge_fbd`

**Next:** builder check on the spec, Todd's review, implementation plan, build.
