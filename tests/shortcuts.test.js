import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,validate,analyze,todayTopics,defaultTopics} from '../web/model.js';
import {mergeEdits} from '../web/merge.js';
import {journalChange} from '../web/undo.js';
import {quickLog,todayCheckin} from '../web/today.js';
import {firstUse} from '../web/first-use.js';
import {makeKey,openVault,seal} from '../web/vault.js';
import {shortcutsView} from '../web/shortcuts.js';

const date='2026-07-14';
const saved={mood:'Great',pain:0,flow:'Light',symptoms:['Headache'],impact:['Sleep'],context:'Other change',note:'SECRET'};

test('a shortcut layout alone does not count as a first journal entry',()=>{
  const data={...blank(),todayTopics:[]};
  const stats=analyze(validate(data),date);
  assert.ok(firstUse({data,stats}));
  assert.deepEqual(stats.entries,[]);
  assert.equal(todayCheckin({},true,data.todayTopics),'');
  assert.equal((quickLog({},true,data.todayTopics).match(/class="quickrow"/g)||[]).length,6);
  assert.equal(journalChange(blank(),data),undefined);
});

test('each of the 64 layouts offers every topic once without exposing private details',()=>{
  for (let mask=0;mask<64;mask++) {
    const keys=todayTopics.filter((_,index)=>mask & (1<<index));
    const data=validate({...blank(),days:{[date]:saved},todayTopics:keys});
    const card=todayCheckin(saved,false,keys);
    const quick=quickLog(saved,false,keys);
    const body=card+quick;
    for (const key of todayTopics) {
      if(key==='mood') {
        assert.equal(card.includes('class="moods"'),keys.includes(key));
        assert.equal(quick.includes('data-do="openMood"'),!keys.includes(key));
      } else {
        const action='data-do="'+key+'"';
        assert.equal(card.includes(action),keys.includes(key));
        assert.equal(quick.includes(action),!keys.includes(key));
      }
    }
    assert.equal((body.match(/data-do="todaySetup"/g)||[]).length,1);
    assert.doesNotMatch(body,/SECRET|Sleep|Headache|Other change/);
    const picker=shortcutsView(data);
    assert.equal((picker.match(/ checked/g)||[]).length,keys.length);
    assert.doesNotMatch(picker,/SECRET|Headache|Sleep|Great|Light|Other change/);
  }
});

test('existing profiles receive mood, symptoms and pain on Today without a data migration',()=>{
  const data=validate(blank());
  assert.equal(Object.hasOwn(data,'todayTopics'),false);
  assert.deepEqual(defaultTopics,['mood','symptoms','pain']);
  assert.match(todayCheckin({},true),/data-do="pain"/);
  assert.match(todayCheckin({},true),/data-do="symptoms"/);
  assert.doesNotMatch(quickLog({},true),/data-do="pain"/);
});

test('invalid, unordered and duplicated shortcut preferences are refused',()=>{
  for (const todayTopics of [null,undefined,{},'pain',['notes','pain'],['pain','pain'],['x'],[null],new Array(1),
    ['<script>'],[...defaultTopics,...defaultTopics,'notes']])
    assert.throws(()=>validate({...blank(),todayTopics}),/Invalid Mahora/);
});

test('shortcut edits merge with independent journal records and concurrent layouts require one choice',()=>{
  const base=blank(),mine={...base,todayTopics:['flow','notes']},latest={...base,days:{[date]:saved}};
  const combined=mergeEdits(base,mine,latest);
  assert.ok(combined.resolved);
  assert.deepEqual(combined.merged,{...latest,todayTopics:mine.todayTopics});
  const other={...latest,todayTopics:[]};
  const result=mergeEdits(base,mine,other);
  assert.equal(result.conflicts.length,1);
  assert.equal(result.conflicts[0].field,'todayTopics');
  assert.equal(result.resolved,false);
  assert.deepEqual(mergeEdits(base,mine,other,{choices:['mine']}).merged,combined.merged);
  assert.deepEqual(mergeEdits(base,mine,other,{choices:['saved']}).merged,other);
  assert.ok(!Object.hasOwn(mergeEdits(mine,base,combined.merged).merged,'todayTopics'));
});

test('encrypted backups retain the chosen layout and never expose topic selections in the envelope',async()=>{
  const data={...blank(),days:{[date]:saved},todayTopics:['impact','notes']};
  const pass='Synthetic shortcut backup';
  const blob=await seal(data,await makeKey(pass));
  assert.doesNotMatch(JSON.stringify(blob),/todayTopics|SECRET/);
  assert.deepEqual((await openVault(blob,pass)).data,data);
});
