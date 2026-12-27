import {test} from 'node:test';
import assert from 'node:assert/strict';
import {holdouts,evaluate} from '../tools/validate-estimates.js';

test('time-ordered evaluation never sees the target or any later interval',()=>{
  const first=[...holdouts([28,28,60])];
  assert.deepEqual([...holdouts([28,28,60,21,28])].slice(0,3),first);
  assert.equal(first[0].withheld,'history');
  assert.equal(first[2].error,32);
  assert.equal(first[2].covered,false);
  assert.equal(first[2].width,7);
  assert.equal([...holdouts([28,28,60,21])][3].withheld,'variation');
});

test('coverage includes endpoints and all baseline comparisons use the same targets',()=>{
  const m=evaluate([[28,31,30],[28,50,31]]);
  assert.equal(m.overall.targets,6);
  assert.equal(m.overall.scored,3);
  assert.equal(m.overall.coverage,2/3);
  assert.equal(m.overall.medianAbsoluteErrorDays,3);
  assert.equal(m.overall.medianWidthDays,7);
  assert.equal(m.overall.lastIntervalErrorDays,3);
  assert.equal(m.overall.personalMedianErrorDays,3);
  assert.equal(m['spread 15+'].withheldVariation,1);
  assert.equal(m['history 0'].coverage,null);
});

test('an explicit gap resets the model and both baselines, without crossing participants',()=>{
  const m=evaluate([[28,28,null,40,41],[32]]);
  assert.equal(m.overall.targets,5);
  assert.equal(m.overall.withheldHistory,3);
  assert.equal(m['after gap'].abstention,.5);
  assert.equal(m['after gap'].personalMedianErrorDays,1);
  assert.equal(m['after gap'].lastIntervalErrorDays,1);
  assert.throws(()=>evaluate([[28,'28']]),/day counts/);
  assert.throws(()=>evaluate([[28,-1]]),/day counts/);
});

test('long histories have equal weight in participant-level summaries',()=>{
  const m=evaluate([[28,28,28,null,28,28],[28,50],[30],[],[null]]);
  assert.equal(m.overall.participants,3);
  assert.equal(m.overall.scoredParticipants,2);
  assert.equal(m.overall.coverage,.75);
  assert.equal(m.overall.meanParticipantCoverage,.5);
  assert.equal(m.overall.medianParticipantErrorDays,11);
  assert.equal(m['after gap'].participants,1);
  assert.equal(m['history 0'].meanParticipantCoverage,null);
  assert.equal(m['history 0'].medianParticipantErrorDays,null);
  assert.doesNotMatch(JSON.stringify(m),/"participant":/);
});

test('cohort thresholds count unique sequences for total and scored samples',()=>{
  const options={minimumParticipants:2};
  const long=Array(20).fill(28);
  assert.deepEqual(evaluate([long,[31]],options).overall,{suppressed:true});
  const m=evaluate([long,[31,30]],options);
  assert.equal(m.overall.scoredParticipants,2);
  assert.equal(m['history 0'].scoredParticipants,0);
  assert.deepEqual(m['history 6+'],{suppressed:true});
  for (const minimumParticipants of [0,1.5,NaN,'2'])
    assert.throws(()=>evaluate([],{minimumParticipants}),/participant count/);
});
