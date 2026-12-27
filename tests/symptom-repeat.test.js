import test from 'node:test';
import assert from 'node:assert/strict';
import { add } from '../web/model.js';
import { repeatableSymptoms, recentSymptoms } from '../web/symptom-picker.js';

test('repeat lists just missing symptoms from the last answered day in picker order', () => {
  const days = {
    '2024-02-27': {symptoms:['Acne']},
    '2024-02-28': {symptoms:['Fatigue','Bloating','Cramps'],note:'PRIVATE',context:'Other change'},
    '2024-02-29': {mood:'Low',pain:4},
    '2024-03-01': {symptoms:['Headache']},
    '2024-03-02': {symptoms:['Nausea']}
  };
  const initial=structuredClone(days);
  const draft=['Headache','Bloating'];
  assert.deepEqual(repeatableSymptoms(days,'2024-03-01',draft),{
    source:'2024-02-28', missing:['Cramps','Fatigue']
  });
  assert.deepEqual(days,initial);
  assert.deepEqual(draft,['Headache','Bloating']);
});

test('explicit symptom-free answers stop a repeat without hiding earlier individual choices', () => {
  const days={'2025-03-19':{symptoms:['Cramps']},'2025-03-20':{symptoms:[]}};
  assert.equal(repeatableSymptoms(days,'2025-03-21'),null);
  assert.deepEqual(recentSymptoms(days,'2025-03-21'),['Cramps']);
  assert.equal(repeatableSymptoms(days,'2025-03-20',[]),null);
  assert.deepEqual(repeatableSymptoms(days,'2025-03-20'),{source:'2025-03-19',missing:['Cramps']});
});

test('a fully selected recent answer never falls back to an older combination', () => {
  const days={'2026-01-01':{symptoms:['Acne']},'2026-01-02':{symptoms:['Cramps','Fatigue']}};
  assert.equal(repeatableSymptoms(days,'2026-01-03',['Fatigue','Bloating','Cramps']),null);
});

test('repeat is limited to seven earlier calendar days and the supported date range', () => {
  for (const date of ['2024-03-05','2026-01-02','2025-03-21']) {
    const source=add(date,-7);
    const days={[add(date,-8)]:{symptoms:['Nausea']},[date]:{symptoms:['Acne']}};
    assert.equal(repeatableSymptoms(days,date),null);
    days[source]={symptoms:['Backache']};
    assert.deepEqual(repeatableSymptoms(days,date),{source,missing:['Backache']});
  }
  assert.equal(repeatableSymptoms({'1899-12-31':{symptoms:['Acne']}},'1900-01-01'),null);
});
