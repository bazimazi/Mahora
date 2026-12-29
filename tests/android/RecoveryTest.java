package app.mahora.privacytest;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Context;
import android.content.ContextWrapper;
import android.os.Bundle;
import android.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

// Two instrumentation processes, one unique scratch directory. The store
// comes from the installed APK. Never open the app's actual journal path.
public final class RecoveryTest extends Instrumentation {
    private static final String ORIGINAL = "{\"synthetic\":\"before\"}";
    private static final String EDIT = "{\"synthetic\":\"after\"}";
    private String runId, stage;
    private FileOutputStream interrupted;

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        runId = args.getString("run");
        stage = args.getString("stage");
        start();
    }

    private static void require(boolean passed, String message) {
        if (!passed) throw new AssertionError(message);
    }

    private static String completed(Object store, java.lang.reflect.Method status, String ticket) throws Exception {
        require(ticket != null, "writer refused edit");
        for (int attempt=0; attempt<200; attempt++) {
            String value = (String)status.invoke(store,ticket);
            if (!"pending".equals(value)) return value;
            android.os.SystemClock.sleep(50);
        }
        throw new AssertionError("writer did not finish");
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        try {
            require(runId != null && runId.matches("[0-9a-f]{32}"), "missing test identifier");
            Context target = getTargetContext();
            File dir = new File(target.getCacheDir().getCanonicalFile(), "recovery-" + runId);
            require(dir.getCanonicalFile().equals(dir.getAbsoluteFile()), "unexpected path");
            boolean seed = "interrupt".equals(stage);
            require(seed ? dir.mkdir() : "recover".equals(stage) && dir.isDirectory(), "scratch directory");
            Context isolated = new ContextWrapper(target) {
                @Override public File getNoBackupFilesDir() { return dir; }
            };
            Class<?> type = target.getClassLoader().loadClass("app.mahora.tracker.JournalStore");
            Object store = type.getConstructor(Context.class).newInstance(isolated);
            var read = type.getMethod("read");
            var replace = type.getMethod("replace", String.class, String.class);
            File base = new File(dir,"journal-v1");
            if (seed) {
                require("-".equals(read.invoke(store)), "scratch store occupied");
                require("ok".equals(replace.invoke(store,"-",ORIGINAL)), "initial write");
                require(base.isFile(), "expected isolated file");
                // Leave a partial write in progress until Android terminates
                // this instrumentation process. Deliberately omit finishWrite.
                interrupted = new AtomicFile(base).startWrite();
                interrupted.write(EDIT.substring(0,8).getBytes(StandardCharsets.UTF_8));
                interrupted.getFD().sync();
            } else {
                require(ORIGINAL.equals(read.invoke(store)), "lost committed journal");
                require("changed".equals(replace.invoke(store,EDIT,"0")), "stale erase accepted");
                require(ORIGINAL.equals(read.invoke(store)), "stale erase changed journal");
                var begin = type.getMethod("beginReplace", String.class, String.class);
                var status = type.getMethod("writeStatus", String.class);
                String ticket;
                String other = "{\"synthetic\":\"other\"}";
                synchronized (type) {
                    // Hold the real file lock. The bridge must still return, and
                    // a second writer winning the race must keep its own edit.
                    ticket = (String)begin.invoke(store,ORIGINAL,EDIT);
                    require("pending".equals(status.invoke(store,ticket)), "did not wait for writer");
                    require(begin.invoke(store,ORIGINAL,EDIT) == null, "overlapping edit accepted");
                    require("error".equals(status.invoke(store,"unknown")), "wrong ticket accepted");
                    require("ok".equals(replace.invoke(store,ORIGINAL,other)), "concurrent edit failed");
                }
                require("changed".equals(completed(store,status,ticket)), "concurrent edit lost");
                require(other.equals(read.invoke(store)), "stale edit overwrote file");
                String retry = (String)begin.invoke(store,other,EDIT);
                require("error".equals(status.invoke(store,ticket)), "old result reused");
                require("ok".equals(completed(store,status,retry)), "retry failed");
                result.putString("writer","PASS pending, overlapping edit, concurrent replacement, stale ticket and retry");
                require(EDIT.equals(read.invoke(store)), "retry did not persist");
                require("ok".equals(replace.invoke(store,EDIT,"0")), "marker failed");
                require("0".equals(read.invoke(store)), "missing erasure marker");
                new AtomicFile(base).delete();
                require(dir.delete(), "scratch cleanup");
            }
            result.putInt("process",android.os.Process.myPid());
            result.putString("recovery","PASS " + stage);
            finish(Activity.RESULT_OK,result);
        } catch (Throwable problem) {
            result.putString("recovery",problem instanceof AssertionError ?
                    problem.getMessage() : problem.getClass().getSimpleName());
            finish(Activity.RESULT_CANCELED,result);
        }
    }
}
