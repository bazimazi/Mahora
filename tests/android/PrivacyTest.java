package app.mahora.privacytest;

import android.app.Activity;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.Intent;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityRecord;
import android.webkit.WebView;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

// Separate test APK, for a disposable emulator with a fresh debug install only.
// Never log a field value, node, event or hierarchy. Never submit a journal.
public final class PrivacyTest extends Instrumentation {
    private static final String APP = "app.mahora.tracker";
    private final String marker = "Test" + UUID.randomUUID().toString().substring(0, 12);
    private final AtomicInteger edits = new AtomicInteger();
    private final AtomicInteger events = new AtomicInteger();
    private final AtomicInteger textEvents = new AtomicInteger();
    private final AtomicInteger passwordEvents = new AtomicInteger();
    private final AtomicInteger leaks = new AtomicInteger();
    private UiAutomation automation;
    private WebView web;

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        start();
    }

    private static void check(boolean ok, String what) {
        if (!ok) throw new AssertionError(what);
    }

    private static WebView findWebView(View view) {
        if (view instanceof WebView) return (WebView)view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup)view;
            for (int i=0; i<group.getChildCount(); i++) {
                WebView found = findWebView(group.getChildAt(i));
                if (found != null) return found;
            }
        }
        return null;
    }

    private boolean js(String script) throws Exception {
        ArrayBlockingQueue<String> answer = new ArrayBlockingQueue<>(1);
        runOnMainSync(() -> web.evaluateJavascript(script, s -> answer.offer(String.valueOf(s))));
        return "true".equals(answer.poll(5, TimeUnit.SECONDS));
    }

    private void checkText(CharSequence value, boolean password) {
        if (value == null || value.length() == 0) return;
        String s = value.toString();
        if (s.contains(marker) || (password && !s.matches("\u2022+"))) leaks.incrementAndGet();
    }

    private void inspect(AccessibilityRecord record) {
        checkText(record.getBeforeText(), record.isPassword());
        checkText(record.getContentDescription(), false);
        for (CharSequence s : record.getText()) checkText(s, record.isPassword());
    }

    private void event(AccessibilityEvent e) {
        if (!APP.contentEquals(String.valueOf(e.getPackageName()))) return;
        events.incrementAndGet();
        if(e.isPassword()) passwordEvents.incrementAndGet();
        if(e.getEventType()==AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED)textEvents.incrementAndGet();
        if (e.getEventType()==AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED && e.isPassword()) edits.incrementAndGet();
        inspect(e);
        for (int i=0; i<e.getRecordCount(); i++) inspect(e.getRecord(i));
    }

    private void walk(AccessibilityNodeInfo node, List<AccessibilityNodeInfo> fields) {
        if (node == null || !APP.equals(String.valueOf(node.getPackageName()))) return;
        if (node.isPassword()) fields.add(node);
        checkText(node.getText(),node.isPassword() && !node.isShowingHintText());
        checkText(node.getHintText(), false);
        checkText(node.getContentDescription(), false);
        checkText(node.getExtras().toString(), false);
        for (int i=0;i<node.getChildCount();i++) walk(node.getChild(i),fields);
    }

    private List<AccessibilityNodeInfo> fields() {
        for (int attempt=0;attempt<30;attempt++) {
            List<AccessibilityNodeInfo> result=new ArrayList<>();
            walk(automation.getRootInActiveWindow(),result);
            if (result.size()==2) return result;
            SystemClock.sleep(200);
        }
        throw new AssertionError("Expected two accessible password fields");
    }

    private void exercise(boolean fa) throws Exception {
        String[] names = fa ? new String[]{"عبارت عبور","تکرار عبارت عبور"} :
            new String[]{"Passphrase","Repeat passphrase"};
        // A permission prompt or a screen reader overlay can background the activity at startup.
        // Wait for it to be visible, then uncover the empty test journal before the first action.
        for (int attempt=0;attempt<80;attempt++) {
            if (js("!document.hidden && !!document.querySelector('.mood')")) break;
            SystemClock.sleep(200);
        }
        js("document.querySelector('#uncover')?.click(); true");
        check(js("!document.hidden && !document.querySelector('#screenCover')"),"Test journal is still covered");
        js("document.querySelector('.mood').click(); true");
        for (int attempt=0;attempt<30 && !js("!!document.querySelector('#privacy')");attempt++) SystemClock.sleep(150);
        check(js("!!document.querySelector('#privacy')"),"Open privacy prompt");
        SystemClock.sleep(600);
        int startEdits = edits.get();
        for (int i=0;i<2;i++) {
            AccessibilityNodeInfo field = fields().get(i);
            for(int j=0;j<20;j++) {
                field=fields().get(i);
                field.refresh();
                if(names[i].equals(String.valueOf(field.getHintText())) || names[i].equals(String.valueOf(field.getContentDescription())))break;
                SystemClock.sleep(100);
            }
            check(field.isEditable() && field.isFocusable() && field.isEnabled(), "Missing edit or focus support");
            check(names[i].contentEquals(String.valueOf(field.getHintText())) ||
                  names[i].contentEquals(String.valueOf(field.getContentDescription())) ||
                  (field.getLabeledBy()!=null && names[i].contentEquals(String.valueOf(field.getLabeledBy().getText()))),
                  "Missing localized password field label");
            check(field.getText()==null || field.getText().length()==0 || field.isShowingHintText(),"Empty field looks filled");
            check(field.performAction(AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS) || field.isAccessibilityFocused(),
                "Accessibility focus failed");
            check(field.performAction(AccessibilityNodeInfo.ACTION_FOCUS) || field.isFocused(),"Input focus failed");
            SystemClock.sleep(350);
            for (String value : new String[]{marker+"Z",marker}) {
                Bundle args = new Bundle();
                args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,value);
                if(value.equals(marker)) {
                    sendKeyDownUpSync(KeyEvent.KEYCODE_MOVE_END);
                    sendKeyDownUpSync(KeyEvent.KEYCODE_DEL);
                } else {
                    check(field.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,args),"Accessible edit failed");
                }
                String correct="document.querySelectorAll('#privacy input[type=password]')["+i+"].value==='"+value+"'";
                for(int attempt=0;attempt<25&&!js(correct);attempt++) SystemClock.sleep(120);
                check(js(correct),"Accessibility input did not reach the form");
                for(int attempt=0;attempt<20;attempt++) {
                    SystemClock.sleep(120);
                    field = fields().get(i);
                    if (field.refresh() && field.getText()!=null && field.getText().length()==value.length()) break;
                }
                check(field.getText()!=null && field.getText().length()==value.length(),"Incorrect accessible length");
                checkText(field.getText(),true);
                check(leaks.get()==0,"Unexpected password text in a node or event");
            }
        }
        SystemClock.sleep(500);
        check(edits.get()>startEdits,"No password change events. Run this test with TalkBack enabled.");
        check(js("document.querySelector('#privacy .modalhead button').click(); true"), "Close privacy prompt");
        SystemClock.sleep(300);
        check(js("!document.querySelector('dialog').open && !localStorage.getItem('mahora-v1') && ['-','0'].includes(MahoraJournal.read())"),"Unexpected save");
    }

    @Override public void onStart() {
        Bundle result=new Bundle();
        try {
            automation=getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
            check(automation!=null,"Could not connect to UI automation");
            AccessibilityServiceInfo config=automation.getServiceInfo();
            config.eventTypes=AccessibilityEvent.TYPES_ALL_MASK;
            config.feedbackType=AccessibilityServiceInfo.FEEDBACK_SPOKEN;
            config.notificationTimeout=0;
            automation.setServiceInfo(config);
            automation.setOnAccessibilityEventListener(this::event);
            Intent intent=new Intent().setClassName(APP,APP+".MainActivity").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            Activity activity=startActivitySync(intent);
            runOnMainSync(()->web=findWebView(activity.findViewById(android.R.id.content)));
            for(int i=0;i<60&&!js("!!document.querySelector('.hero')");i++) SystemClock.sleep(200);
            check(js("!!document.querySelector('.hero') && !localStorage.getItem('mahora-v1') && ['-','0'].includes(MahoraJournal.read())"),
                "Use a clean disposable emulator with no journal");
            boolean fa=js("document.documentElement.lang==='fa'");
            exercise(fa);
            js("document.querySelector('header .language').click(); true");
            exercise(!fa);
            js("document.querySelector('header .language').click(); true");
            check(js("document.documentElement.lang==='fa'")==fa,"Restore language");
            SystemClock.sleep(1000);
            check(leaks.get()==0,"Unexpected unmasked text");
            result.putString("privacy","PASS English and Persian, masked edits, accessible labels and focus");
            result.putInt("passwordEvents",edits.get());
            finish(Activity.RESULT_OK,result);
        } catch(Throwable error) {
            result.putString("privacy",error instanceof AssertionError?error.getMessage():error.getClass().getSimpleName());
            result.putInt("passwordEvents",edits.get());
            result.putInt("unexpectedText",leaks.get());
            result.putInt("allAppEvents",events.get());
            result.putInt("allTextEvents",textEvents.get());
            result.putInt("allPasswordEvents",passwordEvents.get());
            finish(Activity.RESULT_CANCELED,result);
        }
    }
}
