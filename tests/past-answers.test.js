import test from 'node:test';
import assert from 'node:assert/strict';
import { earlierDays, pastChoices, chosenAnswers } from '../web/past-answers.js';

const target = '2024-03-01';
const source = '2024-02-29';
const days = {
  [source]: { flow:'Light', mood:'Great', pain:0, symptoms:['Cramps','Bloating'], impact:[], note:'PRIVATE', context:'Other change' },
  '2024-02-28': {note:'NEVER', context:'Other change'},
  '2024-02-23': {symptoms:[]},
  '2024-02-22': {pain:3},
  [target]: {pain:2},
  '2024-03-02': {pain:1},
};

test('prior week includes leap day, skips notes-only days and stops at the supported minimum',()=>{
  const week = earlierDays(days,target);
  assert.equal(week.length,7);
  assert.deepEqual(week.filter(d=>d.available).map(d=>d.date),['2024-02-23',source]);
  assert.deepEqual(earlierDays(days,'1900-01-01'),[]);
  assert.equal(earlierDays(days,'1900-01-02').length,1);
});

test('zero, negative answers and individual symptoms stay distinct from omitted answers',()=>{
  const select = (...ids)=>chosenAnswers(days,target,source,{},{},ids);
  assert.deepEqual(select(),{});
  assert.deepEqual(select('pain-0','symptoms-1','impact-0'),{pain:0,symptoms:['Bloating'],impact:[]});
  assert.deepEqual(select('symptoms-1','symptoms-0','symptoms-1'),{symptoms:['Cramps','Bloating']});
  assert.deepEqual(chosenAnswers(days,target,'2024-02-23',{},{},['symptoms-0']),{symptoms:[]});
  assert.deepEqual(select('flow-0','mood-0'),{flow:'Light',mood:'Great'});
});

test('existing answers, deliberate clears and in-progress changes cannot be overwritten',()=>{
  const draft = {pain:0,symptoms:[],mood:'Low'};
  const initial = {flow:'Spotting',impact:['Sleep']};
  const items = pastChoices(days[source],draft,initial);
  assert.ok(items.every(item=>item.locked));
  assert.deepEqual(chosenAnswers(days,target,source,draft,initial,items.map(x=>x.id)),{});
});

test('no text, cycle events or unknown fields can enter the picker or draft',()=>{
  const items = pastChoices({...days[source],extra:'SENSITIVE'},{});
  assert.doesNotMatch(JSON.stringify(items),/SENSITIVE|PRIVATE|Other change/);
  assert.deepEqual(chosenAnswers(days,target,source,{},{},['extra-0','note-0','context-0','flow-7']),{});
  for (const date of ['2024-02-22',target,'2024-03-02','1900-01-01']) {
    assert.deepEqual(chosenAnswers(days,target,date,{},{},['pain-0']),{});
  }
});
