import { setDay, validate } from './model.js';

const fields = ['flow', 'mood', 'symptoms', 'pain', 'note', 'context'];
function equal(a, b) {
  return (
    a === b ||
    (Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item) => b.includes(item)))
  );
}

// Compare both versions to the journal that the editor actually opened.
// Choices are valid only for that exact saved snapshot (checked by the caller).
export function mergeEdits(base, draft, saved, { deleteEntry = false, choices = [] } = {}) {
  const merged = structuredClone(saved);
  const conflicts = [];
  function choose(date, field, mine, theirs) {
    const choice = choices[conflicts.length];
    conflicts.push({ date, field, mine, theirs });
    return choice === 'mine' ? mine : theirs;
  }
  for (const date of new Set([...Object.keys(base.days), ...Object.keys(draft.days)])) {
    const from = base.days[date],
      mine = draft.days[date],
      theirs = saved.days[date];
    const changed = fields.filter((field) => !equal(from?.[field], mine?.[field]));
    if (!changed.length) continue;
    if (from && !theirs) {
      // A deletion in the other window must never silently resurrect a day.
      if (changed.some((field) => mine?.[field] !== undefined)) {
        setDay(merged, date, choose(date, 'entry', mine, undefined) || {});
      }
      continue;
    }
    if (deleteEntry && from && !mine) {
      const edited = fields.some((field) => !equal(from[field], theirs[field]));
      setDay(merged, date, edited ? choose(date, 'entry', undefined, theirs) || {} : {});
      continue;
    }
    const day = { ...theirs };
    for (const field of changed) {
      const prior = from?.[field],
        left = mine?.[field],
        right = theirs?.[field];
      day[field] = equal(prior, right) || equal(left, right) ? left : choose(date, field, left, right);
    }
    setDay(merged, date, day);
  }
  // Only the range editor can also change the usual cycle length.
  if (draft.usual !== base.usual)
    merged.usual =
      saved.usual === base.usual || draft.usual === saved.usual
        ? draft.usual
        : choose(null, 'usual', draft.usual, saved.usual);
  return {
    merged: validate(merged),
    conflicts,
    resolved: conflicts.every((_, i) => ['mine', 'saved'].includes(choices[i])),
  };
}
