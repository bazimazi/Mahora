import { dateOf, add, diff } from './model.js';
import { isFa } from './language.js';

// All date keys and arithmetic stay Gregorian. Only the presentation changes.
const locales = { us: 'en-US', gb: 'en-GB', solar: 'en-US-u-ca-persian', fa: 'fa-IR-u-ca-persian' };
export const calendarNames = {
  us: 'Gregorian · Month first',
  gb: 'Gregorian · Day first',
  solar: 'Solar Hijri · English',
  fa: 'هجری شمسی · فارسی',
};
const formats = {
  weekday: { weekday: 'short' },
  short: { month: 'short', day: 'numeric' },
  month: { month: 'long', year: 'numeric' },
  name: { month: 'long' },
  full: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
  day: { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' },
  dated: { month: 'short', day: 'numeric', year: 'numeric' },
  number: { day: 'numeric' },
};
let mode = 'us';
const cache = new Map();
export function useDates(calendar = 'us') {
  mode = Object.hasOwn(locales, calendar) ? calendar : 'us';
}
export const solar = () => mode === 'fa' || mode === 'solar';
export const persian = () => mode === 'fa' || (isFa() && !solar());
function formatter(pattern) {
  const locale = persian() && !solar() ? 'fa-IR-u-ca-gregory' : locales[mode];
  const key = locale + pattern;
  if (!cache.has(key))
    cache.set(key, new Intl.DateTimeFormat(locale, { ...formats[pattern], timeZone: 'UTC' }));
  return cache.get(key);
}
export function fmt(key, pattern = 'short') {
  const display = formatter(pattern);
  let value = display.format(dateOf(key));
  if (isFa() && mode === 'us' && formats[pattern].month && formats[pattern].day) {
    const p = Object.fromEntries(
      display.formatToParts(dateOf(key)).map((part) => [part.type, part.value]),
    );
    value = [p.weekday, p.month + ' ' + p.day, p.year].filter(Boolean).join('، ');
  }
  // Isolate RTL dates from English prose and adjacent endpoints in a range.
  if (persian() && pattern !== 'number' && pattern !== 'name') return '\u2067' + value + '\u2069';
  return mode === 'solar' ? value.replace(/ AP$/, '') : value;
}
export function datedRange(a,b) {
  const display = formatter('dated');
  if (!display.formatRange) return fmt(a,'dated') + ' – ' + fmt(b,'dated');
  const value = display.formatRange(dateOf(a),dateOf(b));
  return mode === 'solar' ? value.replace(/ AP$/, '') : value;
}
export function range(a, b) {
  if (a === b) return fmt(a);
  if (!isFa() && mode === 'us' && a.slice(0, 7) === b.slice(0, 7))
    return fmt(a) + ' – ' + Number(b.slice(-2));
  return fmt(a) + ' – ' + fmt(b);
}
const numeric = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
export function parts(key) {
  if (!solar()) {
    const [year, month, day] = key.split('-').map(Number);
    return { year, month, day };
  }
  const result = {};
  for (const { type, value } of numeric.formatToParts(dateOf(key))) {
    if (type === 'year' || type === 'month' || type === 'day') result[type] = Number(value);
  }
  return result;
}
export const firstOfMonth = (key) => add(key, 1 - parts(key).day);
export const nextMonth = (first) => firstOfMonth(add(first, 32));
export function monthInfo(key, start) {
  const first = firstOfMonth(key);
  const offset = (dateOf(first).getUTCDay() + 7 - start) % 7;
  const days = diff(nextMonth(first), first);
  const labels = persian()
    ? ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش']
    : ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  return { first, days, offset, labels: labels.slice(start).concat(labels.slice(0, start)) };
}

// Find the local New Year through the same ICU calendar used for display.
// March 25 is inside Farvardin throughout the supported range.
export function monthStart(year, month) {
  if (!solar()) return `${year}-${String(month).padStart(2, '0')}-01`;
  const start = firstOfMonth(`${year + 621}-03-25`);
  return add(start, Math.min(6, month - 1) * 31 + Math.max(0, month - 7) * 30);
}
// A collapsed date picker has no uncommitted selection. Rebuild its
// options from the applied date the next time it is opened.
export function closeDatePickers(root) {
  for (const panel of root.querySelectorAll('.picker:not([hidden])')) {
    panel.hidden = true;
    panel.previousElementSibling.setAttribute('aria-expanded','false');
    panel.querySelector('.dateParts').replaceChildren();
  }
}
export function dateOptions(key, limit) {
  const { year, month, day } = parts(key);
  const min = parts('1900-01-01').year;
  const max = Math.max(year, parts(limit).year);
  const number = new Intl.NumberFormat(persian() ? 'fa-IR' : 'en-US', { useGrouping: false });
  function select(part, label, from, to, value, format) {
    return `<label>${label}<select data-part="${part}">${Array.from(
      { length: to - from + 1 },
      (_, i) => {
        const n = i + from;
        return `<option value="${n}" ${n === value ? 'selected' : ''}>${format ? format(n) : number.format(n)}</option>`;
      },
    ).join('')}</select></label>`;
  }
  return `<div class="dateParts">${select('year', 'Year', min, max, year)}${select('month', 'Month', 1, 12, month, (n) => fmt(monthStart(year, n), 'name'))}${select('day', 'Day', 1, 31, day)}</div>`;
}
export function readParts(group) {
  const get = (part) => group.querySelector(`[data-part="${part}"]`);
  const first = monthStart(Number(get('year').value), Number(get('month').value));
  const days = diff(nextMonth(first), first);
  const day = get('day');
  if (Number(day.value) > days) day.value = String(days);
  for (const option of day.options) option.disabled = Number(option.value) > days;
  return add(first, Number(day.value) - 1);
}
