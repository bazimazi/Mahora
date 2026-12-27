import test from 'node:test';
import assert from 'node:assert/strict';
import { todayKey } from '../web/model.js';
import { useDates } from '../web/dates.js';
import { setLocale } from '../web/language.js';
import { previewDate, repeatLabel } from '../web/reminder-view.js';
import { schedule, due, everyDay, validDays, nextReminderDate, sameReminder } from '../web/reminders.js';

test('preview and delivery agree for every weekday combination across the year boundary', () => {
  for (let mask = 1; mask <= 127; mask++) {
    for (let i = 0; i < 7; i++) {
      for (const minute of [14, 15, 16]) {
        const now = new Date(2026, 11, 27 + i, 8, minute);
        const plan = schedule('08:15', false, now, mask);
        let first;
        for (let j = 0; j <= 7; j++) {
          const check = new Date(2026, 11, 27 + i + j, 8, 15);
          const expected = check > now && !!(mask & (1 << check.getDay()));
          assert.equal(due(plan, check), expected);
          if (expected) first ??= todayKey(check);
        }
        assert.equal(nextReminderDate('08:15', mask, now), first);
      }
    }
  }
});

test('one selected weekday already delivered today rolls to next week, including leap day', () => {
  const leap = new Date(2024, 1, 29, 13);
  assert.equal(nextReminderDate('18:30', 16, leap), '2024-02-29');
  assert.equal(nextReminderDate('18:30', 16, leap, '2024-02-29'), '2024-03-07');
  assert.equal(nextReminderDate('18:30', everyDay, leap, '2024-02-29'), '2024-03-01');
});

test('legacy schedules remain daily, invalid weekday selections fail closed', () => {
  const day = new Date(2026, 0, 5, 10);
  const old = { time:'08:15', system:false, from:'2025-01-01' };
  assert.equal(due(old, day), true);
  assert.equal(schedule('08:15', false, day).days, 127);
  for (const days of [0, -1, 128, null, 2.5, '7', true]) {
    assert.equal(validDays(days), false);
    assert.equal(due({ ...old, days }, day), false);
    assert.throws(() => schedule('08:15', false, day, days));
  }
});

test('only schedule changes conflict with an open reminder editor', () => {
  const plan = schedule('08:15', false, new Date(2026, 0, 5), 3);
  assert.ok(sameReminder(plan, { ...plan, sent:'2026-01-05' }));
  assert.ok(sameReminder(null, null));
  for (const other of [null, { ...plan, days:5 }, { ...plan, system:true }, { ...plan, time:'09:15' }])
    assert.equal(sameReminder(plan, other), false);
});

test('weekday order, local labels, time and Solar Hijri preview', () => {
  const friday = new Date(2026, 0, 9, 10);
  assert.equal(repeatLabel(65, 0), 'Su, Sa');
  assert.equal(repeatLabel(65, 6), 'Sa, Su');
  assert.equal(repeatLabel(127, 1), 'Every day');
  assert.match(previewDate('10:02', 64, friday), /Tomorrow/);
  assert.match(previewDate('10:02', 32, friday), /Today/);
  assert.match(previewDate('', 1, friday), /valid local time/);
  assert.match(previewDate('10:02', 0, friday), /at least one/);
  try {
    setLocale('fa');
    useDates('fa');
    assert.equal(repeatLabel(64, 6), 'شنبه');
    assert.match(previewDate('10:02', 64, friday), /فردا · ۱۰:۰۲/);
    assert.match(previewDate('10:02', 1, friday), /۱۴۰۴/);
  } finally {
    setLocale('en');
    useDates();
  }
});
