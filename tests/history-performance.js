// Time the review calculation and the markup generation separately. This
// benchmark excludes the browser, rendering, storage and journal encryption.
import assert from 'node:assert/strict';
import { blank, add, analyze } from '../web/model.js';
import { planPeriods, periodReview } from '../web/history.js';
import { applyChanges } from '../web/periods.js';
import { setLocale } from '../web/language.js';
import { useDates } from '../web/dates.js';

const today = '2026-12-19';
const data = blank();
for (let i=0; i<1825; i++) data.days[add(today,-i)] = {mood:'Good',note:'Synthetic '+i};
data.days[today].flow = 'Heavy';
const ranges = Array.from({length:60},(_,i) => {
  const start = add(today,-28*(i+1));
  data.days[start].flow = 'Light';
  return {start,end:add(start,4)};
});
const original = structuredClone(data);
const quantiles = samples => {
  samples.sort((a,b)=>a-b);
  return [0.5,0.95].map(p=>Number(samples[Math.ceil(samples.length*p)-1].toFixed(2)));
};
for (const language of ['en','fa']) {
  setLocale(language);
  useDates(language==='en'?'us':'fa');
  const planning = [], markup = [];
  for (let i=-10; i<100; i++) {
    const start = performance.now();
    const plan = planPeriods(data,ranges,today);
    const mid = performance.now();
    const html = periodReview(plan);
    const finish = performance.now();
    if (i>=0) {
      planning.push(mid-start);
      markup.push(finish-mid);
    }
    assert.equal(plan.kept,60);
    assert.equal(plan.changes.length,240);
    assert.equal(plan.periods.length,60);
    assert.doesNotMatch(html,/Synthetic/);
  }
  console.log(process.version,language,'ms [p50,p95]',{planning:quantiles(planning),markup:quantiles(markup)});
}
assert.deepEqual(data,original);
const next = structuredClone(data);
applyChanges(next,planPeriods(data,ranges,today).changes);
assert.equal(analyze(next,today).periods.length,61);
assert.equal(planPeriods(next,ranges,today).changes.length,0);
for (const [d,day] of Object.entries(data.days)) {
  assert.equal(next.days[d].note,day.note);
  if (day.flow) assert.equal(next.days[d].flow,day.flow);
}
