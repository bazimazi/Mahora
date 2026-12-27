import { add, valid, bleeding, flows, moods, symptoms, contexts, activities } from './model.js';
import { fmt, firstOfMonth, nextMonth, monthStart, parts } from './dates.js';
import { t, isFa, number, searchKey } from './language.js';
import { face, icon } from './icons.js';
import { drop } from './entry-readings.js';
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

export function matchingDates({ data, stats, today }, { q = '', by = {}, oldest, month } = {}) {
  const query = searchKey(q);
  const { from, to } = journalRange(by, today);
  const end = month && nextMonth(month);
  const dates = stats.entries.filter((date) => {
    if (month && (date < month || date >= end)) return false;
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

// Calendar steps always move in date order. The position and return target
// follow the user's list order, including results beyond the loaded page.
export function journalTrail(state) {
  const {selected, stats, filters} = state;
  const linked = !!filters.journalOrigin;
  const options = filters.journal || {};
  const dates = linked ? matchingDates(state, {...options, oldest:true}) : stats.entries;
  let low = 0, high = dates.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (dates[mid] < selected) low = mid + 1;
    else high = mid;
  }
  const exact = dates[low] === selected;
  const position = exact ? (options.oldest ? low + 1 : dates.length - low) : 0;
  const filtered = linked && (options.q?.trim() || activeFields(options.by || {}).length);
  const matches = filtered ? new Set(dates) : undefined;
  return {linked, previous:dates[low-1], next:dates[low + Number(exact)], position, total:dates.length, matches};
}

export function journalDestination(state) {
  const {filters, selected} = state;
  if (!filters.journalOrigin) {
    const month = firstOfMonth(selected);
    const dates = matchingDates(state,{month});
    return {options:dates.length ? {month} : {}, target:dates.includes(selected) ? selected : undefined};
  }
  const options = {...filters.journal};
  const dates = matchingDates(state,options);
  const anchor = filters.journalOrigin;
  const target = dates.includes(selected) ? selected : dates.includes(anchor) ? anchor :
    dates.find(d=>options.oldest ? d>anchor : d<anchor) || dates.at(-1);
  const index = dates.indexOf(target);
  if (!options.month && index >= (options.limit || 30)) options.limit = Math.ceil((index+1)/30)*30;
  return {options,target};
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
    ${filters.journal?.month ? `<label class="option"><input type="checkbox" name="keepMonth" checked>${t('Only this month')} · ${fmt(filters.journal.month,'month')}</label>` : ''}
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

// Count matching dates across all months. No note or symptom text goes into
// the picker. Convert calendar boundaries once per represented month.
export function journalMonths(state) {
  const dates = matchingDates(state, {...state.filters.journal, month:undefined, oldest:true});
  const months = new Map();
  let first, end;
  for (const date of dates) {
    if (!first || date >= end) {
      first = firstOfMonth(date);
      end = nextMonth(first);
      months.set(first,0);
    }
    months.set(first,months.get(first)+1);
  }
  return months;
}

export function monthBrowser(state, months, year) {
  const {month, q, by={}, oldest} = state.filters.journal || {};
  const all=btn('journalMonth',icon('Calendar')+t('All months'),'secondary allMonths');
  if (!months.size) return `<p>${t('No matching entries')}</p>${all}`;
  const years = [...new Set([...months.keys(), ...(month?[month]:[])].map(d=>parts(d).year))].sort((a,b)=>a-b);
  year ??= month ? parts(month).year : years.at(oldest ? 0 : -1);
  const at = years.indexOf(year);
  const step = (direction, label, art) => {
    const target = years[at+direction];
    return btn('journalYear',icon(art),'yearStep',
      `aria-label="${t(label)}" data-step="${direction}" ${target ? `value="${target}"` : 'disabled'}`);
  };
  const grid = Array.from({length:12},(_,i)=>{
    const first = monthStart(year,i+1);
    const count = months.get(first);
    const label = count ? resultCount(count) : '–';
    return btn('journalMonth',`<strong>${fmt(first,'name')}</strong><small>${label}</small>`,
      'journalTile',`value="${first}" aria-pressed="${first===month}" ${count?'':'disabled'}`);
  }).join('');
  return `<div class="journalYears">
      ${step(-1,'Previous year','left')}
      <select aria-label="Year" id="journalYear">${years.map(y=>`<option value="${y}" ${y===year?'selected':''}>${number(y)}</option>`).join('')}</select>
      ${step(1,'Next year','right')}</div>
      ${q || activeFields(by).length ? `<small>${t('Counts reflect your search and filters.')}</small>` : ''}
      <div class="journalTiles">${grid}</div>
    ${all}`;
}

function monthControls(state,hasMatches) {
  const month=state.filters.journal?.month;
  const title=month ? fmt(month,'month') : t('All months');
  const open = btn('browseJournal',icon('Calendar')+`<bdi>${title}</bdi>`+icon('right'),
    'monthJump',`aria-haspopup="dialog" aria-label="${t('Jump to month')} · ${title}" ${month || hasMatches?'':'disabled'}`);
  if (!month) return open;
  const keys=[...journalMonths(state).keys()];
  const step=(d,label,art,dir)=>btn('journalMonth',icon(art),'jumpStep',
    `data-step="${dir}" aria-label="${t(label)}${d?' · '+fmt(d,'month'):''}" ${d?`value="${d}"`:'disabled'}`);
  return step(keys.findLast(d=>d<month),'Previous matching month','left',-1)+open+
    step(keys.find(d=>d>month),'Next matching month','right',1);
}

function entryPreview(day,date) {
  const prefix='journal'+date;
  const readings = [
    day.flow && drop(day.flow,prefix)+t(day.flow),
    day.mood && face(moods.indexOf(day.mood),prefix)+t(day.mood),
    day.pain!=null && icon('pulse')+summary({pain:day.pain}),
  ].filter(Boolean);
  const line = (art,label,text) => `<span class="journalDetail">${icon(art)}<span><span class="journalDate">${t(label)} · </span>${text}</span></span>`;
  const list = (items,empty) => items.map(t).join(isFa()?'، ':', ') || t(empty);
  const details=`${day.context ? line('refresh','Cycle change',t(day.context)) : ''}
    ${day.symptoms ? line('leaf','Symptoms',list(day.symptoms,'No symptoms')) : ''}
    ${day.impact ? line('heart','Daily impact',list(day.impact,'No disruption')) : ''}`.trim();
  return `${readings.length ? `<span class="journalReadings">${readings.map(s=>`<span>${s}</span>`).join('')}</span>` : ''}
    ${details ? `<span class="journalDetails">${details}</span>` : ''}
    ${day.note ? `<span class="journalDetail notePreview">${icon('pen')}<span dir="auto" class="excerpt">${esc(day.note)}</span></span>` : ''}`;
}

export function journalResults(state) {
  const { q, by = {}, limit = 30, month:chosen } = state.filters.journal || {};
  const dates = matchingDates(state, state.filters.journal);
  let month;
  const rows = dates.slice(0, chosen ? 31 : limit).map((d) => {
    const current = fmt(d, 'month');
    const head = chosen || month === current ? '' : `<h2 class="journalMonth"><bdi>${current}</bdi></h2>`;
    month = current;
    const day = state.data.days[d];
    const stamp = `<span class="dateStamp ${bleeding(day) ? 'withFlow' : ''}" aria-hidden="true">
      <strong>${fmt(d, 'number')}</strong>${fmt(d, 'weekday')}</span>`;
    const content = `<span class="entryText"><b class="journalDate">${fmt(d, 'day')}</b>
      ${entryPreview(day,d)}</span>`;
    const label = t('View in Calendar') + ' · ' + fmt(d,'full');
    return head + `<div class="journalLine">` +
      btn('history', stamp + content, 'entryrow', `value="${d}" aria-haspopup="dialog"`) +
      btn('journalDate',icon('Calendar'),'openCalendar',`value="${d}" title="${label}" aria-label="${label}"`) + '</div>';
  }).join('');
  return {
    count: resultCount(dates.length),
    navigation:monthControls(state,dates.length>0),
    reset: !!q || activeFields(by).length > 0,
    html: rows
      ? rows + (!chosen && dates.length > limit ? btn('more', 'Load more', 'secondary') : '')
      : `<div class="empty">${icon('Journal')}<h2>No matching entries</h2><p>${t(chosen?'Try another month or change your filters.':'Try another search or remove a filter.')}</p></div>`,
  };
}

export function journal(state) {
  if (!state.stats.entries.length)
    return `<section class="card journal"><div class="empty">${icon('Journal')}<h2>Your journal is ready</h2>
      <p>Keep a record of your flow, moods, symptoms and notes.</p>${btn('log', icon('plus') + 'Log entry', 'primary')}</div></section>`;
  const { q = '', by = {}, oldest, month } = state.filters.journal || {};
  const { count, html, reset, navigation } = journalResults(state);
  const n = activeFields(by).length;
  return `<section class="card journal ${month?'oneMonth':''}">
    <div class="journalBar">
      <label class="search">${icon('search')}<input type="search" id="search" dir="auto" autocomplete="off" spellcheck="false" autocorrect="off"
        value="${esc(q)}" placeholder="Search journal" aria-label="Search journal"></label>
      ${btn('filterJournal', icon('filter') + t('Filters') + (n ? `<b>${number(n)}</b>` : ''), 'secondary', 'aria-haspopup="dialog"')}
    </div>
    <div class="filterPills">${pills(by)}</div>
    <div class="journalSort">
      <div class="journalNav">${navigation}</div>
      <select id="journalSort" aria-label="Order entries"><option value="new">Newest first</option>
        <option value="old" ${oldest ? 'selected' : ''}>Oldest first</option></select>
      <div class="journalInfo"><span id="journalCount" role="status" aria-atomic="true">${count}</span>
      ${month ? btn('journalMonth',t('All months'),'link clearMonth') : ''}
      ${btn('clearJournal', 'Reset search', 'link', reset ? '' : 'hidden')}</div>
    </div>
    <div id="results">${html}</div></section>`;
}
