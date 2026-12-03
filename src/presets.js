// URL presets: only the watch-from frame (?frame=ground|block; an old ?frame=wedge link gets Ground). The page has no inputs, so every other key (a link
// from the other wedge pages: theta, mu, fbd, mode) is ignored. Predictions are never part of a link.
export const VIEW_PRESETS = { frame: ['ground', 'block'] };

export function parsePresets(search) {
  const out = { view: {} };
  const q = new URLSearchParams(search || '');
  for (const [key, allowed] of Object.entries(VIEW_PRESETS)) {
    const raw = q.get(key);
    if (raw === null) continue;
    const word = raw.trim().toLowerCase();
    if (allowed.includes(word)) out.view[key] = word;
  }
  return out;
}
