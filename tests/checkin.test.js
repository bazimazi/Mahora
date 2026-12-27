import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerText, checkinRows, checkinView } from '../web/checkin.js';
import { blank } from '../web/model.js';
import { useDates } from '../web/dates.js';

test('review reports explicit negatives and keeps missing answers distinct',()=>{
  assert.equal(answerText('flow','Period'),'Unspecified flow');
  assert.equal(answerText('flow','Spotting'),'Spotting');
  assert.equal(answerText('pain',0),'0 / 10');
  assert.equal(answerText('symptoms',[]),'No symptoms');
  assert.equal(answerText('impact',[]),'No disruption');
  for(const field of ['pain','symptoms','flow','mood','impact','context','note'])
    assert.equal(answerText(field,undefined),'Not recorded');
});

test('review identifies actual changes, never embeds note content, and provides per-answer recovery',()=>{
  const before = {mood:'Low',pain:5,symptoms:['Cramps','Acne'],note:'PRIVATE-before'};
  const draft = {flow:'Light',pain:0,symptoms:['Acne','Cramps'],note:'PRIVATE-</span><img src=x>'};
  const rows = checkinRows(before,draft,new Map());
  assert.doesNotMatch(rows,/PRIVATE|img src/);
  assert.match(rows,/Note included/);
  assert.match(rows,/Removed/);
  assert.match(rows,/Added/);
  assert.equal(rows.match(/data-do="editAnswer"/g).length,7);
  assert.equal(rows.match(/data-do="restoreAnswer"/g).length,3);
  assert.ok(!rows.includes('Undo · Symptoms'));
  assert.ok(!rows.includes('Undo · Notes'));
  const restored = checkinRows(before,before,new Map([['mood',undefined]]));
  assert.match(restored,/Redo · Mood/);
  assert.doesNotMatch(restored,/PRIVATE-before/);
});

test('next-day option stops at today and crosses leap day and Nowruz without exposing other records',()=>{
  const data = blank();
  data.days['2024-02-29'] = {note:'PRIVATE',flow:'Heavy'};
  const page = checkinView('2024-02-28','2024-03-03',data);
  assert.match(page,/name="continueEntry" value="2024-02-29"/);
  assert.doesNotMatch(page,/PRIVATE|Heavy| checked/);
  assert.match(page,/next day has an entry/);
  assert.doesNotMatch(checkinView('2024-03-03','2024-03-03',data),/continueEntry/);
  try {
    useDates('fa');
    assert.match(checkinView('2025-03-20','2025-03-21',data),/value="2025-03-21"/);
  } finally {useDates('us');}
});
