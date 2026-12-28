# This test reboots a disposable emulator. It refuses to overwrite an installed app.
param(
    [Parameter(Mandatory=$true)][ValidatePattern('^emulator-\d+$')][string]$Serial,
    [Parameter(Mandatory=$true)][string]$PreviousApk,
    [Parameter(Mandatory=$true)][string]$CurrentApk
)
$ErrorActionPreference = 'Stop'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Program Files (x86)\Android\android-sdk' }
$adb = "$sdk\platform-tools\adb.exe"
function Invoke-EmulatorCommand {
    & $adb -s $Serial @args
    if ($LASTEXITCODE) {throw "Emulator command failed ($LASTEXITCODE)"}
}
function Invoke-InstalledStage([string]$Stage) {
    # The seed step builds and installs the instrumentation APK once. Reuse
    # those identical tests across the upgrade, process exit and reboot.
    $result = Invoke-EmulatorCommand shell am instrument -w -e stage $Stage app.mahora.privacytest/.JournalTest
    $result
    if (!($result -match "upgrade=PASS $Stage$") -or !($result -match 'INSTRUMENTATION_CODE: -1')) {
        throw "Android verification failed during $Stage"
    }
}
function Read-BootState {
    # ADB temporarily disconnects during a reboot. Scope the expected nonzero
    # exit here even when a caller treats native command errors as terminating.
    $PSNativeCommandUseErrorActionPreference = $false
    $state = & $adb -s $Serial shell getprop sys.boot_completed 2>$null
    if ($LASTEXITCODE -eq 0) {return $state}
}
function Wait-Reminder {
    # A cold Play image can still have BOOT_COMPLETED queued for this
    # receiver well after sys.boot_completed. Do not start the app to help it.
    $alarmDeadline = (Get-Date).AddMinutes(5)
    do {
        $alarm = Invoke-EmulatorCommand shell dumpsys alarm
        if ($alarm -match 'tag=\*walarm\*:app\.mahora\.tracker\.DAILY') {
            Write-Output 'Native wakeup alarm present before activity launch'
            return
        }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $alarmDeadline)
    throw 'No scheduled reminder found'
}
if ((Invoke-EmulatorCommand shell getprop ro.kernel.qemu) -ne '1') {throw 'Use a disposable emulator'}
if (Invoke-EmulatorCommand shell pm list packages app.mahora.tracker) {throw 'Use a fresh emulator without Mahora'}
# On the first boot Android can report completion before it creates Downloads.
Invoke-EmulatorCommand shell mkdir -p /sdcard/Download
if (Invoke-EmulatorCommand shell ls /sdcard/Download/) {throw 'Use a disposable emulator with an empty Downloads folder'}
$previous = (Get-Item -LiteralPath $PreviousApk).FullName
$current = (Get-Item -LiteralPath $CurrentApk).FullName
if ($previous -eq $current) {throw 'Supply two different APKs'}
Invoke-EmulatorCommand install --no-incremental $previous
Invoke-EmulatorCommand shell pm grant app.mahora.tracker android.permission.POST_NOTIFICATIONS
& "$PSScriptRoot\privacy.ps1" -Serial $Serial -Suite Upgrade -Stage seed
Invoke-InstalledStage baseline
Invoke-EmulatorCommand install --no-incremental -r $current
Wait-Reminder
Invoke-InstalledStage upgrade
Invoke-InstalledStage restart
$initial = Invoke-EmulatorCommand shell cat /proc/sys/kernel/random/boot_id
Invoke-EmulatorCommand reboot
$deadline = (Get-Date).AddMinutes(5)
do {
    Start-Sleep -Seconds 5
    if ((Get-Date) -gt $deadline) {throw 'Reboot timeout'}
    $boot = Read-BootState
} until ($boot -eq '1' -and (Invoke-EmulatorCommand shell cat /proc/sys/kernel/random/boot_id) -ne $initial)
Invoke-EmulatorCommand shell wm dismiss-keyguard
Wait-Reminder
Start-Sleep -Seconds 15
Invoke-InstalledStage reboot
Invoke-InstalledStage delivery
