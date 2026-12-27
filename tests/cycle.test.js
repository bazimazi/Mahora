import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, add, diff, analyze, resume } from '../web/model.js';
import { cycleAt, cyclePage, cycleView, moveCycleDay, dayLabel, recordedDates } from '../web/cycle.js';
import { useDates, fmt } from '../web/dates.js';
import { setLocale } from '../web/language.js';

const today = '2024-03-21';
function journal() {
  const d = blank();
  d.days = {
    '2024-03-19': { flow: 'Heavy', pain: 6, symptoms: ['Cramps', 'Headache'], impact: ['Sleep'] },
    '2024-03-20': { flow: 'Light', pain: 0, symptoms: [], impact: [] },
    '2024-03-21': { flow: 'Spotting', note: 'SECRET' },
    '2024-02-28': { flow: 'Period' },
    '2024-02-29': { flow: 'Medium' },
    '2024-04-04': { flow: 'Period' },
  };
  return d;
}
test('cycles include their first logged period day and stop before the next start or after today', () => {
  const d = journal();
  d.estimates = false;
  const stats = analyze(d, today);
  const at = date => cycleAt(stats, today, date);
  assert.deepEqual(at('2024-02-29'), {
    start: '2024-02-28', end: '2024-03-18', day: 2, length: 20,
    current: false, previous: null, next: '2024-03-19',
  });
  assert.equal(at('2024-03-18').day, 20);
  assert.deepEqual(at(today), {
    start: '2024-03-19', end: today, day: 3, length: 3,
    current: true, previous: '2024-02-28', next: null,
  });
  for (const date of ['2024-02-27','2024-02-30','2024-03-22','2024-04-04']) assert.equal(at(date), null);
  assert.equal(cycleAt(analyze(blank(), today), today, today), null);
});

test('excluded intervals cannot be opened or crossed even when the neighboring cycles are valid', () => {
  const data = journal();
  data.days['2024-01-30'] = { flow: 'Period' };
  data.days['2024-03-04'] = { context: 'Pregnancy' };
  let stats = analyze(data, today);
  assert.equal(cycleAt(stats, today, today), null);
  assert.equal(cycleAt(stats, today, '2024-01-31').next, null);
  data.days['2024-03-19'].context = resume;
  stats = analyze(data, today);
  assert.equal(cycleAt(stats, today, '2024-03-02'), null);
  assert.equal(cycleAt(stats, today, '2024-03-18'), null);
  assert.equal(cycleAt(stats, today, '2024-01-31').next, null);
  assert.equal(cycleAt(stats, today, today).previous, null);
  assert.equal(cycleAt(stats, today, today).day, 3);
});

test('the grid distinguishes spotting, unspecified flow, zero and explicit negative answers from missing values', () => {
  const data = journal(), stats = analyze(data, today);
  const active = cycleAt(stats, today, today);
  const values = metric => cyclePage(data, active, metric).cells.map(x => x.value);
  assert.deepEqual(values('flow'), ['Heavy', 'Light', 'Spotting']);
  assert.deepEqual(values('pain'), [6, 0, undefined]);
  assert.deepEqual(values('symptoms'), [2, 0, undefined]);
  assert.deepEqual(values('impact'), [1, 0, undefined]);
  assert.throws(() => values('note'), /Unknown/);
  assert.throws(() => values('context'), /Unknown/);
  assert.match(cycleView(data, cycleAt(stats, today, '2024-02-28'), 'flow'), /Unspecified flow/);
  const html = cycleView(data, cycleAt(stats, today, '2024-03-20'), 'pain');
  assert.match(html, /Pain level<\/span>\s*<strong>0 \/ 10/);
  assert.match(html, /otherReadings[\s\S]*No symptoms[\s\S]*No disruption/);
  assert.match(html, /cycleCell zero/);
  assert.match(html, /cycleCell unlogged/);
});

test('logged dates include explicit zeros, omit other fields and respect cycle boundaries', () => {
  const data = journal(), stats = analyze(data,today);
  const cycle = cycleAt(stats,today,today);
  assert.deepEqual(recordedDates(data,stats.entries,cycle,'flow'),[today,'2024-03-20','2024-03-19']);
  for (const metric of ['pain','symptoms','impact']) {
    const dates = recordedDates(data,stats.entries,cycle,metric);
    assert.deepEqual(dates,['2024-03-20','2024-03-19']);
    const html = cycleView(data,cycle,metric,dates);
    assert.doesNotMatch(html,/SECRET|cycleCell|Spotting/);
    assert.match(html,/value="2"/);
  }
  assert.throws(()=>recordedDates(data,stats.entries,cycle,'note'),/Unknown/);
  const previous = cycleAt(stats,today,'2024-03-18');
  assert.deepEqual(recordedDates(data,stats.entries,previous,'flow'),['2024-02-29','2024-02-28']);
  assert.match(cycleView(data,previous,'impact',[]),/No entries for this measure/);
});

test('opening a cycle never reads notes or cycle change reasons or writes to the journal', () => {
  const data = journal(), stats = analyze(data, today);
  const cycle = cycleAt(stats, today, today);
  for (const entry of Object.values(data.days)) {
    for (const key of ['note', 'context']) Object.defineProperty(entry, key, {
      get() { throw Error('Read private ' + key); },
    });
    Object.freeze(entry);
  }
  Object.freeze(data.days);
  for (const metric of ['flow', 'pain', 'symptoms', 'impact']) {
    assert.doesNotMatch(cycleView(data, cycle, metric), /SECRET|Pregnancy|forecast/i);
    const dates=recordedDates(data,stats.entries,cycle,metric);
    assert.doesNotMatch(cycleView(data,cycle,metric,dates), /SECRET|Pregnancy|forecast/i);
  }
});

test('very long gaps require only the visible page and include the exact endpoints', () => {
  const data = blank(), start = '1900-01-01';
  data.days[start] = { flow: 'Heavy' };
  const stats = analyze(data, today);
  const current = cycleAt(stats,today,today);
  const dates = recordedDates(data,stats.entries,current,'flow');
  assert.deepEqual(dates,[start]);
  assert.match(cycleView(data,current,'flow',dates),/class="recordedDate" value="1"/);
  const length = diff(today, start) + 1;
  for (const day of [1, 35, 36, 70, 71, length]) {
    const date = add(start, day - 1);
    const cycle = cycleAt(stats, today, date);
    const { cells, first, last } = cyclePage(data, cycle, 'flow');
    assert.equal(cells[day - first].date, date);
    assert.ok(cells.length <= 35 && last <= length);
    assert.equal(cells.length, last - first + 1);
    assert.equal((cycleView(data, cycle, 'flow').match(/tabindex="0"/g) || []).length, 1);
    if (day === length) assert.equal(cells.at(-1).date, today);
  }
});

test('keyboard navigation follows displayed direction, cycle weeks and bounds', () => {
  const step = (day, key, rtl = false) => moveCycleDay({day, length: 43}, key, rtl);
  assert.equal(step(1, 'ArrowUp'), 1);
  assert.equal(step(35, 'ArrowRight'), 36);
  assert.equal(step(35, 'ArrowLeft', true), 36);
  assert.equal(step(35, 'ArrowRight', true), 34);
  assert.equal(step(1, 'PageDown'), 36);
  assert.equal(step(43, 'PageUp'), 8);
  assert.equal(step(43, 'End'), 43);
  assert.equal(step(17, 'Home'), 15);
  assert.equal(step(17, 'End'), 21);
  assert.equal(step(40, 'ArrowDown'), 43);
  assert.equal(step(40, 'Tab'), null);
});

test('Solar Hijri and Persian display keep the same civil dates and cycle day', () => {
  const data = journal(), stats = analyze(data, today);
  setLocale('fa');
  useDates('fa');
  try {
    const cycle = cycleAt(stats, today, '2024-03-20');
    const html = cycleView(data, cycle, 'impact');
    assert.equal(dayLabel(2), 'روز ۲ چرخه');
    assert.match(html, /روز ۲ چرخه/);
    assert.match(html, /بدون اختلال/);
    assert.ok(html.includes(fmt('2024-03-20', 'day')));
    assert.match(html, /value="2024-03-20"/);
    assert.doesNotMatch(html, /SECRET|No disruption|Cycle day|Previous cycle|Light|Heavy/);
  } finally { setLocale('en'); useDates(); }
});

test('all day links agree with cycle history across years of pauses, restarts and spotting', () => {
  const first = '2020-01-01', end = '2026-12-20';
  for (let offset = 1; offset <= 12; offset++) {
    const data = blank();
    for (let i = 0; i <= diff(end, first); i++) {
      const n = i + offset, entry = {};
      if (n % (25 + offset) < 4) entry.flow = 'Medium';
      else if (n % 17 === 0) entry.flow = 'Spotting';
      if (n % 397 === 81) entry.context = 'Other change';
      if (n % 397 === 155) entry.context = resume;
      if (Object.keys(entry).length) data.days[add(first, i)] = entry;
    }
    const stats = analyze(data, end);
    for (const [i, period] of stats.periods.entries()) {
      const next = stats.periods[i + 1];
      const through = next ? add(next.start, -1) : end;
      const included = next ? stats.cycles[i] : stats.day;
      for (let date = period.start; date <= through; date = add(date, 1)) {
        const cycle = cycleAt(stats, end, date);
        if (!included) {
          assert.equal(cycle, null);
          continue;
        }
        assert.equal(cycle.end, through);
        assert.equal(cycle.start, period.start);
        assert.equal(add(cycle.start, cycle.day - 1), date);
        if (cycle.day === 1) {
          if (cycle.previous) assert.equal(cycleAt(stats, end, cycle.previous).next, cycle.start);
          if (cycle.next) assert.equal(cycleAt(stats, end, cycle.next).previous, cycle.start);
        }
      }
    }
  }
});

