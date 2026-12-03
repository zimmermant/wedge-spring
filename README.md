# When does B slip?

A teaching simulation for a wedge-and-spring friction problem: predict the friction directions, then check.

**Live:** https://zimmermant.github.io/wedge-spring/dist/wedge_spring.html

**The problem** (Hibbeler style): how far can the spring compress, and what is P, before block B starts to slip? Each block weighs 490 lb.

**The setup**
- Wedge A sits on floor C, its vertical left face against a spring (k = 800 lb/ft).
- A's top face is a 5-12-13 slope falling to the right.
- Block B rests on that face. P pushes at B's top-right corner, pointing left, 30° below the horizontal.
- μAB = 0.50 between A and B; μAC = 0.20 between A and floor C.
- Nothing is an input: every value is fixed.

**What the student does**
1. Predicts the direction of each friction force by clicking an end of its "?": f_BA (on B from A), f_AB (on A from B) and f_AC (on A from floor C).
2. Presses **Check** (enabled once all three are chosen).

The page then grades the three directions, draws the true arrows to scale, marks each ✓ or ✗, and gives a hint for each wrong pick.

**Names:** the first subscript is the body acted on, the second the body exerting it. The spring force on A is F_s.

Open `dist/wedge_spring.html` in any browser. It is one self-contained file (about 48 KB): no server, no network, no external URL.

## The answer

At impending slip B slides **up** A's face, so f_BA points down the face at its limit μAB N_BA.

| Result | Value |
|---|---|
| P | 1976 lb |
| N_BA = N_AB | 2023 lb |
| f_BA = f_AB | 1011 lb |
| N_AC | 1968 lb |
| f_AC | 394 lb |
| F_s | 1318 lb |
| x | 1.65 ft |

**Assumption:** A slides left into the spring as it compresses, so floor friction is at its limit, f_AC = μAC N_AC, pointing right. This is the textbook's assumption: without it the floor friction is statically indeterminate and x is not fixed. The page does not state it (there is no worked calculation).

## What the page shows

**The scene**
- The wall, the spring, A and B, floor C, the 12-5-13 triangle on the face, μAB inside B by the contact face, μAC and C under the floor, and P with its 30° angle.
- Under the figure, only "Each block weighs 490 lb.": the rest is on the figure.
- The spring's compression under the floor: "x" before Check, "x = 1.65 ft" after.
- **Watch from: Ground | Block B** switches the motion arrows:
  - From the ground, A moves left and B moves left and up.
  - From block B, B is still: A slides down its face under B, and the floor and wall move right and down.
- **▶ Push** plays a short nudge in the chosen frame (2.3 s):
  - Out by 0.9 s, held to 1.3 s, back by 1.9 s.
  - P (with its label and 30° marks) and the motion arrows fade out from 1.0 to 1.3 s. They stay hidden while the blocks go back, then fade in from 1.9 to 2.3 s.
  - The point: students watch the motion while P pushes, not P while the blocks reset.

**The free-body diagrams:** block B above, wedge A below, each drawn at 0.8 of its scene size.
- One force scale for every arrow: 0.03 units per lb.
- On B: P, W_B, N_BA and the f_BA choice. On A: F_s, W_A, N_AB, N_AC, and the f_AB and f_AC choices.
- Each weight starts at its block's centroid and points down, its label beside it inside the block.
- After Check: each true friction at scale (never shorter than its choice), a wrong pick dashed beside it, ✓ or ✗ by each label.

**The prediction row:** the graded pill (colour *and* words), Check, Try again, and the hint.

## The controls

| Control | What it does |
|---|---|
| **Ring ends** | Pick a friction direction (before Check). Click, Enter or Space. |
| **Check / Try again** | Grade the three directions / clear them. |
| **Watch from** | Ground or Block B motion arrows and Push frame. Picks stay. |
| **▶ Push** | The nudge, with P fading out around the return. Under reduced motion it jumps out, holds, and returns (no fade). |
| **Reset** | Picks cleared, the frame the page loaded with, any push stopped. |

## URL presets

| Key | Sets | Values |
|---|---|---|
| `frame` | watch from | `ground` or `block` |

**Example:** `dist/wedge_spring.html?frame=block` opens watching from block B. An old `?frame=wedge` link opens on Ground. Every other key is ignored. Predictions are never part of a link.

## Embedding

```html
<iframe src="https://zimmermant.github.io/wedge-spring/dist/wedge_spring.html" width="100%" height="750" style="border:0; max-width:800px" title="When does B slip?" loading="lazy"></iframe>
```

Add `?frame=block` to the address to open watching from block B.

Built for an 800 × 750 Canvas iframe and a 1280 × 720 laptop window. The figure and controls fit in the first 650 px. The page has no frame-busting code and GitHub Pages sends no frame-blocking headers; some LMSs restrict what an iframe may load (their setting).

**Livelier poll:** on students' phones, the page answers a multiple-choice poll on the direction of f_BA (friction on block B).
- When: the student's first complete **Check** sends f_BA's pick, once. Picks before Check are free; Try again and a second Check send nothing more. Check still grades at once.
- Choices: **0 = down A's face** (the right answer), **1 = up A's face**.
- A Check made while the poll is closed is held and sent when it opens. Livelier counts an answer only while the poll is open.
- Without Livelier (this site, the projected slide) nothing changes. Code: `src/poll.js`, `pollAnswer` in `src/view.js`.
- Setup in Livelier:
  1. Insert `dist/wedge_spring.html`.
  2. On the same slide, add a multiple-choice poll with "Down A's face" first and "Up A's face" second.
  3. Turn on **Answered by the simulation on the phones**.

## Run, build, test

```
node build.js
node --test test/*.test.js
NODE_OPTIONS=--max-old-space-size=2048 node tools/mutations.mjs --coverage --strict
```

**Browser harness:**
1. Serve this folder: `python3 -m http.server PORT`.
2. Open `dist/wedge_spring.html?harness=1` at 800 × 750 or 1280 × 720.
3. Run `eval(await (await fetch('/tools/browser-harness.js')).text()); H.install(); H.all()` and `await H.queries()`.

The sweep drives 74 states: all 27 pick combinations in both frames, the 8 complete ones after Check in both frames, and the push half-way and fully out in both frames.

## Source

A PHYS-291 Statics simulation, the third on wedges (after `wedge_fbd` and `wedge_holds`). It started as a copy of `wedge_fbd`.

**Physics:** wedges with Coulomb friction (Hibbeler, *Engineering Mechanics: Statics*, ch. 8).

**Education research:**
- Davis & Lorimer (2018), "Student performance on drawing free-body diagrams and the effect on problem solving", ASEE Annual Conference (https://peer.asee.org/student-performance-on-drawing-free-body-diagrams-and-the-effect-on-problem-solving.pdf), on free-body diagrams of a friction wedge.
- Kızılcık et al. (2021, https://doi.org/10.1103/PhysRevPhysEducRes.17.023107), on "friction opposes motion".
- Close (2005), "Improving instruction in mechanics through identification and elicitation of pivotal cases in student reasoning", PhD dissertation, University of Washington (https://digital.lib.washington.edu/researchworks/items/00d8fe84-e5ae-4d43-b9a2-ce483c7d7c8c), on friction drawn on one body only.
