import { add, bleeding, symptoms } from './model.js';

// Weeks are consecutive seven-day blocks ending today, independent of month boundaries.
// An empty symptoms list is explicit. An absent list provides no symptom information.
export function symptomHistory(data, today, weeks = 8, focus = '') {
  if (![4, 8, 12].includes(weeks) || (focus && !symptoms.includes(focus))) throw Error('Unknown filter');
  const start = add(today, 1 - weeks * 7);
  const blocks = [],
    counts = new Map();
  let checked = 0,
    reported = 0,
    withFlow = 0,
    clear = 0;
  for (let i = 0; i < weeks; i++) {
    const first = add(start, i * 7);
    const block = { first, last: add(first, 6), checked: 0, reported: 0, dates: [] };
    for (let k = 0; k < 7; k++) {
      const d = add(first, k),
        entry = data.days[d],
        list = entry?.symptoms;
      if (!list) continue;
      block.checked++;
      checked++;
      if (!list.length) clear++;
      for (const s of list) counts.set(s, (counts.get(s) || 0) + 1);
      const match = focus ? list.includes(focus) : list.length > 0;
      if (match) {
        block.reported++;
        reported++;
        if (bleeding(entry)) withFlow++;
      }
      block.dates.push({ d, match });
    }
    blocks.push(block);
  }
  const ranking = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { blocks, checked, reported, withFlow, clear, ranking, start };
}
