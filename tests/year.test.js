import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, add } from '../web/model.js';
import { useDates } from '../web/dates.js';
import { yearHistory, yearView } from '../web/year.js';

const observed = {
  ...blank(),
  days: {
    '2023-12-31': { flow: 'Heavy' },
    '2024-01-01': { flow: 'Period', pain: 0, note: '<test private note>' },
    '2024-01-02': { flow: 'Light', symptoms: [], pain: 6 },
    '2024-01-03': { flow: 'Spotting', symptoms: ['Cramps'] },
    '2024-02-29': { symptoms: ['Headache', 'Nausea'], pain: 10 },
    '2024-03-01': { flow: 'Heavy', pain: 7, symptoms: ['Cramps'] },
  },
};
const today = '2024-02-29';
const history = (metric) => yearHistory(observed, today, today, metric);
test('year counts recorded period days and spotting independently across New Year', () => {
  const before = structuredClone(observed);
  const { months, totals } = history('Flow');
  assert.equal(months.flatMap((m) => m.dates).length, 366);
  assert.deepEqual(totals, { hit: 2, otherMark: 1 });
  assert.deepEqual(months[0].counts, totals);
  assert.equal(months[2].dates[0].disabled, true);
  assert.ok(months[2].dates.every((d) => d.mark === ''));
  assert.deepEqual(observed, before);
});
test('year distinguishes zero pain, blank scores, explicit symptom-free days and other symptoms', () => {
  assert.deepEqual(history('Pain').totals, { hit: 2, otherMark: 1 });
  assert.deepEqual(history('Any symptom').totals, { hit: 2, otherMark: 1 });
  assert.deepEqual(history('Cramps').totals, { hit: 1, otherMark: 2 });
  const first = history('Cramps').months[0].dates;
  assert.equal(first[0].mark, '');
  assert.equal(first[1].mark, 'otherMark');
  assert.equal(first[2].mark, 'hit');
});
test('Gregorian and Solar Hijri years cover consecutive days once, including leap years and Nowruz', () => {
  try {
    for (const mode of ['us', 'gb', 'solar', 'fa']) {
      useDates(mode);
      const solar = ['solar', 'fa'].includes(mode);
      const { months, year } = yearHistory(blank(), '2025-04-01', '2024-08-01');
      assert.equal(year, solar ? 1403 : 2024);
      const dates = months.flatMap((m) => m.dates.map((d) => d.date));
      const start = solar ? '2024-03-20' : '2024-01-01';
      assert.deepEqual(dates, Array.from({ length: 366 }, (_, i) => add(start, i)));
      assert.equal(yearHistory(blank(), '2025-04-01', '2025-03-21').months[0].first,
        solar ? '2025-03-21' : '2025-01-01');
    }
  } finally { useDates(); }
});
test('first supported Solar Hijri year excludes early dates and respects week starts', () => {
  try {
    useDates('fa');
    const data = { ...blank(), saturday: true };
    const result = yearHistory(data, today, '1900-01-01');
    const enabled = result.months.flatMap((m) => m.dates.filter((d) => !d.disabled));
    assert.equal(enabled[0].date, '1900-01-01');
    assert.equal(result.months[0].labels[0], 'ش');
  } finally { useDates(); }
});
test('annual view omits free text and distinguishes a zero count from a missing month', () => {
  const html = yearView({ data: observed, today: '2024-05-01',
    filters: { year: { anchor: today, metric: 'Cramps' } } });
  assert.doesNotMatch(html, /private note/);
  assert.match(html, /title="Cramps">0 days/);
  assert.match(html, /title="Not recorded">—/);
  assert.equal(html.match(/tabindex="0"/g).length, 5);
});
