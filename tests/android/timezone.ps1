# Run only after the upgrade rehearsal on an isolated emulator. Restore its original zone.
param([Parameter(Mandatory=$true)][ValidatePattern('^emulator-\d+$')][string]$Serial)
$ErrorActionPreference='Stop'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Program Files (x86)\Android\android-sdk' }
$adb = "$sdk\platform-tools\adb.exe"
function Invoke-ZoneCommand {
    & $adb -s $Serial shell @args
    if ($LASTEXITCODE) {throw 'Emulator command failed'}
}
if ((Invoke-ZoneCommand getprop ro.kernel.qemu) -ne '1') {throw 'Use a disposable emulator'}
$initial=Invoke-ZoneCommand getprop persist.sys.timezone
if (!$initial) {throw 'Missing emulator time zone'}
function Get-ReminderInstant {
    $lines=Invoke-ZoneCommand dumpsys alarm
    for ($i=1;$i -lt $lines.Count;$i++) {
        if ($lines[$i] -match 'tag=\*walarm\*:app\.mahora\.tracker\.DAILY' -and
            $lines[$i-1] -match 'RTC_WAKEUP .*origWhen (\d+) ') {return [long]$Matches[1]}
    }
}
function Set-TestZone([string]$zone) {
    $old=Get-ReminderInstant
    if (!$old) {throw 'Run the upgrade and reminder test first'}
    Invoke-ZoneCommand cmd alarm set-timezone $zone
    for ($i=0;$i -lt 30;$i++) {
        Start-Sleep -Seconds 1
        $after=Get-ReminderInstant
        if (!$after -or $after -eq $old) {continue}
        $wall=Invoke-ZoneCommand date -d ("@"+[long]($after/1000)) '+%H:%M'
        if ((Invoke-ZoneCommand getprop persist.sys.timezone) -eq $zone -and $wall -eq '19:37') {
            Write-Output "PASS $zone reminder at $wall local time"
            return
        }
    }
    throw "Reminder did not follow the local time in $zone"
}
try {
    Set-TestZone $(if ($initial -eq 'Asia/Tokyo') {'America/New_York'} else {'Asia/Tokyo'})
    Set-TestZone $initial
} finally {
    if ((Invoke-ZoneCommand getprop persist.sys.timezone) -ne $initial) {
        Invoke-ZoneCommand cmd alarm set-timezone $initial
    }
}
