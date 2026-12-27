import test from 'node:test';
import assert from 'node:assert/strict';
import { screenForm, screenPolicy } from '../web/screen.js';
import { settingsView, privacyHint } from '../web/settings.js';

const policy = screenPolicy('{"away":"lock","minutes":2}');
const render = encrypted => settingsView({
  data:{days:{'2026-01-01':{note:'PRIVATE'}}}, stats:{}, policy, encrypted, version:'0.42.0',
}, '');

test('plain journal shows a direct protection action and never promises a lock', () => {
  const panel = render(false);
  assert.match(panel, /Journal not encrypted/);
  assert.match(panel, /data-do="enable"/);
  assert.doesNotMatch(panel, /data-do="disable"|PRIVATE/);
  assert.equal(privacyHint(policy,false), 'Cover the screen');
  const privacy = screenForm(policy,false);
  assert.match(privacy, /without a passphrase/);
  assert.doesNotMatch(privacy, /until the app locks|value="lock"|name="minutes"|name="recover"/);
});

test('protected journal keeps passphrase and data actions inside separate disclosures', () => {
  const panel = render(true);
  assert.equal(privacyHint(policy,true), 'Lock immediately · Idle lock 2 minutes');
  assert.match(panel, /<details class="protection secure">[\s\S]*?data-do="change"[\s\S]*?data-do="disable"[\s\S]*?<\/details>/);
  assert.match(panel, /<details class="dataPrefs">[\s\S]*?data-do="backup"[\s\S]*?data-do="restore"[\s\S]*?data-do="erase"/);
  assert.doesNotMatch(panel, /PRIVATE|data-do="enable"|<details[^>]* open/);
});
