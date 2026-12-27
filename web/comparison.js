import { add, symptoms } from './model.js';

// Keep the familiar symptom view when possible. Only consider check-ins
// in the same windows the comparison can actually display.
export function initialMetric(data,stats,limit=6) {
  const {rows,totals} = compareCycles(data,stats,{limit});
  if (totals.first.recorded || totals.last.recorded) return '';
  let impact = false;
  for (const row of rows) {
    for (const cell of [...row.first.days,...row.last.days]) {
      if (!cell) continue;
      const day = data.days[cell.date];
      if (day?.pain!=null) return 'pain';
      if (day?.impact!=null) impact = true;
    }
  }
  return impact ? 'impact' : '';
}

// Compare two independently counted windows. Each row is bounded by two
// observed starts in the current uninterrupted tracking history.
export function compareCycles(data, stats, { metric = '', limit = 6 } = {}) {
  if (![3, 6, 12].includes(limit) || (!['', 'pain', 'impact'].includes(metric) && !symptoms.includes(metric)))
    throw Error('Invalid comparison filter');
  const lengths = stats.currentCycles.slice(-limit);
  const recent = stats.periods.slice(-lengths.length - 1);
  const pain = metric === 'pain';
  const empty = () => ({ recorded: 0, positive: 0, total: 0, sum: 0 });
  const totals = { first: empty(), last: empty() };
  function windowDays(start, length, side) {
    const tally = empty();
    const days = Array.from({ length: 7 }, (_, i) => {
      const offset = side === 'first' ? i : length - 7 + i;
      if (offset < 0 || offset >= length) return null;
      const date = add(start, offset),
        entry = data.days[date];
      const list = metric === 'impact' ? entry?.impact : entry?.symptoms;
      // A reported zero or empty list is different from an omitted field.
      const value = pain
        ? entry?.pain
        : list === undefined
          ? undefined
          : Number(metric && metric !== 'impact' ? list.includes(metric) : list.length > 0);
      tally.total++;
      if (value !== undefined) {
        tally.recorded++;
        tally.sum += value;
        if (value > 0) tally.positive++;
      }
      return { date, day: offset + 1, value };
    });
    for (const key of Object.keys(tally)) totals[side][key] += tally[key];
    return { days, ...tally };
  }
  const rows = lengths
    .map((length, index) => {
      const start = recent[index].start;
      return {
        start,
        length,
        first: windowDays(start, length, 'first'),
        last: windowDays(start, length, 'last'),
      };
    })
    .reverse();
  return { rows, totals, pain, overlap: rows.some((row) => row.length < 14) };
}
