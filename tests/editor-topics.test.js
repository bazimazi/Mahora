import test from 'node:test';
import assert from 'node:assert/strict';
import { topicSummary } from '../web/entry.js';
import { checkinRows } from '../web/checkin.js';
import { changedFields } from '../web/draft.js';
import { setLocale } from '../web/language.js';

const summary = (id, original, draft) => topicSummary(id, draft, changedFields(original, draft));

test('topic cards distinguish zero, explicit negatives, unanswered and cleared', () => {
  const draft = {pain:0, symptoms:[], impact:[]};
  assert.deepEqual(summary('pain', {}, draft), {filled:true, edited:true, total:0, text:'0 / 10'});
  assert.equal(summary('symptoms', draft, draft).text, 'No symptoms');
  assert.equal(summary('impact', draft, draft).text, 'No disruption');
  assert.deepEqual(summary('pain', draft, {}), {filled:false, edited:true, total:0, text:'Cleared'});
  assert.deepEqual(summary('pain', {}, {}), {filled:false, edited:false, total:0, text:''});
});

test('one notes card represents two independent changes without showing sensitive text', () => {
  const original = {note:'old private text', context:'Other change'};
  const draft = {note:'new private text'};
  assert.deepEqual(summary('notes', original, original), {filled:true, edited:false, total:0, text:'Note and change'});
  assert.equal(summary('notes', original, {note:original.note}).edited, true);
  assert.equal(summary('notes', original, draft).text, 'Note included');
  assert.equal(summary('notes', original, {context:original.context}).text, 'Cycle change');
  const html = checkinRows(original, draft, new Map(), true);
  assert.equal(html.match(/class="answerRow/g).length, 2);
  assert.doesNotMatch(html, /private text|answerUndo" value="note"/);
});

test('topic counts use localized labels and numerals', () => {
  const draft = {symptoms:['Headache'], impact:['Sleep','Exercise']};
  assert.equal(summary('symptoms', {}, draft).text, '1 symptom');
  assert.equal(summary('impact', {}, draft).text, '2 activities');
  try {
    setLocale('fa');
    assert.equal(summary('symptoms', {}, draft).text, '۱ علامت');
    assert.equal(summary('impact', {}, draft).text, '۲ فعالیت');
    assert.equal(summary('impact', draft, {}).text, 'پاک شده');
  } finally { setLocale('en'); }
});

test('filtered review retains restored answers for redo and compares prior explicit negatives', () => {
  const original = {pain:0, symptoms:[], impact:[], mood:'Good', note:'private text'};
  const draft = {pain:4, symptoms:['Headache'], mood:'Good', note:'private text'};
  const html = checkinRows(original, draft, new Map(), true);
  assert.equal(html.match(/class="answerRow/g).length, 3);
  assert.match(html, /Saved · 0 \/ 10/);
  assert.match(html, /Saved · No symptoms/);
  assert.match(html, /Saved · No disruption/);
  assert.doesNotMatch(html, /Good|private text|Note included/);
  const restored = checkinRows(original, original, new Map([['pain',4]]), true);
  assert.match(restored, /Restored/);
  assert.match(restored, /Redo · Pain level/);
  assert.doesNotMatch(restored, /savedReading|No symptoms/);
  assert.equal(checkinRows(original, original, new Map(), true), '');
  assert.equal(checkinRows(original, original, new Map()).match(/class="answerRow/g).length, 7);
});
