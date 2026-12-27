package app.mahora.tracker;

import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityNodeProvider;
import android.view.accessibility.AccessibilityRecord;
import android.webkit.WebView;
import android.widget.FrameLayout;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Keep the WebView's accessible HTML controls intact while masking passphrase values. */
final class JournalWebView extends WebView {
    private PasswordNodes provider;

    JournalWebView(Context context) {
        super(context);
    }

    private static CharSequence mask(CharSequence value) {
        if (value == null || value.length() == 0) return value;
        // Android selection positions use UTF-16 offsets. Preserve them without
        // forwarding the original Spans or text to the accessibility client.
        char[] bullets = new char[value.length()];
        Arrays.fill(bullets, '\u2022');
        return new String(bullets);
    }

    @Override public AccessibilityNodeProvider getAccessibilityNodeProvider() {
        AccessibilityNodeProvider source = super.getAccessibilityNodeProvider();
        if (source == null) {
            provider = null;
            return null;
        }
        if (provider == null || provider.source != source) provider = new PasswordNodes(source);
        return provider;
    }

    private static final class PasswordNodes extends AccessibilityNodeProvider {
        final AccessibilityNodeProvider source;

        PasswordNodes(AccessibilityNodeProvider source) {
            this.source = source;
        }

        private AccessibilityNodeInfo protect(AccessibilityNodeInfo node) {
            if (node != null && node.isPassword()) {
                node.setText(mask(node.getText()));
                // WebView can concatenate the visible label and its identical
                // fallback placeholder. Keep a single localized hint for TalkBack.
                CharSequence hint = node.getHintText();
                if (hint != null) {
                    String text = hint.toString();
                    int mid = text.length() / 2;
                    if (mid > 0 && text.length() % 2 == 1 && text.charAt(mid) == ' '
                            && text.regionMatches(0, text, mid + 1, mid)) {
                        node.setHintText(text.substring(0, mid));
                    }
                }
            }
            return node;
        }

        @Override public AccessibilityNodeInfo createAccessibilityNodeInfo(int id) {
            return protect(source.createAccessibilityNodeInfo(id));
        }

        @Override public AccessibilityNodeInfo findFocus(int focus) {
            return protect(source.findFocus(focus));
        }

        @Override public List<AccessibilityNodeInfo> findAccessibilityNodeInfosByText(String text, int id) {
            List<AccessibilityNodeInfo> nodes = source.findAccessibilityNodeInfosByText(text, id);
            if (nodes == null) return null;
            List<AccessibilityNodeInfo> results = new ArrayList<>();
            // A match against a password value could disclose it even if the
            // returned string was masked. Labels remain separate text nodes.
            for (AccessibilityNodeInfo node : nodes) {
                if (!node.isPassword()) results.add(node);
            }
            return results;
        }

        @Override public void addExtraDataToAccessibilityNodeInfo(int id, AccessibilityNodeInfo node,
                                                                  String key, Bundle args) {
            source.addExtraDataToAccessibilityNodeInfo(id, node, key, args);
            protect(node);
        }

        @Override public boolean performAction(int id, int action, Bundle arguments) {
            return source.performAction(id, action, arguments);
        }
    }

    // Virtual descendants send events through the WebView's parent. Mask both
    // sides of an edit, including deletion, while preserving counts and focus.
    static final class Container extends FrameLayout {
        Container(JournalWebView web) {
            super(web.getContext());
            addView(web, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        }

        private static void protect(AccessibilityRecord record) {
            if (!record.isPassword()) return;
            record.setBeforeText(mask(record.getBeforeText()));
            List<CharSequence> text = record.getText();
            for (int i = 0; i < text.size(); i++) text.set(i, mask(text.get(i)));
        }

        @Override public boolean onRequestSendAccessibilityEvent(View child, AccessibilityEvent event) {
            protect(event);
            for (int i = 0; i < event.getRecordCount(); i++) protect(event.getRecord(i));
            return super.onRequestSendAccessibilityEvent(child, event);
        }
    }
}
