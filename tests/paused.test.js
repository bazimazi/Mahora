import test from 'node:test';
import assert from 'node:assert/strict';
import { pausedEntry, captureEntry } from '../web/paused.js';
import { screenPolicy, screenForm } from '../web/screen.js';
import { draftView } from '../web/draft.js';

const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const sample = {date:'2025-03-20',step:'notes',answers:{note:'private text ',symptoms:[],pain:0}};

test('recovery requires explicit opt-in and a protected screen settings form',()=>{
  for (const recover of [false,null,1,'true',{},undefined])
    assert.equal(screenPolicy(JSON.stringify({recover})).recover,undefined);
  const policy = screenPolicy('{"recover":true,"note":"private"}');
  assert.deepEqual(policy,{away:'cover',minutes:5,recover:true});
  assert.match(screenForm(policy,true),/name="recover" type="checkbox" checked/);
  assert.doesNotMatch(screenForm(policy,false),/name="recover"/);
  assert.equal(captureEntry(undefined),undefined);
  assert.equal(captureEntry({id:'period'}),undefined);
});

test('one encrypted slot restores exact answers once, including a completely cleared entry',async()=>{
  const slot = pausedEntry();
  try {
    assert.ok(await slot.keep(sample,key));
    assert.deepEqual(await slot.take(key),sample);
    assert.equal(await slot.take(key),undefined);
    assert.ok(!slot.pending);
    const clear = {...sample,answers:{}};
    await slot.keep(clear,key);
    assert.deepEqual(await slot.take(key),clear);
  } finally { slot.clear(); }
});

test('old work cannot reappear after expiry, clearing or replacement during encryption',async()=>{
  const slot = pausedEntry();
  const now = Date.now;
  try {
    const first = slot.keep(sample,key);
    slot.clear();
    assert.equal(await first,false);
    assert.equal(await slot.take(key),undefined);
    const second = slot.keep(sample,key);
    const latest = {...sample,step:'impact'};
    await slot.keep(latest,key);
    assert.equal(await second,false);
    assert.deepEqual(await slot.take(key),latest);
    for (const offset of [-60000,1800000]) {
      Date.now = ()=>10000000;
      await slot.keep(sample,key);
      Date.now = ()=>10000000+offset;
      assert.equal(await slot.take(key),undefined);
      assert.ok(!slot.pending);
    }
  } finally {Date.now = now;slot.clear();}
});

test('invalid answers or step names cannot be restored and failure is single-use',async()=>{
  const slot = pausedEntry();
  try {
    for(const invalid of [{...sample,answers:{pain:11}},{...sample,date:'2025-02-29'},
      {...sample,step:'unsupported'},{...sample,answers:{note:123}}]){
      await slot.keep(invalid,key);
      await assert.rejects(slot.take(key));
      assert.ok(!slot.pending);
    }
    const prompt = draftView(sample.date,['note','symptoms'],undefined,true);
    assert.match(prompt,/Resume editing/);
    assert.doesNotMatch(prompt,/saveDraft|private text/);
  } finally {slot.clear();}
});
