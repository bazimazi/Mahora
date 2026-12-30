package app.mahora.tracker;

import android.content.Context;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Objects;

// Only the bundled WebView can call this bridge. All instances use the same
// monitor because AtomicFile does not provide reader or writer locking.
public final class JournalStore {
    private final AtomicFile journal;
    private static final String ERROR = "!";
    private long sequence;
    private String ticket;
    private String outcome;
    private final Runnable completed;

    public JournalStore(Context context) { this(context, null); }

    JournalStore(Context context, Runnable completed) {
        this.completed = completed;
        journal = new AtomicFile(new File(context.getNoBackupFilesDir(), "journal-v1"));
    }

    // "-" means no native journal yet. "0" is a committed erasure marker
    // so a delayed legacy WebView deletion cannot resurrect old records.
    @JavascriptInterface public String read() {
        synchronized (JournalStore.class) {
            try {
                String value = new String(journal.readFully(), StandardCharsets.UTF_8);
                return value.isEmpty() ? ERROR : value;
            } catch (FileNotFoundException e) {
                File base = journal.getBaseFile();
                return base.exists() || new File(base.getPath()+".bak").exists() ? ERROR : "-";
            } catch (IOException | RuntimeException e) {
                return ERROR;
            }
        }
    }

    @JavascriptInterface public String replace(String expected, String next) {
        synchronized (JournalStore.class) {
            if (next == null || (!"0".equals(next) && !next.startsWith("{"))) return "error";
            String current = read();
            if (ERROR.equals(current)) return "error";
            if (!Objects.equals(current,expected)) return "changed";
            FileOutputStream out = null;
            try {
                out = journal.startWrite();
                out.write(next.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
                journal.finishWrite(out);
            } catch (IOException | RuntimeException e) {
                if (out != null) journal.failWrite(out);
                return "error";
            }
            return next.equals(read()) ? "ok" : "error";
        }
    }

    // A WebView bridge call blocks JavaScript until it returns. Keep disk
    // sync and verification off that call for routine edits. Only the small
    // result state uses this instance's lock, never the file's class lock.
    @JavascriptInterface public synchronized String beginReplace(String expected, String next) {
        if ("pending".equals(outcome) || expected == null || !expected.startsWith("{")
                || next == null || !next.startsWith("{")) return null;
        ticket = Long.toString(++sequence);
        outcome = "pending";
        try {
            new Thread(() -> {
                String result = "error";
                try {
                    result = replace(expected, next);
                } finally {
                    synchronized (JournalStore.this) { outcome = result; }
                    // Wake the UI only after publishing the verified receipt.
                    // Never call the host while holding the file or result lock.
                    if (completed != null) completed.run();
                }
            }, "Mahora journal writer").start();
        } catch (RuntimeException e) {
            outcome = "error";
        }
        return ticket;
    }

    @JavascriptInterface public synchronized String writeStatus(String id) {
        return ticket != null && ticket.equals(id) ? outcome : "error";
    }
}
