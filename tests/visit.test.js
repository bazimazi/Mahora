import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, add } from '../web/model.js';
import { setLocale } from '../web/language.js';
import { useDates, fmt } from '../web/dates.js';
import { visitSummary, summaryText, summaryPreview } from '../web/summary.js';

const start = '2024-02-28', end = '2024-03-08';
const journal = () => ({
  ...blank(),
  days: {
    '2024-02-27': { flow: 'Very heavy' },
    '2024-03-01': { flow: 'Period', symptoms: [], pain: 0, impact: [] },
    '2024-02-29': { flow: 'Light', symptoms: ['Cramps'], pain: 8, note: 'SECRET' },
    '2024-02-28': { flow: 'Light', context: 'Pregnancy' },
    '2024-03-02': { flow: 'Spotting' },
    '2024-03-03': { flow: 'Spotting', mood: 'Low', impact: ['Sleep', 'Exercise'] },
    '2024-03-04': { flow: 'Heavy', impact: ['Sleep'] },
    '2024-03-05': { mood: 'Low', note: 'SECRET' },
    '2024-03-06': { note: 'SECRET' },
    '2024-03-07': { flow: 'Heavy' },
    '2024-03-08': { flow: 'Heavy' },
    '2024-03-09': { flow: 'Very heavy' },
  },
});
const report = options => visitSummary(journal(), start, end, end, options);

test('only individually authorized notes and their dates reach the daily report', () => {
  const data = journal();
  data.days['2024-03-05'].note = 'Private excluded text';
  data.days['2024-03-06'].note = 'Only this note <em>\nSecond line';
  Object.defineProperty(data.days['2024-02-29'],'note',{ get() { throw Error('Read unselected note'); } });
  const make = noteDates => visitSummary(data,start,end,end,{ notes:true, noteDates, pain:true });
  const result = make(new Set(['2024-03-06','2024-03-09']));
  assert.deepEqual(result.rows.map(row => row.date),['2024-02-29','2024-03-01','2024-03-06']);
  assert.match(summaryText(result),/Only this note <em>\n  Second line/);
  assert.match(summaryPreview(result),/Only this note &lt;em&gt;/);
  assert.doesNotMatch(JSON.stringify(result),/2024-03-05|PRIVATE|Private excluded|SECRET/);
  assert.deepEqual(make(new Set()),report({ pain:true }));
});

test('a set of note dates alone never opts a report into notes', () => {
  const noteDates = new Set(['2024-03-06']);
  assert.equal(report({ noteDates }).hasData,false);
  assert.equal(report({ notes:true, noteDates:new Set() }).hasData,false);
  for (const format of ['overview','timeline']) {
    const expected = report({ format,flow:true });
    assert.deepEqual(report({ format,flow:true,notes:true,noteDates }),expected);
  }
});

test('timeline clips at both bounds and splits at spotting and blank flow, including leap day', () => {
  const result = report({ format: 'timeline', flow: true, mood: true, notes: true });
  assert.equal(result.hasData, true);
  assert.deepEqual(result.rows, []);
  assert.deepEqual(result.timeline, [
    { kind: 'Period', start, end: '2024-03-01', days: 3, detail: 'Light (2), Unspecified flow (1)' },
    { kind: 'Spotting', start: '2024-03-02', end: '2024-03-03', days: 2, detail: '' },
    { kind: 'Period', start: '2024-03-04', end: '2024-03-04', days: 1, detail: 'Heavy (1)' },
    { kind: 'Period', start: '2024-03-07', end, days: 2, detail: 'Heavy (2)' },
  ]);
  for (const out of [JSON.stringify(result), summaryText(result), summaryPreview(result)]) {
    assert.doesNotMatch(out, /SECRET|Pregnancy|Very heavy|2024-03-0[569]|Cramps|Sleep|Pain/);
    assert.match(out, /Period days logged: 6/);
    assert.match(out, /Spotting days logged: 2/);
    assert.match(out, /Low \(2\)/);
  }
  assert.match(summaryText(result), /2024-03-04   Period · 1 day   Heavy \(1\)/);
  assert.match(summaryText(result), /2024-03-02 – 2024-03-03   Spotting · 2 days/);
  assert.equal((summaryPreview(result).match(/class="timelineRow/g) || []).length, 4);
});

test('overview has only totals and range, with explicit zeros separate from missing answers', () => {
  const result = report({ format: 'overview', symptoms: true, pain: true, impact: true, notes: true });
  assert.equal(result.hasData, true);
  assert.deepEqual(result.rows, []);
  assert.deepEqual(result.timeline, []);
  for (const out of [JSON.stringify(result), summaryText(result), summaryPreview(result)]) {
    assert.doesNotMatch(out, /2024-02-29|2024-03-0[1-7]|SECRET|Pregnancy|Light|Heavy|Low|Spotting/);
    for (const detail of ['Cramps (1)', 'Days with no symptoms · 1', '0–8 out of 10 across 2 recorded days',
      '2 of 3 daily impact check-ins', 'Sleep (2)', 'Exercise (1)']) assert.ok(out.includes(detail));
  }
  const only = day => visitSummary({ days: { [end]: day } }, end, end, end,
    { format: 'overview', symptoms: true, impact: true, pain: true, notes: true });
  assert.ok(only({ symptoms: [] }).hasData);
  assert.ok(only({ impact: [] }).hasData);
  assert.ok(only({ pain: 0 }).hasData);
  assert.match(summaryText(only({ pain: 0 })), /Pain score: 0 out of 10 across 1 recorded day/);
  assert.equal(only({ note: 'SECRET', mood: 'Great' }).hasData, false);
});

test('compact reports never read notes and overview is invariant to day order', () => {
  const data = journal();
  const options = { format: 'overview', flow: true, mood: true, notes: true, symptoms: true };
  const expected = report(options);
  const a = data.days[start], b = data.days['2024-03-04'];
  data.days[start] = b;
  data.days['2024-03-04'] = a;
  Object.defineProperty(b, 'note', { get() { throw Error('Read excluded note'); } });
  assert.deepEqual(visitSummary(data, start, end, end, options), expected);
  assert.ok(visitSummary(data, start, end, end, { ...options, format: 'timeline' }).hasData);
});

test('every field combination reads only the permitted journal values in both languages', () => {
  const fields = ['flow', 'pain', 'symptoms', 'impact', 'mood', 'notes'];
  const entry = {
    flow: 'Heavy', pain: 6, symptoms: ['Cramps'], impact: ['Sleep'],
    mood: 'Low', note: 'SECRET', context: 'Pregnancy',
  };
  try {
    for (const language of ['en', 'fa']) {
      setLocale(language);
      for (const format of ['daily', 'overview', 'timeline']) {
        for (let mask = 0; mask < 64; mask++) {
          const options = { format };
          for (const [i, field] of fields.entries()) options[field] = Boolean(mask & (1 << i));
          const allowed = Object.keys(entry).filter(key => key === 'note'
            ? format === 'daily' && options.notes : options[key]);
          const limited = Object.fromEntries(allowed.map(key => [key, entry[key]]));
          const protectedDay = new Proxy(entry, {
            get(target, key) {
              assert.ok(allowed.includes(key), `${language} ${format} ${mask} read ${key}`);
              return target[key];
            },
          });
          const generate = day => visitSummary({ days: { [end]: day } }, end, end, end, options);
          if (format === 'timeline' && !options.flow) {
            assert.throws(() => generate(protectedDay), /Select period/);
            continue;
          }
          const actual = generate(protectedDay);
          assert.equal(actual.hasData, allowed.length > 0);
          assert.deepEqual(actual, generate(limited));
          for (const out of [summaryText(actual), summaryPreview(actual)]) {
            assert.equal(out.includes('SECRET'), allowed.includes('note'));
            assert.doesNotMatch(out, /Pregnancy|بارداری/);
          }
        }
      }
    }
  } finally {
    setLocale('en');
  }
});

test('invalid format, empty timeline and dates outside the permitted window are rejected', () => {
  assert.throws(() => report({ format: 'unknown', notes: true }), /format/);
  assert.throws(() => report({ format: 'timeline', symptoms: true }), /Select period/);
  const opts = { format: 'timeline', flow: true, mood: true };
  assert.throws(() => visitSummary(journal(), '2024-03-05', '2024-03-06', end, opts), /Overview/);
  assert.throws(() => visitSummary(journal(), start, add(end, 1), end, opts), /through today/);
  assert.throws(() => visitSummary(journal(), add(end, -366), end, end, opts), /366/);
  const data = blank();
  for (let i = 0; i < 366; i++) data.days[add(end, -i)] = {flow: 'Spotting'};
  const result = visitSummary(data, add(end, -365), end, end, opts);
  assert.equal(result.timeline.length, 1);
  assert.equal(result.timeline[0].days, 366);
});

test('Persian timeline localizes preview dates and keeps Gregorian export dates and native header', () => {
  setLocale('fa');
  useDates('fa');
  try {
    const result = report({ format: 'timeline', flow: true, symptoms: true, notes: true });
    const text = summaryText(result), html = summaryPreview(result);
    assert.ok(text.startsWith('Mahora | Visit summary\n'));
    assert.match(text, /2024-03-07 – 2024-03-08/);
    assert.ok(html.includes(fmt('2024-03-07', 'dated')));
    for (const out of [html, text]) {
      assert.match(out, /جدول زمانی قاعدگی/);
      assert.match(out, /لکه‌بینی · ۲ روز/);
      assert.match(out, /روزهای بدون علامت · ۱/);
      assert.doesNotMatch(out, /SECRET|Light|Heavy|Spotting|Cramps|Period timeline/);
    }
  } finally {
    setLocale('en');
    useDates();
  }
});

