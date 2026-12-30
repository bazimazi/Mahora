import assert from 'node:assert/strict';
import test from 'node:test';
import { blank, add, analyze, setPeriod, validate, preservesAnalysis } from '../web/model.js';
import { journalChange, applyRevision, revisionView } from '../web/undo.js';
import { mergeEdits } from '../web/merge.js';
import { setLocale } from '../web/language.js';
import { useDates } from '../web/dates.js';

const date = '2025-03-21';
const day = n => add(date,n);
const journal = entry => ({...blank(), days:{[date]:entry}});
const redo = revision => ({...revision,redo:true});
const check = (before,after) => {
  const originals = structuredClone([before,after]);
  const revision = journalChange(before,after);
  const undone = applyRevision(after,revision);
  assert.deepEqual(undone,before);
  assert.deepEqual(applyRevision(undone,redo(revision)),after);
  assert.deepEqual([before,after],originals);
  return revision;
};

test('only changes that preserve the date index and cycle inputs can reuse analysis',()=>{
  const before=journal({flow:'Medium',pain:0});
  before.days[day(-28)]={flow:'Light'};
  before.days[day(-7)]={mood:'Low'};
  for (const [expected,edit] of [
    [true,j=>{j.days[date].note='Changed';j.days[day(-7)].symptoms=[];}],
    [true,j=>{j.days[date].pain=5;j.days[day(-7)].mood='Good';}],
    [false,j=>{delete j.days[day(-7)];}],
    [false,j=>{j.days[day(-3)]={impact:[]};}],
    [false,j=>{j.days[date].flow='Spotting';}],
    [false,j=>{j.days[day(-7)].context='Other change';}],
    [false,j=>{j.days[date].note='Changed';j.estimates=false;}],
    [false,j=>{j.usual=31;}],
    [false,j=>{delete j.days[day(-7)];j.days[day(-6)]={mood:'Low'};}],
  ]) {
    const after=structuredClone(before);
    edit(after);
    validate(after);
    assert.equal(preservesAnalysis(before,after,journalChange(before,after)),expected);
    if (expected) assert.deepEqual(analyze(after,date),analyze(before,date));
  }
  assert.equal(preservesAnalysis(before,before,undefined),false);
});

test('a removed period restores each measured intensity and leaves daily details in place',()=>{
  const before = blank();
  for (const [i,flow] of ['Light','Heavy','Heavy','Medium','Light'].entries())
    before.days[day(i-4)] = {flow, pain:i, note:'Do not display', symptoms:[]};
  const after = structuredClone(before);
  setPeriod(after,day(-4),date,date,true);
  const revision = check(before,after);
  assert.equal(revision.changes.length,5);
  assert.ok(revision.changes.every(c=>c.field==='flow'));
  assert.doesNotMatch(JSON.stringify(revision),/Do not display/);
  const review = revisionView(revision);
  assert.equal(review.match(/<li>/g).length,4);
  assert.match(review,/5 days will change/);
  assert.doesNotMatch(review,/Do not display/);
});

test('moving an entry or deleting its only observation can be reversed exactly',()=>{
  const before = journal({flow:'Heavy',pain:0,mood:'Low',symptoms:[],impact:[],note:'<img src=x>',context:'Other change'});
  const revision = check(before,blank());
  assert.equal(revision.changes.length,7);
  assert.match(revisionView(revision),/Restore note/);
  assert.match(revisionView(redo(revision)),/Remove note/);
  assert.doesNotMatch(revisionView(revision),/img src/);
  check(journal({note:''}),blank());
  check(journal({mood:'Good'}),journal({mood:'Great'}));
  check(before,{...blank(),days:{[day(-1)]:{...before.days[date]}}});
});

test('multi-period reversal includes usual length, preserves settings and recomputes estimates',()=>{
  const before = {...blank(),calendar:'fa',saturday:true,storage:'plain'};
  const after = structuredClone(before);
  for (const offset of [-56,-28,0]) setPeriod(after,day(offset),day(offset),date);
  after.usual = 31;
  assert.ok(analyze(after,date).window);
  const revision = check(before,after);
  assert.ok(revision.changes.some(c=>c.field==='usual'));
  assert.equal(analyze(applyRevision(after,revision),date).window,undefined);
  assert.equal(applyRevision(after,revision).storage,'plain');
  assert.match(revisionView(revision),/Usual cycle length/);
  check(before,{...before,usual:29});
});

test('reordering selections is a no-op and unrelated settings stay outside the recovery record',()=>{
  const source = journal({impact:['Sleep','Exercise'],symptoms:['Cramps','Bloating']});
  const after = journal({impact:['Exercise','Sleep'],symptoms:['Bloating','Cramps']});
  after.estimates = false;
  after.calendar = 'gb';
  assert.equal(journalChange(source,after),undefined);
});

test('stale fields reject an undo or redo before the original journal can be changed',()=>{
  const first = journal({flow:'Light',pain:0});
  const second = journal({flow:'Heavy',pain:8});
  const revision = journalChange(first,second);
  const latest = journal({flow:'Heavy',pain:5});
  assert.throws(()=>applyRevision(latest,revision),/journal changed/);
  assert.throws(()=>applyRevision(latest,redo(revision)),/journal changed/);
  assert.deepEqual(latest,journal({flow:'Heavy',pain:5}));
});

test('conflict resolution reverses to the actual last writer and retains their unrelated fields',()=>{
  const original = journal({flow:'Period',note:'Old'});
  const mine = journal({flow:'Heavy',note:'Old'});
  const concurrent = journal({flow:'Medium',note:'Private concurrent note',impact:['Sleep']});
  const {merged} = mergeEdits(original,mine,concurrent,{choices:['mine']});
  const revision = check(concurrent,merged);
  assert.deepEqual(revision.changes,[{date,field:'flow',before:'Medium',after:'Heavy'}]);
  assert.doesNotMatch(JSON.stringify(revision),/concurrent note/);
});

test('Persian review covers Nowruz, clear days and zero pain without note contents',()=>{
  const before = journal({symptoms:[],impact:[],pain:0,note:'Private before'});
  before.days[day(-1)] = {flow:'Spotting'};
  const after = journal({symptoms:['Cramps'],impact:['Sleep'],pain:6,note:'Private after'});
  after.days[day(-1)] = {flow:'Period'};
  const revision = check(before,after);
  setLocale('fa');
  useDates('fa');
  try {
    const html = revisionView(revision);
    for(const text of ['۱۴۰۳','۱۴۰۴','بدون اختلال','بدون علامت','۰ از ۱۰','جایگزینی یادداشت']) assert.ok(html.includes(text));
    assert.doesNotMatch(html,/Private|before|after/);
  } finally {setLocale('en');useDates();}
});

test('only changed fields are retained and arrays do not alias live data or other reversals',()=>{
  const before = journal({impact:[],pain:0});
  const after = journal({impact:['Sleep'],pain:0});
  const revision = journalChange(before,after);
  after.days[date].impact.push('Exercise');
  before.days[date].impact.push('Exercise');
  assert.deepEqual(revision.changes,[{date,field:'impact',before:[],after:['Sleep']}]);
  const undone = applyRevision(journal({impact:['Sleep'],pain:0}),revision);
  undone.days[date].impact.push('Work or school');
  assert.deepEqual(revision.changes[0].before,[]);
  assert.equal(validate(undone),undone);
});
