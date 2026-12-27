// Run against a trusted, unpacked 0.14.0 client. No real records are needed.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {blank, add, analyze, resume} from '../web/model.js';
import {reviewEstimates} from '../web/estimates.js';
if (!process.argv[2]) throw Error('Provide the folder of an unpacked 0.14.0 web package');
const {analyze:previous} = await import(pathToFileURL(resolve(process.argv[2], 'model.js')));

let seed = 151219;
const random = n => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) % n);
let forecasts = 0, reviews = 0;
for (let i=0; i<5000; i++) {
  const data = blank();
  data.estimates = random(7)!==0;
  data.usual = random(2) ? 0 : 10+random(111);
  const len = random(20);
  let d = '2011-01-01';
  for (let j=0; j<len; j++) {
    d = add(d,random(9)===0 ? 2+random(150) : 23+random(12));
    const days = random(11)===0 ? 1+random(30) : 1+random(6);
    for (let k=0; k<days; k++) data.days[add(d,k)] = {flow:'Light'};
    if (random(11)===0) data.days[d].context = random(2) ? resume : 'Other change';
    if (random(3)===0) data.days[add(d,-1)] = {flow:'Spotting'};
  }
  const today = add(d,random(50));
  const stats = analyze(data,today);
  assert.deepEqual(stats,previous(data,today));
  if (stats.window) forecasts++;
  for (const row of reviewEstimates({data,stats},12).rows) {
    const past = previous({...data,usual:0},row.start);
    assert.deepEqual(row.window,past.window);
    reviews++;
  }
}
console.log({histories:5000,forecasts,reviews});
