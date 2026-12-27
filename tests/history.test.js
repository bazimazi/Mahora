import test from 'node:test';
import assert from 'node:assert/strict';
import {add,analyze,blank,validate,revisePeriod} from '../web/model.js';
import {planPeriods,periodReview} from '../web/history.js';
import {applyChanges} from '../web/periods.js';
import {mergeEdits} from '../web/merge.js';
import {setLocale} from '../web/language.js';
import {useDates} from '../web/dates.js';

const today = '2026-01-02';
const d = n => add(today,n);
const row = (a,b = a) => ({start:d(a),end:d(b)});
const apply = (data,plan) => {
  const next = structuredClone(data);
  applyChanges(next,plan.changes);
  return validate(next);
};

test('out-of-order dates, repeats and overlaps use unique days and preserve an active period',()=>{
  const data = blank();
  data.days[today] = {flow:'Heavy',mood:'Okay',note:'Private note',impact:['Sleep']};
  data.days[d(-30)] = {flow:'Medium',pain:4};
  const original = structuredClone(data);
  const plan = planPeriods(data,[row(-30,-28),row(-60),row(-31,-29),row(-60)],today);
  assert.deepEqual(plan.periods,[{...row(-60),length:1},{...row(-31,-28),length:4}]);
  assert.equal(plan.kept,1);
  assert.equal(plan.joined,true);
  assert.equal(plan.changes.length,4);
  assert.equal(plan.replacing,false);
  assert.deepEqual(data,original);
  const next = apply(data,plan);
  for(const date of Object.keys(data.days)) assert.deepEqual(next.days[date],data.days[date]);
  assert.equal(analyze(next,today).periods.length,3);
  assert.deepEqual(planPeriods(next,plan.periods,today).changes,[]);
});

test('one requested day can connect two existing periods and replace only their spotting gap',()=>{
  const data = blank();
  for(const n of [-5,-4,-2,-1]) data.days[d(n)] = {flow:'Light'};
  data.days[d(-3)] = {flow:'Spotting',symptoms:[],pain:0,context:'Other change',note:'Private note'};
  const plan = planPeriods(data,[row(-3)],today);
  assert.equal(plan.joined,true);
  assert.equal(plan.replacing,true);
  assert.equal(plan.removing,false);
  assert.deepEqual(plan.periods,[{...row(-5,-1),length:5}]);
  assert.deepEqual(plan.changes,[{date:d(-3),before:'Spotting',after:'Period'}]);
  assert.deepEqual(apply(data,plan).days[d(-3)],{...data.days[d(-3)],flow:'Period'});
  const view = periodReview(plan);
  assert.match(view,/Spotting/);
  assert.match(view,/confirmFlow/);
  assert.doesNotMatch(view,/Private note|Other change|Pain/);
});

test('an edit distinguishes the old period from retained flow and newly entered dates',()=>{
  const data = blank();
  data.days[d(-4)] = {flow:'Heavy',pain:5,impact:[]};
  data.days[d(-3)] = {flow:'Medium'};
  data.days[d(-2)] = {flow:'Spotting',mood:'Great'};
  const prior = analyze(data,today).last;
  const plan = planPeriods(data,[row(-3,-1)],today,prior);
  assert.deepEqual(plan.changes,[
    {date:d(-4),before:'Heavy',after:undefined},
    {date:d(-2),before:'Spotting',after:'Period'},
    {date:d(-1),before:undefined,after:'Period'},
  ]);
  assert.equal(plan.kept,1);
  assert.ok(plan.removing && plan.replacing);
  const next = apply(data,plan);
  assert.deepEqual(next.days[d(-4)],{pain:5,impact:[]});
  assert.equal(next.days[d(-3)].flow,'Medium');
  assert.equal(next.days[d(-2)].mood,'Great');
  assert.deepEqual(analyze(next,today).periods,plan.periods);
});

test('bad rows cannot partially update a journal or bypass existing range limits',()=>{
  const data = blank();
  for(const bad of [row(-2,-3),row(1),row(-366,0),{start:'2025-02-29'},{start:''},{start:d(-5),end:''}])
    assert.throws(()=>planPeriods(data,[row(-30),bad],today));
  assert.throws(()=>planPeriods(data,[],today));
  assert.throws(()=>planPeriods(data,[row(-30),row(-60)],today,row(0)));
  assert.deepEqual(data,blank());
  assert.equal(planPeriods(data,[row(-365,0)],today).changes.length,366);
  const first = planPeriods(data,[{start:'1900-01-01'}],today);
  assert.equal(first.periods[0].length,1);
});

test('a concurrent intensity goes to conflict review and unrelated changes survive',()=>{
  const base = blank();
  const draft = apply(base,planPeriods(base,[row(-56),row(-28)],today));
  const other = blank();
  other.days[d(-28)] = {flow:'Spotting',note:'Keep'};
  other.days[d(-56)] = {pain:2};
  const pending = mergeEdits(base,draft,other);
  assert.equal(pending.resolved,false);
  assert.deepEqual(pending.conflicts.map(c=>c.field),['flow']);
  const merged = mergeEdits(base,draft,other,{choices:['saved']}).merged;
  assert.deepEqual(merged.days[d(-28)],other.days[d(-28)]);
  assert.deepEqual(merged.days[d(-56)],{flow:'Period',pain:2});
});

test('leap-day and Solar Hijri ranges include the correct dates without introducing other fields',()=>{
  const data = blank();
  const plan = planPeriods(data,[{start:'2024-02-28',end:'2024-03-01'},
    {start:'2025-03-20',end:'2025-03-21'}],today);
  assert.deepEqual(plan.periods.map(p=>p.length),[3,2]);
  assert.equal(plan.changes[1].date,'2024-02-29');
  setLocale('fa');
  useDates('fa');
  try {
    assert.match(periodReview(plan),/۱۴۰۳/);
    assert.match(periodReview(plan),/۱۴۰۴/);
  } finally {setLocale('en');useDates();}
});

test('preview and save match the original range editor over overlapping and disjoint corrections',()=>{
  const data = blank();
  for (const n of [-12,-11,-7,-6,-5,-2]) data.days[d(n)] = {flow:'Very heavy',note:'Keep'};
  data.days[d(-4)] = {flow:'Spotting',symptoms:['Cramps']};
  const prior = analyze(data,today).periods[1];
  for(let a=-14;a<=0;a++) for(let b=a;b<=0;b++) {
    const expected = structuredClone(data);
    revisePeriod(expected,prior,d(a),d(b),today);
    const plan = planPeriods(data,[row(a,b)],today,prior);
    assert.deepEqual(apply(data,plan),expected);
    assert.deepEqual(plan.periods,analyze(expected,today).periods.filter(p=>p.start<=d(b)&&p.end>=d(a)));
  }
});
