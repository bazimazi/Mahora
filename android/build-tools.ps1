param([Parameter(Mandatory=$true)][string]$Sdk)
$ErrorActionPreference = 'Stop'

# Keep the original toolchain when available. Skip previews and partial installs.
$candidates = Get-ChildItem -LiteralPath "$Sdk\build-tools" -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' -and [version]$_.Name -ge [version]'36.0.0' } |
    Sort-Object { $_.Name -eq '36.0.0' }, { [version]$_.Name } -Descending
foreach ($directory in $candidates) {
    $required = 'aapt2.exe','zipalign.exe','lib\d8.jar','lib\apksigner.jar'
    $missing = $required | Where-Object {
        !(Test-Path -LiteralPath (Join-Path $directory.FullName $_) -PathType Leaf)
    }
    if (!$missing) { return $directory.FullName }
}
throw "Install stable Android SDK Build-Tools 36.0.0 or later under $Sdk\build-tools."
