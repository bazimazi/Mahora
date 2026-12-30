import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journalStore,journalKey} from '../web/journal-store.js';

const previous = '{"format":"mahora-1","cipher":"old"}';
const newer = '{"format":"mahora-1","cipher":"new"}';
function profile(legacy = previous) {
  const values = new Map(legacy === null ? [] : [[journalKey,legacy]]);
  const storage = {
    getItem:key=>values.get(key)??null,
    setItem:(key,v)=>values.set(key,v),
    removeItem:key=>values.delete(key),
  };
  const native = {
    current:'-',
    read(){return this.current;},
    replace(expected,value){
      if(this.current!==expected) return 'changed';
      this.current=value;
      return 'ok';
    },
  };
  return {native,storage,store:journalStore(native,()=>storage)};
}

test('migration preserves exact bytes and clears the old key only after a verified save',()=>{
  const {store,native,storage}=profile();
  assert.equal(store.read(),previous);
  assert.equal(native.current,previous);
  assert.equal(storage.getItem(journalKey),null);
  store.write(previous,newer);
  assert.equal(journalStore(native,()=>storage).read(),newer);
});

test('failed migration leaves the journal available for reading and export',()=>{
  const {store,native,storage}=profile();
  native.replace=()=> 'error';
  assert.equal(store.read(),previous);
  assert.equal(store.issue,'migration');
  assert.throws(()=>store.write(previous,newer),{name:'NotReadableError'});
  assert.equal(storage.getItem(journalKey),previous);
  assert.equal(native.read(),'-');
});

test('a retry clears each warning only after completing the corresponding operation',()=>{
  const {store,native,storage}=profile();
  const replace=native.replace, remove=storage.removeItem;
  native.replace=()=> 'error';
  storage.removeItem=()=>{throw new Error('test interruption');};
  assert.equal(store.read(),previous);
  assert.equal(store.issue,'migration');
  native.replace=replace;
  assert.equal(store.read(),previous);
  assert.equal(store.issue,'cleanup');
  assert.equal(storage.getItem(journalKey),previous);
  store.write(previous,newer);
  assert.equal(store.issue,'cleanup');
  storage.removeItem=remove;
  assert.equal(store.read(),newer);
  assert.equal(store.issue,null);
  assert.equal(storage.getItem(journalKey),null);
  assert.equal(native.current,newer);
});

test('an erased journal cannot return even if the WebView cleanup was interrupted',()=>{
  const {store,native,storage}=profile();
  storage.removeItem=()=>{throw new Error('test interruption');};
  assert.equal(store.read(),previous);
  store.write(previous,null);
  assert.equal(storage.getItem(journalKey),previous);
  assert.equal(journalStore(native,()=>storage).read(),null);
  store.write(null,newer);
  assert.equal(store.read(),newer);
});

test('a concurrent write or native read failure never silently falls back to a stale copy',()=>{
  const {store,native}=profile();
  native.current=newer;
  assert.throws(()=>store.write(previous,null),/Another window/);
  native.current='!';
  assert.throws(()=>store.read(),{name:'NotReadableError'});
  assert.throws(()=>store.write(previous,null),{name:'NotReadableError'});
});

test('compare and replace protects another writer during the handoff',()=>{
  const {store,native}=profile();
  native.replace=()=>{native.current=newer;return 'changed';};
  assert.equal(store.read(),newer);
  assert.throws(()=>store.write(newer,null),/Another window/);
  assert.equal(native.current,newer);
});

test('web and Windows retain the existing journal key and storage semantics',()=>{
  const {storage}=profile(null);
  const store=journalStore(null,()=>storage);
  store.write(null,previous);
  assert.equal(storage.getItem(journalKey),previous);
  assert.equal(store.read(),previous);
  store.write(previous,null);
  assert.equal(store.read(),null);
});

test('one bridge read and one verified replacement suffice for an Android edit',()=>{
  const {native,store}=profile(null);
  native.current=previous;
  let reads=0, replacements=0;
  const replace=native.replace;
  native.read=()=>{reads++;return native.current;};
  native.replace=(expected,next)=>{replacements++;return replace.call(native,expected,next);};
  const snapshot=store.read();
  store.write(snapshot,newer);
  assert.deepEqual([reads,replacements,native.current],[1,1,newer]);
  // An external writer won while the editor was encrypting its own changes.
  native.current=previous;
  assert.throws(()=>store.write(newer,null),/Another window/);
  assert.equal(native.current,previous);
  native.replace=()=>'error';
  assert.throws(()=>store.write(previous,newer),{name:'NotReadableError'});
  assert.equal(native.current,previous);
});

test('a late web write cannot erase or overwrite a different snapshot',()=>{
  const {storage}=profile(previous);
  const store=journalStore(null,()=>storage);
  const snapshot=store.read();
  storage.setItem(journalKey,newer);
  for (const next of [null,previous]) assert.throws(()=>store.write(snapshot,next),/Another window/);
  assert.equal(store.read(),newer);
});

test('only an established native journal supports background edits',async()=>{
  const {native,store}=profile(null);
  native.beginReplace=()=>{throw Error('must not dispatch');};
  native.writeStatus=()=> 'ok';
  assert.equal(store.read(),null);
  assert.equal(store.canWriteEdit(),false);
  await assert.rejects(store.writeEdit(null,newer),{name:'NotReadableError'});
  native.current=previous;
  assert.equal(store.read(),previous);
  assert.equal(store.canWriteEdit(),true);
  await assert.rejects(store.writeEdit(previous,null),{name:'NotReadableError'});
  assert.equal(journalStore(null).canWriteEdit(),false);
});

test('a write notification wakes verification but never acknowledges the save',async()=>{
  const {native,storage}=profile(null);
  const events=new EventTarget();
  const store=journalStore(native,()=>storage,events);
  native.current=previous;
  assert.equal(store.read(),previous);
  let queries=0;
  native.beginReplace=()=>'17';
  native.writeStatus=id=>{
    assert.equal(id,'17');
    return ++queries===1 ? 'pending' : 'changed';
  };
  const wake=()=>events.dispatchEvent(new Event('mahora-write-ready'));
  const result=store.writeEdit(previous,newer);
  wake();
  wake();
  await Promise.resolve();
  assert.equal(queries,1);
  wake();
  assert.equal(await result,false);
  wake();
  assert.equal(queries,2);
  assert.equal(native.current,previous);
});

test('background edits require a receipt and explicit verification, including after a delay',async()=>{
  const {native,store}=profile(null);
  native.current=previous;
  store.read();
  native.writeStatus=()=> 'ok';
  native.beginReplace=()=>null;
  await assert.rejects(store.writeEdit(previous,newer),{name:'NotReadableError'});
  native.beginReplace=(expected,next)=>{
    assert.deepEqual([expected,next],[previous,newer]);
    return '42';
  };
  for(const [status,expected] of [['changed',false],['ok',true],['unexpected',null],['error',null]]){
    let queries=0;
    native.writeStatus=id=>{
      assert.equal(id,'42');
      return ++queries===1 ? 'pending' : status;
    };
    const result=store.writeEdit(previous,newer);
    if(expected===null)await assert.rejects(result,{name:'NotReadableError'});
    else assert.equal(await result,expected);
    assert.equal(queries,2);
  }
});
