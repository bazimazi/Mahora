import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, analyze, blank } from '../web/model.js';
import { useDates } from '../web/dates.js';
import { setLocale } from '../web/language.js';
import { journalRange, matchingDates, journal, journalMonths, monthBrowser, journalResults } from '../web/journal.js';

const today = '2025-03-22';
const data = { ...blank(), days: {
  '2025-03-17': { note: 'Heavy "pain" · <script>', mood: 'Great' },
  '2025-03-18': { flow: 'Period', symptoms: [], pain: 0 },
  '2025-03-19': { flow: 'Very heavy', pain: 10, symptoms: ['Headache'], mood: 'Good' },
  '2025-03-20': { flow: 'Heavy', pain: 6, symptoms: ['Headache','Cramps'], note: 'Walk ۴۲', mood: 'Good', context: 'Other change' },
  '2025-03-21': { flow: 'Spotting', pain: 1, symptoms: ['Cramps'], context: 'Restart estimates' },
  '2025-03-22': { mood: 'Okay' },
  '2025-03-23': { flow: 'Heavy' },
} };
const state = () => ({ data, today, stats: analyze(data, today) });
const matches = (by, q, oldest) => matchingDates(state(), { by, q, oldest });

test('month counts respect search and filters but ignore the current month and sort',()=>{
  const record=blank();
  for(const date of ['2022-01-03','2024-02-29','2024-04-04','2024-04-30','2024-05-01'])
    record.days[date]={pain:0,note:'Private sample'};
  record.days['2024-03-01']={note:'Private sample'};
  record.days['2024-04-03']={pain:0,note:'Other'};
  const journal={q:'sample',by:{pain:'0'},month:'2024-04-01',oldest:true};
  const model={data:record,stats:analyze(record,today),today,filters:{journal}};
  const months=journalMonths(model);
  assert.deepEqual([...months],[['2022-01-01',1],['2024-02-01',1],['2024-04-01',2],['2024-05-01',1]]);
  assert.deepEqual(matchingDates(model,journal),['2024-04-04','2024-04-30']);
  const picker=monthBrowser(model,months);
  assert.doesNotMatch(picker,/Private|sample|Other|2023/);
  assert.match(picker,/value="2024-04-01" aria-pressed="true"/);
  assert.match(journalResults(model).navigation,/value="2024-02-01"/);
  journal.q='missing';
  assert.match(monthBrowser(model,journalMonths(model)),/No matching entries/);
});

test('month navigation splits Solar Hijri years at Nowruz, including Esfand 30',()=>{
  try {
    useDates('fa');
    const model={...state(),filters:{journal:{month:'2025-03-21'}}};
    assert.deepEqual([...journalMonths(model)],[['2025-02-19',4],['2025-03-21',2]]);
    assert.deepEqual(matchingDates(model,model.filters.journal),['2025-03-22','2025-03-21']);
    assert.match(monthBrowser(model,journalMonths(model)),/value="1403"/);
  } finally {useDates();}
});

test('one month shows every day of a 31-day month without loading another page',()=>{
  const record=blank();
  for(let i=0;i<32;i++) record.days[add('2025-01-01',i)]={mood:'Good'};
  const model={data:record,stats:analyze(record,today),today,filters:{journal:{month:'2025-01-01'}}};
  const result=journalResults(model);
  assert.equal(result.count,'31 entries');
  assert.equal(result.html.match(/class="entryrow"/g).length,31);
  assert.doesNotMatch(result.html,/data-do="more"|2025-02-01/);
});
test('flow can mean all period days or one exact intensity, independent of note text', () => {
  assert.deepEqual(matches({flow:'Heavy'}), ['2025-03-20']);
  assert.deepEqual(matches({flow:'Period'}), ['2025-03-18']);
  assert.deepEqual(matches({flow:'periodDays'}), ['2025-03-20','2025-03-19','2025-03-18']);
  assert.deepEqual(matches({flow:'Spotting'}), ['2025-03-21']);
  assert.deepEqual(matches({}, 'heavy'), ['2025-03-20','2025-03-19','2025-03-17']);
});
test('no symptoms and pain zero require explicit observations', () => {
  assert.deepEqual(matches({pain:'0'}), ['2025-03-18']);
  assert.deepEqual(matches({pain:'6'}), ['2025-03-20','2025-03-19']);
  assert.deepEqual(matches({pain:'10'}), ['2025-03-19']);
  assert.deepEqual(matches({symptom:'none'}), ['2025-03-18']);
  assert.deepEqual(matches({symptom:'any'}), ['2025-03-21','2025-03-20','2025-03-19']);
});
test('every selected condition must hold on the same day', () => {
  const by = { mood:'Good', context:'Other change', notes:true, flow:'Heavy', symptom:'Cramps', pain:'6' };
  assert.deepEqual(matches(by, 'walk 42'), ['2025-03-20']);
  assert.deepEqual(matches({...by, symptom:'Nausea'}), []);
  assert.deepEqual(matches(by, 'missing'), []);
  assert.deepEqual(matches({context:'any'}, '', true), ['2025-03-20','2025-03-21']);
  assert.deepEqual(matches({context:'Restart estimates'}), ['2025-03-21']);
});
test('inclusive custom dates and rolling windows exclude future and invalid dates', () => {
  const by = { period:'custom', from:'2025-03-20', to:'2025-03-21' };
  assert.deepEqual(matches(by, '', true), [by.from, by.to]);
  assert.deepEqual(matches({...by, to:by.from}), [by.from]);
  for (const to of ['2025-03-19','2025-02-30','2025-03-23',''])
    assert.throws(() => matches({...by, to}), /start and end/);
  for (const n of [30,90,365])
    assert.deepEqual(journalRange({period:String(n)}, today), {from:add(today, 1-n), to:today});
});
test('search and sort leave records and ascending cycle dates untouched', () => {
  const snapshot = state();
  const before = structuredClone(snapshot);
  matchingDates(snapshot, { q:'Walk' });
  matchingDates(snapshot, { oldest:true });
  assert.deepEqual(snapshot, before);
  const newData = structuredClone(data);
  newData.days['2025-03-20'].note = 'revised';
  assert.deepEqual(matchingDates({data:newData, today, stats:analyze(newData,today)}, {q:'Walk'}), []);
});
test('localized searches normalize digits and text and escape query and note markup', () => {
  try {
    setLocale('fa');
    useDates('fa');
    assert.deepEqual(matches({}, 'گرفتگي شکم'), ['2025-03-21','2025-03-20']);
    assert.deepEqual(matches({}, 'Headache'), ['2025-03-20','2025-03-19']);
    assert.deepEqual(matches({}, '۱۴۰۴'), ['2025-03-22','2025-03-21']);
    const view = (q) => journal({...state(), filters:{journal:{q}}});
    assert.match(view('Heavy'), /&lt;script&gt;/);
    assert.doesNotMatch(view('"><img src=x>'), /<img/);
    assert.match(view('"><img src=x>'), /&quot;&gt;&lt;img/);
  } finally {
    useDates();
    setLocale('en');
  }
});
