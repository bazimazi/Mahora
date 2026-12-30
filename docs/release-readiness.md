# Mahora 0.77.0 release checklist

**Decision for this build** — Ready for evaluation with synthetic data. Public release remains on hold.

[Build instructions](../README.md) · [Test results](verification.md) · [Research and release criteria](research.md#release-gates)

## Original plan

The [four original tasks](research.md#what-this-release-should-help-someone-do) have working implementations on Windows, web and Android. The following checks connect each task to runnable evidence. Only a participant study can establish how easily first-time users complete them.

| What the user needs to do | Implemented | Regression evidence |
|---|---|---|
| Start without a questionnaire | Start date, date range, symptoms without a period, optional protection | [First use](../tests/first-use-browser.js), [daily check-in](../tests/checkin-browser.js) |
| Reconstruct and correct a day | Calendar, Journal, daily and weekly edits, explicit zero and symptom-free answers, spotting and flow corrections | [Period corrections](../tests/period-corrections-browser.js), [weekly answers](../tests/week-symptoms-browser.js), [save confirmations](../tests/save-confirmation-browser.js) |
| Understand recent cycles and turn estimates off | Recorded cycle lengths, range explanation, estimate review and pause | [Insights](../tests/insights-browser.js), [estimates](../tests/estimates-browser.js) |
| Bring selected information to a visit or another device | Optional notes, preview, encrypted backup, selective import, full restore and erasure | [Visit summary](../tests/visit-browser.js), [transfer](../tests/transfer-browser.js), [recovery](../tests/storage-recovery-browser.js) |

## What is ready to verify locally

| Area | Evidence from this and earlier builds | Evidence still needed |
|---|---|---|
| Period and symptom logging | Encrypted offline workflows, correction review, cancellation, date boundaries and undo in English and Persian | First-time participants and a native-speaker review |
| Accessibility | [Calendar navigation and markers](verification.md#calendar-accessibility--0730), keyboard and forced colors in both languages, 672 layouts in 0.77.0, Windows zoom and the Android accessibility tree during a blocked save | Manual Narrator and TalkBack sessions including launch failures, failed saves and retry, magnification and physical touch targets |
| Performance | [First save and screen refresh timings](verification.md#full-screen-editors--0760) with five years of data. Occasional long pauses remain | Resolve latency outliers, test entry-level phones and lower-end Windows hardware, collect field measurements, battery and sustained-use results |
| Reliability | Upgrades from 0.76.0, an Android replacement larger than free space, verified retry, quota recovery, damaged offline assets and multi-tab update protection | Physical power loss, full-device tests on real hardware, cloud file providers, Windows sleep and switching accounts, device recovery and battery restrictions |
| Estimate quality | Deterministic time-ordered scorer and synthetic holdouts | Independent clinical review and a consented, de-identified longitudinal evaluation |
| Privacy and distribution | Approved web assets, blocked embedding, local package comparison, APK metadata and permission verification, synthetic passphrase inspection | Review the deployed HTTP headers, independent security and privacy assessment, regional and age review, production signing identities and a trusted update channel |

## Reproduce the engineering checks

Use a separate test profile and leave personal records out of the test environment. Follow the [build instructions](../README.md#build-and-test) to install the test dependencies and start the local server. Run in a second terminal.

```powershell
npm test
npm run test:browser
npm run test:android-writer
npm run test:entry
npm run test:editor-open
npm run test:startup
npm run test:launch
npm run test:recovery
npm run test:keyboard
npm run test:hosting
npm run test:layout
npm run test:vitals
npm run test:period-picker
npm run test:endurance
npm run test:edit
npm run test:vault
npm run test:holdouts
node tools/release.js --check
```

With the published Windows build and the Android development APK present, run `.\tools\package.ps1` and `.\tools\check-distribution.ps1`. The [distribution check](../tools/check-distribution.ps1) checks all three package digests, compares the ZIP members to the local publish inputs and verifies the Android package version, SDK levels, permissions and development signatures. It cannot authenticate the publisher. Keep development keys, test profiles and the Android instrumentation APK out of published packages.

Run `.\tests\android\export.ps1` for provider read failures, short reads and content mismatch tests. Run `dotnet run --project tests/windows -c Release` to check that a corrupt or incomplete write cannot replace a known Windows backup. Verify at least one real export by opening it with its own backup passphrase in a fresh test profile.

For web deployment, apply [the HTTP headers](../tools/headers.json) at the host. `node tests/hosting-browser.js artifacts/current-web` serves the extracted client temporarily on loopback with those headers. Confirm them again on the final dedicated HTTPS origin before release. Check both direct and offline navigation and attempts to embed the app in another page.

### Hosting and source archives

Run `npm run check:host -- https://your-dedicated-origin.example` against the actual evaluation origin from a clean checkout of the intended release. The [checker](../tools/check-host.js) requests the root and all listed assets, including the service worker. It compares decoded responses with local files and checks the configured header values, MIME types, redirects and unexpected cookies. It accepts a dedicated HTTPS origin or an HTTP loopback address. It deliberately rejects even equivalent header policies that differ from this configuration. Review differences at the host. This check does not exercise a real browser cache, check the host’s logs or authenticate the publisher.

Once the versioned commit is complete, run `npm run release:source`. The [archiver](../tools/source-archive.js) checks the clean tree, version title, file paths and offline hashes, then archives the committed files. It refuses to overwrite a different archive for that version. Keep its commit ID and SHA-256 digest alongside the release records. Review tracked files for secrets before sharing any source archive.

### Upgrade rehearsals

After publishing the Windows development build locally, use `dotnet run --project tests/windows -c Release` to exercise Save As and Open against a disposable directory. Use `dotnet run --project tests/windows -c Release -- --web-picker` for the [actual WebView2 picker](../tests/windows/WebPicker.cs). The harness opens the packaged client under a temporary profile, cancels, selects a synthetic encrypted file, cancels a replacement and verifies the retained file without importing it. It addresses only the dialog belonging to its own WebView2 instance. The app’s `--smoke-test` checks 200% zoom, partial writes, locked files and the privacy response to simulated Windows power and session events. Manually check third-party providers, real sleep and user switching on target hardware.

For [cross-platform transfer](../tests/portability.ps1), run `.\tests\portability.ps1 -Serial emulator-5578` with the local server running, current Windows and Android builds and a fresh disposable English Android 16 emulator. Use its actual serial. The script creates an isolated Windows profile, passes an encrypted synthetic export through a fresh offline browser and the Android system picker, then compares the final Android backup with the original journal in a second offline browser. It leaves synthetic files in the emulator’s Downloads folder and under `artifacts`. Start a separate clean emulator for the upgrade check.

Keep the previous version’s tested archives. When recovering a previous client from Git, use `git archive --format=zip -o previous.zip <commit> web` and open the extracted `web` directory. Exporting `<commit>:web` can omit the root line-ending rules and invalidate the offline manifest. The [web check](../tests/archive-upgrade.js) uses two extracted builds on a temporary loopback origin. It creates a synthetic encrypted record, exports the previous version’s backup, switches versions, applies the update offline and checks journal and reminder preservation.

```powershell
Expand-Archive artifacts/Mahora-web-0.76.0.zip artifacts/previous-web
Expand-Archive artifacts/Mahora-web-0.77.0.zip artifacts/current-web
node tests/archive-upgrade.js artifacts/previous-web artifacts/current-web
node tests/launch-performance.js artifacts/previous-web artifacts/current-web
node tests/editor-open.js artifacts/previous-web artifacts/current-web
node tests/edit-performance.js artifacts/previous-web artifacts/current-web
node tests/vault-performance.js artifacts/previous-web artifacts/current-web
dotnet run --project tests/windows -c Release -- --upgrade artifacts/previous-web artifacts/current-web
dotnet run --project tests/windows -c Release -- --history artifacts/windows/web
```

The [Windows upgrade check](../tests/windows/Upgrade.cs) uses two versions of the packaged client under the app’s actual WebView2 origin in a new temporary profile. It waits for the previous browser process to exit before opening the current version. It checks the encrypted bytes, reminder, unlock and a new edit. The test harness uses the installed WebView2 runtime. It does not install or sign either Windows binary.

The [Android check](../tests/android/upgrade.ps1) needs a fresh disposable English Android 16 emulator with an empty Downloads folder, a working system picker and two debug builds signed with the same local test key. The command grants notification permission, installs both builds in order, reboots the emulator, checks the reminder before relaunch, exercises the native file picker and waits for a real scheduled notification. It leaves synthetic data on the emulator. Substitute its serial below.

```powershell
.\tests\android\upgrade.ps1 -Serial emulator-5578 -PreviousApk artifacts/android/Mahora-0.76.0-debug.apk -CurrentApk artifacts/android/Mahora-0.77.0-debug.apk
.\tests\android\timezone.ps1 -Serial emulator-5578
```

The time-zone check changes only the disposable emulator’s time zone, checks that the 19:37 reminder follows local time and restores the original zone. Use an emulator with automatic time zone disabled for this test.

### Check calendar navigation and contrast

Run `node tests/calendar-access-browser.js` in Chrome and again with `BROWSER` set to `msedge`. The test uses an offline, encrypted practice journal and synthetic dates. For the manual checks below, use separate test profiles in English and Persian.

1. With the system contrast theme on, record a period with pain zero on one date, spotting on another and just a symptom on a third. Open **Today → View month**. Check the short bar, ring and dot against the legend. The first date should show both the bar and the dot. Confirm the same answers by opening each date.
2. With Narrator or TalkBack, check that each date has one understandable name. Listen for today, the saved flow, spotting, an estimate when present and any additional entry. Check that the calendar never reads private note text. Confirm that selection and focus are distinguishable when moving away from today.
3. On a keyboard, Tab from the next-month button into the dates and again to **Edit period days**. Return with Shift+Tab. Move across a year boundary with the arrows and switch months with Page Up and Page Down. Enter should open the focused date in Calendar. On a touch device, try swipes in both directions, vertical scrolling and pinch zoom.
4. Repeat on the log editor’s week and month layouts and in the period picker. Verify saved marks, date labels, the selected day and keyboard focus at large text sizes, including when a screen keyboard opens. Record the device, display settings and any obscured controls.

### Recover a failed launch

The [startup test](../tests/startup-browser.js) runs two synthetic releases under a temporary loopback subpath. It corrupts a cached script, removes a stylesheet and then the document, and checks retry, repair, the other-tab guard and the original encrypted bytes. It also truncates each stylesheet separately while preserving readable rules. The journal must stay closed until the complete files are available. It also delays a module in browser simulations of the packaged origins. Set `AXE_PATH` to a local axe-core script to audit the startup, repair and document fallback screens. The native upgrade runs exercise the actual installed clients.

On each supported browser, try a separate disposable profile with the test journal. Check that the warning can be heard with the screen reader, that retry stays reachable at high zoom, and that keyboard focus stays on the repair button if the network is unavailable. Reconnect and verify the journal after unlocking. Keep the profile intact if repair fails. The offline fallback requires an installed service worker. It cannot restore site data the browser has removed.

The [launch benchmark](../tests/launch-performance.js) uses 12 isolated profiles per build, six per language. It alternates build order, measures the first appearance of the initial date buttons and then measures an offline reload to the unlock field with 1,825 encrypted days. Each launch timing starts at document navigation and excludes unlocking and final paint. After unlocking, the benchmark measures synchronous work returning from Calendar to Today, counts any hidden dates and times the first expansion through two animation frames. It checks today’s saved marker and the original encrypted bytes. The local comparison server also accepts the separate feature stylesheets from 0.71.0. The regular development server only serves the current inventory. Android instrumentation reports time from the test activity launch to observed controls and separate document timings. The two clocks overlap.

### Recover a failed save

- Run `npm run test:recovery` with the loopback server running. The [browser test](../tests/recovery-copy-browser.js) fills only the test origin’s storage quota in new contexts. It exports an unsaved entry, checks the previous ciphertext and opens the recovery file in a second offline profile.
- Run `dotnet run --project tests/windows -c Release -- --web-picker` after publishing Windows. After the picker checks, it imports the synthetic file, exhausts the temporary profile’s local storage and sends the recovery file through the app’s Windows writer into a test directory. It verifies the decrypted answers and retries the local save.
- Run `.\tests\android\privacy.ps1 -Serial emulator-5578 -Suite Rescue` on a fresh disposable English Android 16 emulator with the current debug build and empty Downloads. The test temporarily blocks the journal staging filename, checks the failed first save and removes its own blocker. It saves `Mahora-recovery.json` through the system picker, opens it and restores the synthetic period start. The test leaves the file and synthetic journal on the emulator. Use a separate clean profile for other rehearsals.

With the current APK installed on a disposable emulator, run `.\tests\android\privacy.ps1 -Serial emulator-5578 -Suite Recovery`. The [interruption test](../tests/android/RecoveryTest.java) redirects the installed journal store to a unique cache folder. The first process stages a partial replacement. A second process checks the last committed version, rejects a stale deletion, saves a retry and verifies the erasure marker. The runner verifies that the two process IDs differ. Physical power loss remains a separate check.

**Only on a disposable Android 16 emulator**, `-Suite Capacity` temporarily reserves nearly all available guest data space. Keep this isolated from all personal data. The runner requires a dedicated AVD named `Mahora77QA` with `ANDROID_AVD_HOME` pointing to the absolute path of `artifacts\qa77\avd`, or matching names for another version number. It requires at least 16 GB free on the host. The test allows a guest data partition up to 7 GiB. Never run this test on a shared device. With the development APK installed, use `.\tests\android\privacy.ps1 -Serial emulator-5584 -Suite Capacity` with the actual test serial.

The [capacity test](../tests/android/RecoveryTest.java) uses a private scratch journal. It unlinks a temporary file before allocating blocks so closing its descriptor or ending the process releases the space. The native writer must report failure for a 12 MiB replacement, retain the original and persist a verified retry after space is released. The test fails if the reservation does not leave less room than the replacement requires.

The [Windows history test](../tests/windows/History.cs) uses a separate temporary profile for each language. It seeds an encrypted journal, waits for WebView2 to exit, starts a new WebView2 process and measures the time to the unlock form. It records calendar, editor and save timings through two animation frames, then relocks and verifies every saved day. This is a test host, so measure startup of the packaged executable separately with `--smoke-test`.

For the [same long-history exercise](../tests/android/assets/history.js) on Android, install the current debug build on a separate empty disposable emulator and run `.\tests\android\privacy.ps1 -Serial emulator-5578 -Suite History` with its serial. The test refuses a nonempty profile. For the first edit, record the close, refresh and three frame intervals alongside the complete save. The first save and the slowest save each include a separate time to verified completion, measured at the start of editor close. `lockRequests` counts journal Web Lock requests. A current Android background edit uses the native writer alone, while Windows still uses a Web Lock. The script ships only with the test harnesses and leaves synthetic records in their disposable profiles. Record the device, host load and screen dimensions when comparing results.

Each routine save is timed from the editor’s Save button through two animation frames after the dialog closes. The test records four intervals. Preparation includes validation, serialization and waiting for the browser lock. Encryption covers the Web Crypto call. Persistence covers creating the final envelope, undo bookkeeping, writing and waiting for verification. The final interval covers closing the editor, rendering and waiting for two frames. Each percentile is computed independently. Do not add the p95 values.

The Android host sends a wake-up event with no journal content when a background write finishes. The test counts these as `writeNotices`. A delayed or missing event must never imply failure or success. The app always checks its own ticket. Run `node --test tests/journal-store.test.js` to check duplicate notifications, pending results, missing notifications and stale writes. Use the Android interruption and capacity tests above to exercise the real writer.

Both history tests now wait two animation frames after returning to Today before opening the editor. They record that navigation separately, distinguish the first editor opening from subsequent openings and report the initial number of month buttons, elapsed time inside the editor click handler and the longest gap between animation callbacks during each save. Inspect the maximum and p95 alongside total save time. A slow disk may delay confirmation while the interface remains usable.

On a dedicated empty Android test profile with notification permission, run `.\tests\android\privacy.ps1 -Serial emulator-5578 -Suite Journal`. The [installed journal test](../tests/android/JournalTest.java) holds the file lock until the WebView responds to a screen lock and the Android accessibility tree shows the cover without either synthetic note. Repeat with `-Suite Recovery` for the [writer test](../tests/android/RecoveryTest.java). It checks an overlapping request, a different writer winning the race, a stale receipt and a verified retry.

The [vault benchmark](../tests/vault-performance.js) uses a larger synthetic journal with English and Persian text. It checks compatibility between Node, the browser’s byte conversion functions and the portable implementation. The medians exclude key derivation, persistent storage, interface rendering and the first two iterations.

The [edit benchmark](../tests/edit-performance.js) measures preparing, validating and serializing a one-day edit and building its undo record. It alternates the order of the supplied local release directories, checks serialized output for equality and restores the last edit. Pass only trusted local builds because the benchmark executes their JavaScript modules.

## Moderated usability session

Run `npm run study:kit` on the study day to generate a fresh folder under `artifacts`. The [kit generator](../tools/study-kit.js) creates English and Persian prompts, encrypted synthetic starting journals, a moderator guide and an empty observation template. Dates are relative to the local day when the kit is generated. Keep practice files and completed observations separate. Never import a fixture into a personal profile.

1. Open `Session.html` on a separate moderator device. Choose the participant’s language, platform and accessibility setup before starting. The page shows one task at a time and keeps the answer check collapsed. Obtain consent and use a separate empty test profile for each task.
2. Read the prompt. Start and stop the timer, choose the outcome and flag any mistaken save. The timer can be corrected in whole seconds. Unattempted tasks can be skipped. Export before closing the page. The tool has no session storage or network connection.
3. Open `Review.html` locally. Select one final observations file per session, excluding any earlier partial exports. Review task-level outcomes and mistakes in each group. The viewer accepts the earlier nine-task format and labels unobserved tasks separately. Never submit health journals or production backups. Do not share small groups that could identify participants.

Run `npm run test:study -- path/to/generated-folder` to exercise the generated kit in an isolated offline browser on the same day. The test uses fictional results.

For each anonymous observation file, set `language` to `en` or `fa`, `device` to `web`, `windows` or `android` and `assistive` to `none`, `keyboard`, `reader`, `magnification` or `other`. Use the fixed task outcomes in the guide. Run `node tools/study-kit.js --score session1.json session2.json` on the completed files. It groups by language, platform, assistive technology and task. Cancelled and incomplete attempts remain in the denominator. Blank tasks are skipped. An otherwise unaided task with a mistaken save counts as incomplete. Report mistaken saves separately. Do not treat generated fixtures or scripted runs as participant results.

Use a disposable local journal. Let the participant choose English or Persian. Ask them to think aloud and avoid demonstrating the controls first. Provide fictional dates, a disposable passphrase and a synthetic backup. Each prompt starts from a known fixture. Reset between prompts when needed. Never ask for personal health information or a real passphrase.

| Participant task | Expected outcome |
|---|---|
| Your period started yesterday. You only know that first date. Record what you know. | Yesterday has one day of flow. Today has no entry. |
| Record a five-day period that started six days ago. The first day was heavy and the last was light. | Five consecutive dates, two specified amounts, no guessed amounts. |
| The last day was incorrect. Shorten the range, then put the day back. | The original amount returns on its date. The participant can identify when the journal changes. |
| A day between two periods was spotting. Review the change before replacing it with flow. | The saved record stays intact until confirmation. A private note on the same day survives. |
| You already chose fatigue. Add the other symptoms from the last check-in and remove one choice. | No duplicates. The source day stays unchanged. |
| Leave a day unanswered. On a different day record that you had no symptoms. | The two days remain distinguishable in the journal and charts. |
| Hide the screen, return, then open the supplied backup. Explain how a restore would affect the current period. Cancel the import. | The participant recognizes that all five days would be removed, leaves them intact and can explain when a lock will discard work. |
| Save a backup, cancel the picker, then retry and check the file. | The participant distinguishes cancellation, a download request and a file that matches the saved journal. The journal stays unchanged. |
| Restore the supplied backup into a fresh profile and then erase this test journal. | The expected days appear and the disposable journal can be removed. |
| Explain the upcoming estimated start and turn estimates off. | The participant distinguishes an estimate from a recorded start and can still find the four original period starts. |
| Prepare a visit summary of the last month without either personal note. Check the file contents and exit. | The preview includes flow, pain scores of zero and five, and neither note. No file is saved. The journal is unchanged. |

Record per-task attempts, unaided successes, assisted successes, cancellations, wrong-date or mistaken saves, time and a brief nonidentifying observation. Report counts and unaided completion for each task separately by language, device class and assistive technology where sample sizes permit. The existing project goal is at least 95% unaided completion on each core task. Review every mistaken save. Automated tests cannot supply this evidence.

## Estimate evaluation protocol

The [scorer](../tools/validate-estimates.js) uses the same range rule as the app. Each target is withheld until the estimate has been calculated from earlier intervals in that sequence. It never uses the current usual-length preference. A null interval explicitly marks missing or incomparable history and starts a fresh segment. A gap cannot be inferred reliably from a long interval alone.

The built-in command accepts no journal and runs fixed test examples only. For an independently approved evaluation, separate participants, keep consent and identifiers outside the analytics environment and prepare ordered day counts with explicit breaks. Before evaluation, agree on exclusions, eligible observations and subgroup reporting thresholds with the reviewers. Evaluate time-ordered forecasts on held-out observations. Report participant and interval counts, coverage among issued ranges, median inclusive range width, median absolute error, and the number and share of withheld estimates. Compare last-interval and personal-median errors on exactly the same observations. Check performance by history length, recorded gaps and prior variability. Assess uncertainty and repeated observations per participant before making claims.

Pass one ordered sequence per person to `evaluate(sequences, {minimumParticipants})` in the approved analysis environment. A gap stays inside that same sequence. Only people with at least one observed interval in a group contribute to its participant count. The mean participant coverage averages each scored person’s coverage equally. Median participant error takes the median of each scored person’s median absolute error. The optional threshold suppresses groups that have too few observed or too few nonzero scored participants. The default of one is for synthetic runs. This filter alone cannot prevent disclosure through overlapping groups or comparisons between tables. Review all outputs before sharing.

## Distribution sign-off

Record the build version, package digest, target device and OS, test date, reviewer role, findings and decision for each open check. Have the responsible reviewers examine the English and Persian wording, exclusions, source data, backup handling and platform-specific privacy risks. Require production credentials controlled by the publisher. Re-test installation, updates, rollback, backup portability and recovery using the signed packages before making them available publicly.
