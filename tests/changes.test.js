import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, analyze, blank, validate, setDay, setPeriod, resume } from '../web/model.js';
import { useDates, monthInfo, firstOfMonth, monthStart, nextMonth, parts, fmt } from '../web/dates.js';
import { describeBackup, readBackup } from '../web/recovery.js';
import { makeKey, seal } from '../web/vault.js';
import { summaryText, visitSummary } from '../web/summary.js';

const day = (n) => add('2025-01-01', n);
const sample = () => {
  const data = { ...blank(), usual: 27 };
  for (const n of [0, 28, 56, 91, 121, 151]) setDay(data, day(n), { flow: 'Light' });
  return data;
};
test('pause keeps observations but hides cycle day, median and estimates', () => {
  const data = sample();
  setDay(data, day(50), { context: 'Hormonal contraception' });
  assert.equal(analyze(data, day(40)).window.center, 28);
  const s = analyze(data, day(155));
  assert.equal(s.periods.length, 6);
  assert.equal(s.paused, true);
  assert.deepEqual(s.cycles, [28, null, null, null, null]);
  assert.equal(s.day, undefined);
  assert.equal(s.median, 0);
  assert.equal(s.window, undefined);
});
test('restart excludes the crossing interval and stale usual length, supporting multiple pauses', () => {
  const data = sample();
  setDay(data, day(50), { context: 'Other change' });
  setDay(data, day(91), { context: resume, flow: 'Light' });
  assert.equal(analyze(data, day(90)).paused, true);
  assert.equal(analyze(data, day(91)).day, 1);
  assert.equal(analyze(data, day(95)).window, undefined);
  const s = analyze(data, day(155));
  assert.deepEqual(s.cycles, [28, null, null, 30, 30]);
  assert.deepEqual(s.currentCycles, [30, 30]);
  assert.equal(s.window.center, 30);
  setDay(data, day(150), { context: 'Postpartum' });
  assert.equal(analyze(data, day(155)).paused, true);
  setDay(data, day(150), {});
  assert.equal(analyze(data, day(155)).window.center, 30);
  data.estimates = false;
  assert.equal(analyze(data, day(155)).window, undefined);
});
test('a period spanning restart is not a new start and edits preserve changes', () => {
  const data = sample();
  setDay(data, day(92), { context: resume });
  setPeriod(data, day(91), day(94), day(155));
  assert.equal(analyze(data, day(94)).day, undefined);
  assert.equal(analyze(data, day(121)).window, undefined);
  setPeriod(data, day(91), day(94), day(155), true);
  assert.deepEqual(data.days[day(92)], { context: resume });
});
test('context is private to the journal, counted by restore review, and strictly validated', () => {
  const local = sample(),
    data = sample();
  setDay(data, day(0), { flow: 'Light', context: 'Pregnancy' });
  setDay(data, day(3), { context: 'Breastfeeding' });
  const report = visitSummary(data, day(0), day(10), day(10), {
    flow: true,
    notes: true,
    mood: true,
    symptoms: true,
    pain: true,
  });
  assert.equal(report.rows.length, 1);
  assert.doesNotMatch(summaryText(report), /Pregnancy|Breastfeeding/);
  assert.deepEqual(describeBackup(data, local).counts, { add: 1, replace: 1, remove: 0 });
  assert.throws(() => validate({ ...local, calendar: 'bad' }));
  assert.throws(() => validate({ ...local, saturday: true, monday: true }));
  setDay(data, day(1), { context: 'unknown' });
  assert.throws(() => validate(data));
});
test('original and extended encrypted records restore with identical dates and preferences', async () => {
  const pass = 'Synthetic 12345',
    key = await makeKey(pass);
  const original = {
    version: 1,
    days: { '2025-03-20': { mood: 'Good' } },
    usual: 0,
    estimates: true,
    monday: true,
  };
  for (const data of [original, { ...sample(), calendar: 'fa', saturday: true }]) {
    if (data.calendar) setDay(data, day(58), { context: 'Breastfeeding' });
    const encrypted = JSON.stringify(await seal(data, key));
    assert.doesNotMatch(encrypted, /Breastfeeding|2025-/);
    const file = new File([encrypted], 'test.json');
    assert.deepEqual((await readBackup(file, pass, day(155))).data, data);
  }
});
test('Nowruz, leap Esfand, and Saturday-first weeks round-trip through both Solar Hijri displays', () => {
  for (const mode of ['fa', 'solar']) {
    useDates(mode);
    assert.deepEqual(parts('2025-03-20'), { year: 1403, month: 12, day: 30 });
    assert.equal(monthStart(1404, 1), '2025-03-21');
    assert.equal(nextMonth(firstOfMonth('2025-03-20')), '2025-03-21');
    assert.equal(monthInfo('2025-03-20', 6).days, 30);
    assert.equal(monthInfo('2026-03-20', 6).days, 29);
    assert.equal(monthInfo('2025-03-21', 6).offset, 6);
    assert.equal(fmt('2025-03-21', 'number'), mode === 'fa' ? '۱' : '1');
    for (let key = '1900-01-01'; key < '2035-01-01'; key = add(key, 19)) {
      const { year, month, day } = parts(key);
      assert.equal(add(monthStart(year, month), day - 1), key);
    }
  }
  useDates('gb');
  assert.equal(fmt('2024-02-29'), '29 Feb');
  assert.equal(monthInfo('2024-02-29', 1).days, 29);
  useDates();
  assert.equal(fmt('2024-02-29'), 'Feb 29');
});
