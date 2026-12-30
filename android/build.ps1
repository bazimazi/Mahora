$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
& node "$root\tools\release.js" --check
if ($LASTEXITCODE) {throw 'Check the client inventory and offline manifest before building.'}
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Program Files (x86)\Android\android-sdk' }
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { 'C:\Program Files (x86)\Android\openjdk\jdk-21.0.8' }
$tools = & "$root\android\build-tools.ps1" -Sdk $sdk
$platform = "$sdk\platforms\android-36\android.jar"
$out = "$root\artifacts\android"
$build = "$out\work"
New-Item -ItemType Directory -Force "$build\classes","$build\res\drawable-nodpi" | Out-Null
Copy-Item "$root\web\icon-192.png" "$build\res\drawable-nodpi\mahora.png"
New-Item -ItemType Directory -Force "$build\res\drawable" | Out-Null
Copy-Item "$PSScriptRoot\ic_notification.xml" "$build\res\drawable\ic_notification.xml"
function Invoke-BuildTool($program) {
    & $program @args
    if ($LASTEXITCODE -ne 0) { throw "$program failed with $LASTEXITCODE" }
}
Invoke-BuildTool "$tools\aapt2.exe" compile --dir "$build\res" -o "$build\resources.zip"
Invoke-BuildTool "$tools\aapt2.exe" link -o "$build\base.apk" -I $platform --manifest "$PSScriptRoot\AndroidManifest.xml" -A "$root\web" "$build\resources.zip"
Invoke-BuildTool "$jdk\bin\javac.exe" -encoding UTF-8 --release 11 -cp $platform -d "$build\classes" "$PSScriptRoot\MainActivity.java" "$PSScriptRoot\Reminders.java" "$PSScriptRoot\JournalWebView.java" "$PSScriptRoot\JournalStore.java" "$PSScriptRoot\ExportCheck.java"
Invoke-BuildTool "$jdk\bin\jar.exe" cf "$build\app.jar" -C "$build\classes" .
Invoke-BuildTool "$jdk\bin\java.exe" -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $platform --output "$build" "$build\app.jar"
Invoke-BuildTool "$jdk\bin\jar.exe" uf "$build\base.apk" -C $build classes.dex
Invoke-BuildTool "$tools\zipalign.exe" -f 4 "$build\base.apk" "$build\aligned.apk"
$store = "$out\debug.jks"
if (!(Test-Path $store)) {
    Invoke-BuildTool "$jdk\bin\keytool.exe" -genkeypair -keystore $store -storepass android -keypass android -alias mahora -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Mahora Development"
}
Invoke-BuildTool "$jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" sign --ks $store --ks-pass pass:android --out "$out\Mahora-debug.apk" "$build\aligned.apk"
Invoke-BuildTool "$jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose "$out\Mahora-debug.apk"
