package app.mahora.privacytest;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityNodeInfo;
import android.webkit.WebView;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;

// Exercise the real packaged WebView only in a fresh, disposable emulator.
// The journal suite erases only its own synthetic journal after checking the starting profile.
public final class JournalTest extends Instrumentation {
    private static final String APP = "app.mahora.tracker";
    private WebView web;
    private String stage;

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        stage = args == null ? null : args.getString("stage");
        start();
    }

    private static WebView find(View view) {
        if (view instanceof WebView) return (WebView)view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i = 0; i < group.getChildCount(); i++) {
                WebView child = find(group.getChildAt(i));
                if (child != null) return child;
            }
        }
        return null;
    }

    private String evaluate(String body) throws Exception {
        ArrayBlockingQueue<String> reply = new ArrayBlockingQueue<>(1);
        String source = "(()=>{const $=s=>document.querySelector(s);" +
                "const emptyStore=()=>!localStorage.getItem('mahora-v1') && " +
                "(!window.MahoraJournal || ['-','0'].includes(MahoraJournal.read()));" + body + "})()";
        runOnMainSync(() -> web.evaluateJavascript(source, reply::offer));
        return reply.poll(10, TimeUnit.SECONDS);
    }

    private boolean js(String body) throws Exception {
        return "true".equals(evaluate(body));
    }

    // Navigation timings use the document's own time origin. They overlap
    // activity startup and must not be added to activityToControlsMs.
    private void measureLaunch(Bundle result) throws Exception {
        String measures = evaluate("const nav=performance.getEntriesByType('navigation')[0];" +
                "const ready=performance.getEntriesByName('mahora-controls','mark')[0];" +
                "return [nav.responseEnd,nav.domInteractive,ready?.startTime??-1,document.querySelectorAll('link[rel=stylesheet]').length].map(Math.round)");
        org.json.JSONArray times = new org.json.JSONArray(measures);
        result.putInt("stylesheetCount", times.getInt(3));
        result.putLong("documentResponseMs", times.getLong(0));
        result.putLong("documentParsedMs", times.getLong(1));
        if (times.getLong(2) >= 0) result.putLong("documentControlsMs", times.getLong(2));
    }

    private void expect(String condition, String step) throws Exception {
        for (int i = 0; i < 80; i++) {
            if (js("return !!(" + condition + ")")) return;
            SystemClock.sleep(150);
        }
        throw new AssertionError(step);
    }

    private void click(String selector) throws Exception {
        expect("$('" + selector + "')", "missing " + selector);
        if (!js("$('" + selector + "').click();return true")) throw new AssertionError("click " + selector);
    }

    private void checkTextZoom(String target, String screen) throws Exception {
        int previous = webZoom();
        try {
            runOnMainSync(() -> web.getSettings().setTextZoom(200));
            SystemClock.sleep(750);
            if (webZoom() != 200) throw new AssertionError("Text zoom not applied");
            expect("document.documentElement.scrollWidth <= innerWidth+1 && " +
                    "Array.from(document.querySelectorAll('" + target + "')).some(el=>el.offsetHeight) && " +
                    "Array.from(document.querySelectorAll('" + target + "')).filter(el=>el.offsetHeight).every(el=>{" +
                    "const r=el.getBoundingClientRect();return r.left>=-1 && r.right<=innerWidth+1" +
                    " && el.scrollWidth<=el.clientWidth+1;})", "200% text width on " + screen);
        } finally {
            runOnMainSync(() -> web.getSettings().setTextZoom(previous));
        }
    }

    private int webZoom() {
        int[] value = new int[1];
        runOnMainSync(() -> value[0] = web.getSettings().getTextZoom());
        return value[0];
    }

    // Inspect the native accessibility surface without logging its contents.
    // Bit 0 identifies the expected cover, bit 1 a leaked synthetic note.
    private int coverContent(AccessibilityNodeInfo node) {
        if (node == null || !APP.equals(String.valueOf(node.getPackageName()))) return 0;
        int flags = 0;
        for (CharSequence field : new CharSequence[]{node.getText(), node.getContentDescription(), node.getHintText()}) {
            if (field == null) continue;
            if (field.toString().contains("Locking")) flags |= 1;
            if (field.toString().contains("More recent entry") || field.toString().contains("Synthetic test entry"))
                flags |= 2;
        }
        for (int i=0; i<node.getChildCount(); i++) flags |= coverContent(node.getChild(i));
        return flags;
    }

    private void checkAccessibleCover() {
        for (int attempt=0; attempt<25; attempt++) {
            int flags = coverContent(getUiAutomation().getRootInActiveWindow());
            if (flags == 1) return;
            if (flags == 3) throw new AssertionError("note exposed beside locking message");
            SystemClock.sleep(120);
        }
        throw new AssertionError("locking message missing from the accessibility tree");
    }

    // The test emulator uses the English system file picker and an empty Downloads folder.
    private AccessibilityNodeInfo documentControl(String label) {
        for (int attempt=0; attempt<160; attempt++) {
            AccessibilityNodeInfo root = getUiAutomation().getRootInActiveWindow();
            if (root != null && String.valueOf(root.getPackageName()).endsWith(".documentsui")) {
                for (AccessibilityNodeInfo node : root.findAccessibilityNodeInfosByText(label)) {
                    if (!label.equalsIgnoreCase(String.valueOf(node.getText()))) continue;
                    while (node != null && !node.isClickable()) node = node.getParent();
                    if (node != null && node.isEnabled() && node.isVisibleToUser()) return node;
                }
            }
            SystemClock.sleep(250);
        }
        throw new AssertionError("Missing system picker control " + label);
    }

    private void saveBackup() throws Exception {
        expect("$('#backup .primary')", "backup form");
        js("for(const i of document.querySelectorAll('#backup [type=password]')) i.value='synthetic-export-test';return true");
        click("#backup .primary");
        documentControl("Save");
        expect("$('#screenCover')", "save opens native picker and covers journal");
    }

    private void returnFromPicker() throws Exception {
        for (int attempt=0; attempt<100; attempt++) {
            AccessibilityNodeInfo root = getUiAutomation().getRootInActiveWindow();
            if (root != null && APP.equals(String.valueOf(root.getPackageName()))) {
                try {
                    expect("!document.hidden && $('#uncover')", "screen cover after picker");
                } catch (AssertionError error) {
                    if (js("return document.hidden")) throw new AssertionError("WebView still hidden after picker");
                    if (js("return !!$('#unlock')")) throw new AssertionError("Session locked while picking file");
                    if (js("return !!$('#screenCover')")) throw new AssertionError("Cover present without resume control");
                    throw error;
                }
                click("#uncover");
                return;
            }
            SystemClock.sleep(150);
        }
        throw new AssertionError("system picker remained open");
    }

    // Chromium requires a user gesture for input[type=file]. Tap the visible label.
    private void chooseFile() throws Exception {
        tapVisible("#restore .filePicker");
    }

    private void tapVisible(String selector) throws Exception {
        expect("$('" + selector + "')", "missing " + selector);
        js("$('" + selector + "').scrollIntoView({block:'center',behavior:'instant'});return true");
        expect("(()=>{const el=$('" + selector + "'),r=el.getBoundingClientRect();" +
                "return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()", "obscured " + selector);
        int[] origin = new int[2];
        ArrayBlockingQueue<String> reply = new ArrayBlockingQueue<>(1);
        runOnMainSync(() -> {
            web.getLocationOnScreen(origin);
            web.evaluateJavascript("(()=>{const r=document.querySelector('" + selector + "').getBoundingClientRect();" +
                    "return [(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]})()", reply::offer);
        });
        org.json.JSONArray point = new org.json.JSONArray(reply.poll(5, TimeUnit.SECONDS));
        long start = SystemClock.uptimeMillis();
        for (int action : new int[]{android.view.MotionEvent.ACTION_DOWN,android.view.MotionEvent.ACTION_UP}) {
            android.view.MotionEvent tap = android.view.MotionEvent.obtain(start, SystemClock.uptimeMillis(), action,
                    origin[0]+point.getInt(0),origin[1]+point.getInt(1),0);
            tap.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN);
            sendPointerSync(tap);
            tap.recycle();
            SystemClock.sleep(80);
        }
    }

    // On the disposable Android 16 image, prevent creation of the staging
    // file without filling the volume. Never replace a file or directory.
    private void rescue(Bundle result) throws Exception {
        if (android.os.Build.VERSION.SDK_INT != 36 ||
                !js("return emptyStore() && MahoraJournal.read()==='-' && !!$('.startDates')"))
            throw new AssertionError("Expected new Android 16 test profile");
        click(".startDates [data-do=startPeriod]");
        expect("$('#privacy .firstPreview')", "first date preview");
        js("for(const i of document.querySelectorAll('#privacy [type=password]')) i.value='synthetic-initial-test';return true");
        java.io.File block = new java.io.File(getTargetContext().getNoBackupFilesDir(),"journal-v1.new");
        if (!block.mkdir()) throw new AssertionError("Staging path occupied");
        java.io.File marker = new java.io.File(block,"test");
        boolean created = false;
        try {
            created = marker.createNewFile();
            if (!created) throw new AssertionError("Staging marker occupied");
            click("#privacy .primary");
            expect("$('#privacy .recoveryAction') && emptyStore()", "first write blocked");
        } finally {
            if (created) marker.delete();
            if (!block.delete()) throw new AssertionError("Scratch directory cleanup");
        }
        click("#privacy .recoveryAction");
        expect("$('#backup .recoveryInfo') && !$('#backup [name=password]').value", "separate file passphrase");
        saveBackup();
        documentControl("Save").performAction(AccessibilityNodeInfo.ACTION_CLICK);
        returnFromPicker();
        expect("$('#recoveryStatus')?.textContent.includes('saved and checked') && emptyStore()", "recovery export");
        click("#backup .secondary");
        expect("$('#privacy .firstPreview') && !$('#privacy [name=password]').value", "return to unsaved preview");
        click("#privacy .end .secondary");
        expect("!$('dialog').open && emptyStore()", "cancel original save");
        click("footer [data-do=restore]");
        chooseFile();
        documentControl("Mahora-recovery.json").performAction(AccessibilityNodeInfo.ACTION_CLICK);
        returnFromPicker();
        expect("$('#restore [name=file]').files.length===1", "select recovery file");
        js("$('#restore [name=password]').value='synthetic-export-test';return true");
        click("#restore .primary");
        click("[data-do=reviewRestore]");
        click("#applyRestore [name=useBackup]");
        click("#applyRestore .primary");
        expect("!$('dialog').open && $('header [data-do=lock]') && !emptyStore()", "restore recovery file");
        click("nav [value=Calendar]");
        expect("$('.calendarCycle')?.textContent.includes('Cycle day 1')", "recovered period start");
        result.putString("rescue","PASS Android staging failure, recovery picker and restored period");
        finish(Activity.RESULT_OK,result);
    }

    private void checkDelivery() throws Exception {
        android.app.NotificationManager manager = getTargetContext().getSystemService(android.app.NotificationManager.class);
        click("footer .language");
        expect("document.documentElement.lang==='fa'", "Persian display language");
        if (!js("const d=new Date(Date.now()+75000);const part=n=>String(n).padStart(2,'0');" +
                "return MahoraReminders.setSchedule(part(d.getHours())+':'+part(d.getMinutes()),127)"))
            throw new AssertionError("enable real reminder");
        getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME);
        try {
            for (int attempt=0; attempt<180; attempt++) {
                for (android.service.notification.StatusBarNotification item : manager.getActiveNotifications()) {
                    if (item.getId()!=52) continue;
                    android.app.Notification notification = item.getNotification();
                    if (notification.visibility!=android.app.Notification.VISIBILITY_SECRET ||
                            !"ماهورا".equals(notification.extras.getCharSequence(android.app.Notification.EXTRA_TITLE).toString()) ||
                            !"وقت ثبت روزانه است".equals(notification.extras.getCharSequence(android.app.Notification.EXTRA_TEXT).toString()))
                        throw new AssertionError("unexpected notification content or visibility");
                    return;
                }
                SystemClock.sleep(1000);
            }
            throw new AssertionError("native reminder delivery timeout");
        } finally {
            js("return MahoraReminders.setSchedule('19:37',42)");
            js("document.querySelector('#uncover')?.click();document.querySelector('footer .language')?.click();return true");
        }
    }

    // Install each APK over the previous one. Never initialise over an existing journal.
    private void checkUpgrade(Bundle result) throws Exception {
        if ("seed".equals(stage)) {
            if (!js("return emptyStore() && !!$('.hero')"))
                throw new AssertionError("Use a fresh, empty emulator");
            click(".startDates [data-do=startPeriod]");
            expect("$('#privacy .firstPreview')", "preview");
            js("for(const i of document.querySelectorAll('#privacy [type=password]')) i.value='synthetic-upgrade-test';return true");
            click("#privacy .primary");
            expect("$('header [data-do=lock]') && !$('dialog').open", "encrypted save");
            if (!js("const raw=window.MahoraJournal?.read()??localStorage.getItem('mahora-v1');" +
                    "if(JSON.parse(raw).format!=='mahora-1'||raw.includes('flow'))return false;" +
                    "localStorage.setItem('test-upgrade-snapshot',raw);return MahoraReminders.setSchedule('19:37',42)"))
                throw new AssertionError("encrypted baseline and native schedule");
            click("header [data-do=lock]");
            expect("$('#unlock')", "locked before upgrade");
            // Older WebViews can still have pending writes when instrumentation
            // terminates its process. Background the old build before upgrading.
            // The test comparison marker itself lives in WebView storage even on new hosts.
            getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME);
            SystemClock.sleep(5000);
        } else {
            if (js("return !window.MahoraJournal && !localStorage.getItem('mahora-v1')"))
                throw new AssertionError("previous WebView journal missing at launch");
            expect("$('#unlock') && !$('.hero')", "locked at restart");
            expect("MahoraReminders.time()==='19:37' && MahoraReminders.days()===42", "unchanged reminder");
            if ("baseline".equals(stage)) {
                expect("localStorage.getItem('test-upgrade-snapshot')===(window.MahoraJournal?.read()??localStorage.getItem('mahora-v1'))", "old journal persisted before replacement");
            } else {
                expect("!localStorage.getItem('mahora-v1') && JSON.parse(MahoraJournal.read()).format==='mahora-1'", "native store is authoritative");
                if ("upgrade".equals(stage))
                    expect("localStorage.getItem('test-upgrade-snapshot')===MahoraJournal.read()", "exact original journal migrated");
            }
            js("$('#unlock input').value='synthetic-upgrade-test';return true");
            long unlockStarted = SystemClock.elapsedRealtime();
            click("#unlock .primary");
            expect("$('.hero') && $('header [data-do=lock]')", "old vault unlock");
            result.putLong("unlockMs",SystemClock.elapsedRealtime()-unlockStarted);
            if ("upgrade".equals(stage)) {
                click("[data-do=log]");
                expect("$('#entry textarea')", "entry after upgrade");
                js("const note=$('#entry textarea');note.value='Restart test';note.dispatchEvent(new Event('input',{bubbles:true}));return true");
                expect("$('#entry .end .primary:enabled')", "enable save after edit");
                click("#entry .end .primary");
                expect("!$('dialog').open && MahoraJournal.read()!==localStorage.getItem('test-upgrade-snapshot')", "native write completed");
                // End instrumentation without a delay after the save acknowledgement.
                result.putString("upgrade","PASS upgrade");
                finish(Activity.RESULT_OK,result);
                return;
            }
            if (!"baseline".equals(stage)) {
                click("[data-do=log]");
                expect("$('#entry textarea')?.value==='Restart test'", "new save survived immediate restart");
                click("#entry .modalhead button");
                expect("!$('dialog').open", "close entry after restart");
                js("window.checkedSnapshot=MahoraJournal.read();return true");
            }
            click("nav [value=Calendar]");
            expect("$('.calendarCycle') && $('.calendarCycle').textContent.includes('Cycle day 1')", "period date retained");
            runOnMainSync(() -> web.getSettings().setTextZoom(150));
            SystemClock.sleep(650);
            expect("document.documentElement.scrollWidth <= innerWidth && $('.calendarCycle').offsetHeight > 0", "150% calendar width");
            runOnMainSync(() -> web.getSettings().setTextZoom(100));
            if ("delivery".equals(stage)) checkDelivery();
            if ("reboot".equals(stage)) {
                click("header [data-do=settings]");
                click(".dataPrefs summary");
                click("[data-do=backup]");
                saveBackup();
                getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
                SystemClock.sleep(1200);
                AccessibilityNodeInfo root = getUiAutomation().getRootInActiveWindow();
                if (root != null && String.valueOf(root.getPackageName()).endsWith(".documentsui"))
                    getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
                returnFromPicker();
                expect("$('#toast [data-do=backup]') && $('#toast').textContent.includes('Save cancelled')", "cancelled native export");
                click("#toast [data-do=backup]");
                saveBackup();
                // Exercise a slow return after the picker has had time to stop the host.
                SystemClock.sleep(12000);
                expect("$('#screenCover')?.open && $('#uncover')", "covered while waiting for destination");
                documentControl("Save").performAction(AccessibilityNodeInfo.ACTION_CLICK);
                returnFromPicker();
                expect("$('#toast').textContent.includes('saved and checked')", "verified export after reboot");
                click("#toast [data-do=restore]");
                chooseFile();
                documentControl("Mahora.json").performAction(AccessibilityNodeInfo.ACTION_CLICK);
                returnFromPicker();
                expect("$('#restore [name=file]').files.length===1 && !$('#restore [name=password]').disabled", "file selected");
                js("$('#restore [name=password]').value='synthetic-export-test';return true");
                click("#restore .primary");
                expect("$('#backupReview .verified') && window.checkedSnapshot===MahoraJournal.read()", "verify native backup without changing records");
            }
        }
        result.putString("upgrade", "PASS " + stage);
        finish(Activity.RESULT_OK, result);
    }

    // A real encrypted export from the isolated Windows/Web test, on an empty emulator.
    private void transfer(Bundle result) throws Exception {
        if (!js("return emptyStore() && !!$('.startDates')")) throw new AssertionError("Expected empty emulator");
        click("footer [data-do=restore]");
        chooseFile();
        documentControl("From-web.json");
        getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
        SystemClock.sleep(1200);
        AccessibilityNodeInfo root=getUiAutomation().getRootInActiveWindow();
        if (root!=null && String.valueOf(root.getPackageName()).endsWith(".documentsui"))
            getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
        returnFromPicker();
        expect("$('dialog[open] #restore') && $('#restore [name=password]').disabled && emptyStore()", "cancel keeps backup form open");
        chooseFile();
        documentControl("From-web.json").performAction(AccessibilityNodeInfo.ACTION_CLICK);
        returnFromPicker();
        expect("$('#restore [name=file]').files.length===1 && !$('#restore [name=password]').disabled", "select web file");
        js("$('#restore [name=password]').value='synthetic-web-transfer';return true");
        click("#restore .primary");
        click("[data-do=reviewRestore]");
        click("#applyRestore [name=useBackup]");
        click("#applyRestore .primary");
        expect("!$('dialog').open && $('header [data-do=lock]') && JSON.parse(MahoraJournal.read()).format==='mahora-1'", "restored web journal");
        click("header [data-do=lock]");
        expect("$('#unlock')", "lock transferred journal");
        js("$('#unlock input').value='synthetic-web-transfer';return true");
        click("#unlock .primary");
        click("header [data-do=settings]");
        click(".dataPrefs summary");
        click("[data-do=backup]");
        saveBackup();
        documentControl("Save").performAction(AccessibilityNodeInfo.ACTION_CLICK);
        returnFromPicker();
        expect("$('#toast [data-do=restore]') && $('#toast').textContent.includes('saved and checked')", "Android export read back and verified");
        result.putString("transfer","PASS restore from browser, lock, unlock, Android export");
        finish(Activity.RESULT_OK,result);
    }

    // The test script is bundled only in the instrumentation APK.
    private void measureHistory(Bundle result) throws Exception {
        // Distinguish a missing start screen or a stalled WebView from a
        // non-empty store. Never report journal or local storage contents.
        String ready = evaluate("if(!$('.hero'))return 'screen';" +
                "if(!window.MahoraJournal)return 'bridge';" +
                "if(localStorage.getItem('mahora-v1'))return 'browser data';" +
                "return ['-','0'].includes(MahoraJournal.read())?'ready':'native data'");
        if (!"\"ready\"".equals(ready))
            throw new AssertionError("History setup failed: " + ready);
        String source;
        try (java.io.BufferedReader reader=new java.io.BufferedReader(new java.io.InputStreamReader(
                getContext().getAssets().open("history.js"),java.nio.charset.StandardCharsets.UTF_8))) {
            source=reader.lines().collect(java.util.stream.Collectors.joining("\n"));
        }
        runOnMainSync(()->web.evaluateJavascript(source,null));
        long end=SystemClock.elapsedRealtime()+210000;
        while (SystemClock.elapsedRealtime()<end) {
            SystemClock.sleep(500);
            ArrayBlockingQueue<String> response=new ArrayBlockingQueue<>(1);
            runOnMainSync(()->web.evaluateJavascript("window.historyResult || null",response::offer));
            String payload=response.poll(10,TimeUnit.SECONDS);
            if (payload==null || "null".equals(payload))continue;
            org.json.JSONObject value=new org.json.JSONObject(payload);
            if (value.has("error"))throw new AssertionError("History check failed during "+value.getString("error"));
            if (value.optBoolean("seeded")) {
                runOnMainSync(()->web.reload());
                expect("$('#unlock') && !window.historyResult","unlock after synthetic history load");
                runOnMainSync(()->web.evaluateJavascript("window.historyAfterSeed=true;"+source,null));
                continue;
            }
            for(String key:new String[]{"unlockMs","calendarP95Ms","editorP95Ms","saveP95Ms","calendarMaxMs","editorMaxMs","saveMaxMs",
                    "editorWorkP95Ms","editorWorkMaxMs","saveGapP95Ms","saveGapMaxMs","initialMonthDays",
                    "firstEditorMs","firstEditorWorkMs","repeatEditorMaxMs","todayP95Ms","todayMaxMs",
                    "todayWorkP95Ms","todayWorkMaxMs","initialHomeDates","expandTodayMs",
                    "writeNotices","prepareP95Ms","encryptP95Ms","persistP95Ms","finishP95Ms",
                    "prepareMaxMs","encryptMaxMs","persistMaxMs","finishMaxMs",
                    "lockRequests","dispatchP95Ms","dispatchMaxMs","lockWaitP95Ms","lockWaitMaxMs",
                    "firstCloseMs","firstRefreshMs","firstFrameWaitMs","firstFrameTwoMs","firstFrameThreeMs",
                    "closeP95Ms","refreshP95Ms","frameWaitP95Ms","frameTwoP95Ms","frameThreeP95Ms",
                    "firstSaveMs","firstVerifiedMs","verifiedP95Ms","verifiedMaxMs","verifiedAtSlowestMs","finishAtSlowestMs",
                    "slowestEdit","dispatchAtSlowestMs","lockWaitAtSlowestMs","prepareAtSlowestMs","saveGapAtSlowestMs"})
                result.putInt(key,value.getInt(key));
            result.putString("history","PASS 1825 encrypted days, 20 calendar and editor saves, relock and full comparison");
            finish(Activity.RESULT_OK,result);
            return;
        }
        throw new AssertionError("History timeout");
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            Intent intent = new Intent().setClassName(APP, APP + ".MainActivity")
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            long launched = SystemClock.elapsedRealtime();
            Activity activity = startActivitySync(intent);
            result.putLong("startActivitySyncMs", SystemClock.elapsedRealtime()-launched);
            runOnMainSync(() -> web = find(activity.findViewById(android.R.id.content)));
            expect("$('.hero') || $('#unlock') || $('.gate')", "launch");
            result.putLong("activityToControlsMs", SystemClock.elapsedRealtime()-launched);
            measureLaunch(result);
            if (js("return !!$('.gate') && !$('#unlock')")) {
                if (js("return !window.MahoraJournal")) throw new AssertionError("unavailable without native bridge");
                if (js("return MahoraJournal.read()==='!'")) throw new AssertionError("native read failure");
                if (js("return MahoraJournal.read()===undefined")) throw new AssertionError("undefined bridge response");
                if (js("return MahoraJournal.read()==='-'")) throw new AssertionError("unavailable with absent journal");
                if (js("return typeof MahoraJournal.read()!=='string'")) throw new AssertionError("unexpected bridge response type");
                if (js("return JSON.parse(MahoraJournal.read()).format==='mahora-1'")) throw new AssertionError("unavailable with encrypted snapshot");
                throw new AssertionError("records unavailable");
            }
            if ("rescue".equals(stage)) {
                rescue(result);
                return;
            }
            if ("history".equals(stage)) {
                measureHistory(result);
                return;
            }
            if ("transfer".equals(stage)) {
                transfer(result);
                return;
            }
            if (stage != null) {
                checkUpgrade(result);
                return;
            }
            if (!js("return emptyStore() && !!$('.hero')"))
                throw new AssertionError("Use a fresh, empty emulator");
            checkTextZoom(".startDates, .hero, nav", "Today");
            click(".startDates [data-do=startPeriod]");
            expect("$('#privacy .firstPreview') && !$('.plainOption').open && emptyStore()", "first date preview");
            click("#privacy .secondary");
            expect("!$('dialog').open && emptyStore()", "back without saving");
            click("header [data-do=reminder]");
            click("#reminder [name=enabled]");
            expect("!$('#reminder [name=system]') && !$('.repeatBlock').open", "Android reminder setup");
            click(".repeatBlock summary");
            if (!js("document.querySelectorAll('.repeatDay').forEach(b=>{if(+b.value!==(new Date().getDay()+2)%7)b.click()});return true"))
                throw new AssertionError("choose a single weekday");
            expect("document.querySelectorAll('.repeatDay[aria-pressed=true]').length===1", "one weekday");
            if (js("return window.MahoraReminders.allowed()")) {
                click("#reminder .primary");
                expect("!$('dialog').open && MahoraReminders.days()===(1<<((new Date().getDay()+2)%7)) && MahoraReminders.time()==='20:00'", "native reminder");
                click("header [data-do=reminder]");
                expect("document.querySelectorAll('.repeatDay[aria-pressed=true]').length===1", "saved weekday");
                click("#reminder [name=enabled]");
                click("#reminder .primary");
                expect("!$('dialog').open && !MahoraReminders.time()", "cancel native reminder");
                result.putString("reminder", "PASS native weekday schedule, reopen and cancel");
            } else click("#reminder .secondary");
            click(".hero [data-do=period]");
            expect("$('.periodGrid [aria-current][aria-pressed=true]')", "period today");
            click("[data-boundary=prev]");
            click(".periodGrid button:not(.outside)");
            click(".periodGrid button:not(.outside) + button");
            expect("document.querySelectorAll('.periodGrid button[aria-pressed=true]').length===2", "period range");
            click(".flowDaysOpen");
            expect("document.querySelectorAll('.amountDay').length===2", "amounts for selected dates");
            click(".amountDay [value=Light]");
            click(".amountDay:last-child [value=Heavy]");
            click("#flowDays .primary");
            expect("$('#period')?.amounts.size===2 && $('.flowDaysOpen [data-level]')", "amounts applied to draft");
            click(".flowDaysOpen");
            click("[data-reset-amounts]");
            click("#flowDays .secondary");
            expect("$('#period')?.amounts.size===2 && emptyStore()", "cancel reset without saving flow");
            click("#period .secondary");
            click("#periodExit .secondary");
            expect("$('#period')?.amounts.size===2", "preserve draft after cancel");
            click(".periodCount");
            click("[data-boundary=length-5]");
            expect("document.querySelectorAll('.periodGrid [aria-pressed=true]').length===5", "set period duration");
            click("[data-boundary=undo]");
            expect("document.querySelectorAll('.periodGrid [aria-pressed=true]').length===2", "undo date correction");
            click("#period .end .secondary");
            click("[data-do=discardPeriod]");
            click("[data-do=log]");
            expect("document.querySelectorAll('.entryStrip .entryDay').length===7 && $('.entryStrip .editingDay')", "entry dates");
            expect("$('#entry.picking') && !$('#flow').offsetHeight && !$('#mood').offsetHeight", "simple entry starts with topics");
            checkTextZoom("#entry, .entryNav, .entryStrip, #entry .end", "Log entry");
            click(".entryNav [value=pain]");
            click("#entry [name=pain][value=\"0\"]");
            click(".topicUndo");
            expect("$('#entry .end .primary').disabled && $('.topicUndo').dataset.action==='redo'", "undo zero pain");
            click(".topicUndo");
            expect("!$('#entry .end .primary').disabled && !$('.nextTopics').hidden", "redo zero pain");
            click(".nextTopics [value=mood]");
            expect("$('#mood').offsetHeight && !$('#pain').offsetHeight", "open mood directly");
            click(".pickAgain");
            expect("$('.entryNav .filled small').textContent==='0 / 10'", "zero pain visible on topic");
            expect("document.querySelectorAll('.entryNav .edited').length===1", "one changed topic");
            click(".reviewEntryButton");
            expect("document.querySelectorAll('.answerRow').length===1 && $('.reviewScope [value=changes][aria-pressed=true]')", "review pain change");
            click(".reviewScope [value=all]");
            expect("document.querySelectorAll('.answerRow').length===7", "review all answers");
            click("#checkEntry .end .secondary");
            expect("$('#entry.picking .entryNav .edited')", "back to edited topic");
            click(".entryNav [value=pain]");
            click("#entry [name=pain][value=\"0\"]");
            click(".pickAgain");
            click(".weekOpen");
            click(".weekPain [value=\"0\"]");
            click(".weekDates button:nth-child(2)");
            click(".weekMoods [value=Good]");
            click(".weekSections [value=symptoms]");
            click("[data-symptom=Cramps] button:first-child");
            click("[data-symptom=Cramps] button:nth-child(2)");
            expect("document.querySelectorAll('[data-symptom=Cramps] [aria-pressed=true]').length===2", "one symptom on two dates");
            click(".weekSections [value=impact]");
            click("[data-activity=Sleep] button:first-child");
            click("[data-activity=\"No disruption\"] button:nth-child(2)");
            click("#weekCheckin .primary");
            expect("$('.weekReview').textContent.split('Cramps').length===3", "review both new symptoms");
            expect("['Sleep','No disruption'].every(s=>$('.weekReview').textContent.includes(s))", "review affected and unaffected dates");
            expect("document.querySelectorAll('.weekReview button').length===2 && emptyStore()", "review two unsaved check-ins");
            click("#weekCheckin .secondary");
            click("#weekCheckin .secondary");
            click(".weekDiscard");
            expect("$('#entry') && emptyStore()", "discard weekly check-ins");
            click(".entryWeekNav [value=\"-1\"]");
            expect("!$('.entryStrip .editingDay') && !$('.weekReturn').hidden && $('#entry').entryDate===$('#entry [name=date]').value", "browse last week without switching");
            click(".weekReturn");
            expect("$('.entryStrip .editingDay[aria-current]') && $('.weekReturn').hidden", "return to original week");
            click(".expandDates");
            expect("$('#entry.monthOpen') && $('#entryMonth .editingDay')", "open entry calendar");
            click("#entryMonth [data-do=entryStep]");
            expect("$('#entryMonth [data-do=entryReturn]')", "browse dates without switching");
            click("#entryMonth [data-do=entryReturn]");
            click(".expandDates");
            click(".entryModes [value=steps]");
            expect("$('#entry.guided') && $('#mood').hidden && !$('#flow').hidden", "guided flow");
            click(".guideNext");
            expect("$('#flow').hidden && !$('#mood').hidden && !$('#flow [aria-pressed=true]')", "skip flow");
            click(".guideBack");
            expect("!$('#flow').hidden && $('#mood').hidden", "previous step");
            click(".entryNav [value=pain]");
            click(".entryStrip .entryDay:nth-child(6)");
            expect("$('#entry').guideStep==='pain' && $('.editingDay .reading[data-kind=missing]')", "same question on previous date");
            click("#pain [value=\"0\"]");
            expect("$('#pain .advanceDay:not([hidden])')", "zero pain can advance");
            click(".returnToday");
            click(".moveDraft");
            expect("$('.editingDay[aria-current]') && $('#pain [aria-pressed=true]').value==='0' && emptyStore()", "move zero pain without saving");
            click("[data-do=undoMove]");
            expect("$('#pain .advanceDay:not([hidden])') && $('#pain [aria-pressed=true]').value==='0'", "undo draft date");
            click("#pain [value=\"0\"]");
            click(".returnToday");
            expect("$('#entry').guideStep==='pain' && $('.editingDay[aria-current]') && emptyStore()", "return to today without saving");
            click(".entryModes [value=all]");
            expect("document.querySelectorAll('.entryContent section:not([hidden])').length===7", "restore all sections");
            click(".entryNav [value=symptoms]");
            expect("$('.symptomScopes [value=recent]').hidden && document.querySelectorAll('#entry [name=symptoms]:not([hidden])').length===16 && !$('#entry [aria-pressed=true]')", "first use shows the full list and no inferred answers");
            js("const s=$('.symptomSearch input');s.value='head';s.dispatchEvent(new Event('input',{bubbles:true}));return true");
            expect("document.querySelectorAll('#entry [name=symptoms]:not([hidden])').length===1", "filter symptom choices");
            click("[name=symptoms][value=Headache]");
            click(".symptomScopes [value=selected]");
            click(".symptomBatch[value=clear]");
            expect("!$('#symptoms [aria-pressed=true]') && $('.symptomBatch[value=undo]')", "clearing is not no symptoms");
            click(".symptomBatch[value=undo]");
            expect("$('#symptoms [name=symptoms][aria-pressed=true]')?.value==='Headache'", "undo cleared selection");
            click("[data-do=none]");
            click(".restoreSymptoms");
            expect("$('#entry [name=symptoms][aria-pressed=true]')?.value==='Headache'", "restore symptom");
            click("[name=symptoms][value=Headache]");
            click(".symptomScopes [value=all]");
            click("#entry [name=flow][value=Heavy]");
            click("#entry [data-do=none]");
            click("#entry [name=impact][value=Sleep]");
            click("#entry [name=pain][value=\"0\"]");
            js("$('#entry textarea').value='Synthetic test entry';return true");
            click("#entry [data-do=checkEntry]");
            expect("$('#checkEntry') && !$('#checkEntry').innerHTML.includes('Synthetic test entry') && !$('.nextCheckin')", "review today privately");
            // Advance this test WebView by a civil day while Review is open.
            js("window.qaDate=Date;window.Date=class extends qaDate{constructor(...a){super(...a);" +
                    "if(!a.length)this.setDate(this.getDate()+1)}};window.dispatchEvent(new Event('focus'));return true");
            expect("$('#checkEntry .dayChange') && $('.nextCheckin input') && !$('.nextCheckin input').checked", "overnight review");
            js("window.Date=qaDate;window.dispatchEvent(new Event('focus'));return true");
            expect("!$('.dayChange') && !$('.nextCheckin')", "original review day");
            click("[data-do=restoreAnswer][value=pain]");
            expect("$('[data-do=editAnswer][value=pain]').textContent.includes('Not recorded')", "undo pain answer");
            click("[data-do=restoreAnswer][value=pain]");
            expect("$('[data-do=editAnswer][value=pain]').textContent.includes('0 / 10')", "redo pain answer");
            // A system dialog can receive the Back key during emulator startup.
            // Check focus before attributing a navigation failure to the app.
            boolean[] focused = {false};
            for (int i = 0; i < 80; i++) {
                runOnMainSync(() -> focused[0] = activity.hasWindowFocus());
                if (focused[0]) break;
                SystemClock.sleep(150);
            }
            if (!focused[0]) throw new AssertionError("System window obscured review before Back");
            sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK);
            expect("$('#entry textarea')?.value==='Synthetic test entry'", "Back from review keeps note");
            sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK);
            expect("$('#entryReview') && !$('#entryReview').innerHTML.includes('Synthetic test entry')", "Back reviews draft privately");
            click("#entryReview .secondary");
            expect("$('#entry textarea')?.value==='Synthetic test entry' && $('#entry [name=pain][aria-pressed=true]')?.value==='0'", "keep draft");
            click("#entry [data-do=checkEntry]");
            click("#checkEntry .primary");
            expect("$('#privacy')", "first-save choice");
            js("for(const input of document.querySelectorAll('#privacy [type=password]'))" +
                    "input.value='synthetic-journal-test';return true");
            click("#privacy .primary");
            expect("$('header [data-do=lock]') && !$('dialog').open", "encrypted save");
            expect("$('.saveConfirmation [role=status]')?.textContent.includes('saved') && " +
                    "document.querySelectorAll('[data-do=revision]').length===1 && !$('#toast').textContent && " +
                    "!$('.saveConfirmation').textContent.includes('Synthetic test entry')", "inline save confirmation");
            click(".saveConfirmation [data-do=dismissSave]");
            expect("!$('.saveConfirmation') && $('.entryActions .revisionAction')===document.activeElement", "dismiss keeps undo");
            expect("$('.checkinLinks [data-do=pain]').offsetHeight && $('.checkinLinks [data-do=symptoms]').offsetHeight && !$('.dashboard').textContent.includes('Synthetic test entry')", "private Today shortcuts");
            click(".checkinLinks [data-do=pain]");
            expect("$('#entry #pain').offsetHeight", "open pain from Today");
            click("#entry .modalhead button");
            expect("!$('dialog').open && !$('.homeDates .date')", "return to Today without hidden dates");
            click(".homeDates summary");
            expect("$('.homeDates .date.today.period')", "open current period day");
            expect("Array.from(document.querySelectorAll('.homeGrid .date')).filter(d=>d.tabIndex===0).length===1 && " +
                    "$('.homeGrid .today').tabIndex===0 && $('.homeGrid .today').getAttribute('aria-current')==='date'",
                    "one keyboard stop on the current day");
            click(".revisionAction");
            expect("$('#revision') && !$('#revision').textContent.includes('Synthetic test entry')", "private undo preview");
            click("#revision .primary");
            expect("!$('dialog').open && $('.homeDates .date.today:not(.period)') && $('header [data-do=lock]') && $('.revisionAction').title==='Redo last change'", "undo without losing encryption");
            click(".revisionAction");
            click("#revision .primary");
            expect("!$('dialog').open && $('.homeDates .date.today.period')", "redo encrypted entry");
            click(".homeDates summary");
            expect("!$('.homeDates .date')", "close month after redo");
            js("window.Date=class extends qaDate{constructor(...a){super(...a);" +
                    "if(!a.length)this.setDate(this.getDate()+1)}};window.dispatchEvent(new Event('focus'));return true");
            click("[data-do=log]");
            click(".entryModes [value=steps]");
            click(".entryNav [value=pain]");
            click(".topicHistory");
            expect("$('.reuseAnswer').textContent.includes('0 / 10') && !$('#topicHistory').innerHTML.includes('Synthetic test entry')", "past pain without notes");
            click(".reuseAnswer");
            expect("$('#pain [aria-pressed=true]').value==='0' && document.activeElement===$('.topicUndo')", "reuse pain in draft");
            click(".topicUndo");
            expect("!$('#pain [aria-pressed=true]')", "undo reused pain");
            click(".entryModes [value=all]");
            click(".pastOpen");
            expect("$('#pastAnswers .primary:disabled') && !$('#pastAnswers').innerHTML.includes('Synthetic test entry')", "past answers are opt-in");
            click(".pastAll");
            expect("document.querySelectorAll('[name=pastChoice]:checked').length >= 2 && !$('#pastAnswers .primary').disabled", "select eligible past answers");
            click(".pastAll");
            expect("!$('[name=pastChoice]:checked') && $('#pastAnswers .primary').disabled", "clear past answers");
            click("[name=pastChoice][value=pain-0]");
            click("#pastAnswers .primary");
            expect("$('#checkEntry [data-do=editAnswer][value=pain]').textContent.includes('0 / 10')", "review past zero pain");
            click("#checkEntry .secondary");
            expect("$('#entry textarea').value==='' && !$('#entry [name=flow][aria-pressed=true]')", "note and flow not copied");
            click("#entry .modalhead button");
            click("[data-do=discardDraft]");
            expect("!$('dialog').open", "discard past answer");
            js("window.Date=qaDate;window.dispatchEvent(new Event('focus'));return true");
            click("[data-do=log]");
            js("$('#entry textarea').value='Discard this edit';return true");
            click("#entry [data-do=checkEntry]");
            click("#checkEntry .pauseEntry");
            expect("$('#unlock') && !$('textarea') && !document.body.innerHTML.includes('Discard this edit')", "pause locks privately");
            js("$('#unlock input').value='synthetic-journal-test';return true");
            click("#unlock .primary");
            expect("$('#entryReview.resumed') && !$('#entryReview').innerHTML.includes('Discard this edit')", "resume without note preview");
            click("#entryReview.resumed .primary");
            expect("$('#entry textarea')?.value==='Discard this edit'", "paused draft restored");
            click("#entry [data-do=delete]");
            click("#confirmedDelete .secondary");
            expect("$('#entry textarea')?.value==='Discard this edit'", "cancel deletion keeps draft");
            click("#entry .modalhead button");
            click("[data-do=discardDraft]");
            expect("!$('dialog').open", "discard draft");
            click("nav [value=Journal]");
            click("[data-do=filterJournal]");
            expect("$('#journalFilters')", "open filters");
            js("const f=$('#journalFilters').elements;f.flow.value='Heavy';f.pain.value='0';" +
                    "f.symptom.value='none';f.notes.checked=true;return true");
            click("#journalFilters .primary");
            expect("document.querySelectorAll('.filterPill').length===4 && $('.entryrow')", "combined filters");
            click(".monthJump");
            expect("document.querySelectorAll('.journalTile').length===12 && !$('#monthBrowser').textContent.includes('Synthetic test entry')", "monthly counts without notes");
            click(".journalTile:enabled");
            expect("$('.oneMonth .entryrow') && document.querySelectorAll('.filterPill').length===4", "month within filters");
            click(".openCalendar");
            expect("$('.monthGrid .journalMatch.selected') && $('.recordListLink')", "locate a filtered date");
            click(".recordListLink");
            expect("document.activeElement===$('.oneMonth .openCalendar') && document.querySelectorAll('.filterPill').length===4", "return to filtered date");
            click(".clearMonth");
            expect("$('.journalMonth') && document.querySelectorAll('.filterPill').length===4", "all months retains filters");
            js("$('#search').value='absent';$('#search').dispatchEvent(new Event('input',{bubbles:true}));return true");
            expect("!$('.entryrow') && $('.empty')", "no matching rows");
            click("header [data-do=lock]");
            expect("$('#unlock') && !$('#search') && !$('.revisionAction') && !$('.toastAction')", "lock");
            js("$('#unlock input').value='synthetic-journal-test';return true");
            click("#unlock .primary");
            click("nav [value=Journal]");
            expect("$('#search')?.value==='' && !$('.filterPill') && $('.excerpt')?.textContent==='Synthetic test entry'",
                    "unlock and reset filters");
            // Keep only the encrypted snapshot, then edit the same day.
            js("window.qaBackup=MahoraJournal.read();return true");
            click(".entryrow");
            click("#entry [name=pain][aria-pressed=true]");
            js("$('#entry textarea').value='More recent entry';return true");
            // Hold the installed writer's monitor until the real WebView has
            // painted its progress message and responded to a privacy action.
            Class<?> writer = getTargetContext().getClassLoader().loadClass(APP + ".JournalStore");
            synchronized (writer) {
                click("#entry .end .primary");
                SystemClock.sleep(600);
                if (!js("return !!$('#entry[inert]') && !!$('dialog > .spoken')?.textContent"))
                    throw new AssertionError("WebView stalled during a blocked save");
                if (!js("window.dispatchEvent(new Event('mahora-background'));" +
                        "$('#coverLock')?.click();return !!$('#screenCover')?.open && !$('#uncover')"))
                    throw new AssertionError("could not cover and lock during a save");
                checkAccessibleCover();
            }
            expect("$('#unlock') && !$('#entry') && !document.body.innerText.includes('More recent entry')",
                    "lock after pending edit");
            js("$('#unlock input').value='synthetic-journal-test';return true");
            click("#unlock .primary");
            click("nav [value=Journal]");
            expect("!$('dialog').open && $('.excerpt')?.textContent==='More recent entry'", "update entry after lock");
            result.putString("blockedSave","PASS progress, cover, lock, unlock and persisted edit while writer was held");
            click("header [data-do=settings]");
            expect("$('.protection.secure') && $('#settings .end').hidden && !$('.cyclePrefs').open", "compact encrypted settings");
            click(".shortcutRow");
            expect("document.querySelectorAll('#todaySetup [name=shortcut]:checked').length===3", "default Today shortcuts");
            click("#todaySetup [value=periods]");
            expect("!$('#todaySetup input:checked') && $('#todaySetup .primary:enabled')", "period-only preview");
            click("#todaySetup .secondary");
            expect("$('.dataPrefs') && $('#settings .end').hidden", "return to Settings");
            click(".dataPrefs summary");
            expect("$('.dataPrefs').open && $('[data-do=restore]').offsetHeight", "backup controls");
            click("[data-do=restore]");
            expect("$('#restore')", "open backup form");
            js("const dt=new DataTransfer();dt.items.add(new File([window.qaBackup],'backup.json'));" +
                    "$('#restore [name=file]').files=dt.files;delete window.qaBackup;" +
                    "$('#restore [name=file]').dispatchEvent(new Event('change'));" +
                    "$('#restore [name=password]').value='synthetic-journal-test';return true");
            click("#restore .primary");
            expect("$('#backupReview') && !$('#applyRestore')", "verification only");
            click("[data-do=reviewRestore]");
            expect("$('#applyRestore .primary').disabled", "restore requires confirmation");
            click("[data-do=backToBackup]");
            click("[data-do=selectImport]");
            click("[data-pick=missing]");
            expect("document.querySelectorAll('[data-item]:checked').length===1", "select only missing");
            click("#selectImport .primary");
            click("#applyImport .primary");
            expect("!$('dialog').open && $('.excerpt')?.textContent==='More recent entry'", "preserve note");
            click(".entryrow");
            expect("$('#entry [name=pain][aria-pressed=true]')?.value==='0'", "import zero pain");
            expect("$('#entry [name=impact][value=Sleep]')?.getAttribute('aria-pressed')==='true'", "preserved impact");
            click("#entry .modalhead button");
            click("nav [value=Insights]");
            click("[data-do=addPeriods]");
            for (int days : new int[]{56, 28}) {
                if (days == 28) click("[data-do=morePeriods]");
                expect("$('.historyRange:last-child input')", "first day");
                js("const d=new Date();d.setDate(d.getDate()-" + days + ");" +
                        "const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');" +
                        "$('.historyRange:last-child input').value=date;return true");
            }
            click("#addPeriods .primary");
            expect("document.querySelectorAll('.rangeResults li').length===2 && !$('.rangeConfirm')", "two additions");
            click("#periodReview .primary");
            expect("!$('dialog').open && $('.cycleRecords summary span')?.textContent==='3' && !$('.periodHistory')", "preserved today");
            click(".cycleRecords summary");
            expect("document.querySelectorAll('.periodHistory tbody tr').length===3 && !$('#comparison')", "period history");
            expect("document.querySelectorAll('.lengthBar').length===2 && $('.lengthBar:last-child[aria-pressed=true]')", "completed intervals");
            click(".lengthBar:first-child");
            expect("$('.lengthDetail').value===$('.lengthBar:first-child').value", "selected length details");
            click(".chartChoice[value=comparison]");
            expect("$('.compareTab') && !$('.compareDay')", "comparison overview");
            click(".compareTab[value=first]");
            expect("document.querySelectorAll('.compareDay').length===14", "cycle comparison");
            click(".chartChoice[value=dailyImpact]");
            expect("!$('#comparison') && $('#impactDays')", "switch to impact");
            click(".chartBack");
            expect("!$('#dailyImpact') && document.activeElement.value==='dailyImpact'", "return to chart choices");
            click("[data-do=report]");
            expect("$('#reportFormat')", "report format");
            click("#reportFormat [value=timeline]");
            click("#summary .primary");
            expect("document.querySelectorAll('.timelineRow').length===3 && !$('.report section') && !$('.report .note')", "period timeline");
            click("#preview .fileToggle");
            expect("!$('#reportText').hidden && $('#reportText').textContent.startsWith('Mahora | Visit summary') && !$('#reportText').textContent.includes('More recent entry')", "private file preview");
            click("#preview .fileToggle");
            expect("$('#reportText').hidden && !$('.report').hidden", "return to summary");
            click("#preview .modalhead button");
            expect("!$('dialog').open", "close preview");
            click("[data-do=estimateReview]");
            expect("$('.pastRanges') && !$('.pastRanges').open && !$('.reviewScore')", "compact review");
            click(".pastRanges > summary");
            expect("$('.reviewScore strong')?.textContent==='1 of 1' && $('.estimateRow.skipped')", "estimate comparison");
            click(".estimateRow.inside summary");
            click(".estimateRow.inside [data-do=reviewDate]");
            expect("$('.date.today.selected') && !$('dialog').open", "open actual start");
            click("[data-do=weekView]");
            expect("document.querySelectorAll('.agendaDay').length===7", "weekly agenda");
            js("const layer=$('#monthLayer');layer.value='pain';layer.dispatchEvent(new Event('change',{bubbles:true}));return true");
            expect("$('.date.today .score.zero')", "calendar distinguishes zero pain");
            click("[data-do=monthView]");
            click("[data-do=markPeriod]");
            click(".date.today");
            expect("$('.date.today.previewBand') && !$('[data-do=reviewMark]').disabled", "period preview");
            click(".rangeBar .flowDaysOpen");
            click(".amountDay [value=Medium]");
            click("#flowDays .primary");
            expect("document.querySelectorAll('.previewBand .amount i').length===2", "calendar previews medium flow");
            click("[data-do=reviewMark]");
            expect("$('#periodReview [name=confirmFlow]')", "replacing heavy flow requires confirmation");
            click("#periodReview .secondary");
            expect("!$('dialog').open && document.querySelectorAll('.previewBand .amount i').length===2", "calendar kept the draft");
            click(".rangeBar [data-do=cancelMark]");
            expect("$('.date.today.period') && !$('.rangeBar')", "canceled preview");
            click(".calendarCycle");
            expect("document.querySelectorAll('.cycleCell').length===1 && $('.cycleCell.bleed')", "current cycle");
            js("const m=$('#cycleMeasure');m.value='pain';m.dispatchEvent(new Event('change',{bubbles:true}));return true");
            expect("$('.cycleCell.zero')", "zero pain");
            click(".cycleMode [data-mode=dates]");
            expect("$('.recordedDate') && !$('.cycleCell')", "recorded pain dates");
            click(".recordedDate");
            expect("$('.cycleCell.zero[aria-pressed=true]')", "return to selected day");
            click("[data-step=previous]");
            expect("document.querySelectorAll('.cycleCell').length===28 && $('.cycleCell.unlogged')", "completed cycle");
            click(".cycleCell:nth-child(16)");
            click(".cycleDetail [data-do=reviewDate]");
            expect("!$('dialog').open && $('.calendarCycle').textContent.includes('Cycle day 16')", "open cycle day");
            click("nav [value=Calendar]");
            expect("$('.calendarCycle').textContent.includes('Cycle day 16')", "reselect Calendar keeps date");
            checkTextZoom(".monthGrid, .calendarCycle, nav", "Calendar");
            click("nav [value=Today]");
            click("header [data-do=settings]");
            click(".cyclePrefs summary");
            js("const s=$('#settings [name=calendar]');s.value='fa';s.dispatchEvent(new Event('change',{bubbles:true}));return true");
            click("#settings .end .primary");
            expect("!$('dialog').open", "use Solar Hijri dates");
            click("footer .language");
            expect("document.documentElement.lang==='fa'", "Persian entry language");
            click("[data-do=log]");
            expect("$('#entry .dateButton') && !$('#entry .dateParts option')", "deferred Solar Hijri options");
            js("window.pickerDay=$('#entry').entryDate;window.pickerJournal=MahoraJournal.read();return true");
            click("#entry .expandDates");
            tapVisible("#entry .dateButton");
            expect("document.hasFocus() && $('#entry .picker:not([hidden]) [data-part=year]:focus') && $('#entry .dateButton[aria-expanded=true]')",
                    "Solar Hijri selector focused");
            js("const y=$('#entry [data-part=year]');y.selectedIndex=1;y.dispatchEvent(new Event('change',{bubbles:true}));return true");
            sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK);
            expect("$('#entry .dateButton[aria-expanded=false]:focus') && !$('#entry .dateParts option') && " +
                    "$('#entry').entryDate===pickerDay && $('#entry').elements.date.value===pickerDay && MahoraJournal.read()===pickerJournal",
                    "native Back discards only the pending date");
            click("#entry .modalhead button");
            expect("!$('dialog').open", "dismiss unchanged editor");
            click("footer .language");
            expect("document.documentElement.lang==='en'", "restore display language");
            result.putString("picker","PASS Persian date picker, native Back, focus, unchanged day and journal");
            click("header [data-do=lock]");
            click("[data-do=erase]");
            expect("$('#erase .primary:disabled')", "confirmation required before erasing");
            js("const input=$('#erase [name=confirm]');input.value='ERASE';input.dispatchEvent(new Event('input',{bubbles:true}));return true");
            click("#erase .primary");
            expect("$('.startDates') && emptyStore() && MahoraJournal.read()==='0'", "native erasure and reset");
            result.putString("erasure", "PASS native journal cleared");
            result.putString("journal", "PASS Back, unsaved entry review, cancel deletion, encrypted journal, undo, redo, filters, lock, selective import, impact, note preservation, past periods, period timeline, estimate review, week, pain layer, period preview and cycle details");
            finish(Activity.RESULT_OK, result);
        } catch (Throwable error) {
            result.putString(stage == null ? "journal" : "transfer".equals(stage) ? "transfer" : "history".equals(stage) ? "history" : "rescue".equals(stage) ? "rescue" : "upgrade", error instanceof AssertionError ? error.getMessage() : error.getClass().getSimpleName());
            finish(Activity.RESULT_CANCELED, result);
        }
    }
}
