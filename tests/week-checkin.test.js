import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,add} from '../web/model.js';
import {weekRows,weekChanges,applyWeek} from '../web/week-checkin.js';
import {mergeEdits} from '../web/merge.js';
import {toggleObservation} from '../web/week-grid.js';

const toggleSymptom=(row,name)=>toggleObservation(row,'symptoms',name);
const toggleActivity=(row,name)=>toggleObservation(row,'impact',name);

const start='2024-02-26', today=add(start,6);
test('a week keeps recorded zero distinct from a missing score and excludes private fields',()=>{
  const rows=weekRows({[start]:{pain:0,note:'PRIVATE',symptoms:['Headache'],context:'Other change'}},start,today);
  assert.equal(rows[3].date,'2024-02-29');
  assert.equal(rows.length,7);
  assert.doesNotMatch(JSON.stringify(rows),/PRIVATE|Headache|Other change/);
  assert.equal(rows[0].saved.pain,0);
  assert.equal(rows[1].saved.pain,undefined);
  assert.deepEqual(weekChanges(rows,today),[]);
  assert.throws(()=>weekRows({},'1899-12-31',today));
  assert.throws(()=>weekRows({},add(start,1),today));
});
test('a weekly edit fills gaps only and never writes an unanswered day',()=>{
  const data=blank();
  data.days[start]={mood:'Good',flow:'Light',note:'PRIVATE',impact:[],symptoms:['Cramps']};
  const rows=weekRows(data.days,start,today);
  rows[0].draft={pain:0};
  rows[2].draft={mood:'Great',pain:10,note:'ignored'};
  applyWeek(data,rows,today);
  assert.deepEqual(data.days,{[start]:{mood:'Good',flow:'Light',note:'PRIVATE',impact:[],symptoms:['Cramps'],pain:0},
    [add(start,2)]:{mood:'Great',pain:10}});
});
test('invalid answers, time rollback and collisions fail before any record changes',()=>{
  const data=blank();
  data.days[today]={pain:0};
  const rows=weekRows(data.days,start,today);
  rows[0].draft={pain:7};
  for (const draft of [{pain:2},{mood:'other'}]) {
    rows[6].draft=draft;
    assert.throws(()=>applyWeek(data,rows,today));
  }
  rows[6].draft={mood:'Okay'};
  assert.throws(()=>applyWeek(data,rows,add(today,-1)));
  for (const score of [-1,11,3.5,'3']) {
    rows[2].draft.pain=score;
    assert.throws(()=>applyWeek(data,rows,today));
  }
  assert.deepEqual(data.days,{[today]:{pain:0}});
});
test('several dates can share a symptom without sharing any other choice',()=>{
  const rows=weekRows({},start,today);
  toggleSymptom(rows[0],'Headache');
  toggleSymptom(rows[0],'Cramps');
  toggleSymptom(rows[1],'Cramps');
  toggleSymptom(rows[2],'No symptoms');
  toggleSymptom(rows[3],'Bloating');
  toggleSymptom(rows[3],'Bloating');
  assert.deepEqual(weekChanges(rows,today),[
    {date:start,updates:{symptoms:['Cramps','Headache']}},
    {date:add(start,1),updates:{symptoms:['Cramps']}},
    {date:add(start,2),updates:{symptoms:[]}},
  ]);
});

test('undoing no symptoms restores only that day until a new choice replaces it',()=>{
  const [a,b]=weekRows({},start,today);
  for (const row of [a,b]) {
    toggleSymptom(row,'Acne');
    toggleSymptom(row,'No symptoms');
  }
  toggleSymptom(a,'No symptoms');
  assert.deepEqual(a.draft.symptoms,['Acne']);
  assert.deepEqual(b.draft.symptoms,[]);
  toggleSymptom(b,'Fatigue');
  toggleSymptom(b,'No symptoms');
  toggleSymptom(b,'No symptoms');
  assert.deepEqual(b.draft.symptoms,['Fatigue']);
  toggleSymptom(b,'Fatigue');
  assert.deepEqual(b.draft,{});
});

test('a saved empty list locks the symptom field while still allowing mood',()=>{
  const data=blank();
  data.days[start]={symptoms:[],note:'PRIVATE'};
  const rows=weekRows(data.days,start,today);
  assert.equal(rows[0].saved.symptoms,0);
  toggleSymptom(rows[0],'Nausea');
  rows[0].draft.mood='Low';
  applyWeek(data,rows,today);
  assert.deepEqual(data.days[start],{mood:'Low',symptoms:[],note:'PRIVATE'});
});

test('invalid, repeated or overlapping symptom choices stop the whole save',()=>{
  const rows=weekRows({},start,today);
  rows[0].draft.pain=0;
  for (const value of ['Cramps',['Other'],['Acne','Acne'],[false]]) {
    rows[1].draft.symptoms=value;
    assert.throws(()=>weekChanges(rows,today));
  }
  rows[1].draft.symptoms=['Cramps'];
  const data=blank();
  data.days[add(start,1)]={symptoms:[]};
  assert.throws(()=>applyWeek(data,rows,today));
  assert.equal(data.days[start],undefined);
});

test('activity and symptom drafts restore independently and blanks never become a recorded zero',()=>{
  const rows=weekRows({},start,today);
  const [a,b,c]=rows;
  toggleActivity(a,'Sleep');
  toggleActivity(a,'Work or school');
  toggleSymptom(a,'Headache');
  toggleActivity(a,'No disruption');
  toggleSymptom(a,'No symptoms');
  assert.deepEqual(a.draft,{impact:[],symptoms:[]});
  toggleActivity(a,'No disruption');
  assert.deepEqual(a.draft,{impact:['Work or school','Sleep'],symptoms:[]});
  toggleSymptom(a,'No symptoms');
  toggleActivity(b,'No disruption');
  toggleActivity(c,'Sleep');
  toggleActivity(c,'Sleep');
  toggleActivity(c,'No disruption');
  toggleActivity(c,'No disruption');
  const data=blank();
  applyWeek(data,rows,today);
  a.draft.impact.length=0;
  assert.deepEqual(data.days,{[start]:{impact:['Work or school','Sleep'],symptoms:['Headache']},
    [add(start,1)]:{impact:[]}});
});

test('saved activity counts protect individual fields and hide names even when filling other gaps',()=>{
  const data=blank();
  data.days[start]={impact:[],note:'PRIVATE'};
  data.days[today]={impact:['Exercise','Sleep']};
  const rows=weekRows(data.days,start,today);
  assert.doesNotMatch(JSON.stringify(rows),/Exercise|Sleep|PRIVATE/);
  assert.equal(rows[0].saved.impact,0);
  assert.equal(rows[6].saved.impact,2);
  toggleActivity(rows[0],'Sleep');
  toggleActivity(rows[6],'No disruption');
  toggleSymptom(rows[0],'Headache');
  applyWeek(data,rows,today);
  assert.deepEqual(data.days[start],{impact:[],note:'PRIVATE',symptoms:['Headache']});
  assert.deepEqual(data.days[today],{impact:['Exercise','Sleep']});
});

test('invalid or overlapping activities reject the week before any dates are written',()=>{
  const rows=weekRows({},start,today);
  rows[0].draft.pain=0;
  const data=blank();
  for (const value of ['Sleep',['Cramps'],['Sleep','Sleep'],['No disruption'],[null]]) {
    rows[6].draft.impact=value;
    assert.throws(()=>applyWeek(data,rows,today));
  }
  rows[6].draft.impact=['Sleep'];
  data.days[today]={impact:[]};
  assert.throws(()=>applyWeek(data,rows,today));
  assert.deepEqual(data.days,{[today]:{impact:[]}});
});

test('simultaneous answers use the existing conflict review for just that date and field',()=>{
  const base=blank(),mine=blank(),other=blank();
  const rows=weekRows({},start,today);
  rows[0].draft={pain:0,mood:'Okay'};
  rows[6].draft={mood:'Low'};
  applyWeek(mine,rows,today);
  other.days[start]={pain:6,note:'PRIVATE'};
  const result=mergeEdits(base,mine,other);
  assert.equal(result.resolved,false);
  assert.deepEqual(result.conflicts,[{date:start,field:'pain',mine:0,theirs:6}]);
  assert.deepEqual(result.merged.days[start],{pain:6,mood:'Okay',note:'PRIVATE'});
  assert.equal(result.merged.days[today].mood,'Low');
});
