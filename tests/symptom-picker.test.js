import {test} from 'node:test';
import assert from 'node:assert/strict';
import {add, symptoms} from '../web/model.js';
import {setLocale,t} from '../web/language.js';
import {matchingSymptoms, recentSymptoms, pickerView} from '../web/symptom-picker.js';

test('recent symptoms cover exactly the prior 30 days, deduplicate and keep the usual order',()=>{
  for (const date of ['2024-03-01','2026-03-21','2025-01-01']) {
    const days = {
      [add(date,-31)]:{symptoms:['Cravings']},
      [add(date,-30)]:{symptoms:['Insomnia','Headache']},
      [add(date,-4)]:{symptoms:[]},
      [add(date,-3)]:{note:'PRIVATE Acne'},
      [add(date,-1)]:{symptoms:['Headache','Cramps']},
      [date]:{symptoms:['Anxiety']},
      [add(date,1)]:{symptoms:['Nausea']},
    };
    const before = structuredClone(days);
    assert.deepEqual(recentSymptoms(days,date),['Cramps','Headache','Insomnia']);
    assert.deepEqual(days,before);
  }
  assert.deepEqual(recentSymptoms({'1899-12-31':{symptoms:['Cramps']}},'1900-01-01'),[]);
});

test('both languages, normal spelling variants and everyday search terms find the saved labels',()=>{
  try {
    setLocale('fa');
    assert.deepEqual(matchingSymptoms(''),symptoms);
    for(const name of symptoms) {
      assert.ok(matchingSymptoms(name).includes(name));
      assert.ok(matchingSymptoms(t(name)).includes(name),name);
    }
    for (const [q,label] of [['head','Headache'],[' Tired ','Fatigue'],['Back-pain','Backache'],
      ['diarrhoea','Diarrhea'],['درد پستان','Tender breasts'],
      ['دل‌پيچه','Cramps'],['بِي حالي','Fatigue'],['درد كمر','Backache']])
      assert.deepEqual(matchingSymptoms(q),[label],q);
    assert.deepEqual(matchingSymptoms('<script>'),[]);
    assert.match(pickerView(),/اخیر/);
    assert.doesNotMatch(pickerView(),/Recent|Selected|Filter symptoms/);
  } finally {setLocale('en');}
});

test('opening the picker offers all choices and reveals no prior answers',()=>{
  const html = pickerView();
  assert.match(html,/value="all" aria-current="true"/);
  assert.doesNotMatch(html,/aria-pressed|name="symptoms"|Headache|Fatigue/);
});
