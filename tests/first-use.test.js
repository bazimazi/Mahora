import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, analyze } from '../web/model.js';
import { firstUse, startCard, firstSaveSummary } from '../web/first-use.js';

const today = '2024-03-01';
const intro = (data, secret) => firstUse({data, stats:analyze(data,today), secret});

test('first-use dates are only available before choosing storage or saving a health record', () => {
  assert.ok(intro(blank()));
  assert.ok(intro({...blank(), calendar:'fa'}));
  assert.equal(intro({...blank(), storage:'plain'}), false);
  assert.equal(intro(blank(), {}), false);
  assert.equal(intro({...blank(), usual:29}), false);
  for (const date of ['2024-02-29','2024-03-02'])
    assert.equal(intro({...blank(),days:{[date]:{pain:0}}}), false);
});

test('the previous date crosses leap day and never goes below the supported calendar', () => {
  assert.match(startCard(today), /value="2024-02-29"/);
  assert.doesNotMatch(startCard('1900-01-01'), /1899|Yesterday/);
});

test('first save labels single and continuous dates without exposing answers or filling gaps', () => {
  const summary = days => firstSaveSummary({days});
  const day = {flow:'Period', note:'PRIVATE'};
  assert.match(summary({[today]:day}), /Period start.*Mar 1, 2024/);
  assert.match(summary({[today]:day,'2024-02-29':day}),/Period days.*Feb 29, 2024.*Mar 1, 2024/);
  assert.equal(summary({[today]:day,'2024-02-27':day}), '2 days selected');
  assert.doesNotMatch(summary({[today]:{note:'PRIVATE',flow:'Spotting'}}), /Period|Spotting|PRIVATE/);
  assert.equal(summary({}),'Cycle settings');
});
