# Package the published test builds and verify each embedded client against web/.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root 'artifacts'
$version = (Get-Content -Raw -LiteralPath "$root\package.json" | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a numeric release version.' }
& node "$PSScriptRoot\release.js" --check
if ($LASTEXITCODE -ne 0) { throw 'Refresh the web manifest before packaging.' }
$windows = Get-Item -LiteralPath "$out\windows\Mahora.exe"
if ($windows.VersionInfo.ProductVersion.Split('+')[0] -ne $version) {
    throw 'Publish the current Windows release before packaging.'
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$webFiles = Get-ChildItem -LiteralPath "$root\web" -File
function Test-MahoraClient([string]$Path, [string]$Prefix) {
    $archive = [System.IO.Compression.ZipFile]::OpenRead($Path)
    try {
        $client = @{}
        foreach ($entry in $archive.Entries) {
            $name = $entry.FullName.Replace('\','/')
            if (!$entry.Name -or !$name.StartsWith($Prefix, [StringComparison]::Ordinal)) { continue }
            $client.Add($name.Substring($Prefix.Length), $entry)
        }
        if ($client.Count -ne $webFiles.Count) { throw "Unexpected client files in $Path" }
        foreach ($file in $webFiles) {
            $entry = $client[$file.Name]
            if (!$entry) { throw "Missing $($file.Name) in $Path" }
            $stream = $entry.Open()
            try { $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            if ($actual -ne (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash) {
                throw "Stale $($file.Name) in $Path"
            }
        }
        Write-Host "$Path matched all $($client.Count) web files"
    } finally { $archive.Dispose() }
}

$apk = "$out\android\Mahora-debug.apk"
Test-MahoraClient $apk 'assets/'
$stage = Join-Path $out ("pack-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
foreach ($platform in @('web','windows')) {
    $source = if ($platform -eq 'web') { "$root\web" } else { "$out\windows" }
    $prefix = if ($platform -eq 'web') { '' } else { 'web/' }
    $archive = "$stage\Mahora-$platform.zip"
    if ($platform -eq 'web') {
        [System.IO.Compression.ZipFile]::CreateFromDirectory($source, $archive)
    } else {
        # Never ship debug symbols, XML development documents, stray exports or user profiles.
        $zip = [System.IO.Compression.ZipFile]::Open($archive, [System.IO.Compression.ZipArchiveMode]::Create)
        try {
            foreach ($item in (Get-ChildItem -LiteralPath $source -Force -Recurse)) {
                if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'Links in a Windows publish directory are unsupported'}
                if ($item.PSIsContainer) {continue}
                $relative = $item.FullName.Substring($source.Length+1).Replace('\','/')
                if ($relative -in @('Mahora.pdb','Microsoft.Web.WebView2.Core.xml','Microsoft.Web.WebView2.WinForms.xml')) {continue}
                if ($relative -notmatch '^(web/[^/]+|[a-zA-Z0-9._-]+\.dll|[a-zA-Z-]+/[a-zA-Z0-9._-]+\.resources\.dll|runtimes/win-x64/native/WebView2Loader\.dll|Mahora\.(deps\.json|runtimeconfig\.json|exe)|createdump\.exe)$') {
                    throw "Unexpected Windows publish file $relative"
                }
                [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $item.FullName, $relative) | Out-Null
            }
        } finally { $zip.Dispose() }
    }
    Test-MahoraClient $archive $prefix
}
foreach ($platform in @('web','windows')) {
    $name = "Mahora-$platform.zip"
    Copy-Item -LiteralPath "$stage\$name" -Destination "$out\Mahora-$platform-$version.zip" -Force
    Move-Item -LiteralPath "$stage\$name" -Destination "$out\$name" -Force
}
Remove-Item -LiteralPath $stage
Copy-Item -LiteralPath $apk -Destination "$out\android\Mahora-$version-debug.apk" -Force
$packages = @("Mahora-windows-$version.zip","Mahora-web-$version.zip","android/Mahora-$version-debug.apk")
$packages | ForEach-Object {
    "$((Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $out $_)).Hash)  $_"
} | Set-Content -Encoding ascii -LiteralPath "$out\SHA256SUMS-$version.txt"
Get-Content -LiteralPath "$out\SHA256SUMS-$version.txt"
