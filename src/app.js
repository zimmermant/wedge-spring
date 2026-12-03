import { createView, pollAnswer } from './view.js';
import { pollSender } from './poll.js';
import { createScene, pushPhase, pushFade, PUSH_TOTAL_MS } from './scene.js';
import { drawFbd } from './fbd.js';
import { predictView } from './controls.js';
import { parsePresets } from './presets.js';

const APP_TITLE = 'When does B slip?';
const REDUCED_HOLD_MS = 1300;     // reduced motion: at the end at once, held this long, then back at once

// Everything is looked up by id here, once; the modules get the elements, never the document. The page has no inputs:
// the view (frame, the three friction picks, the check) is all its state.
function appStart() {
  document.title = APP_TITLE;
  const $ = (id) => document.getElementById(id);
  const search = location.search || '';
  const view = createView(parsePresets(search).view);
  const scene = createScene($('fig'), { drawFbd: (svg, v) => drawFbd(svg, v, (key, sign) => view.pick(key, sign)) });
  const ui = { status: $('pred-status'), check: $('check'), retry: $('retry'), hint: $('hint'), push: $('push'), reset: $('reset') };
  const segs = { ground: $('frame-ground'), block: $('frame-block') };
  let u = 0;          // the push's phase, 0..1
  let fade = 1;       // P's opacity during a push (1 = full): a redraw mid-push keeps it
  let run = 0;        // the running push's number; a cancelled push's frames see a newer number and stop

  // A redraw replaces every element of the figure: if a friction ring had the keyboard focus, give it to its successor.
  function focusedEnd() {
    const a = document.activeElement;
    return a && a.getAttribute && a.getAttribute('data-key') ? [a.getAttribute('data-key'), a.getAttribute('data-sign')] : null;
  }
  function findEnd(node, [key, sign]) {
    if (node.getAttribute && node.getAttribute('data-key') === key && node.getAttribute('data-sign') === sign) return node;
    for (const c of node.children || []) { const hit = findEnd(c, [key, sign]); if (hit) return hit; }
    return null;
  }
  function draw() {
    const v = view.get(), had = focusedEnd();
    scene.render(v, u, fade);
    if (had) { const again = findEnd($('fig'), had); if (again && again.focus) again.focus(); }
    const p = predictView(v);
    if (ui.status.textContent !== p.text) ui.status.textContent = p.text;
    ui.status.setAttribute('class', `status ${p.cls}`);
    ui.check.disabled = p.checkDisabled;
    ui.retry.hidden = p.retryHidden;
    ui.hint.innerHTML = p.hintHtml;                     // built from our own strings only, never from the URL
    for (const [value, b] of Object.entries(segs)) {
      b.setAttribute('aria-pressed', String(v.frame === value));
      b.classList.toggle('on', v.frame === value);
    }
    pushButton();
  }
  // While moving, Push is aria-disabled, not disabled: a disabled button would drop the keyboard focus to the page.
  function pushButton() {
    ui.push.setAttribute('aria-disabled', String(run !== 0));
    ui.push.textContent = run !== 0 ? 'Pushing…' : '▶ Push';
  }
  // Stops a running push where it is and puts everything back at the start.
  function stopPush() {
    run = 0;
    u = 0;
    fade = 1;
  }

  for (const [value, b] of Object.entries(segs)) b.addEventListener('click', () => { stopPush(); view.set({ frame: value }); draw(); });
  // Check disables itself and Try again hides itself: hand the keyboard focus on (to Try again, then to the first ring).
  // A Livelier poll on f_BA (Todd, 2026-12-02): the first complete Check offers f_BA's choice; pollSender keeps only the
  // first and sends it once while the poll is open. Made at that Check, so Livelier's object is surely on the page.
  let offerPoll = null;
  ui.check.addEventListener('click', () => {
    view.check();
    if (!view.get().checked) return;
    if (!offerPoll) offerPoll = pollSender(typeof window !== 'undefined' ? window.Livelier : undefined);
    offerPoll(pollAnswer(view.get().pred));
    ui.retry.focus();
  });
  ui.retry.addEventListener('click', () => {
    view.retry();
    const first = findEnd($('fig'), ['fBA', '1']);
    if (first && first.focus) first.focus();
  });
  ui.reset.addEventListener('click', () => { stopPush(); view.reset(); draw(); });
  // ▶ Push: one short nudge in the chosen frame, then back, P fading out and in around the return. Only with a real
  // animation clock (a browser).
  let pushes = 0;
  ui.push.addEventListener('click', () => {
    if (typeof requestAnimationFrame !== 'function' || run !== 0) return;
    const mine = ++pushes, t0 = performance.now();
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const total = reduced ? REDUCED_HOLD_MS : PUSH_TOTAL_MS;
    run = mine;
    const step = (now) => {
      if (run !== mine) return;
      const t = now - t0;
      if (t >= total) { stopPush(); draw(); return; }
      u = reduced ? 1 : pushPhase(t);
      fade = reduced ? 1 : pushFade(t);                // P gone while the blocks reset (Todd, 2026-12-03)
      scene.renderScene(view.get(), u, fade);                // the diagrams stay: a click on a ring mid-push is not lost
      requestAnimationFrame(step);
    };
    draw();
    requestAnimationFrame(step);
  });
  // The browser harness drives the push's phase directly, only on a page opened with ?harness=1.
  if (/(?:^|[?&])harness=1(?:&|$)/.test(search) && typeof window !== 'undefined') window.__wsSetAnim = (x) => { u = x; draw(); };
  view.subscribe(draw);
  draw();
}

appStart();
