# Mahora 0.78.0 verification

Tested 30 December 2026 on Windows x64 using isolated profiles and synthetic records. Earlier measurements are labelled by release.

## Today refresh · 0.78.0

After an edit to an existing day, Today can retain the page heading, navigation, cycle summary and collapsed calendar. Only cards with changed previews need replacement. Editing the text of an existing note leaves its private contents out of the preview and keeps the Quick log panel open. A change to flow or cycle context, a new or removed day, an expanded month, a merge, or a date rollover still gets a full refresh.

The [Today checks](../tests/today-browser.js) compare a changed dashboard with a fresh render in English and Persian. They also check focus, expanded panels, marker refresh, Undo, lock and midnight. The [save checks](../tests/save-confirmation-browser.js) verify that editing today's or yesterday's note keeps all dashboard cards attached.

### Five years of synthetic records

A Chrome comparison opened the two packaged web clients offline in separate profiles at 390 × 844. It changed an existing note 20 times with 1,825 encrypted days loaded, dismissing the confirmation between saves. For a repeat edit, 0.77.0 replaced all 217 elements under `#root`. In 0.78.0 only the four elements of the previous Undo control were removed. The final screenshots were byte-identical between versions in each language. The 95th percentile of synchronous refresh time fell from 4.2 to 1.8 ms in English and from 5.5 to 2.5 ms in Persian.

The [native history exercise](../tests/android/assets/history.js) also made 20 edits per run and compared all 1,825 days after relocking. Refresh measures work between dialog close returning and the next microtask. Save includes the write and verification, dialog close, refresh and two further animation callbacks after observing the closed dialog. It cannot establish when pixels reached the display. Times are milliseconds.

| Host and version | Refresh p95 | Verified p95 | Save p95 | Longest save |
|---|---:|---:|---:|---:|
| Android 16 emulator, 0.77.0 | 71 | 580 | 1,271 | 1,743 |
| Android 16 emulator, 0.78.0 | 27 | 492 | 1,080 | 1,786 |
| Windows WebView2, English, 0.77.0 | 6 | 20 | 67 | 76 |
| Windows WebView2, English, 0.78.0 | 2 | 18 | 50 | 63 |
| Windows WebView2, Persian, 0.77.0 | 6 | 18 | 50 | 94 |
| Windows WebView2, Persian, 0.78.0 | 2 | 20 | 50 | 101 |

The Windows figures come from the repeat after shutting down the emulator. During the first run, which overlapped the emulator reboot and layout checks, the longest observed saves reached 4,838 ms on 0.77.0 and 1,166 ms on 0.78.0.

The Android comparison ran sequentially without the browser suites, on the same software-rendered emulator at 1080 × 2340 and 440 dpi. Earlier setup attempts failed the empty-profile check, so the test now distinguishes a missing screen, unavailable bridge and storage state without logging journal contents. The longest save in 0.78.0 was edit 11. Verification took 1,656 ms and the remaining work took 130 ms. One run per version cannot isolate scheduling variation. Physical-device testing and further analysis of slow writes remain necessary.

### Release checks

All 263 unit tests, 672 Chrome layout checks and 20 targeted Edge workflows passed. Two initial Edge runs timed out under load. A third caught the press animation partway through its transition. The [pain-button layout comparison](../tests/simple-browser.js) now waits for the transform to clear before comparing bounds. The three workflows passed on repeat.

All three packages matched the same 60 web files. Windows WebView2 and offline web retained the encrypted journal and reminders across the upgrade from 0.77.0. Android passed journal edits, a blocked write, privacy cover, lock and erasure. The Android emulator showed a System UI timeout during reboot. After choosing Wait, the reminder alarm returned before app launch. Backup verification and private Persian notification delivery passed.

## Save confirmations · 0.77.0

At 320 CSS pixels wide, the previous save notice could cover a mood choice. At 390 pixels it could cover footer links. A successful edit now places a confirmation below the visible page heading and moves the existing Undo button into it. Dismissing it restores the button and focus to the heading. When the heading is above the viewport, a short notice keeps the current reading position. Taps on that notice cannot activate controls underneath it.

The [offline save exercise](../tests/save-confirmation-browser.js) ran in Chrome and Edge in English and Persian. It checked today and yesterday at 320 × 568, 390 × 844, 412 × 915, 768 × 470 and 1280 × 860. It checked control overlap, touch targets, forced colors, encrypted contents, past dates, note privacy, dismissal, undo and lock. An unchanged save kept the previous undo available without offering it as part of the new save message. The keyboard case kept both actions usable after the timer expired and cleared the notice when focus left it. All 672 [Chrome layout checks](../tests/layout-browser.js) and 263 unit tests passed.

The [Android journal exercise](../tests/android/JournalTest.java) checked the confirmation and focus after dismissing it on an Android 16 emulator. The same run covered a blocked write, lock, persisted changes, past periods, the Persian date picker and erasure. SDK Build-Tools 37.0.0 built and verified the app and instrumentation APKs with Platform 36. The [tool selector](../android/build-tools.ps1) was also exercised with simulated older, incomplete, preview and multiple stable installations.

All three packages matched the same 60 web files. The [web archive](../tests/archive-upgrade.js), Windows WebView2 and [Android](../tests/android/upgrade.ps1) upgrades from 0.76.0 preserved encrypted records and reminders. Android also passed restart, reboot, backup read-back and review, and private Persian notification delivery. Time from starting the activity to finding controls on the emulator rose from 1.84 seconds on restart to 14.96 seconds after reboot. This single run warrants further testing on physical phones.

The [history test](../tests/android/assets/history.js) made 20 edits, relocked and compared all 1,825 encrypted days in each run. Times below are milliseconds from Save to the start of closing the dialog after write verification, and to two animation callbacks after detecting the closed dialog. These callbacks do not measure display latency.

| Test host | Verified p95 | Save p95 | Longest save |
|---|---:|---:|---:|
| Windows WebView2, English | 13 | 51 | 68 |
| Windows WebView2, Persian | 12 | 50 | 77 |
| Android 16 emulator, software graphics | 349 | 1,270 | 1,337 |

## Full-screen editors · 0.76.0

At phone widths, the daily editor, entry review, period dates, daily flow, past answers, shortcut settings and topic history can fill the viewport. In those layouts an opaque backdrop replaces the blur and the outer shadow is disabled. Smaller dialogs retain their existing blurred backdrop. The privacy cover retains its separate opaque background.

A separate breakpoint check used all seven form IDs at their full-screen width and one CSS pixel above that width. The 28 English and Persian cases confirmed full viewport coverage without blur or shadow at the boundary, and a 4 px blur above it. The [layout suite](../tests/layout-browser.js) now checks the open dialog’s bounds and computed effects in addition to the existing accessibility, sizing and overflow checks. All 658 Chrome layouts passed across seven viewport sizes and two languages. In a separate 390 × 844 comparison, English and Persian screenshots of Simple, All sections and Today after saving were byte-identical between 0.75.0 and 0.76.0. The first comparison caught a transient tap highlight on the English month button. The repeat allowed 950 ms for the highlight to fade on both builds.

### First save timing

The [native history exercise](../tests/android/assets/history.js) times dialog close, synchronous page refresh through the next microtask, and three intervals between refresh and subsequent animation callbacks. The first callback observes the closed dialog. Two further callbacks finish the original measurement. These intervals include scheduling delays and cannot establish when pixels reached the display. They are collected only by the synthetic test host.

The Android 16 emulator used software graphics at 1080 × 2340 and 440 dpi. Each run saved 20 notes, locked and reopened the journal and compared all 1,825 days. The table shows the five release comparisons in run order. All values are milliseconds. Verify measures time from clicking Save to the start of closing the editor. The next five columns show successive intervals of that first save, rounded independently. The final column is the p95 over all 20 saves.

| Build | Verify | Close | Refresh | Frame 1 | Frame 2 | Frame 3 | First save | Save p95 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.76.0 | 181 | 7 | 20 | 100 | 250 | 179 | 737 | 623 |
| 0.75.0 | 409 | 7 | 27 | 508 | 215 | 937 | 2,102 | 475 |
| 0.76.0 | 103 | 8 | 23 | 348 | 621 | 977 | 2,081 | 1,603 |
| 0.75.0 | 144 | 5 | 15 | 1,167 | 481 | 750 | 2,562 | 754 |
| 0.76.0 | 160 | 5 | 13 | 279 | 415 | 1,743 | 2,615 | 898 |

The first save was the slowest in every run. Dialog close and synchronous refresh together took 18–34 ms. Most elapsed time followed that work. Host load varied substantially, with launch-to-controls times from 3,237 to 11,106 ms. Browser checks overlapped some of the first three runs. In the last pair, run without those checks, the newer build took 53 ms longer on the first save. Removing the hidden effects did not reliably reduce total save time. Physical-device frame traces remain necessary before attributing the pause to a specific rendering or scheduling cause.

### Regression checks

The [Chrome editor comparison](../tests/editor-open.js) exercised 21 openings per language per release with 1,825 encrypted days. Repeat opening through two animation frames measured 29.7 and 29.9 ms at p95 for 0.75.0 in English and Persian respectively, and 29.9 and 29.6 ms for 0.76.0. The test verified the saved zero pain value, 16 symptom icons and the note when switching modes. Windows WebView2 finished 20 edits in each language, then locked and compared every day. The two Windows runs measured first refresh at 2–5 ms.

The Windows history, upgrade, picker and packaged smoke tests now use a [temporary profile](../windows/TestProfile.cs) that owns only the directory it created. Cleanup checks used an isolated temporary root. The first transfer rehearsal caught a WebView2 lock still held during teardown. The smoke host now waits for the browser process to exit before closing its message loop. Both the smoke and transfer paths passed on the final executable. The transfer kept its encrypted export separate from the profile. Offline web restored and re-exported that file. No cleanup targets a user's regular profile or searches for old test folders. Forced termination can still leave temporary files.

Edge passed the encrypted offline upgrade, daily entry, saved readings, dates across Nowruz and leap day, period edits, flow corrections, topic history, shortcut settings, privacy cover, keyboard, forced colors and hosting checks. The Windows upgrade retained the encrypted record and reminder. Picker cancellation, file selection, quota exhaustion, recovery and retry passed. Android instrumentation verified the daily and weekly journal, Persian date picker, cover and lock during a blocked save, undo and redo, selective import and erasure.

The Android upgrade preserved the encrypted journal and the reminder schedule across process restart and reboot. The first reboot check stopped at the system file picker when an Android System UI timeout prompt covered it. A retry initially stalled behind the old picker. After cancelling that picker and restarting the test runner on the same upgraded profile, the reboot check passed, including export cancellation, retry, verified readback and opening the backup. Android delivered the Persian reminder with secret visibility.

All 263 Node tests passed. The local host check verified the root plus 60 web files. Distribution checks verified 60 client files across the three builds, 334 files in the Windows ZIP, Android version code 77, permissions and development signatures. See the [release checklist](release-readiness.md) for physical-device testing and independent review requirements.

## Android journal saves · 0.75.0

A daily or weekly edit to an existing native Android journal now goes straight to its background writer. The writer holds a shared native lock while comparing the expected file, replacing it, syncing and verifying the result. The editor must still receive a successful result for its own ticket. A changed file triggers conflict handling. Browser storage, Windows, migration, older Android bridges and other save operations retain their existing locking behavior.

### Timing the first edit

The [history test](../tests/android/assets/history.js) now measures the time spent waiting for the journal Web Lock. It also separates the time through write confirmation from the remaining screen update. The confirmation measurement ends when the editor starts to close. The full measurement waits for the closed editor and two animation frames. These are elapsed times including scheduling. The measurements do not establish when the user saw the result.

The Android 16 emulator used a 1080 × 2340 screen at 440 dpi with software graphics. Each run saved 20 notes to an encrypted 1,825-day journal, locked, reopened and compared every record. The first save was the slowest in all six runs. The first three runs isolated the lock wait. The final three added the confirmation measurement and alternated versions. Times are milliseconds in run order.

| Build | Journal Web Locks | First lock wait | First verified | First full save | Full save p95 |
|---|---:|---:|---:|---:|---:|
| 0.74.0 | 20 | 2,012 | — | 2,099 | 413 |
| 0.74.0 | 20 | 1,058 | — | 2,002 | 398 |
| 0.75.0 | 0 | 0 | — | 1,717 | 263 |
| 0.75.0 | 0 | 0 | 92 | 1,598 | 250 |
| 0.74.0 | 20 | 1,677 | 1,705 | 1,744 | 357 |
| 0.75.0 | 0 | 0 | 48 | 1,757 | 258 |

All 60 edits on 0.75.0 received completion notifications. In the final three runs the p95 through confirmation was 159, 249 and 66 ms. The two newer runs still spent 1,507 and 1,708 ms between the first confirmed save and the end of the screen measurement. One first save took slightly longer overall than the previous build. Host load, emulator startup and frame scheduling varied. The lock wait disappeared for these writes, but the first screen update still needs profiling on physical devices.

### Storage and upgrade checks

The [Android writer exercise](../tests/android-writer-browser.js) held the browser lock while daily and weekly edits reached the native bridge simulation. In English and Persian it checked delayed and failed writes, lock during save, retry, merging disjoint changes and review of competing answers. A native erasure that won the race remained erased after reload. The stale edit never retried. Separate Edge checks covered Web Lock contention in browser storage and on a legacy bridge.

Android instrumentation verified a blocked save through cover, lock and unlock. Interrupted writes, overlapping requests, competing replacements and stale tickets passed. A 12,582,928-byte replacement failed with 4,186,112 bytes available. The original survived and a retry succeeded after releasing space. The native journal and Persian date picker checks passed.

The 0.74.0 and 0.75.0 development APKs used the same local signing identity. The upgrade preserved the journal and reminder through restart and reboot. A wakeup was scheduled before the first activity launch after reboot. The Persian notification arrived with secret visibility.

Windows WebView2 made 20 journal Web Lock requests in each language. English and Persian both measured 50 ms for full save p95. The p95 through confirmation was 16 and 18 ms respectively. The Windows test host compiled and ran the history exercise before any Windows package existed in the output directory. Both projects use the same [WebView2 dependency](../windows/WebView2.props). The packaged Windows smoke check passed.

Edge completed 50 offline edits in each language with save-to-close p95 of 83 ms in English and 89 ms in Persian. The web and Windows upgrade tests retained the encrypted journal and reminder from 0.74.0. The previous client was extracted from commit `9d01431`. Exporting just the Git subtree without the root attributes file initially changed 53 of the previous release’s 59 cached assets. The [archive test](../tests/archive-upgrade.js) now diagnoses the mismatched file before launching the browser. Exporting `git archive --format=zip -o previous.zip 9d01431 web` preserved all 59 hashes. The corrected archive passed the offline update and backup check.

All 263 Node tests passed. The local host served the root and all 60 client files with the expected headers. The three release packages matched all 60 client files. Distribution checks verified 334 Windows files, Android version code 76, permissions and development signatures. See the [release checklist](release-readiness.md) for outstanding assessment and distribution work.

## Journal edits · 0.74.0

The Simple editor starts with all the actual answers and controls. It adds the artwork for a topic the first time that topic appears. All sections adds any remaining icons. At 390 × 844, the initial editor contained 370 elements in English and 380 in Persian, down from 634 and 644 respectively. The [browser comparison](../tests/editor-open.js) checked saved pain zero, the synthetic note, duplicate checkmarks and missing choices after switching modes.

A separate visual comparison used a synthetic encrypted journal with a period, mood, zero pain, a symptom, an activity and a note. The first English screenshot captured a transient touch highlight over the month control. After allowing that highlight to fade, all 18 screenshots were byte-identical across the two releases. The comparison covered Simple, the six individual topics, All sections and Step by step in both languages.

### Save behavior

Edits still validate every date and field. Validation and undo now allocate fewer temporary arrays. For an edit to existing days with unchanged flow, cycle context, usual length and estimate settings, the app can reuse the current date index and cycle calculation. Creating or removing a day, changing a cycle input, merging another window’s data or rolling over the date requires a fresh calculation. The [model checks](../tests/undo.test.js) compare eligible results with a complete recalculation.

After Android verifies a background write, it signals the WebView without including any data or receipt. The editor then checks the result for its own ticket. A timer covers missed notifications and older hosts. The [writer tests](../tests/journal-store.test.js) check that duplicated or premature notifications cannot confirm a pending or conflicting write. The matching [browser exercise](../tests/android-writer-browser.js) covered delayed and failed writes, locking, retries, disjoint edits and conflict review in both languages.

The Node 24.18.0 [edit benchmark](../tests/edit-performance.js) measured 60 edits to a 1,825-day journal after ten warm-ups. Median CPU time for copying, editing, validation, serialization and computing undo changed from 2.08 to 1.86 ms. The p95 changed from 2.87 to 2.46 ms. This excludes encryption, storage and UI work.

### Device measurements

Each [native run](../tests/android/assets/history.js) opened Calendar, returned to Today, opened the editor and saved a note 20 times. It expanded the month, locked and reopened the journal, then compared all 1,825 days. The harness measured preparation up to the encryption call, encryption itself, the remaining work through storage verification, and the interval from closing the editor through two animation frames. The intervals include scheduling delays. Percentiles are independent and cannot be summed.

The Android 16 emulator used a 1080 × 2280 display at 440 dpi. The first four runs used the earlier APK first. After reboot, upgrade and recovery tests, the last pair reversed that order. Host load, boot activity and scheduling varied. Times below are milliseconds, listed in run order. The gap column is the p95 of each save’s longest interval between animation callbacks.

| Android build | Editor p95 | Preparation p95 | Encryption p95 | Persistence p95 | Finish p95 | Whole save p95 | Longest save | Gap p95 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.73.0 | 582 | 608 | 89 | 408 | 680 | 1,400 | 1,967 | 552 |
| 0.73.0 | 341 | 561 | 68 | 251 | 624 | 1,019 | 2,411 | 441 |
| 0.74.0 | 242 | 297 | 50 | 162 | 291 | 1,158 | 2,011 | 612 |
| 0.74.0 | 303 | 307 | 40 | 167 | 480 | 742 | 2,268 | 559 |
| 0.74.0 | 127 | 175 | 23 | 119 | 215 | 365 | 2,124 | 221 |
| 0.73.0 | 157 | 198 | 37 | 113 | 185 | 461 | 2,145 | 245 |

All 60 saves in the three 0.74.0 runs produced a completion event and passed readback. The last pair had similar launch times of 3,781 and 3,884 ms. In that pair 0.74.0 had lower editor and save p95, although its persistence and finish p95 were slightly higher. The longest preparation intervals were 1,999 and 2,055 ms. Both builds still had individual saves above two seconds. The first four runs also showed substantial variation in pauses between frames. Isolating time waiting for the writer lock from main-thread delays on real devices remains a priority. The samples cannot establish a typical speedup on phones.

After the emulator shut down, Windows WebView2 opened the editor in 34 ms at p95 in both languages. Whole-save p95 was 52 ms in English and 50 ms in Persian. All 20 edits per language matched after locking and reopening. In Chrome, [50 offline edit cycles](../tests/endurance.js) per language passed with save-to-close p95 of 88 and 86 ms respectively.

In a separate Chrome comparison, the editor opened 21 times per language and version. The first opening was measured separately. For repeat openings, the p95 time spent in the opening handler fell from 4.0 to 3.8 ms in English and from 6.4 to 4.2 ms in Persian. The time through two animation frames stayed close to 30–31 ms at p95. Deferring the artwork moved some work to opening All sections. Its p95 rose from 3.7 to 4.8 ms in English and from 4.6 to 5.0 ms in Persian. Opening Symptoms took at most 2.5 ms at p95 in the new build.

### Regression and recovery checks

- All 263 Node tests, 55 Edge workflows and 658 Chrome layout checks passed. The keyboard and forced-color journeys covered English and Persian. The bilingual moderator kit passed the 11 synthetic task and scoring checks. These exercises do not measure first-time participant success.
- Windows WebView2, web and Android upgraded from 0.73.0. Android retained the encrypted journal across a reboot, scheduled a wakeup before launch and delivered the reminder. Tokyo and Tehran both kept the reminder at 19:37 local time. With TalkBack enabled, eight passphrase edits were masked. Both languages passed label and focus checks.
- Android persisted an edit through a blocked write, screen cover and lock. Separate processes checked interrupted writes, overlapping requests, stale tickets and retry. A 12,582,928-byte replacement failed with 4,173,824 bytes available on the disposable emulator. The original survived and the retry was verified after space was released.
- WebView2 passed file selection, cancellation, quota exhaustion, encrypted recovery and retry. A backup went from Windows through offline web, the Android system picker and another offline web profile. All records and settings matched. The local host check covered the root and 60 assets. Distribution checks verified all 60 client files across the three builds, 334 Windows files, Android version code 75, permissions and development signatures. The [release checklist](release-readiness.md) describes the remaining physical-device and independent reviews.

## Calendar accessibility · 0.73.0

A Chrome comparison with forced colors at 390 × 844 reproduced two problems in **Today → View month**. All 35 dates in December 2026 were Tab stops and the recorded days looked blank. The period and entry keys also disappeared from the log editor’s legend.

The expanded month now has one date in the Tab order. Arrows move by day or week, Home and End reach week boundaries, Page Up and Page Down change months, and Enter or Space opens the focused day in Calendar. Swiping across the grid follows the displayed calendar direction. Closing the panel removes the dates.

A short bar shows a saved period, a ring shows spotting and a dot shows other information. An estimated start keeps its dashed outline. The spotting key only appears when the visible dates include spotting. The date’s accessible name includes the saved flow and omits notes.

### Checks with synthetic records

- The [offline browser exercise](../tests/calendar-access-browser.js) passed in Chrome and Edge at 320 × 700 with forced colors in English and Persian. It crossed New Year and Nowruz with the keyboard and touch, checked focus after opening a date, verified that browsing preserved the encrypted bytes, and exercised spotting inside an estimate. It checked the keys in Today, Calendar, Log entry and the period picker. Screenshots at 320 and 390 CSS pixels were also inspected.
- [Month tests](../tests/month.test.js) checked the earliest and latest supported dates in all four calendar formats, including unavailable days outside the allowed range. They also distinguished spotting alone from spotting with pain zero and checked that a private note stayed out of the grid.
- All 261 Node tests, 55 Edge scripts including startup and recovery, and 658 Chrome layout checks passed. The keyboard journeys covered both languages, forced colors and reduced motion. The bilingual moderator kit passed all 11 synthetic task and scoring checks. Manual screen reader and first-time participant sessions remain open.
- Web and Windows WebView2 upgraded from 0.72.0 with encrypted data. The hosting test covered the root and 60 files, offline navigation and blocked embedding. Distribution checks verified 60 web files, 334 Windows files, Android version code 74, permissions and development signatures. All three builds contain the same client.
- Android 16 upgraded from 0.72.0, kept the encrypted journal across a reboot, scheduled a native wakeup before relaunch and delivered the Persian reminder. The reminder followed 19:37 local time in Tokyo and Tehran. The Android journal run verified a single Tab stop on the current date, undo and redo with the month open, Persian picker focus after Back, a blocked save and erasure. Separate processes exercised interrupted writes and recovery. With TalkBack enabled, eight passphrase edits were masked and the English and Persian label and focus checks passed.

- [Transfer](../tests/portability.ps1) passed from Windows through an offline web profile and the Android picker to a second offline web profile. All records and settings matched. A 12,582,928-byte replacement failed with 4,182,016 bytes free in the disposable emulator. The original survived and retry passed once space was released.

### Performance with five years of entries

Each [history run](../tests/android/assets/history.js) switched from Calendar to Today, opened the editor and saved 20 times, expanded Today’s month, locked, reopened and compared all 1,825 encrypted days. Each expansion checked today’s saved marker and its single keyboard stop. Times below are milliseconds through two animation frames.

The Android 16 emulator took 19,073 ms to reach the controls immediately after the upgrade, while other checks were running. The older APK took 16,717 ms on the baseline step. The separate history run reached controls in 3,917 ms. Calendar, Today, editor and save p95 were 148, 219, 549 and 1,008 ms respectively. The first editor opening took 1,747 ms and the slowest save took 3,420 ms. These are isolated samples on a virtual device. They cannot establish a change in real phone performance.

On Windows WebView2, individual Calendar openings took up to 2,527 ms in the first run and 1,183 ms in the second while the emulator was active. After shutting down the emulator, Calendar p95 was 34 ms in English and 33 ms in Persian. Today and the editor were both 34 ms at p95 in both languages. Save p95 was 50 and 51 ms respectively. Today’s month expanded in 58 and 50 ms. The longest Calendar opening in that final run took 217 ms. The earlier outliers still warrant investigation under load.

## Startup and Today · 0.72.0

Startup requests two stylesheets instead of 22. Chrome parsed all 2,172 existing rules in the same order, plus two new readiness markers. The [startup tests](../tests/startup-browser.js) truncated each file separately with valid CSS still present. The journal stayed closed, recovery remained available and retry worked with the complete files. Offline repair, another open tab and the original encrypted bytes were also checked.

Today initially built 35 hidden date buttons in the comparison month. It now builds none until **View month** opens and releases them on collapse. Browsing updates just the month and keeps keyboard focus on the relevant control. The [Today tests](../tests/today-browser.js) check the saved entry, encrypted bytes, focus and surrounding screen in English and Persian.

### Android launch and navigation

The [native history test](../tests/android/assets/history.js) ran three times per APK on the same disposable Android 16 emulator at 1080 × 2280 and 440 dpi. Each run opened Calendar and Today 20 times, saved 20 edits, expanded the month, locked, reopened and verified all 1,825 synthetic days. Each cell below lists the three observations in run order, in milliseconds.

| Measurement | 0.71.0 | 0.72.0 |
|---|---:|---:|
| Activity launch to observed controls | 4,014 / 4,542 / 2,939 | 1,721 / 3,409 / 3,617 |
| Document start to controls | 2,169 / 2,541 / 1,562 | 804 / 652 / 495 |
| Return to Today, synchronous work p95 | 103 / 62 / 55 | 9 / 11 / 13 |
| Return to Today through two animation frames p95 | 204 / 119 / 116 | 72 / 81 / 86 |
| First month expansion through two frames | 187 / 137 / 144 | 41 / 41 / 100 |

The two launch clocks overlap. The previous APK ran first, so emulator warm-up and host load may have affected the comparison. The new APK still had individual Today returns up to 701 ms, an editor opening of 751 ms and a save of 1,803 ms. Entry-level physical devices and longer sessions remain important.

### Chrome and Windows

The [Chrome comparison](../tests/launch-performance.js) alternated the archived clients on loopback with 12 fresh profiles per version, six per language at 390 × 844. After the first visit it reloaded offline with an encrypted five-year journal and verified the stored bytes after browsing. Values are milliseconds.

| Measurement | 0.71.0 median | 0.72.0 median | 0.71.0 p75 | 0.72.0 p75 |
|---|---:|---:|---:|---:|
| First visit to date buttons | 84.7 | 74.7 | 91.9 | 88.3 |
| Offline reload to unlock field | 38.3 | 39.6 | 42.1 | 41.2 |
| Return to Today, synchronous work | 3.7 | 2.4 | 4.0 | 2.9 |
| Month expansion through two frames | 33.4 | 33.3 | 33.5 | 33.4 |

Windows WebView2 completed the same 20-edit history exercise once per language and version. Returning to Today took 6 ms of synchronous work at p95 in both languages on 0.71.0 and 5 ms on 0.72.0. Elapsed p95 through two frames changed from 37 to 34 ms in English and 34 to 35 ms in Persian. The new build expanded the month in 57 and 61 ms respectively. The packaged Windows smoke test reached its first usable controls in 2,772 ms and in 2,358 ms on the final rebuild.

In eight Chrome visits per language, p75 LCP was 148 ms in English and 136 ms in Persian. Corresponding p75 CLS was 0.00048 and 0.00380. The p75 slowest recorded event was 48 ms in both languages. These are local lab results. Field INP remains unmeasured. Fifty offline edits per language on 1,825 days passed with save-to-close p95 of 82 and 87 ms respectively.

### Regression and recovery checks

- All 259 Node tests and 54 Edge browser scripts passed. Chrome checked 658 layouts. Bilingual keyboard, forced colors, offline upgrade, Persian restore and startup recovery checks passed. The moderator kit passed all 11 synthetic observations and scoring checks.
- Android upgraded from 0.71.0, retained the encrypted journal, rescheduled an alarm before launch after reboot and delivered the reminder. The local-time test followed 19:37 in Tokyo and Tehran. Hardware Back, Persian picker focus, undo, redo, blocked saves, erasure and eight masked TalkBack password edits passed.
- A 12,582,928-byte replacement failed with 4,190,208 bytes available on the isolated emulator. The original survived and the retry was verified after space was released. Separate Android processes checked interrupted writes, overlapping changes and stale receipts.
- The [transfer exercise](../tests/portability.ps1) restored a Windows backup offline in Chrome, passed it through the Android document picker and verified the exported journal in another offline web profile. All original records and settings matched. Windows upgrade, picker cancellation, failed writes and storage recovery also passed.
- The offline manifest covers 59 assets. Package verification compared all 60 client files across the web ZIP, Windows ZIP and Android debug APK (version code 73). After the device runs, a final rebuild normalized the last line ending of `style.css` for reproducible checkouts. File comparisons confirmed only that newline, the worker’s style hash and build ID, and Android signing metadata changed. The final Windows smoke test and web upgrade, hosting and recovery checks were repeated. Local integrity checks do not establish publisher identity. See the [release checklist](release-readiness.md) for the remaining participant, clinical, security and distribution work.

## Date selection and storage · 0.71.0

On phones, closing the month used to leave an unfinished Solar Hijri selection hidden. A subsequent review or save could be blocked. Closing the picker now releases its options and preserves the applied date and answers. [Browser coverage](../tests/draft-browser.js) checks Escape, Android Back, switching to Week, rotation with the selector open, keyboard focus, draft review, cancel and save. No date changes until the user applies a selection or chooses a calendar day.

### Editor measurements

The [offline comparison](../tests/editor-open.js) alternated the two packaged clients on separate loopback origins in Chrome with a 390 × 844 viewport. Each language used an encrypted 1,825-day journal. The test verified that the note and zero pain appeared on each opening and that closing the editor left the encrypted bytes unchanged. The first opening is separate from the next 20. Times are milliseconds.

| Language and release | Hidden date options | Layouts per open | First click handler | Repeat median handler | Repeat p95 handler | Repeat p95 through two frames |
|---|---:|---:|---:|---:|---:|---:|
| English 0.70.0 | 0 | 2 | 32.3 | 7.2 | 9.2 | 30.7 |
| English 0.71.0 | 0 | 1 | 21.6 | 4.6 | 6.0 | 30.4 |
| Persian 0.70.0 | 171 | 2 | 25.8 | 9.2 | 15.6 | 30.0 |
| Persian 0.71.0 | 0 | 1 | 14.4 | 5.2 | 6.7 | 29.8 |

The editor now arranges the initial view before displaying the dialog. Edge independently reported two layouts per opening on 0.70.0 and one on 0.71.0 in both languages. Chrome performed less synchronous work. Elapsed time through two animation frames was similar at p95. These synthetic clicks and layout counts do not measure field interaction latency.

The [native history test](../tests/android/assets/history.js) now allows Today two animation frames to appear before opening the editor. It reports Today separately. Earlier results with the old timing boundary are not directly comparable. Each run below performed 20 encrypted edits, locked, reopened and compared all 1,825 records on one Android 16 emulator at 1080 × 2280 and 440 dpi.

| Release and run | First open | Slowest repeat | Editor p95 | Handler p95 | Save p95 | Slowest Today |
|---|---:|---:|---:|---:|---:|---:|
| 0.70.0 A | 1,800 | 1,032 | 1,032 | 324 | 1,845 | 1,537 |
| 0.70.0 B | 403 | 1,192 | 702 | 348 | 2,984 | 976 |
| 0.70.0 C | 180 | 442 | 426 | 196 | 1,053 | 1,415 |
| 0.71.0 A | 225 | 358 | 316 | 160 | 842 | 2,755 |
| 0.71.0 B | 79 | 332 | 220 | 65 | 451 | 2,703 |
| 0.71.0 C | 1,505 | 273 | 273 | 162 | 689 | 1,445 |

The older APK ran first. Emulator warmup and concurrent test load varied substantially. These timings do not isolate the effect of this change. In the 1,505 ms opening, the click handler accounted for 90 ms. One save took 3,139 ms. Physical-device testing of startup, rendering and storage remains a priority.

WebView2 verified all 20 edits per language and the decrypted records. On 0.71.0 the first opening took 50 ms in English and 274 ms in Persian. The slowest repeats took 34 and 41 ms. Chrome completed 100 offline edits with save-to-close p95 of 94 and 86 ms. Eight Chrome visits per language gave p75 LCP of 168 and 184 ms, CLS of 0.00048 and 0.00380 and a slowest recorded event of 64 ms at p75 in both. These local runs cannot establish field INP, LCP or CLS.

### Low storage and release checks

The [capacity test](../tests/android/RecoveryTest.java) constrained free space on a disposable Android emulator to 3,072,000 bytes for a 12,582,928-byte replacement. The installed writer reported failure and preserved the original scratch journal byte for byte. After the temporary reservation closed, the retry succeeded and the complete replacement matched. This exercised the native storage layer with synthetic bytes. It did not test sudden power loss or a real phone.

- Upgrades from 0.70.0 passed on web, WebView2 and Android. The Android emulator preserved its journal through process exit and reboot, verified a backup via the native picker and delivered a reminder. Its first launch after reboot took 9,376 ms to reach usable controls.
- The first Android picker check used a scripted click. The year field was the active element, but the WebView lacked focus. An emulator system service also restarted during diagnosis. After reboot, the [instrumentation](../tests/android/JournalTest.java) checked the button was unobscured and sent a touchscreen tap. The Persian year field received focus. Hardware Back closed the picker, returned focus to its button and preserved both the date and the original encrypted bytes. The entire journal suite passed, including locking during a blocked save. The reminder followed 19:37 local time in Tokyo and Tehran.
- With TalkBack enabled, Android exposed eight masked password edits. Field labels and focus passed in both languages. The [encrypted transfer test](../tests/portability.ps1) went from Windows through an offline web profile, the Android system picker and another offline web profile. All records and settings matched. Separate Android processes also passed interrupted-write recovery, concurrent replacement, stale receipt rejection and retry.
- 257 Node tests and 54 Edge browser scripts passed. Chrome checked 658 layouts. English and Persian forced-color keyboard journeys passed at 320 × 256 and 390 × 700. Opening the daily editor, switching dates and showing the month each took less than 35 ms at p95 in the separate Chrome five-year interaction benchmark.
- Windows passed zoom, simulated session changes, file selection and cancellation, quota recovery, retry and backup verification. The hosting test checked 80 files plus the root on loopback. Package checks covered all three development builds. A deployed origin, production publisher identity and independent reviews remain open.
- The bilingual moderator kit passed all 11 synthetic task and scoring checks. The time-ordered estimate scorer ran on synthetic fixtures. The [release checklist](release-readiness.md) distinguishes these exercises from participant research and clinical evaluation.

## Mobile logging · 0.70.0

The phone editor starts with seven nearby dates. It creates the month on expansion or when a wider layout needs it. The [week](../tests/entry-week-browser.js) and [reading](../tests/entry-readings-browser.js) tests checked browsing without allocating hidden dates, keyboard and swipe navigation, expansion, a wider viewport, draft continuity and a saved pain score of zero in English and Persian.

On Android, established daily and weekly edits can now wait for disk verification without blocking the WebView on the file lock. The [native writer](../android/JournalStore.java) compares the full previous file, writes through AtomicFile and reads back the result. The editor requires confirmation for that specific request. First saves, migration, restore, protection changes and erasure retain their previous storage path.

### Five years of encrypted records

Each row covers 20 edits to 1,825 days on the same Android 16 emulator with a 1080 × 2280 display at 440 dpi. The [test](../tests/android/assets/history.js) reopened the journal after locking and compared all records. These are the last two baseline runs and both runs on the final APK. All durations are in milliseconds.

| APK and run | Initial month buttons | Click handler p95 | Editor p95 | Editor max | Frame gap p95 | Save p95 | Save max |
|---|---:|---:|---:|---:|---:|---:|---:|
| 0.69.0 A | 35 | 49 | 131 | 959 | 197 | 292 | 330 |
| 0.69.0 B | 35 | 61 | 147 | 994 | 225 | 309 | 1,272 |
| 0.70.0 A | 0 | 42 | 121 | 1,018 | 173 | 315 | 345 |
| 0.70.0 B | 0 | 58 | 129 | 1,418 | 124 | 263 | 472 |

Editor and save times include two animation frames after the interface changed. Frame gap is the longest pause between animation callbacks in each save. The two new runs showed smaller p95 gaps. Total save time overlapped and the slowest editor opening was longer. Host load varied, particularly after boot. Earlier baseline runs reached 1,555 ms for save p95. These small samples cannot establish a typical speedup. Test cold starts and sustained use on entry-level hardware before setting a performance rating.

- In separate WebView2 profiles, the final packaged client passed all 20 edits per language and a full comparison. English and Persian editor p95 were 31 and 44 ms. Save p95 was 51 and 56 ms. Under concurrent test load an earlier English run reached 2,950 ms for one save.
- Chrome completed 50 offline edits per language and verified the reopened history. Automated save-to-close p95 was 98 ms in English and 87 ms in Persian. Opening the daily editor and expanding the month each took about 33–34 ms at p95 in the separate five-year editor benchmark.
- Eight local Chrome visits per language gave p75 LCP of 144 and 168 ms and p75 CLS of 0.00048 and 0.00380 in English and Persian respectively. The p75 slowest recorded event was 48 ms in each. Field INP, LCP and CLS remain unmeasured.

### Save safety, upgrades and accessibility

- The [installed journal test](../tests/android/JournalTest.java) held the native file lock while an encrypted edit was pending. Progress appeared, the screen responded to a cover and lock request and the accessibility tree showed the locking message without either synthetic note. After releasing the writer, unlocking showed the saved edit. Separate processes exercised an interrupted write and recovery. Overlapping requests, a competing replacement, stale receipt and retry passed.
- [Controlled Android writes](../tests/android-writer-browser.js) in Chrome and Edge covered a failed save, retained answers, retry, weekly zero, disjoint edits and review of conflicting answers. When another writer won during a screen lock, the app reloaded without sending a second write. The competing journal remained intact.
- Upgrade checks from 0.69.0 passed on web, WebView2 and Android. The Android emulator preserved its journal through process exit and reboot, verified an export through the system picker and delivered a reminder. The schedule stayed at 19:37 local time in Tokyo and Tehran. The first launch after reboot took 5,946 ms to reach usable controls.
- The initial password check captured no edit events with TalkBack off. With TalkBack enabled, instrumentation observed eight masked password edits and verified field labels and focus in both languages. Manual listening, magnification and physical target checks remain open.
- 257 Node tests and 54 Edge browser scripts passed. Chrome checked 658 layouts across both languages. Keyboard and forced color journeys passed at 320 × 256 and 390 × 700. Windows picker cancellation, overwrite checks, quota recovery, zoom and simulated session changes passed. The hosting test checked the root and 80 assets on loopback.
- Android successfully exported and restored the unsaved period after a simulated staging-file failure. A separate [transfer check](../tests/portability.ps1) took an encrypted backup from Windows through an offline browser, the Android system picker and another offline browser. The final journal and settings matched the Windows originals.
- The bilingual study kit passed practice-file, observation, scoring and export checks for 11 tasks. The time-ordered estimate scorer ran on synthetic examples. Neither test measures real participant outcomes. See the [remaining release criteria](release-readiness.md).

The following 0.69.0 results are from 28 December 2026.

## Startup and offline repair · 0.69.0

The [startup test](../tests/startup-browser.js) used isolated Chrome and Edge profiles on a loopback subpath. It replaced a cached translation script with different JavaScript. The modified script never ran. With the network unavailable, repair reported the failure and retained keyboard focus. After reconnection, repair restored offline access. Removing a stylesheet kept the partially styled journal closed. Removing the launch document produced a bilingual retry page without scripts. Both files could be fetched again and used offline.

The test then removed the main module and deployed a different release. Applying the new version was blocked while a second tab held an unfinished edit. After closing that tab, the test applied the verified update offline, compared the encrypted journal byte for byte, unlocked it and confirmed the original note. No repair action requested a passphrase or cleared storage. A working browser profile and a previously installed service worker are needed for offline repair.

- Delayed module loads on simulated Windows and Android origins showed a wait message and then opened normally. A failed module exposed retry without offering browser cache repair. These checks and the web recovery screens passed automated axe checks. The browser test used forced colors at 320 × 256 for the web recovery flow.
- The [Settings test](../tests/settings-browser.js) reproduced focus moving out of view when a delayed disclosure event scrolled past the estimates checkbox. Both opening cycle preferences and showing the Save bar now preserve the focused field. Forced-color keyboard journeys passed in English and Persian at 320 × 256 and 390 × 700 in Chrome and Edge. The layout runner checked 658 screen, language and viewport combinations during development.
- The Edge run covered all 51 standard workflows plus failed-save recovery and startup. Two tests needed corrections. The draft check now looks for the current quota warning and recovery action. The restore check waits for the other tab to reload and lock after the key changes. Both passed on rerun in Chrome and Edge. The moderator rehearsal exercised 11 tasks and seven synthetic files per language. Participant, screen-reader and language review remain open.
- Web and WebView2 upgrades from 0.68.0 retained the encrypted journal and reminder. The Windows picker and quota recovery checks passed, and the packaged executable reached usable controls in 2.50 seconds. Local distribution checks verified the three digests, 80 web files, 354 Windows archive members, Android version code 70, the permission list and development signatures. The extracted web build passed the loopback header, offline and embedding checks.

### Launch and interaction measurements

The [launch comparison](../tests/launch-performance.js) used 12 fresh Chrome profiles per build, alternating the two languages and build order. The offline reload opened the unlock form for 1,825 encrypted days. Times below measure navigation to the first relevant control in the document. They exclude browser startup, paint and passphrase work. The final package matched the measured client byte for byte.

| Web build | First visit median / p75 | Offline unlock form median / p75 |
|---|---:|---:|
| 0.68.0 | 77 / 81 ms | 36 / 38 ms |
| 0.69.0 with stylesheets in the body, discarded | 147 / 165 ms | 52 / 55 ms |
| 0.69.0 packaged | 72 / 78 ms | 35 / 40 ms |

Moving stylesheets back to the document head removed the large regression in this sample. Small differences between releases are sensitive to host load. In a separate WebView2 test with 1,825 days, each language completed 20 edits, relocked and matched all records. English and Persian p95 times were 37 and 36 ms for Calendar, 33 ms each for opening the editor, and 54 and 53 ms for saving. The longest Calendar interaction took 280 ms.

The final local Chrome sample included eight visits per language. The 75th percentile largest contentful paint was 132 ms in English and 144 ms in Persian. The corresponding layout shift scores were 0.0005 and 0.0028. The 75th percentile of each visit’s slowest recorded event was 48 ms in both languages. These are scripted lab results. Field INP, network conditions and performance on entry-level devices remain unmeasured.

The period picker benchmark measured 30 repetitions of each action with five years of synthetic history. English and Persian p95 times through two frames were at most 37 ms, including month changes, range changes, undo and flow adjustments. In a separate encrypted browser run, all 50 offline edits per language survived reopening. Save to editor close took 92 ms at p95 in English and 79 ms in Persian. All 255 Node tests passed.

### Android upgrade and restart

The [Android 16 emulator rehearsal](../tests/android/upgrade.ps1) installed 0.69.0 over 0.68.0. It verified the original encrypted bytes, unlocked, saved an edit and confirmed the edit after immediate process restart and reboot. The reminder returned before opening Mahora. The system picker handled cancellation and export, then reopened the file and verified it without changing the journal. A background reminder arrived in Persian with secret lock-screen visibility.

| Final APK stage | Activity launch to observed controls | Document navigation to controls | Unlock |
|---|---:|---:|---:|
| After upgrade | 1,640 ms | 981 ms | 382 ms |
| Immediate restart | 1,444 ms | 910 ms | 422 ms |
| First launch after emulator reboot | 3,255 ms | 1,807 ms | 350 ms |
| Background reminder test | 2,611 ms | 891 ms | 385 ms |

The activity and document clocks overlap. The activity timing includes the test harness polling for controls. The 3.26-second reboot result is one observation under variable host load. It cannot establish that the earlier 16.55-second outlier has been eliminated.

The reminder followed 19:37 local time in Tokyo and Tehran. Two separate test processes passed the interrupted-write and recovery check. A fresh profile then passed the native journal workflow including 200% text checks, period ranges, individual flow amounts, draft review, undo, redo, selective import, locking and erasure.

With 1,825 encrypted days, all 20 Android edits survived relocking and full record comparison. Calendar, editor and save times at p95 were 89, 180 and 444 ms respectively. The longest editor open took 1,273 ms and the longest save took 1,020 ms. These outliers still need profiling on physical devices. See the [remaining release checks](release-readiness.md).

## Recovery after a failed journal save · 0.68.0

- The new [recovery test](../tests/recovery-copy-browser.js) exhausted local storage in fresh offline Chrome and Edge profiles in English and Persian. The original encrypted journal remained byte-for-byte unchanged. The downloaded file opened with the separate backup passphrase, included the attempted note and preserved earlier flow, notes, a zero pain score, an empty symptom list and cycle settings. The test restored the file in another profile and separately retried the original edit after releasing space.
- The same test checked that changing a draft removes the old export option and that a change in a second tab blocks a stale export. A failed first save without app protection still required a passphrase for the recovery file. Simulated native cancellation, screen cover, lock and late file results left no recovery controls on the lock screen.
- In a temporary [WebView2 profile](../tests/windows/WebPicker.cs), the test exhausted the real origin quota. The app’s Windows file writer saved an encrypted recovery file under a separate name in the test directory. Decryption showed the attempted edit and the previous zero pain score. Returning to the draft kept the original saved journal intact. Retrying succeeded after space was released. The file selection checks also passed cancellation, selection and cancellation of a replacement file. The packaged executable reached usable controls in 2.58 seconds in a separate smoke run.
- On a new Android 16 emulator, the [native recovery test](../tests/android/JournalTest.java) made the temporary file path unavailable for a first period save. No journal was committed. The system picker saved `Mahora-recovery.json`, the app verified the written file, and the tester reopened it and restored the period start as cycle day one. The staging blocker was confined to the empty test profile. Physical disk exhaustion, interrupted power and third-party document providers still need testing.
- The layout runner found a partially obscured control on the Persian failed-save screen. The error and recovery action now sit above the daily and weekly editor buttons. All 658 Chrome layout checks passed after the change, covering 47 states at seven sizes per language. They include the failed save, recovery form and export result. Forced-color keyboard journeys passed in English and Persian at 320 × 256 and 390 × 700. Actual Narrator and TalkBack announcements still require a human check.
- All 255 Node tests and 51 registered Edge workflows passed during development. The final targeted runs covered daily, weekly and period write failures, recovery, ordinary backups, selective and full restore, screen privacy and export. The bilingual moderator rehearsal checked seven synthetic files and eleven tasks per language. It produced no participant evidence.
- The web and WebView2 clients retained the journal and reminder when upgrading from 0.67.0. The unpacked web build passed local header, asset, offline and embedding checks. The distribution check verified all three digests, 80 web files, 354 Windows archive members and the Android development package with version code 69.
- The [Android upgrade rehearsal](../tests/android/upgrade.ps1) preserved the encrypted journal from 0.67.0, saved a new edit and retained it through process restart and reboot. The reminder returned before opening Mahora. The picker passed cancellation and verification, the Persian notification arrived in the background, and the 19:37 reminder followed local time in Tokyo and Tehran. Activity launch to usable controls took 1.68 seconds after installing the update and 16.55 seconds on the first launch after reboot. These emulator results leave physical-device performance open.

Recovery uses the existing encrypted backup format and 10 MB limit. It needs a readable prior journal or a confirmed empty profile and a writable file destination. A downloaded copy must be checked before clearing any data. See the [remaining release checks](release-readiness.md).

## Journal edits and interrupted writes · 0.67.0

- The [bilingual storage test](../tests/privacy-status-browser.js) held the journal lock, checked the delayed save label and live status, simulated a failed Android write, and retried with the draft intact. The saved file decrypted to the new answer and the original unrelated entry. The simulated bridge recorded one read before replacement and the usual refresh when the dialog closed. In 0.66.0 the app requested three full reads before replacement. The native writer still compares the file under its lock, syncs and rereads the result.
- The [recovery test](../tests/android/RecoveryTest.java) used the installed Android store with a separate scratch folder. One process synced part of a replacement and exited without committing it. A different process recovered the original, rejected a stale deletion, committed a retry and verified the erasure marker. The test exercises [Android’s AtomicFile](https://developer.android.com/reference/android/util/AtomicFile) on an emulator. Actual power loss and a completely full disk remain untested.
- The Android 16 journal run passed with the system font scale set to 1.5. It included 200% WebView text checks on Today, Log entry and Calendar, encrypted edits, undo and redo, selective import, reminder scheduling and cancellation, and erasure. The original system font scale was restored.
- The [Android upgrade](../tests/android/upgrade.ps1) from 0.66.0 preserved the encrypted journal byte for byte. A new edit survived immediate process restart and reboot. The reminder was scheduled before reopening the app. The file picker passed cancellation, retry and verification without import. A background Persian notification passed the content and lock-screen visibility checks. The [time-zone test](../tests/android/timezone.ps1) confirmed 19:37 local reminders in Tokyo and after returning to Tehran.
- The [weekly editor](../tests/week-checkin-browser.js) also passed the delayed save check in both languages. A simulated full disk restored the original button label, kept the review open and left the encrypted journal untouched. Retry and undo preserved the other answers.
- All 255 Node tests passed, including Gregorian month boundaries over a 400-year cycle, invalid dates, snapshot conflicts, undo and edit isolation. All 51 registered Edge workflows and 616 Chrome layout checks passed. The English and Persian forced-color keyboard journeys passed at 320 × 256 and 390 × 700. The synthetic moderator rehearsal verified seven files and eleven timed tasks in each language. Manual screen reader sessions and participant results remain open.
- The web and Windows upgrade tests retained the encrypted journal and reminder from 0.66.0. The installed Windows client reached controls in 2.64 seconds in a fresh test profile. The WebView2 file picker passed cancellation, selection, retaining the previous selection and backup verification without restore. The extracted web build passed the local header, content, offline and embedding checks. Distribution checks verified 80 web files, 354 Windows archive members and the Android development APK with version code 68.

### Measurements with 1,825 synthetic days

The [edit benchmark](../tests/edit-performance.js) alternated the two extracted releases, warming up with ten edits and measuring 60 more for each. The median time to prepare a draft, replace one day, validate and serialize the journal and capture undo fell from 6.03 ms to 1.97 ms on Node 24.18.0. The p95 fell from 7.20 ms to 2.36 ms. Serialized journals matched for each edit and undo restored the original. These timings exclude encryption, persistent storage and interface work.

The [Android workload](../tests/android/assets/history.js) ran three times per APK on the same Android 16 emulator with four virtual cores, 4 GB of memory, software graphics, Vulkan disabled and a 720 × 1440 display at 280 dpi. Each run checked 20 saves and compared all records after relocking and unlocking. Times are milliseconds. Calendar, editor and save each include two animation frames. The table follows execution order.

| Version | Start to controls | Unlock | Calendar p95 / max | Editor p95 / max | Save p95 / max |
|---|---:|---:|---:|---:|---:|
| 0.66.0 | 13,865 | 993 | 517 / 1,417 | 1,090 / 1,418 | 1,550 / 4,370 |
| 0.67.0 | 6,886 | 1,034 | 281 / 291 | 504 / 936 | 928 / 2,934 |
| 0.67.0 | 1,701 | 336 | 75 / 79 | 147 / 2,273 | 307 / 493 |
| 0.66.0 | 1,766 | 348 | 85 / 102 | 134 / 1,025 | 255 / 1,291 |
| 0.66.0 | 1,945 | 321 | 111 / 1,151 | 161 / 226 | 413 / 3,326 |
| 0.67.0 | 1,656 | 361 | 70 / 1,071 | 131 / 1,416 | 321 / 455 |

The first pair ran during heavy background activity. The emulator’s one-minute load average before each run was 34–40 in that pair and 5–7 in the later pairs. Browser checks shared the host. Full save times varied and one pair favored 0.66.0. These measurements do not establish an Android speedup on physical devices. Investigate long stalls on entry-level hardware.

The [Windows test host](../tests/windows/History.cs) measured 20 encrypted edits per language and compared every day after unlocking again. English and Persian save p95 values were 51 ms and 50 ms, with maxima of 98 ms and 80 ms. The [browser endurance test](../tests/endurance.js) completed 50 offline edits per language with save-to-close p95 of 90 ms and 91 ms respectively.

In eight [browser lab visits](../tests/web-vitals.js) per language, p75 LCP was 180 ms in English and 184 ms in Persian. The corresponding p75 CLS values were 0.00048 and 0.00280. The p75 of the slowest recorded event was 64 ms in both languages. These loopback tests cannot establish field INP or real network performance.

## Backup comparison, erasure and five-year performance · 0.66.0

Tested 27 December 2026.

- The [backup workflow](../tests/backup-browser.js) used encrypted synthetic files offline in English and Persian. Tests distinguished a matching backup, extra answers, changes to settings and missing or different answers. They verified that the comparison hides notes, stays unavailable until unlock, and exports the current journal when opened from a restore warning. Cancelling leaves the original ciphertext untouched.
- The erase screen offers a separate backup or check before deletion. Tests rejected a lowercase confirmation, checked that a failed journal deletion preserved the original reminder, and verified that the old journal disappeared from view with a warning when a separate preference could not be removed. The failure cases use simulated storage errors in isolated browser contexts.
- All 251 Node tests and 51 registered Edge workflows passed during development. The [layout runner](../tests/layout-browser.js) checked 44 states at seven sizes in each language, including the erase screen, a matched backup, a differing backup and a full restore with expanded settings. All 616 checks passed. The final targeted runs included backup comparison, cancellation, erasure failures and the forced-color keyboard journey at 320 × 256 and 390 × 700 CSS pixels.
- On a new Android 16 emulator, the [native journal test](../tests/android/JournalTest.java) passed encrypted entry, draft review, undo and redo, selective import, note preservation, estimates, calendar, 200% WebView text checks and erasure of the synthetic journal. Android System UI stalled at startup and required choosing Wait. The measured activity-to-controls time was 13.43 seconds under that load.
- In a separate [Android upgrade test](../tests/android/upgrade.ps1), replacing 0.65.0 preserved the encrypted journal byte for byte. A new edit survived immediate process restart and reboot. The scheduled alarm was present before opening 0.66.0 after both installation and reboot. The test received a Persian notification with secret lock-screen visibility while the app was in the background.
- After reboot, Android’s system picker passed export cancellation and retry, including a 12-second pause with the journal covered. Opening the saved encrypted file for review left the original journal unchanged.
- The [study kit](../tools/study-kit.js) now asks participants to predict what restoring a different backup would do to five saved period days. The browser rehearsal checked the bilingual fixtures, timing, exports and scoring. No participant results were collected.
- Web and WebView2 upgrade runs from 0.65.0 retained the encrypted journal and reminder. The Windows executable reached controls in 2.57 seconds in one fresh-profile smoke run. The native WebView2 picker handled cancellation, selection and cancellation of a replacement file. The extracted web build passed the local header and offline checks. The three packages passed the distribution check, including the development APK’s version code 67, permissions, SDK levels and signatures.

### Local measurements

The [WebView2 test host](../tests/windows/History.cs) measured 20 calendar visits, editor openings and encrypted saves per language with 1,825 synthetic days. Each time includes two animation frames. All days matched after relocking and reopening the journal. Numbers are milliseconds, with p95 and maximum shown together. This run used the same application code as the final build before a disabled-button color transition was removed.

| Language | Start to unlock form | Unlock | Calendar p95 / max | Editor p95 / max | Save p95 / max |
|---|---:|---:|---:|---:|---:|
| English | 2,341 | 312 | 34 / 217 | 31 / 230 | 51 / 84 |
| Persian | 2,280 | 740 | 100 / 400 | 30 / 263 | 67 / 86 |

The [browser endurance test](../tests/endurance.js) completed 50 offline edits per language on 1,825 days. The p95 from the automated save action to editor close was 73 ms in English and 82 ms in Persian.

The [Android history test](../tests/android/assets/history.js) also verified all 1,825 days after 20 edits, a lock and a fresh unlock in each run. Both runs used English on the same Android 16 virtual device with software graphics. Times are milliseconds.

| Emulator configuration | Start to controls | Unlock | Calendar p95 / max | Editor p95 / max | Save p95 / max |
|---|---:|---:|---:|---:|---:|
| 2 GB, 2 virtual cores | 28,949 | 9,378 | 710 / 796 | 1,148 / 3,665 | 2,419 / 5,032 |
| 4 GB, 4 virtual cores, Vulkan disabled | 8,327 | 1,298 | 342 / 1,439 | 414 / 1,695 | 946 / 1,150 |

The first run followed a System UI stall. The second followed a cold boot with several configuration changes. Neither isolates the effect of memory, CPU or the app version. Even the faster run showed visible delays. Profile startup, opening the editor and saving on physical entry-level hardware before making performance claims.

The [vault benchmark](../tests/vault-performance.js) processed the same 719,086-byte fictional journal in two releases on local Chrome. In the second paired run, median serialization and encryption took 14.05 ms in 0.65.0 and 4.35 ms in 0.66.0. Decryption, parsing and validation took 24.40 ms and 5.05 ms respectively. The operations used the existing keys and file format. The [standard byte conversion methods](https://tc39.es/ecma262/multipage/indexed-collections.html#sec-uint8array.frombase64) and the portable fallback read one another’s output. These results exclude persistent storage, interface work and passphrase derivation. They cannot establish field performance.

## Calendar focus, screen privacy and release checks · 0.65.0

- In English and Persian, the [keyboard journey](../tests/keyboard-journey.js) passed in Chrome and Edge at 390 × 700 and 320 × 256 CSS pixels with forced colors. The smaller viewport models the space available at 400% zoom in a 1280 × 1024 window. The test checks the center of the focused control for occlusion, the calendar button’s accessible name and description, a round trip through day details and focus after a save or unlock. A rapid return to the grid exposed a missed Enter press when the browser returned a pending promise from scrolling. Scrolling no longer blocks the next command.
- The [privacy test](../tests/screen-browser.js) first confirmed that a synthetic draft was exposed for editing, then checked that the browser accessibility tree no longer exposed it under the screen cover. The keyboard journey also checked that the covered calendar disappeared from the tree. These automated checks cannot establish what a particular screen reader announces.
- All 249 Node tests passed. The 51 registered Edge workflows and 560 Chrome layout checks passed during development. After the final scrolling fix, targeted runs repeated calendar navigation, range marking, the filtered Journal round trip, keyboard journeys and privacy checks.
- The published web and WebView2 clients upgraded from 0.64.0 with encrypted data and reminders preserved. Windows Save As and Open, cancellation and verified replacement passed against disposable local files. The [distribution check](../tools/check-distribution.ps1) verified the three package hashes, 80 web files, 354 Windows files and the Android development package’s version code 66, SDK levels, permissions and signatures.
- The [hosting check](../tools/check-host.js) passed against the extracted release on a fresh loopback server, including the root and all 80 assets. The browser also verified offline headers and rejected framing. Tests with altered and truncated files, wrong content types, redirects, cookies and missing headers failed as intended. A pre-existing development process on port 4173 still serves older headers. Start the current server on an unused loopback port for header checks. Verify any real deployment separately.

- Android 16 upgraded from 0.64.0, reopened the original encrypted journal and retained a new edit after immediate process restart. The 19:37 reminder reappeared in the native alarm list after reboot before reopening the app. The emulator queued the boot receiver after reporting boot completion. The upgrade harness now allows up to five minutes for the alarm and explicitly creates the Downloads directory on first boot before verifying that it is empty.
- The emulator’s System UI stopped responding during the first post-reboot picker run. A subsequent run exported the backup but timed out locating the file. Repeating that stage after the emulator settled passed cancellation, delayed save, byte verification, reopening the encrypted backup and checking the unchanged journal. The private Persian reminder arrived and the scheduled time remained 19:37 when switching from Tehran to Tokyo and back. These are separate successful stages. A continuous run on physical hardware is still needed.
- [Eight fresh Chrome profiles per language](../tests/web-vitals.js) on loopback produced 75th-percentile largest contentful paint of 140 ms in English and 144 ms in Persian. The corresponding layout shifts were 0.00048 and 0.00293. The 75th percentile of each visit’s slowest recorded event was 48 ms in both languages during a scripted offline period edit. Field INP remains unmeasured. One Windows smoke run with a fresh profile reached usable controls in 3.30 seconds. An earlier run during emulator startup took 6.23 seconds. On the Android emulator, the upgrade and immediate restart took 8.96 and 6.00 seconds to reach controls, respectively. Unlock took 392 and 463 ms. Treat these as individual local observations under varying load.
- A new [study kit](../tools/study-kit.js) passed the Chrome and Edge rehearsals for both languages, seven encrypted fixtures per language and eleven timed tasks. The results are synthetic and provide no participant completion rate.

## Backup picker and usability checks · 0.64.0

**Android upgrade precaution.** Before upgrading from 0.60.0 or earlier, reopen the old app, check your latest records and verify an encrypted backup.

- A cancelled file selection could close the surrounding backup form. The browser test reproduced the failure against 0.63.0. Mahora now handles a dialog cancellation separately from the file input’s event. In the [Windows test](../tests/windows/WebPicker.cs), the WebView2 system dialog opened three times. Cancelling an empty selection kept the form open, selecting a file enabled the passphrase field, and cancelling a replacement retained the chosen file. The encrypted backup verified without importing anything.
- The [cross-platform test](../tests/portability.ps1) passed Windows → offline web → Android → a fresh offline browser. The Android emulator cancelled the native Open picker, returned through the privacy cover, selected the backup on retry, locked, unlocked and exported a verified copy. All journal data and settings matched the Windows fixture.
- On the Android 16 emulator, the 0.63.0 journal survived the upgrade, an immediate restart following a new save and a reboot. The reminder was scheduled before the app was reopened. The delayed picker test passed with the privacy cover and byte verification.
- All 247 Node tests and all 51 registered Edge workflows passed. In both Chrome and Edge, a separate [keyboard journey](../tests/keyboard-journey.js) used only key presses with forced colors to record yesterday’s period, select the date on Calendar, log zero pain, cover and lock the journal, review estimates and turn them off, and preview a visit summary without exporting the notes. These checks do not measure screen reader comprehension or first-use success.
- All 560 Chrome layout checks passed across 40 screens, seven viewport sizes and both languages. In [eight fresh local Chrome profiles per language](../tests/web-vitals.js), the 75th percentile for largest contentful paint was 156 ms in each language. The corresponding cumulative layout shifts were 0.00048 in English and 0.00293 in Persian. The 75th percentile of each visit’s slowest recorded event was 72 ms and 48 ms respectively. The interaction sample is an offline period edit. Field INP remains unmeasured.
- The [moderated study kit](../tools/study-kit.js) contains eleven tasks per language and fourteen encrypted fixtures. Offline Chrome and Edge rehearsals verified all starting journals, timing, partial and complete observation files, scoring, invalid file handling and both writing directions. The review page reads observation files locally. The nine-task format from previous kits remains supported. All results came from scripts. No participant outcomes were collected.
- The web and WebView2 clients upgraded from 0.63.0 with encrypted data and reminders preserved. The extracted web build retained its test server’s security headers offline and blocked framing. The existing preview server still uses its earlier HTTP configuration. The distribution check verified all three digests, 80 web archive members, 354 Windows archive members and the Android development package’s identity, version code 65, permissions and v2 and v3 signatures.

### Five years of encrypted records on Android

The [Android instrumentation workload](../tests/android/assets/history.js) created 1,825 synthetic days on a disposable Android 16 emulator and reloaded the app. It measured 20 rounds of opening Calendar, returning to Today, opening Log entry and saving an edited note. All 1,825 entries matched after locking and unlocking again.

| Action | 95th percentile | Slowest |
|---|---:|---:|
| Open Calendar | 109 ms | 1,373 ms |
| Open Log entry | 150 ms | 1,784 ms |
| Save the encrypted edit | 372 ms | 633 ms |

Initial activity launch to available controls took 6,908 ms on the empty profile. Unlocking after loading the long history took 522 ms. Interaction times run from scripted activation to the target state plus two animation frames. Browser tests were also running on the host. This is a regression baseline for this emulator. The large outliers and save time need measurement on physical devices before making performance claims.

See the [remaining release checks](release-readiness.md) for user studies, physical devices, independent reviews and production signing.

## Export integrity and privacy · 0.63.0

**Upgrade precaution.** Before upgrading Android from 0.60.0 or earlier, reopen the old app, confirm that your latest entries are present, export an encrypted backup and check its passphrase.

- All 247 Node tests and all 51 registered Edge workflows passed. Chrome and Edge exercised the new English and Persian messages for failed, unconfirmed, mismatched and verified exports at 320 pixels. The [provider test](../tests/android/ExportCheckTest.java) checked short reads, truncation, changed contents, trailing bytes, unreadable streams and close errors with synthetic UTF-8 data.
- Chrome passed all 560 automated layout checks across 40 screens, seven viewport sizes and both languages. These checks cover selected accessibility rules. Manual screen reader and first-use sessions are still needed.
- The [cross-platform rehearsal](../tests/portability.ps1) passed again. A new Windows backup traveled through offline web, the Android system picker and a second offline browser. The decrypted journal and its settings matched the Windows source after Android verified the exported file. A separate post-reboot Android file decrypted with the latest test edit. The emulator delivered the scheduled Persian notification and kept the 19:37 reminder at the same local time in Tokyo and Tehran.
- The [Android upgrade](../tests/android/upgrade.ps1) from 0.62.0 preserved the encrypted journal and reminder. An edit survived immediate process termination and a reboot. The alarm returned before the next app launch. With default privacy settings the picker stayed covered during a deliberate 12-second wait after reboot. Cancellation, retry, byte comparison, file selection and passphrase verification all passed. A single successful rehearsal cannot establish why the earlier failure happened. Repeat on physical devices and with slow or unavailable cloud providers.
- The Windows picker harness accepted and cancelled Save As and Open, verified a replacement with Persian text and preserved the original after short, modified and extended writes. The extracted Windows ZIP passed the app smoke test. Both offline web and WebView2 clients upgraded from 0.62.0 with encrypted data and reminders intact. A first WebView2 harness run timed out during initial navigation under concurrent load. A rerun passed. Keep startup latency in the physical-device test plan.
- The [hosting test](../tests/hosting-browser.js) served the extracted web archive on a temporary loopback origin. Chrome opened Log entry offline, retained the response policy and refused embedding in an iframe. Verify the headers separately on the final host. The server and packager use a fixed client inventory.
- The [distribution check](../tools/check-distribution.ps1) compared 80 web ZIP entries and 354 Windows ZIP entries to the local publish inputs. The 80 client files total 1,202,533 bytes including the worker. All 79 cached assets passed manifest validation. Android package identity, version code 64, SDK levels, two declared permissions and v2 and v3 development signatures passed. No public release or independent review took place.

The [release checklist](release-readiness.md) distinguishes these checks from field usability, clinical and distribution evidence.

## Portability and privacy · 0.62.0

**Android upgrade precaution.** For 0.60.0 or earlier, export and verify an encrypted backup and check your latest records after reopening the older app before upgrading. An update cannot recover an edit the old version never wrote.

- All 245 Node tests and all 51 registered Edge workflows passed. Chrome checked 560 layouts covering 40 screens, seven viewport sizes and both languages. These checks cover selected accessibility rules and screen dimensions. They cannot establish usability or screen reader quality.
- The [transfer rehearsal](../tests/portability.ps1) exported an encrypted synthetic Windows record, restored and re-exported it in a fresh offline browser, opened it through Android’s system picker, locked and unlocked it, and saved a new encrypted file with the system picker. A second offline browser restored the Android file. The decrypted journal, including every saved day and journal preference, matched the Windows original. Device-only preferences such as reminders stay outside the journal.
- Android instrumentation with TalkBack enabled observed eight masked password edit events and passed the English and Persian field label and focus checks. The [journal suite](../tests/android/JournalTest.java) passed draft handling, calendar editing, undo, redo, selective import, reminders and native erasure. At 200% WebView text zoom, the document and selected containers on Today, Log entry and Calendar fit the emulator width. This test does not check every label, system-wide scaling, spoken output or physical touch targets.
- Windows used an actual file on disk with WebView2’s file input. Browser automation supplied the path. Simulated power and session events exercised the privacy cover and immediate lock. A [WebView2 upgrade](../tests/windows/Upgrade.cs) from the 0.61.0 client to 0.62.0 preserved the encrypted bytes and custom reminder across a full browser process exit, then unlocked the journal and saved a new edit. Physical sleep, Windows desktop switching and manual interaction with WebView2’s Open dialog still need verification.
- The [storage warning checks](../tests/privacy-status-browser.js) in Chrome and Edge simulated a failed transfer and a failed cleanup in an Android-like storage bridge. The previous encrypted journal remained readable, the warning disappeared on lock, and retry copied the exact bytes and cleared the warning after cleanup. These failures were injected in an isolated browser.
- The Android 16 emulator upgraded from 0.61.0, retained the encrypted journal and the native alarm, and reopened a new edit after immediate process termination. The alarm was present after reboot before launching the app. A scheduled Persian notification arrived with secret visibility. The same 19:37 reminder followed local time from Tehran to Tokyo and back.
- The first post-reboot picker run failed while waiting for the privacy cover after a picker return. Its saved file decrypted correctly with the latest edit. A repeat on the same emulator passed cancellation, retry, cover, export, selection and verification. The original cause remains open. Activity-to-controls times varied from 2,951 ms after upgrade to 63,173 ms on the repeat after reboot. These emulator runs are unsuitable for predicting phone performance. Include a slow picker and a slow return from background in the physical-device checks.
- The separate Windows dialog harness passed Save As and Open, including cancellation and acceptance. It used temporary test files and exercised both English and Persian Save As titles.
- The [offline endurance check](../tests/endurance.js) used 1,825 synthetic days per language. Each of 50 rounds per language visited Calendar, Journal, Insights and Today and edited one of seven dates. Each ten rounds and again after lock, reload and unlock, the test compared every saved day and all journal preferences. The 95th percentile from Playwright’s save click to the editor closing was 112 ms in English and 114 ms in Persian. These are local automation timings, unsuitable for estimating field responsiveness or battery use.
- Archived web builds upgraded from 0.61.0 to 0.62.0 and reopened offline with the journal, reminders and previous backup intact. Package digests passed for all three builds. The client contained 80 files totaling 1,201,330 bytes, including the manifest. All 79 offline assets verified.
- The [estimate evaluation utility](../tools/validate-estimates.js) now counts distinct histories per group, calculates both interval and participant summaries and supports a minimum group size. The example uses five fictional histories. The app’s estimate rule is unchanged. No clinical evaluation or participant study has been conducted.

## Recovery and continuity · 0.61.0

**Upgrade precaution.** Before installing over 0.60.0 or earlier on Android, export an encrypted backup and verify that it opens. Confirm the latest entries are still present after reopening the older app. A new version cannot recover records that the previous version did not persist.

### Results

- All 242 Node tests and all 50 registered Edge workflows passed. The [recovery test](../tests/storage-recovery-browser.js) also passed in Chrome. It filled the isolated profile’s actual local storage quota, attempted a full restore and a selective import, preserved the original journal, reduced the selection, closed a tab during a queued write and exercised cross-tab locking with no space left. Once space was available the backup restored and decrypted correctly. Both languages passed.
- All 532 automated layout checks passed across 38 screens, seven viewport sizes and both languages. These include selected accessibility rules and control dimensions. Human screen reader and magnification sessions remain open.
- Archived web builds upgraded from 0.60.0 to 0.61.0 and reopened offline with the previous backup, journal and reminders intact. Both native builds and the web archive matched all 80 client files (1,195,077 bytes). The manifest verified 79 offline assets. Package hashes and the Android development v2 and v3 signatures passed.
- Windows WebView2 passed Today, Calendar and Log entry at 200% zoom. Failed replacement of an exclusively locked file and a simulated disk-full exception after a partial staging write both preserved the original bytes and left no staging files. The [separate Windows harness](../tests/windows/Program.cs) accepted and cancelled real Save As and Open dialogs in a temporary directory. The Save As picker shared the app’s configuration. The Open test used WinForms. Full WebView2 picker interaction and actual disk exhaustion remain open.
- The [study kit](../tools/study-kit.js) contains nine prompts in each language and five synthetic backup fixtures per language. The app’s backup reader decrypted all ten and reproduced the expected journals. Automated tests checked the scoring rules, including cancellations, mistaken saves and separate language groups. No participant outcomes were recorded.

### Android storage transition

An initial run terminated the older app immediately after saving. On two subsequent launches the WebView journal was absent. The exact cause was not isolated. The revised test backgrounds the older build and reopens it before installation to establish that the source journal exists. This prerequisite is separate from testing abrupt termination of the new build.

The [upgrade rehearsal](../tests/android/upgrade.ps1) verified the old encrypted journal before installation and its exact bytes after migration to app-private storage. It checked the old key was gone, edited the journal, ended instrumentation immediately after save and read the new edit on restart and after reboot. The empty-store bridge originally returned an ambiguous null value. The final bridge uses distinct markers for absent, erased and unreadable storage. [Storage tests](../tests/journal-store.test.js) exercise failed migration, interrupted cleanup, stale writers and erasure.

The Android 16 emulator re-established the reminder before launch on upgrade and reboot. The calendar fit at 150% WebView text size. After reboot, Android’s system picker cancelled and retried a save and the app reopened and verified the encrypted file. The background delivery test inspected the Persian notification title and message and the secret visibility flag. A first run looked for the language button in the header. The corrected test used the returning user’s footer and passed. The [time-zone test](../tests/android/timezone.ps1) checked the 19:37 local reminder in Tokyo and after returning to Tehran. The journal test also verified native erasure.

After erasure, a new instrumentation process opened the empty profile and ran the English and Persian passphrase checks with TalkBack enabled. Accessible labels and focus passed, eight masked password edits were observed and no journal was created by the test. This is limited to the tested emulator and WebView.

### Timing limits

Windows took 2.57 seconds from process entry to usable Today controls in the final fresh-profile package check. On the emulator the upgraded app took 2.62 seconds from activity launch to controls, 2.75 seconds on restart and 4.26 seconds after reboot. Corresponding unlock observations were 0.34, 1.99 and 0.98 seconds. Instrumentation timing includes polling, WebView startup and variable host contention. These are individual observations, not field percentiles. During earlier concurrent build and test loads a Windows startup took 9.61 seconds and one previous-version emulator launch took 15.32 seconds. Measure on representative hardware before making performance claims.

With the emulator closed, the Windows fresh-profile smoke test took 3.37 seconds to reach usable controls. The desktop [web benchmark](../tests/web-vitals.js) measured eight fresh profiles per language. The 75th-percentile Largest Contentful Paint was 128 ms in each language. Cumulative Layout Shift was 0.00048 in English and 0.00314 in Persian. The 75th percentile of each visit’s slowest reported Event Timing entry was 48 ms and 40 ms respectively. These are local lab samples. Field INP remains unmeasured.

The [five-year offline benchmark](../tests/period-picker-performance.js) used 1,825 synthetic days and 30 samples per action. In each language the 95th percentile was 35 ms for opening the period picker, 35 ms for choosing a duration and 34 ms for undo. Waiting for two frames without an interaction took 34 ms.

See the [original tasks and remaining release checks](release-readiness.md).

## File saving and upgrades · 0.60.0

- All 234 automated tests and 49 registered Edge workflows passed. The new [export workflow](../tests/export-browser.js) also passed in Chrome. It simulates native callbacks offline in both languages and checks cancellation, retry with blank passphrase fields, failure, stale results after locking, report redaction and backup verification without changing the original journal. The web download workflows check the browser-specific message and inspect the downloaded contents.
- The [layout suite](../tests/layout-browser.js) passed 532 checks across 38 screens, seven viewport sizes and two languages. Coverage includes the backup form, download notice, file verification and visit summary after download. It checks overflow, selected touch targets and selected axe rules. This does not establish full accessibility conformance.
- The Windows WebView2 smoke test passed at 200% welcome-screen zoom and normal zoom. It exported a backup to a temporary profile, received the native confirmation, held that file open exclusively and attempted to replace it. The original bytes remained intact and no staging file remained. Replacement succeeded after the handle closed. The operating system returned access denied for the locked file, which the test now recognises alongside sharing errors. The test bypasses the system picker.
- The [web archive test](../tests/archive-upgrade.js) applied the 0.59.0 to 0.60.0 upgrade offline, unlocked the journal, verified the previous backup and compared the encrypted journal and reminder settings byte for byte. The saved formats are unchanged.
- The [Android upgrade rehearsal](../tests/android/upgrade.ps1) passed on a fresh Android 16 emulator using both archived development APKs. After replacement and again after reboot, Android had scheduled the reminder before the activity was opened. Mahora started locked, reopened the unchanged encrypted journal, displayed the recorded period and kept the selected reminder weekdays and time. The calendar fit the viewport at 150% WebView text size.
- In the Android system picker, cancelling a backup offered a retry. The retry wrote the encrypted file to Downloads. After showing the covered screen, the test tapped the file input, reopened the saved file and verified it without replacing the journal. Initial test runs exposed a system picker startup timeout, unreliable WebView focus detection and a blocked scripted file-input click. The final test waits for native controls, checks the active package, uses a touchscreen event and passed end to end on a fresh emulator.
- A separate scheduled alarm delivered a notification while Mahora was in the background. The test inspected the generic English check-in text and Android `VISIBILITY_SECRET` flag, then reset the test schedule. This does not measure delivery reliability under battery restrictions or confirm how every lock screen displays notifications.
- The synthetic estimate checks scored 24 of 38 targets. The other 14 were withheld in equal numbers for limited history and variation. No clinical performance conclusion follows from those fixtures.
- The final APK passed the Android journal, reminder and TalkBack-enabled tests. The first accessibility run stopped before opening the privacy prompt. The revised test waits for a visible, uncovered empty journal. It verified labels, focus and eight masked passphrase edit events across English and Persian. The journal test exercised encrypted saves, corrections, undo and redo, selective import, note preservation, date navigation and cycle details.
- Each distribution matched all 79 web files (1,190,098 bytes). The manifest verified 78 offline assets and the development APK passed v2 and v3 signature verification. Package hashes passed `npm run check:packages`.

### Desktop Chrome measurements

The [first-visit test](../tests/web-vitals.js) used eight fresh profiles per language with a 390 × 844 viewport. Each result is the 75th percentile. The event column takes the slowest observed event per visit above a 16 ms reporting threshold. These lab measurements do not establish real-user INP or physical phone performance.

| Language | Largest Contentful Paint | Cumulative Layout Shift | Slowest recorded event |
|---|---:|---:|---:|
| English | 256 ms | 0.00048 | 48 ms |
| Persian | 176 ms | 0.00314 | 40 ms |

The [offline period benchmark](../tests/period-picker-performance.js) used 1,825 synthetic days with 30 samples per action. At the 95th percentile, opening the picker took 39 ms in English and 34 ms in Persian. Choosing a duration and undoing a date change each took 34 ms in both languages. The idle two-frame measurement was 34 ms.

See the [release checklist](release-readiness.md) for reproduction steps and open release requirements.

## Period corrections and release checks · 0.59.0

All 48 registered Edge workflows passed. A Persian run started while the offline manifest was being regenerated and stalled. It was stopped and passed in a fresh profile with the completed manifest.

- The [period correction workflow](../tests/period-corrections-browser.js) passed in Chrome and Edge in English and Persian. Tests covered an offline encrypted journal across leap day and Nowruz, month swipes, duration limits, undo and redo, restoring amounts after a range change, forced colors, keyboard focus, an unsaved-change warning, Back, cancelling removal and discarding a draft. The final decrypted journal retained the original note, explicit zero and daily impact.
- All 234 automated tests passed. The [layout suite](../tests/layout-browser.js) passed 476 checks covering 34 screens at seven viewport sizes from 320 × 568 to 1360 × 940 in both languages. These include the date picker, duration panel, flow amounts, corrections, manual fields and discard prompt. The first run identified a 39-pixel-wide Persian duration control. The corrected control is at least 44 CSS pixels wide. Tests check selected controls, overflow and selected axe accessibility rules.
- Windows WebView2 and the Android 16 emulator restored a changed draft, set a five-day duration, undid the date change, and discarded the draft. The Android journal and reminder checks passed. With TalkBack enabled, Android instrumentation verified the English and Persian passphrase labels, focus and masked editing. Eight password change events were observed without unexpected text. These are automated emulator checks.
- The archived 0.58.0 web app upgraded to 0.59.0 and reopened offline. The previous backup opened in review. Editing amounts, undoing a date correction and discarding the draft preserved the encrypted journal and reminder schedule. The journal and backup formats are unchanged.
- Each distribution matched all 79 web files (1,187,529 bytes). The manifest verified 78 offline assets and the development APK passed v2 and v3 signature verification. The versioned package hashes passed `npm run check:packages`. Configuration tests guard the existing local resource policy, Android permissions and Windows host restrictions.

### Measurements

The [period benchmark](../tests/period-picker-performance.js) used 1,825 synthetic days in offline desktop Chrome with a 390 × 844 viewport. Each action was sampled 30 times through two animation frames. At the 95th percentile, choosing a duration took 35 ms in English and 34 ms in Persian. Undo took 34 ms and 35 ms respectively. The idle two-frame sample was about 34 ms.

The [fresh-profile test](../tests/web-vitals.js) ran eight visits per language against the local server with a 390 × 844 viewport. Each visit switched offline and edited a period without saving. No requests to external origins were observed. The table shows the 75th percentile across those visits.

| Language | Largest Contentful Paint | Cumulative Layout Shift | Slowest recorded interaction event per visit |
|---|---:|---:|---:|
| English | 156 ms | 0.00048 | 56 ms |
| Persian | 176 ms | 0.00314 | 40 ms |

These are desktop lab samples. Event Timing entries used a 16 ms reporting threshold. Real-user INP and physical phone performance remain unmeasured.

The [estimate scorer](../tools/validate-estimates.js) exercised 38 synthetic holdouts with 24 issued estimates, seven withheld for insufficient history and seven withheld for variation. Tests check that later outcomes cannot change earlier estimates, comparison methods use matched observations and missing intervals reset the input history. The examples establish calculation behavior only.

See the [release checklist and evaluation protocol](release-readiness.md) for the open human, clinical, hardware, security and distribution checks.

## Finding and repeating symptoms · 0.58.0

All 47 Edge workflows passed, including weekly symptom logging, offline updates, encrypted drafts and conflict handling.

- At 320 × 568, the same saved entry now shows ten complete symptom choices above the save bar, up from six. The [encrypted offline workflow](../tests/symptom-repeat-browser.js) checks those bounds in English and Persian. It passed in Edge and Chrome. It checks a partial overlap with a past answer, adding only missing names, undoing the addition, clearing and restoring choices, searching, keyboard navigation in both directions, Review, save, reload and lock. The decrypted journal matched the original except for the chosen day’s symptoms.
- All 226 automated tests passed. The [repeat tests](../tests/symptom-repeat.test.js) check the seven-day limit, skipped days, explicit negative answers, the first supported date, leap day and the difference between a complete match and a missing choice. An additional offline check repeated all 16 symptoms on a past date and undid them in Step by step and All sections. Both languages retained the original note and left storage unchanged.
- All 392 [layout checks](../tests/layout-browser.js) passed across 28 screens, seven viewport sizes from 320 × 568 to 1360 × 940 and both languages. These include the add, undo, selected, clear and search states. Checks cover overflow, 44 CSS pixel targets on the symptom buttons and search field, and selected axe accessibility rules. Early runs found low contrast during filter transitions. Text and background now switch together.
- The archived 0.57.0 web app upgraded to 0.58.0 and reopened offline. In a journal with no previous symptoms, Recent stayed hidden. Searching, clearing, restoring and cancelling left the encrypted journal unchanged. The earlier backup opened in review. There is no new journal or backup field.
- Windows WebView2 and the Android 16 emulator both cleared a selected symptom, checked that the question became unanswered and restored the selection. Android also checked that a new journal starts with all 16 choices and no Recent filter. The Android journal and reminder suites passed.
- Each distribution matched all 79 web files (1,177,928 bytes). The manifest verified 78 offline assets and the development APK passed v2 and v3 signature verification. File hashes matched the release checksums.
- The [offline benchmark](../tests/entry-performance.js) used 1,825 synthetic days in desktop Chrome at 390 × 844. After four warmups, 24 trials per language measured time from click through two animation frames. At the 95th percentile, adding a symptom group took 33.9 ms in English and 34.0 ms in Persian. Undo took 34.1 ms and 34.4 ms respectively. These measurements do not establish physical phone performance.

Physical device and screen reader checks, moderated usability tests and independent clinical and privacy reviews remain open. Use synthetic data for evaluation.

## Daily entry on smaller screens · 0.57.0

- At 320 × 568, the same saved entry showed two complete topic cards in 0.56.0 and all six in 0.57.0. The [offline editor test](../tests/editor-topics-browser.js) also checks the bounds of all six populated cards above the save bar, both before and after edits. It passed in Edge and Chrome in English and Persian.
- All 222 automated tests and 46 Edge workflows passed. The [topic tests](../tests/editor-topics.test.js) cover removal, zero, explicit negative answers, localized counts, separate note and cycle changes, previous values and redo. The encrypted browser test clears a mood and changes pain from four to zero, switches review views, undoes both changes and redoes just the pain edit. Storage stayed unchanged until save. The decrypted journal matched the original except for that score.
- The [layout suite](../tests/layout-browser.js) passed 322 checks covering 23 screens at seven viewport sizes from 320 × 568 to 1360 × 940 in both languages. These include the edited topic list, Changes only and All answers, selected 44 CSS pixel controls, overflow and selected axe accessibility rules.
- The 0.56.0 web archive upgraded to 0.57.0 and reopened offline. Reviewing a flow edit showed the previous value. Restoring it and closing preserved the encrypted journal. The earlier backup opened in review and the reminder schedule stayed intact. The journal and backup formats are unchanged.
- Windows WebView2 and an Android 16 emulator exercised the edited topic, review of a single zero score, switching to all seven answers and returning to the editor. Android journal and reminder tests passed. Each distribution matched all 79 web files (1,171,207 bytes). The manifest verified 78 offline assets and the development APK passed v2 and v3 signature verification.
- The [offline editor benchmark](../tests/entry-performance.js) ran in desktop Chrome with a 390 × 844 viewport and 1,825 synthetic days. After four warmups, 24 trials per language measured time from click through two animation frames. At the 95th percentile, opening the picker took 33.9 ms in English and 34.0 ms in Persian. Opening Pain took 34.3 ms and 34.4 ms respectively. These are desktop measurements.

Physical device and screen reader checks, moderated usability tests and independent clinical and privacy reviews remain open. Use synthetic data for evaluation.

## Reusing and correcting one answer · 0.56.0

- All 45 Edge workflows passed, including weekly logging, encrypted drafts, calendar navigation, recovery, offline updates and multi-window changes.

- All 218 automated tests passed. The [single-question tests](../tests/topic-history.test.js) check the seven-day boundary, duplicate answers, precedence of a saved answer, equivalent lists in different orders, explicit zero and empty lists, the earliest supported date and Persian dates around Nowruz. Notes, cycle changes and unknown fields are excluded.
- The [encrypted offline workflow](../tests/topic-history-browser.js) passed in Chrome and Edge in English and Persian. Tests cover keyboard dismissal, touch selection, restoring the saved pain score after multiple edits, undo and redo of a symptom combination, guided mood and flow, zero pain, no symptoms and no disruption. The encrypted journal did not change until save. The final comparison checked every day, including the original notes. Reloading from the picker returned to the lock screen.
- The [layout checks](../tests/layout-browser.js) passed for 20 screens, seven viewport sizes from 320 × 568 to 1360 × 940 and both languages, for 280 checks. They include the saved score, multi-symptom choices and guided history. The tests cover selected 44 CSS pixel controls, overflow and selected axe WCAG A and AA rules.
- The 0.55.0 web archive installed the 0.56.0 update offline. After two edits to a saved flow answer, restoring the original and closing the editor left the encrypted journal unchanged. The earlier backup opened in review. There is no new journal or backup field.
- Windows WebView2 exercised the mood shortcut and undo. On an Android 16 emulator, the journal and reminder tests passed, including reusing a zero pain score in Step by step and undoing it. Each package matched the 79 web files (1,163,353 bytes). The manifest verified 78 offline assets and the development APK passed v2 and v3 signature verification.
- The [editor benchmark](../tests/entry-performance.js) used 1,825 synthetic days in offline desktop Chrome at 390 × 844 with GPU acceleration disabled. After four warmups, 24 trials per language measured time from a scripted click through two animation frames. Opening the picker took 34.1 ms in English and 34.2 ms in Persian at the 95th percentile. Applying a prior pain score took 34.3 ms and 34.2 ms respectively. These measurements do not establish physical phone performance.

Physical device and screen reader checks, moderated usability tests and independent clinical and privacy reviews remain open. Use synthetic data for evaluation.

## Finding older entries in Calendar and Journal · 0.55.0

- All 44 Edge workflows passed across the suite and targeted reruns. The rollover run stalled while the web assets were being refreshed. A fresh run passed and the stalled process was stopped. The Calendar and Journal checks were repeated after the phone layout fix.
- All 213 automated tests passed. The [date navigation tests](../tests/records.test.js) cover gaps between entries, empty results, zero pain, matching in both sort orders, paging beyond 60 rows, a changed match and the Solar Hijri month boundary at Nowruz.
- The [offline browser workflow](../tests/records-browser.js) passed in Chrome and Edge in English and Persian. Starting with an encrypted journal, a search and a zero pain filter, it follows a result across the end of the first page and the start of the Persian year. Cancelling preserved the encrypted data. Saving a new pain score removed just that date from the matches and returned focus to the next result. Locking cleared the search and filters. An independent trip from Calendar opened the selected month.
- The first phone regression run found the ordinary day panel pushed edit controls below the bottom navigation at 390 × 800. The ordinary panel now keeps its actions above the record navigation. The [month test](../tests/month-browser.js) passed again in Edge and Chrome. All 238 [layout checks](../tests/layout-browser.js) passed across 17 screens, seven viewport sizes from 320 × 568 to 1360 × 940 and two languages. They cover selected 44 CSS pixel controls, overflow and selected axe WCAG A and AA rules.
- Windows x64 WebView2 and an Android 16 emulator verified a filtered match on the calendar and focus on return. The Android journal and reminder tests passed. The 0.54.0 web archive activated the 0.55.0 update offline. Opening a matching date, returning to the search and reviewing the prior backup left the encrypted test journal unchanged. The packages matched all 78 web files (1,153,979 bytes). The manifest verified 77 offline assets and the development APK passed v2 and v3 signature verification.
- The [search benchmark](../tests/search-performance.js) used 1,825 synthetic days in desktop Chrome with service workers blocked and GPU acceleration disabled. With 1,824 text matches, 95th percentile times in milliseconds were as follows. Each measurement spans a scripted click and two animation frames, with three warmups and 20 measured trials. The timings do not establish device input latency or physical phone performance.

| Action | English | Persian |
|---|---:|---:|
| Open result in Calendar | 30.5 | 29.8 |
| Go to earlier match | 33.9 | 34.1 |
| Return to Journal | 34.2 | 34.2 |

Physical device and screen reader checks, first-use studies and independent privacy and clinical reviews remain open. Use synthetic data for evaluation.

## Today shortcuts and first entry · 0.54.0

- All 208 automated tests and 43 Edge workflows passed. The [shortcut tests](../tests/shortcuts.test.js) check all 64 possible layouts for access to each topic exactly once, including empty and full selections. They also cover invalid preferences, independent and conflicting edits, first use and an encrypted backup round trip.
- The [offline shortcut workflow](../tests/shortcuts-browser.js) passed in Chrome and Edge in English and Persian. It covers direct pain entry, keyboard and touch selection, cancel and focus return, switching editor views with a draft, first-save encryption, journal undo and redo, reload, conflicting changes in two windows, restoring defaults and locking. Saving a layout alone writes local preferences with no day records. After encryption, the stored envelope exposed neither the layout field nor the synthetic note.
- The [layout checks](../tests/layout-browser.js) covered 16 screens at seven viewport sizes from 320 × 568 to 1360 × 940 in both languages. All 224 checks passed, including the picker, the periods-only layout with Quick log open and all six shortcuts together. The checks cover overflow, selected 44 CSS pixel controls and a subset of axe WCAG A and AA rules.
- The 0.53.0 web archive downloaded 0.54.0 and activated offline. Opening the shortcut picker, choosing Periods only and cancelling left the encrypted journal byte-for-byte unchanged. The earlier backup opened in review. Older builds reject the new optional `todayTopics` field, so journals and backups with a custom layout require 0.54.0 or later.
- Windows x64 WebView2 and an Android 16 emulator verified the default selection, the periods-only preview and cancelling back to Settings. The Android journal and reminder tests passed. The debug APK passed v2 and v3 signature verification. All three packages matched the 77 web files (1,145,593 bytes) and the service worker manifest verified 76 offline assets.
- The [desktop Chrome benchmark](../tests/performance.js) used 1,825 synthetic days with GPU acceleration disabled and service workers blocked. Across 20 samples after two warmups, opening Quick log took 34 ms at the 95th percentile in both languages. Opening the shortcut picker took 37 ms in English and 34 ms in Persian. The intervals include two animation frames after a scripted click. A separate ten-load sample on localhost had medians of 105 ms in English and 98 ms in Persian, with maxima of 577 ms and 116 ms. These measurements do not establish physical phone performance.
- Remaining work includes physical device and screen reader checks, first-use studies and independent privacy and clinical reviews. Use synthetic data for evaluation.

## Personalized Insights and cycle lengths · 0.53.0

- The [Insights workflow](../tests/insights-browser.js) passed offline in Edge and Chrome in English and Persian. Tests cover a selected 26-day cycle, zero pain, matching check-in totals, a manual choice of symptoms when only pain is recorded in the comparison windows, keyboard direction, touch, locking and unchanged encrypted records. All 42 Edge workflows passed.
- All 202 automated tests passed. During development the untracked Insights test file was overwritten. The six prior scenarios were reconstructed from their names in the previous run log. The original assertions could not be verified byte for byte. All 196 prior test names are represented, plus six new cases in the [Insights tests](../tests/insights.test.js) covering missing data, observation windows, restart boundaries, captions and the first comparison.
- The [layout checks](../tests/layout-browser.js) now include the expanded history with a selected cycle. The first run identified a mismatch between visible text and accessible names and a narrow chart overflow. The finished chart keeps its visible label and supplies the full date and length in its accessible description. The 182 checks covered 13 screens in English and Persian at 320 × 568, 360 × 740, 390 × 844, 768 × 470, 851 × 740, 1024 × 768 and 1360 × 940. The final run found no overflow in checked containers, undersized controls in the selected set or axe violations under the selected WCAG A and AA rules. Accessibility coverage remains partial.
- The archived 0.52.0 web app downloaded the 0.53.0 update and activated offline. A journal with one period start showed cycle day one and no length chart. The daily impact preview counted the one check-in. Opening the existing backup and viewing summaries preserved the encrypted journal and reminder.
- Windows WebView2 and an Android 16 emulator verified selection of an earlier completed cycle. The Android journal and reminder tests passed. The three packages matched all 75 web files (1,132,563 bytes). The service worker verified 74 offline assets and the development APK passed v2 and v3 signature verification.
- The [cycle benchmark](../tests/cycle-performance.js) used 1,825 synthetic days, five warmups and 50 trials per language in offline desktop Chrome at 390 × 800 with GPU acceleration disabled. Opening Insights took 3.4 ms in English and 5.7 ms in Persian at the 95th percentile. Selecting another length took 0.8 ms and 2.3 ms respectively. The benchmark measures scripting and synchronous layout. Paint, device input latency and physical phone performance are outside this measurement.
- Physical device tests, assistive technology sessions, moderated usability testing and independent clinical and privacy reviews remain open.

## Daily entry history and repeat answers · 0.52.0

- The [entry history workflow](../tests/entry-readings-browser.js) now exercises Simple and Step by step in English and Persian. Tests cover saved values during editing, missing versus zero, keyboard navigation across leap day and Nowruz, browsing an empty month and returning, undo and redo, retrying a failed save, and opening another day without carrying answers forward. The [past answers workflow](../tests/past-answers-browser.js) selects all eligible items, clears them, changes the source date, excludes individual choices and reviews before saving. It checks the encrypted journal before applying, after saving and after undo.
- All 196 model and storage tests and 41 Edge browser workflows passed. One midnight test stalled while the offline assets were being regenerated and passed in a fresh run. The Simple, entry history and past answers workflows also passed offline in Chrome.
- The [layout checks](../tests/layout-browser.js) now cover 12 screens, including the past-answer picker before and after selection and the single-answer save shortcut. English and Persian at 320 × 568, 360 × 740, 390 × 844, 768 × 470, 851 × 740, 1024 × 768 and 1360 × 940 produced 168 combinations. The first run exposed low contrast while two buttons became enabled. The final run detected no overflow in checked containers, undersized controls in the selected set or axe violations under the selected WCAG A and AA rules. This is partial accessibility coverage.
- The archived 0.51.0 web app downloaded the 0.52.0 update and activated offline. Inspecting saved flow and note markers, returning to the topic chooser, opening an existing backup and previewing a visit summary preserved the encrypted journal and reminder.
- The Windows WebView2 smoke test confirmed the bulk control stays hidden for a single eligible answer. The Android 16 emulator tested selecting and clearing multiple answers, then reviewing zero pain without copying flow or the note. The journal and native reminder tests passed. The three packages matched all 73 web files (1,123,255 bytes), the service worker verified 72 offline assets and the development APK passed v2 and v3 signature verification.
- The [editor benchmark](../tests/entry-performance.js) used 1,825 synthetic days in offline desktop Chrome with GPU acceleration disabled and a 390 × 844 viewport. Each interaction had four warmups and 24 measured trials per language. Timings include two animation frames.

| Interaction | English p95 | Persian p95 |
|---|---:|---:|
| Open Pain from Simple | 34.8 ms | 33.8 ms |
| Switch directly to another topic | 34.2 ms | 34.3 ms |
| Open Use past answers | 35.0 ms | 34.5 ms |
| Review the draft | 34.6 ms | 33.8 ms |

Physical device tests, assistive technology sessions, moderated usability testing and independent clinical and privacy reviews remain open.

## Navigation and touch targets · 0.51.0

- On a 390 × 844 phone layout, header tools grew from 36 × 36 to 44 × 44 CSS pixels. Calendar arrows grew from 35 × 40 to 44 × 44 and the Today button from 32 to 44 pixels high. The editor close button grew from 38 × 38 to 44 × 44. Date cells in seven-column grids may be narrower.
- All 196 automated model and storage tests and 41 Edge browser workflows passed. The [navigation workflow](../tests/navigation-browser.js) also passed offline in Chrome. It checks keyboard focus in both directions, desktop and phone navigation, preserved search and chart settings, selected weeks, the leave prompt, Escape, cancellation and explicit discard. The encrypted journal stayed unchanged. The impact test now verifies that switching languages and reselecting Insights keeps the current chart open.
- The [layout checks](../tests/layout-browser.js) exercised Today, Calendar, Insights, Journal, the entry picker, symptoms, settings, the leave prompt and first use. Both languages passed at 320 × 568, 360 × 740, 390 × 844, 768 × 470, 851 × 740, 1024 × 768 and 1360 × 940. The 126 combinations had no detected overflow in the checked containers, undersized controls in the selected set or axe violations under the selected WCAG A and AA rules. This is partial accessibility coverage.
- The archived 0.50.0 web app downloaded the 0.51.0 update and activated offline. Reselecting Calendar and canceling a switch to Journal preserved both previewed flow amounts. The encrypted journal and reminder were unchanged.
- Windows WebView2 smoke tests and Android 16 emulator journal and reminder tests passed. Both native shells retained the selected Calendar date on reselect. The three packages matched all 73 web files (1,119,723 bytes), the service worker verified 72 offline assets and the development APK passed v2 and v3 signature verification.
- The [desktop Chrome benchmark](../tests/performance.js) used 1,825 synthetic days with GPU acceleration disabled. Across 32 page changes per language, median navigation took 33 ms in each language. The 95th percentile was 49 ms in English and 35 ms in Persian. Moving to the previous month took 34 ms at the 95th percentile in both languages. These timings include two animation frames and do not measure physical phone performance.
- Physical device tests, assistive technology sessions, moderated usability testing and independent clinical and privacy reviews remain open.

## Daily impact and cycle details · 0.50.0

The [logged-day walkthrough](research.md#finding-a-logged-day--23-december-2026) compared offline Chrome at 390 × 844 CSS pixels in English and Persian. The same journal had 68 impact check-ins in 90 days, 24 disrupted days and six activities. The initial Daily impact section went from 593 to 520 px tall and from ten visible controls to eight. All six activities remain available. The Cycle details dialog for a 22-day cycle changed from 667 to 672 px in English and 669 to 672 px in Persian. Its selected answer and four other answers are now separate. Switching to Logged dates showed five of the 17 days with an impact answer.

- All 196 Node tests passed. The [cycle tests](../tests/cycle.test.js) check missing readings, recorded zeros, dates across pauses and a gap extending back to 1900. The [impact tests](../tests/impact.test.js) compare filtered dates with Journal and check pagination after the last result disappears. Accessors that throw on access check that notes and tracking changes are never read when building either list.
- All 40 Edge browser workflows passed. The [impact workflow](../tests/impact-browser.js) and [cycle workflow](../tests/cycle-browser.js) also passed offline in Chrome. The dense test journal exercises six activities, both date pagers and a jump from an 80-day cycle to day 70. Opening the list again retains the selected page. Editing the final matching impact date closes the list and returns focus to the range selector.
- The automated layout pass exercised the grid, other readings, logged dates, older dates, impact overview, all activities, the disruption total and one activity. English and Persian across 320 × 568, 360 × 740, 390 × 844, 768 × 470 and 1360 × 940 produced 80 combinations. No horizontal overflow or axe violations were found under the selected WCAG A and AA rules. This is partial accessibility coverage.
- The archived 0.49.0 web app downloaded the 0.50.0 update and activated offline. Opening the date lists, inspecting the saved entry, reviewing an older backup and previewing a visit summary preserved the original encrypted journal and reminder.
- The Windows WebView2 smoke test opened logged dates and returned to the grid. The Android 16 emulator journal test checked a zero pain score in both views. The native reminder test passed. The three packages matched the 72 web files (1,113,065 bytes), the service worker verified 71 offline assets and the development APK passed v2 and v3 signature verification.
- The [cycle benchmark](../tests/cycle-performance.js) used 1,825 synthetic days, five warmups and 50 trials per language in offline desktop Chrome with GPU acceleration disabled. At p95, opening Logged dates took 1.8 ms in English and 1.9 ms in Persian. Moving to the next page took 1.2 and 1.4 ms respectively. These measure scripting and layout. The [general benchmark](../tests/performance.js) measured 34 ms at p95 in both languages for changing the impact range including two animation frames.
- Physical device tests, assistive technology sessions, moderated usability testing and independent clinical and privacy reviews remain open.

## Symptom patterns and cycle comparisons · 0.49.0

The [chart walkthrough](research.md#reading-symptom-patterns-and-comparing-cycles--23-december-2026) compared the same synthetic year in offline Chrome at 390 × 844 CSS pixels. Eight weeks contained 45 check-ins, 24 with at least one symptom. Six completed cycles had 34 of 42 days logged in each window. Heights measure the active chart section. Counts include visible buttons, selectors and disclosure controls within the section, including controls below the fold.

| Initial chart | English height | Persian height | Controls in either language |
|---|---:|---:|---:|
| Symptom patterns | 954 → 755 px | 944 → 758 px | 17 → 12 |
| Compare cycles | 938 → 460 px | 938 → 463 px | 47 → 5 |

- All 193 Node tests passed. The [chart tests](../tests/insights.test.js) check chronological positions, missing scores, recorded zero, date links, short cycles, partial coverage and the prompt after one start.
- All 40 Edge workflows passed across the design pass. A narrow-screen failure exposed a 16 px arrow in a 14 px grid column. After adjusting the column, the simple view and four other affected workflows passed again. The [offline editing workflow](../tests/compare-browser.js) also passed in Chrome. It caught an immediate Enter press being ignored after choosing a symptom. The fix lets the next action proceed while scrolling finishes.
- Automated checks covered the two overviews, a selected symptom with open weekly details, and 12-cycle grids for symptoms, pain and impact. English and Persian at 320 × 568, 360 × 740, 390 × 844, 768 × 470 and 1360 × 940 produced 60 combinations. The final layout pass found no horizontal overflow or axe violations under the selected WCAG A and AA rules. This is partial accessibility coverage.
- Two archived 0.48.0 journals updated to the 0.49.0 web package and activated offline. One had no symptom answers, so the expected result was the check-in prompt. The other showed a seven-day breakdown and six completed cycles. Both encrypted journals stayed byte-for-byte unchanged and the chart text omitted private notes.
- Windows WebView2 smoke and the Android 16 emulator journal test checked that comparison days appear on request. The Android reminder test also passed. All packages matched the 70 web files (1,099,323 bytes). The service worker verified 69 offline assets and the development APK passed signature checks for v2 and v3.
- The [desktop benchmark](../tests/performance.js) switched between first and last weeks 16 times per language using 12 cycles and 1,825 synthetic days. Chrome 159 on Windows with GPU acceleration disabled measured p95 of 34 ms in both languages including two animation frames, then 35 ms in a standalone repeat. The first run included one slow Persian page load at 746 ms while other checks ran. In the repeat, p95 local page load was 99 ms in English and 92 ms in Persian across ten fresh profiles each. These small samples cannot establish a device-wide performance guarantee.
- These checks cover software behavior. Physical device trials, screen reader sessions, moderated usability tests and independent clinical and privacy reviews remain open.

## Next period estimates · 0.48.0

The [estimate walkthrough](research.md#understanding-the-next-start--23-december-2026) compared the same 13 synthetic starts in offline Chrome at 390 × 844 CSS pixels. The possible dates span 28 December 2026 through 3 January 2027. The measurements compare the full scrollable body and the on-screen dialog with history closed in the new design. The initial review now fits without scrolling in this fixture. Longer ranges and smaller screens can still require scrolling.

| Language | Body before → after | Dialog before → after | Steps from Today |
|---|---:|---:|---:|
| English | 1,194 → 508 px | 793 → 575 px | 2 → 1 |
| Persian | 1,171 → 508 px | 793 → 575 px | 2 → 1 |

- All 190 Node tests passed. The [estimate tests](../tests/estimates.test.js) check leap day, year boundaries, restart history, limits, expired ranges and recorded periods that end too close to a range.
- All 40 browser workflows passed in Edge during this design pass. The estimate and rollover suites were run again on the final build.
- The [offline estimate workflow](../tests/estimates-browser.js) and [midnight tests](../tests/rollover-browser.js) passed in Chrome and Edge. Opening a future day focuses the corresponding calendar button. The comparison rows are created only after expansion. A local date change removes expired days while preserving the open comparison and chosen history limit. Leaving the usual length field with unsaved edits invokes the normal confirmation.
- The automated layout pass ran in English and Persian at 320 × 568, 360 × 740, 390 × 844, 768 × 470 and 1360 × 940. The initial review, calculation, comparisons and expanded method produced 40 checks. A rotated icon originally widened an open comparison. After resizing it, the checks found no horizontal overflow or axe violations under the selected WCAG A and AA rules. Twelve further checks at 320 × 568 covered a single start, usual length, expiry, variation, close dates and restart. This is partial accessibility coverage.
- The archived 0.47.0 web app downloaded 0.48.0 and activated offline. Opening the estimate explanation, verifying an older backup and previewing a visit summary left the encrypted journal and reminder unchanged. Private note text stayed out of the estimate review.
- Windows WebView2 smoke and the Android 16 emulator journal suite checked that historical comparisons load on request. The Android reminder test also passed. All three builds matched the 69 web files (1,093,737 bytes), the service worker verified 68 offline assets and the development APK passed signature checks for v2 and v3.
- The [offline UI benchmark](../tests/estimate-performance.js) used 1,825 encrypted synthetic days, 24 trials per language and Chrome 159 on Windows with GPU acceleration disabled at 390 × 840. At p95, opening the review took 2.7 ms of synchronous work in English and 2.9 ms in Persian. Including two animation frames, each measured 34.6 ms against idle controls of 34.5 and 34.1 ms. Expanding six comparisons to twelve took 2.6 and 3.8 ms of synchronous work respectively. These are local desktop results.
- Physical device checks, screen reader sessions, moderated usability tests and independent clinical and privacy reviews remain open. No prediction accuracy claim follows from these checks.

## Visit summary and file preview · 0.47.0

The [appointment walkthrough](research.md#preparing-a-visit-summary--23-december-2026) compared offline Chrome at 390 × 844 CSS pixels in English and Persian. The fixture included 10 period days, one spotting day, a zero pain score, symptoms and three notes. The table measures the scrollable body of the setup dialog and the entire dialog, including its fixed controls.

| Language | Setup body before → after | Dialog before → after |
|---|---:|---:|
| English | 740 → 466 px | 793 → 600 px |
| Persian | 732 → 477 px | 793 → 611 px |

- All 187 Node tests passed. The [report tests](../tests/visit.test.js) check that unselected notes are never read when creating the report. An omitted note alone cannot introduce its date into the output. Notes remain excluded from both shorter formats.
- All 40 browser workflows passed in Edge across this design pass. The calendar range workflow stalled while the service worker manifest was being regenerated. It passed in a fresh run against the completed build.
- The [encrypted offline workflow](../tests/visit-browser.js) passed in Chrome and Edge. The downloaded text matched the file preview for daily, overview and timeline reports, including Persian and multiline notes containing HTML-like text. Editing preserved the selected note. Changing dates, switching to a shorter format or locking cleared the selection.
- Chrome reported no horizontal overflow in the checked containers or axe-core violations under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags in 115 checks. Eleven states in both languages and an additional Solar Hijri date picker were tested at 320 × 568, 360 × 740, 390 × 844, 768 × 470 and 1,360 × 940. The first run identified a two-pixel overflow on the date arrow. The final run passed. Gregorian dates in the Persian text preview are isolated visually without adding characters to the file.
- A keyboard walkthrough with forced colors and reduced motion at 320 × 568 tested the format choices, custom dates, rejection of a 367-day range, a range without notes, viewing file text and closing with Escape in both languages.
- The packaged 0.46.0 app downloaded 0.47.0 and activated offline. Timeline redaction, opting into an individual note, opening an older backup and closing the review preserved the original encrypted journal and reminder.
- The Windows WebView2 smoke test and Android 16 emulator journal test switched from a period timeline to its text and back. The Android test checked exclusion of a private note. All three builds matched the 68 web files (1,081,788 bytes). The service worker verified 67 offline assets and the development APK passed v2 and v3 signature verification.
- The [Node benchmark](../tests/visit-performance.js) measured report generation for 366 days out of 1,825 synthetic days. Across 100 trials after 10 warmups, p95 ranged from 0.18 to 1.23 ms across the three formats and two languages. This measures generating HTML and text in memory.
- The [offline UI benchmark](../tests/visit-ui-performance.js) used desktop Chrome 159 on Windows, GPU acceleration disabled and a 390 × 844 viewport. Across 12 trials after two warmups, opening a 365-day daily preview took 34.1 ms in English and 34.6 ms in Persian at p95. The note list took 34.9 and 34.3 ms respectively. Showing the file text with all 365 notes took 34.5 and 33.9 ms. These measurements include two animation frames and exclude disk writes.
- Native file picker behavior on physical devices, hands-on assistive technology sessions, moderated usability tests and independent clinical and privacy reviews remain open.

## Backup and transfer · 0.46.0

The [backup walkthrough](research.md#checking-and-restoring-a-backup--23-december-2026) compared offline Chrome at 390 × 844 CSS pixels in English and Persian. The synthetic backup contained 32 logged days. A full restore would add eight dates, change 24 and remove 14. The first three rows measure dialog height. The last row measures total scrollable body height for the same first page of 12 import choices.

| Screen | English before → after | Persian before → after |
|---|---:|---:|
| Choose a file | 405 → 227 px | 407 → 227 px |
| Verified backup | 793 → 523 px | 793 → 523 px |
| Create a backup | 470 → 526 px | 470 → 526 px |
| Choose details | 2,073 → 1,488 px | 2,076 → 1,483 px |

Creation grew by 56 pixels to show the number of logged days, date range and a disclosure about the file’s contents. The verified screen now ends with **Done**. Replacing a journal requires a separate review.

- All 185 Node tests passed. The [backup tests](../tests/privacy.test.js) check date grouping, unchanged answers, empty backups, unavailable comparisons and exclusion of private answers from the date lists.
- All 40 browser workflows passed in Edge across this design pass. The [selective import workflow](../tests/transfer-browser.js) covered the local passphrase, interrupted review, month filters, bulk selection, conflicting answers, retry after a storage failure, and a concurrent save in a second tab.
- The [backup workflow](../tests/backup-browser.js) passed in Chrome and Edge in English and Persian. It used synthetic files offline, checked invalid and changed files, locked and empty comparisons, retained an import selection, paged through 17 removed dates, reset the confirmation on Back, cancelled a restore without changing the journal and verified a full restore with the backup passphrase and existing reminder.
- Chrome reported no horizontal overflow in the checked containers or axe-core violations under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags in 110 checks. Eleven states in each language were tested at 320 × 568, 360 × 740, 390 × 844, 768 × 470 and 1,360 × 940. The first scan flagged truncated accessible names for the two review choices. The repeat scan passed with the full visible text.
- The packaged 0.45.0 web app created a backup and downloaded the new version. After offline activation, 0.46.0 verified the exported file, showed that daily records matched and left the encrypted journal and reminder unchanged after closing the review.
- The Windows WebView2 smoke test passed export, verification, selective import and full replacement. All packages matched the 66 web files (1,068,972 bytes). The service worker verified 65 offline assets. The development APK passed v2 and v3 signature verification.
- The [Android 16 emulator test](../tests/android/JournalTest.java) opened a synthetic file in the installed app, checked that replacement was disabled, returned to the verified file and imported a missing zero pain score while retaining a newer note. The harness supplied the file directly to the WebView. A physical phone and its system file picker still need testing.
- At 320 × 568, the keyboard walkthrough with forced colors and reduced motion checked focus through file selection, passphrase entry, review choices, removed dates, paging to the last group and cancelling with Escape in both languages.
- The [transfer benchmark](../tests/transfer-performance.js) loaded a 0.45.0 backup containing 5,475 details across 1,825 days and verified the merged records. Over 12 trials, opening the import review took 33.8 ms at p95 in English and 35.2 ms in Persian. The measurement includes two animation frames in Chrome 159 on Windows with GPU acceleration disabled. It excludes file verification, decryption and the final write.
- Moderated usability studies, hands-on assistive technology testing and independent clinical and privacy reviews remain open.

## Check-in reminders · 0.45.0

The [reminder walkthrough](research.md#check-in-reminders--23-december-2026) compared Chrome at 390 × 844 CSS pixels in English and Persian. The off state went from 603 to 175 pixels high, with two visible controls instead of six. With reminders enabled, the default setup measured 580 pixels high. Opening Repeat and excluding two days brought it to 673 pixels.

- All 184 Node tests passed. The [weekday tests](../tests/reminders.test.js) compare the preview and delivery rules for all 127 nonempty selections, each starting weekday, and three times around the scheduled minute. They also cover invalid choices, legacy schedules, leap day and Persian formatting.
- All 39 browser workflows passed in Edge across this design pass. The [offline reminder workflow](../tests/reminder-browser.js) also passed in Chrome. It covers English and Persian, cancellation before permission, clearing and resetting days, an offline reload, Saturday-only delivery, editing after delivery and a conflicting cancellation in a second tab. The [broader workflow](../tests/browser.js) intercepted the final notification call and checked one alert per day across two tabs for 31 simulated days.
- Chrome reported no horizontal overflow in the checked containers or axe-core violations under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags in 90 checks. The scan used nine reminder states in each language at 320 × 568, 360 × 740, 390 × 844, 768 × 470 and 1,360 × 940. The first run flagged abbreviated English weekday labels. The repeat scan passed with the abbreviation and full name in the accessible label.
- The packaged 0.44.0 web app saved a daily reminder and encrypted journal, downloaded 0.45.0 and activated it offline. The new editor showed the original time and seven selected days. The stored schedule and encrypted journal remained byte-for-byte unchanged.
- Windows WebView2 passed the smoke test including changing system notifications to in-app delivery, reopening a six-day schedule and cancelling it. All three packages matched the 64 web files (1,053,932 bytes). The service worker verified 63 offline assets and the debug APK passed v2 and v3 signature verification.
- After the first emulator disconnected, the [Android journal test](../tests/android/JournalTest.java) passed on a fresh Android 16 emulator with notification permission granted. It saved a single weekday through the native bridge, reopened the editor, checked the saved day and cancelled the schedule. The test did not wait for a live alert.
- The [desktop benchmark](../tests/performance.js) used Chrome 159 on Windows with GPU acceleration disabled and 1,825 synthetic days. Opening reminder setup measured 34 ms at p95 in both languages. Expanding Repeat measured 35 ms in English and 34 ms in Persian at p95. Each figure includes two animation frames, with two warmups and 20 measured samples. The test also checked that previews left the journal untouched and scheduled no reminder.
- Real notification delivery under battery restrictions or after travel, physical devices, assistive technology sessions, moderated usability studies and independent privacy and clinical reviews remain open.

## Returning to Today · 0.44.0

The [returning-user walkthrough](research.md#returning-to-today--23-december-2026) compared encrypted journals at 390 × 844 CSS pixels in Chrome. The example had a saved mood, 12 symptoms, pain, flow, impact and a private note. The table shows the full document height, the bottom edge of the closed View month row relative to the viewport top, and the number of visible buttons and summaries in the main content, including the footer. The header and navigation are excluded from the count.

| Language | Page height, before → after | View month bottom edge | Controls |
|---|---:|---:|---:|
| English | 1,164 → 881 px | 1,003 → 720 px | 16 → 12 |
| Persian | 1,185 → 931 px | 1,024 → 770 px | 16 → 12 |

With earlier cycles but no answers today, the English page height went from 967 to 913 px and Persian from 988 to 942 px. These states kept 16 controls, with pain available directly and Edit period days inside View month.

- All 179 Node tests passed. The [Today tests](../tests/today.test.js) check explicit zero and negative answers, missing data, localized counts and exclusion of sensitive details.
- All 38 browser workflows passed in Edge across this design pass. The [Today workflow](../tests/today-browser.js) also passed in Chrome. It checked the encrypted offline dashboard in both languages, opening a full symptom list, editing pain, reviewing a note, calendar access, changing and clearing a mood with keyboard focus restored, Undo, lock and midnight rollover.
- Chrome checks found no horizontal overflow or reported axe-core violations under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags in 120 layouts. Checks used English and Persian at 320 × 568, 390 × 844, 768 × 470, 851 × 780 and 1,360 × 940. The five starting states covered no answers today, a full entry, paused estimates, mood alone and explicit negative answers. Additional states expanded mood, Quick log and the month. The initial pass identified an oversized face style in the reopened mood choices. The corrected layout passed the repeat scan.
- The [performance script](../tests/performance.js) used 1,825 synthetic days in desktop Chrome 159 on Windows with GPU acceleration disabled. Opening the mood choices and Quick log each took 34 ms at p95 in both languages. These measurements include two animation frames and used two warmups and 20 measured samples per panel. Across ten trials, unlocking the encrypted dashboard took 133 ms at p95 in English and 134 ms in Persian. These figures do not predict phone performance.
- The packaged 0.43.0 web app downloaded the 0.44.0 update and activated it offline. The test verified that the upgraded dashboard showed saved flow and a pain shortcut while excluding private note text and the affected activity. Reviewing reports and discarding a Settings edit preserved the encrypted bytes.
- The Windows WebView2 smoke test passed, including changing a saved mood and editing period days. The [Android 16 emulator check](../tests/android/JournalTest.java) opened pain from Today after an encrypted save and returned without changing the record. All packages matched the 62 web files (1,038,608 bytes), the service worker verified 61 offline assets and the development APK passed v2 and v3 signature verification.
- Moderated first-use and returning-user studies, physical device performance, hands-on assistive technology checks and independent clinical and privacy reviews remain open.

## First date and first save · 0.43.0

The [first-use walkthrough](research.md#first-date-and-first-save--23-december-2026) compared a clean journal on 0.42.0 and 0.43.0 at 390 × 844 CSS pixels in Chrome. The measurements below are the total height of each dialog’s scrollable body, excluding the title and action bars. The measurements used the default date on 23 December. A six-week month, selecting an earlier start or opening optional controls can increase the height.

| Screen | English, before → after | Persian, before → after |
|---|---:|---:|
| Initial period calendar | 1,106 → 718 px | 1,106 → 718 px |
| First save, encryption option | 534 → 458 px | 510 → 434 px |

- From Today, the first save preview for today takes one selection instead of opening the calendar and choosing Save period. Yesterday takes one selection instead of opening the calendar, selecting the date and choosing Save period. The storage decision remains separate.
- All 176 Node tests passed. [First-use unit tests](../tests/first-use.test.js) cover the lower date bound, leap day, future records, plain and encrypted profiles, separate dates, spotting and exclusion of note text.
- All 37 browser workflows passed in Edge across this design pass. The [first-use test](../tests/first-use-browser.js) also passed in Chrome. It exercised an offline start, the backup shortcut, midnight rollover, leap day, Nowruz, a mood with no period, Back, mismatched passphrases, encrypted and unencrypted saves, Undo, Redo and restart. It verified that choosing yesterday left today blank. The general browser test caught two actions named Restore backup. The initial file action now says Open backup and the rerun passed.
- Chrome with GPU acceleration disabled reported no horizontal overflow or axe-core violations under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags across 126 layouts. The checks used English and Persian at 320 × 568, 360 × 740, 390 × 844, 768 × 470, 851 × 755, 1,024 × 768 and 1,360 × 940. The nine states were Today, first save, unencrypted option, initial calendar, manual dates, earlier date, selected range, range preview and opening a backup.
- The packaged web app upgraded from 0.42.0 to 0.43.0 offline after downloading the update. The existing journal bypassed the first-use shortcuts. Unlocking, reviewing reports and discarding a Settings edit preserved the encrypted bytes.
- The Windows WebView2 smoke test passed, including returning from the new date preview with no saved record. All three packages matched the 60 web files (1,030,974 bytes). The service worker verifies 59 offline assets. The development APK passed v2 and v3 signature verification.
- On the Android 16 emulator with WebView 133, the [passphrase check](../tests/android/PrivacyTest.java) identified a duplicated accessible hint. The native password node now removes an exact repetition of the same hint. With TalkBack enabled, both localized labels, input focus, accessibility focus and masked editing passed. The test received eight password edit events without detecting unexpected text.
- The emulator updated WebView during the first journal run. Android recorded a package update as the reason for stopping the process. The [full journal workflow](../tests/android/JournalTest.java) passed on retry with WebView 159.0.8154.107, including Back from the first preview, range editing, encrypted save, lock, Undo, Redo and selective import. A fresh TalkBack run on this WebView version also passed in both languages with eight password edit events.
- Physical phone performance, moderated first-use studies, hands-on assistive technology checks and independent clinical and privacy reviews remain open. The Android instrumentation test checks accessibility data and actions. It cannot evaluate the spoken experience.

## Checking journal privacy · 0.42.0

The [Settings walkthrough](research.md#checking-journal-privacy--23-december-2026) compared the old and new default views at 390 × 844 CSS pixels in Chrome. Height is the full content of the scrollable body. The offset is measured from the top of that body to Screen privacy. The count includes the close button and all visible buttons, inputs, selects and disclosure summaries.

| Language and protection | Body height, before → after | Screen privacy offset | Visible controls |
|---|---:|---:|---:|
| English, plain | 1,137 → 540 px | 715 → 184 px | 14 → 7 |
| English, encrypted | 1,195 → 456 px | 715 → 100 px | 15 → 7 |
| Persian, plain | 1,143 → 539 px | 721 → 183 px | 14 → 7 |
| Persian, encrypted | 1,201 → 456 px | 721 → 100 px | 15 → 7 |

- All 173 Node tests passed, including [protection states and action placement](../tests/settings.test.js).
- The [offline Settings workflow](../tests/settings-browser.js) passed in Chrome and Edge in both languages with plain and encrypted journals. It checked the save bar, cancelling a discard, changing languages, visiting privacy and storage mid-edit, changing the idle timer and recovery option, saving a calendar change and opening backup after discarding edits. Saving device preferences and discarding calendar changes left journal bytes unchanged.
- Fifteen other Edge workflows passed across the design pass, covering the general app, Simple entry, updates, Persian, screen privacy, transfer, merging, drafts, estimates, history, Journal, month, Undo, year and paused entries. After refining the privacy text and controls, the screen privacy, updates, paused entries, Persian and Simple entry checks were repeated.
- Chrome axe-core checks under WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags found no reported violations or horizontal overflow in 120 layouts. Checks covered 320 × 568, 390 × 844, 768 × 470 and 1,360 × 940 in both languages. States included the initial list, passphrase controls when encrypted, backups, calendar before and after an edit, discard confirmation, screen privacy and expanded help. Desktop browser checks used software rendering.
- The packaged web app upgraded from 0.41.0 to 0.42.0 offline after downloading the update. The test unlocked the original journal, reviewed reports and discarded a cycle edit after visiting storage. Encrypted bytes stayed unchanged.
- The [Android 16 emulator workflow](../tests/android/JournalTest.java) passed on the packaged APK. It verified that encrypted Settings opened with the cycle fields collapsed and no save bar, expanded Backups & data, opened restore and completed a selective import alongside the journal, lock, Undo and Android Back checks.
- The Windows WebView2 smoke test passed. The Windows archive, web archive and Android development APK matched all 58 web files (1,022,700 bytes). The service worker verifies 57 offline assets. The APK passed v2 and v3 signature verification.
- Tests on physical phones, hands-on assistive technology checks, first-use research and independent clinical and privacy reviews remain open.

## Finding an older entry · 0.41.0

The [Journal walkthrough](research.md#finding-an-older-entry--22-december-2026) focused on finding a month without knowing the exact date, changing an entry and resuming a filtered search.

- All 171 Node tests passed. The [Journal tests](../tests/journal.test.js) check counts after combined filters and search, skipped months, leap day, the Solar Hijri year boundary and showing all 31 days without pagination.
- The [encrypted offline workflow](../tests/journal-browser.js) exercised the month picker, keyboard cancellation, changing years, month arrows, empty results, custom dates, live counts, sorting, editing, returning focus, pagination, switching calendars, Nowruz and locking. The tests verify that browsing leaves encrypted bytes unchanged and that the month picker contains no note text.
- The encrypted Journal test passed in Chrome and Edge. Eight additional Edge workflows covered impact, general browser behavior, Persian, Undo, midnight rollover, Simple entry, screen privacy and period history.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow in 140 layouts. The checks used English and Persian at 320 × 568, 360 × 640, 390 × 844, 561 × 755, 760 × 530, 920 × 760 and 1,360 × 940. The ten states covered the list, picker, selected month, reopened picker, search, filter dialog, filtered month, narrowed picker, all matching months and no results.
- The [search benchmark](../tests/search-performance.js) used 1,825 daily entries in Chrome on Windows. The p95 of repeated synchronous search input handling was 0.3 ms in both languages. The first search, which builds an in-memory index, took 4.6 ms in English and 8.1 ms in Persian.

| Month navigation, p95 | English, Gregorian | Persian, Solar Hijri |
|---|---:|---:|
| Open the picker | 34.1 ms | 34.2 ms |
| Choose the earliest year | 34.4 ms | 34.3 ms |
| Open the earliest month | 34.0 ms | 34.6 ms |
| Advance to the next month | 34.3 ms | 34.0 ms |

These are desktop browser measurements with GPU acceleration disabled. Each month interaction includes two animation frames, with three warmups and 20 measured samples per language. The check verified the earliest entry was present and that browsing left storage unchanged.

- A journal encrypted by the packaged 0.40.0 web app survived offline activation of 0.41.0. The private note was accessible in the selected month and absent from the month chooser and Insights. Browsing and reviewing summaries left the encrypted bytes unchanged.
- The Windows WebView2 smoke test passed, including opening a month, returning to all months and filtering for cramps. The [Android 16 emulator test](../tests/android/JournalTest.java) passed on the packaged APK. It opened the picker with four active filters, checked that note text was absent and retained the filters when returning to all months. The three packages matched all 56 web files (1,011,224 bytes). The service worker verifies 55 offline assets. The development APK passed v2 and v3 signature verification.
- Physical phone performance, hands-on assistive technology checks, first-use research and independent clinical and privacy reviews remain open.

## Choosing an insight · 0.40.0

The [walkthrough](research.md#choosing-an-insight--22-december-2026) compared the same English profiles before and after the Insights redesign. The populated journal had 71 entries across 165 days, including six period starts. Measurements are document heights in CSS pixels at the initial scroll position with all disclosures closed.

| Insights | 0.39.0 | 0.40.0 |
|---|---:|---:|
| Empty, 390 × 844 | 1,280 | 1,229 |
| Populated, 390 × 844 | 3,876 | 1,634 |
| Populated, 1,360 × 844 | 2,796 | 996 |

The populated phone page was about 58% shorter. The measurements describe scrolling distance and do not establish how easily people understand the controls.

- All 168 Node tests passed. The [new rendering tests](../tests/insights.test.js) check the empty and populated overviews, rendering only the selected chart, access to the other two, reverse chronological history and absence of note text.
- The [offline browser workflow](../tests/simple-browser.js) checks keyboard expansion of period history, switching charts, retaining a 12-week filter, returning focus to the previous chart choice, protecting note text and leaving journal storage unchanged in English and Persian. Edge regression runs covered comparisons, impact, history, concurrent changes, cycle details, estimates, period editing, visit summaries, undo, the Persian workflow and the main browser test.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 100 layouts. We tested ten states in each language at 320 × 568, 390 × 844, 780 × 620, 851 × 390 and 1,360 × 940. The states included three empty-journal views, the populated overview, expanded history, eight and twelve weeks of symptoms, comparison, impact and returning to the list. An earlier run flagged the chart's negative side margins on phones. Removing those margins and wrapping weekly buttons into shorter rows resolved the overflow.
- The [performance test](../tests/performance.js) used 1,825 synthetic days in Chrome on Windows. The p95 for navigation across the four tabs was 34 ms in both languages. Switching the cycle comparison window took 34 ms in English and 35 ms in Persian at p95. Changing the daily impact range took 34 ms in both. Each sample includes two animation frames. Browser automation ran with GPU acceleration disabled.
- An encrypted journal created with the packaged 0.39.0 web app survived offline activation of the downloaded 0.40.0 archive. Opening period history and daily impact, switching back, discarding weekly drafts and checking summary redaction and opt-in left the encrypted bytes unchanged. The private note stayed out of Insights.
- The Windows WebView2 smoke test passed, including opening the history table after Undo and Redo and editing a day in a cycle comparison. All three packages matched the 56 web files (998,933 bytes). The service worker verifies 55 offline assets. The development APK passed v2 and v3 signature verification.
- The [Android 16 journal test](../tests/android/JournalTest.java) passed on a fresh emulator with Vulkan disabled and 4 GB of memory after the first emulator disconnected before returning a result. The same APK opened period history, compared the two completed cycles, switched to daily impact and returned focus to its chart choice. The test continued through visit summaries and calendar checks.
- Real-device performance, manual assistive technology checks, first-use research and independent clinical and privacy reviews remain open.

## Adding a second answer · 0.39.0

The [walkthrough](research.md#adding-a-second-answer--22-december-2026) focused on opening a second topic, correcting an answer and saving. After answering Pain, opening Symptoms now takes one tap instead of two. At 320 pixels wide, the shortcuts can require scrolling. Save remains in the footer.

| Smallest pain score button in Simple view | 0.38.0 | 0.39.0 |
|---|---:|---:|
| 320 px wide | 25.1 × 42 | 53.6 × 48 |
| 390 px wide | 29.2 × 42 | 64.6 × 48 |
| 1,360 px wide | 49.2 × 44 | 49.2 × 54 |

Dimensions are in CSS pixels. In English and Persian, every Simple pain score measured at least 44 × 44 at widths 320, 390, 600, 601, 780, 781, 800, 1,010, 1,011 and 1,360. The [browser test](../tests/simple-browser.js) checks that the buttons stay in place after choosing 10 at both phone widths. A separate 800 × 390 test caught a clipped scale in All sections. After adjusting the grid to two rows, the entire scale fit above the footer.

| Offline interaction, p95 | English | Persian |
|---|---:|---:|
| Open Log entry | 34.4 ms | 34.4 ms |
| Open Pain | 34.6 ms | 33.9 ms |
| Switch directly to Mood | 34.0 ms | 34.4 ms |
| Undo | 34.1 ms | 34.2 ms |
| Redo | 34.3 ms | 34.6 ms |

The [timing test](../tests/entry-performance.js) used Chrome at 390 × 844 with 1,825 synthetic days, four warmups and 24 samples per language. Timings include two animation frames. Browser automation ran on Windows with GPU acceleration disabled. These measurements do not predict touch latency on a physical phone.

- All 165 Node tests passed. The English and Persian Simple workflow passed offline in Chrome and Edge, including zero pain, filtered symptoms, independent Undo and Redo, switching topics, the optional cycle change, clearing a saved answer, and keeping private text out of summaries. Regression runs covered entry dates, guided logging, weekly editing, review, paused and moved drafts, past answers, comparisons, midnight rollover and the main browser workflow.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow in 130 layouts. The checks covered English and Persian at 320 × 568, 390 × 844, 780 × 620, 800 × 390 and 1,360 × 940. The 13 states covered empty and filled topic lists, Mood before and after a choice, Pain before and after Undo, Symptoms, Flow, Impact, Notes with Cycle change closed and open, All sections and Step by step.
- The packaged 0.38.0 web app created an encrypted journal. After downloading 0.39.0 and activating it offline, the new editor displayed the original note only when opened. Discarding weekly edits and testing summary redaction and opt-in left the encrypted bytes unchanged.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) and [Android 16 emulator journal test](../tests/android/JournalTest.java) both passed. Each exercised Undo, Redo and switching directly from Pain to Mood. All three packages matched the 56 web files (992,007 bytes). The service worker verifies 55 offline assets. The development APK passed v2 and v3 signature verification.
- Physical phone testing, first-use studies, hands-on assistive technology checks and independent clinical and privacy reviews remain open.

## Simpler first use · 0.38.0

The [research review](research.md#simpler-first-use--22-december-2026) describes the design trade-offs. Measurements used the same empty English profile setup and viewports for each version.

| First view | 0.37.0 | 0.38.0 |
|---|---:|---:|
| Log entry, controls in the phone viewport | 33 | 20 |
| Log entry, controls in the desktop viewport | 61 | 38 |
| Today, controls in the desktop viewport | 55 | 21 |
| Today, controls in the phone viewport | 16 | 18 |
| Today, phone page height | 1,665 px | 947 px |
| Empty Insights, phone page height | 2,606 px | 1,280 px |

Phone size was 390 × 844 and desktop size was 1,320 × 840 CSS pixels. Counts include enabled buttons, summaries, inputs, selects and textareas fully within the viewport whose centers could be hit, including date buttons. Links were excluded. The shorter Today page brings two additional actions into the initial phone viewport. These measurements describe the layout. They cannot establish that a first-time user understands the app more easily.

- All 162 Node tests and 35 browser workflows passed, including reruns. The [new offline workflow](../tests/simple-browser.js) ran in Chrome and Edge in English and Persian. It exercised the collapsed panels, individual topics, date changes, combining six topics across three views, editing from review, zero and empty answers, saving, reopening and remembering the selected view. It checked that note text stayed out of the topic list and review.
- Initial accessibility checks identified a visible-label mismatch on filled topics. The updated buttons derive their accessible names from the displayed text. Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow in 110 layouts across both languages. These covered Today with its panels closed and expanded, Calendar, empty Insights, empty Journal, the empty and filled topic chooser, mood, symptoms, All sections and Step by step at 320 × 568, 390 × 844, 780 × 620, 800 × 390 and 1,360 × 940.
- The [offline timing test](../tests/entry-performance.js) used 1,825 synthetic days and 24 samples per language in Chrome at 390 × 844. Opening Log entry, choosing Pain and returning to the topics took 34.6, 34.3 and 33.8 ms at p95 in English and 34.2, 34.3 and 33.8 ms in Persian. Each measurement includes two animation frames. Browser automation ran on Windows with GPU acceleration disabled.
- An encrypted journal created with the 0.37.0 web archive survived offline activation of the downloaded 0.38.0 update. The existing note was absent from the topic list and present when opened. Discarding weekly edits and testing the summary privacy options left the journal bytes unchanged.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) and [Android 16 emulator journal test](../tests/android/JournalTest.java) both opened Simple view, marked pain zero, verified the topic summary, cleared the answer and continued into multi-day entry. The development APK passed v2 and v3 signature verification. All three packages matched the 56 web files (981,783 bytes). The service worker verifies 55 offline assets.
- Physical phone performance, hands-on assistive technology checks, first-use studies and independent clinical and privacy reviews remain open.

## Daily impact across several dates · 0.37.0

- All 162 Node tests passed. The [week tests](../tests/week-checkin.test.js) cover independent symptom and activity histories, explicit zero, skipped days, saved fields and rejection of invalid, duplicate or overlapping activities before writing any date.
- The [offline workflow](../tests/week-symptoms-browser.js) passed in Chrome and Edge in English and Persian across leap day and Nowruz. The test opened Impact directly from guided entry, moved across locked dates by keyboard, restored activities after choosing **No disruption**, switched back to a filtered symptom list, corrected an activity from review and saved three days to an encrypted journal. Undo restored the original records. Locking cleared the draft.
- Nine more Edge workflows passed, covering weekly mood and pain, daily entry, week paging, guided answers, symptom search, review, past answers, daily impact reports and Persian layout.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 50 layouts. Checks covered mood and pain, impact, restoration guidance, review and correction in both languages at 320 × 568, 390 × 844, 780 × 620, 800 × 390 and 1,360 × 940. Hands-on screen reader testing remains open.
- The [offline benchmark](../tests/entry-performance.js) used 1,825 synthetic days, 24 samples per language and a 390 × 844 viewport in Chrome on Windows. The p95 times for opening Impact, marking Sleep and reviewing two days were 34.3 ms, 34.2 ms and 34.5 ms in English and 34.1 ms, 34.2 ms and 34.8 ms in Persian. Timings include two animation frames. Browser automation ran with GPU acceleration disabled. Phone performance remains unmeasured.
- The archived 0.36.0 web app downloaded the 0.37.0 update, then activated it offline. The previously saved sleep answer stayed locked. Reviewing and discarding two new dates left the encrypted journal byte-for-byte unchanged.
- The [Android 16 emulator test](../tests/android/JournalTest.java) reviewed sleep disruption on one date and no disruption on another, discarded both without writing a journal, then passed the encrypted journal, undo, import, lock and calendar checks.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) verified both **Sleep** and **No disruption** alongside symptoms in the review. The APK and both ZIPs matched all 55 client files (970,006 bytes). The service worker verifies 54 offline assets. The development APK passed v2 and v3 signature verification.

## Weekly symptoms · 0.36.0

- All 159 Node tests passed. The [week tests](../tests/week-checkin.test.js) check selections on independent days, removal of the final item, explicit zero, restoration after choosing **No symptoms**, existing answers and rejection of invalid or duplicate symptom values before any date changes.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 50 layouts. Checks covered mood and pain, the symptom grid, a filtered list, review and correction in English and Persian at 320 × 568, 390 × 844, 780 × 620, 800 × 390 and 1,360 × 940. These checks do not replace hands-on screen reader testing.
- The [offline benchmark](../tests/entry-performance.js) used 1,825 synthetic days, a 390 × 844 viewport and 24 samples per language in Chrome on Windows. The p95 times for opening Symptoms, marking a day and reviewing two days were 34.2 ms, 34.7 ms and 34.1 ms in English and 34.3 ms, 34.3 ms and 34.1 ms in Persian. Each measurement includes two animation frames. Browser automation used GPU acceleration disabled. These measurements do not establish phone performance.
- The [offline browser workflow](../tests/week-symptoms-browser.js) passed in Chrome and Edge in English and Persian at leap day and Nowruz. It covered a guided entry opening the Symptoms tab, keyboard navigation across locked days, searching, restoring an accidentally replaced list, a zero pain score, a symptom-free day, correction from review and a five-day save. Undo restored the original records. A second window saved a symptom-free answer and a note while a group was under review. Keeping that window’s answer preserved the note and added the nonconflicting day. Lock removed the editor.
- Eight additional Edge workflows passed. They covered multi-day mood and pain, daily entry, week paging, guided answers, single-day symptom search, review and corrections, past answers and Persian layout.
- The archived 0.35.0 web package downloaded the 0.36.0 update and activated it offline. Reviewing cramps on two dates and discarding the changes left the encrypted journal bytes and the original note intact.
- The [Android 16 emulator test](../tests/android/JournalTest.java) selected cramps on two dates, checked that the review contained both symptom entries and discarded the group without creating a stored journal. The packaged app also passed the remaining encrypted journal checks.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) selected cramps on two dates and verified both rows in the review. The APK and both ZIPs matched all 55 client files (967,548 bytes). The service worker verifies 54 offline assets. The development APK passed v2 and v3 signature verification.

## Mood and pain for several days · 0.35.0

- All 155 Node tests passed. The [weekly tests](../tests/week-checkin.test.js) check date boundaries, explicit zero, untouched dates, private field exclusion, simultaneous edits and all-or-nothing validation when a score is invalid or the clock moves backwards.
- The [offline weekly workflow](../tests/week-checkin-browser.js) passed in Chrome and Edge in English and Persian. Tests used leap day and Nowruz, opened the previous week, returned to the current week, and checked a single-day draft could not be lost by opening the multi-day view. The tests entered a mood and zero pain on one day, filled a missing mood alongside a saved zero on another and corrected a third score during review. A recorded score and mood disabled both controls on a fourth date.
- The encrypted bytes were unchanged through review and a simulated storage failure. Retrying saved just the three days. Decryption showed the pre-existing note, symptoms and flow intact. Undo restored the entire original journal. Another window subsequently saved pain and a note while the first window was reviewing its changes. Choosing the other window’s score kept the note and added the nonconflicting draft mood. Lock removed the editor. On an empty profile, cancelling the first-save protection prompt restored the review and discarding the draft left storage empty.
- A first axe-core scan flagged the visible days and accessible names as inconsistent. The updated labels begin with the displayed weekday and date and include saved or draft status, mood and pain. The repeat scan found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 50 layouts in Chrome. The scan covered the day editor, weekly answers, a saved answer, review and discard in English and Persian at 320 × 568, 390 × 844, 780 × 620, 800 × 390 and 1,360 × 940. Manual screen reader and physical phone testing are still needed.
- The [offline editor benchmark](../tests/entry-performance.js) used 1,825 synthetic days, a 390 × 844 viewport and 24 samples per language in Chrome on Windows. The p95 times for opening the weekly editor, choosing an answer and reviewing two days were 41.0 ms, 34.4 ms and 35.5 ms in English and 34.5 ms, 34.1 ms and 34.2 ms in Persian. Each sample includes two animation frames. These are desktop browser measurements. GPU acceleration was disabled for the browser automation.
- Six additional workflows passed in Edge, covering the daily editor, week paging, guided answers, moving a draft, past answers and date rollover. The past-answers test timed out during an offline reload on the first run. It passed separately without a code change.
- The archived 0.34.0 web package downloaded the 0.35.0 update and activated it offline. The test reviewed two dates, discarded the group, returned to the existing note and verified the encrypted journal bytes were unchanged.
- The [Android 16 emulator test](../tests/android/JournalTest.java) opened the packaged editor, recorded zero pain on one day and a mood on another, verified two review rows, and discarded both without writing a journal. The rest of the encrypted journal workflow also passed. The emulator ran with a disposable profile.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) reviewed a zero pain score and a mood on two different dates and returned to the daily editor after discarding them. Both ZIPs and the development APK matched all 53 web files (953,348 bytes). The service worker verifies 52 offline assets. The development APK passed v2 and v3 signature verification.

## Correcting an unsaved entry’s date · 0.34.0

- All 151 Node tests passed. The [draft tests](../tests/draft.test.js) cover additions, existing values on either day, removed answers, cycle changes, zero pain, explicitly empty lists, prompt redaction and Undo after edits.
- The [offline correction workflow](../tests/move-draft-browser.js) passed in Chrome and Edge in English and Persian. Tests used two encrypted synthetic journals at leap day and Nowruz. A draft included a new note, zero pain, no symptoms and no disruption. The editor blocked a move onto saved pain and a note, then moved the draft to a different day with existing flow. Undo returned to the original day with its mood intact. The journal bytes stayed unchanged through the move, Undo, a second move, pause, lock and resume. After saving, the decrypted journal matched the expected records. A second window filling a destination removed the move option from the first window without changing its draft.
- Chrome axe-core scans with the selected WCAG A/AA tags reported no violations or horizontal overflow in 40 layouts. These covered the prompt, overlap warning and both editor modes after moving, in English and Persian at 320 × 568, 390 × 844, 780 × 620, 800 × 390 and 1,360 × 940. Manual screen reader and physical phone testing are still needed.
- The [offline benchmark](../tests/entry-performance.js) used 1,825 synthetic days, a 390 × 844 viewport and 24 samples per language in Chrome on Windows. The p95 time through two animation frames was 34.8 ms in English and 36.6 ms in Persian for moving a draft, and 33.9 ms and 34.6 ms for Undo. Other workflows ran concurrently. One unrelated measurement, opening guided mode in English, reached 171.2 ms at p95. These timings include display scheduling. Browser automation used GPU acceleration disabled.
- On a separate run with no other automation running, moving the draft measured 34.3 ms at p95 in both languages. Undo measured 34.4 ms in English and 34.2 ms in Persian. Opening guided mode measured 34.3 ms and 34.2 ms respectively. The earlier slowdown did not recur. These desktop results do not establish phone performance.
- Thirteen additional browser workflows passed in each browser. They covered calendar navigation, saved readings, dates across midnight, guided logging, symptoms, review, undo, past answers, encrypted pause, Persian and the main application workflow.
- An archived 0.33.0 installation activated the downloaded 0.34.0 web update offline. Moving a new zero pain score to the prior day left the original note in place. Undo restored the draft on its original date and the encrypted bytes were unchanged.
- The [Android 16 emulator test](../tests/android/JournalTest.java) moved a zero pain score to today, checked that the journal still had no stored record, and undid the move. The packaged app then completed the remaining journal, encryption and calendar checks.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) moved a zero pain score to today and undid the move. Both ZIPs and the development APK matched all 51 web files (932,860 bytes). The service worker verifies 50 offline assets. The development APK passed v2 and v3 signature verification.

## Browsing dates inside Log entry · 0.33.0

- All 148 Node tests passed. [Date labels](../tests/entry.test.js) include both years when a week spans January 1 or Nowruz. [Gesture tests](../tests/date-swipe.test.js) cover direction, short taps, vertical movement, pinch, cancellation, a disconnected grid and a blocked editor.
- Fourteen workflows passed in both Chrome and Edge with GPU acceleration disabled in the automated browsers. The [week test](../tests/entry-week-browser.js) used touch input in an offline 390 × 844 viewport in English and Persian. The same swipe that had left the page on 0.32.0 now opened the previous seven days. The test also paged across months, checked the guided pain scores, cancelled a date switch, then saved today’s answer and opened a day with a recorded zero. The encrypted journal was byte-for-byte unchanged before saving. Decryption after saving confirmed that only today’s score was added.
- Chrome axe-core scans with the selected WCAG A/AA tags reported no violations or horizontal overflow in 48 layouts. These covered six questions, two languages and 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940 viewports. Screen reader use and real phone gestures still need hands-on testing.
- The [offline editor benchmark](../tests/entry-performance.js) used Chrome on Windows with GPU acceleration disabled, a 390 × 844 viewport and 1,825 synthetic days. Across 24 samples per language, p95 time through two animation frames was 34.9 ms in English and 34.1 ms in Persian for the previous week, and 34.4 ms and 34.6 ms respectively for **Back to entry**. These measurements include frame scheduling and describe this test host only.
- An archived 0.32.0 installation activated the downloaded 0.33.0 update offline. The test unlocked the synthetic journal, browsed the previous week and returned to the original note marker. The encrypted bytes were unchanged.
- The browser test also checked keyboard paging and crossing midnight while viewing another week in each language. The Gregorian date field opened January 8, 1900. Paging back stopped at January 1 and disabled the previous arrow. The [Android 16 emulator test](../tests/android/JournalTest.java) exercised the packaged week controls, returned to the original day and completed its encrypted journal workflow. Touch swipes were tested in browser emulation.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) verified that the month and week stayed in sync when browsing and returning to the entry. Both ZIPs and the development APK matched all 51 web files (926,126 bytes). The service worker verifies 50 offline assets. The development APK passed v2 and v3 signature verification.

## Adjusting a period on Calendar · 0.32.0

- All 146 Node tests passed. The [range tests](../tests/month.test.js) check selection in either order, moving the nearer end, midpoint ties, explicitly moving either boundary, collapsing to one day, the 366-day limit and keeping draft amounts on their original dates.
- Eleven targeted browser workflows passed in both Chrome and Edge with GPU acceleration disabled for the browser automation. They covered calendar marking, date selection, the daily editor, period amounts, period history, date rollover, undo, Persian and the main application workflow.
- The [offline calendar test](../tests/mark-flow-browser.js) selected a range in reverse across leap day and Nowruz, extended it through today, entered amounts, cancelled a reset, and shortened the range using the keyboard. Extending the range again restored the amount for the reselected date. The preview left the encrypted bytes unchanged. The review required confirmation to replace spotting and the save retained zero pain, symptoms, mood, activity and the original note. Undo restored the previous records. Week view covered eight dates and two pages of amounts. Reset and locking cleared the draft.
- In a separate two-tab check, a second tab recorded spotting and a note while the amount editor was open. The editor displayed the change notice. On return the calendar showed the spotting marker beside the draft bars. The review kept the note private and the confirmed save retained it.
- In the initial 390 × 844 walkthrough, a tap on December 21 replaced the December 16–20 selection. Repeating it on 0.32.0 produced December 16–21. A second walkthrough on a 320 × 568 screen caught a scroll jump after the first tap. The revised view retained the weekday row and the month heading for the second tap.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 50 layouts. Checks covered a single date, Flow by day, a range with draft amounts, moving the start and the review in English and Persian at 320 × 568, 390 × 844, 781 × 620, 800 × 390 and 1,360 × 940. These checks do not replace manual use with TalkBack or Narrator.
- The [offline benchmark](../tests/period-picker-performance.js) used Chrome on Windows at 390 × 844 with 1,825 synthetic days. The initial run measured 63–64 ms at p95 for the five calendar actions and 64 ms for the idle frame wait. After the focus and contrast fixes a repeat timed out during initial navigation. The final run used GPU acceleration disabled in the test browser. Across 30 runs per language, p95 time through two animation frames was 34–35 ms for completing a range, adjusting it, opening the amount editor, applying amounts and opening the review. Waiting for two frames without clicking measured 35 ms at p95 in both languages. These values include display scheduling. The different browser settings preclude a speed comparison. Cancelling left the journal unchanged.
- The [Windows WebView2 test](../windows/Smoke.cs) and [Android 16 emulator test](../tests/android/JournalTest.java) both previewed Medium on a saved period day, verified that replacement required confirmation, returned to the draft and cancelled. A physical phone is still needed for device testing.
- The archived 0.31.0 web package upgraded to 0.32.0 offline. The calendar opened the saved Heavy amount, previewed a switch to Medium and retained the encrypted bytes after cancellation.
- A separate forced-colors check exposed white flow bars against a white calendar and a partly obscured focus target on a short screen. The bars now follow the system text color and the calendar scrolls the focused control above the bottom navigation. The browser test checks both conditions at 320 × 568. The calendar workflows and accessibility scans were repeated after these changes.
- Both ZIPs and the development APK matched all 50 client files (920,727 bytes). The service worker verifies 49 offline assets. The development APK passed v2 and v3 signature verification.

## Following a question across dates · 0.31.0

- All 144 Node tests passed. The [guided date tests](../tests/entry-readings.test.js) check missing answers, zero, empty lists, all flow and mood options, note privacy, Persian numbers and when the dated save shortcut is available.
- Twelve targeted workflows passed in both Chrome and Edge, covering guided dates, entry review, calendar navigation in the editor, unsaved and paused entries, day rollover, symptoms, past answers, period amounts, Persian and the main application workflow. Some browser runs stalled during and after emulator startup. The affected runs passed with GPU acceleration disabled in the test browsers. The packaged apps use their usual rendering settings.
- The [offline browser test](../tests/entry-readings-browser.js) passed in Chrome and Edge across leap day and Nowruz. It checked the six questions, keyboard selection from another month, changing the date without losing the active question, and retaining the original saved score in the calendar until a save succeeds. The test switched between questions and made multiple edits to check that the shortcut disappeared.
- A simulated storage failure left the encrypted bytes and selected date intact. Retrying saved zero pain and opened the following day's own answers. A subsequent symptom change saved on the correct date through the unsaved-changes prompt. Locking removed the guided calendar. In a separate fresh profile, cancelling the storage choice kept the draft with no journal on disk. Retrying saved an explicit empty activity list on the previous day.
- The first accessibility scan identified a mismatch between the weekday shown on the phone and the date button's accessible name. After correction, Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 48 layouts. These covered six steps in English and Persian at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940. The visible pain buttons also stayed in place when a score was selected. Manual screen reader and usability tests remain open.
- The [offline timing test](../tests/entry-performance.js) measured Chrome on Windows at 390 × 844 over 1,825 synthetic days. After four warmups and 24 samples per language, p95 time through two animation frames was 39.6 ms to enter guided mode, 37.0 ms to change questions and 36.9 ms to change dates in English. Persian results were 41.8, 37.2 and 38.9 ms. Browsing left the journal unchanged. These measurements include frame scheduling and exclude physical phone latency.
- The archived 0.30.0 web package upgraded to 0.31.0 offline. Flow and note indicators appeared on the original date, personal text stayed out of the calendar and cancelling the edits left the encrypted bytes unchanged.
- The [Windows WebView2 test](../windows/Smoke.cs) and [Android 16 emulator test](../tests/android/JournalTest.java) both switched to a previous date on Pain, selected zero, checked the dated save option, cleared the draft score and returned to today on the same step. Physical phones remain untested. Both ZIPs and the development APK matched all 50 client files (914,799 bytes). The service worker verifies 49 offline assets. The development APK passed v2 and v3 signature verification.

## Recording flow by day · 0.30.0

- All 140 Node tests passed. Twelve targeted browser workflows passed in both Chrome and Edge, covering period dates and amounts, past periods, the calendar, daily entries, undo, concurrent edits, date rollover, Persian and the main application workflow.
- The [range tests](../tests/flow-days.test.js) check date bounds, retaining amounts on their original dates, excluding trimmed days and distinguishing an unspecified amount from spotting. The [encrypted offline test](../tests/flow-days-browser.js) covered ten dates across leap day and Nowruz. Applying amounts left the saved bytes unchanged. The review required confirmation to replace spotting. A simulated storage failure preserved the review for retry. The saved result retained notes, symptoms, zero pain, mood and activity. Undo restored a cleared amount. Covering the screen retained the draft and locking discarded it.
- The [two-tab test](../tests/history-tabs.js) changed the same day's flow and added a note in another offline tab while Flow by day was open. The first tab displayed a notice, preserved the local selection through a round trip from conflict review and kept the newer note when the local amount was chosen.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no horizontal overflow across 24 layouts. The date form, amount grid and review were checked at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940 in English and Persian. Each amount button measured at least 44 × 44 CSS pixels. With forced colors at 320 × 568, all ten rows could be reached and selected by keyboard across pages in both languages. Manual TalkBack and Narrator testing remains open.
- The [offline timing test](../tests/period-picker-performance.js) used Chrome on Windows at 390 × 844 with 1,825 synthetic days and 30 repetitions per language. Opening Flow by day, choosing an amount and applying it took 64, 93 and 93 ms at p95 in English and 64, 63 and 64 ms in Persian. The same wait for two animation frames without a click measured 113 ms at p95 in English and 63 ms in Persian. Medians were 62–63 ms for all actions and the idle check. Frame scheduling varied enough to prevent a reliable speed comparison with 0.27.0. Cancelling left the journal unchanged.
- The [Windows WebView2 test](../windows/Smoke.cs) and [Android 16 emulator test](../tests/android/JournalTest.java) both applied two amounts, reopened the grid, cancelled a reset and checked that the draft survived without writing to storage. Physical phone testing remains open.
- An offline upgrade using the archived 0.29.0 and 0.30.0 web packages preserved the encrypted journal, including after cancelling a change to an existing amount. Both ZIPs and the development APK matched all 49 client files (907,083 bytes). The service worker verifies 48 offline assets. The development APK passed v2 and v3 signature verification.

## Pause and recover a daily entry · 0.29.0

- All 136 Node tests passed. Twelve browser workflows passed in both Chrome and Edge, covering pause and resume, entry and review, guided entry, unsaved changes, symptom and past-answer selection, date rollover, concurrent edits, screen privacy, Persian and the main application workflow.
- The [offline recovery test](../tests/paused-browser.js) paused a guided entry before Nowruz and resumed it after midnight. An incorrect passphrase did not reveal or consume the draft. The prompt showed six changed section names. Resume restored a cleared flow answer, zero pain, an explicit empty symptom list, impact, a cycle change and a note with trailing spaces. Saving updated only the original date. Both browser storage areas were unchanged by manual pause. Neither the locked page nor the prompt contained the note.
- Inactivity under the cover and immediate background locking both recovered a draft when enabled. The default still discarded edits. Expiration, reloading and an edit in another tab prevented reuse. A failed manual encryption attempt kept the editor open for retry. A failed automatic encryption attempt still locked the journal. Both preserved the saved bytes. The [unit tests](../tests/paused.test.js) also covered clearing and replacing a pending operation, validation, backward clock movement and single use.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 32 layouts. These covered screen privacy, entry review, unsaved changes and resumption at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940 in English and Persian. The checks do not replace manual use with TalkBack or Narrator.
- The [pause benchmark](../tests/paused-performance.js) used 1,825 synthetic days, a 3,000-character note and an offline Chrome session on Windows at 390 × 844. After two warmups and 20 samples per language, p95 time through two animation frames was 33.5 ms to pause, 133.6 ms to unlock with the draft prompt and 33.7 ms to resume in English. Persian results were 33.5, 133.4 and 33.8 ms respectively. The saved journal remained byte-for-byte unchanged.
- The [Windows WebView2 test](../windows/Smoke.cs) paused from the unsaved-changes prompt after a window close request. The [Android 16 emulator test](../tests/android/JournalTest.java) paused from Review. Both unlocked, checked the prompt for note exposure and resumed the correct text. Physical phone testing, independent security review and process termination tests remain open. JavaScript cannot guarantee immediate erasure of memory.
- The archived 0.28.0 web package upgraded to 0.29.0 offline and retained the encrypted journal. Both ZIPs and the development APK matched all 47 client files (891,006 bytes). The service worker verifies 46 offline assets. The development APK passed v2 and v3 signature verification.

## Choosing past answers · 0.28.0

- All 132 Node tests passed. The [selection tests](../tests/past-answers.test.js) include leap day, the minimum supported date, the seven-day limit, individual symptoms, zero pain, explicit empty lists, previously cleared fields and the exclusion of notes and cycle events.
- The [offline browser test](../tests/past-answers-browser.js) passed in Chrome and Edge in English and Persian. It used two days across Nowruz, a saved spotting record, an unsaved mood and a private note. The test switched sources, cancelled, picked two of three symptoms, restored zero pain and reviewed the combined draft. Saved bytes did not change until the final save. Undo restored the original days. A change to an earlier device date blocked submission, the privacy cover concealed the selection and idle lock dropped the entire draft.
- Automated scans initially found a mismatch between the weekday buttons and their accessible names. After correction, Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no horizontal overflow in either language at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940. At 320 × 568, Chrome forced-colors emulation with reduced motion allowed keyboard selection of all 25 possible items with visible focus in each language. Manual Narrator and TalkBack testing is still needed.
- The [entry timing test](../tests/entry-performance.js) used 1,825 synthetic days offline in Chrome on Windows at 390 × 844. After four warmups, 24 samples per language gave p95 times to the second animation frame of 33.4 ms in English and 33.5 ms in Persian for opening the picker. Reviewing the combined draft took 33.5 ms and 33.7 ms respectively. The measurements include the frame wait. They do not measure real phone latency or user completion time.
- [Windows WebView2](../windows/Smoke.cs) reviewed a prior mood. The [Android 16 emulator](../tests/android/JournalTest.java) chose a prior pain score of zero and confirmed the note and flow stayed behind. Both discarded the draft and continued their encrypted journal tests.
- The 0.27.0 web archive upgraded to 0.28.0 offline. Opening the existing encrypted journal and cancelling edits left the original encrypted bytes unchanged. Both ZIPs and the development APK matched all 46 web files (880,353 bytes). The service worker verifies 45 offline assets. The development APK passed v2 and v3 signature verification.

## Log period and Edit period · 0.27.0

- All 128 Node tests passed. Ten browser workflows passed in both Chrome and Edge during development. These covered the new picker, past periods, conflicts between tabs, individual flow days, undo, month view, Log entry, date changes, Persian and the main application workflow.
- The [offline picker test](../tests/period-picker-browser.js) selected ranges across leap day and Nowruz with arrow keys in both directions. It exercised the first-day and through-today shortcuts, reset, moving a boundary, editing an existing period, review and cancellation. Replacing spotting required confirmation and retained the note and zero pain score. Midnight left the range unchanged. Moving the clock behind the selected end disabled saving until the date was corrected.
- Checking the rendered calendar exposed a clipped legend that the automated accessibility scan missed. The regression test now checks the bounds of both labels at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940. Chrome axe-core scans found no violations under the selected WCAG A/AA tags at 320, 390, 768 and 1,280 pixels wide in English and Persian. Manual screen reader and motor accessibility testing remain open.
- The [local timing test](../tests/period-picker-performance.js) used 1,825 synthetic days, a 390 × 844 viewport and an offline Chrome session on Windows. Across 30 repetitions per language, opening the picker, paging back a month, selecting the first day and selecting the last day each took 33 ms at p50 and 34 ms at p95 measured to the second animation frame. These measurements include the frame wait. Physical phone latency remains unmeasured.
- The two-tab reminder test exposed occasional duplicate delivery attempts. The tabs now skip a simultaneous delivery when another tab holds the Web Lock. In a separate stress run with the final code, two tabs produced exactly one intercepted notification call per simulated day over 500 days in each browser. The [browser suite](../tests/browser.js) repeats this check over 31 days. The test intercepted the operating system call. Delivery on devices and browsers without Web Locks needs separate testing.
- The [Windows WebView2 test](../windows/Smoke.cs) and [Android 16 emulator test](../tests/android/JournalTest.java) both selected two days in the previous month, cancelled and continued into the journal. Chrome touch emulation also retained the draft across a change from portrait to landscape, then saved exactly the four corrected days offline in both languages. Both ZIPs and the development APK matched all 44 web files (867,138 bytes). The manifest covers 43 assets plus the service worker. APK signature verification passed for v2 and v3.
- An encrypted journal created from the 0.26.0 archive reopened after offline activation of the 0.27.0 archive. The picker marked the saved flow. Cancelling an adjusted period and discarding an edited note left the encrypted bytes unchanged. The visit timeline still excluded the note and the daily report included it only after opt-in.

## Date changes during logging · 0.26.0

- All 125 Node tests passed. Twelve browser workflows passed in each of Chrome and Edge, covering date changes, privacy, cross-window conflicts, the symptom picker, guided and full entry, drafts, review, comparison, month view, Persian and the main application workflow.

- The [offline date-change workflow](../tests/rollover-browser.js) passed in Chrome and Edge. The simulated Tehran clock crossed New Year with a draft open. The editor kept the date, selected text, guided step, search and answers. Saving before switching put the entry on 31 December and opened a blank 1 January. A mood tap on a stale dashboard required a second tap before writing.
- Nowruz passed while a Persian review was open. The new next-day option was unchecked and per-answer redo still restored zero pain. Other checks covered changing the browser time zone from Tehran to Tokyo and New York, preserving an in-progress period range and keeping the month cursor while browsing.
- Moving the clock behind a draft blocked saving, including at the first storage choice. Correcting the clock let the user retry. The screen cover kept the draft private and the normal inactivity timeout removed unsaved data.
- The [Windows WebView2 test](../windows/Smoke.cs) simulated the next local date while editing a note. The [Android 16 emulator test](../tests/android/JournalTest.java) advanced the date during Review and verified that returning to the original day removed the next-day option. Both tests used an isolated WebView clock. Physical phone testing is still needed.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across 24 layouts. The checks covered entry, review and the unsaved-changes prompt at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940 in English and Persian. Manual assistive technology testing remains open.
- After upgrading an archived 0.25.0 web package to 0.26.0 offline, an encrypted journal opened successfully. Reviewing and discarding an edit preserved the original encrypted bytes. Both ZIPs and the development APK matched all 42 client files (851,978 bytes). The manifest covers 41 assets plus the worker. APK signature verification passed for v2 and v3.

The [day-change benchmark](../tests/rollover-performance.js) refreshed an open draft across Nowruz with 1,825 synthetic days in offline Windows browsers at 390 × 844. It changed only the browser's civil date, leaving performance timing and animation frames on the real clock. Each p95 includes two animation frames and uses 24 forward changes after four warmups. Chrome measured 65.0 ms in English and 65.2 ms in Persian. Edge measured 65.2 ms in both languages. These timings exclude saving and encryption.

## Symptom picker · 0.25.0

- All 125 Node tests passed. The [picker tests](../tests/symptom-picker.test.js) check the edited date, the previous 30 days, the lower date boundary, deduplication and search terms in both languages.
- Nine browser workflows passed in Chrome and Edge. They covered the symptom picker, guided entry, the full form, drafts, review, comparison, month view, Persian and the main application workflow. The [offline picker workflow](../tests/symptoms-browser.js) used an encrypted journal to check that Recent excluded later dates, viewing choices left the draft unanswered and the first result cleared the footer at 320 × 568. It also checked keyboard focus after removal, hidden answers, restoring a mistaken “No symptoms” selection, undo in Review, a day switch, Persian search and locking.
- The [Windows WebView2 test](../windows/Smoke.cs) selected a headache, narrowed the view to the selected answer, replaced it with “No symptoms” and restored it before continuing through note review and window close.
- The [Android 16 emulator test](../tests/android/JournalTest.java) opened Recent on a new journal, checked that no answer was inferred, searched for a headache, filtered the selected answer and restored the choice after “No symptoms”. Android Back, draft review, encryption, undo, redo, lock and import also passed.
- A journal created in the archived 0.24.0 web package opened offline after activation of 0.25.0. Reviewing a change made through the new picker, undoing it and discarding the note edit left the encrypted journal byte for byte unchanged.
- Chrome axe-core checks reported no violations under the selected WCAG A/AA tags and no detected horizontal overflow in 40 layouts. These covered All, Recent, Selected, search and restoring choices at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940 in both languages. These checks do not establish accessibility conformance. Manual screen reader and physical device testing remain open.
- All 42 client files (844,647 bytes) matched across the Windows and web ZIPs and Android development APK. The manifest covers 41 assets plus the worker. APK signature verification passed for v2 and v3.

### Symptom picker responsiveness

The [entry benchmark](../tests/entry-performance.js) used 1,825 synthetic days in offline Windows browsers with a 390 × 844 viewport. Results use 24 samples after four warmups and include two animation frames, about 33 ms on this setup. Each iteration verified the expected list and checked that browsing left the stored journal unchanged. Timings exclude saving and encryption.

| Action | Chrome English / Persian p95 ms | Edge English / Persian p95 ms |
|---|---:|---:|
| Show Recent | 33.5 / 33.6 | 33.8 / 33.4 |
| Find a symptom | 33.8 / 33.6 | 33.5 / 33.4 |
| Show Selected | 34.8 / 33.4 | 33.7 / 33.6 |

## Step-by-step entry · 0.24.0

- All 122 Node tests passed. Eight browser workflows passed in both Chrome and Edge, covering guided entry, the full editor, drafts, review, comparison, month view, Persian and the main application workflow.
- The [guided entry test](../tests/guide-browser.js) skipped flow, recorded zero pain, chose a symptom with the keyboard, recorded no disruption, switched layouts, undid mood in Review and returned to cycle change. After advancing to the next date, the encrypted journal contained the expected answers on each date. Locking cleared the visible draft. A separate first-save test skipped every question, checked that an empty review could not save, added a note and canceled the storage choice. Retrying saved only the note.
- The [Windows WebView2 test](../windows/Smoke.cs) used the packaged app to enter guided mode, move from Flow to Mood, restore the full form, review a private note and exercise closing with unsaved edits.
- The [Android 16 journal test](../tests/android/JournalTest.java) passed on a disposable emulator with the packaged APK. It verified skipping Flow, returning with Back in the form, switching layouts, using Android Back from Review, keeping a draft and saving it encrypted. Earlier runs stalled at Back. One emulator displayed a System UI error over the app. The final run waited for launcher readiness and checked the activity had window focus before sending the key.
- The archived 0.23.0 web package created an encrypted journal. After offline activation of 0.24.0, switching to the guided view, reviewing edits, undoing a symptom and discarding the draft left the encrypted record byte for byte unchanged.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags and no detected horizontal overflow across all six steps at 320 × 568, 390 × 844, 800 × 390 and 1,360 × 940 in English and Persian. Manual assistive technology and physical phone tests remain open.
- All 41 client files (833,227 bytes) matched across the Windows and web ZIPs and Android development APK. The manifest covers 40 assets plus the worker. APK signature verification passed for v2 and v3.

### Guided view responsiveness

The [entry benchmark](../tests/entry-performance.js) used 1,825 synthetic days in offline desktop browsers at 390 × 844 CSS pixels. Each result uses 24 samples after four warmups and includes a wait for two animation frames, about 33 ms on this setup. Each iteration checked that browsing left the stored journal unchanged. These results exclude encryption and saving.

| Action | Chrome English / Persian p95 ms | Edge English / Persian p95 ms |
|---|---:|---:|
| Switch to Step by step | 33.4 / 33.4 | 33.5 / 33.4 |
| Move one step | 33.5 / 33.5 | 33.4 / 33.5 |
| Return to All sections | 33.5 / 33.5 | 33.5 / 33.5 |

## Review before saving · 0.23.0

- All 122 Node tests passed. The [review tests](../tests/checkin.test.js) check date boundaries including leap day and Nowruz, distinguish unanswered questions from explicit answers and verify that review markup omits note text.
- All 21 browser workflows passed in both Chrome and Edge. The [offline review workflow](../tests/checkin-browser.js) exercised editing from the summary, undo and redo for each of the six structured answers, a filtered symptom list, keyboard return to the editor, Persian text and dates, conflicting edits in another window and locking. On save, an existing next day kept its own answers and an empty next day opened blank. Canceling the first storage choice kept the draft. A simulated quota failure left the stored journal unchanged and preserved the original date and draft for retry.
- The [Windows WebView2 smoke test](../windows/Smoke.cs) opened Review, checked note privacy, returned to Notes and exercised window close with unsaved edits. The [Android 16 emulator](../tests/android/JournalTest.java) tested undo and redo for a zero pain score, Back from Review and Back with an unsaved entry.
- An encrypted journal created with the archived 0.22.0 web package opened offline after updating to 0.23.0. Reviewing changes, undoing a symptom and discarding the draft preserved the stored encrypted journal byte for byte.
- Chrome axe-core scans found no violations under the selected WCAG A/AA tags in English or Persian at 320 × 640, 390 × 844, 800 × 390 and 1,360 × 940. No horizontal overflow was detected. With forced colors emulated, keyboard checks found no obscured focus targets at four sizes in each language. Manual screen reader checks, real Android keyboards and physical device testing remain open.
- Windows and web ZIPs and the development APK matched all 41 client files (823,762 bytes). Package hashes matched the versioned copies. The offline manifest covers 40 assets plus the worker. The APK passed v2 and v3 signing checks.

### Review responsiveness

The [entry benchmark](../tests/entry-performance.js) ran offline in desktop browsers at 390 × 844 CSS pixels with 1,825 synthetic days. Each result uses 24 samples after four warmups and includes two animation frames, which take about 33 ms on this setup. Each iteration checked that the correct draft returned and the stored journal stayed unchanged. These measurements exclude saving and encryption.

| Action | Chrome English / Persian p95 ms | Edge English / Persian p95 ms |
|---|---:|---:|
| Open Review | 33.5 / 33.5 | 33.4 / 33.7 |
| Undo a symptom change | 34.4 / 33.6 | 33.5 / 33.4 |
| Return to the editor | 33.4 / 33.6 | 33.5 / 33.5 |

## Daily entry editor · 0.22.0

- All 119 Node tests passed. [Entry tests](../tests/entry.test.js) check date boundaries, Gregorian and Solar Hijri calendars, labels without personal notes or symptoms, complete option coverage, escaping and unanswered versus explicit responses.
- All 20 browser workflows passed in both Chrome and Edge, including the [offline editor workflow](../tests/entry-browser.js). It exercised touch selection, keyboard browsing without switching, filtered selections, unmatched queries, each daily section, private draft review and saving on the original day. Reopening the encrypted entry restored both selected symptoms, heavy flow, mood, zero pain, no disruption and the note. The other dates retained their original answers. Lock cleared the editor. Persian search recognized alternate letter forms and the right arrow moved one day earlier.
- The [Windows smoke test](../windows/Smoke.cs) used the packaged WebView2 application to browse a previous month, return to the edit date and focus Notes before the existing window-close review. The [Android 16 emulator test](../tests/android/JournalTest.java) opened the date strip and month, browsed back and returned, narrowed the symptom list to one choice and cleared the search. Android Back continued to protect a changed entry.
- An archived web 0.21.0 release saved an encrypted journal. The 0.22.0 archive activated offline and opened the saved entry with its original note and three answered sections. Searching for an additional symptom and discarding the edits left the original encrypted journal byte-for-byte unchanged.
- The final Chrome axe-core scan of the editor reported no violations under the selected WCAG A/AA tags in 36 combinations of English and Persian, 320, 390, 805 and 1,360 CSS pixel widths and multiple editor positions. Earlier checks caught a mismatch between the weekday text and accessible name, a section count missing from the control description and a partly obscured button. The browser workflow checked for horizontal overflow and visible jump destinations down to 320 × 568 and in a short 800 × 390 viewport. Screen reader usability, physical Android devices and the effects of individual on-screen keyboards remain unverified.
- Both ZIPs and the development APK matched all 40 client files, totaling 810,719 bytes. The offline manifest covers 39 assets plus the worker implementation. Package hashes matched their versioned copies. The APK passed v2 and v3 signing checks.

### Editor responsiveness

The [entry benchmark](../tests/entry-performance.js) uses a 390 × 844 viewport on Windows with 1,825 synthetic days, an isolated offline session and 24 samples after four warmups per language and browser. The p95 values include two animation frames following the action. The benchmark checks the loaded day, search results and unchanged journal. Values near 33 ms are close to the two-frame measurement floor. This is a desktop browser measurement.

| Action | Chrome English / Persian p95 ms | Edge English / Persian p95 ms |
|---|---:|---:|
| Open an existing entry | 33.6 / 33.5 | 33.6 / 33.5 |
| Switch to yesterday | 33.5 / 33.4 | 33.6 / 33.5 |
| Expand month | 33.6 / 33.5 | 33.5 / 33.6 |
| Jump to symptoms | 33.4 / 33.5 | 33.4 / 33.5 |
| Search symptoms | 33.6 / 33.5 | 33.6 / 33.5 |

The [draft benchmark](../tests/draft-performance.js) with all seven fields changed and a 3,000-character note measured p95 input-listener cost of 0.029–0.031 ms per event, review opening of 1.0–1.4 ms and draft restoration of 2.3–3.4 ms across the same browsers and languages. These timings measure synchronous work. The original form and text survived all review cycles.

## Calendar · 0.21.0

- All 116 Node tests passed. The [calendar tests](../tests/month.test.js) check both orders of endpoint selection, the 366-day limit, missing versus zero observations, escaping notes, week starts, leap day and Nowruz.
- All 19 browser workflows passed in Chrome and Edge across the development runs. One Chrome undo run stalled during development and passed on restart. The [new calendar workflow](../tests/month-browser.js) ran offline with an encrypted journal in both browsers. It exercised touch swipes in both directions, keyboard and week navigation, numeric and single-symptom layers, a targeted edit, first-save cancellation, and lock cleanup.
- A four-day selection crossed from March back over 29 February 2024. The preview and a blocked attempt to replace spotting left storage byte-for-byte unchanged. Confirming preserved heavy flow, a zero pain score, explicit empty responses, a private note, and the next day’s pain score. Undo restored the spotting. The weekly agenda and grid omitted note text.
- The [Windows package](../windows/Smoke.cs) passed its WebView2 smoke test including switching from a year to a week and previewing and canceling a range. The [Android 16 emulator](../tests/android/JournalTest.java) verified the seven-day agenda, a recorded zero pain score and cancellation of a marked day in the packaged WebView.
- An actual web 0.20.0 archive saved an encrypted journal. After activating the 0.21.0 update offline, the entry opened with its note and the correct daily impact count. Exploring a week and canceling a period selection left the encrypted journal byte-for-byte unchanged.
- At 320, 390 and 1,360 CSS pixels in English and Persian, Chrome axe-core scans of the main content reported no violations under the selected WCAG A/AA tags across Overview, Cramps, Pain, Week and Mark period. An earlier scan flagged a mismatch between the visual score and spoken date. The final score badge is decorative and the accessible name includes the measure and value. Day selection exposed the action buttons above mobile navigation even at 320 × 568, including a six-row Persian month. Manual screen reader and physical phone tests remain open.
- Both ZIPs and the development APK matched all 38 client files, totaling 775,712 bytes. The offline manifest covers 37 assets plus the worker implementation. Package hashes matched the versioned copies and Android v2 and v3 signature verification passed.

### Calendar performance

The [local benchmark](../tests/performance.js) uses 1,825 synthetic daily entries, 20 samples per action per language, and two animation frames from the click or selection change. In Chrome 159 on Windows, the measured times include the frame wait. These are desktop laboratory measurements. Field responsiveness and physical Android performance remain unmeasured.

| Action | English median / p95 ms | Persian median / p95 ms |
|---|---:|---:|
| Previous month | 33 / 34 | 33 / 35 |
| Change calendar layer | 33 / 34 | 33 / 35 |
| Open week | 33 / 34 | 33 / 34 |

## Unsaved daily entries · 0.20.0

- All 113 Node tests passed. The [draft tests](../tests/draft.test.js) check the same form values used by Save entry. A blank answer, zero pain and an explicit negative check-in are distinct. Reverting a change or reordering the same selections leaves the original state unchanged. Review markup contains the dates and field names, excluding the note and selected answers.
- All 18 browser workflows passed in Chrome and Edge across the development runs. The new [offline workflow](../tests/draft-browser.js) exposed a loss of the draft in Chrome on repeated Escape after a simulated storage failure. After the keyboard fix, both browsers passed repeated dismissal, failed-save retry and a blocked write test. While another operation held the journal lock, the form stayed inert and the stored value stayed unchanged. The pending edit was saved after the lock was released.
- The same workflow verified canceling the first storage choice, saving on the original date, loading another day, discarding changes, canceling deletion, dismissing the browser’s native tab-close warning, returning to a focused field, resolving a concurrent note edit and clearing a pending review on lock. The Persian date switch used 1 Farvardin 1404 and opened 21 March 2025 without copying the draft to that day.
- An archived web 0.19.0 build created an encrypted entry with a note, flow and daily impact. The browser downloaded 0.20.0 and activated it offline. After unlock, discarding a new edit left the encrypted journal byte-for-byte identical. The archived entry still opened in Cycle details and the visit report controls continued to redact and include the note as selected.
- The packaged [Windows smoke test](../windows/Smoke.cs) issued a real form close request with a modified entry. It verified that the application stayed open, the review omitted note text, the original draft returned after canceling deletion and discarding the draft closed the editor. The [Android 16 instrumentation test](../tests/android/JournalTest.java) sent the system Back key during an unsaved first entry, checked that the note and zero score survived resuming, then encrypted the entry. Canceling deletion and discarding a later draft kept the saved note intact.
- Chrome axe-core scans under selected WCAG A/AA tags reported no violations on the exit review, date-change review or deletion confirmation at widths of 320, 390 and 1,280 CSS pixels in English and Persian. Screenshots were checked in both languages. These scans do not establish accessibility with assistive technology. Physical Back gestures, legacy Android versions and operating system shutdown remain unverified.
- The APK and both ZIPs matched all 36 client files, totaling 747,657 bytes including the worker. Offline integrity checks cover 35 assets. The development APK passed v2 and v3 signature verification. SHA-256 checksums matched each package and its versioned copy.

### Daily entry review performance

Run [the browser benchmark](../tests/draft-performance.js) with `npm run test:draft`. It modifies all seven fields in an isolated offline session with a 390 × 790 CSS pixel viewport and a 3,000-character synthetic note. The test checks that the original form and note survive every return and the journal remains unsaved. Each row reports 50 samples after ten warmups. Each input sample averages 100 synthetic input events.

| Browser | Language | Input listener, median / p95 ms | Open review, median / p95 ms | Resume, median / p95 ms |
|---|---|---:|---:|---:|
| Chrome | English | 0.005 / 0.006 | 0.5 / 0.6 | 1.1 / 1.2 |
| Chrome | Persian | 0.004 / 0.006 | 0.7 / 0.8 | 1.5 / 1.7 |
| Edge | English | 0.005 / 0.006 | 0.6 / 0.8 | 1.3 / 1.6 |
| Edge | Persian | 0.005 / 0.006 | 0.7 / 0.8 | 1.5 / 1.7 |

These desktop timings include synchronous layout for opening and resuming. They exclude input scheduling, painting, encryption and file writes. Browser timer precision limits comparisons at the smallest scales.

## Cycle details · 0.19.0

- All 109 Node tests passed. [Cycle tests](../tests/cycle.test.js) check leap day, date boundaries, excluded intervals, pauses, restarts, disabled forecasts, explicit negative check-ins, missing answers, keyboard navigation and Persian dates. A journal with a single period in 1900 exercised the 35-day rendering limit. The tests blocked reads of notes and change reasons. They also compared 30,327 dates with cycle history across 12 synthetic journals, including 8,817 dates that were excluded from cycle counting.
- All 17 browser workflows passed in Chrome and Edge. The first Chrome run timed out on the Save period and Review changes buttons while the Android emulator was active. Both scripts passed unchanged with their original time limits on rerun. The cause of the delays was not established.
- The [offline browser workflow](../tests/cycle-browser.js) opens a protected journal and checks Today, Calendar and Insights, all four measures, earlier and later cycles, short-cycle clamping, 35-day pages, arrow keys in both reading directions and locking. Adding a period day from Calendar changed the active day count from 19 to 10 on reopening the view.
- In an isolated Chrome profile the archived 0.18.0 web package saved a period day with heavy flow, disrupted sleep and a note. The browser downloaded 0.19.0 and activated it offline. After unlock, the new cycle view displayed the recorded flow and disruption and omitted the note. The previous report formats still respected category choices. The encrypted journal stayed byte-for-byte identical.
- The packaged [Windows x64 smoke test](../windows/Smoke.cs) selected day 17 of a 28-day cycle and moved from 17 January 2025 to 20 December 2024 in the previous cycle. The [Android 16 emulator workflow](../tests/android/JournalTest.java) checked a one-day current cycle with zero pain, went back to a 28-day cycle, and opened its sixteenth day in Calendar.
- Chrome axe-core scans under selected WCAG A/AA tags covered flow and pain at 320, 390 and 1,280 CSS pixels in English and Persian. The initial pain grid had an accessible name mismatch. After the fix, the scans reported no violations. An additional 320-pixel check covered all four measures, long intervals, the Today cycle button, the calendar detail card and the history table in both languages. These checks do not replace testing with assistive technology.
- The Windows and web ZIPs and Android APK matched all 35 client source files. The client totals 738,326 bytes including the worker. Offline integrity checks cover 34 assets. The development APK passed signature verification for v2 and v3. SHA-256 checks matched all three current packages and their versioned copies.

### Cycle view performance

Run [the browser benchmark](../tests/cycle-performance.js) with `npm run test:cycle`. A 390 × 800 CSS pixel viewport used a five-year synthetic journal offline. Each row represents 50 samples after five warmups. The test dispatched a DOM event and forced synchronous layout of the details panel. The opening test rendered 35 days. The measure test changed flow to pain.

| Browser | Language | Open, median / p95 ms | Select day, median / p95 ms | Change measure, median / p95 ms |
|---|---|---:|---:|---:|
| Chrome | English | 3.0 / 3.4 | 0.7 / 1.0 | 1.9 / 2.7 |
| Chrome | Persian | 3.2 / 3.5 | 0.5 / 0.7 | 2.3 / 2.7 |
| Edge | English | 2.5 / 2.8 | 0.4 / 0.6 | 1.6 / 1.8 |
| Edge | Persian | 3.4 / 3.6 | 0.6 / 0.7 | 2.3 / 2.6 |

These local measurements exclude startup, unlock, input scheduling, painting and display latency. They do not predict performance on a physical phone.

## Visit summary formats · 0.18.0

- All 16 browser workflows passed in Chrome and Edge. The first Edge run timed out when the manual update button disappeared after reconnection. The [update test](../tests/updates-browser.js) now keeps the current build on its test server until the settings draft and check button are ready. The revised test passed in both browsers with the same data and draft preservation assertions.
- All 101 Node tests passed. The [summary tests](../tests/visit.test.js) check leap days, partial ranges, spotting, gaps, blank answers, zero pain, the 366-day limit and translated dates. For all 64 category combinations in each format and language, a guarded journal fails on any attempt to read an excluded field. A timeline without flow must reject the selection before reading a day. That covers 384 combinations.
- The [offline browser workflow](../tests/visit-browser.js) opens an encrypted journal, checks that changing formats clears the note choice, verifies the empty selection and missing flow safeguards, then reads the downloaded English and Persian text files. It checks Gregorian file dates, custom range retention, category exclusion, the unchanged encrypted journal and reset on lock. Existing daily entry tests cover explicit note inclusion and HTML escaping.
- A separate Chrome test loaded the archived 0.17.0 web package and saved an encrypted entry with heavy flow, disrupted sleep and a note. It staged the 0.18.0 web package, disconnected the browser, applied the update and unlocked. The timeline showed the recorded flow and excluded the other two values. Opting in to both under Daily entries showed them again. The encrypted storage value stayed byte-for-byte identical.
- The packaged [Windows smoke test](../windows/Smoke.cs) checked three timeline rows across a year boundary after undo and redo. On a disposable Android 16 emulator, the [instrumentation workflow](../tests/android/JournalTest.java) checked three rows, absence of daily entries and notes, dismissal and navigation back to historical estimates. Native system file dialogs and physical phones remain open checks.
- Chrome axe-core scans of the selection form and both shorter previews reported no violations under the selected WCAG A/AA tags at 320, 390 and 1,280 CSS pixels in English and Persian. All 18 views fit horizontally. Screenshots were inspected in both languages. These checks cover only part of accessibility.
- Each packaged client matched all 34 web source files. The web client totals 724,838 bytes including the worker. Integrity checks cover 33 offline assets. The development APK passed v2 and v3 signature verification. SHA-256 checksums matched all three packages and their versioned copies.

### Visit summary generation

Run `npm run test:visit` for the [benchmark](../tests/visit-performance.js). Node v24.18.0 generated a model, HTML string and plain text for 366 consecutive days from a five-year synthetic journal. All categories except notes were selected. The timeline contained 27 groups. Each row uses 100 measurements after ten warmups.

| Language | Format | Median ms | p95 ms | UTF-8 text bytes |
|---|---|---:|---:|---:|
| English | Daily entries | 0.65 | 0.85 | 33,522 |
| English | Overview | 0.14 | 0.22 | 555 |
| English | Period timeline | 0.23 | 0.37 | 2,452 |
| Persian | Daily entries | 0.87 | 1.19 | 54,020 |
| Persian | Overview | 0.14 | 0.21 | 1,114 |
| Persian | Period timeline | 0.24 | 0.34 | 3,918 |

These local CPU measurements exclude unlocking, DOM layout, painting, storage and file dialogs. A different flow pattern changes the number of groups and output size. The synthetic timing results cannot establish performance on phones or how well users understand the reports.

## Undo and redo · 0.17.0

Tested 19 December 2026 on Windows x64 using isolated test profiles and synthetic records.

- All 15 browser scripts passed in Chrome and Edge. Chrome completed the full run. Edge had three timeouts during the privacy cover, Year navigation and selective import tests. Each passed on a separate rerun with its original timeout and unchanged assertions. The cause of the delays was not established.
- An encrypted 0.16.0 backup was opened with the new client and its only entry was deleted, restored with Undo and deleted again with Redo. The old client read all three new encrypted exports. They contained exactly the expected journal at each step, with no recovery fields.
- All 95 Node tests passed. The [recovery tests](../tests/undo.test.js) check flow intensities, removal of an entire period, deleted entries, zero pain, explicit empty check-ins, cycle changes, usual length, preserved preferences, stale data and note privacy. They also check that the recovery record keeps its own copy of changed lists and that returning to the earlier dates recomputes estimates.
- The [offline browser workflow](../tests/undo-browser.js) exercises undo on an encrypted first save, a simulated storage failure and retry, deletion and recovery, a new mood replacing redo, explicit clearing, multiple periods, keyboard shortcuts, protected text inputs, Persian layout, reload and lock. Another window's save dismissed an open preview. Undo after a merge reverted the local note and preserved the other window’s mood. A separate unencrypted case reversed the first period with its usual length and verified that an intervening storage write blocked a stale reversal before a storage event arrived.
- Packaged Windows x64 restored three starts together after undoing their insertion. On an Android 16 emulator, the [instrumentation workflow](../tests/android/JournalTest.java) reversed the first encrypted entry while retaining the lock and then restored its period, zero pain, symptom check-in, daily impact and note. The preview contained no note text.
- Chrome axe-core scans of the review dialog under the selected WCAG A/AA tags reported no violations at 320, 390 and 1,280 CSS pixels in English and Persian. Screenshots of the dashboard and preview were reviewed with synthetic records. Manual testing with assistive technology and physical phones remains open.
- All 34 client files in both ZIP archives and the APK matched the source files. The web client totals 717,411 bytes including the worker. Offline integrity checks cover 33 assets. APK v2 and v3 signatures verified with the development key. SHA-256 checksums matched the versioned and unversioned copies of all three packages.

### Recovery cost on a five-year journal

The [Node benchmark](../tests/undo-performance.js) uses 1,825 synthetic days. It changes one mood or adds 60 five-day periods in a single save. Each case checks that the recovery record contains exactly one or 300 changed fields, that unrelated notes are absent, and that undo and redo reproduce the corresponding journals. Each configuration used five warmups and 40 measured runs with Node 24.18.0 on Windows. Results are p50 / p95 in milliseconds.

| Interface | Change | Record differences | Generate preview | Apply and validate undo |
|---|---|---:|---:|---:|
| English | Mood | 0.60 / 1.02 | 0.04 / 0.06 | 4.99 / 5.84 |
| English | 60 periods | 0.67 / 0.72 | 0.33 / 0.37 | 4.81 / 5.50 |
| Persian | Mood | 0.71 / 1.12 | 0.06 / 0.10 | 4.55 / 16.31 |
| Persian | 60 periods | 0.82 / 1.09 | 0.38 / 0.43 | 4.90 / 12.85 |

These are local CPU samples. They exclude browser rendering, encryption and storage. The undo calculation is independent of language. The observed long samples need repeated measurements on target devices before drawing conclusions about latency.

## Adding past periods and reviewing edits from 0.16.0

- All 14 browser scripts passed in Chrome and Edge, including the separately run [two-tab history check](../tests/history-tabs.js). One tab logged spotting and a private note while the other was reviewing a period addition for that date. Returning to the draft preserved both dates. Keeping the concurrent spotting entry saved the unrelated past period and retained the note.
- The archived 0.15.0 client produced an encrypted synthetic journal with one date. The new build opened it, added three four-day periods, and encrypted the updated journal. The 0.15.0 client opened the result and all 13 dates matched exactly.
- All 87 Node tests passed. The [range tests](../tests/history.test.js) check overlap and deduplication, connecting two saved periods across a spotting day, preservation of existing observations, invalid and future dates, leap days, Solar Hijri dates, and a concurrent edit that changes the same flow value. The preview and save agreed with the original correction model for all 120 intervals drawn from a 15-day sample.
- The [offline workflow](../tests/history-browser.js) checks an encrypted first save, returning from the privacy choice, editing the same draft, rejecting reversed dates, removing a row, handling existing dates, and preserving today’s heavy flow, note and impact when adding a past start. A simulated storage failure left the original encrypted journal intact and the same preview could be retried. Moving a recorded period required confirmation before removing measured flow. Replacing spotting also required a review.
- The Persian test entered a range across Nowruz and a consecutive day. The review showed one four-day period and the saved dates ran from 20–23 March 2025. Locking cleared an unsaved review without changing the encrypted journal. The form and review fit at 320, 390, 768 and 1,280 CSS pixels.
- Chrome axe-core scans of the two new dialogs at 320, 390 and 1,280 CSS pixels in both languages reported no violations under the selected WCAG A/AA tags. Visual checks covered the two-row form and replacement review. Manual screen reader and physical device testing remain open.
- The packaged Windows smoke test added three out-of-order starts in one review, checked the calendar and compared completed cycles. On an Android 16 emulator, the [instrumentation test](../tests/android/JournalTest.java) entered two past starts while today already had a period, verified three periods and opened today’s original record from the estimate review.
- The 705,095-byte web client includes 32 offline assets and the worker. All 33 client files matched across the web ZIP, Windows x64 ZIP and Android APK. APK v2 and v3 signatures verified with the development key.

### Local range calculation

The [Node benchmark](../tests/history-performance.js) used 1,825 synthetic daily entries, 60 separate five-day ranges, 60 previously logged first days and an existing period today. It confirmed 240 added days, preserved measured flow and notes, and found zero changes on repeat. Each language had 10 warmups and 100 measured iterations with Node 24.18.0 on Windows. The figures below exclude rendering, encryption and storage.

| Language and calendar | Calculate changes, p50 / p95 | Generate review markup, p50 / p95 |
|---|---:|---:|
| English, Gregorian | 2.01 / 3.19 ms | 0.41 / 0.87 ms |
| Persian, Solar Hijri | 1.90 / 2.87 ms | 0.46 / 0.99 ms |

## Estimate review from 0.15.0

- All 80 Node tests passed. The [estimate tests](../tests/estimates.test.js) check both inclusive endpoints, distances outside the range, a leap day, missing history, variable cycles, filtering with a six-interval lookback, later flow, expiry, spotting, restarts, disabled estimates and exclusion of notes.
- The [release comparison](../tests/estimate-parity.js) compared the current model with the unpacked 0.14.0 web package on 5,000 deterministic synthetic journals. All live analyses matched, including 952 with current estimates. Each of 12,224 reconstructed comparisons matched the earlier client’s range or decision to withhold one when evaluated on that cycle’s first day with usual length unset. This checks software consistency. It cannot establish clinical or prospective accuracy.
- The [offline browser test](../tests/estimates-browser.js) checks entry from the guide and Insights, 3/6/12 selection, keyboard expansion, calendar focus, lock clearing, unchanged encrypted storage, the opt-out switch and Persian Solar Hijri dates. With details expanded, the review fit 320, 360, 390, 768 and 1,280 CSS pixels in both languages.
- In Chrome, an axe-core scan of the new dialog at 320, 390 and 1,280 CSS pixels in English and Persian found no violations under the selected WCAG A/AA tags. Visual checks covered both languages. Manual assistive technology testing remains open.
- The Windows x64 smoke test reconstructed one range from three recorded starts and checked the skipped first cycle. The Android 16 emulator saved an encrypted journal, restored a missing pain score and opened the recorded date from a matching range. The initial Android fixture attempted to edit today’s period without updating the date control’s minimum. The corrected test selects earlier dates in the daily entry form, confirms the days are empty, and preserves today’s entry.
- All 32 client files matched byte for byte in the two ZIPs and the development APK. The web folder totals 691,231 bytes with 31 offline assets plus the service worker. Android v2 and v3 signature verification passed.
- All 12 browser scripts passed separately in Chrome and Edge. The first Edge pass timed out while waiting to click Log period during an emulator run. With the emulator stopped, the entire suite passed with unchanged assertions and timeouts.

### Opening Estimate review offline

The [benchmark](../tests/estimate-performance.js) used 1,825 synthetic days in an unlocked encrypted journal at a viewport of 390 × 840 CSS pixels on Windows. Each configuration ran 24 iterations, opening the review and expanding from six to twelve completed cycles. Each iteration checked the results and the run verified that saved ciphertext was unchanged. Values are p50 / p95 in milliseconds.

| Browser | Language and calendar | Open, synchronous | Expand, synchronous | Open through two frames | Expand through two frames | Idle two frames |
|---|---|---:|---:|---:|---:|---:|
| Chrome 158 | English, Gregorian | 3.7 / 5.9 | 2.9 / 4.1 | 33.3 / 33.5 | 33.3 / 33.5 | 33.3 / 33.5 |
| Chrome 158 | Persian, Solar Hijri | 4.4 / 7.8 | 3.6 / 6.9 | 33.3 / 33.5 | 33.3 / 33.5 | 33.4 / 33.5 |
| Edge 158 | English, Gregorian | 3.6 / 6.7 | 2.7 / 4.5 | 33.4 / 33.6 | 33.3 / 33.6 | 33.3 / 33.4 |
| Edge 158 | Persian, Solar Hijri | 4.5 / 8.6 | 3.7 / 6.1 | 33.3 / 33.6 | 33.3 / 33.6 | 33.3 / 33.6 |

Synchronous timings include event handling and updating the document. Two-frame measurements include browser scheduling and were close to the idle control. This local benchmark excludes unlocking, cold launch and physical phone performance.

## Daily impact from 0.14.0

- All 72 Node tests passed. The [impact tests](../tests/impact.test.js) check date boundaries, invalid activities, missing answers, explicit clear days, multiple activities on one date, combined filters, English and Persian text, completed cycles, annual totals, summary exclusions, encrypted backups and concurrent edits.
- All 11 browser scripts passed separately in Chrome and Edge. The [offline impact workflow](../tests/impact-browser.js) verifies encrypted logging, mutually exclusive choices, independence from symptom check-ins, activity links into Journal, corrections, opt-in visit summaries, calendar marks and filter reset on lock. The card fit at 320, 360, 390, 768 and 1,280 CSS pixels in both languages.
- At 390 CSS pixels in Chrome, a visual check covered all six activities in both languages. An axe-core scan of the new entry section and Insights card found no violations under the selected WCAG A/AA tags. This limited check leaves manual assistive technology testing open.
- The packaged Windows smoke test saved a disruption to sleep alongside cramps on a historical day, then found it in the completed cycle. The [Android 16 emulator test](../tests/android/JournalTest.java) saved an encrypted check-in, locked, reopened, edited a note and selectively restored a pain score while preserving the sleep selection and newer note.
- The archived 0.13.0 web client encrypted a synthetic entry with zero pain, an explicit empty symptom list and a note. Version 0.14.0 opened it unchanged. After recording **No disruption**, the older client rejected the updated backup. Upgrade receiving devices first.
- The web folder contains 676,964 bytes. The offline worker verifies 30 assets. [Packaging](../tools/package.ps1) matched all 31 client files across Windows, Android and web. The APK passed v2 and v3 signature verification with the development key.

### Five-year local benchmark

The [performance script](../tests/performance.js) used 1,825 synthetic days with one disrupted day per week. Each of 24 range switches per language and browser checked the displayed count. Values below are p50 / p95 in milliseconds. Fresh load measures the local navigation load event on an empty profile with service workers blocked. Interactions include two animation frames. Unlock includes decrypting the journal. Only ten loads, twelve Year openings and ten unlocks were sampled per configuration, so their p95 is the slowest sample.

| Browser | Language | Fresh load | Navigation | Impact range | Year | Unlock |
|---|---|---:|---:|---:|---:|---:|
| Chrome 158 | English | 69 / 93 | 65 / 69 | 65 / 67 | 65 / 421 | 98 / 422 |
| Chrome 158 | Persian | 76 / 82 | 65 / 70 | 65 / 66 | 65 / 476 | 129 / 457 |
| Edge 158 | English | 70 / 540 | 65 / 66 | 65 / 67 | 65 / 398 | 131 / 391 |
| Edge 158 | Persian | 70 / 75 | 65 / 385 | 65 / 66 | 66 / 452 | 130 / 423 |

The range switch remained consistent in this sample. Year, unlock and some Edge runs showed occasional long waits. The two-frame timing includes browser scheduling. Profile these paths on physical devices before drawing conclusions about release performance.

## Selective backup import from 0.13.0

- All 65 Node tests passed. The [transfer tests](../tests/transfer.test.js) exercise reordered symptoms, blank notes, omitted dates and fields, explicit zero pain, empty check-ins, selection validation, preserving local settings and repeating a five-year import without creating duplicates.
- The [offline browser workflow](../tests/transfer-browser.js) uses distinct backup and local credentials. The backup passphrase failed to unlock the protected local journal. After the correct unlock, a simulated background event in immediate-lock mode cleared the selection. A test spanning Nowruz selected missing fields from one month, then all months, and replaced only the individually selected flow. It confirmed that a quota failure preserved the original ciphertext and that retrying produced the expected combined journal under its local key.
- The browser workflow also checked cancelling a stale review after another window saved, escaping note markup, a mismatched passphrase for an unprotected local journal and the successful conversion of that journal to encrypted storage. Its Persian selection screen fit 320, 390, 768 and 1,200 CSS pixels.
- Chrome axe-core 4.14.0 reported no violations under the selected WCAG A/AA tags in the verified backup, selection and final review dialogs at 320, 390 and 1,280 CSS pixels in English and Persian. This is a partial automated check.
- The packaged Windows x64 test exported an encrypted journal, removed a mood and brought it back with selective import. It rechecked the file for differences and exercised full restore. The Android 16 emulator used the [test APK](../tests/android/JournalTest.java) to restore a zero pain score from an earlier encrypted snapshot on the same day as a newer note. The note survived. These native tests supply files to WebView programmatically. Real system pickers remain a separate test.
- [Packaging](../tools/package.ps1) matched all 30 client files byte for byte across the APK and both ZIPs. The offline manifest covers 29 assets plus a separate worker. The source web directory totals 668,396 bytes. Android signature schemes v2 and v3 verified under the development key.

### Five-year import from 0.12.0

The [benchmark](../tests/transfer-performance.js) used the encryption module from the unpacked 0.12.0 web ZIP to generate a synthetic file. The 0.13.0 app verified it offline, selected 5,475 fields from 1,825 days, showed a paginated review and saved the combined journal with a new passphrase. Decrypting the saved snapshot confirmed every imported day, the extra local note and the receiving calendar. English used Gregorian dates and Persian used Solar Hijri dates.

The table reports milliseconds as median / p95 for twelve repetitions per language in the second desktop run. With twelve observations the p95 is the slowest sample. Timing starts when the user opens review, after authentication and selection. It excludes final encryption and storage. Each page contains at most twelve field comparisons.

| Browser | Language | Synchronous review handler | Review with two frames | Idle two frames |
|---|---|---:|---:|---:|
| Chrome 158 | English | 1.5 / 3.0 | 65.3 / 66.3 | 65.2 / 391.1 |
| Chrome 158 | Persian | 1.8 / 2.6 | 65.2 / 66.2 | 65.5 / 422.9 |
| Edge 158 | English | 1.6 / 2.7 | 65.1 / 66.2 | 65.0 / 358.8 |
| Edge 158 | Persian | 2.0 / 2.8 | 65.3 / 66.7 | 65.0 / 425.0 |

An initial run without the idle control showed a 423 ms Persian Chrome review and medians of 65–66 ms across all groups. The follow-up observed comparable delays while idle. These small local samples cannot establish the cause or predict phone responsiveness.

## Journal filters and search from 0.12.0

- All 61 Node tests passed. The [journal cases](../tests/journal.test.js) distinguish spotting, unspecified period flow, individual intensities, explicit zero pain and symptom-free days from missing fields. They cover date boundaries, Persian text normalization, escaping, combined criteria and changes to indexed records.
- The [offline browser workflow](../tests/journal-browser.js) uses 65 encrypted entries. It checks pagination, focus after an edit, live totals, rejecting a reversed range, seven simultaneous filters, cancelling a reset, removing a filter and a correction that no longer matches. Search and filters leave the encrypted snapshot unchanged. The Persian case spans the last day of 1403 and first day of 1404, checks two month headings and verifies a fresh search after lock.
- Chrome axe-core 4.14.0 reported no violations for the selected WCAG A/AA tags on the main Journal view and filter dialog at 320, 390 and 1,280 CSS pixels in English and Persian. Physical touch and screen reader usability remain open.
- The Windows package found one matching Cramps entry in an encrypted profile. The [Android instrumentation test](../tests/android/JournalTest.java) ran against the packaged WebView on a disposable Android 16 emulator. It saved an encrypted note with Heavy flow, zero pain and No symptoms, applied four filters, searched for missing text, locked, unlocked and verified the note with an empty search. Both APK v2 and v3 signatures verified with the test key.
- All three packages contained the same 29 client files, compared byte for byte. The web worker checks 28 assets. The web directory totals 650,687 bytes before transfer compression.

### Local journal search measurements

The [search benchmark](../tests/search-performance.js) uses 1,825 synthetic days and a loopback server. The first query matches only the oldest record. The next 30 alternate between one match and zero matches. The first-query column is one observation. The remaining columns use the 30 repetitions.

| Build and desktop browser | Language | First query | Repeat median | Repeat p95 |
|---|---|---:|---:|---:|
| 0.11.0 Chrome 158 | English | 4.7 ms | 3.2 ms | 3.6 ms |
| 0.11.0 Chrome 158 | Persian | 12.2 ms | 9.7 ms | 12.6 ms |
| 0.12.0 Chrome 158 | English | 4.4 ms | 0.2 ms | 0.3 ms |
| 0.12.0 Chrome 158 | Persian | 12.6 ms | 0.2 ms | 0.3 ms |
| 0.12.0 Edge 158 | English | 4.5 ms | 0.2 ms | 0.2 ms |
| 0.12.0 Edge 158 | Persian | 11.2 ms | 0.2 ms | 0.3 ms |

Timings cover synchronous input handling through updating the results markup. The first search builds the in-memory index. Browser layout, painting, broad queries with many visible rows and physical phone performance are outside this measurement.

## Year calendar from 0.11.0

- The [model tests](../tests/year.test.js) cover leap years in both calendars, Nowruz, partial years, future dates, spotting, explicit zero pain, missing fields, symptom choices, and exclusion of note text. All 55 Node tests passed.
- The [offline browser test](../tests/year-browser.js) uses a disposable encrypted journal. Browsing leaves the encrypted snapshot unchanged. It opens a leap day, corrects a symptom, changes calendars, crosses Nowruz using the keyboard and confirms the correction after locking and unlocking. The Year filter resets on lock.
- Chrome axe-core 4.14.0 found no violations under the selected WCAG A/AA tags in the main Year view at widths of 320, 390 and 1,366 CSS pixels. The English sample used Gregorian flow data and the Persian sample used Solar Hijri symptom data. This is a partial automated check. Manual screen reader testing is outstanding.
- The Windows x64 smoke test opened 2025 in an encrypted profile, found two recorded period days and selected January 1. An Android 16 emulator opened the installed APK, showed zero counts in an empty profile and navigated from the annual grid to the January 1, 2026 detail. The Android test used the development key. APK v2 and v3 signatures passed verification.
- All three packages contained the same 27 client files, verified byte for byte. The web worker checks the 26 files other than itself.

## Offline update checks from 0.10.0

| Check | Result |
|---|---|
| Web package upgrade | Chrome loaded the actual 0.9.1 ZIP on a temporary local server and encrypted one entry. After downloading 0.10.0, closing the last tab and allowing activation to finish, the new version opened offline. The encrypted snapshot was byte-for-byte unchanged and the entry unlocked. Reopening immediately could still show the previous version. |
| Incomplete release | Chrome and Edge rejected a mismatched JavaScript file. The earlier release remained usable offline. The [browser test](../tests/updates-browser.js) uses two releases served from a temporary subdirectory. |
| Offline repair | Removed a cached image. The app detected the missing file, reported a failed repair with a corrupt response and recovered when the correct release was available. The journal remained unchanged. |
| Safe restart | An update waited while a settings draft was open and while another tab held an unsaved note. After saving and closing the second tab, the first applied the downloaded update offline and required the passphrase. The saved note, mood and chosen week start survived. A cache belonging to a different app survived cleanup. |
| Browser storage | Simulated a denial followed by a grant. The test confirmed that opening the panel made no persistence request. Real decisions depend on browser policy and user settings. |
| Native versions | The packaged Windows check verified installed status and journal protection. On an Android 16 emulator the 0.9.1 APK saved an encrypted mood. Installing 0.10.0 over it retained the record and accepted the original passphrase. App & storage reported the correct version, offline availability, encryption and journal size. Both Android signature checks passed. |
| Accessibility | Chrome axe-core found no violations in App & storage for the selected WCAG A/AA tags at 320 and 390 CSS pixels in English and Persian. Earlier scans below refer to previous releases. |

The offline check inspects app assets only. It does not confirm backup availability, prevent future eviction or protect a compromised host. Closing a tab, reloading manually or locking can still discard an unfinished draft.

## Android passphrase regression from 0.9.1

The comparison used a temporary Android 16 / API 36 Pixel 7 emulator with Android System WebView 133.0.6943.137. The test used only randomly generated, disposable strings. The original and patched builds ran on the same emulator.

| Check | 0.9.0 | 0.9.1 |
|---|---|---|
| First-save form after keyboard input, read with UI Automator | Both password nodes contained the full test value. | Both remained focusable and contained 16 bullets for a 16-character test value. No full plaintext match appeared anywhere in the XML. |
| Cold restart and unlock | Earlier test confirmed encrypted restart. | The unlock field reported 16 bullets. The original passphrase opened the saved journal. The synthetic mood and date were present. |
| Accessibility editing with TalkBack enabled | No baseline event count. | The [instrumentation test](../tests/android/PrivacyTest.java) found both localized fields in English and Persian. It exercised accessibility focus, input focus, replacement and deletion. It observed eight password text-change events and detected no unexpected text. It also verified that the actual form value still matched the intended input. |

An intermediate build masked field values but did not reliably expose a field label. Matching localized hints fixed that test. The instrumentation APK is built separately. The app APK contains the password masking code and excludes the test harness. Android v2 and v3 signature checks passed with a development key.

**Limits.** The test ran with TalkBack enabled. It did not assess spoken output or usability with a screen reader user. The masking reveals input length, relies on WebView marking password fields and events, and cannot protect against privileged control of the device or keyboard. Physical devices and other WebView builds still need independent testing.

## Regression coverage

Chrome and Edge passed all ten browser scripts in 0.13.0. The Year layout test covered ten widths from 320 to 1,440 CSS pixels in both interface languages. Each date button measured at least 24 by 24 CSS pixels. The Persian Journal and date filter checks covered seven widths from 320 to 1,280 CSS pixels.

| Area | Observed result |
|---|---|
| Domain, privacy and encryption | 65 Node tests passed. Coverage includes selective import, journal filtering, annual summaries, calendar and week-start conflicts, offline asset hashes, release versions, encrypted session reads, independent fields, concurrent removal, period corrections, calendar boundaries, screen settings, cycle alignment, missing observations, pauses and restarts, variable cycles, schema rejection, incorrect passwords, modified ciphertext, report exclusions, backup comparison, scheduling, duplicate suppression, date order and Persian search normalization. |
| Concurrent journals | Reproduced draft loss in 0.8. In 0.9, Chrome and Edge each passed the two-tab offline test. The tabs saved a note and mood on the same day, resolved note and flow conflicts, returned to the original draft and refreshed an open review after a third edit. Checked that markup in a note remained literal, that a 240-character word fit at 320 px and that an unsaved note stayed out of storage. The test covers English with unprotected storage, Persian with encrypted storage, erasure and changing the passphrase. |
| Conflict accessibility | A clipped notice above the editor prompted a layout and keyboard focus fix. Chrome axe-core then reported no violations for the selected A/AA tags on the entry with this notice at 390 px or the choices at 320 and 390 px, in English and Persian. All other axe-core results in this table are from previous versions. |
| Edit period days | Chrome and Edge passed offline. Tested cross-month selections, returning from review, resetting, cancelling first-save protection, encryption and dropping a draft on lock. A Persian calendar correction across Nowruz removed Heavy and replaced Spotting while preserving a private note, zero pain, an explicit symptom-free check-in and a mood. A simulated quota error left the original snapshot unchanged. Retrying the reviewed changes succeeded. |
| Day editor accessibility | Chrome axe-core found no violations for the selected WCAG A/AA tags on the editor at 320 and 390 px and the review at 320 px in English and Persian. Also exercised keyboard selection, month switching, right-to-left horizontal movement and a Solar Hijri year boundary. The Persian date controls fit from 320 to 1440 px. |
| Screen privacy | Chrome and Edge passed checks for covering and resuming an open draft, inactivity under the cover, immediate locking, locking a second tab, locked backup verification, Persian labels and clearing preferences. A deliberately delayed encrypted save finished while the screen was hidden. The app stayed locked and showed the change after unlock. |
| Privacy accessibility | Chrome axe-core reported no violations for the selected WCAG A/AA tags on Today, Screen privacy and the cover at 320 and 390 px in English and Persian. The other accessibility scans below are from earlier releases. |
| Cycle comparison | Chrome and Edge worked offline with 13 synthetic completed cycles. Tests switched the window, changed the history limit and metric, updated a symptom and a zero pain score, verified keyboard focus after saving, switched languages and checked the paused view. At 320, 390, 768, 851, 1024 and 1440 px the card fit and each available day was at least 24 CSS pixels wide. |
| Persian workflow | In Chrome and Edge, switched languages in Settings, entered a cycle length with Persian digits, encrypted records, searched using an Arabic spelling variant, filtered symptoms and exported a Persian summary. A note matching an English mood label remained unchanged. The test restored a backup while offline, switched to English on the lock screen, unlocked and verified the same date system, week start, usual length, note, symptom and cycle change. |
| Date conversion | Both Solar Hijri modes round-tripped dates sampled every 19 days from 1900 through 2034. Separate cases checked leap Esfand, Nowruz, leap February and the Saturday-first offset. This checks consistency within the runtime. |
| Cycle changes and calendars | Chrome and Edge at 320 px logged a period spanning Nowruz, added a change and a restart, checked the dashboard and journal, switched the date on an entry, restarted offline and returned to Gregorian with the original dates intact. Chrome restored a synthetic encrypted backup exported by an earlier Android build. |
| Weekly insights | Chrome and Edge exercised symptom filtering, 12-week selection, navigation to empty and populated weeks, editing an entry and the distinction between no symptoms and no check-in. |
| Browser reminders | Chrome and Edge exercised permission denial, fallback selection, delivery, dismissal, cancellation and erasure. Two tabs with simulated time produced one generic notification. The test intercepted the final OS notification call. |
| Browser journeys | Chrome and Edge passed. Both first-save storage options, cancelling with draft preservation, journal search, summary preview and export, wrong-password rejection, cancellation of restore, confirmed restore, offline restart, deletion, passphrase changes and idle lock were exercised. |
| Layout | Automated horizontal overflow check on Today at 320, 375, 390, 412, 768, 851, 1024 and 1440 CSS pixels. Visually reviewed desktop and phone screenshots. |
| Persian layout and accessibility | All four tabs passed width checks at 320, 360, 412, 768, 900 and 1440 px. A partially obscured symptom control prompted separate scrolling for dialog content. After the fix Chrome axe-core reported no violations for the selected A/AA tags on all four Persian tabs at 320 and 1366 px, or the entry, Settings and reminder dialogs at 320 px. This is partial automated coverage. |
| Comparison accessibility | Chrome axe-core reported no violations on the tested Insights screen at 320 and 1366 px or in the day editor at 320 px in either language. The scan used selected WCAG A/AA tags and synthetic data. |
| Windows | Two WebView2 controls shared a temporary encrypted profile. The second saved a note while the first had an open draft. The first view received the storage event, kept its draft, displayed both notes and reopened the chosen version. The packaged check also exercised period edits, symptom comparison, cycle changes, Persian display, backup and restore. Simulated background messages from the host triggered covering and locking. The host received a reminder while locked. The test supplied the file path programmatically and suppressed the taskbar alert. |
| Android | See the upgrade test and previous passphrase regression above. Android was tested as a single app instance. |
| Earlier Android day editor test | On 0.8, selected December 14, 15 and 16, reviewed the single grouped range and saved it with the unencrypted first-save choice. After a force-stop and cold restart, Today showed cycle day 3 and Calendar showed all three dates as period days, leaving the 13th unchanged. |
| Earlier Android privacy test | On 0.7, pressing Home and reopening the app showed the default cover with an unencrypted profile. With encryption and immediate locking enabled, leaving an open editor via Home and returning required the passphrase. Installing the final build over the test build preserved the locked state. |
| Earlier Android comparison | On 0.6, entered December 1 and December 16 starts, switched to the last seven days, opened the December 15 cell, saved cramps and confirmed the count changed to one reported day out of one check-in. |
| Earlier Android language test | On 0.5, switched to Persian in Settings, confirmed right-to-left controls and persistence across cold restart and package replacement, then logged a synthetic period with the unencrypted first-save choice. |
| Earlier Android upgrade test | On 0.4, the period recorded on 0.3 remained available after upgrade. The period editor showed December 16, 2026 as Azar 25, 1405 at both ends. |
| Earlier Android reminder test | On 0.3 the API 36 emulator delivered a generic reminder after process exit. That test also covered secret visibility, the next day’s alarm, rescheduling after update and cancellation. |
| Earlier native checks | Version 0.2 also passed an Android system-picker backup, restore, restart, unlock and text export test. The Android-created synthetic backup opened in Node and Chrome. |
| Package checks | Checked the Windows and web archives for their entry points and shared client assets. Compared the packaged Android assets and published Windows client with the web source by SHA-256. |

## Local measurements from 0.11.0

The web client is 635,573 bytes before transport compression. The [benchmark](../tests/performance.js) used Chrome 158 and Edge 158 on a Windows desktop with a loopback server and no throttling. Each pair lists English then Persian. Year testing used Gregorian dates with 1,825 days of synthetic history. The test opens the annual view from Month and verifies all 12 months and at least 365 day buttons after two animation frames.

| Measurement | Samples per language and browser | Chrome median | Chrome p95 | Edge median | Edge p95 |
|---|---:|---:|---:|---:|---:|
| Fresh context to load event, service workers disabled | 10 | 77 / 102 ms | 94 / 124 ms | 84 / 108 ms | 93 / 210 ms |
| Open Year view | 12 | 63 / 63 ms | 65 / 66 ms | 63 / 63 ms | 63 / 63 ms |
| Page switch | 32 | 63 / 63 ms | 93 / 64 ms | 63 / 63 ms | 64 / 64 ms |
| Toggle a period day in a draft | 20 | 63 / 63 ms | 63 / 63 ms | 63 / 63 ms | 94 / 63 ms |
| Switch 12-cycle comparison window | 16 | 63 / 62 ms | 63 / 64 ms | 63 / 62 ms | 94 / 64 ms |
| Mood save to local storage | 8 | 62 / 62 ms | 63 / 63 ms | 62 / 62 ms | 63 / 63 ms |
| Unlock to dashboard, 1,825 encrypted days | 10 | 124 / 124 ms | 125 / 161 ms | 125 / 125 ms | 156 / 157 ms |

All interactions include waiting for two animation frames. At 12 samples, the p95 for Year is the slowest observation in each group. These desktop measurements include frame scheduling and do not establish mobile performance or real-world interaction latency.

## Local measurements from 0.10.0

The 0.10.0 web client is about 622 kB before transport compression, including the artwork, app icons, 111 kB variable font and its license. The [benchmark](../tests/performance.js) used desktop Chrome 158 and Edge 158, a loopback server and no network throttling. Each cell lists English first and Persian second. With only 10 loads or unlocks per language in each browser, p95 is the slowest sample.

| Measurement | Samples per language and browser | Chrome median | Chrome p95 | Edge median | Edge p95 |
|---|---:|---:|---:|---:|---:|
| Fresh context navigation to load event, service workers disabled | 10 | 53 / 81 ms | 76 / 99 ms | 79 / 74 ms | 87 / 78 ms |
| Page switch to second animation frame, 1,825 synthetic days | 32 | 63 / 63 ms | 64 / 64 ms | 63 / 63 ms | 64 / 64 ms |
| Toggle a period day in a draft and verify selection after two frames | 20 | 62 / 63 ms | 63 / 63 ms | 63 / 62 ms | 63 / 63 ms |
| Switch comparison window with 12 cycles and verify 84 day buttons, two frames | 16 | 62 / 63 ms | 64 / 64 ms | 62 / 63 ms | 64 / 64 ms |
| Mood click to verified local storage update plus two frames, 1,825 synthetic days | 8 | 62 / 62 ms | 63 / 64 ms | 62 / 62 ms | 63 / 63 ms |
| Unlock to dashboard plus two frames, 1,825 encrypted days | 10 | 124 / 125 ms | 125 / 125 ms | 124 / 125 ms | 125 / 157 ms |

Unlock timing starts when the filled form is submitted. It includes key derivation, decryption, validation and rendering. The check verifies the lock control and the presence of the saved note indicator. In a separate 20-sample idle check, waiting for two animation frames alone took a median of 62 ms in Chrome and 63 ms in Edge. This limits how precisely the interaction measurements can distinguish small differences in app work. Frame timing also varied between runs, so comparisons with the 0.9.1 measurements require caution.

These small samples are local regression baselines. The mood test checks the unencrypted profile value before waiting for two animation frames. It does not measure durable disk flush, field INP, mobile responsiveness or encrypted save latency. Physical-device startup remains a release gate.

## Open checks

- Review passphrase entry with an Android security specialist. Compare the emulator result with physical devices, accessibility settings, screen readers and production WebView builds. Never capture real passphrases in test traces.

- Exercise Windows deactivation with real window switching, file dialogs and sleep. Check Android task previews, interrupted saves and background transitions on physical devices. The cover cannot guarantee secrecy in operating system previews.
- Check real Persian notification display on all platforms. Verify Android reboot, time zone changes and battery restrictions on physical devices.
- Review Persian wording with native speakers and a bilingual clinician, especially health guidance, date formats and recovery warnings.
- Exercise WebView2 Open and Windows Save As on restricted and cloud-backed destinations, including existing backups. The automated picker and overwrite checks use temporary local files.
- Profile first meaningful render, unlock latency, battery use and long sessions on real phones and lower-end Windows PCs.
- Test offline upgrades, storage exhaustion, accessibility with assistive technology, high text scaling, time-zone changes and recovery after interruption.
- Obtain clinical, privacy and security review and conduct usability studies. No user rating or clinical accuracy score has been established.
