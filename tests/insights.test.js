import {test} from 'node:test';
import assert from 'node:assert/strict';
import {add,analyze,blank,resume} from '../web/model.js';
import {initialMetric} from '../web/comparison.js';
import {chartHint,lengthChart,recentCaption,recentLengths} from '../web/insights.js';
import {view,chartPanel,patternView,comparisonView,periodHistory} from '../web/views.js';

function insights(data, today, filters={}) {
  return {page:'Insights',data,today,stats:analyze(data,today),filters:{weeks:8,focus:'',week:null,...filters}};
}
const matches = (html,pattern)=>[...html.matchAll(pattern)].length;

test('the overview omits chart data, date rows and private notes until requested',()=>{
  const data = journal(0,29,59);
  data.days[date(60)] = {note:'Private notes',symptoms:['Cramps'],impact:['Sleep'],pain:6};
  const state = insights(data,date(60));
  const html = view(state);
  assert.equal(matches(html,/class="chartChoice"/g),3);
  assert.match(html,/class="recordList"><\/div>/);
  assert.doesNotMatch(html,/Private notes|Cramps|Sleep|class="(?:lengthBar|periodHistory|compareTab|weekBar|impactRow)"/);
  const history = periodHistory(state);
  assert.equal(matches(history,/data-do="pastPeriod"/g),3);
  assert.equal(matches(history,/class="lengthBar"/g),2);
  assert.doesNotMatch(history,/Private notes|Cramps|Sleep/);
});

test('each chart renders separately and links to the two others',()=>{
  const data = journal(0,28);
  data.days[date(3)] = {symptoms:['Headache'],impact:['Exercise'],note:'hidden-text'};
  const keys = ['patterns','comparison','dailyImpact'];
  for (const chart of keys) {
    const body = chartPanel(insights(data,date(29),{chart}));
    assert.equal(matches(body,/<section id=/g),1);
    assert.ok(body.includes('<section id="'+chart+'">'));
    assert.match(body,/class="chartBack"/);
    assert.doesNotMatch(body,/hidden-text/);
    assert.deepEqual([...body.matchAll(/class="chartChoice" data-do="chart" value="([^"]+)"/g)].map(m=>m[1]),
      keys.filter(k=>k!==chart));
  }
});

test('an empty journal keeps charts optional and offers a first period and summary',()=>{
  const html = view(insights(blank(),date(0)));
  assert.match(html,/<details class="card emptyCharts"\s*>/);
  assert.match(html,/data-do="addPeriods"/);
  assert.match(html,/data-do="report"/);
  assert.doesNotMatch(html,/class="cycleRecords"|class="metrics"|class="periodHistory"|class="lengthChart"/);
  assert.equal(matches(html,/class="chartChoice"/g),3);
});

test('weekly marks stay in date order and opening one week reveals only its seven dates',()=>{
  const data = blank();
  data.days[date(0)] = {symptoms:['Cramps']};
  data.days[date(21)] = {symptoms:['Headache'],note:'Private note'};
  data.days[date(22)] = {symptoms:[]};
  data.days[date(27)] = {symptoms:['Cramps']};
  const state = insights(data,date(27),{weeks:4,focus:'Cramps'});
  const html = patternView(state);
  assert.equal(matches(html,/class="weekBar"/g),4);
  assert.doesNotMatch(html,/weekDetails|data-do="patternDay"/);
  const first = html.match(/class="dayMarks"[^>]*>(.*?)<\/span>/)[1];
  assert.deepEqual([...first.matchAll(/class="(\w+)"/g)].map(m=>m[1]),['other','other','missing','missing','missing','missing','hit']);
  state.filters.week = 3;
  const expanded = patternView(state);
  assert.equal(matches(expanded,/class="weekDetails"/g),1);
  assert.deepEqual([...expanded.matchAll(/data-do="patternDay" value="([^"]+)"/g)].map(m=>m[1]),
    Array.from({length:7},(_,i)=>date(i+21)));
  assert.doesNotMatch(expanded,/Private note/);
});

test('comparison overviews separate recorded zero, partial coverage and missing scores',()=>{
  const data = journal(0,28);
  data.days[date(3)] = {pain:0,note:'Private note'};
  const comparison = {metric:'pain',limit:3};
  const state = insights(data,date(32),{comparison});
  const html = comparisonView(state);
  assert.match(html,/0 \/ 10/);
  assert.match(html,/1 of 7 days logged/);
  assert.match(html,/0 of 7 days logged/);
  assert.match(html,/No check-ins/);
  assert.equal(matches(html,/<meter /g),1);
  assert.doesNotMatch(html,/data-do="compareDay"|Private note/);
  comparison.side='first';
  const expanded = comparisonView(state);
  assert.equal(matches(expanded,/data-do="compareDay"/g),7);
  assert.match(expanded,/Pain 0 of 10/);
  assert.equal(matches(expanded,/class="compareDay unknown"/g),6);
  assert.doesNotMatch(expanded,/Private note/);
});

test('a single start asks for only one more, and short completed cycles explain overlapping days',()=>{
  const first = comparisonView(insights(journal(0),date(10)));
  assert.match(first,/Log one more period start/);
  assert.doesNotMatch(first,/Log two period starts|class="compareTab"/);
  const short = comparisonView(insights(journal(0,5),date(10),{comparison:{side:'last'}}));
  assert.match(short,/two windows overlap/);
  assert.equal(matches(short,/class="outside"/g),2);
  assert.equal(matches(short,/data-do="compareDay"/g),5);
});

const date = n=>add('2024-02-26',n);
const journal = (...starts)=>{
  const data = blank();
  for (const n of starts) data.days[date(n)] = {flow:'Light'};
  return data;
};

test('no recorded lengths for first start, spotting, future or consecutive flow',()=>{
  const data = journal(0,1,2,31);
  data.days[date(10)] = {flow:'Spotting'};
  data.usual = 28;
  const stats = analyze(data,date(29));
  assert.deepEqual(recentLengths(stats),[]);
  assert.equal(lengthChart(stats),'');
  assert.equal(recentCaption(stats),'');
});

test('one completed interval shows its dates without pretending to have a comparison',()=>{
  const stats = analyze(journal(0,29),date(50));
  assert.deepEqual(recentLengths(stats),[{start:date(0),end:date(28),length:29,previous:undefined}]);
  assert.match(lengthChart(stats),/First completed cycle/);
  assert.doesNotMatch(lengthChart(stats),/lengthBar|longer|shorter/);
  assert.equal(recentCaption(stats),'');
});

test('recent lengths use observed boundaries and the previous interval even beyond the six bars',()=>{
  const data = journal(0,25,55,80,105,135,169,200,245);
  data.estimates = false;
  const stats = analyze(data,date(201));
  const rows = recentLengths(stats);
  assert.deepEqual(rows.map(row=>row.length),[30,25,25,30,34,31]);
  assert.equal(rows[0].previous,25);
  assert.equal(rows.at(-1).end,date(199));
  assert.equal(rows[0].start,date(25));
  assert.match(lengthChart(stats,date(25)),/5 days longer/);
  assert.match(lengthChart(stats,date(80)),/Same length/);
  assert.match(lengthChart(stats,date(245)),/3 days shorter/);
  assert.match(recentCaption(stats),/31 days/);
});

test('a pause or restart never joins intervals across the tracking break',()=>{
  const data = journal(0,28,58,87,115,142);
  data.days[date(40)] = {context:'Other change'};
  data.days[date(75)] = {context:resume};
  assert.deepEqual(recentLengths(analyze(data,date(65))),[]);
  assert.deepEqual(recentLengths(analyze(data,date(100))),[]);
  const rows = recentLengths(analyze(data,date(160)));
  assert.deepEqual(rows.map(row=>row.length),[28,27]);
  assert.equal(rows[0].previous,undefined);
});

test('chart captions count explicitly answered days once, use the active range and keep free text private',()=>{
  const data = journal(0,28);
  data.days[date(40)] = {symptoms:['Cramps','Fatigue'],impact:['Sleep','Exercise']};
  data.days[date(10)] = {symptoms:['Cramps'],impact:['Sleep']};
  data.days[date(39)] = {symptoms:[],impact:[]};
  data.days[date(38)] = {get note(){throw Error('Read note');}};
  const state = {data,today:date(40),stats:analyze(data,date(40)),filters:{weeks:4,impactDays:30}};
  assert.equal(chartHint('patterns',state),'Symptoms in 1 of 2 check-ins · 4 weeks');
  assert.equal(chartHint('dailyImpact',state),'Disruption in 1 of 2 check-ins · 30 days');
  state.filters = {weeks:8,focus:'Headache'};
  assert.equal(chartHint('patterns',state),'Headache in 0 of 3 check-ins · 8 weeks');
  assert.equal(chartHint('dailyImpact',state),'Disruption in 2 of 3 check-ins · 90 days');
  assert.equal(chartHint('comparison',state),'First and last 7 days · 1 cycle');
});

test('a comparison can start with reported impact or zero pain when both symptom windows are empty',()=>{
  const data = journal(0,28,56,84,112);
  const stats = analyze(data,date(120));
  data.days[date(118)] = {symptoms:['Headache']};
  data.days[date(40)] = {symptoms:[],pain:3};
  data.days[date(0)].symptoms = [];
  data.days[date(111)] = {impact:[]};
  assert.equal(initialMetric(data,stats,3),'impact');
  assert.equal(initialMetric(data,stats,6),'');
  data.days[date(29)] = {pain:0};
  assert.equal(initialMetric(data,stats,3),'pain');
  data.days[date(108)] = {symptoms:[]};
  assert.equal(initialMetric(data,stats,3),'');
});
