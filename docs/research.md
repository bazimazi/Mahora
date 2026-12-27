# Mahora research and product decisions

15 December 2026 · Evidence review for the first development build

## What this release should help someone do

1. Record a period with a start date alone or a known range, without answering a profile questionnaire. Record symptoms even without a period.
2. Reconstruct what happened on any day, including the difference between spotting and bleeding, without filling in missing days as symptom-free.
3. See recent cycle lengths and a cautious planning window, understand why it appears or disappears, and turn it off.
4. Bring records to a conversation with a clinician or move them to a new device without sharing them with an advertising or analytics service.

These are product hypotheses drawn from research and existing products. No patient interviews, clinical review or usability studies have been conducted.

## Evidence and design decisions

| Finding | Mahora decision | Remaining risk |
|---|---|---|
| The [US Office on Women’s Health](https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle) counts from the first day of one period to the first day of the next. Timing varies. | Store local calendar days, show day one immediately and measure elapsed start-to-start days. Avoid a default 28-day cycle. | An incomplete log can make one episode appear to be several. |
| A [comparison of ten trackers using five cycle profiles](https://pmc.ncbi.nlm.nih.gov/articles/PMC8504278/) showed errors of several days in some profiles. Calendar dates alone are particularly limited for ovulation. | Display a window with its basis. No fertile-window calculation, contraception advice, hormone-phase coaching or claims about pregnancy. | The comparison was a simulation. It does not establish the accuracy of Mahora or of current versions of those products. |
| A [study of over two million tracked cycles](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/) found that accounting for missed tracking can improve prediction. A long gap could reflect biology or missing records. | Keep every logged date in history. Suppress estimates when intervals vary sharply. Do not impute missing records or silently skip to another cycle. | Simple rules cannot distinguish missing data from a change in cycle pattern. |
| NHS guidance on [heavy bleeding](https://www.nhs.uk/conditions/heavy-periods/) and [period pain](https://www.nhs.uk/symptoms/period-pain/) distinguishes impact on daily life from pain that warrants urgent care. | Record intensity separately from duration and provide a short care guide in Insights. Notes allow context such as missed work. | These pages are general UK guidance. Local clinical and emergency pathways need market-specific review. |
| The [FTC’s mobile health guidance](https://www.ftc.gov/business-guidance/resources/mobile-health-app-developers-ftc-best-practices) emphasizes data minimization, secure defaults and least privilege. | No identity fields, accounts, remote database, analytics, advertising SDKs, location access or third-party resources. Android has no Internet permission. The first save offers encryption. | Health data is still sensitive when local. Choosing unencrypted storage makes records readable in the current profile. Visit summaries are unencrypted files. |

## Product comparison

This is a review of official product documentation, not a hands-on competitive benchmark.

| Product | Relevant behavior | Decision for the first build |
|---|---|---|
| [Apple Cycle Tracking](https://support.apple.com/en-us/120356) | Supports flow, symptoms, spotting, history, predictions, notifications and factors such as contraception. | Separate recorded days from estimated starts, support optional details and allow tracking with estimates off. Prioritize Android, web and Windows. |
| [Clue](https://support.helloclue.com/hc/en-us/articles/214434406-How-are-my-predictions-and-averages-calculated) | Describes use of recent cycles for predictions and summaries, with different lookback lengths. | Explain the data behind each estimate, show historical lengths and avoid suggesting a personal pattern from a population default. |

A private journal with a fast daily interaction and a calendar that can be corrected is the first priority. Cloud accounts, partner sharing and automated health advice remain outside this build.

## Daily check-ins and reported symptoms

The December 16 update separates missing observations from explicit symptom-free days. A check-in with one symptom does not establish the absence of other symptoms. The selected symptom count uses only days when someone completed the symptom field. Period overlap counts observations made on recorded flow days. It does not imply causation or identify hormonal phases.

The reminder can operate while the vault is locked. Its schedule lives outside the vault and contains no journal fields. There is no remote push service. [Android’s alarm guidance](https://developer.android.com/develop/background-work/services/alarms) supports using inexact alarms for nonurgent tasks. Mahora requests [notification permission](https://developer.android.com/develop/ui/compose/notifications/notification-permission) when the person opts in and uses a low-importance channel with secret lock-screen visibility. Delivery can be delayed.

Windows uses a [taskbar notification](https://learn.microsoft.com/en-us/dotnet/api/system.windows.forms.notifyicon.showballoontip) while the process runs. The web client uses a local timer and [service worker notifications](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification) with opt-in permission. Notifications can expose the app’s identity even with generic text. The user sees the wording and platform limits before saving.

## Cycle changes and calendar preferences

The 0.4 design draws on [Apple’s documented cycle factors](https://support.apple.com/en-us/120356), including pregnancy, lactation and contraceptive use. Mahora lets people label a change themselves or choose an unspecified reason. The app never infers pregnancy or when a person should resume estimates. One change fits on a date. A label records a decision about tracking and cannot represent a complete clinical history of overlapping factors.

The pause and restart rules are product choices awaiting validation. A pause hides cycle day, typical length and expected start. An explicit restart requires two newly logged starts on or after the restart date. Intervals crossing a change and intervals during a pause stay out of the history graph and estimate. A restart cannot override the global off switch. The journal keeps observations. The visit summary excludes the dedicated change field even when notes are selected.

Gregorian dates remain the storage and text export format. Solar Hijri month boundaries, display names and digits use the runtime’s [internationalization calendar support](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf#supported_calendar_types). Day arithmetic stays independent of time zones. The Persian calendar grid reads right to left, with a separately selectable week start. A Gregorian equivalent appears during entry. Test the labels and direction with Persian readers, compare runtime versions around Nowruz, and review the risk of a calendar mix-up when sharing exported files.

## Comparing completed cycles

The [Royal College of Obstetricians and Gynaecologists](https://www.rcog.org.uk/for-the-public/browse-our-patient-information/managing-premenstrual-syndrome-pms/) recommends recording symptoms over consecutive cycles for discussion with a healthcare professional. Mahora’s comparison helps people review their records. The seven-day windows are a display choice. They do not identify a hormonal phase, diagnose PMS or establish why a symptom occurs.

Each row requires a pair of observed starts. The first seven days include the first start. The final seven end the day before the next start. Short intervals are clipped to their actual dates. Under 14 days the two windows overlap, so the app labels the overlap and keeps the totals separate. An unlogged period or an unintended gap in flow can change the alignment. Review the source dates before drawing conclusions.

The symptom denominator counts only days with an explicit symptom check-in. An open circle means that the person did not select the symptom, which cannot establish its absence. Pain averages give equal weight to each scored day, including zeros. The coverage count helps expose uneven logging. Comparing a few selected days can give a misleading impression of a pattern, particularly if someone logs only when symptoms bother them.

Only completed cycles since the most recent explicit restart appear. A pause suppresses this view, and switching off forecasts alone leaves it available. These calculations are local and exclude free text. Filters stay in memory and reset on lock. No comparison is added automatically to a visit summary.

### Exploring one cycle · 20 December 2026

The [NHS menstrual cycle guide](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/) counts from the first period day through the day before the next period. The [US Office on Women’s Health](https://womenshealth.gov/menstrual-cycle/your-menstrual-cycle) describes variation in cycle length. A fixed 28-day grid would drop some recorded days or suggest days that have yet to occur.

Mahora 0.19 uses the existing history of recorded starts. It ends the current view at today and allows longer intervals to continue across pages of 35 days. That page size fits five rows of seven and has no clinical meaning. The rows begin on cycle day one irrespective of calendar month or weekday. Spotting alone never starts a cycle. Missing or mistaken entries can alter the entire count. A day number cannot establish ovulation, fertility or a diagnosis.

Opening a date reveals its recorded flow, mood, pain, symptoms and daily impact. The grid preserves zero scores, explicit empty lists and missing answers separately. A symptom count indicates how many items the person chose and has no severity weighting. Notes and tracking-change reasons stay out of the panel. A deliberate visit to Calendar can reveal the full entry. No second health record is stored.

Usability testing should check whether people distinguish cycle day numbers from dates, recognize the difference between blank and zero responses, and understand when a previous cycle was shorter than the day selected. Test this in both reading directions and with screen readers.

## Persian interface and privacy

Version 0.5 makes the language available before unlocking. This requires a device preference outside the encrypted journal. The preference contains only the language code. On Android, a copy of that preference lets the alarm receiver choose a fixed reminder when the app is closed. The switch takes effect immediately and does not change calendar selection. The interface defaults to English.

The label catalogue covers navigation, observations, guidance, estimates and their limitations, reports, backup and recovery. The source strings in the data model remain stable. Personal notes never enter the translation catalogue. Search treats Arabic and Persian forms of kaf, yeh and digits as equivalent and ignores zero-width non-joiners. The original note remains unchanged.

The bundled [Vazirmatn variable font](https://github.com/rastikerdar/vazirmatn) supplies Persian glyphs without contacting a font service. Review reading order, Gregorian and Solar Hijri date interpretation, key terms for flow and pain, and the clarity of security warnings with Persian-speaking users. A bilingual clinician should review the care guide before any public release.

## Screen privacy and session lifetime

Screen covering reduces accidental exposure during an interruption. It keeps drafts in memory and requires only a tap to return. A passphrase lock clears the app’s references to the open journal, active key, dialogs and editable draft. A person who explicitly pauses or enables draft recovery can retain an encrypted daily entry in the same window for up to 30 minutes. JavaScript cannot guarantee immediate erasure of memory. Automatic locking does not change separate copies already exported.

The browser listens for [visibility changes](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) and page departure. Windows also forwards [form deactivation](https://learn.microsoft.com/en-us/dotnet/api/system.windows.forms.form.deactivate) and Android forwards [activity stop](https://developer.android.com/reference/android/app/Activity#onStop()). The signals differ across platforms. The screen may appear in a system snapshot before a background event arrives. Users on shared devices should lock explicitly before handing over a device.

The app checks elapsed wall time on return and before processing activity, including when background timers have been delayed. When a lock is requested during a save, the app shows a blocking screen until the operation settles, then locks. Manual lock sends a short-lived [storage event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) to other windows sharing that storage area. Delivery may be delayed on suspended tabs. The signal contains no health fields, keys or timestamps. The local preference contains only the away action and timeout.

## Correcting several dates

One missing day can split a recorded period and change the intervals used by the estimate. The new day editor leaves gaps intact unless the person selects them. A selected day either removes its saved period flow or adds an unspecified period day. The review separates changes whenever the original flow differs, so replacing spotting and removing a measured intensity are visible before saving. Other observations stay on their original dates. The selection lives only on the open form and all changes use one journal write. A failed storage write leaves the review open for retry.

The [W3C date picker example](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) informed the month navigation, keyboard focus and single Tab stop for dates. The editor uses toggle buttons with full date labels for multiple selection. It mirrors horizontal movement with the calendar direction. Verify spoken feedback and navigation with TalkBack and Narrator before release. Test whether people recognize that removing a day between two others can change the estimated cycle.

### Adding previous periods · 19 December 2026

The earlier Insights button opened the range containing today. On a day with flow it therefore edited the current period, even when the person wanted to record an earlier one. A backdated start with an unchanged end could join weeks of dates. Moving both endpoints could remove the original flow.

Version 0.16 separates adding dates from revising one period. The multiple-period form accepts a start by itself or an explicitly entered range. It never assumes a duration or fills gaps between separate rows. Repeated dates count once, and adjacent flow days form a single period. The preview shows the resulting ranges, including adjoining existing dates, and a separate list of exactly which flow values would change. Earlier records can change cycle counts and estimates. Personal notes stay out of the preview.

The [W3C guidance on avoiding errors in changes to stored data](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) informed the editable review step. Replacing spotting or removing flow in the range editor requires an explicit choice. Usability testing should check whether someone can enter several starts while keeping today’s flow, recognize joined ranges, return to a draft and identify which details persist after shortening a period.

### Recovering a journal change · 19 December 2026

[W3C guidance on avoiding errors in changes to stored data](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) identifies reversibility and review as ways to reduce the consequences of mistakes. A review before saving helps with deliberate changes. A mistap in the mood row or an omission noticed after saving a range can still leave someone reconstructing records by hand. The 0.17 design adds a reviewable reversal and keeps it available beside Log entry after the short save notification disappears.

One journal save creates one recovery record in working memory. It contains only the changed fields and dates, including old and new values. The previous text of a deleted or edited note can therefore remain in memory. The preview omits that text. People can clear the recovery option explicitly. Locking, leaving the page or changing protection discards the reference. JavaScript cannot guarantee immediate physical erasure from memory. The record never goes into local storage, backups, logs or visit summaries. Undo does not affect copies someone already exported.

After a concurrent edit, the baseline is the most recently saved journal immediately before this window’s successful write. A pending reversal is cancelled when a newer journal arrives. The write checks the saved snapshot again before replacing it. The app preserves the existing lock and storage selection, even if undo removes the first entry. Reversing a flow or cycle change can recalculate estimates.

## What the estimate means

The implementation in [model.js](../web/model.js) uses these engineering choices. They are **unvalidated heuristics**, not diagnostic thresholds.

- Consecutive logged flow days count as one period. Missing days, no flow and spotting break the run. Log the complete known range to correct a split. An isolated first day records one observed flow day. It says nothing about when bleeding ended.
- With one start, a person can optionally supply a usual cycle length. With two or more starts, the rounded median of up to six recent intervals replaces that assumption. The range spans at least three days on either side and extends to the shortest and longest intervals in that sample.
- Suppress the estimate when the range has passed, recorded flow would reach the earliest estimate, a recent interval is outside 10–120 days, or the spread exceeds 14 days. These cutoffs constrain the interface. They do not define normal health. The range has no calibrated probability.
- The current day count is elapsed time since the most recent logged start, even with missing logs. It does not identify a physiological phase. Pregnancy, postpartum changes, perimenopause and hormonal treatment may make estimates unhelpful. Users can turn off estimates and keep their journal.

### Reviewing past estimates · 19 December 2026

[Li et al., A predictive model for next cycle start date that accounts for adherence in menstrual self-tracking](https://pmc.ncbi.nlm.nih.gov/articles/PMC8714275/) evaluated predictions for a later cycle using earlier cycles. The study also examined how missed tracking affects prediction. Mahora borrows the chronological evaluation principle. Its simple planning rule and this review have not undergone the study’s validation.

For each completed cycle since the latest restart, reconstruct the range at its first logged day. Use at most six intervals that had already ended by that day. Compare the next recorded start with the inclusive range. An early or late result measures distance from the closest endpoint. The current usual-length setting has no change history, so omit it from the review. The live view can stop showing a range later in a cycle if it expires or bleeding continues. That does not change the first-day calculation.

Show the counts inside, earlier, later and without a range. Keep cycles without a range visible and exclude them from the fraction. Show input lengths and dated endpoints so wider ranges remain apparent. These calculations use the current journal, including corrections and backdated entries. No original predictions, preference history or health records are uploaded or duplicated. The results cannot measure real-world predictive accuracy because logging may be incomplete, dates can change, and the sample is small. A future validation study should evaluate both coverage and width against agreed baselines in independent, consented records.

## Privacy and architecture

The static client avoids remote fonts and third-party code. The installed builds load the same files through an HTTPS-shaped local origin, following [Microsoft’s local content guidance](https://learn.microsoft.com/microsoft-edge/webview2/concepts/working-with-local-content) and [Android’s bundled asset guidance](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content). The Android implementation intercepts a narrow set of packaged file names. The web service worker caches only the app shell.

A local snapshot allows one journal write per save. Snapshot size and synchronous serialization scale with history. Large journals may exceed browser quotas. Storage failure is reported. Clearing app or site data can destroy the sole copy.

### Android journal persistence · 26 December 2026

An emulator upgrade exercise lost a newly created synthetic 0.60.0 journal after instrumentation ended the process immediately after saving. The subsequent launch saw no WebView journal. The observation identifies a persistence risk without establishing the precise timing of the underlying storage failure.

From 0.61.0 the Android host uses an [Android AtomicFile](https://developer.android.com/reference/android/util/AtomicFile) in the app’s private no-backup directory. The host serializes access, checks the expected snapshot, syncs the replacement, commits it and compares the bytes read back before returning success. It exposes only this journal through the existing bundled-page [WebView interface](https://developer.android.com/reference/android/webkit/WebView#addJavascriptInterface(java.lang.Object,%20java.lang.String)). Keep all remote scripts, frames and external navigation disabled. Windows and web continue to use local storage.

First access copies the existing snapshot unchanged. A failed transfer leaves the previous key available for recovery. After a successful transfer, the native value takes precedence and the WebView key is removed. Erasure writes a marker with no journal content, preventing any delayed WebView cleanup from resurrecting an earlier journal. This does not constitute secure deletion of disk remnants. The journal and backup formats and passphrase choices remain unchanged. Review the new bridge, migration, storage limits and physical power-loss behavior independently before public distribution.

### Web updates and storage

The previous web app downloaded its files on the first visit and relied on the browser to switch versions after every window closed. Reopening immediately could serve the previous version. The [service worker lifecycle](https://web.dev/articles/service-worker-lifecycle) explains why a downloaded update may remain waiting. The web version now exposes the pending update and offers an explicit restart. It avoids an automatic page reload when the controller changes. A waiting worker checks the cached files and [open windows](https://developer.mozilla.org/en-US/docs/Web/API/Clients/matchAll) before activation. This check is a snapshot. Another window could open between the check and activation.

[The release tool](../tools/release.js) generates a separate cache identity for each set of app bytes and worker implementation. The browser checks [request integrity](https://developer.mozilla.org/en-US/docs/Web/API/RequestInit#integrity) during installation. The worker uses one [Cache.addAll operation](https://developer.mozilla.org/en-US/docs/Web/API/Cache/addAll) for the app files. A missing asset cannot silently fall back to a newer, incompatible version. Opening App & storage checks the local files against the SHA-256 values again. This detects broken deployments and missing files. The hashes are delivered by the same origin as the app and cannot establish that the origin is trustworthy.

The web journal uses local storage. The offline app cache contains only static assets. The displayed size measures the UTF-8 bytes of the saved snapshot, including encryption overhead. Browser accounting can differ. The [persistent storage request](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist) is optional and browser-controlled. The app makes that request only when selected. Browser settings, clearing data and device loss remain reasons to maintain a private backup.

### Concurrent windows

In a two-tab test of 0.8, saving a mood in the second tab triggered a reload in the first and discarded an open note. Version 0.9 uses the [storage event](https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event) to notify the editor while preserving its original state. When saving, Mahora compares the journal at edit time, the proposed change and the latest saved journal. Where supported, an exclusive [Web Lock](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API) serializes that comparison and write. A final check detects a changed snapshot before writing. Without Web Locks there is still a possible race between the final check and the write. Use one window on those clients.

Different fields can combine on the same date. A conflicting field needs an explicit choice. An empty symptom set and a missing check-in have different meanings, while reordering symptoms has no effect. Whole-entry deletion versus an edit requires review to prevent accidental loss or reappearance of the entry. Decisions apply only to the snapshot presented. If that snapshot changes during review, choices reset. The app does not retain a separate history of drafts or add journal fields to notifications.

An unlocked encrypted window uses its current key to authenticate a newer snapshot. Changing the passphrase or fully restoring a backup creates a new salt, so older windows must start a new session. Full restore uses the backup passphrase. Concurrent editing can reconcile entries and calendar preferences. It cannot reconcile backup imports, full restores, protection changes or erasure. Test suspended windows, interrupted storage and shared-device use before relying on this behavior in production.

### Combining backups

Two independently edited devices have no shared revision history. An absent field might have been intentionally cleared. A newer file might contain an older observation. Version 0.13 therefore starts with nothing selected and never infers a deletion. Selecting missing details in bulk can reintroduce previously deleted records. Review the selected dates before importing. Each conflicting note or symptom list is offered as a whole. Selecting one version of a list cannot establish that the other observations were incorrect.

The [selective import](../web/transfer.js) compares only verified daily fields. The app must also unlock a protected local journal before showing a comparison. The review shows new and replacement counts separately and requires confirmation for replacements. It renders twelve values at a time and keeps selections in the current session. The current journal, calendar, reminder schedule and screen policy remain local. The combined journal uses the local encryption key or a newly chosen app passphrase. No backup credentials are stored. There is no automatic synchronization, journal identity check, import undo history or way to establish who created an authenticated file. Use only your own trusted backups.

### Encryption limits

Protection and backups use Web Crypto AES-256-GCM, fresh 96-bit IVs, PBKDF2-HMAC-SHA256 with 600,000 iterations and a random 128-bit salt. The work factor follows the [OWASP PBKDF2 guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). It needs latency measurement on low-end phones. A forgotten passphrase cannot be recovered. Backups are independent copies. Deletion is logical and cannot guarantee forensic erasure. Enabling protection cannot erase prior plaintext remnants.

Encryption cannot protect an unlocked screen, compromised device, keyboard, malicious extension or a compromised hosting origin delivering modified code. Hosting operators can see request metadata. Use a dedicated HTTPS origin with no other apps or injected scripts. Android disables ordinary OS backups and screen captures. Review device-to-device migration and accessibility tradeoffs before distribution.

### Android passphrase accessibility

An Android 16 emulator with WebView 133 returned the complete synthetic passphrase through UI automation even though the field was marked as a password. The visible keyboard and the accessibility representation must be tested separately. In 0.9.1 [JournalWebView](../android/JournalWebView.java) delegates Android’s [virtual node provider](https://developer.android.com/reference/android/view/accessibility/AccessibilityNodeProvider) and substitutes bullets for password values, preserving UTF-16 selection offsets. Searches omit password nodes. A [parent event hook](https://developer.android.com/reference/android/view/ViewGroup#onRequestSendAccessibilityEvent(android.view.View,%20android.view.accessibility.AccessibilityEvent)) also masks current and previous text in [password records](https://developer.android.com/reference/android/view/accessibility/AccessibilityRecord#isPassword()). Android fields receive localized hints as well as their visible labels.

The screen reader can still focus and edit the fields. The number of bullets discloses length. The app relies on WebView marking password nodes and events correctly. These checks do not establish secrecy from a keyboard, privileged automation, debugging, a compromised device or a service that controls input. A reviewer should check physical devices, other WebView versions, app switching, assistive technologies, autofill and spoken feedback. No real passphrases should appear in diagnostic output.

## Reviewing a year of observations

The 0.11 calendar helps someone check which days they recorded without inferring a cycle pattern. It counts individual dates, so a period spanning New Year contributes days to each year. It includes observations made during an estimate pause. A check-in for a different symptom is labelled as a selection the person did not make. It cannot establish that the symptom was absent. No frequency or condition is inferred from gaps.

The design follows W3C guidance on [use of color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) and [minimum target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Filled and outlined circles have separate text totals. Each available date has a full date and observation label. The layout switches to fewer columns to preserve at least 24 CSS pixels per side on the tested screens. Test the density, symbols and year navigation with people using touch, keyboard and screen readers before release.

## Finding specific journal entries

Version 0.12 supports two distinct ways to find an observation. A text query can match a word in a note or part of a longer label. A structured filter checks the actual field. Someone looking for days marked Heavy can exclude Very heavy and unrelated free text. Every filter is applied to the same local date, with inclusive endpoints and no imputation. The filtered count describes recorded entries only. It cannot establish how often something occurred on unlogged days.

Formatting dates and normalizing notes on every keystroke repeated work. The app now creates searchable text only when a query needs it. It keeps this in memory with the current analysis snapshot. Record edits, language or date changes, leaving the journal and locking discard the snapshot reference. Garbage collection timing is browser-controlled. This does not guarantee immediate memory erasure. The search field opts out of autocomplete, spellcheck and autocorrection. External keyboards and operating systems can still process input.

## Daily impact · 18 December 2026

[NICE NG88, recommendations 1.1.1 and 1.2.1](https://www.nice.org.uk/guidance/ng88/chapter/recommendations) identifies quality of life as a priority when assessing heavy menstrual bleeding. The [NHS guide to heavy periods](https://www.nhs.uk/conditions/heavy-periods/) gives examples such as missing work or avoiding exercise. The [NHS guide to period pain](https://www.nhs.uk/symptoms/period-pain/) also describes interference with everyday activities. A pain score alone cannot tell someone which plans they changed.

Mahora 0.14 adds an optional question about disruptions from symptoms or bleeding. The six activity choices are a product design decision. They have no clinical weights and have not been validated as a questionnaire. People can answer independently of any flow, pain or symptom entry. Leaving the question unanswered provides no evidence about disruption. Each answered date contributes once to the denominator. Selecting multiple activities can make their counts sum to more than the number of affected days.

The view links counts to editable dates and makes no inference about the cause, severity or likelihood of future disruption. It has no effect on period forecasts. Sharing work, care and sleep details can expose routines, so the visit summary leaves this field off by default. Usability testing should check understanding of an unanswered day, a day with no disruption, and the difference between selecting insomnia as a symptom and recording disruption to sleep.

## Choosing what to show at an appointment · 20 December 2026

The [CDC guide to heavy menstrual bleeding](https://www.cdc.gov/female-blood-disorders/about/heavy-menstrual-bleeding.html) suggests recording period dates and perceived heaviness ahead of an appointment. The [NHS guide to heavy periods](https://www.nhs.uk/conditions/heavy-periods/) describes effects on work and exercise. A person may want to discuss those effects while keeping the dates they missed work or other journal details private.

Mahora 0.18 offers three levels of detail. An overview keeps the chosen range and totals. The timeline adds dates only for recorded flow and spotting. Grouping stops at a missing flow day, a switch between spotting and period flow or a range boundary. Flow intensity is counted within each group. Unspecified flow stays a separate category. A two-day group at the edge of a report may be part of a longer period. These observations cannot establish blood volume, a diagnosis or the cause of an activity change.

Daily entries are still available for reviewing specific dates. Notes require explicit selection there. Switching to either shorter format clears that choice. Neither shorter format reads note values or keeps daily detail rows in the result. A one-day overview can still identify a date, and rare combinations can be revealing. The saved file is unencrypted and independent of the app lock.

The formats are product decisions. Before release, ask people who track periods and clinicians to interpret a clipped period, distinguish unrecorded days from explicit negative answers, and identify which dates and notes each format will expose before pressing Save. Include people who use Solar Hijri dates and review the clarity of Gregorian exports with them.

## Protecting an unfinished check-in · 20 December 2026

The [W3C modal dialog guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) describes moving focus into the dialog, considering the least destructive action, and returning focus when the dialog closes. In Mahora 0.20, **Keep editing** receives focus when someone leaves a changed daily entry. Canceling deletion restores the same form. A field that was changed and then restored no longer triggers a warning. A zero score and an explicit negative check-in are real answers.

The original and requested dates are labelled separately. The review shows field names only. **Save and switch dates** waits for the write on the original date, including the first storage choice or resolving conflicting changes. A failed write keeps the original draft available. No draft is written to a new storage key, and the protection lock still clears it. Review this language with people switching between the Solar Hijri and Gregorian calendars to check that the destination is clear.

[Android’s Back guidance](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture) recommends enabling a callback with the relevant UI state. The Android wrapper registers a callback while the dialog is open and routes Back to its normal cancellation logic. On Windows, [FormClosing](https://learn.microsoft.com/en-us/dotnet/api/system.windows.forms.form.formclosing) lets the host stop an ordinary close request during an edit. On the web, [MDN’s beforeunload reference](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event) notes limits on mobile delivery and recommends attaching the listener only for pending changes. A browser, app or operating system can terminate without giving the user a choice. The confirmation cannot guarantee recovery after termination.

## Reading and editing the calendar · 20 December 2026

A 390-pixel-wide walkthrough of the earlier Calendar found the day’s actions below the bottom navigation. A dot could mean spotting, pain or a note. The revised week and month views keep the selected date, cycle link and logging buttons together. One continuous band represents consecutive period dates and an open ring represents spotting. The dashed band represents possible **start dates** only. The prediction model and exclusions are unchanged.

The week agenda omits free text. Opening a date reveals its note. A missing symptom check-in remains distinct from an answered check-in on which a specific symptom was absent from the selection. Compare the same symptom in Month and Year, especially near period boundaries. Ask users to interpret an open circle without prompting and verify that they can distinguish a missed day from a symptom-free one.

The [W3C date picker keyboard example](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/) informed the single tab stop, directional navigation, week boundaries and month jumps. This calendar is inline. Moving through dates updates the day panel. Only activating a date sets an endpoint while marking a period. The [WCAG guidance on dragging movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) informed the two independent taps and explicit previous and next buttons. Swiping is optional. No pending selection changes the journal before review and save.

For observed usability sessions, ask participants to enter a period across two months, keep a separate spotting day, correct an accidentally selected endpoint and find a day with zero pain. Repeat across Nowruz and with different week starts. Record completion, mistaken saves, time, and whether the participant interpreted the estimated start as a full period. Automated checks cannot answer those questions.

## Daily entry design · 20 December 2026

The previous 390-pixel check-in had 1,547 pixels of content in a 659-pixel scroll area. Its date field offered little context about previous entries. Reaching pain, daily impact and notes required passing a long list of symptoms. The new editor shows seven nearby dates on narrow screens and an expandable calendar. Near today, the strip uses earlier days to avoid a row of unavailable future dates. Wider screens keep a monthly history beside the editor. The heading identifies the date being edited even when browsing another month.

The section bar lets someone start with the one detail they came to record. It shows an explicit zero score or an empty symptom response as answered. A symptom search hides irrelevant choices and lists any selected items outside the results. Only the original form fields are saved. The search, calendar cursor, and section position stay in memory. Selecting a different date still uses the existing draft review.

The [W3C guidance on visible and accessible names](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) informed weekday labels and the accessible descriptions for selected counts. The [guidance on keeping focus visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) informed the spacing around the section bar, fixed actions and focus targets. Manual checks with spoken commands, screen readers and physical keyboards remain necessary.

In a first-use study, ask participants to record spotting two days ago, distinguish zero pain from a skipped score, find two symptoms in separate searches, and switch to yesterday while an unsaved note is open. Check whether they can say which day will receive the note before they save, and whether the two symptoms survive.

## Correcting period dates · 26 December 2026

The earlier editor put the duration below the calendar. On the 320 × 568 test screen it was below the visible area. The day count now stays beside the title. Choosing a past first day makes the count interactive. The short list counts from that day and disables durations extending past today. It offers no suggested default duration. The calendar retains longer ranges and separate first and last day controls.

The [W3C guidance on avoiding irreversible data changes](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) informed the design for undoing boundary changes, retaining the draft on a cancelled removal and confirming discard. Daily amounts stay keyed to their original dates. An explicit warning appears if shortening a range puts any of those unsaved amounts outside it.

The [W3C guidance on target sizes](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) informed separate checks for the seven-column calendar and the controls around it. The latter use a 44 CSS pixel target. The duration choices wrap on narrow screens. Tests include keyboard navigation with forced colors, a swipe in each reading direction and a narrow Persian layout. A participant study is still needed to check whether the day count is easy to discover and whether people can distinguish changing dates from moving amounts.

## Finding and repeating symptoms · 26 December 2026

The previous picker showed six complete choices at 320 × 568. A single filter row and a search box that opens on demand leave room for ten. The 16 labels and their order remain stable. Search results come before the removable list of choices outside the search. New journals skip the empty Recent filter.

The date and scope of a repeat matter. **Past answers** replaces a whole combination. In **Recent**, a dated button lists only the symptoms that would be added to the draft. It reads the last explicit symptom answer in the preceding seven days, using the existing reuse window. An unanswered day is skipped. A symptom-free answer stops the shortcut. This is a product choice to reduce typing, with no inference about how long a symptom lasted. Users can still select individual symptoms from the prior 30 days.

**Clear selection** leaves a question unanswered. The button explains that distinction before the tap. **No symptoms** records an explicit answer. Both actions are reversible. The source date, repeat state and search text add no fields to the saved journal.

The filter text and background now change together. During testing, fading the background alone briefly made labels hard to read. The [W3C guidance on contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) informed this check. Test with first-time users to learn whether they find search and can explain the two ways of reusing answers.

## Daily entry on smaller screens · 26 December 2026

With the same saved answers on a 320 × 568 viewport, two complete topic cards were visible before scrolling. Choosing a topic is the first decision for most single-day entries. We moved multi-day logging, reuse and view controls below the six topics in Simple view. A two-column layout places each icon beside its label and short answer. The week and save bar remain visible.

- [W3C guidance on using color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) informed the check mark for a saved answer, pencil for an edit and explicit label for a cleared answer. Zero pain and explicit negative answers still count as recorded.
- [W3C guidance on target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) informed the 44 CSS pixel target for topic and review controls. [Focus visibility guidance](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) informed the check for overlap with the fixed footer. We check the full card bounds in both reading directions.
- In Simple view, someone correcting one score can compare the saved and proposed answers on a single row. The switch to all seven answers remains visible. Undo keeps a row available for redo. The review never repeats a private note.

The visibility change is measurable in the test viewport. Watch first-time users find the secondary tools, distinguish an edit from a saved answer and recover a cleared score before drawing conclusions about usability.

## Repeating or correcting one answer · 26 December 2026

The existing multi-topic picker starts with a date and fills blank questions. That works for several answers from a known day. When someone remembers a set of symptoms but cannot recall the date, it requires trying one day at a time. It also leaves an already answered question locked. The single-question picker starts with the question and presents distinct answers in date order.

The [W3C guidance on redundant entry](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html) addresses repeated input in one process. Separate daily observations are a different case. An answer from yesterday can be convenient to select, but it does not establish how someone feels today. Mahora keeps the current draft visible, omits identical choices and requires a deliberate selection. There is no automatic carryover or suggestion of a likely symptom.

The [W3C guidance on error prevention](https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html) discusses reversibility and review. For a single correction, restoring the saved answer should still be possible after several edits. The picker shows that answer separately when it differs from the draft. People can also undo the last change or review the entry before saving. Only the five structured questions are eligible. Text and cycle changes stay on their original dates.

Test discoverability with a recurring symptom combination, an explicit day without symptoms and a correction after multiple changes. Check whether people understand that choosing a set replaces that question’s selection, that **Fill blanks** preserves existing answers and that the date in the heading is the destination. Ask participants to demonstrate how they would reverse a mistake before and after saving.

## Revisiting an entry from Calendar or Journal · 24 December 2026

Someone looking for a past episode might remember a symptom but have only a rough idea of the date. Journal already supported filtering by that symptom. Opening Calendar from the navigation bar discarded the search and selected today. The new calendar button beside a result carries the search into the selected day. The rest of the row still opens the editor directly.

The [W3C guidance on keeping keyboard focus visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) is especially relevant to a list with sticky filters and a bottom navigation bar. The return action loads enough rows for the selected match and brings the row into view. If an edit removes the match, the user can continue from a neighboring result. A phone layout test also caught the new controls pushing the primary actions below the bottom navigation. The ordinary day panel now places those actions first.

Following the [W3C guidance on use of color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), a circular outline distinguishes matches from the rounded rectangle for the selected day. The key and accessible date labels identify the outline. The arrows always mean earlier and later dates. The count follows the chosen list order. Calendar displays neither the search phrase nor a list of matching notes in the navigation controls. The selected day's details can still include its note.

For usability testing, ask participants to find a symptom across two months, correct one answer and return to the list. Observe whether they can distinguish the edit and calendar targets, understand the ring when a date also has flow and find their place after changing a filter match. Repeat with the Persian calendar and a screen reader.

## Choosing what appears on Today · 24 December 2026

The previous first visit put pain inside Quick log. After saving a first entry, pain moved beside symptoms. Someone who came to record pain had to find the same control twice. Keeping Mood, Symptoms and Pain in the same place from the start removes that change without adding another row or a setup questionnaire.

The [W3C checkbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/) describes independent choices, accessible labels and Space to toggle the focused control. The [WAI form grouping tutorial](https://www.w3.org/WAI/tutorials/forms/grouping/) explains how a group label gives context. Mahora uses six native checkboxes inside a named group. Each label includes the whole tile. A check mark and a live count supplement the color change. Presets update the draft so someone can try a layout before saving it.

The period card always stays visible. Unselected topics remain in Quick log. A custom layout suppresses the collapsed preview so the answers someone moved away stay out of that row. The same choices lead the Simple topic picker, while guided questions retain their sequence. Hiding a shortcut neither removes an answer nor protects a journal from access.

In a first-use study, ask participants to record pain without entering period dates, then set up a period-only view and find Notes again. Observe whether people find customization through Settings or Quick log and whether they expect their old entries to change. Automated tests cannot establish discoverability.

## Understanding recent cycles · 24 December 2026

The previous overview showed a typical length after a single completed interval and a dash before that. A person looking for the latest length had to find the newest completed row and distinguish it from the ongoing cycle. The overview now labels one completed interval explicitly and introduces a typical length only when there are at least two. This is a presentation choice. The estimate calculation is unchanged.

The [NHS explanation of the menstrual cycle](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/) describes a cycle from the first day of one period through the day before the next. The chart uses Mahora’s existing logged boundaries and excludes the open interval and intervals across a tracking break. A missing start can make a logged interval longer. The difference is descriptive and has no clinical classification. An interval can still be inspected when estimates are turned off or withheld.

Following [W3C guidance on complex charts](https://www.w3.org/WAI/tutorials/images/complex/), each bar shows a number and start date. Selecting it provides the full date range and a written comparison. Arrow keys follow the visual direction. The complete period table is available directly below. The screen does not rely on bar color to show which interval is selected.

Symptom and impact previews reuse the chart calculations. For example, two days with symptoms, one explicit symptom-free day and four unanswered days give two of three check-ins. A day with several activities counts once toward disruption. The first comparison offers an available measure from the displayed windows, including zero pain and explicit empty lists. No journal text is needed.

In a usability session, ask participants to find the last completed length, distinguish it from tomorrow’s possible start date and identify the denominator of a symptom count. Test the same tasks with only one logged start and after restarting tracking.

## Checking an earlier answer while logging · 24 December 2026

The Simple view showed a dot for a saved day, even when the person had already chosen a specific topic. Checking a pain score meant opening that day. Continuing to the following day after an edit required opening Review, choosing the next day and saving. The guided editor already knew how to show saved scores and continue after one answer. We brought those controls into Simple when a topic is open. The original picker stays uncluttered, and a topic with no history nearby keeps the ordinary date markers.

The calendar shows the last saved value while the answer controls show the draft. A saved zero and a missing answer have distinct marks. A single changed answer can be saved while moving to the next date. Switching days never copies it. In a usability session, ask someone to change an earlier score of six to five and explain the two numbers before saving, then find yesterday’s zero.

The [W3C guidance on redundant entry](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html) describes offering earlier information for selection within a process. Daily observations can change, so we treated this as a design reference. Reusing an earlier day is optional. In a synthetic example with eight eligible answers, one selection replaces eight individual taps when every answer still applies. The two dates are shown together, choices start unchecked, changing the source clears them and a review is required. Saved fields and existing draft answers stay protected. We should test whether people notice a changed observation and deselect it during review.

The [W3C guidance on text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) informed a second change. The enabled button label switched to white before the pale disabled background finished animating. In the entry and past-answer dialogs, those colors now change together.

## Navigating without losing your place · 24 December 2026

On a 390-pixel phone layout the header icons had 36 × 36 pixel tap areas. The Calendar Today button was 32 pixels high. Selecting Calendar twice could erase a marked period range and the amounts chosen for individual days. These were especially costly mistakes because they required reconstructing several choices.

We used the [W3C guidance on enhanced target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) to set a 44 × 44 CSS pixel goal for frequently used controls, including the header tools, calendar navigation and editor close button. The icons stay compact within those areas. Seven-column date grids on small phones still have narrower cells. The [W3C guidance on keeping keyboard focus visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html) informed the scroll clearance above the mobile navigation and below the desktop header. On short desktop windows the header scrolls out of the way.

Reselecting a page returns to its heading and preserves work in progress. Leaving Calendar through another tab asks for confirmation only after a date has been marked. The first focused action keeps the selection. The prompt omits the dates, amounts and journal text. Left and Right follow the visual order of the tabs in each language.

For a usability study, ask someone to mark dates across a month boundary, add two different amounts, open another tab by accident and continue. Check whether they can find the original dates and explain what has been saved. Repeat on a small phone and with a keyboard and screen reader.

## Finding a logged day · 23 December 2026

The earlier Daily impact chart sent people to a filtered journal whenever they selected a count. A date check could expose notes alongside the relevant activity and required navigating back to the chart. The earlier Cycle details view put flow, mood, pain, symptoms and affected activities in one paragraph below the grid. Looking for a specific answer in a long cycle meant paging through consecutive days.

The [W3C disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) describes how a control communicates which content is open and supports keyboard activation. The [W3C button guidance](https://www.w3.org/WAI/ARIA/apg/patterns/button/) describes how focus follows the action when a button changes context. These informed the expandable activity rows, the pressed state of the cycle view selector and keyboard focus on the selected day after returning from a date list.

Daily impact now shows the actual date range, the number of answered days, both disruption totals and up to three affected activities. Each count can reveal its dates in place. A date opens the impact editor. Full entries are still available through View in Journal. Unanswered days contribute to neither total. Activity bars use all days with an impact check-in as their denominator, and one day can contribute to multiple activities.

The cycle grid remains the default. The answer for the selected measure is shown first, and other structured answers are available separately. Logged dates searches the whole cycle for the chosen measure, including explicit zero or empty answers. Selecting a result returns to the corresponding grid page and focuses the exact day. Both lists show at most five dates at once, newest first. Neither list includes notes or reasons for pausing tracking.

For a moderated check, ask people to find an older zero pain score, distinguish a missing answer from a day without disruption, correct a day affecting sleep and find the full journal entry. Repeat with a cycle longer than 35 days and with a screen reader. The [automated walkthrough](verification.md#daily-impact-and-cycle-details--0500) does not measure comprehension.

## Reading symptom patterns and comparing cycles · 23 December 2026

The [GOV.UK Design System guidance on details](https://design-system.service.gov.uk/components/details/) recommends keeping essential information visible while letting people request supporting detail. [W3C guidance on complex charts](https://www.w3.org/WAI/tutorials/images/complex/) calls for a concise overview and access to the underlying values. [W3C guidance on colour](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html) informed the use of distinct shapes and text alongside colour.

The earlier symptom chart grouped the marks in each column by their counts. That made a position look like a specific day even when its actual date differed. The new view puts the latest week first, with one mark for each date in reading order. A solid dot, ring and dash separate a match, another check-in and an unanswered day. Opening a week shows all seven dates, including days that can be filled in. The symptom frequency list also works as a shortcut to a filtered view.

The old cycle comparison initially showed 42 editable day buttons for six complete cycles. The two summary rows now show the selected metric, the result and the coverage together. The bars use the share of answered days with a match, or the mean pain score divided by ten. No answers produce a text label without a bar. A recorded zero remains part of the mean. Opening a row shows dates, the day key and editing controls. The short-cycle overlap warning remains visible even when the grid is closed.

The [layout checks](verification.md#symptom-patterns-and-cycle-comparisons--0490) use synthetic journals. In a moderated walkthrough, ask readers to distinguish an omitted day from an explicit symptom-free check-in, correct a date and interpret two rows with different amounts of missing data. Include people using a screen reader and both reading directions.

## Understanding the next start · 23 December 2026

The [NHS menstrual cycle guide](https://www.nhs.uk/conditions/periods/fertility-in-the-menstrual-cycle/) counts a cycle from the first day of a period through the day before the next period. The [Apple Cycle Tracking guide](https://support.apple.com/en-us/120356) describes how earlier period records inform predictions and distinguishes predictions from recorded days. These sources informed the language and display. They do not validate Mahora’s estimation method.

The earlier Today screen required opening the general guide to check an estimate. The review showed historical results alongside the current dates. A person looking for the next possible start had to distinguish a future range from past scores. In this release Today, Insights and a selected estimated day in Calendar open the same review. Every date in the range has the same dashed outline. A solid ring identifies today when relevant. The dates open Calendar without writing an entry. The review identifies the number of cycles used or the usual length setting and keeps the possibility of an earlier or later start in view.

The calculation and historical comparisons open separately. The comparison is computed only on request, and the score is accompanied by a reminder that it cannot predict the next start. The calculation itself, eligibility thresholds, restart boundaries and saved records are unchanged. Missing history, a passed range, variable lengths and a logged period too close to the estimated range have separate messages. A person who has already logged one new start after restarting is asked for one more.

For moderated testing, ask participants to find the next possible dates, explain what a dashed day means, check a previous start and describe what happens if a period starts outside the range. Include a year boundary and a restart in both calendar systems. The [layout comparison](verification.md#next-period-estimates--0480) measures presentation and interaction, not comprehension or prediction accuracy.

## Preparing a visit summary · 23 December 2026

The previous setup displayed two date fields and four shortcuts even when the default 90 days covered the appointment. On a 390 × 844 phone, the mood and personal notes options sat below the initial viewport. Checking Personal notes included every note in the range. The formatted preview could show Solar Hijri dates while the file used Gregorian dates.

The new setup shows the actual date range in a single expandable row. The three formats are visible together, with an explanation for the selected one. Daily entries remains the default. Six category choices fit in the initial phone view. The shorter formats exclude notes. On short screens the format controls keep their labels and omit their icons.

Opening Personal notes reveals dated excerpts with nothing preselected. This adds a choice for people who want all notes but allows someone to share a single observation without disclosing unrelated text. Editing preserves that selection for the same dates. Changing the range or leaving Daily entries clears it. Notes can mention subjects that were excluded elsewhere in the report. The preview shows the number of included notes, and View file text uses the same text as the save action. The unencrypted-file warning stays with the save button.

For a moderated study, ask participants to prepare a summary without dates of individual entries, include one specific note in a daily report, remove it and explain what will be saved. Include people using both calendars and ask which date system they expect the recipient to see. Observe whether they can find custom dates and whether they recognize that a saved copy remains outside the app lock. The [automated results](verification.md#visit-summary-and-file-preview--0470) cover layout, redaction and export behavior.

## Checking and restoring a backup · 23 December 2026

The previous review placed **Restore backup** in the fixed footer immediately after checking a file. On a 390 × 844 phone the replacement field was partly below the fold. A person checking whether a new backup was readable had to choose Cancel after seeing a successful verification message.

The new flow starts with a file picker, asks for the backup passphrase after a file passes the size check, and ends verification with a date range, day count and **Done**. Import and full restore each open their own review. The extra step for full restore keeps the action that replaces a journal off the verification screen. The confirmation resets on Back. The date comparison lists up to eight dates at a time and excludes the answers themselves. A changed date may include a detail that will be lost on full replacement. People who want to keep individual answers can use selective import instead.

The import picker now puts the active month and difference filters on one line when collapsed. New answers take one compact row when space permits. Conflicting answers still show both versions. People can return to the verified file, check the full restore counts, then resume the earlier selection. Closing the review discards it. See [measurements and checks](verification.md#backup-and-transfer--0460).

For a moderated study, ask participants to check a backup without changing the journal, identify a day that would disappear, and bring over a pain score while retaining a different note. Ask which passphrase they expect to use after each option and what happens to a local reminder. Observe whether participants find Filters and understand that Select all missing can bring back previously deleted answers across multiple pages.

## Check-in reminders · 23 December 2026

The previous dialog asked people to read a daily schedule, a sample alert, delivery limitations and storage details before they had decided to turn reminders on. In an offline 390 × 844 phone layout those controls took up 603 pixels with reminders off. The new off state has a switch and a close button. Turning it on reveals the time, a collapsed Repeat row and an example of what others could see on the screen. The short delivery hint stays visible. Privacy & delivery contains the longer explanation.

The weekday order follows the journal’s week setting. The schedule uses the device’s local time, independent of the calendar used to display the date. Someone can review the next scheduled day before saving or granting permission. A check mark distinguishes selected weekdays without relying on color. The saved schedule stays separate from medical records. This means the app can remind someone after they have logged, even on a locked journal.

For an observed study, ask participants to schedule just two days, explain what someone else could see on the lock screen, and turn alerts off. Check whether people can predict what happens after closing the app or declining permission, and whether they recognize that the dot means a schedule is saved. The [automated checks](verification.md#check-in-reminders--0450) measure layout and behavior. They cannot establish whether people interpret those cues correctly.

## Returning to Today · 23 December 2026

The [first-use work](#first-date-and-first-save--23-december-2026) focused on an empty journal. With a saved entry, the previous dashboard still offered five faces and showed every symptom as a separate tag. A synthetic example with twelve symptoms pushed View month below the phone viewport. Pain was inside Quick log even when the score was already recorded.

Today now asks for mood until the first answer, then shows the saved face and a Change mood control. The symptoms and pain buttons open their respective topics. A symptom count keeps individual names off the dashboard. The compact Quick log preview also omits note text, the reason for a cycle change and the names of disrupted activities. It still reveals that an answer exists and can include flow intensity. The screen cover and passphrase lock remain relevant on shared devices.

The default dashboard shows fewer actions once someone has saved a mood. Changing an existing mood or finding Edit period days now takes an extra selection. Opening Quick log or the calendar brings the expanded controls above the mobile navigation when space permits. [Verification](verification.md#returning-to-today--0440) covers dimensions and correctness.

For a moderated study, ask returning users to correct a mood, verify whether a pain score of zero was saved, review symptoms, update a period range and find their note. Observe whether people understand what the symptom count opens and can locate Edit period days within View month. Include both languages, narrow screens and keyboard navigation. The automated checks cannot answer those usability questions.

## First date and first save · 23 December 2026

The [first-use review](#simpler-first-use--22-december-2026) favored teaching a feature as it becomes relevant. On an empty journal the earlier Today card led to the same calendar for every start date. Someone whose period had just started saw two endpoints, an empty legend, disabled shortcuts, optional flow amounts, manual dates and a cycle length field. The first save then asked for a storage decision without showing the chosen date.

Today and Yesterday now lead directly to a preview. Both select exactly one day of unspecified period flow. Yesterday leaves today unanswered. Pick dates still opens the calendar, including options to select a range, add amounts, enter dates manually and record past periods. No period is required to begin with a mood, symptom or note. Existing journals retain their standard controls, including when a user has erased the last entry with Undo.

The first save shows the date, a continuous range or a count for separate dates. It omits free text, mood, pain, symptom names and other detailed answers. The unencrypted option takes a separate action to reveal its warning and confirmation. A user who goes back without confirming has saved no health record. The language and calendar preferences can already be on the device.

For moderated testing, ask participants to log a start yesterday while leaving today blank, record an earlier period across a month boundary and make a first symptom entry with no period. Check whether people can describe what was saved, recognize the privacy choice, find their own backup and correct a date. Include readers who use Solar Hijri dates and screen readers. [Automated measurements](verification.md#first-date-and-first-save--0430) cover layout and behavior. Comprehension still needs observation.

## Checking journal privacy · 23 December 2026

The [earlier design review](#simpler-first-use--22-december-2026) raised a practical question for Settings. Which information does someone need before they open a control? An unlocked journal can look the same whether it is encrypted or stored in plain text. A cover also looks private even though anyone can dismiss it. The first screen now states the journal’s protection status and summarizes what happens when the user leaves. For an unencrypted journal it explains who can read the entries and offers a direct way to add a passphrase.

On a 390 × 844 phone viewport, the old form placed screen privacy below the first visible area in both languages. Moving the cycle fields and backup actions into labeled groups kept all the main destinations visible. A compact summary gives the active calendar and first weekday. The protection controls and erase action are separate. People changing a date preference can visit screen privacy or storage and return to the same draft. A lock still clears unsaved settings.

The [layout checks](verification.md#checking-journal-privacy--0420) measure visibility. They cannot establish that the wording makes sense to a first-time user. For a moderated test, use fictional entries and ask people to check whether another person can read the journal after switching apps, require the passphrase on return, and find the backup check without replacing the journal. Ask them to change the first weekday midway through the exercise and identify which changes were saved. Include Persian readers and people using a screen reader.

## Finding an older entry · 22 December 2026

The Journal already kept the query, order and number of loaded rows after an edit. A person who remembered the month of an earlier symptom could use a custom date range, type part of the date or page through 30 entries at a time. A month picker offers a shorter route when the day or the wording of a note is uncertain.

The picker counts matching dates across all months. This lets someone filter for a symptom and move directly between the months when it was recorded. A dash means no matching entries. It says nothing about whether symptoms occurred on unrecorded days. The picker omits personal note text and individual observations. A selected month displays every matching day together. The original list still loads in batches.

In the list, flow, mood and pain are grouped with labeled readings. Symptoms and daily impact have separate lines. Desktop layouts can place the note preview alongside these details. The preview remains visible in the unlocked Journal, so the existing screen cover and lock remain important on shared devices.

For first-use testing, ask participants to find a symptom they recall logging in a specific month, review a day, correct it and return to all matching months. Check whether they can tell which restrictions survive **All months** and **Reset search**. Include a search across Nowruz and a case where an edit removes the last result in a month.

## Choosing an insight · 22 December 2026

The next walkthrough covered Today, Calendar, Insights and Journal with empty and populated profiles. A long journal was mostly a list of entries with search and filtering at the top. On Insights, someone looking for how symptoms affected sleep had to pass period history, a cycle comparison and a weekly symptom chart. The number of controls increased with the amount of recorded data.

The revised page starts with typical cycle length, the most recent start and the same estimate or explanation as before. Period history opens the dates, cycle lengths and editing links. The three chart choices describe what each view can answer. Only the chosen chart loads, with the other two available below it. The chart filters survive switching between views during the session. Leaving Insights returns the next visit to the overview. The user can reach cycle changes, visit summaries and care information without opening any chart.

With an empty journal the first design pass added about 165 CSS pixels to the phone page. Keeping the existing Explore charts disclosure for that case brought the page below its previous height. [Measurements and verification](verification.md#choosing-an-insight--0400) cover both cases.

In first-use studies, ask people to find last month's period, check how often symptoms disrupted sleep, and review a specific day of a completed cycle. Check whether people discover the history control, understand the chart descriptions and know how to return. Watch for confusion between days without a check-in and explicit symptom-free days.

## Adding a second answer · 22 December 2026

The 0.38.0 walkthrough exposed a cost of showing one topic at a time. After choosing a pain score, someone adding symptoms had to return to the six topics and find Symptoms again. In 0.39.0 the first question stays uncluttered. After an answer, the five other topics appear below it. A check mark identifies topics already answered, including an explicit zero or “No symptoms”. Saving a single answer requires no extra step.

The original eleven scores fit on one line by shrinking the controls to about 25 × 42 CSS pixels on a 320-pixel phone. We gave zero its own “No pain” button on narrow screens and arranged 1–5 and 6–10 in two rows. A reserved space for the selected score keeps the grid stationary. Short landscape windows use a more compact arrangement so the end of the scale stays above Save.

Each structured topic has one reversible choice while editing. Going to Symptoms and back preserves the last Pain correction. Free text and changes to cycle history stay outside this shortcut. Existing cycle changes remain visible when opening Notes, and the optional selector stays folded for a new note. The topic summary counts these together, while Review still lets someone check them separately.

These are design hypotheses based on a walkthrough. In the next first-use sessions, ask participants to record no pain, add two symptoms, correct one, and save. Observe whether they mistake a check mark for a requirement, notice Undo, and distinguish zero from an unanswered question. Separately check whether they can find cycle changes from Notes without prompting.

## Simpler first use · 22 December 2026

I reviewed the published workflows and design guidance below, then walked through the 0.37.0 and 0.38.0 builds in isolated browser profiles. The comparisons describe documented interactions. They do not establish which design is easiest for Mahora users.

| Published example | Observation | Decision for Mahora |
|---|---|---|
| [Apple Health](https://support.apple.com/en-euro/guide/iphone/iph51a822b18/ios) | A weekly timeline leads into category-specific entry. A calendar handles several period days. | Keep day selection visible. Offer a topic before showing its controls. Preserve the month and multi-day entry paths. |
| [Clue](https://support.helloclue.com/hc/en-us/articles/214434586-How-do-I-add-delete-or-rearrange-my-tracking-categories) | People choose which categories appear and change their order. | Remember the chosen editor view locally. Avoid asking a new user to configure categories before logging. |
| [Flo](https://help.flo.health/hc/en-us/articles/4406826542740-Logging-your-symptoms) | A home action opens logging. People can choose several symptoms and review previous dates. | Keep a direct symptom action on Today. Allow combining categories before saving. |
| [Luna Luna, Japan](https://sp.lnln.jp/knowledge/record_luna) | Guidance covers both period dates and optional changes people may want to look up later. | Keep a prominent period action and a separate route for a symptom or note without a period. |
| [UNICEF Oky, Indonesia and Mongolia](https://www.unicef.org/innovation/stories/oky-trailblazing-girl-centered-tech) | More than 400 girls participated in the design process across two markets. | Test comprehension with people in each language. Translated labels and automated layout checks alone cannot validate usability. |

[W3C cognitive accessibility guidance](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o5p03-manageable-quantity/) recommends limiting irrelevant choices. The [GOV.UK details guidance](https://design-system.service.gov.uk/components/details/) warns against hiding content most people need. The [US Web Design System](https://designsystem.digital.gov/patterns/complete-a-complex-form/progress-easily/) describes progressive disclosure for complex forms. [Apple’s onboarding guidance](https://developer.apple.com/design/human-interface-guidelines/onboarding) favors learning during the task. The [NHS design principles](https://service-manual.nhs.uk/design-system/design-principles) emphasize inclusion and real user needs.

These sources informed a design trade-off. Simple view adds a topic tap for someone who already knows which field they want. It removes the need to scroll past unrelated inputs. Frequent loggers can keep the full form, use the guided view, or start with a shortcut. The preference stores only the view name. No health data is used to infer which options to hide.

### Walkthrough and changes

| Surface | Friction observed | Change |
|---|---|---|
| Today | Two prominent actions competed with a repeated month, duplicate check-in link and four quick rows. | Emphasize Log period, retain Log entry, mood and symptoms, and expand the month and quick rows on demand. Keep Hide screen and Lock directly accessible. |
| Log entry | Date controls, view choices, jumps and the first two questions all appeared at once. | Start with six topics. Show one chosen section, preserve other answers and show brief summaries on return. A note is represented only by its presence. |
| Calendar | Empty dates offered two primary paths plus four individual shortcuts. | Keep both date-specific actions visible. Group the four shortcuts in Quick log. Preserve week, month, year and all layers. |
| Insights | Empty charts repeated messages about missing data. The estimation method appeared twice. | Keep period history, changes, visit summary and care guidance available. Put empty analyses in Explore charts. The information button and footer open the method. |
| Journal | Two Log entry buttons on the empty page did the same thing. | Keep one in the empty state. A populated journal keeps the header action. |
| Settings and first save | Privacy and data loss choices have consequences. | Keep protection, export, erasure, date preferences and the first-save decision explicit. |

### Validation still needed

Test a first period, a symptom-only day, a saved zero pain score, a switch to an earlier date and recovery of a previously entered note. Observe success without coaching, wrong-date saves, backtracking and time to first correct save. Compare Simple and All sections with first-time and frequent loggers in both languages. Specifically check whether users find cycle changes, saved-answer review and the collapsed month. Include a small Android handset, a screen reader and enlarged text. Record task outcomes with synthetic entries only.

## Recording interrupted activities across a week · 22 December 2026

I tried entering interrupted sleep for two dates in the 0.36.0 phone layout with synthetic records. The weekly editor offered mood, pain and symptoms. The daily editor asked how to handle the first draft as soon as I picked another date. This extra step came up even when the only thing I wanted to record was sleep on both days.

The new Impact tab uses the six activity choices from the daily editor. The dates stay in view when scrolling. The number under each date counts activities affected that day. It does not measure severity. A person can record symptoms and still choose **No disruption**, or leave the question unanswered. The two lists have separate locks and separate histories for restoring choices. The weekly view reads only the counts of previously saved activities.

This was an internal walkthrough. In a user study, ask people to record interrupted sleep on two days, an unaffected day and a day they cannot remember. Check whether people distinguish a dash from zero, understand why a column is locked and can correct the right day from review. Include small screens and right-to-left calendar navigation.

## Tracking the same symptom on several dates · 22 December 2026

I tried to record cramps on two dates in the 0.35.0 phone layout. The weekly view covered mood and pain. In the daily editor, choosing the second date opened the unsaved-changes prompt. Each day required a separate decision and a return to the symptom list. This was an internal walkthrough with synthetic records.

The weekly Symptoms tab groups dates by symptom. A search for “tired” finds Fatigue, and the same row lets someone mark the dates they remember. Each column has its own answers and count. The date headings stay visible when the list scrolls. A day with a recorded symptom answer shows locks and its count. The weekly view reads only the count of previously saved symptoms. Review lists the names of newly selected symptoms for each day.

Removing the last symptom leaves that date unanswered. Selecting **No symptoms** records an explicit zero. Tapping that option again before selecting anything else for the day restores the replaced choices. Earlier versions of the layout placed the restoration hint above the buttons, which displaced the control for the second tap. It now sits below the row.

In a usability session, ask participants to mark cramps on two dates, add fatigue on just one, record a symptom-free day and leave another blank. Check whether they can correct the middle date from review and explain which days are already saved. Repeat on a physical phone using large text and a screen reader. A day count summarizes observations and gives no indication of symptom severity.

## Recording mood and pain for several days · 21 December 2026

In a 390 × 844 phone walkthrough I chose a mood and a pain score on December 16, then tapped December 17. Mahora 0.34.0 asked me to save, move or discard the first day’s draft before entering the second day. I could review one day at a time. This was an internal walkthrough with synthetic records.

The optional weekly check-in gives each date two independent answers. Mood and pain both have short, fixed scales and a single value per date. A face and a number fit in the day strip. A dash marks an unanswered question. The panel starts on the first day with room to add an answer. It never carries a response to the next day. Leaving a date blank is allowed. Existing answers are read-only here, including an explicit pain score of zero. The review shows only additions and links each row back to its date. One save and one undo cover the reviewed group.

For usability testing, ask participants to record three nonconsecutive days, skip an uncertain score and correct the middle date before saving. Check whether people distinguish a blank from zero and saved values from draft values. Ask whether they can find earlier weeks and understand what locking clears. Repeat on a small Android phone and with a screen reader. The seven-day window is a navigation choice and carries no clinical interpretation.

## Correcting the date of an unsaved entry · 21 December 2026

I entered flow and mood in a 390 × 844 phone layout and then chose yesterday. The 0.33.0 prompt let me save on the original day, discard my work or keep editing. Recording those answers on yesterday meant entering both again. This was a walkthrough using synthetic data.

The revised prompt pairs the destination date with **Move draft here**. The separate save button names the original date. Tapping the date alone still changes no answers. The destination opens in the editor with its own saved answers plus the new ones. The first edit ends the immediate Undo option. Saving remains a separate decision.

Only newly entered sections qualify. The move is blocked as a whole if it would replace an existing answer, split changes between days or carry a change to the cycle timeline. A recorded zero and an explicitly empty symptom or activity list count as answers. An overlap message identifies only the section names. A newly typed note can move at the user’s request, while the prompt never shows the text. A new journal version from another window invalidates the move.

In a usability session, ask participants to record two details before revealing that the intended date was yesterday. Check whether they can correct the date unaided, distinguish moving from saving, explain what happens to existing answers and recover after an accidental move. Repeat with an overlapping section and with a screen reader.

## Looking back while logging a day · 21 December 2026

I tried looking up the previous week’s pain scores from a 390 × 844 phone layout with synthetic answers. In Chrome’s touch emulation a horizontal swipe across the seven dates took the tab back to its previous page. The strip had no previous-week button. The month view was the only way to compare earlier scores without selecting another date.

The editor now supports swiping across the dates and paging with arrows. The heading identifies the entry being edited, while the range above the seven days identifies the week on screen. **Back to entry** returns to the original week without opening another record. An early layout repeated the edit date in the heading, return control and direct date field. Putting the field inside **Month** on phones freed space for the question. A date tap still goes through the unsaved-changes review.

This was a development walkthrough. A usability study should ask people to check a past score, return to today’s draft and then correct a different date. Check whether people know which record they are changing, can find the direct date field and can do these tasks with a screen reader. Test gestures on physical phones, including near Android’s system back gesture area.

## Correcting period dates in Calendar · 21 December 2026

In a 390 × 844 walkthrough of 0.31.0, selecting December 16 and 20 highlighted five days. Tapping December 21 replaced the range with just that day. Flow by day was available in Log period, yet someone starting in Calendar had to leave the selection to use it.

The first two taps still work in either order. Later taps move the nearer boundary, with the last day winning an exact tie. Both date controls offer an explicit choice, and Reset starts over. Amounts follow dates across adjustments. The calendar previews the draft and keeps a spotting marker visible for the replacement review. Only the dates in the final selection are eligible for saving.

The first prototype scrolled the heading off a 320 × 568 phone after one tap. The revised interaction keeps the month and date grid in reach for the second tap. In usability testing, ask participants to extend a range across a month, correct the first day, revise an amount, then predict what happens to a day outside the range. Observe whether people understand the midpoint rule and notice that applying the amounts still requires saving.

## Following a question across dates · 21 December 2026

In a 390 × 844 walkthrough of 0.30.0, choosing Pain in Step by step and selecting a different date reopened Flow. Both days with recorded flow had the same mark, even though one had a pain score of zero and the other had a score of four. Checking which dates needed attention required opening each one and returning to Pain.

The guided calendar now shows the saved answer to the current question and keeps the question open after a date change. Zero and an explicit empty list remain visible. Missing answers get a dash. Notes get a check without an excerpt, and the calendar omits individual symptoms, activity names and cycle changes. The ordinary editor retains its period and entry marks.

The dated save shortcut appears only for one changed, answered question on a past date. It uses the existing save path and never fills in the following day. This design still needs a usability study. Ask participants to find a missing score between two recorded days, enter zero, and correct the next day. Check whether they can distinguish the saved value above from their unsaved selection below, tell which date will open and predict which answers will change.

## Recording flow across several days · 21 December 2026

In a phone-sized walkthrough of 0.29.0, entering a five-day period took two date selections. Recording how the amount changed meant reopening individual dates. Someone who remembered only the first two days still had to navigate back to find them. This is an observation from a synthetic task. We have yet to test the design with people who track their periods.

Flow by day is optional. It shows up to seven dated rows at once and uses the same four amounts as the daily log. An unanswered row records a period day with an unknown amount. No amount is inferred from a neighboring day. Changing the start date keeps each answer on its original date, and the review flags replacements of saved amounts or spotting. The daily log remains the place to record spotting separately.

In a usability session, ask someone to enter a period across a month boundary, leave one amount unknown, then correct the first day. Ask which amounts will be saved, whether the unanswered day counts and when the journal changes. Compare time, wrong-date edits and unexpected overwrites with the earlier daily workflow.

## Interrupted daily entries · 21 December 2026

The previous build preserved an entry under the screen cover but lost it when the session locked. On a shared device, leaving the screen covered for longer also extended the time anyone could uncover it. The new design keeps the existing inactivity deadline. A person using a passphrase may explicitly pause a single entry or enable recovery after locking. The latter is off by default.

The 30-minute window is a product choice to test. The locked window retains a single encrypted draft in memory. Persisting draft contents would require additional decisions about retention, deletion, transfers, and stale records across devices. The present design deliberately gives up crash recovery. Closing the window or changing the saved journal elsewhere invalidates the paused entry. On successful unlock, the prompt names the date and changed sections, without showing answers. Nothing is written until the person saves.

In a usability session, interrupt an entry during a phone call. Ask participants to explain the differences between covering the screen, pausing and saving. Repeat across midnight and on a shared device. Check whether people expect their work to survive closing the window and whether the section names reveal more than they want. Independent security review and physical-device process termination tests remain open.

## Repeated observations · 21 December 2026

In a small-screen walkthrough, recording the same pain level, cramps and disrupted sleep on two days meant finding each answer twice. The recent symptom filter shortened one list. It did not cover pain or activity. The new optional picker uses a seven-day lookback from the day being edited, including when someone is filling in a missed day. Seven days is a design choice to keep the source dates visible in one row. It has no clinical meaning.

The risk is carrying an observation forward after it has changed. Each choice starts unchecked. The user can choose individual symptoms and activities. Changing the source day clears those temporary choices. A saved answer, an answer already in the draft and a deliberately cleared saved section are protected. The picker excludes free text and cycle changes. Choosing **Review draft** shows the destination entry and enables per-section undo before saving.

In a usability session, ask participants to record two of yesterday’s three symptoms, a new pain score and a different flow. Check whether they can identify the source date, destination date and what has actually been saved. Compare time and mistaken answers with direct entry. Include backfilling across a month boundary, an explicit zero and a shared screen. This workflow has not yet been evaluated with participants.

## Choosing the days of a period · 21 December 2026

The dashboard still opened two date fields even after Calendar and Log entry gained inline calendars. To record a period that crossed a month boundary, someone had to remember the first date while setting the second. The new form keeps both dates visible above one calendar. A tap can stand alone as one observed day. A second tap sets a range, with earlier and later dates put in order. **Through today** always requires a deliberate choice. A usual cycle length never supplies an end date.

The colored band represents the draft. Separate marks show previously saved flow and spotting. Review still checks for adjacent periods, replacement of spotting and removal of flow intensity. The same form supports direct date entry and uses the selected calendar and first weekday.

For usability testing, ask participants to record just yesterday, then a period crossing New Year, and finally to shorten a saved period without removing a note. Ask which days have already been saved and what will change. Repeat with a Persian calendar, a keyboard and a small touch screen. Automated checks cannot establish whether the two kinds of marks are clear to participants.

## Logging across midnight · 20 December 2026

With the browser set to Tehran time, a 0.25.0 editor opened on 31 December still said Today after a simulated change to 1 January. A separate dashboard test saved a mood on 31 December when the tap arrived on 1 January before the next date check. The stored day keys were correct for the dates the app had retained, but the labels were stale.

The editor now separates the day being edited from the current local day. The date strip, limits, labels and review options can change without rebuilding the draft. The user can save the original or explicitly switch dates. A dashboard mood tap that arrives on a stale screen refreshes the display and requires a second tap. This prevents a tap intended to clear yesterday’s mood from recording it for today.

When testing with participants, interrupt a late-night check-in and return on the next day. Ask which date will receive the edits and how to start a new day without losing the previous one. Repeat with a time zone change that moves the local date backward. Include the screen cover and the normal inactivity timeout in these sessions.

## Looking up symptoms · 20 December 2026

The original symptom list had 16 choices. A person logging several symptoms could narrow the list, but had to clear or change the search to remove a selection outside the results. The new picker offers direct removal, a view of current choices and an optional view of recently logged symptoms. Common search terms lead to existing labels. The person still chooses which label applies.

The recent view reads the 30 days before the edited date. This is a fixed browsing shortcut, independent of cycle length. Looking forward from an older entry could suggest a symptom that first appeared later. The order stays consistent across views, and opening Recent never selects an answer. Removing the last selection leaves the question unanswered. An explicit “No symptoms” answer is stored separately and can replace several choices, so the draft offers a way to restore those choices.

In usability sessions, ask participants to record two recurring symptoms and a new one, remove a hidden choice while searching, and correct an accidental “No symptoms” response. Ask which day the recent symptoms refer to and what they expect will be saved. Check if the feature influences symptom reporting or makes participants overlook unfamiliar options. Use both languages and include a small screen with an on-screen keyboard.

## Choosing the entry layout · 20 December 2026

The full editor makes it easy to scan several answers together. A long form can also take attention away from the single question someone wants to answer. The optional guided view shows one of six sections at a time, with larger flow and pain targets on phones. The section bar stays available for jumping ahead. The step number shows position, while the count beside Review reports actual answers. A skipped question remains unrecorded.

To compare the two layouts, alternate which one each participant uses first. Ask them to enter only a mood, then record a day with no symptoms and zero pain, leave flow unanswered, correct one value and save. Repeat with the other layout on a different date. Record time, wrong-day saves, unwanted answers, attempts to return to a skipped question and whether people notice that a draft is still unsaved. Run the same tasks in Persian with the Solar Hijri calendar. The choice of default remains a design hypothesis until those sessions take place.

## Checking a day before saving · 20 December 2026

The entry count showed how much a person had answered. In a walkthrough, checking which items were selected required revisiting separate sections, especially after filtering symptoms. The optional Review action brings all seven fields together while preserving direct saving for a one-tap check-in. Only an explicit request opens the answer list. The prompt shown when closing a draft continues to show field names only. Both surfaces withhold free text.

A person catching up across several dates can choose the next date before saving. The option starts off, applies to one save, and never opens a future day. Advancing reads that day’s answers after the write succeeds. Repeating values automatically would turn missing observations into apparent measurements. A selected zero and an unanswered score continue to have distinct representations.

For usability sessions, ask participants to record two past days, correct one mistaken selection during review and leave pain unanswered on the second day. Check whether people recognize the target date, know what the curved arrow will restore, and understand when they have saved. Ask whether seeing the answers in one place raises shared-screen concerns. These questions require participant feedback.

## Cancelling a backup selection · 27 December 2026

The [file input cancel event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/cancel_event) bubbles up to the surrounding form and dialog, including when a user selects the same file again. A [dialog cancellation](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/cancel_event) originates on the dialog. We reproduced a premature close when cancelling the picker. The dialog now handles only its own cancellation. The browser test checks the empty state and the previous selection. The WebView2 test also opens the actual system picker and verifies the retained backup.

## File picker privacy and saved copies · 27 December 2026

The [Android activity lifecycle](https://developer.android.com/guide/components/activities/activity-lifecycle) distinguishes a partially visible activity from one that has fully stopped. Mahora now sends the same privacy signal when the system picker opens and when it returns, including cancellation. The existing screen privacy preference still controls the result. This reduces dependence on lifecycle timing. It does not establish the cause of the earlier intermittent failure.

Android’s [document picker](https://developer.android.com/training/data-storage/shared/documents-files) may hand an app a resource managed by a local or remote provider. After closing the write stream, Mahora uses [ContentResolver](https://developer.android.com/reference/android/content/ContentResolver) to try a separate read. A timeout or unavailable read leads to a prompt to check the file. A mismatch prompts saving to a different folder.

For web distribution, [frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors) requires an HTTP header. The example server and hosting configuration send it with a restrictive referrer policy and permissions for the web app. Verify the actual host independently before deployment.

## Session privacy and transfer testing · 26 December 2026

Windows already hid the journal when the window lost focus. We added explicit handling of [session changes](https://learn.microsoft.com/en-us/dotnet/api/microsoft.win32.systemevents.sessionswitch) and [power changes](https://learn.microsoft.com/en-us/dotnet/api/microsoft.win32.systemevents.powermodechanged) so the same privacy preference applies during lock and suspend. Tests dispatch both kinds of events and check that returning leaves protected content covered or locked. A physical suspend and resume test is still needed.

The Windows test reads a synthetic export through the same file input used to open a backup. [Chromium’s file selection command](https://chromedevtools.github.io/devtools-protocol/tot/DOM/#method-setFileInputFiles) supplies the path in this test. Android exercises the system picker directly. See the [transfer results](verification.md) for what was compared.

## Release gates

| Area | Evidence needed before public release |
|---|---|
| Usability | Test first-time logging, corrections, missing days, spotting, offboarding and backup restoration with diverse participants. Target at least 95% unaided completion on each core task and measure mistaken saves. Test shared-device safety. |
| Clinical quality | Request clinician review of wording and exclusions. Evaluate the heuristic against opt-in, de-identified, longitudinal records using time-ordered holdouts. Report median absolute error, range coverage, width and abstention rate by history length, missingness and variability. Compare to last-cycle and personal-median baselines. |
| Accessibility | Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Add manual TalkBack, Narrator, keyboard, high-contrast, 200% zoom and large-font sessions to automated checks. Test the calendar without color. |
| Performance | Measure real devices including entry-level Android. Target p75 LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1 on web. Measure cold native launches and p95 interactions with five years of data separately. Report outliers and offline behavior. |
| Reliability | Test low storage, concurrent windows, app upgrades, date/timezone changes, interrupted imports, failed downloads and long histories. Add migration tests before changing the schema. |
| Security and distribution | Independently review cryptography, backups, WebViews, hosting and dependencies. Decide on default protection and platform key stores. Complete regional privacy, age, consumer health and app-store review. Sign production binaries and establish a secure update channel. |

Version 0.2 added user-controlled visit summaries. Version 0.3 added opt-in daily reminders and interactive symptom history. Version 0.4 added cycle changes and calendar preferences. Version 0.5 added the Persian interface. Version 0.6 added cycle comparisons for symptoms and pain. Version 0.7 added a screen cover, configurable timeouts and immediate locking on departure. Version 0.8 added multi-day flow corrections with review before saving. Version 0.9 added conflict review for edits made in multiple windows. Version 0.9.1 masked Android passphrase values in accessibility data. Version 0.10 adds offline file verification, user-controlled web updates, storage information and calendar preference conflict review. Next priorities include usability testing in both languages, physical device testing and independent clinical and privacy review.
