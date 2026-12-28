// Compare the CPU work for a routine Log entry save in local release trees.
// No encryption, file access, screen updates or passphrase work is timed.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {blank,add} from '../web/model.js';

const paths = process.argv.length > 2 ? process.argv.slice(2) : ['web'];
const clients = await Promise.all(paths.map(async path=>{
  const load = name=>import(pathToFileURL(join(resolve(path),name+'.js')).href);
  const {editJournal,setDay,validate} = await load('model');
  const {journalChange,applyRevision} = await load('undo');
  return {path,copy:editJournal ?? structuredClone,setDay,validate,journalChange,applyRevision,times:[]};
}));
const today='2026-12-28';
const original=blank();
for(let i=0;i<1825;i++) original.days[add(today,-i)]={
  note:'Synthetic یادداشت '+i,mood:'Good',pain:i%11,
  symptoms:i%3 ? [] : ['Cramps'],impact:i%7 ? [] : ['Sleep','Exercise'],
  ...(i%28>=23 ? {flow:'Light'} : {}),
};
const fixture=structuredClone(original);
for(let i=0;i<70;i++){
  const date=add(today,-(i*67%1825));
  const answer={...original.days[date],note:'Synthetic edit '+i};
  let reference;
  for(const client of clients){
    const start=performance.now();
    const next=client.copy(original);
    client.setDay(next,date,answer);
    const bytes=JSON.stringify(client.validate(next));
    const revision=client.journalChange(original,next);
    const duration=performance.now()-start;
    if(i>=10) client.times.push(duration);
    assert.equal(revision.changes.length,1);
    assert.equal(revision.changes[0].date,date);
    assert.equal(revision.changes[0].field,'note');
    assert.equal(next.days[date].note,answer.note);
    if(reference) assert.equal(bytes,reference);
    reference=bytes;
    if(i===69) assert.deepEqual(client.applyRevision(next,revision),fixture);
  }
  clients.reverse();
}
assert.deepEqual(original,fixture);
for(const {path,times} of clients){
  times.sort((a,b)=>a-b);
  const ms=q=>Number(times[Math.ceil(times.length*q)-1].toFixed(2));
  console.log(process.version,path,'1825 days, 60 edits, CPU milliseconds',{median:ms(.5),p95:ms(.95)});
}
