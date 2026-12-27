import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayReading, advanceDate } from '../web/entry-readings.js';
import { setLocale } from '../web/language.js';
import { flows, moods } from '../web/model.js';

test('a saved zero or explicit empty list has its own reading, separate from a skipped question',()=>{
  for (const step of ['pain','symptoms','impact']) {
    assert.equal(dayReading(step,{}).kind,'missing');
    const zero = dayReading(step,{[step]:step === 'pain' ? 0 : []});
    assert.equal(zero.kind,'zero');
    assert.equal(zero.mark,'0');
  }
  assert.equal(dayReading('pain',{pain:10}).label,'10 / 10');
  assert.equal(dayReading('symptoms',{symptoms:['Headache','Cramps']}).mark,'2');
  assert.equal(dayReading('impact',{impact:['Sleep']}).mark,'1');
});

test('guided calendar shows the selected measure only and keeps notes and cycle context private',()=>{
  const day = {note:'PRIVATE',context:'Pregnancy',symptoms:['Acne'],impact:['Sleep'],pain:4};
  for (const step of ['pain','flow','mood','notes','impact','symptoms'])
    assert.doesNotMatch(JSON.stringify(dayReading(step,day,'week')),/PRIVATE|Pregnancy|Acne|Sleep/);
  assert.equal(dayReading('notes',day).kind,'noted');
  assert.equal(dayReading('notes',{context:'Pregnancy'}).kind,'missing');
  for(const flow of flows) {
    const reading = dayReading('flow',{flow},'week');
    assert.match(reading.mark,/entryDrop/);
    assert.equal(reading.label,flow==='Period'?'Unspecified flow':flow);
  }
  for(const mood of moods) assert.match(dayReading('mood',{mood},'month').mark,/fmonth/);
});

test('guided readings use localized scores and descriptions',()=>{
  setLocale('fa');
  try {
    assert.equal(dayReading('pain',{pain:10}).mark,'۱۰');
    assert.equal(dayReading('symptoms',{symptoms:[]}).label,'بدون علامت');
    assert.equal(dayReading('notes',{note:'PRIVATE'}).label,'دارای یادداشت');
    assert.equal(dayReading('impact',{}).label,'ثبت نشده');
  } finally {setLocale('en');}
});

test('only one answered, changed, visible question offers a save on the way to the following day',()=>{
  const next=(step,draft,initial={},date='2024-02-28')=>advanceDate(step,date,'2024-03-01',initial,draft);
  for (const [step,value] of Object.entries({pain:0,mood:'Good',flow:'Period',symptoms:[],impact:[],notes:'PRIVATE'})) {
    const field = step==='notes' ? 'note' : step;
    const draft = {[field]:value};
    assert.equal(next(step,draft),'2024-02-29');
    assert.equal(next(step,draft,{},'2024-02-29'),'2024-03-01');
    assert.equal(next(step,draft,{},'2024-03-01'),undefined);
    assert.equal(next(step,draft,{},'2024-03-02'),undefined);
    assert.equal(next(step,draft,draft),undefined);
    assert.equal(next(step,{},draft),undefined);
    assert.equal(next(step,{...draft,context:'Pregnancy'}),undefined);
    assert.equal(next(null,draft),undefined);
  }
  assert.equal(next('pain',{pain:4,mood:'Good'},{pain:4}),undefined);
  assert.equal(next('notes',{context:'Pregnancy'}),undefined);
  assert.equal(next('symptoms',{symptoms:['Acne','Fatigue']},{symptoms:['Fatigue','Acne']}),undefined);
});
