$ErrorActionPreference='Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { 'C:\Program Files (x86)\Android\openjdk\jdk-21.0.8' }
$classes = New-Item -ItemType Directory -Force "$root\artifacts\android\export-tests"
& "$jdk\bin\javac.exe" -encoding UTF-8 --release 11 -d $classes.FullName "$root\android\ExportCheck.java" "$PSScriptRoot\ExportCheckTest.java"
if ($LASTEXITCODE) {throw 'Could not compile export tests'}
& "$jdk\bin\java.exe" -cp $classes.FullName app.mahora.tracker.ExportCheckTest
if ($LASTEXITCODE) {throw 'Export verification failed'}
