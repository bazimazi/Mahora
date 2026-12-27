import {test} from 'node:test';
import assert from 'node:assert/strict';
import {topicAnswers} from '../web/draft.js';
import {topicHistoryView} from '../web/past-answers.js';
import {useDates} from '../web/dates.js';
import {setLocale} from '../web/language.js';

const date='2025-03-21';
const days={
  '2025-03-22':{pain:8},
  '2025-03-21':{pain:3,note:'secret today'},
  '2025-03-20':{pain:0,mood:'Good',symptoms:['Headache','Cramps'],impact:[],flow:'Period',note:'secret yesterday'},
  '2025-03-19':{pain:2,symptoms:['Cramps','Headache'],impact:['Sleep'],context:'Other change'},
  '2025-03-18':{pain:0,symptoms:[],mood:'Good',flow:'Spotting'},
  '2025-03-14':{pain:4,mood:'Great',symptoms:['Bloating']},
  '2025-03-13':{pain:10,mood:'Awful'},
};
test('single-question history offers distinct past scores through seven days, including zero',()=>{
  const past=topicAnswers(days,date,'pain',3,3);
  assert.deepEqual(past.map(c=>c.value),[0,2,4]);
  assert.equal(past[0].source,'2025-03-20');
  assert.deepEqual(topicAnswers(days,date,'mood').map(c=>c.value),['Good','Great']);
  assert.deepEqual(topicAnswers(days,date,'flow').map(c=>c.value),['Period','Spotting']);
});
test('restoring the saved answer takes priority and the current draft is never offered',()=>{
  assert.deepEqual(topicAnswers(days,date,'pain',0,2),[
    {source:date,value:0,saved:true},{source:'2025-03-14',value:4,saved:false},
  ]);
  assert.deepEqual(topicAnswers({},date,'impact',[],undefined),[{source:date,value:[],saved:true}]);
  assert.deepEqual(topicAnswers({},date,'pain',0,0),[]);
});
test('a set of symptoms is one answer regardless of order, empty sets remain explicit',()=>{
  const before=structuredClone(days);
  const symptoms=topicAnswers(days,date,'symptoms');
  assert.deepEqual(symptoms.map(c=>c.value),[['Headache','Cramps'],[],['Bloating']]);
  assert.equal(symptoms[0].source,'2025-03-20');
  assert.deepEqual(topicAnswers(days,date,'impact').map(c=>c.value),[[],['Sleep']]);
  assert.deepEqual(topicAnswers(days,date,'symptoms',[],['Cramps','Headache']).map(c=>c.value),[[],['Bloating']]);
  assert.deepEqual(days,before);
});
test('history excludes text, cycle changes and unsupported fields, even when previously saved',()=>{
  for (const field of ['note','notes','context','constructor','other',null])
    assert.deepEqual(topicAnswers(days,date,field,'private'),[]);
  assert.deepEqual(topicAnswers(days,'2025-02-29','pain',4),[]);
  assert.deepEqual(topicAnswers({'1899-12-31':{mood:'Great'}},'1900-01-01','mood'),[]);
});
test('history markup includes only the active answer and uses the selected calendar',()=>{
  const editor={simpleSection:'pain',entryDate:date,calendarState:{data:{days}},initialEntry:{pain:3},
    elements:{note:{value:'not for review'},context:{value:'Other change'}},querySelectorAll:()=>[]};
  const en=topicHistoryView(editor);
  assert.match(en,/Saved answer/);
  assert.match(en,/0 \/ 10/);
  assert.doesNotMatch(en,/secret|not for review|Other change|Headache|Bloating|2025-03-13/);
  try {
    setLocale('fa');
    useDates('fa');
    const fa=topicHistoryView(editor);
    assert.match(fa,/۱۴۰۴/);
    assert.match(fa,/۱۴۰۳/);
    assert.match(fa,/۰ \/ ۱۰/);
    assert.doesNotMatch(fa,/Saved answer|Previous 7 days|Pain level/);
  } finally {setLocale('en');useDates('us');}
});
