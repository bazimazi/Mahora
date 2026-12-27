import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, add, analyze, flows, symptoms, activities } from '../web/model.js';
import { useDates, datedRange } from '../web/dates.js';
import { nearbyDays, dateGrid, entryView } from '../web/entry.js';
import { hasSavableAnswers, trackChoices, reverseChoice } from '../web/draft.js';

test('one reversible edit per topic keeps zero, a skipped answer and no symptoms distinct',()=>{
  const history=new Map();
  trackChoices(history,{pain:0,symptoms:[],mood:'Okay',note:'PRIVATE',context:'Other change'});
  assert.equal(reverseChoice(history,'pain'),undefined);
  assert.equal(reverseChoice(history,'note'),undefined);
  assert.equal(reverseChoice(history,'context'),undefined);
  assert.doesNotMatch(JSON.stringify([...history]),/PRIVATE|Other change/);
  const edited={symptoms:['Cramps'],impact:[],mood:'Good'};
  trackChoices(history,edited);
  assert.equal(reverseChoice(history,'pain').value,0);
  assert.deepEqual(reverseChoice(history,'symptoms').value,[]);
  assert.equal(reverseChoice(history,'impact').value,undefined);
  trackChoices(history,{pain:0,symptoms:[],mood:'Good'});
  assert.equal(reverseChoice(history,'pain').value,undefined);
  assert.deepEqual(reverseChoice(history,'impact').value,[]);
  assert.equal(reverseChoice(history,'mood').value,'Okay');
  trackChoices(history,{mood:'Low',symptoms:[],impact:[]});
  assert.equal(history.get('mood').action,'undo');
  assert.equal(reverseChoice(history,'mood').value,'Okay');
  assert.deepEqual(reverseChoice(history,'symptoms').value,['Cramps']);
});

test('refreshing an unchanged draft leaves redo intact, including after clearing a list',()=>{
  const history=new Map();
  trackChoices(history,{symptoms:['Cramps','Headache']});
  trackChoices(history,{symptoms:[]});
  assert.deepEqual(reverseChoice(history,'symptoms').value,['Cramps','Headache']);
  trackChoices(history,{symptoms:['Headache','Cramps'],note:'PRIVATE'});
  assert.equal(history.get('symptoms').action,'redo');
  assert.deepEqual(reverseChoice(history,'symptoms').value,[]);
  assert.equal(reverseChoice(new Map(),'symptoms'),undefined);
});

test('entry and review agree on explicit answers and clearing the last field',()=>{
  for (const draft of [{pain:0},{symptoms:[]},{impact:[]},{note:'Example'}])
    assert.equal(hasSavableAnswers({},draft),true);
  assert.equal(hasSavableAnswers({},{}),false);
  assert.equal(hasSavableAnswers({pain:0},{}),false);
  assert.equal(hasSavableAnswers({context:'Other change'},{}),true);
  assert.equal(hasSavableAnswers({context:'Other change',impact:[]},{}),false);
});

test('recent dates stay within the journal and include the edit day exactly once', () => {
  const today = '2025-03-21';
  for (const date of ['1900-01-01','1900-01-02','2024-02-29','2025-03-19',today]) {
    const dates = nearbyDays(date,today);
    assert.equal(dates.length,7);
    assert.equal(dates.filter(d=>d === date).length,1);
    assert.ok(dates[0] >= '1900-01-01' && dates.at(-1) <= today);
    assert.ok(dates.every((d,i)=>d === add(dates[0],i)));
  }
  assert.equal(nearbyDays(today,today)[0],'2025-03-15');
  assert.equal(nearbyDays('2024-02-29',today)[3],'2024-02-29');
});

test('week labels distinguish both years at Gregorian and Solar Hijri boundaries',()=>{
  try {
    for (const mode of ['us','gb','solar','fa']) {
      useDates(mode);
      const solar = mode==='solar' || mode==='fa';
      const label = solar ? datedRange('2025-03-18','2025-03-24') : datedRange('2025-12-29','2026-01-04');
      assert.match(label,mode==='fa' ? /۱۴۰۳.*۱۴۰۴/ : solar ? /1403.*1404/ : /2025.*2026/);
      assert.doesNotMatch(label,/ AP$/);
    }
  } finally {useDates('us');}
});

test('date navigator distinguishes flow and keeps personal notes and symptoms out of labels', () => {
  const today = '2025-03-21', data = blank();
  data.days = {
    '2025-03-17':{flow:'Light'},
    '2025-03-18':{flow:'Spotting'},
    '2025-03-19':{note:'PRIVATE-note',mood:'Good',symptoms:['Headache'],context:'Other change'},
  };
  for (const mode of ['us','gb','solar','fa']) {
    try {
      useDates(mode);
      const html = dateGrid({today,data},'2025-03-18','2025-03-19');
      assert.doesNotMatch(html,/PRIVATE-note|Good|Headache|Other change/);
      assert.match(html,/flowDay/);
      assert.match(html,/spotDay/);
      assert.match(html,/loggedDay/);
      assert.equal(html.match(/tabindex="0"/g).length,1);
      assert.equal(html.match(/editingDay/g).length,1);
      assert.match(html,/value="2025-03-19"[^>]+tabindex="0"/);
      assert.match(html,/value="2025-03-18"[^>]+Editing/);
      assert.doesNotMatch(html,/aria-pressed/);
    } finally { useDates('us'); }
  }
});

test('empty editor records nothing by default, includes every option, and escapes personal notes', () => {
  const today='2026-03-03', data=blank();
  const render = () => entryView({data,today,stats:analyze(data,today)},today,()=>'',()=>'');
  const empty = render();
  assert.doesNotMatch(empty,/aria-pressed="true"|undefined/);
  for (const option of [...flows,...symptoms,...activities]) assert.ok(empty.includes('value="'+option+'"'));
  assert.equal(empty.match(/name="pain"/g).length,11);
  data.days[today]={note:'</textarea><img src=x>',symptoms:[],impact:[],pain:0,flow:'Period',mood:'Low'};
  const saved = render();
  assert.match(saved,/&lt;\/textarea&gt;&lt;img src=x&gt;/);
  assert.equal(saved.match(/aria-pressed="true"/g).length,5);
  assert.ok(saved.includes('name="pain" value="0" aria-pressed="true"'));
});

