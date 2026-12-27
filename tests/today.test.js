import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quickLog, todayCheckin } from '../web/today.js';
import { setLocale } from '../web/language.js';
import { symptoms } from '../web/model.js';

test('Today distinguishes unanswered fields from explicit negative answers and zero pain', () => {
  const blank = todayCheckin({},false);
  assert.match(blank,/Add symptoms/);
  assert.match(blank,/Add pain/);
  assert.doesNotMatch(blank,/No symptoms|0\/10/);
  const none = todayCheckin({symptoms:[],pain:0},false);
  assert.match(none,/No symptoms/);
  assert.match(none,/0\/10/);
  assert.match(quickLog({impact:[]},false),/No disruption/);
  assert.doesNotMatch(quickLog({},false),/No disruption/);
});

test('Today shows symptom counts and saved fields without copying private details', () => {
  const day = {mood:'Good',flow:'Light',symptoms,impact:['Sleep'],context:'Pregnancy',note:'PRIVATE'};
  const home = todayCheckin(day,false) + quickLog(day,false);
  assert.match(home,new RegExp(symptoms.length+' symptoms'));
  assert.match(home,/Light flow/);
  assert.match(home,/Note saved/);
  assert.match(home,/Impact logged/);
  assert.match(home,/class="savedMood"/);
  assert.doesNotMatch(home,/Cramps|Sleep|Pregnancy|PRIVATE/);
  assert.match(todayCheckin({symptoms:['Headache']},false),/>1 symptom</);
  assert.equal((home.match(/data-do="pain"/g)||[]).length,1);
});

test('Persian Today localizes counts, pain and flow independently of calendar choice', () => {
  setLocale('fa');
  try {
    const home = todayCheckin({pain:10,symptoms:['Cramps','Headache']},false) + quickLog({flow:'Medium'},false);
    assert.match(home,/۲ علامت/);
    assert.match(home,/۱۰\/۱۰/);
    assert.match(home,/خون‌ریزی متوسط/);
    assert.doesNotMatch(home,/Medium|Headache|Cramps/);
  } finally { setLocale('en'); }
});
