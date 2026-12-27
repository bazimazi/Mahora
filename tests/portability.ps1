# Requires published local development builds and a new disposable Android emulator.
param([Parameter(Mandatory=$true)][ValidatePattern('^emulator-\d+$')][string]$Serial)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot\..").Path
$sdk=if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Program Files (x86)\Android\android-sdk' }
$adb="$sdk\platform-tools\adb.exe"
function Invoke-TransferDevice {
    & $adb -s $Serial @args
    if ($LASTEXITCODE) {throw 'Device command failed'}
}
if ((Invoke-TransferDevice shell getprop ro.kernel.qemu) -ne '1') {throw 'Use a disposable emulator'}
if (Invoke-TransferDevice shell pm list packages app.mahora.tracker) {throw 'Use a fresh emulator without Mahora'}
Invoke-TransferDevice shell mkdir -p /sdcard/Download
if (Invoke-TransferDevice shell ls /sdcard/Download/) {throw 'Use an empty emulator Downloads folder'}
$folder=New-Item -ItemType Directory -Path "$root\artifacts\transfer-$([guid]::NewGuid())"
$log=Join-Path $folder.FullName 'smoke.log'
$process=Start-Process -FilePath "$root\artifacts\windows\Mahora.exe" -WindowStyle Hidden -ArgumentList '--smoke-test','--transfer-test' -PassThru -Wait -RedirectStandardError $log
if ($process.ExitCode) {throw "Windows test failed. See $log"}
$match=Select-String -Path $log -Pattern '^Synthetic transfer file: (.+)$'
if (!$match) {throw 'Missing Windows test export'}
$file=(Get-Item -LiteralPath $match.Matches[0].Groups[1].Value).FullName
if (![string]::Equals((Split-Path (Split-Path $file)), (Join-Path ([IO.Path]::GetTempPath()) 'MahoraSmoke'), [StringComparison]::OrdinalIgnoreCase) -or
    (Split-Path $file -Leaf) -ne 'Mahora.json' -or (Split-Path (Split-Path $file) -Leaf) -notmatch '^[a-f0-9-]{36}$') {throw 'Unexpected Windows test profile'}
Copy-Item -LiteralPath $file -Destination "$folder\From-windows.json"
& node "$PSScriptRoot\portability.js" $folder.FullName export
if ($LASTEXITCODE) {throw 'Failed Windows to web comparison'}
Invoke-TransferDevice install --no-incremental "$root\artifacts\android\Mahora-debug.apk"
Invoke-TransferDevice push "$folder\From-web.json" /sdcard/Download/From-web.json
Invoke-TransferDevice shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/From-web.json
& "$PSScriptRoot\android\privacy.ps1" -Serial $Serial -Suite Transfer
Invoke-TransferDevice pull /sdcard/Download/Mahora.json "$folder\From-android.json"
& node "$PSScriptRoot\portability.js" $folder.FullName verify
if ($LASTEXITCODE) {throw 'Failed final portability comparison'}
