import { todayKey, add, dateOf } from './model.js';
import { isFa, t } from './language.js';

// Keep device-specific reminders separate from the health vault and backups.
// This module never needs to know whether a record exists or the vault is locked.
export const reminderKey = 'mahora-reminder-v1';
export const reminderText = 'Time for a check-in';
// Sunday is bit 0, Saturday is bit 6. The display order is independent.
export const everyDay = 127;
export function sameReminder(a,b) {
  return a?.time === b?.time && a?.system === b?.system && a?.days === b?.days;
}
export const validDays = days => Number.isInteger(days) && days > 0 && days <= everyDay;
export const selectedDay = (days, date) => validDays(days) && !!(days & (1 << dateOf(date).getUTCDay()));
export const validTime = (time) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
const clock = (now) =>
  String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
export function schedule(time, system, now, days = everyDay) {
  if (!validTime(time)) throw Error('Choose a valid local time.');
  if (!validDays(days)) throw Error('Choose at least one day.');
  const from = add(todayKey(now), time > clock(now) ? 0 : 1);
  return { time, from, system, days };
}
export function due(plan, now) {
  const day = todayKey(now);
  return validTime(plan?.time) && plan.from <= day && plan.sent !== day && plan.time <= clock(now)
    && selectedDay(plan.days === undefined ? everyDay : plan.days, day);
}

// Preview the next local date for a proposed schedule. The device may delay
// delivery. Rescheduling after a check-in alert never sends twice that day.
export function nextReminderDate(time, days, now, sent) {
  const { from } = schedule(time, false, now, days);
  for (let offset=0; offset<=7; offset++) {
    const date = add(from,offset);
    if (date !== sent && selectedDay(days,date)) return date;
  }
}

export function reminderService(onMessage) {
  const android = window.MahoraReminders;
  const windows = location.hostname === 'mahora.local' && window.chrome?.webview;
  const mode = android ? 'android' : windows ? 'windows' : 'web';
  const supportsSystem = !!(
    android ||
    windows ||
    ('Notification' in window && navigator.serviceWorker && window.isSecureContext)
  );
  function read() {
    if (android) {
      const time = android.time();
      if (!validTime(time)) return null;
      return { time, system:true, days:android.days(), blocked:!android.allowed(),
        sent:android.sentToday() ? todayKey() : undefined };
    }
    try {
      const plan = JSON.parse(localStorage.getItem(reminderKey));
      if (!validTime(plan?.time)) return null;
      if (plan.days === undefined) plan.days = everyDay;
      return validDays(plan.days) ? plan : null;
    } catch {
      return null;
    }
  }

  async function allow() {
    if (android) {
      if (!android.allowed()) {
        const allowed = await new Promise((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            window.removeEventListener('mahora-permission', finish);
            resolve(android.allowed());
          };
          const timer = setTimeout(finish, 60000);
          window.addEventListener('mahora-permission', finish);
          android.ask();
        });
        if (!allowed)
          throw Error(
            'Notifications are off. Allow Mahora notifications in Android settings and try again.',
          );
      }
    } else if (!windows) {
      if (!supportsSystem || (await Notification.requestPermission()) !== 'granted')
        throw Error(
          'Notifications are blocked. Allow them in browser settings or use an in-app reminder.',
        );
    }
  }

  async function deliver(system) {
    if (!system) return onMessage(reminderText);
    if (windows) return windows.postMessage(isFa() ? 'daily-check-in-fa' : 'daily-check-in');
    try {
      if (Notification.permission !== 'granted') throw Error();
      const worker = await navigator.serviceWorker.getRegistration();
      if (!worker?.active) throw Error();
      await worker.showNotification(t('Mahora'), {
        body: t(reminderText),
        tag: 'mahora-check-in',
        icon: './icon-192.png',
        silent: true,
      });
    } catch {
      onMessage(reminderText);
    }
  }

  async function save(time, system, days = everyDay, original) {
    if (time && !validTime(time)) throw Error('Choose a valid local time.');
    if (time && !validDays(days)) throw Error('Choose at least one day.');
    function checkDraft() {
      if (original !== undefined && !sameReminder(original,read()))
        throw Error('The reminder changed in another window. Close and reopen to review it.');
    }
    checkDraft();
    if (time && (system || android)) await allow();
    checkDraft();
    if (android) {
      if (!android.setSchedule(time,days)) throw Error('Android could not update the reminder. Try again.');
    } else if (time) {
      const plan = schedule(time, system, new Date(), days);
      const previous = read();
      if (previous?.sent === todayKey()) plan.sent = previous.sent;
      localStorage.setItem(reminderKey, JSON.stringify(plan));
    } else localStorage.removeItem(reminderKey);
    if (!android && !windows && (!time || !system) && navigator.serviceWorker) {
      try {
        const worker = await navigator.serviceWorker.getRegistration();
        const active = await worker?.getNotifications({ tag: 'mahora-check-in' });
        for (const item of active || []) item.close();
      } catch {
        /* The browser may have revoked permission. */
      }
    }
  }
  async function check() {
    // A hidden in-app tab must not take the delivery slot from a visible one.
    const eligible = (plan, now) => due(plan, now) && (!document.hidden ||
      (plan.system && (windows || window.Notification?.permission === 'granted')));
    if (android || !eligible(read(), new Date())) return;
    const claim = async () => {
      const plan = read(),
        now = new Date();
      if (!eligible(plan, now)) return;
      localStorage.setItem(reminderKey, JSON.stringify({ ...plan, sent: todayKey(now) }));
      await deliver(plan.system);
    };
    // Skip concurrent ticks instead of queueing a second delivery in a tab
    // that may still have the previous localStorage snapshot. A later tick
    // retries if the first tab closed before recording its claim.
    if (navigator.locks) await navigator.locks.request(reminderKey, {ifAvailable:true}, lock => lock && claim());
    else await claim();
  }
  if (!android) {
    const tick = () =>
      check().catch(() => {
        /* Storage may be disabled. Never show duplicate reminders. */
      });
    setInterval(tick, 20000);
    document.addEventListener('visibilitychange', tick);
    windows?.addEventListener?.('message', (e) => {
      if (e.data === 'clock') tick();
    });
    tick();
  }
  return { mode, read, save, supportsSystem };
}
