import {test} from 'node:test';
import assert from 'node:assert/strict';
import {add,analyze,blank} from '../web/model.js';
import {journalDestination,journalTrail,journalResults} from '../web/journal.js';
import {useDates} from '../web/dates.js';

const today='2025-03-22';
const day=i=>add(today,-i);
function sample(n=65) {
  const data=blank();
  for(let i=0;i<n;i++) data.days[day(i)]={pain:i%2?0:4,note:i%3?'Walk':'Rest'};
  return {data,today,selected:today,stats:analyze(data,today),filters:{}};
}

test('date arrows skip unlogged days and respect either end of the record',()=>{
  const state=sample(1);
  state.selected=day(10);
  assert.equal(journalTrail(state).next,today);
  assert.equal(journalTrail(state).previous,undefined);
  state.selected=add(today,1);
  assert.equal(journalTrail(state).previous,today);
  assert.equal(journalTrail(state).next,undefined);
  state.selected=today;
  assert.equal(journalTrail(state).position,1);
  assert.equal(journalTrail(state).matches,undefined);
  assert.equal(journalTrail(sample(0)).total,0);
});

test('filter navigation keeps zero scores, query and month in both result orders',()=>{
  const state=sample();
  const journal={by:{pain:'0'},q:'rest',month:'2025-03-01'};
  state.filters={journal,journalOrigin:day(3)};
  state.selected=day(3);
  const trail=journalTrail(state);
  assert.deepEqual([...trail.matches],[day(21),day(15),day(9),day(3)]);
  assert.equal(trail.position,1);
  assert.equal(trail.previous,day(9));
  assert.equal(trail.next,undefined);
  journal.oldest=true;
  assert.equal(journalTrail(state).position,4);
  state.selected=day(11);
  const outside=journalTrail(state);
  assert.equal(outside.position,0);
  assert.equal(outside.previous,day(15));
  assert.equal(outside.next,day(9));
  assert.deepEqual(journalDestination(state),{options:journal,target:day(3)});
});

test('returning beyond the loaded page reveals the selected date and keeps list order',()=>{
  const state=sample();
  for(const oldest of [true,false]){
    state.filters={journal:{oldest,limit:30},journalOrigin:day(28)};
    state.selected=day(oldest?3:61);
    const {options,target}=journalDestination(state);
    assert.equal(options.limit,90);
    assert.equal(state.filters.journal.limit,30);
    assert.equal(target,state.selected);
    state.filters.journal=options;
    const {html}=journalResults(state);
    assert.ok(html.includes('value="'+target+'"'));
    assert.equal((html.match(/class="openCalendar"/g)||[]).length,65);
  }
});

test('a removed match falls back to the next visible row or an empty result set',()=>{
  const state=sample(7);
  state.filters={journal:{q:'Rest'},journalOrigin:day(3)};
  state.selected=day(3);
  state.data.days[day(3)].note='Walk';
  state.stats=analyze(state.data,today);
  assert.equal(journalTrail(state).position,0);
  assert.equal(journalDestination(state).target,day(6));
  state.filters.journal.oldest=true;
  assert.equal(journalDestination(state).target,today);
  state.filters.journal.q='no such note';
  assert.equal(journalTrail(state).total,0);
  assert.equal(journalDestination(state).target,undefined);
});

test('Calendar opens the selected Solar Hijri month on either side of Nowruz',()=>{
  const state=sample();
  try {
    useDates('fa');
    for(const [date,month] of [['2025-03-20','2025-02-19'],['2025-03-21','2025-03-21']]){
      state.selected=date;
      assert.deepEqual(journalDestination(state),{target:date,options:{month}});
    }
    state.selected='2022-01-03';
    assert.deepEqual(journalDestination(state),{target:undefined,options:{}});
  } finally {useDates('us');}
});
