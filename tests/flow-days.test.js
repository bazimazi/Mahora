import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, add, analyze, validate } from '../web/model.js';
import { flowDates, chooseAmount, flowDaysView } from '../web/flow-days.js';
import { planPeriods, periodReview } from '../web/history.js';
import { applyChanges } from '../web/periods.js';
import { setLocale } from '../web/language.js';
import { useDates } from '../web/dates.js';

const today = '2024-03-03';
const d = n => add(today,n);
const row = (a,b) => ({start:d(a),end:d(b)});

test('date bounds include leap day and cap previews at 366 observed days',()=>{
  assert.deepEqual(flowDates(d(-4),d(-2),today),['2024-02-28','2024-02-29','2024-03-01']);
  assert.equal(flowDates(d(-365),today,today).length,366);
  for(const [a,b] of [['',today],[d(-366),today],[today,d(-1)],['1900-01-00',today],[d(-1),d(1)]])
    assert.deepEqual(flowDates(a,b,today),[]);
});

test('choices stay on calendar dates, a second tap leaves flow unspecified, and unchanged amounts are not edits',()=>{
  const data = blank(), edits = new Map();
  data.days[d(-4)] = {flow:'Heavy',pain:0,note:'PRIVATE'};
  data.days[d(-3)] = {flow:'Light',mood:'Low'};
  const snapshot = structuredClone(data);
  chooseAmount(data.days,edits,d(-4),'Medium');
  chooseAmount(data.days,edits,d(-4),'Heavy');
  assert.equal(edits.size,0);
  chooseAmount(data.days,edits,d(-4),'Heavy');
  assert.equal(edits.get(d(-4)),'Period');
  chooseAmount(data.days,edits,d(-1),'Light');
  chooseAmount(data.days,edits,d(-1),'Light');
  assert.ok(!edits.has(d(-1)));
  chooseAmount(data.days,edits,d(-2),'Very heavy');
  const short = planPeriods(data,[row(-3,-1)],today,undefined,edits);
  assert.deepEqual(short.changes.map(c=>[c.date,c.after]),[[d(-2),'Very heavy'],[d(-1),'Period']]);
  assert.equal(short.kept,1);
  assert.equal(short.joined,true);
  assert.deepEqual(data,snapshot);
  const expanded = planPeriods(data,[row(-4,-1)],today,row(-4,-3),edits);
  assert.ok(expanded.replacing);
  assert.match(periodReview(expanded),/reviewed the flow/);
  assert.doesNotMatch(periodReview(expanded),/PRIVATE|Replace the listed spotting/);
  assert.deepEqual(data,snapshot);
  applyChanges(data,expanded.changes);
  validate(data);
  assert.deepEqual(data.days[d(-4)],{flow:'Period',pain:0,note:'PRIVATE'});
  assert.deepEqual(data.days[d(-3)],snapshot.days[d(-3)]);
  assert.equal(analyze(data,today).periods.length,1);
});

test('a trimmed original day cannot be resurrected by a hidden choice',()=>{
  const data = blank();
  for(let n=-5;n<=0;n++) data.days[d(n)] = {flow:'Medium',symptoms:[]};
  const edits = new Map([[d(-5),'Very heavy'],[today,'Light'],[d(-3),'Heavy']]);
  const plan = planPeriods(data,[row(-4,-1)],today,row(-5,0),edits);
  assert.ok(plan.replacing && plan.removing);
  applyChanges(data,plan.changes);
  assert.deepEqual(data.days[today],{symptoms:[]});
  assert.deepEqual(data.days[d(-5)],{symptoms:[]});
  assert.deepEqual(data.days[d(-3)],{symptoms:[],flow:'Heavy'});
  assert.equal(analyze(data,today).periods[0].length,4);
});

test('spotting requires a review, invalid amounts are refused and the Persian preview spans Nowruz',()=>{
  const data = blank();
  data.days[today]={flow:'Spotting',impact:[],note:'PRIVATE'};
  const plan = planPeriods(data,[row(0,0)],today,undefined,new Map([[today,'Medium']]));
  assert.equal(plan.replacing,true);
  assert.match(periodReview(plan),/Replace the listed spotting/);
  assert.doesNotMatch(periodReview(plan),/PRIVATE/);
  for (const flow of ['Spotting','',null,'Unknown']) {
    assert.throws(()=>planPeriods(data,[row(0,0)],today,undefined,new Map([[today,flow]])),/amount/);
    assert.throws(()=>chooseAmount(data.days,new Map(),today,flow),/amount/);
  }
  setLocale('fa');
  useDates('fa');
  try {
    const view = flowDaysView(['2025-03-20','2025-03-21']);
    assert.match(view,/۱۴۰۳/);
    assert.match(view,/۱۴۰۴/);
    assert.match(view,/خیلی زیاد/);
  } finally {setLocale('en');useDates('us');}
});
