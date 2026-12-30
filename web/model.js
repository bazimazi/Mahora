// Date keys are local civil dates. UTC arithmetic keeps DST out of day counts.
export const todayKey = (now = new Date()) =>
  [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
export const dateOf = (key) => new Date(key + 'T00:00:00Z');
export const add = (key, days) => new Date(+dateOf(key) + days * 86400000).toISOString().slice(0, 10);
export const diff = (later, earlier) => (+dateOf(later) - dateOf(earlier)) / 86400000;
const monthDays = [0,31,28,31,30,31,30,31,31,30,31,30,31];
export function valid(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(key) || key < '1900-01-01') return false;
  const month = Number(key.slice(5,7)), day = Number(key.slice(8));
  if (month === 2 && day === 29) {
    const year = Number(key.slice(0,4));
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  }
  return day > 0 && day <= monthDays[month];
}
export const moods = ['Great', 'Good', 'Okay', 'Low', 'Awful'];
export const todayTopics = ['mood','symptoms','pain','flow','impact','notes'];
export const defaultTopics = todayTopics.slice(0,3);
function validTopics(list) {
  if (!Array.isArray(list) || list.length>todayTopics.length) return false;
  // Only a unique subset in display order is a valid layout.
  const ordered=todayTopics.filter(key=>list.includes(key));
  return ordered.length===list.length && ordered.every((key,index)=>key===list[index]);
}
export const resume = 'Restart estimates';
export const contexts = [
  'Pregnancy',
  'Postpartum',
  'Breastfeeding',
  'Hormonal contraception',
  'Perimenopause',
  'Other change',
  resume,
];
export const flows = ['Spotting', 'Light', 'Medium', 'Heavy', 'Very heavy', 'Period'];
export const activities = [
  'Work or school', 'Sleep', 'Exercise', 'Social plans', 'Household tasks', 'Caring for others',
];
export const symptoms = [
  'Cramps',
  'Bloating',
  'Headache',
  'Backache',
  'Tender breasts',
  'Acne',
  'Fatigue',
  'Nausea',
  'Cravings',
  'Insomnia',
  'Anxiety',
  'Irritability',
  'Dizziness',
  'Diarrhea',
  'Constipation',
  'Hot flashes',
];
export const blank = () => ({ version: 1, days: {}, usual: 0, estimates: true, monday: false });
// Editors replace complete days with setDay or delete a date. Keep the
// untouched entries shared so undo can skip them by identity.
export const editJournal = data => ({...data, days:{...data.days}});
export const bleeding = (entry) => Boolean(entry?.flow && entry.flow !== 'Spotting');
export const isUsual = (n) => Number.isInteger(n) && (n === 0 || (n >= 10 && n <= 120));

const fieldChecks = {
  context: value => contexts.includes(value),
  mood: value => moods.includes(value),
  flow: value => flows.includes(value),
  impact: value => Array.isArray(value) && new Set(value).size === value.length &&
    value.every(x => activities.includes(x)),
  symptoms: value => Array.isArray(value) && new Set(value).size === value.length &&
    value.every(x => symptoms.includes(x)),
  note: value => typeof value === 'string' && value.length <= 3000,
  pain: value => Number.isInteger(value) && value >= 0 && value <= 10,
};

export function validate(data) {
  const fail = () => {
    throw Error('Invalid Mahora data');
  };
  if (
    data?.version !== 1 ||
    Object.keys(data).some(
      (name) =>
        !['version', 'days', 'usual', 'estimates', 'monday', 'storage', 'calendar', 'saturday', 'todayTopics'].includes(
          name,
        ),
    ) ||
    (Object.hasOwn(data, 'storage') && data.storage !== 'plain') ||
    (Object.hasOwn(data,'todayTopics') && !validTopics(data.todayTopics)) ||
    (Object.hasOwn(data, 'calendar') && !['solar', 'fa', 'gb'].includes(data.calendar)) ||
    (Object.hasOwn(data, 'saturday') && (data.saturday !== true || data.monday)) ||
    !isUsual(data.usual) ||
    typeof data.estimates !== 'boolean' ||
    typeof data.monday !== 'boolean' ||
    !data.days ||
    data.days.constructor !== Object
  )
    fail();
  // Validate every date and field without allocating a pair for each
  // observation in a multi-year journal.
  for (const key of Object.keys(data.days)) {
    const day = data.days[key];
    if (!valid(key) || !day || day.constructor !== Object) fail();
    const names = Object.keys(day);
    if (!names.length) fail();
    for (const field of names) {
      if (!Object.hasOwn(fieldChecks, field) || !fieldChecks[field](day[field])) fail();
    }
  }
  return data;
}

export function setDay(data, key, day) {
  // An explicit empty symptom list records a symptom-free check-in.
  const clean = Object.fromEntries(Object.entries(day).filter(([, v]) => v != null && v !== ''));
  if (Object.keys(clean).length) data.days[key] = clean;
  else delete data.days[key];
}

// Setting a range never invents intensity or overwrites an existing measured flow.
export function setPeriod(data, start, end, today, remove = false) {
  if (!valid(start) || !valid(end) || start > end || end > today || diff(end, start) > 365)
    throw Error('Choose up to 366 days, ending today or earlier.');
  for (let d = start; d <= end; d = add(d, 1)) {
    const day = data.days[d] || {};
    if (remove === bleeding(day)) setDay(data, d, { ...day, flow: remove ? null : 'Period' });
  }
}

// A retained boundary may carry intensity that the range editor cannot reconstruct.
export function revisePeriod(data, original, start, end, today) {
  setPeriod(data, start, end, today);
  if (!original) return;
  for (let d = original.start; d <= original.end; d = add(d, 1)) {
    if (d >= start && d <= end) continue;
    const day = data.days[d];
    if (bleeding(day)) setDay(data, d, { ...day, flow: null });
  }
}

// The live estimate and the retrospective review use the same start-day rule.
// Only completed intervals that precede this start may be passed here.
export function estimateAtStart(start, lengths, usual = 0) {
  const recent = lengths.slice(-6).sort((a, b) => a - b);
  const count = recent.length;
  const median = count
    ? Math.round((recent[Math.floor(count / 2)] + recent[Math.floor((count - 1) / 2)]) / 2)
    : 0;
  const center = median || usual;
  if (!start || !center) return { median, withheld: 'history' };
  if (count && (recent[0] < 10 || recent.at(-1) > 120 || recent.at(-1) - recent[0] > 14))
    return { median, withheld: 'variation' };
  const low = Math.min(center - 3, recent[0] ?? center);
  const high = Math.max(center + 3, recent.at(-1) ?? center);
  return { median, window: { from: add(start, low), to: add(start, high), center, count } };
}

// The analysis contains dates, cycle boundaries and estimates, never
// answers from a day. Only reuse it for a diff against the displayed
// journal on the same local date. A new or removed entry changes its index.
export function preservesAnalysis(before, after, revision) {
  return !!revision && before.usual === after.usual && before.estimates === after.estimates &&
    revision.changes.every(({date,field}) => date && field !== 'flow' && field !== 'context' &&
      Object.hasOwn(before.days,date) && Object.hasOwn(after.days,date));
}

export function analyze(data, today) {
  const periods = [];
  const changes = [];
  const entries = Object.keys(data.days)
    .filter((d) => d <= today)
    .sort();
  for (const key of entries) {
    if (data.days[key].context) changes.push(key);
    if (!bleeding(data.days[key])) continue;
    const last = periods.at(-1);
    if (last && diff(key, last.end) === 1) {
      last.end = key;
      last.length++;
    } else periods.push({ start: key, end: key, length: 1 });
  }
  const last = periods.at(-1);
  const boundary = changes.at(-1);
  const paused = Boolean(boundary && data.days[boundary].context !== resume);
  // A restart needs a new pair of starts. Do not reuse a previous usual length.
  const active = paused ? [] : periods.filter((p) => !boundary || p.start >= boundary);
  let cursor = 0;
  const cycles = periods.slice(1).map((p, i) => {
    const start = periods[i].start;
    while (cursor < changes.length && changes[cursor] <= start) cursor++;
    if ((cursor && data.days[changes[cursor - 1]].context !== resume) || changes[cursor] <= p.start)
      return null;
    return diff(p.start, start);
  });
  const currentCycles = active.length > 1 ? cycles.slice(1 - active.length) : [];
  const n = currentCycles.length;
  const basis = estimateAtStart(active.at(-1)?.start, currentCycles, boundary ? 0 : data.usual);
  const { median } = basis;
  const day = active.length ? diff(today, last.start) + 1 : undefined;
  let window, reason;
  if (paused) reason = 'Keep logging as usual. Restart estimates in Insights when you’re ready.';
  else if (!data.estimates) reason = 'Estimates are off in Settings.';
  else if (boundary && !n)
    reason = active.length ? 'Log one more period start for a new estimate.' :
      'Log two period starts on or after the restart date for a new estimate.';
  else if (!last) reason = 'Add a period to start tracking.';
  else if (!n && !data.usual)
    reason = 'Log another period or enter your usual cycle length in Settings.';
  else if (basis.withheld === 'variation')
    reason = 'Recent cycle lengths fall outside the estimate limits. Check your logged starts.';
  else if (today > basis.window.to)
    reason = 'The estimated range has passed. Check your last logged start.';
  else if (last.length >= diff(basis.window.from, last.start))
    reason = 'Your logged period is too close to the estimated range. Check the dates.';
  else window = basis.window;
  return {
    periods,
    cycles,
    currentCycles,
    last,
    day,
    window,
    reason,
    entries,
    median,
    changes,
    paused,
    boundary,
  };
}
