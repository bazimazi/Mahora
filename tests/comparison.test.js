import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, add, analyze, resume } from '../web/model.js';
import { compareCycles } from '../web/comparison.js';

const key = (n) => add('2024-02-26', n);
const logged = (...starts) => {
  const data = blank();
  for (const n of starts) data.days[key(n)] = { flow: 'Light' };
  return data;
};
const compare = (data, metric = '', limit = 6, today = 500) =>
  compareCycles(data, analyze(data, key(today)), { metric, limit });

test('windows align to observed starts, with neither future nor current dates in counts', () => {
  const data = logged(0, 27, 59, 80);
  data.days[key(59)].symptoms = ['Cramps'];
  data.days[key(58)] = { symptoms: ['Cramps'] };
  data.estimates = false;
  const { rows, totals } = compare(data, 'Cramps', 6, 60);
  assert.deepEqual(
    rows.map((r) => r.length),
    [32, 27],
  );
  assert.equal(rows[0].first.days[0].date, key(27));
  assert.equal(rows[0].last.days[0].day, 26);
  assert.equal(rows[0].last.days[6].date, key(58));
  assert.equal(rows[1].first.days[3].date, '2024-02-29');
  assert.equal(totals.first.recorded, 0);
  assert.equal(totals.last.recorded, 1);
});
test('omitted symptoms, explicit none, other selections, pain zero and missing scores stay distinct', () => {
  const data = logged(0, 28);
  data.days[key(1)] = { symptoms: [], pain: 0 };
  data.days[key(2)] = { symptoms: ['Headache'], note: 'Private' };
  data.days[key(3)] = { symptoms: ['Headache', 'Cramps'], pain: 10 };
  data.days[key(4)] = { flow: 'Spotting', mood: 'Good' };
  const before = structuredClone(data);
  const result = compare(data, 'Cramps');
  assert.deepEqual(
    result.rows[0].first.days.map((d) => d.value),
    [undefined, 0, 0, 1, undefined, undefined, undefined],
  );
  assert.equal(result.totals.first.recorded, 3);
  assert.equal(compare(data).totals.first.positive, 2);
  const pain = compare(data, 'pain');
  assert.equal(pain.totals.first.recorded, 2);
  assert.equal(pain.totals.first.sum, 10);
  assert.equal(pain.totals.last.recorded, 0);
  assert.doesNotMatch(JSON.stringify(result), /Private|Good|Spotting/);
  assert.deepEqual(data, before);
});
test('short cycles clip both windows separately without crossing a boundary', () => {
  const data = logged(0, 4, 14);
  data.days[key(4)].symptoms = ['Cramps'];
  const result = compare(data);
  assert.ok(result.overlap);
  const row = result.rows.at(-1);
  assert.equal(row.first.total, 4);
  assert.equal(row.last.total, 4);
  assert.equal(row.first.positive, 0);
  assert.equal(row.last.days[2], null);
  assert.equal(row.first.days[4], null);
  assert.equal(row.last.days[3].date, key(0));
  assert.equal(result.totals.first.total, 11);
  assert.equal(result.totals.last.total, 11);
});
test('a pause clears comparison and restart excludes prior starts and the interrupted interval', () => {
  const data = logged(0, 28, 56, 84, 112, 140);
  data.days[key(30)] = { context: 'Other change' };
  assert.deepEqual(compare(data).rows, []);
  data.days[key(84)].context = resume;
  assert.equal(compare(data, '', 6, 100).rows.length, 0);
  assert.deepEqual(
    compare(data).rows.map((r) => r.start),
    [key(112), key(84)],
  );
  delete data.days[key(112)];
  assert.equal(compare(data).rows[0].length, 56);
});
test('comparison limits select newest complete cycles and reject unknown metrics', () => {
  const data = logged(...Array.from({ length: 16 }, (_, i) => i * 28));
  for (const n of [3, 6, 12]) {
    const rows = compare(data, '', n).rows;
    assert.equal(rows.length, n);
    assert.equal(rows[0].start, key(14 * 28));
    assert.equal(rows.at(-1).start, key((15 - n) * 28));
  }
  assert.throws(() => compare(data, 'note'));
  assert.throws(() => compare(data, '', 100));
  assert.equal(compare(blank()).rows.length, 0);
});
