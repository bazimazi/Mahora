package app.mahora.tracker;

import android.app.*;
import android.content.*;
import java.util.Calendar;

// Receivers are private. Only the local schedule and delivery date are stored here.
public final class Reminders extends BroadcastReceiver {
    private static final String CHANNEL = "daily";
    private static final String TICK = "app.mahora.tracker.DAILY";
    private static final int ID = 52;

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("reminder", Context.MODE_PRIVATE);
    }

    static String time(Context context) {
        return prefs(context).getString("time", "");
    }

    static int days(Context context) {
        return prefs(context).getInt("days", 127);
    }

    static boolean sentToday(Context context) {
        return prefs(context).getInt("sent", 0) == day(Calendar.getInstance());
    }

    private static boolean selected(int days, Calendar date) {
        return (days & (1 << (date.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY))) != 0;
    }

    static boolean persian(Context context) {
        return context.getSharedPreferences("display",Context.MODE_PRIVATE).getBoolean("fa",false);
    }

    static boolean allowed(Context context) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && (channel == null || channel.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }

    static synchronized boolean setSchedule(Context context, String value, int days) {
        if (days < 1 || days > 127) return false;
        if (value == null || (!value.isEmpty() && (!value.matches("([01][0-9]|2[0-3]):[0-5][0-9]") || !allowed(context)))) return false;
        SharedPreferences.Editor edit = prefs(context).edit();
        if (value.isEmpty()) edit.clear();
        else edit.putString("time", value).putInt("days", days);
        if (!edit.commit()) return false;
        context.getSystemService(NotificationManager.class).cancel(ID);
        schedule(context);
        return true;
    }

    private static int day(Calendar now) {
        return now.get(Calendar.YEAR)*1000 + now.get(Calendar.DAY_OF_YEAR);
    }

    // Reopening during Android's delivery window must not move today's alarm to tomorrow.
    static synchronized void ensureScheduled(Context context) {
        Intent intent = new Intent(context, Reminders.class).setAction(TICK);
        if (!time(context).isEmpty() && PendingIntent.getBroadcast(context, ID, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_NO_CREATE) == null)
            schedule(context);
    }

    // Recompute the wall time on each delivery to respect local time and DST.
    static synchronized void schedule(Context context) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        Intent intent = new Intent(context, Reminders.class).setAction(TICK);
        PendingIntent operation = PendingIntent.getBroadcast(context, ID, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        String time = time(context);
        int days = days(context);
        if (time.isEmpty() || days < 1 || days > 127) {
            alarms.cancel(operation);
            operation.cancel();
            return;
        }
        Calendar now = Calendar.getInstance();
        int hour = Integer.parseInt(time.substring(0,2));
        int minute = Integer.parseInt(time.substring(3));
        int sent = prefs(context).getInt("sent",0);
        for (int offset=0; offset<=7; offset++) {
            Calendar next = (Calendar)now.clone();
            next.add(Calendar.DAY_OF_MONTH, offset);
            if (!selected(days,next) || sent == day(next)) continue;
            next.set(Calendar.HOUR_OF_DAY, hour);
            next.set(Calendar.MINUTE, minute);
            next.set(Calendar.SECOND, 0);
            next.set(Calendar.MILLISECOND, 0);
            if (!next.after(now)) continue;
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), operation);
            return;
        }
    }

    @Override public void onReceive(Context context, Intent intent) {
        synchronized (Reminders.class) {
            String time = time(context);
            if (time.isEmpty()) return;
            Calendar now = Calendar.getInstance();
            int target = Integer.parseInt(time.substring(0,2))*60 + Integer.parseInt(time.substring(3));
            int current = now.get(Calendar.HOUR_OF_DAY)*60 + now.get(Calendar.MINUTE);
            if (TICK.equals(intent.getAction()) && selected(days(context), now) && current >= target &&
                    prefs(context).getInt("sent",0) != day(now) && allowed(context)) {
                NotificationManager manager = context.getSystemService(NotificationManager.class);
                boolean fa = persian(context);
                NotificationChannel channel = new NotificationChannel(CHANNEL,fa ? "ثبت روزانه" : "Daily check-in",NotificationManager.IMPORTANCE_LOW);
                channel.setLockscreenVisibility(Notification.VISIBILITY_SECRET);
                manager.createNotificationChannel(channel);
                PendingIntent open = PendingIntent.getActivity(context,ID,
                        new Intent(context,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                Notification note = new Notification.Builder(context, CHANNEL)
                        .setSmallIcon(context.getResources().getIdentifier("ic_notification","drawable",context.getPackageName()))
                        .setContentTitle(fa ? "ماهورا" : "Mahora").setContentText(fa ? "وقت ثبت روزانه است" : "Time for a check-in")
                        .setVisibility(Notification.VISIBILITY_SECRET).setAutoCancel(true)
                        .setTimeoutAfter(4*60*60*1000L).setContentIntent(open).build();
                try {
                    manager.notify(ID, note);
                    prefs(context).edit().putInt("sent",day(now)).commit();
                } catch (SecurityException ignored) { /* Notification permission was withdrawn. */ }
            }
            schedule(context);
        }
    }
}
