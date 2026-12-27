import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, validate } from '../web/model.js';
import { mergeEdits } from '../web/merge.js';
import { makeKey, readSession, seal } from '../web/vault.js';

const d = '2025-03-20';
test('settings drafts preserve incoming days and resolve calendar and week start as separate choices', () => {
  const base = blank();
  const draft = { ...base, monday: true, calendar: 'gb', estimates: false };
  const saved = journal({ pain: 0 }, { saturday: true, calendar: 'fa' });
  const pending = mergeEdits(base, draft, saved);
  assert.deepEqual(
    pending.conflicts.map((c) => c.field),
    ['weekStart', 'calendar'],
  );
  const result = mergeEdits(base, draft, saved, { choices: ['mine', 'saved'] });
  assert.equal(result.resolved, true);
  assert.deepEqual(
    result.merged,
    journal({ pain: 0 }, { calendar: 'fa', monday: true, estimates: false }),
  );
});
function journal(day, extra = {}) {
  return validate({ ...blank(), days: day ? { [d]: day } : {}, ...extra });
}
test('disjoint edits preserve new fields, removed fields, other dates and preferences', () => {
  const base = journal({ flow: 'Medium', pain: 0 });
  const draft = journal({ pain: 0, note: 'private' });
  const saved = journal({ flow: 'Medium', pain: 6, symptoms: [] }, { monday: true, calendar: 'fa' });
  saved.days['2025-03-21'] = { flow: 'Spotting' };
  const originals = structuredClone([base, draft, saved]);
  const result = mergeEdits(base, draft, saved);
  assert.equal(result.resolved, true);
  assert.deepEqual(result.merged.days[d], { pain: 6, symptoms: [], note: 'private' });
  assert.deepEqual(result.merged.days['2025-03-21'], { flow: 'Spotting' });
  assert.equal(result.merged.monday, true);
  assert.equal(result.merged.calendar, 'fa');
  assert.deepEqual([base, draft, saved], originals);
});
test('a day added in both windows can combine zero pain and a symptom-free check-in', () => {
  const result = mergeEdits(journal(), journal({ pain: 0 }), journal({ symptoms: [] }));
  assert.equal(result.resolved, true);
  assert.deepEqual(result.merged.days[d], { pain: 0, symptoms: [] });
});
test('symptoms compare by membership and equal changes need no choice', () => {
  const result = mergeEdits(
    journal({ mood: 'Low' }),
    journal({ symptoms: ['Acne', 'Fatigue'] }),
    journal({ symptoms: ['Fatigue', 'Acne'] }),
  );
  assert.equal(result.resolved, true);
  assert.equal(result.conflicts.length, 0);
});
test('field conflicts require explicit, independent choices, including zero and undefined', () => {
  const args = [
    journal({ pain: 4, note: 'old' }),
    journal({ pain: 0 }),
    journal({ pain: 9, note: 'new', mood: 'Low' }),
  ];
  const result = mergeEdits(...args);
  assert.deepEqual(
    result.conflicts.map((c) => c.field),
    ['pain', 'note'],
  );
  assert.equal(result.resolved, false);
  assert.equal(mergeEdits(...args, { choices: ['mine', 'other'] }).resolved, false);
  assert.deepEqual(mergeEdits(...args, { choices: ['mine', 'saved'] }).merged.days[d], {
    pain: 0,
    note: 'new',
    mood: 'Low',
  });
  assert.deepEqual(mergeEdits(...args, { choices: ['saved', 'mine'] }).merged.days[d], {
    pain: 9,
    mood: 'Low',
  });
});
test('whole-entry deletion requires review when the other version has been edited', () => {
  const base = journal({ flow: 'Heavy' }),
    gone = journal(),
    edited = journal({ flow: 'Heavy', note: 'new' });
  assert.equal(mergeEdits(base, edited, gone).resolved, false);
  assert.deepEqual(mergeEdits(base, edited, gone, { choices: ['saved'] }).merged, gone);
  assert.deepEqual(mergeEdits(base, edited, gone, { choices: ['mine'] }).merged, edited);
  assert.equal(mergeEdits(base, gone, edited, { deleteEntry: true }).conflicts[0].field, 'entry');
  assert.deepEqual(
    mergeEdits(base, gone, edited, { deleteEntry: true, choices: ['mine'] }).merged,
    gone,
  );
  assert.deepEqual(mergeEdits(base, gone, edited).merged.days[d], { note: 'new' });
});
test('skipping a deleted day cannot resurrect a note during flow removal', () => {
  const result = mergeEdits(
    journal({ flow: 'Light', note: 'old' }),
    journal({ note: 'old' }),
    journal(),
  );
  assert.equal(result.resolved, true);
  assert.deepEqual(result.merged, journal());
});
test('period corrections resolve usual cycle length separately from daily flow', () => {
  const args = [
    journal({ flow: 'Light' }),
    journal({ flow: 'Medium' }, { usual: 29 }),
    journal({ flow: 'Spotting' }, { usual: 30 }),
  ];
  const result = mergeEdits(...args, { choices: ['saved', 'mine'] });
  assert.equal(result.resolved, true);
  assert.equal(result.merged.days[d].flow, 'Spotting');
  assert.equal(result.merged.usual, 29);
});
test('session refresh authenticates the saved snapshot and rejects key changes', async () => {
  const key = await makeKey('synthetic session');
  const data = journal({ note: 'private' });
  const record = await seal(data, key);
  assert.deepEqual(await readSession(record, key), data);
  await assert.rejects(readSession({ ...record, salt: 'invalid' }, key));
  await assert.rejects(readSession({ ...record, cipher: record.cipher.slice(4) }, key));
});
