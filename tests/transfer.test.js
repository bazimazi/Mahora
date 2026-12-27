import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, validate, add } from '../web/model.js';
import { importPlan, selectedChanges, importDetails } from '../web/transfer.js';

const local = {
  ...blank(), calendar: 'fa', saturday: true, estimates: false, usual: 29,
  days: {
    '2025-03-19': { flow: 'Heavy', symptoms: ['Headache', 'Cramps'], note: 'local only' },
    '2025-03-20': { pain: 0, symptoms: [], note: 'keep', mood: 'Good' },
  },
};
const backup = {
  ...blank(), monday: true, usual: 32,
  days: {
    '2025-03-19': { symptoms: ['Cramps', 'Headache'], note: '  ' },
    '2025-03-20': { flow: 'Spotting', pain: 8, symptoms: ['Cramps'], note: 'new' },
    '2025-03-21': { pain: 0, symptoms: [], context: 'Other change' },
  },
};

test('backup plan separates missing details from conflicts, ignores order and blanks', () => {
  const plan = importPlan(local, backup);
  assert.equal(plan.length, 7);
  assert.deepEqual(plan.filter((item) => item.replace).map((item) => item.field),
    ['symptoms', 'pain', 'note']);
  assert.equal(plan.find((item) => item.field === 'pain' && item.replace).before, 0);
  assert.ok(!plan.some((item) => item.date === '2025-03-19'));
  assert.deepEqual(importPlan(local, structuredClone(local)), []);
});
test('bulk additions preserve local-only records, settings, zero pain and empty check-ins', () => {
  const before = structuredClone([local, backup]);
  const plan = importPlan(local, backup);
  const selected = new Set(plan.filter((item) => !item.replace).map((item) => item.id));
  const { items, add: added, replace, days } = selectedChanges(plan, selected);
  assert.deepEqual([added, replace, days], [4, 0, 2]);
  const next = importDetails(local, items);
  const expected = structuredClone(local);
  expected.days['2025-03-20'].flow = 'Spotting';
  expected.days['2025-03-21'] = backup.days['2025-03-21'];
  assert.deepEqual(next, expected);
  next.days['2025-03-21'].symptoms.push('Cramps');
  assert.deepEqual([local, backup], before);
});
test('one replacement does not overwrite adjacent fields or resurrect unselected records', () => {
  const plan = importPlan(local, backup);
  const id = plan.find((item) => item.field === 'note').id;
  const change = selectedChanges(plan, new Set([id]));
  assert.deepEqual([change.days, change.add, change.replace], [1, 0, 1]);
  const expected = structuredClone(local);
  expected.days['2025-03-20'].note = 'new';
  assert.deepEqual(importDetails(local, change.items), expected);
  assert.throws(() => selectedChanges(plan, new Set()), /Select/);
  assert.throws(() => selectedChanges(plan, new Set([id, 12345])), /Select/);
});
test('five-year transfer has stable IDs, is idempotent and never imports preferences', () => {
  const data = { ...blank(), estimates:false, calendar:'solar' };
  for (let i = 0; i < 1825; i++)
    data.days[add('2025-12-31', -i)] = { pain: i % 11, mood:'Good', symptoms:[] };
  const plan = importPlan(blank(), validate(data));
  assert.equal(plan.length, 5475);
  assert.equal(plan[12].date, '2025-12-27');
  const selected = new Set(plan.map((item) => item.id));
  const changes = selectedChanges(plan, selected);
  assert.equal(changes.days, 1825);
  const next = importDetails(blank(), changes.items);
  assert.deepEqual(next, {...blank(), days:data.days});
  assert.deepEqual(importPlan(next, data), []);
});
