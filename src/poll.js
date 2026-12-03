// Sends the page's poll answer to Livelier (Todd, 2026-12-02; copied from foam_beam's poll.js). On a student's phone
// Livelier puts a `Livelier` object on the page; per its guide the page calls Livelier.answer(value) when the student
// is done ("a multiple-choice poll takes the number of the choice (the first is 0) ... Calling it again replaces the
// answer ... It counts only while the question is open"), and Livelier.state / Livelier.onState(fn) say whether the
// poll is 'open', 'locked' or 'revealed'. Only the FIRST answer is kept, and sent once, as soon as the poll is open.
// Anywhere else (no Livelier, or no answer call: the projected slide, a plain browser) it does nothing.
export function pollSender(liv) {
  const ok = Boolean(liv) && typeof liv.answer === 'function';
  let held = null;
  let sent = false;
  const isOpen = () => !liv.state || liv.state === 'open';
  const flush = () => {
    if (!ok || sent || held === null || !isOpen()) return;
    liv.answer(held);
    sent = true;
  };
  if (ok && typeof liv.onState === 'function') liv.onState(flush);
  return value => {
    if (held === null && value !== undefined) held = value;   // a null offer leaves held null: still no answer
    flush();
  };
}
