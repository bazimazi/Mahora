# Audit the packaged local builds. This command never installs, signs or publishes them.
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$version=(Get-Content -Raw -LiteralPath "$root\package.json"|ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') {throw 'Expected a release version'}
$out="$root\artifacts"
$sdk=if($env:ANDROID_HOME){$env:ANDROID_HOME}else{'C:\Program Files (x86)\Android\android-sdk'}
$jdk=if($env:JAVA_HOME){$env:JAVA_HOME}else{'C:\Program Files (x86)\Android\openjdk\jdk-21.0.8'}
$tools = & "$root\android\build-tools.ps1" -Sdk $sdk
& node "$root\tools\check-release.js"
if ($LASTEXITCODE) {throw 'Package checksum check failed'}

Add-Type -AssemblyName System.IO.Compression.FileSystem
function Test-MahoraArchive([string]$Path,[string]$Folder) {
    $files=@{}
    foreach($item in Get-ChildItem -LiteralPath $Folder -File -Recurse -Force) {
        $relative=$item.FullName.Substring($Folder.Length+1).Replace('\','/')
        if ($relative -in @('Mahora.pdb','Microsoft.Web.WebView2.Core.xml','Microsoft.Web.WebView2.WinForms.xml')) {continue}
        $files.Add($relative,$item.FullName)
    }
    $archive=[IO.Compression.ZipFile]::OpenRead($Path)
    try {
        foreach($entry in $archive.Entries) {
            $name=$entry.FullName
            if (!$files.ContainsKey($name) -or $name -match '\.(pdb|jks|keystore|pfx|pem|key|log)$') {
                throw "Unexpected or duplicate archive member $name"
            }
            $stream=$entry.Open()
            try { $actual=(Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            if ($actual -ne (Get-FileHash -LiteralPath $files[$name] -Algorithm SHA256).Hash) {
                throw "Archive content mismatch for $name"
            }
            $files.Remove($name)
        }
        if ($files.Count) {throw 'Missing packaged files'}
        Write-Output "PASS $($archive.Entries.Count) files in $(Split-Path $Path -Leaf)"
    } finally { $archive.Dispose() }
}
Test-MahoraArchive "$out\Mahora-web-$version.zip" "$root\web"
Test-MahoraArchive "$out\Mahora-windows-$version.zip" "$out\windows"
$apk="$out\android\Mahora-$version-debug.apk"
$metadata=& "$tools\aapt2.exe" dump badging $apk
if ($LASTEXITCODE) {throw 'Cannot read APK metadata'}
$manifest=[xml](Get-Content -Raw -LiteralPath "$root\android\AndroidManifest.xml")
$code=$manifest.manifest.versionCode
if (!$code -or !$metadata[0].StartsWith("package: name='app.mahora.tracker' versionCode='$code' versionName='$version' ") -or
    $metadata -notcontains "minSdkVersion:'26'" -or $metadata -notcontains "targetSdkVersion:'36'") {
    throw 'Unexpected Android build or SDK version'
}
$permissions=@($metadata|Where-Object {$_ -match '^uses-permission[^:]*:'}|Sort-Object)
if ($permissions.Count -ne 2 -or $permissions[0] -ne "uses-permission: name='android.permission.POST_NOTIFICATIONS'" -or
    $permissions[1] -ne "uses-permission: name='android.permission.RECEIVE_BOOT_COMPLETED'") {
    throw 'Unexpected Android permission list'
}
$signature=& "$jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose $apk
if ($LASTEXITCODE -or !($signature -match '^Verified using v2 scheme .*: true$') -or
    !($signature -match '^Verified using v3 scheme .*: true$') -or $signature -notcontains 'Number of signers: 1') {
    throw 'APK signature check failed'
}
Write-Output "PASS Android $version ($code), SDK versions, permission list and development signatures"
Write-Output 'Local build checks only. Publisher identity and independent review remain open.'
