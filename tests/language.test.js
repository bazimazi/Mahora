import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLocale, searchKey, t } from '../web/language.js';
import { blank, contexts, moods, flows, symptoms } from '../web/model.js';
import { useDates, fmt, firstOfMonth } from '../web/dates.js';
import { summaryText, summaryPreview, visitSummary } from '../web/summary.js';

test('all stored choices have Persian labels and unchanged English identifiers', () => {
  const choices = [...contexts, ...moods, ...flows, ...symptoms];
  setLocale('fa');
  for (const id of choices) assert.match(t(id), /[\u0600-\u06ff]/, id);
  setLocale('en');
  for (const id of choices) assert.equal(t(id), id);
});
test('search normalizes regional digits, Arabic kaf, yeh and joiners', () => {
  assert.equal(searchKey('  كمر‌درد ۱۲٣  ي  '), 'کمردرد 123 ی');
});
test('display language and date system remain independent', () => {
  const date = '2025-03-21';
  setLocale('fa');
  useDates('us');
  assert.match(fmt(date), /مارس ۲۱/);
  useDates('gb');
  assert.match(fmt(date), /۲۱ مارس/);
  assert.equal(firstOfMonth(date), '2025-03-01');
  useDates('solar');
  assert.match(fmt(date), /Farvardin/);
  setLocale('en');
  useDates('fa');
  assert.match(fmt(date), /فروردین/);
  assert.equal(firstOfMonth(date), date);
  useDates();
});
test('translated report preserves notes, excludes context and uses stable native file header', () => {
  const d = '2025-03-21',
    data = blank();
  data.days[d] = {
    context: 'Pregnancy',
    note: 'Good <b>صبح</b>',
    mood: 'Good',
    flow: 'Heavy',
    symptoms: ['Cramps'],
    pain: 0,
  };
  const before = structuredClone(data);
  setLocale('fa');
  const out = visitSummary(data, d, d, d, {
    flow: true,
    mood: true,
    notes: true,
    symptoms: true,
    pain: true,
  });
  const text = summaryText(out);
  assert.ok(text.startsWith('Mahora | Visit summary\n'));
  assert.match(text, /Good <b>صبح<\/b>/);
  assert.match(text, /درد ۰ از ۱۰/);
  assert.match(text, /گرفتگی شکم/);
  assert.doesNotMatch(text, /Pregnancy|بارداری/);
  assert.match(summaryPreview(out), /Good &lt;b&gt;/);
  assert.deepEqual(data, before);
  setLocale('en');
});
