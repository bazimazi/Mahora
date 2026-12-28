import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blank,
  editJournal,
  add,
  diff,
  valid,
  analyze,
  setDay,
  setPeriod,
  revisePeriod,
  validate,
  todayKey,
} from '../web/model.js';
import { makeKey, seal, openVault } from '../web/vault.js';

const now = '2026-03-12';
test('civil date checks agree with UTC across a full Gregorian cycle and upper boundary',()=>{
  for (let year=1900;year<2300;year++) {
    for (let month=0;month<=13;month++) {
      const last=month>=1 && month<=12 ? new Date(Date.UTC(year,month,0)).getUTCDate() : 0;
      for (const day of [0,1,28,29,30,31,32]) {
        const key=year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
        assert.equal(valid(key),day>0 && day<=last,key);
      }
    }
  }
  assert.ok(valid('9999-12-31'));
  for (const key of [null,0,'1899-12-31','2024-02-29\n','2024-2-29','2024-99-99','10000-01-01'])
    assert.equal(valid(key),false);
});

test('ordinary edits retain untouched days without mutating the open journal',()=>{
  const data=blank();
  setDay(data,now,{pain:0,symptoms:[]});
  const prior=add(now,-1);
  setDay(data,prior,{note:'Synthetic',impact:[]});
  const before=structuredClone(data);
  const next=editJournal(data);
  setPeriod(next,now,now,now);
  assert.equal(next.days[prior],data.days[prior]);
  assert.notEqual(next.days[now],data.days[now]);
  assert.deepEqual(next.days[now],{pain:0,symptoms:[],flow:'Period'});
  delete next.days[prior];
  assert.deepEqual(data,before);
});
test('dates stay local across DST, leap days and years', () => {
  assert.equal(todayKey(new Date(2026, 2, 8, 23, 59)), '2026-03-08');
  assert.equal(add('2024-02-28', 1), '2024-02-29');
  assert.equal(add('2024-12-31', 1), '2025-01-01');
  assert.equal(diff('2026-03-10', '2026-03-07'), 3);
  assert.equal(valid('2025-02-29'), false);
});
test('no estimate on first use and spotting does not start a cycle', () => {
  const data = blank();
  setDay(data, now, { flow: 'Spotting', pain: 0 });
  assert.equal(analyze(data, now).day, undefined);
  assert.equal(data.days[now].pain, 0);
  setPeriod(data, now, now, now);
  assert.equal(analyze(data, now).day, 1);
  assert.equal(analyze(data, now).window, undefined);
  data.usual = 29;
  assert.equal(analyze(data, now).window.from, '2026-04-07');
  data.estimates = false;
  assert.equal(analyze(data, now).window, undefined);
});
test('overlapping ranges keep flow intensity, mood and notes, removal splits a range', () => {
  const data = blank();
  setDay(data, '2026-03-10', { flow: 'Light', mood: 'Low', note: 'Tired' });
  setPeriod(data, '2026-03-08', now, now);
  assert.equal(data.days['2026-03-10'].flow, 'Light');
  assert.equal(analyze(data, now).last.length, 5);
  setPeriod(data, '2026-03-10', '2026-03-10', now, true);
  assert.deepEqual(data.days['2026-03-10'], { mood: 'Low', note: 'Tired' });
  assert.equal(analyze(data, now).periods.length, 2);
  assert.equal(analyze(data, now).window, undefined);
});
test('a backdated edit keeps intensity on the shared boundary', () => {
  const data = blank();
  setDay(data, now, { flow: 'Heavy' });
  setPeriod(data, '2026-03-08', now, now);
  revisePeriod(data, analyze(data, now).last, now, now, now);
  assert.deepEqual(data.days, { [now]: { flow: 'Heavy' } });
});
test('dates outside the recordable range never mutate data', () => {
  const data = blank();
  for (const d of ['2026-02-29', '2026-03-13', '1800-01-01'])
    assert.throws(() => setPeriod(data, d, d, now));
  assert.throws(() => setPeriod(data, now, '2026-02-01', now));
  assert.deepEqual(data, blank());
});
test('latest six start-to-start intervals determine the median and range', () => {
  const data = blank();
  let d = '2025-05-01';
  setPeriod(data, d, d, now);
  for (const gap of [89, 25, 27, 28, 30, 31, 34]) {
    d = add(d, gap);
    setPeriod(data, d, d, now);
  }
  assert.deepEqual(analyze(data, d).window, { from: add(d, 25), to: add(d, 34), center: 29, count: 6 });
  assert.equal(analyze(data, add(d, 35)).window, undefined);
});
test('high variability withholds estimates without suppressing history', () => {
  const data = blank();
  for (const d of ['2026-01-01', '2026-01-24', '2026-03-10']) setPeriod(data, d, d, now);
  const stats = analyze(data, now);
  assert.equal(stats.window, undefined);
  assert.deepEqual(stats.cycles, [23, 45]);
});
test('reject corrupt entries and unknown fields', () => {
  for (const day of [
    { pain: 11 },
    { symptoms: ['Other'] },
    { flow: 'fake' },
    { note: 5 },
    { script: 'arbitrary' },
  ])
    assert.throws(() => validate({ ...blank(), days: { [now]: day } }));
});
test('locked records round-trip, use fresh nonces, reject tampering and incorrect passwords', async () => {
  const data = blank();
  setDay(data, now, { note: 'Private 🪷' });
  const secret = await makeKey('a secret passphrase');
  const blob = await seal(data, secret);
  assert.notEqual(blob.iv, (await seal(data, secret)).iv);
  assert.deepEqual((await openVault(blob, 'a secret passphrase')).data, data);
  await assert.rejects(openVault(blob, 'wrong'));
  blob.cipher = (blob.cipher[0] === 'A' ? 'B' : 'A') + blob.cipher.slice(1);
  await assert.rejects(openVault(blob, 'a secret passphrase'));
});
