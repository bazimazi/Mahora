import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');

test('packaged web client retains local asset and referrer restrictions',async()=>{
  const html=await read('web/index.html');
  assert.match(html,/<meta name="referrer" content="no-referrer"/);
  const csp=html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
  const policies=csp.split(';').map(p=>p.trim());
  for (const directive of ["default-src 'self'","object-src 'none'","form-action 'none'","frame-src 'none'","base-uri 'none'"])
    assert.ok(policies.includes(directive),directive);
  assert.doesNotMatch(csp,/https?:|unsafe-inline|unsafe-eval|\*/);
  assert.doesNotMatch(html,/<(?:script|link|img)\b[^>]+(?:src|href)="(?:https?:)?\/\//i);
});

test('Android packaging excludes network permission and automatic app backups',async()=>{
  const manifest=await read('android/AndroidManifest.xml');
  const permissions=[...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map(m=>m[1]).sort();
  assert.deepEqual(permissions,['android.permission.POST_NOTIFICATIONS','android.permission.RECEIVE_BOOT_COMPLETED']);
  assert.match(manifest,/android:allowBackup="false"/);
  assert.match(manifest,/android:usesCleartextTraffic="false"/);
  const host=await read('android/MainActivity.java');
  for(const policy of ['FLAG_SECURE','setAllowFileAccess(false)','setAllowContentAccess(false)','setBlockNetworkLoads(true)'])
    assert.ok(host.includes(policy),policy);
});

test('Windows host keeps browser permissions, external drops and new windows disabled',async()=>{
  const host=await read('windows/Program.cs');
  for (const policy of ['AllowExternalDrop = false','AreDevToolsEnabled = false','CoreWebView2PermissionState.Deny','NewWindowRequested += (_, e) => e.Handled = true'])
    assert.ok(host.includes(policy),policy);
});
