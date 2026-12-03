import { FRICTION_TRUTH } from './physics.js';

// The view: everything the page shows (there are no inputs). The watch-from frame, the student's three friction
// predictions and whether they have checked. Pure, no DOM. Predictions are never part of a link.
//   pred[key]: 0 = not chosen yet, +1 / -1 in FRICTION_TRUTH's convention (fBA, fAB: down A's face; fAC: +x).
export const VIEW_DEFAULTS = Object.freeze({ frame: 'ground', pred: Object.freeze({ fBA: 0, fAB: 0, fAC: 0 }), checked: false });
const VIEW_KEYS = ['fBA', 'fAB', 'fAC'];
const viewCopy = (v) => ({ ...v, pred: { ...v.pred } });
const viewSame = (a, b) => a.frame === b.frame && a.checked === b.checked && VIEW_KEYS.every(k => a.pred[k] === b.pred[k]);

export function predictionComplete(pred) {
  return VIEW_KEYS.every(k => pred[k] !== 0);
}

// -> { right: how many match FRICTION_TRUTH, wrong: the keys that do not, in the order fBA, fAB, fAC }
export function grade(pred) {
  const wrong = VIEW_KEYS.filter(k => pred[k] !== FRICTION_TRUTH[k]);
  return { right: VIEW_KEYS.length - wrong.length, wrong };
}

// reset goes back to the view the page loaded with (a link's frame): no picks, not checked.
// The Livelier poll's choice for f_BA (Todd, 2026-12-02): 0 = down A's face, 1 = up A's face, null = no pick yet.
export function pollAnswer(pred) {
  return pred.fBA === 1 ? 0 : pred.fBA === -1 ? 1 : null;
}

export function createView(initial = {}) {
  let cur = viewCopy({ ...VIEW_DEFAULTS, ...initial, pred: { ...VIEW_DEFAULTS.pred } });
  const start = viewCopy(cur);
  const subs = new Set();
  function commit(next) {
    if (viewSame(next, cur)) return;
    cur = next;
    for (const fn of [...subs]) fn(viewCopy(cur));
  }
  return {
    get: () => viewCopy(cur),
    set: (patch) => commit({ ...viewCopy(cur), ...patch, pred: { ...cur.pred } }),
    pick: (key, sign) => { if (!cur.checked) commit({ ...viewCopy(cur), pred: { ...cur.pred, [key]: sign } }); },
    check: () => { if (predictionComplete(cur.pred)) commit({ ...viewCopy(cur), checked: true }); },
    retry: () => commit({ ...viewCopy(cur), checked: false, pred: { ...VIEW_DEFAULTS.pred } }),
    reset: () => commit(viewCopy(start)),
    subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; }
  };
}
