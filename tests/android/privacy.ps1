param(
    [Parameter(Mandatory=$true)][ValidatePattern('^emulator-\d+$')][string]$Serial,
    [ValidateSet('Privacy', 'Journal', 'Upgrade', 'Transfer', 'History', 'Recovery', 'Rescue', 'Capacity')][string]$Suite = 'Privacy',
    [ValidateSet('seed','baseline','upgrade','restart','reboot','delivery')][string]$Stage
)
$ErrorActionPreference='Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Program Files (x86)\Android\android-sdk' }
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { 'C:\Program Files (x86)\Android\openjdk\jdk-21.0.8' }
$tools = & "$root\android\build-tools.ps1" -Sdk $sdk
$platform = "$sdk\platforms\android-36\android.jar"
$adb = "$sdk\platform-tools\adb.exe"
$store = "$root\artifacts\android\debug.jks"
$out = "$root\artifacts\android\privacy-test"
function Invoke-PrivacyTool($program) {
    & $program @args
    if ($LASTEXITCODE -ne 0) { throw "$program failed with $LASTEXITCODE" }
}
if ((& $adb -s $Serial shell getprop ro.kernel.qemu) -ne "1") {throw 'Use a fresh disposable Android emulator.'}
if (!(Test-Path $store)) {throw 'Build and install the debug app first.'}
New-Item -ItemType Directory -Force "$out\classes" | Out-Null
Invoke-PrivacyTool "$tools\aapt2.exe" link -o "$out\base.apk" -I $platform --manifest "$PSScriptRoot\AndroidManifest.xml" -A "$PSScriptRoot\assets"
Invoke-PrivacyTool "$jdk\bin\javac.exe" -encoding UTF-8 --release 11 -cp $platform -d "$out\classes" "$PSScriptRoot\PrivacyTest.java" "$PSScriptRoot\JournalTest.java" "$PSScriptRoot\RecoveryTest.java"
Invoke-PrivacyTool "$jdk\bin\jar.exe" cf "$out\test.jar" -C "$out\classes" .
Invoke-PrivacyTool "$jdk\bin\java.exe" -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $platform --output "$out" "$out\test.jar"
Invoke-PrivacyTool "$jdk\bin\jar.exe" uf "$out\base.apk" -C $out classes.dex
Invoke-PrivacyTool "$tools\zipalign.exe" -f 4 "$out\base.apk" "$out\aligned.apk"
Invoke-PrivacyTool "$jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" sign --ks $store --ks-pass pass:android --out "$out\test.apk" "$out\aligned.apk"
Invoke-PrivacyTool $adb -s $Serial install -r "$out\test.apk"
if ($Suite -eq 'Capacity') {
    # Never run in the default device directory or on an ordinary emulator.
    $name = Invoke-PrivacyTool $adb -s $Serial shell getprop ro.boot.qemu.avd_name
    if ($name -notmatch '^Mahora\d+QA$' -or !(Invoke-PrivacyTool $adb -s $Serial emu avd name | Where-Object { $_ -eq $name })) {
        throw 'Use a disposable Mahora QA emulator'
    }
    $expectedHome = Join-Path $root "artifacts\qa$($name.Substring(6,$name.Length-8))\avd"
    if ($env:ANDROID_AVD_HOME -ne $expectedHome -or !(Test-Path -LiteralPath "$expectedHome\$name.avd\config.ini") -or
        (Get-Item -LiteralPath $expectedHome).PSDrive.Free -lt 16GB) {throw 'Expected isolated QA volume with 16 GB free on host'}
    $runId = [guid]::NewGuid().ToString('N')
    $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w -e stage capacity -e run $runId app.mahora.privacytest/.RecoveryTest
    $result
    if (!($result -match 'recovery=PASS capacity$') -or !($result -match 'INSTRUMENTATION_CODE: -1')) {throw 'Capacity check failed'}
    return
}
if ($Suite -eq 'Recovery') {
    $runId = [guid]::NewGuid().ToString('N')
    $first = $null
    foreach ($phase in 'interrupt','recover') {
        $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w -e stage $phase -e run $runId app.mahora.privacytest/.RecoveryTest
        $result
        $processLine = @($result -match '^INSTRUMENTATION_RESULT: process=\d+$')
        if (!($result -match "recovery=PASS $phase$") -or !($result -match 'INSTRUMENTATION_CODE: -1') -or
            $processLine.Count -ne 1 -or $processLine[0] -eq $first) { throw "Recovery check failed during $phase" }
        $first = $processLine[0]
    }
    return
}
$runner = if ($Suite -eq 'Privacy') {'PrivacyTest'} else {'JournalTest'}
if ($Suite -eq 'Rescue') {
    Invoke-PrivacyTool $adb -s $Serial shell 'mkdir -p /sdcard/Download'
    if (Invoke-PrivacyTool $adb -s $Serial shell ls /sdcard/Download/) {throw 'Use an empty emulator Downloads folder'}
    $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w -e stage rescue "app.mahora.privacytest/.$runner"
} elseif ($Suite -eq 'History') {
    $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w -e stage history "app.mahora.privacytest/.$runner"
} elseif ($Suite -eq 'Transfer') {
    $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w -e stage transfer "app.mahora.privacytest/.$runner"
} elseif ($Suite -eq 'Upgrade') {
    if (!$Stage) {throw 'Specify a stage for the upgrade check.'}
    $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w -e stage $Stage "app.mahora.privacytest/.$runner"
} else {
    $result = Invoke-PrivacyTool $adb -s $Serial shell am instrument -w "app.mahora.privacytest/.$runner"
}
$result
if (!($result -match "$Suite=PASS") -or !($result -match 'INSTRUMENTATION_CODE: -1')) {throw "Android $Suite test failed"}
