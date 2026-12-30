package app.mahora.tracker;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private static final Pattern ASSET = Pattern.compile("/[a-z0-9-]+\\.[a-z0-9]+");
    private static final int OPEN = 1, SAVE = 2;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String pending;
    private String pendingId;
    private final AtomicBoolean verifying = new AtomicBoolean();
    private boolean dialogOpen;
    public final class Navigation {
        @JavascriptInterface public void dialogOpen(boolean open) {
            runOnUiThread(() -> {
                if (isDestroyed() || isFinishing() || !HOME.equals(web.getUrl()) || open == dialogOpen) return;
                dialogOpen = open;
                if (Build.VERSION.SDK_INT >= 33) BackApi.update(MainActivity.this, open);
            });
        }
    }

    // Keep references to API 33 types out of the legacy activity's fields.
    private static final class BackApi {
        static void update(MainActivity activity, boolean open) {
            android.window.OnBackInvokedDispatcher dispatcher = activity.getOnBackInvokedDispatcher();
            if (open) {
                android.window.OnBackInvokedCallback callback = activity::closePanel;
                activity.backCallback = callback;
                dispatcher.registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
            } else if (activity.backCallback != null) {
                dispatcher.unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback) activity.backCallback);
                activity.backCallback = null;
            }
        }
    }
    private Object backCallback;
    private void closePanel() {
        if (HOME.equals(web.getUrl()))
            web.evaluateJavascript("window.dispatchEvent(new Event('mahora-back'))", null);
    }
    @Override public void onBackPressed() {
        if (dialogOpen) closePanel();
        else super.onBackPressed();
    }

    // Only bundled top-level assets can be served. There is no Internet permission.
    private final class LocalClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !HOME.equals(request.getUrl().toString());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            String path = uri.getPath();
            if ("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getAuthority())
                    && path != null && ASSET.matcher(path).matches()) {
                String mime;
                switch (path.substring(path.lastIndexOf('.')+1)) {
                    case "html": mime = "text/html"; break;
                    case "css": mime = "text/css"; break;
                    case "js": mime = "text/javascript"; break;
                    case "png": mime = "image/png"; break;
                    case "jpg": mime = "image/jpeg"; break;
                    case "svg": mime = "image/svg+xml"; break;
                    case "woff2": mime = "font/woff2"; break;
                    case "txt": mime = "text/plain"; break;
                    default: mime = "application/manifest+json";
                }
                try {
                    return new WebResourceResponse(mime, mime.startsWith("image/") || mime.startsWith("font/") ? null : "UTF-8",
                        getAssets().open(path.substring(1)));
                } catch (IOException ignored) {}
            }
            return new WebResourceResponse("text/plain", "UTF-8", null);
        }
    }

    private void fileResult(String id, String outcome) {
        runOnUiThread(() -> {
            if (!isDestroyed() && HOME.equals(web.getUrl()))
                web.evaluateJavascript("window.dispatchEvent(new CustomEvent('mahora-file',{detail:'file:"
                        + id + ":" + outcome + "'}))", null);
        });
    }

    public final class Files {
        @JavascriptInterface public void save(String id, String text) {
            chooseDestination(id, text, false, "Mahora.json");
        }

        @JavascriptInterface public void saveRecovery(String id, String text) {
            chooseDestination(id, text, false, "Mahora-recovery.json");
        }

        @JavascriptInterface public void saveReport(String id, String text) {
            chooseDestination(id, text, true, "Visit-summary.txt");
        }

        private void chooseDestination(String id, String text, boolean report, String filename) {
            if (id == null || !id.matches("[0-9a-f]{32}")) return;
            if (text == null || text.length() > (report ? 2000000 : 10000000)
                    || !text.startsWith(report ? "Mahora | Visit summary\n" : "{\"format\":\"mahora-1\"")) {
                fileResult(id, "failed");
                return;
            }
            runOnUiThread(() -> {
                if (!HOME.equals(web.getUrl())) return;
                if (pending != null) {
                    fileResult(id, "failed");
                    return;
                }
                pending = text;
                pendingId = id;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(report ? "text/plain" : "application/json")
                        .putExtra(Intent.EXTRA_TITLE, filename);
                try {
                    startActivityForResult(intent, SAVE);
                    protectScreen();
                } catch (android.content.ActivityNotFoundException | SecurityException e) {
                    pending = pendingId = null;
                    fileResult(id, "failed");
                }
            });
        }
    }

    public final class ReminderBridge {
        @JavascriptInterface public void setPersian(boolean fa) {
            getSharedPreferences("display",MODE_PRIVATE).edit().putBoolean("fa",fa).apply();
        }
        @JavascriptInterface public String time() { return Reminders.time(MainActivity.this); }
        @JavascriptInterface public int days() { return Reminders.days(MainActivity.this); }
        @JavascriptInterface public boolean sentToday() { return Reminders.sentToday(MainActivity.this); }
        @JavascriptInterface public boolean allowed() { return Reminders.allowed(MainActivity.this); }
        @JavascriptInterface public boolean setSchedule(String value, int days) {
            return Reminders.setSchedule(MainActivity.this, value, days);
        }
        @JavascriptInterface public void ask() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                        != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 3);
                } else permissionResult();
            });
        }
    }

    private void journalReady() {
        runOnUiThread(() -> {
            if (!isDestroyed() && !isFinishing() && HOME.equals(web.getUrl()))
                web.evaluateJavascript("window.dispatchEvent(new Event('mahora-write-ready'))", null);
        });
    }

    private void permissionResult() {
        if(HOME.equals(web.getUrl())) web.evaluateJavascript("window.dispatchEvent(new Event('mahora-permission'))",null);
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==3) permissionResult();
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        JournalWebView journal = new JournalWebView(this);
        web = journal;
        web.setBackgroundColor(Color.rgb(252,249,248));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try {
                    startActivityForResult(intent, OPEN);
                    protectScreen();
                } catch (android.content.ActivityNotFoundException | SecurityException e) {
                    picker = null;
                    callback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, Reminders.persian(MainActivity.this)
                            ? "انتخاب فایل در دسترس نیست" : "File picker unavailable", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Files(), "MahoraFiles");
        web.addJavascriptInterface(new JournalStore(this, this::journalReady), "MahoraJournal");
        web.addJavascriptInterface(new Navigation(), "MahoraNavigation");
        web.addJavascriptInterface(new ReminderBridge(), "MahoraReminders");
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().getInsetsController().setSystemBarsAppearance(24,24);
            web.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                android.view.ViewGroup.MarginLayoutParams p = (android.view.ViewGroup.MarginLayoutParams)v.getLayoutParams();
                if (p.leftMargin != bars.left || p.topMargin != bars.top ||
                        p.rightMargin != bars.right || p.bottomMargin != bars.bottom) {
                    p.setMargins(bars.left,bars.top,bars.right,bars.bottom);
                    v.setLayoutParams(p);
                }
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(new JournalWebView.Container(journal));
        web.loadUrl(HOME);
        // Start loading local files before checking the alarm service.
        Reminders.ensureScheduled(this);
    }

    private void protectScreen() {
        if (web != null && HOME.equals(web.getUrl()))
            web.evaluateJavascript("window.dispatchEvent(new Event('mahora-background'))",null);
    }

    @Override protected void onStop() {
        protectScreen();
        super.onStop();
    }

    // Keep provider IO off the UI thread. A remote provider can hang on a read.
    // Report uncertainty once, and allow at most one outstanding read per activity.
    private void verifyExport(Uri destination, byte[] bytes, String id) {
        if (!verifying.compareAndSet(false, true)) {
            fileResult(id, "unchecked");
            return;
        }
        AtomicBoolean finished = new AtomicBoolean();
        Runnable timeout = () -> {
            if (finished.compareAndSet(false, true)) fileResult(id, "unchecked");
        };
        android.os.Handler main = new android.os.Handler(getMainLooper());
        main.postDelayed(timeout, 10000);
        try {
            String result = ExportCheck.compare(() -> getContentResolver().openInputStream(destination), bytes);
            if (finished.compareAndSet(false, true)) fileResult(id, result);
        } finally {
            main.removeCallbacks(timeout);
            verifying.set(false);
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent intent) {
        super.onActivityResult(code, result, intent);
        // A floating picker may have left this activity visible throughout.
        // Apply the user's privacy choice before handing a file back to the page.
        if ((code == OPEN && picker != null) || (code == SAVE && pending != null)) protectScreen();
        Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (code == OPEN && picker != null) {
            picker.onReceiveValue(uri==null ? null : new Uri[]{uri});
            picker = null;
        }
        if (code == SAVE && pending != null) {
            String text = pending;
            final String id = pendingId;
            pending = pendingId = null;
            if (uri == null) {
                fileResult(id, result == RESULT_CANCELED ? "cancelled" : "failed");
                return;
            }
            final Uri destination = uri;
            new Thread(() -> {
                byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
                try (OutputStream out = getContentResolver().openOutputStream(destination, "wt")) {
                    if (out == null) throw new IOException();
                    out.write(bytes);
                } catch (IOException | RuntimeException ex) {
                    fileResult(id, "failed");
                    return;
                }
                verifyExport(destination, bytes, id);
            }).start();
        }
    }
}
