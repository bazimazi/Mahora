import { add, valid, bleeding, flows, moods, symptoms, contexts, activities } from './model.js';
import { fmt } from './dates.js';
import { t, isFa, number, searchKey } from './language.js';
import { icon } from './icons.js';
import { btn, esc } from './controls.js';

export function summary(day, localized = isFa()) {
  return [
    day?.context,
    day?.flow === 'Period' ? 'Period' : day?.flow,
    day?.mood,
    day?.pain != null
      ? localized
        ? 'درد ' + number(day.pain) + ' از ۱۰'
        : 'Pain ' + day.pain + '/10'
      : '',
    ...(day?.symptoms?.length === 0 ? ['No symptoms'] : day?.symptoms || []),
    ...(day?.impact ? ['Daily impact', ...(day.impact.length ? day.impact : ['No disruption'])] : []),
  ]
    .filter(Boolean)
    .map((s) => (localized ? t(s) : s))
    .join(' · ');
}

// The snapshot is replaced on every edit, calendar change, language change or
// lock. Only text searches populate the index. Nothing is written to storage.
const indexes = new WeakMap();
function searchable(stats, date, day) {
  if (!indexes.has(stats)) indexes.set(stats, new Map());
  const index = indexes.get(stats);
  if (!index.has(date)) {
    index.set(date, searchKey([
      date, fmt(date, 'full'), summary(day), isFa() ? summary(day, false) : '', day.note,
    ].join(' ')));
  }
  return index.get(date);
}

export function journalRange(by, today) {
  if (!by.period) return {};
  if (by.period !== 'custom') return { from: add(today, 1 - Number(by.period)), to: today };
  const { from, to } = by;
  if (!valid(from) || !valid(to) || from > to || to > today)
    throw Error('Choose a start and end date through today.');
  return { from, to };
}

export function matchingDates({ data, stats, today }, { q = '', by = {}, oldest } = {}) {
  const query = searchKey(q);
  const { from, to } = journalRange(by, today);
  const dates = stats.entries.filter((date) => {
    if (from && (date < from || date > to)) return false;
    const day = data.days[date];
    if (by.flow && (by.flow === 'periodDays' ? !bleeding(day) : day.flow !== by.flow)) return false;
    if (by.mood && day.mood !== by.mood) return false;
    if (by.context && (by.context === 'any' ? !day.context : day.context !== by.context)) return false;
    if (by.notes && !day.note?.trim()) return false;
    if (by.pain) {
      if (day.pain == null) return false;
      if (by.pain === '0' ? day.pain !== 0 : day.pain < Number(by.pain)) return false;
    }
    if (by.symptom && !matchesList(day.symptoms, by.symptom)) return false;
    if (by.impact && !matchesList(day.impact, by.impact)) return false;
    return !query || searchable(stats, date, day).includes(query);
  });
  return oldest ? dates : dates.reverse();
}

function matchesList(list, choice) {
  if (!list) return false;
  if (choice === 'none') return !list.length;
  if (choice === 'any') return list.length > 0;
  return list.includes(choice);
}
const fields = {
  impact: ['Daily impact', [['any', 'Any disruption'], ['none', 'No disruption'], ...activities.map((v) => [v, v])]],
  period: ['Date range', [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 365 days'], ['custom', 'Custom dates']]],
  flow: ['Flow', [['periodDays', 'Period days'], ...flows.map((v) => [v, v === 'Period' ? 'Unspecified flow' : v])]],
  symptom: ['Symptoms', [['any', 'Any symptom'], ['none', 'No symptoms'], ...symptoms.map((v) => [v, v])]],
  pain: ['Pain level', Array.from({ length: 11 }, (_, i) => [String(i), i ? '' : 'Pain score of zero'])],
  mood: ['Mood', moods.map((v) => [v, v])],
  context: ['Cycle change', [['any', 'Any change'], ...contexts.map((v) => [v, v])]],
};
function labelFor(name, value) {
  if (name === 'pain' && value !== '0')
    return isFa() ? 'درد ' + number(value) + ' یا بیشتر' : 'Pain ' + value + ' or higher';
  return t(fields[name][1].find(([id]) => id === value)[1]);
}
export function journalOptions({ filters, today, stats }, field) {
  const by = filters.journal?.by || {};
  const select = (name) => {
    const [label, choices] = fields[name];
    return `<label>${t(label)}<select name="${name}">
      <option value="">${t(name === 'period' ? 'All time' : 'No filter')}</option>
      ${choices.map(([id]) => `<option value="${id}" ${by[name] === id ? 'selected' : ''}>${labelFor(name, id)}</option>`).join('')}
    </select></label>`;
  };
  return `<div class="row filterIntro"><small>Match all selected details.</small>${btn('resetFilters', 'Reset', 'link')}</div>
    ${select('period')}
    <fieldset class="dateRange" ${by.period === 'custom' ? '' : 'hidden disabled'}>
      ${field('from', 'From', by.from || stats.entries[0] || today)}
      ${field('to', 'Through', by.to || today)}
    </fieldset>
    <div class="filterGrid">${['flow','symptom','pain','mood'].map(select).join('')}</div>
    ${select('impact')}
    ${select('context')}
    <label class="option"><input type="checkbox" name="notes" ${by.notes ? 'checked' : ''}>With personal notes</label>
    <small>Blank fields stay out of filtered results. No symptoms and zero pain must be recorded explicitly.</small>`;
}

export function readJournalOptions(form, today) {
  const values = new FormData(form);
  const by = {};
  for (const name of Object.keys(fields)) {
    const value = values.get(name);
    if (value) by[name] = value;
  }
  if (values.has('notes')) by.notes = true;
  if (by.period === 'custom') {
    by.from = values.get('from');
    by.to = values.get('to');
    journalRange(by, today);
  }
  return by;
}

const activeFields = (by) => [...Object.keys(fields), 'notes'].filter((name) => by[name]);
function pills(by) {
  return activeFields(by).map((name) => {
    const text = name === 'notes' ? t('With personal notes')
      : name === 'period' && by.period === 'custom' ? fmt(by.from, 'dated') + ' – ' + fmt(by.to, 'dated')
      : labelFor(name, by[name]);
    return btn('unfilter', `<bdi>${text}</bdi>${icon('close')}`, 'filterPill',
      `value="${name}" aria-label="${t('Remove filter')} · ${text}"`);
  }).join('');
}

export const resultCount = (n) => isFa() ? number(n) + ' مورد' : n + (n === 1 ? ' entry' : ' entries');

export function journalResults(state) {
  const { q, by = {}, limit = 30 } = state.filters.journal || {};
  const dates = matchingDates(state, state.filters.journal);
  let month;
  const rows = dates.slice(0, limit).map((d) => {
    const current = fmt(d, 'month');
    const head = month === current ? '' : `<h2 class="journalMonth"><bdi>${current}</bdi></h2>`;
    month = current;
    const day = state.data.days[d];
    const stamp = `<span class="dateStamp ${bleeding(day) ? 'withFlow' : ''}" aria-hidden="true">
      <strong>${fmt(d, 'number')}</strong>${fmt(d, 'weekday')}</span>`;
    const content = `<span class="entryText"><b class="journalDate">${fmt(d, 'day')}</b>
      <span>${summary(day)}</span>${day.note ? `<span dir="auto" class="excerpt">${esc(day.note)}</span>` : ''}</span>`;
    return head + btn('history', stamp + content + icon('right'), 'entryrow', `value="${d}"`);
  }).join('');
  return {
    count: resultCount(dates.length),
    reset: !!q || activeFields(by).length > 0,
    html: rows
      ? rows + (dates.length > limit ? btn('more', 'Load more', 'secondary') : '')
      : `<div class="empty">${icon('Journal')}<h2>No matching entries</h2><p>Try another search or remove a filter.</p></div>`,
  };
}

export function journal(state) {
  if (!state.stats.entries.length)
    return `<section class="card journal"><div class="empty">${icon('Journal')}<h2>Your journal is ready</h2>
      <p>Keep a record of your flow, moods, symptoms and notes.</p>${btn('entry', icon('plus') + 'Log entry', 'primary')}</div></section>`;
  const { q = '', by = {}, oldest } = state.filters.journal || {};
  const { count, html, reset } = journalResults(state);
  const n = activeFields(by).length;
  return `<section class="card journal">
    <div class="journalBar">
      <label class="search">${icon('search')}<input type="search" id="search" dir="auto" autocomplete="off" spellcheck="false" autocorrect="off"
        value="${esc(q)}" placeholder="Search journal" aria-label="Search journal"></label>
      ${btn('filterJournal', icon('filter') + t('Filters') + (n ? `<b>${number(n)}</b>` : ''), 'secondary', 'aria-haspopup="dialog"')}
    </div>
    <div class="filterPills">${pills(by)}</div>
    <div class="journalSort"><span id="journalCount" role="status" aria-atomic="true">${count}</span>
      ${btn('clearJournal', 'Reset search', 'link', reset ? '' : 'hidden')}
      <select id="journalSort" aria-label="Order entries"><option value="new">Newest first</option>
        <option value="old" ${oldest ? 'selected' : ''}>Oldest first</option></select>
    </div>
    <div id="results">${html}</div></section>`;
}
