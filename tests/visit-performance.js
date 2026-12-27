// Local generation cost only. No DOM, storage, encryption or file picker.
import assert from 'node:assert/strict';
import { blank, add } from '../web/model.js';
import { setLocale } from '../web/language.js';
import { useDates } from '../web/dates.js';
import { visitSummary, summaryPreview, summaryText } from '../web/summary.js';

const end = '2026-12-20', from = add(end, -365);
const data = blank();
for (let i = 0; i < 1825; i++) {
  data.days[add(end, -i)] = {
    flow: ['Light', 'Medium', 'Heavy', 'Period', 'Light', 'Spotting'][i % 28],
    mood: 'Good', pain: i % 11, note: 'Private synthetic entry ' + i,
    symptoms: i % 3 ? [] : ['Cramps', 'Headache'], impact: i % 7 ? [] : ['Sleep', 'Exercise'],
  };
}
for (const language of ['en', 'fa']) {
  setLocale(language);
  useDates(language === 'fa' ? 'fa' : 'us');
  for (const format of ['daily', 'overview', 'timeline']) {
    const options = { format, flow: true, mood: true, impact: true, pain: true, symptoms: true };
    const times = [];
    let bytes;
    for (let i = -10; i < 100; i++) {
      const start = performance.now();
      const result = visitSummary(data, from, end, end, options);
      const html = summaryPreview(result);
      const text = summaryText(result);
      if (i >= 0) times.push(performance.now() - start);
      assert.equal(result.rows.length, format === 'daily' ? 366 : 0);
      assert.equal(result.timeline.length, format === 'timeline' ? 27 : 0);
      assert.doesNotMatch(html + text, /Private synthetic/);
      bytes = Buffer.byteLength(text);
    }
    times.sort((a, b) => a - b);
    console.log(process.version, language, format, 'ms p50', times[49].toFixed(2),
      'p95', times[94].toFixed(2), 'UTF-8 bytes', bytes);
  }
}
