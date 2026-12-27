import test from 'node:test';
import assert from 'node:assert/strict';
import { add, blank, setDay, validate } from '../web/model.js';
import { schedule, due, validTime } from '../web/reminders.js';
import { symptomHistory } from '../web/patterns.js';
import { describeBackup } from '../web/recovery.js';
import { visitSummary, summaryText } from '../web/summary.js';

test('daily schedule starts at the next local time, once per date', () => {
  const plan = schedule('08:15', false, new Date(2026, 11, 31, 8, 14));
  assert.equal(plan.from, '2026-12-31');
  assert.equal(due(plan, new Date(2026, 11, 31, 8, 14, 59)), false);
  assert.equal(due(plan, new Date(2026, 11, 31, 8, 15)), true);
  plan.sent = '2026-12-31';
  assert.equal(due(plan, new Date(2026, 11, 31, 23, 59)), false);
  assert.equal(due(plan, new Date(2027, 0, 1, 8, 15)), true);
  assert.equal(schedule('00:00', true, new Date(2026, 11, 31, 23, 58)).from, '2027-01-01');
  assert.equal(schedule('08:15', true, new Date(2026, 11, 31, 8, 15)).from, '2027-01-01');
});
test('reminders ignore invalid and missing settings', () => {
  assert.equal(due(null, new Date()), false);
  for (const time of ['24:00', '1:00', '09:60', '1', null, '']) {
    assert.equal(validTime(time), false);
    assert.throws(() => schedule(time, true, new Date()));
  }
});
test('symptom counts use only recorded check-ins, including explicit symptom-free days', () => {
  const data = blank(),
    t = '2026-03-10';
  setDay(data, t, { symptoms: ['Headache', 'Cramps'], flow: 'Medium' });
  setDay(data, add(t, -1), { symptoms: [] });
  setDay(data, add(t, -2), { mood: 'Low', pain: 3 });
  setDay(data, add(t, -7), { symptoms: ['Cramps'], flow: 'Spotting' });
  setDay(data, add(t, -27), { symptoms: ['Fatigue'] });
  setDay(data, add(t, -28), { symptoms: ['Nausea'] });
  setDay(data, add(t, 1), { symptoms: ['Nausea'] });
  const result = symptomHistory(validate(data), t, 4, 'Cramps');
  assert.equal(result.checked, 4);
  assert.equal(result.reported, 2);
  assert.equal(result.clear, 1);
  assert.equal(result.withFlow, 1);
  assert.deepEqual(
    result.blocks.map((b) => b.reported),
    [0, 0, 1, 1],
  );
  assert.equal(result.ranking[0][0], 'Cramps');
  assert.equal(symptomHistory(data, t, 4).reported, 3);
  assert.equal(symptomHistory(data, t, 8).reported, 4);
  assert.equal(symptomHistory(data, t, 12, 'Bloating').reported, 0);
  assert.throws(() => symptomHistory(data, t, 5));
});
test('backups and optional visit summaries preserve the distinction between absent and empty symptoms', () => {
  const local = blank(),
    t = '2024-02-29';
  setDay(local, t, { pain: 0 });
  const next = structuredClone(local);
  setDay(next, t, { pain: 0, symptoms: [] });
  assert.equal(describeBackup(next, local).counts.replace, 1);
  assert.match(summaryText(visitSummary(next, t, t, t, { symptoms: true })), /No symptoms/);
  assert.doesNotMatch(summaryText(visitSummary(next, t, t, t, { pain: true })), /No symptoms/);
  assert.equal(visitSummary(local, t, t, t, { symptoms: true }).rows.length, 0);
});
