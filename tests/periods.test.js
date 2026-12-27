import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, blank, validate } from '../web/model.js';
import { useDates } from '../web/dates.js';
import { applyChanges, groupChanges, moveDate, periodChanges } from '../web/periods.js';

const today = '2026-04-20';
test('batch planning preserves input and separates intensities, spotting and gaps', () => {
  const data = blank();
  data.days = {
    '2026-03-29': { flow: 'Heavy' },
    '2026-03-30': { flow: 'Light' },
    '2026-03-31': { flow: 'Light' },
    '2026-04-01': { flow: 'Spotting', note: 'keep' },
  };
  const prior = structuredClone(data);
  const edits = periodChanges(
    data,
    ['2026-04-04', '2026-04-02', '2026-04-02', ...Object.keys(data.days)],
    today,
  );
  assert.deepEqual(data, prior);
  assert.deepEqual(
    groupChanges(edits).map((r) => [r.start, r.end, r.before, r.after]),
    [
      ['2026-03-29', '2026-03-29', 'Heavy', undefined],
      ['2026-03-30', '2026-03-31', 'Light', undefined],
      ['2026-04-01', '2026-04-01', 'Spotting', 'Period'],
      ['2026-04-02', '2026-04-02', undefined, 'Period'],
      ['2026-04-04', '2026-04-04', undefined, 'Period'],
    ],
  );
  applyChanges(data, edits);
  assert.deepEqual(validate(data).days, {
    '2026-04-01': { flow: 'Period', note: 'keep' },
    '2026-04-02': { flow: 'Period' },
    '2026-04-04': { flow: 'Period' },
  });
});
test('batch edits join and split dates without losing unrelated observations', () => {
  const data = blank(),
    observations = { context: 'Postpartum', mood: 'Good', note: 'private', symptoms: [], pain: 0 };
  data.days = {
    '2026-03-31': { flow: 'Heavy' },
    '2026-04-01': { ...observations },
    '2026-04-02': { flow: 'Light' },
  };
  const before = structuredClone(data);
  const change = () => applyChanges(data, periodChanges(data, ['2026-04-01'], today));
  change();
  assert.equal(analyze(data, today).periods[0].length, 3);
  assert.equal(analyze(data, today).paused, true);
  change();
  assert.deepEqual(validate(data), before);
  assert.equal(analyze(data, today).periods.length, 2);
});
test('invalid, empty and future selections are rejected as a whole', () => {
  const data = blank();
  for (const dates of [[], [today, '2026-02-29'], [today, '2026-04-21'], ['toString'], ['1899-12-31']]) {
    assert.throws(() => periodChanges(data, dates, today));
    assert.deepEqual(data, blank());
  }
});
test('keyboard movement respects leap days, week starts, direction and bounds', () => {
  useDates('us');
  assert.equal(moveDate('2024-03-31', 'PageUp', today, 1, false), '2024-02-29');
  assert.equal(moveDate('2024-02-29', 'ArrowRight', today, 1, false), '2024-03-01');
  assert.equal(moveDate('2024-03-01', 'Home', today, 1, false), '2024-02-26');
  assert.equal(moveDate('2024-03-01', 'End', today, 6, false), '2024-03-01');
  assert.equal(moveDate(today, 'ArrowDown', today, 0, false), today);
  assert.equal(moveDate('1900-01-01', 'PageUp', today, 0, false), '1900-01-01');
  useDates('fa');
  assert.equal(moveDate('2025-03-20', 'ArrowLeft', today, 6, true), '2025-03-21');
  assert.equal(moveDate('2025-03-21', 'PageUp', today, 6, true), '2025-02-19');
  assert.equal(moveDate('2025-03-21', 'ArrowRight', today, 6, true), '2025-03-20');
  useDates('us');
});
