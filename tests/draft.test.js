import test from 'node:test';
import assert from 'node:assert/strict';
import { fields } from '../web/merge.js';
import { changedFields, draftView, readEntry, movePlan, canUndoMove } from '../web/draft.js';
import { useDates, fmt } from '../web/dates.js';
import { setLocale } from '../web/language.js';

const date = '2025-03-20', next = '2025-03-21';
const day = {flow:'Heavy', mood:'Okay', symptoms:['Cramps','Headache'], impact:['Sleep','Exercise'],
  pain:0, note:'SENSITIVE <b> text', context:'Pregnancy'};

test('review reports additions and removals, including an explicit zero and negative answers', () => {
  assert.deepEqual(changedFields({}, day), fields);
  assert.deepEqual(changedFields(day, {}), fields);
  const negative = { pain:0, symptoms:[], impact:[] };
  assert.deepEqual(changedFields({}, negative), ['symptoms','impact','pain']);
  assert.deepEqual(changedFields(negative, {}), ['symptoms','impact','pain']);
  assert.deepEqual(changedFields(negative, structuredClone(negative)), []);
  assert.deepEqual(changedFields(day, { ...day, note:'Different' }), ['note']);
});

test('moving an unsaved entry carries additions only and respects explicit empty answers',()=>{
  const saved = {flow:'Heavy',context:'Pregnancy'};
  const additions = {pain:0,symptoms:[],impact:[],note:'PRIVATE'};
  const draft = {...saved,...additions};
  assert.deepEqual(movePlan(saved,draft,{mood:'Low'}),{answers:additions});
  assert.deepEqual(movePlan(saved,draft,{pain:0,symptoms:[],note:'OTHER'}),
    {conflicts:['symptoms','pain','note']});
  assert.equal(movePlan(saved,saved),undefined);
  assert.equal(movePlan(saved,{...draft,flow:'Light'}),undefined);
  assert.equal(movePlan(saved,additions),undefined);
  assert.equal(movePlan({},draft),undefined);
  assert.equal(movePlan({note:'PRIVATE'},{note:'OTHER'}),undefined);
  assert.deepEqual(saved,{flow:'Heavy',context:'Pregnancy'});
});

test('move and collision prompts name dates and fields without revealing the answers',()=>{
  for (const language of ['en','fa']) {
    setLocale(language);
    useDates(language === 'fa' ? 'fa' : 'us');
    try {
      for (const conflicts of [[],['note','pain']]) {
        const html = draftView(date,['note','pain'],next,false,conflicts);
        assert.ok(html.includes(fmt(next,'day')) && html.includes(fmt(date,'dated')));
        assert.equal(html.includes('data-do="moveDraft"'),!conflicts.length);
        assert.doesNotMatch(html,/PRIVATE|OTHER|SENSITIVE/);
        if (language === 'fa') assert.doesNotMatch(html,/Selected date|Move draft|Save on|already has/);
      }
    } finally {setLocale('en');useDates();}
  }
});

test('undoing a move cannot discard later changes, including whitespace in a note',()=>{
  const answers={pain:0,note:'text',symptoms:[]};
  const editor={moveOrigin:{answers,note:' text '},elements:{note:{value:' text '}}};
  assert.equal(canUndoMove(editor,answers),true);
  assert.equal(canUndoMove(editor,{...answers,pain:undefined}),false);
  editor.elements.note.value='text';
  assert.equal(canUndoMove(editor,answers),false);
});

test('returning to the original selections is clean regardless of multi-select order', () => {
  const draft = structuredClone(day);
  draft.impact.reverse();
  draft.symptoms.reverse();
  assert.deepEqual(changedFields(day, draft), []);
  draft.symptoms[0] = 'Backache';
  assert.deepEqual(changedFields(day, draft), ['symptoms']);
});

test('the editor and save path share a normalized representation for empty fields and answers', () => {
  const choice = (name, value, action = 'choose') =>
    ({ name, value, dataset:{do:action}, matches:s => name === 'mood' && s === '.mood' });
  const form = buttons => ({
    elements:{ context:{value:''}, note:{value:'   '} },
    querySelectorAll:() => buttons,
  });
  assert.deepEqual(changedFields({},readEntry(form([]))), []);
  const negative = readEntry(form([choice('pain','0'),choice('','','none'),choice('','','unaffected')]));
  assert.deepEqual(negative, { note:undefined, context:undefined, pain:0, symptoms:[], impact:[] });
  const all = form([choice('flow','Heavy'),choice('mood','Okay'),choice('symptoms','Cramps'),
    choice('symptoms','Headache'),choice('impact','Sleep'),choice('impact','Exercise'),choice('pain','0')]);
  all.elements.context.value = day.context;
  all.elements.note.value = '  ' + day.note + '  ';
  assert.deepEqual(readEntry(all), day);
});

test('the review uses field names only and displays the original and requested dates in the chosen calendar', () => {
  const changes = changedFields({},day);
  for (const language of ['en','fa']) {
    setLocale(language);
    useDates(language === 'fa' ? 'fa' : 'us');
    try {
      const close = draftView(date,changes);
      const change = draftView(date,changes,next);
      assert.ok(!close.includes(fmt(next,'day')));
      assert.ok(change.includes(fmt(next,'day')));
      for (const html of [close,change]) {
        assert.ok(html.includes(fmt(date,'day')));
        assert.equal((html.match(/<li>/g)||[]).length, 7);
        assert.doesNotMatch(html, /SENSITIVE|Pregnancy|Cramps|Heavy|Headache|Okay|Sleep|Exercise|بارداری/);
        assert.match(html, /data-do="saveDraft"/);
        assert.match(html, /data-do="discardDraft"/);
      }
      if (language === 'fa') {
        assert.match(change, /ذخیره و تغییر تاریخ/);
        assert.doesNotMatch(change, /Save|Keep editing|Discard|Mood|Pain level/);
      }
    } finally {setLocale('en');useDates();}
  }
});

