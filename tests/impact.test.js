import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, validate, setDay, analyze, add, revisePeriod } from '../web/model.js';
import { impactStats, impactView } from '../web/impact.js';
import { compareCycles } from '../web/comparison.js';
import { yearHistory } from '../web/year.js';
import { matchingDates } from '../web/journal.js';
import { visitSummary, summaryText } from '../web/summary.js';
import { mergeEdits } from '../web/merge.js';
import { importPlan, importDetails } from '../web/transfer.js';
import { describeBackup } from '../web/recovery.js';
import { setLocale } from '../web/language.js';
import { makeKey, seal, openVault } from '../web/vault.js';

const today = '2026-06-01';
const key = (n) => add(today, n);
const journal = (entry) => ({...blank(), days:{[today]:entry}});
function sample() {
  const data = journal({impact:['Sleep','Work or school'], note:'Private text'});
  data.days[key(-1)] = {impact:[], symptoms:['Cramps']};
  data.days[key(-2)] = {pain:0, symptoms:[]};
  data.days[key(-29)] = {impact:['Sleep']};
  data.days[key(-30)] = {impact:['Exercise']};
  return data;
}

test('impact accepts only distinct known activities and preserves an explicit clear day', () => {
  for (const impact of [null, 1, {}, 'Sleep', ['Travel'], ['Sleep','Sleep'], [false], [['Sleep']]])
    assert.throws(() => validate(journal({impact})), /Invalid Mahora/);
  const data = blank();
  setDay(data, today, {impact:[]});
  assert.deepEqual(validate(data).days[today], {impact:[]});
  setDay(data, today, {impact:undefined});
  assert.deepEqual(data.days, {});
  assert.doesNotThrow(() => validate(journal({symptoms:[]})));
});

test('rolling range counts dates once, includes the first day and ignores unknown and future days', () => {
  const data = sample();
  data.days[key(1)] = {impact:['Sleep']};
  assert.deepEqual(impactStats(data,today,30), {
    checked:3, affected:2, ranking:[['Sleep',2],['Work or school',1]],
  });
  assert.equal(impactStats(data,today,90).checked,4);
  assert.throws(() => impactStats(data,today,0));
  const html = impactView({data:journal({pain:8}),today,filters:{}});
  assert.match(html,/No impact check-ins/);
  assert.doesNotMatch(html,/impactStat/);
});

test('expanded impact dates agree with Journal and never read private fields', () => {
  const data = sample();
  const stats = analyze(data,today);
  const state = {data,today,stats};
  for (const entry of Object.values(data.days)) {
    for (const key of ['note','context','mood','symptoms']) Object.defineProperty(entry,key,{
      get(){throw Error('Read unrelated field '+key);}
    });
  }
  for (const impact of ['any','none','Sleep','Work or school','Exercise']) {
    const dates = matchingDates(state,{by:{period:'30',impact}});
    assert.deepEqual(impactStats(data,today,30,impact).dates,dates);
    const html = impactView({...state,filters:{impactDays:30,impactFilter:impact}});
    assert.deepEqual([...html.matchAll(/data-do="impactDay" value="([^"]+)"/g)].map(m=>m[1]),dates);
    assert.doesNotMatch(html,/Private text|Cramps/);
  }
});

test('impact dates paginate five at a time and clamp after removing the last match', () => {
  const data = blank();
  for(let n=0;n<11;n++) data.days[key(-n)]={impact:['Sleep']};
  const draw=offset=>impactView({data,today,filters:{impactFilter:'Sleep',impactOffset:offset}});
  assert.match(draw(0),/1–5 of 11/);
  assert.match(draw(5),/6–10 of 11/);
  assert.match(draw(10),/11–11 of 11/);
  assert.equal(draw(10).match(/class="impactDate"/g).length,1);
  data.days[key(-10)].impact=[];
  assert.match(draw(10),/6–10 of 10/);
  assert.equal(draw(10).match(/class="impactDate"/g).length,5);
});

test('journal combines impact with dates, symptoms and bilingual search', () => {
  const data = sample();
  const state = {data, today, stats:analyze(data,today)};
  const dates = (by, q) => matchingDates(state, {by,q});
  assert.deepEqual(dates({period:'30',impact:'any'}),[today,key(-29)]);
  assert.deepEqual(dates({impact:'none',symptom:'Cramps'}),[key(-1)]);
  assert.deepEqual(dates({impact:'Sleep'},'work'),[today]);
  setLocale('fa');
  try {
    // As in app.render(), a language change replaces the search snapshot.
    state.stats = analyze(data,today);
    assert.deepEqual(dates({},'خواب'),[today,key(-29)]);
    assert.deepEqual(dates({},'Sleep'),[today,key(-29)]);
  } finally {setLocale('en');}
});

test('period edits preserve impact and cycle comparisons omit days with no impact check-in', () => {
  const data = sample();
  revisePeriod(data, undefined, key(-30), key(-29), today);
  revisePeriod(data, undefined, today, today, today);
  const stats = analyze(data,today);
  const {totals} = compareCycles(data, stats, {metric:'impact'});
  assert.deepEqual([totals.first.positive, totals.first.recorded],[2,2]);
  assert.deepEqual([totals.last.positive, totals.last.recorded],[0,1]);
  assert.deepEqual(yearHistory(data,today,today,'Daily impact').totals,{hit:3,otherMark:1});
  assert.deepEqual(data.days[today].impact,['Sleep','Work or school']);
});

test('excluding impact hides activity names, dates, counts and notes in a visit summary', () => {
  const data = sample();
  const report = options => visitSummary(data,key(-29),today,today,options);
  const redacted = report({pain:true,symptoms:true});
  assert.deepEqual(redacted.rows.map(r => r.date), [key(-2),key(-1)]);
  assert.doesNotMatch(summaryText(redacted),/impact|Sleep|disruption|Private text|Work or school/);
  const visible = report({impact:true});
  assert.equal(visible.rows.length,3);
  assert.match(summaryText(visible),/2 of 3 daily impact check-ins/);
  assert.doesNotMatch(summaryText(visible),/Private text|Cramps|Pain/);
  setLocale('fa');
  try {
    const fa = summaryText(report({impact:true}));
    assert.match(fa,/خواب/);
    assert.match(fa,/بدون اختلال/);
    assert.doesNotMatch(fa,/Sleep|Private text/);
  } finally {setLocale('en');}
});

test('concurrent impact edits detect conflicts and preserve a separate pain update', () => {
  const base = journal({impact:[],pain:0});
  const mine = journal({impact:['Sleep'],pain:0});
  const other = journal({impact:['Exercise'],pain:4});
  const pending = mergeEdits(base,mine,other);
  assert.equal(pending.resolved,false);
  assert.deepEqual(pending.conflicts.map(c => c.field),['impact']);
  const {merged} = mergeEdits(base,mine,other,{choices:['mine']});
  assert.deepEqual(merged.days[today],{impact:['Sleep'],pain:4});
});

test('encrypted backups and selective imports retain clear days and ignore activity ordering', async () => {
  const data = sample();
  const password = 'synthetic-impact-only';
  const restored = (await openVault(await seal(data,await makeKey(password)),password)).data;
  assert.deepEqual(restored,data);
  restored.days[today].impact.reverse();
  assert.equal(describeBackup(restored,data).counts.replace,0);
  assert.deepEqual(importPlan(data,restored),[]);
  delete data.days[key(-1)].impact;
  assert.equal(describeBackup(restored,data).counts.replace,1);
  const plan = importPlan(data,restored);
  assert.equal(plan.length,1);
  assert.deepEqual(importDetails(data,plan).days[key(-1)],{impact:[],symptoms:['Cramps']});
  assert.deepEqual(importPlan(restored,data),[]);
});
