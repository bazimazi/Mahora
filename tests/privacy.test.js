import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, defaultTopics } from '../web/model.js';
import { makeKey, seal } from '../web/vault.js';
import { describeBackup, readBackup } from '../web/recovery.js';
import { visitSummary, summaryText, summaryPreview } from '../web/summary.js';

const from = '2026-01-01',
  today = '2026-01-31';

test('checking a backup compares actual answers and does not infer a match from dates alone',()=>{
  const local={...blank(),storage:'plain',days:{
    [from]:{pain:0,symptoms:[],impact:[],note:'PRIVATE'},
    [today]:{flow:'Spotting',symptoms:['Cramps','Fatigue']},
  }};
  const copy=structuredClone(local);
  delete copy.storage;
  copy.days[today].symptoms.reverse();
  copy.todayTopics=[...defaultTopics];
  const check=()=>describeBackup(copy,local).comparison;
  assert.equal(describeBackup(copy,null).comparison,null);
  assert.deepEqual(check(),{state:'match',affected:0,settings:[]});
  copy.days[today].mood='Good';
  assert.equal(check().state,'extra');
  for(const key of ['pain','symptoms','impact','note']){
    delete copy.days[from][key];
    assert.deepEqual(check(),{state:'risk',affected:1,settings:[]});
    copy.days[from][key]=local.days[from][key];
  }
  copy.days[from]={pain:1,note:'OTHER PRIVATE'};
  delete copy.days[today];
  assert.deepEqual(check(),{state:'risk',affected:2,settings:[]});
  assert.doesNotMatch(JSON.stringify(describeBackup(copy,local)),/PRIVATE/);
});

test('backup comparison identifies journal preferences, including periods-only and week start',()=>{
  const local={...blank(),saturday:true};
  const incoming={...blank(),usual:28,estimates:false,calendar:'fa',monday:true,todayTopics:[]};
  const result=describeBackup(incoming,local).comparison;
  assert.equal(result.state,'settings');
  assert.equal(result.affected,0);
  assert.deepEqual(result.settings,['Usual cycle length','Period estimates','Calendar format','First day of the week','Today shortcuts']);
  assert.equal(describeBackup(blank(),blank()).comparison.state,'match');
});
const journal = () => ({
  ...blank(),
  days: {
    '2025-12-31': { flow: 'Heavy', note: 'excluded' },
    '2026-01-01': { flow: 'Light', symptoms: ['Cramps'], pain: 0, note: '<script>alert()</script>' },
    '2026-01-02': { flow: 'Spotting', symptoms: ['Cramps', 'Fatigue'], mood: 'Good', pain: 5 },
    '2026-01-03': { note: 'private' },
    '2026-01-04': { mood: 'Great' },
    '2026-01-31': { flow: 'Period' },
  },
});
test('visit summaries exclude private categories and dates containing only omitted details', () => {
  const result = visitSummary(journal(), from, today, today, { flow: true, symptoms: true, pain: true });
  assert.deepEqual(
    result.rows.map((row) => row.date),
    [from, '2026-01-02', today],
  );
  for (const output of [summaryText(result), summaryPreview(result)]) {
    assert.doesNotMatch(output, /private|<script>|Great|Good|2025-12|Heavy/);
    assert.match(output, /Cramps \(2\)/);
    assert.match(output, /Pain 0\/10/);
    assert.match(output, /Period days logged: 2/);
    assert.match(output, /Spotting days logged: 1/);
  }
});
test('opted-in notes are escaped in preview and preserved in exported text', () => {
  const result = visitSummary(journal(), from, today, today, { notes: true });
  assert.equal(result.rows.length, 2);
  assert.match(summaryPreview(result), /&lt;script&gt;/);
  assert.doesNotMatch(summaryPreview(result), /<script>|spotting|Cramps/i);
  assert.match(summaryText(result), /<script>alert\(\)<\/script>/);
});
test('summary bounds are inclusive, no more than 366 days and never future', () => {
  assert.equal(visitSummary(journal(), today, today, today, { flow: true }).rows.length, 1);
  for (const [start, end] of [
    ['2024-01-01', today],
    [today, from],
    [from, '2026-02-01'],
    ['', today],
  ]) {
    assert.throws(() => visitSummary(journal(), start, end, today, {}));
  }
});
test('backup preview counts changed and removed day records without mutating local history', () => {
  const local = journal(),
    incoming = journal();
  const previous = structuredClone(local);
  incoming.days['2026-01-02'] = {
    mood: 'Good',
    pain: 5,
    symptoms: ['Fatigue', 'Cramps'],
    flow: 'Spotting',
  };
  delete incoming.days[from];
  incoming.days[today].flow = 'Light';
  incoming.days['2026-01-13'] = { mood: 'Low' };
  const { counts, total, changes } = describeBackup(incoming, local);
  assert.deepEqual(changes, { add:['2026-01-13'], replace:[today], remove:[from] });
  assert.deepEqual(counts, { add: 1, replace: 1, remove: 1 });
  assert.equal(total, 6);
  assert.deepEqual(local, previous);
  assert.equal(describeBackup(incoming, null).counts, null);
  assert.equal(describeBackup(incoming, null).changes, null);
});
test('full restore lists each affected date once in chronological order without exposing answers', () => {
  const local = { ...blank(), days:{
    '2026-01-03':{ note:'PRIVATE' }, '2026-01-02':{ pain:0 }, '2026-01-01':{ symptoms:[] },
  }};
  const empty = describeBackup(blank(),local);
  assert.deepEqual(empty.changes.remove,['2026-01-01','2026-01-02','2026-01-03']);
  assert.equal(empty.total,0);
  assert.doesNotMatch(JSON.stringify(empty),/PRIVATE|symptoms|pain/);
  assert.deepEqual(describeBackup(local,blank()).changes.add,empty.changes.remove);
  assert.deepEqual(describeBackup(local,local).counts,{add:0,replace:0,remove:0});
});
test('check authenticates encrypted backups and rejects unusable files before replacement', async () => {
  const password = 'synthetic backup passphrase';
  const vault = await seal(journal(), await makeKey(password));
  const file = new File([JSON.stringify(vault)], 'test.json');
  assert.deepEqual((await readBackup(file, password, today)).data, journal());
  await assert.rejects(readBackup(file, password, from), /future/);
  await assert.rejects(readBackup(file, 'wrong', today), /No records changed/);
  await assert.rejects(readBackup(new File(['{}'], 'bad.json'), password, today), /No records changed/);
  await assert.rejects(readBackup({ size: 10000001 }, password, today), /10 MB/);
});
