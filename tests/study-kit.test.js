import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixtures,score,tasks,checksFa} from '../tools/study-kit.js';
import {analyze} from '../web/model.js';
import {describeBackup} from '../web/recovery.js';

test('practice tasks have valid English and Persian journals across leap day',()=>{
  assert.equal(tasks.length,11);
  assert.equal(checksFa.length,tasks.length);
  for (const language of ['en','fa']) {
    const data=fixtures('2024-03-01',language);
    assert.deepEqual(Object.values(data.range.days).map(day=>day.flow),['Heavy','Period','Period','Period','Light']);
    assert.equal(data.symptoms.days['2024-02-29'].symptoms.length,3);
    assert.equal(data['empty-answer'].days['2024-02-29'].symptoms,undefined);
    assert.deepEqual(data.transfer.days['2024-02-29'].symptoms,[]);
    assert.equal(describeBackup(data.transfer,data.range).comparison.affected,5);
    assert.equal(describeBackup(data.range,data.range).comparison.state,'match');
    assert.equal(analyze(data.cycles,'2024-03-01').window.count,3);
    assert.deepEqual(Object.values(data.visit.days).map(day=>day.pain),[5,0]);
    assert.equal(new Set(Object.values(data.visit.days).map(day=>day.note)).size,2);
    for (const [file,en,fa] of tasks) assert.ok((!file||data[file]) && en && fa);
  }
});
function attempt(outcome, mistakenSave=false, language='fa') {
  return {language,device:'android',assistive:'reader',tasks:tasks.map((_,i)=>({
    id:i+1,outcome:i?null:outcome,seconds:i?null:20,mistakenSave:!i && mistakenSave,
  }))};
}
test('moderated results keep denominators separate and include cancellations and mistaken saves',()=>{
  const rows=score([attempt('unaided'),attempt('assisted'),attempt('cancelled'),
    attempt('unaided',true),attempt('incomplete',false,'en')]);
  assert.equal(rows.length,2);
  assert.deepEqual([rows[0].attempts,rows[0].mistakes,rows[0].unaidedPercent],[4,1,25]);
  assert.equal(rows[1].unaidedPercent,0);
  assert.deepEqual(score([]),[]);
  assert.throws(()=>score([attempt('other')]),/outcome/);
  assert.throws(()=>score([{...attempt('unaided'),name:'not allowed'}]),/anonymous/);
  const withText=attempt('assisted');
  withText.tasks[1].notes='not allowed';
  assert.throws(()=>score([withText]),/task fields/);
  const legacy=attempt('unaided');
  legacy.tasks.length=9;
  assert.equal(score([legacy])[0].attempts,1);
  assert.throws(()=>score([{...legacy,tasks:legacy.tasks.slice(1)}]),/template/);
});
