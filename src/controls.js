import { predictionComplete, grade } from './view.js';

// The prediction row, from our own strings only (never from the URL). Before the check: the instruction, how many
// directions are chosen, and Check waits for all three. After: a coloured pill AND its words (colour is never the only
// cue), Try again, and one hint per wrong pick in the order f_BA, f_AB, f_AC.
const FV = (sub) => `<i class="vec">f</i><sub>${sub}</sub>`;
const PREDICT_HINTS = {
  fBA: 'B is about to slide up A’s face: A’s friction on B points down the face.',
  fAB: `Third law: ${FV('AB')} is opposite ${FV('BA')}.`,
  fAC: 'A slides left into the spring: the floor’s friction on A points right.'
};
const ALL_RIGHT_HINT = 'B slips up A’s face; A slides left into the spring.';

export function predictView(view) {
  if (!view.checked) {
    const chosen = Object.values(view.pred).filter(v => v !== 0).length;
    return { text: 'Click an end of each ? to choose friction’s direction', cls: 'info',
      checkDisabled: !predictionComplete(view.pred), retryHidden: true, hintHtml: `${chosen} of 3 chosen.` };
  }
  const g = grade(view.pred);
  return { text: g.right === 3 ? 'All 3 right' : `${g.right} of 3 right`, cls: g.right === 3 ? 'ok' : 'bad',
    checkDisabled: true, retryHidden: false, hintHtml: g.right === 3 ? ALL_RIGHT_HINT : g.wrong.map(k => PREDICT_HINTS[k]).join(' ') };
}
