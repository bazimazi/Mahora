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
    public JournalStore(Context context) {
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
}
