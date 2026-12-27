import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, add, analyze, estimateAtStart, resume, setPeriod } from '../web/model.js';
import { reviewEstimates, estimateView, reviewHistory } from '../web/estimates.js';

function history(lengths, preferences = {}) {
  const data = {...blank(), ...preferences};
  const dates = ['2024-02-01'];
  for (const n of lengths) dates.push(add(dates.at(-1),n));
  for (const date of dates) data.days[date] = {flow:'Period'};
  const today = dates.at(-1);
  return {data, today, dates, stats:analyze(data,today)};
}
const refresh = state => ({...state,stats:analyze(state.data,state.today)});

test('calendar includes both range boundaries, leap day, and only the actual local day marker', () => {
  const state = history([],{usual:28,monday:true});
  const html = estimateView(refresh({...state,today:'2024-02-29'}));
  assert.match(html,/Based on your usual cycle length/);
  assert.match(html,/Today is in this range/);
  assert.match(html,/value="2024-02-29"[^>]+aria-current="date"/);
  assert.equal(html.match(/aria-current/g).length,1);
  assert.deepEqual([...html.matchAll(/class="startDate"[^>]*value="([^"]+)"/g)].map(m=>m[1]),
    Array.from({length:7},(_,i)=>add('2024-02-26',i)));
  assert.doesNotMatch(html,/class="estimateRow|<i aria-hidden/);
  const year = history([28,28,28,28,28,28,28,28,28,26,27]);
  const review = estimateView(year);
  assert.match(review,/Based on 6 recent cycles/);
  assert.match(review,/value="2024-12-31"/);
  assert.match(review,/value="2025-01-01"/);
  assert.doesNotMatch(review,/aria-current|reviewScore/);
  assert.equal((review.match(/class="startDate"/g)||[]).length,7);
});

test('missing history offers a safe next step and honours restart boundaries', () => {
  const state = history([]);
  assert.match(estimateView(state),/data-do="estimateSettings"/);
  state.data.days[state.today].context=resume;
  state.data.usual=28;
  const one = estimateView(refresh(state));
  assert.match(one,/Log one more period start/);
  assert.doesNotMatch(one,/estimateSettings|startDate|usual cycle length/);
  state.data.days[state.today]={context:resume};
  assert.match(estimateView(refresh(state)),/Log two period starts/);
});

test('expired, too close, and out-of-limits estimates have distinct guidance and no suggested days', () => {
  const state = history([],{usual:10});
  const end = add(state.today,6);
  setPeriod(state.data,state.today,end);
  const cases = [
    [refresh({...state,today:end}), /too close/],
    [refresh({...state,today:add(end,10)}), /range has passed/],
    [history([20,35]),/outside the estimate limits/],
  ];
  for (const [s,message] of cases) {
    const html = estimateView(s);
    assert.match(html,message);
    assert.match(html,/View last logged start/);
    assert.doesNotMatch(html,/class="startDate"|aria-current/);
  }
});

test('each historical window uses only previous intervals, with inclusive edges', () => {
  for (const [gap, expected, offset] of [[22,'early',-3],[25,'inside',0],[31,'inside',0],[35,'late',4]]) {
    const state = history([28,gap], {usual:75});
    const {rows,totals} = reviewEstimates(state);
    assert.deepEqual(rows[0].window, {from:'2024-03-25',to:'2024-03-31',center:28,count:1});
    assert.equal(rows[0].result, expected);
    assert.equal(rows[0].offset,offset);
    assert.equal(totals[expected],1);
    assert.equal(totals.skipped,1);
    assert.equal(rows[1].withheld,'history');
    assert.equal(rows[1].window,undefined);
    assert.equal(rows[1].offset,undefined);
  }
});

test('later records do not change a comparison or enter its inputs', () => {
  const old = history([26,30,27,65]);
  const extended = history([26,30,27,65,21,30,32], {usual:70});
  const first = reviewEstimates(old).rows;
  assert.deepEqual(reviewEstimates(extended,12).rows.slice(3),first);
  assert.equal(first[0].result,'late');
  assert.equal(first[0].offset,35);
  assert.equal(reviewEstimates(extended).rows[0].withheld,'variation');
});

test('day-one reconstruction ignores later flow and treats expired estimates as comparisons', () => {
  const state = history([10,35]);
  setPeriod(state.data,state.dates[1],add(state.dates[1],8),state.today);
  assert.equal(analyze(state.data,add(state.dates[1],8)).window,undefined);
  const row = reviewEstimates(refresh(state)).rows[0];
  assert.deepEqual(row.window,analyze(state.data,state.dates[1]).window);
  assert.equal(row.offset,22);
});

test('limited review retains up to six earlier inputs outside the row limit', () => {
  const state = history([89,25,27,28,30,31,34,32,28,31]);
  const original = structuredClone(state);
  const three = reviewEstimates(state,3).rows;
  assert.equal(three.length,3);
  assert.deepEqual(three,reviewEstimates(state,12).rows.slice(0,3));
  assert.deepEqual(three[2].inputs,[25,27,28,30,31,34]);
  assert.equal(three[2].window.center,29);
  assert.deepEqual(state,original);
  assert.throws(()=>reviewEstimates(state,7));
});

test('range limits allow exactly fourteen days of spread and ten to 120 day intervals', () => {
  const d = '2024-01-01';
  for (const list of [[10],[120],[25,39]]) assert.ok(estimateAtStart(d,list).window);
  for (const list of [[9],[121],[25,40]]) assert.equal(estimateAtStart(d,list).withheld,'variation');
  const current = history([28,29]);
  const w = current.stats.window;
  assert.deepEqual(analyze(current.data,w.to).window,w);
  assert.equal(analyze(current.data,add(w.to,1)).window,undefined);
});

test('pausing or switching estimates off hides personal comparisons, restart excludes earlier records', () => {
  const state = history([22,23,24,28,29,30],{usual:28});
  state.data.estimates = false;
  assert.equal(reviewEstimates(refresh(state)).rows.length,0);
  assert.doesNotMatch(estimateView(refresh(state)),/reviewNow|estimateRow/);
  state.data.estimates = true;
  state.data.days[state.dates[2]].context = 'Other change';
  assert.equal(reviewEstimates(refresh(state)).rows.length,0);
  state.data.days[state.dates[3]].context = resume;
  const {rows,totals} = reviewEstimates(refresh(state));
  assert.equal(rows.length,3);
  assert.deepEqual(rows[0].inputs,[28,29]);
  assert.equal(rows[2].withheld,'history');
  assert.deepEqual(totals,{early:0,inside:2,late:0,skipped:1});
});

test('withheld ranges show no fabricated denominator, notes or symptoms', () => {
  const state = history([8,45,24,28]);
  state.data.days[state.today].note = 'Private text';
  state.data.days[state.today].symptoms = ['Fatigue'];
  const {totals} = reviewEstimates(state);
  assert.deepEqual(totals,{early:0,inside:0,late:0,skipped:4});
  const html = reviewHistory(state);
  assert.match(html,/No ranges to compare yet/);
  assert.doesNotMatch(html,/0 of 0|Private text|Fatigue/);
  assert.match(estimateView(history([],{usual:29})),/Usual cycle length/);
  assert.doesNotMatch(estimateView(history([28])),/reviewScore/);
});

test('spotting, future entries and a still-open cycle do not create review rows', () => {
  const state = history([29,30,27]);
  state.data.days[add(state.today,1)] = {flow:'Medium'};
  state.data.days[add(state.today,-5)] = {flow:'Spotting'};
  assert.deepEqual(reviewEstimates(refresh(state)),reviewEstimates(state));
  const later = {...state,today:add(state.today,70)};
  delete state.data.days[add(state.today,1)];
  assert.deepEqual(reviewEstimates(refresh(later)),reviewEstimates(state));
});
