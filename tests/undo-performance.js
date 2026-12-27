// Local CPU samples. These exclude encryption, the DOM, storage and rendering.
import assert from 'node:assert/strict';
import { blank, add, setPeriod } from '../web/model.js';
import { journalChange, applyRevision, revisionView } from '../web/undo.js';
import { setLocale } from '../web/language.js';
import { useDates } from '../web/dates.js';

const today = '2026-12-19';
const data = blank();
for (let i=0; i<1825; i++) data.days[add(today,-i)] = {
  mood:'Good',note:'Synthetic private text '+i,pain:i%11,
  symptoms:i%3 ? [] : ['Cramps'],impact:i%7 ? [] : ['Sleep','Exercise'],
};
const quantiles = samples => {
  samples.sort((a,b)=>a-b);
  return [0.5,0.95].map(p=>Number(samples[Math.ceil(samples.length*p)-1].toFixed(2)));
};
for (const language of ['en','fa']) {
  setLocale(language);
  useDates(language==='en'?'us':'fa');
  for (const kind of ['mood','periods']) {
    const saved = structuredClone(data);
    if (kind==='mood') saved.days[today].mood = 'Low';
    else for (let i=1;i<=60;i++) setPeriod(saved,add(today,-28*i),add(today,4-28*i),today);
    const record = [], preview = [], undo = [];
    for (let i=-5;i<40;i++) {
      const start = performance.now();
      const revision = journalChange(data,saved);
      const mid = performance.now();
      const html = revisionView(revision);
      const display = performance.now();
      const restored = applyRevision(saved,revision);
      const finish = performance.now();
      if (i>=0) {
        record.push(mid-start);
        preview.push(display-mid);
        undo.push(finish-display);
      }
      assert.equal(revision.changes.length,kind==='mood'?1:300);
      assert.doesNotMatch(html,/Synthetic private text/);
      assert.doesNotMatch(JSON.stringify(revision),/Synthetic private text/);
      if (i===0) {
        assert.deepEqual(restored,data);
        assert.deepEqual(applyRevision(restored,{...revision,redo:true}),saved);
      }
    }
    console.log(process.version,language,kind,'ms [p50,p95]',JSON.stringify({
      record:quantiles(record),preview:quantiles(preview),undo:quantiles(undo),
    }));
  }
}
