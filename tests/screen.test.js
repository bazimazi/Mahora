import test from 'node:test';
import assert from 'node:assert/strict';
import { screenPolicy, delays, idleLabel } from '../web/screen.js';
import { setLocale } from '../web/language.js';

test('screen policy defaults to a cover and five minutes for missing or malformed preferences', () => {
  for (const raw of [
    null,
    '',
    '{',
    '[]',
    'null',
    '{"minutes":-2,"away":"no"}',
    '{"minutes":"1","away":false}',
  ])
    assert.deepEqual(screenPolicy(raw), { away: 'cover', minutes: 5 });
});
test('only supported settings survive and unrelated fields are never copied', () => {
  for (const away of ['off', 'lock', 'cover'])
    for (const minutes of delays)
      assert.deepEqual(screenPolicy(JSON.stringify({ away, minutes, note: 'private' })), {
        away,
        minutes,
      });
  assert.equal(idleLabel(1), '1 minute');
  assert.equal(idleLabel(5), '5 minutes');
  setLocale('fa');
  assert.equal(idleLabel(15), '۱۵ دقیقه');
  setLocale('en');
});
