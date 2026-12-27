import { add, diff, bleeding, moods, flows, symptoms, valid } from './model.js';
import { fmt, range, monthInfo, persian, nextMonth } from './dates.js';
import { firstWeekday } from './year.js';
import { cycleAt, dayLabel } from './cycle.js';
import { t, number, isFa } from './language.js';
import { btn, esc } from './controls.js';
import { face, icon } from './icons.js';
import { flowDates, flowShortcut } from './flow-days.js';
import { estimateLink } from './estimates.js';
import { journalTrail } from './journal.js';

const layers = { overview: 'Overview', mood: 'Mood', pain: 'Pain', symptoms: 'Symptoms', impact: 'Daily impact' };
const flowLabel = flow => t(flow === 'Period' ? 'Unspecified flow' : flow);
const join = items => items.filter(Boolean).join(' · ');
const count = n => isFa() ? number(n) + ' روز' : n + (n === 1 ? ' day' : ' days');
const within = (d, w) => w && d >= w.from && d <= w.to;

export function chooseRange(draft, date, today) {
  if (!valid(date) || date > today) throw Error('Choose up to 366 days, ending today or earlier.');
  if (!draft.start) return {start:date};
  let {start,end = start,edge,amounts} = draft;
  // The first two taps work in either order. Later taps move the nearer
  // boundary. A tie moves the last day. Reset is the only full restart.
  if (!edge && start === end && date === start) return draft;
  if (edge === 'start' && !draft.end) end = date;
  if (!edge) {
    const nearerStart = Math.abs(diff(date,start)) < Math.abs(diff(date,end));
    edge = nearerStart || (start === end && date < start) ? 'start' : 'end';
  }
  if (edge === 'start') start = date;
  else end = date;
  if (end < start) throw Error('Choose a last day on or after the first day.');
  if (diff(end,start) > 365) throw Error('Choose up to 366 days, ending today or earlier.');
  const next = start === end ? {start} : {start,end};
  if (amounts?.size) next.amounts = amounts;
  return next;
}

export function visibleDates(key, data, week) {
  const { first, offset, days, labels } = monthInfo(key, firstWeekday(data));
  const row = week ? Math.floor((diff(key, first) + offset) / 7) : 0;
  const start = add(first, row * 7 - offset);
  const size = week ? 7 : Math.ceil((days + offset) / 7) * 7;
  return { first, labels, dates: Array.from({ length: size }, (_, i) => add(start, i)),
    other: d => !week && (d < first || diff(d, first) >= days) };
}

function flowMark(flow) {
  if (flow === 'Spotting') return '<i class="spotMark"></i>';
  if (flow === 'Period') return icon('drop');
  return `<i class="amount">${'<i></i>'.repeat(flows.indexOf(flow))}</i>`;
}

function marker(day, layer, d) {
  if (!day) return '';
  const overview = layer === 'overview';
  const marks = [];
  if (overview && day.flow) marks.push(flowMark(day.flow));
  if ((overview || layer === 'mood') && day.mood) marks.push(face(moods.indexOf(day.mood), 'day' + d));
  else if (overview && (!day.flow || Object.keys(day).length > 1)) marks.push('<i class="logMark"></i>');
  if (symptoms.includes(layer) && day.symptoms) {
    marks.push(day.symptoms.includes(layer) ? `<i class="symptomHit">${icon('check')}</i>` : '<i class="symptomOther"></i>');
  }
  if (['symptoms','pain','impact'].includes(layer)) {
    const n = layer === 'pain' ? day.pain : day[layer]?.length;
    if (n != null) marks.push(`<i data-score="${number(n)}" class="score ${n === 0 ? 'zero' : n >= (layer === 'pain' ? 6 : 3) ? 'deep' : ''}"></i>`);
  }
  return marks.join('');
}

// Names never include free text. Empty arrays and zero scores are deliberate check-ins.
function readings(day, layer) {
  if (layer === 'overview') return [day?.mood && t(day.mood),
    day && (!day.flow || Object.keys(day).length > 1) && t('Entry')];
  if (symptoms.includes(layer)) {
    if (!day?.symptoms) return [];
    return [t(layer), t(day.symptoms.includes(layer) ? 'Reported' : 'Not selected')];
  }
  const value = day?.[layer];
  if (value == null) return [];
  return [layer === 'mood' ? t(value) : t(layers[layer]) + ' ' + number(value.length ?? value)];
}

function grid(state, visible, layer, matches) {
  const { data, today, selected, stats, filters: { marking } } = state;
  const { dates, labels, other } = visible;
  const bands = dates.map(d => {
    if (marking?.start && d >= marking.start && d <= (marking.end || marking.start)) return 'previewBand';
    if (bleeding(data.days[d])) return 'period';
    return within(d, stats.window) ? 'forecast' : '';
  });
  const cells = dates.map((d, i) => {
    const day = data.days[d], band = bands[i], active = d === selected;
    const pending = band === 'previewBand' && marking.amounts?.get(d);
    const match = matches?.has(d);
    const label = join([fmt(d, 'full'), d === today && t('Today'), match && t('Journal match'),
      band === 'previewBand' && t('Selected dates'), band === 'forecast' && t('Estimated start'),
      day?.flow && flowLabel(day.flow), pending && t('Draft flow'), pending && flowLabel(pending),
      ...readings(day, layer)]);
    const cls = ['date', band, match && 'journalMatch', other(d) && 'other', active && 'selected', d === today && 'today',
      band && (i % 7 === 0 || bands[i - 1] !== band) && 'begins',
      band && (i % 7 === 6 || bands[i + 1] !== band) && 'ends'].filter(Boolean).join(' ');
    const disabled = d < '1900-01-01' || d > '9998-12-31' || (marking && d > today);
    const marks = pending ? flowMark(pending) + (day?.flow === 'Spotting' ? flowMark('Spotting') : '') : marker(day, layer, d);
    return btn('date', `<b>${fmt(d, 'number')}</b><em aria-hidden="true">${marks}</em>`,
      cls, `value="${d}" aria-label="${esc(label)}" tabindex="${active ? 0 : -1}"
      ${active && !marking ? 'aria-describedby="dateHelp"' : ''}
      aria-pressed="${marking ? band === 'previewBand' : active}" ${d === today ? 'aria-current="date"' : ''} ${disabled ? 'disabled' : ''}`);
  });
  return `<div class="grid monthGrid" dir="${persian() ? 'rtl' : 'ltr'}" role="group" aria-label="${t('Calendar')}">
    ${labels.map(s => `<span class="weekday">${s}</span>`).join('')}${cells.join('')}</div>`;
}

function keyView(layer, estimates, matches) {
  const help = { pain: 'Pain score out of 10', symptoms: 'Number of symptoms', impact: 'Activities disrupted', mood: 'Mood' };
  return `<div class="monthKey">${matches ? '<span><i class="matchKey"></i>'+t('Journal match')+'</span>' : ''}
    <span><i class="periodKey">${layer === 'overview' ? flowMark('Heavy') : ''}</i>Period</span>
    ${estimates ? '<span><i class="estimateKey"></i>Estimated start</span>' : ''}
    ${layer === 'overview' ? '<span><i class="spotMark"></i>Spotting</span><span><i class="logMark"></i>Entry</span>'
      : symptoms.includes(layer) ? `<span><i class="symptomHit">${icon('check')}</i>Reported</span><span><i class="symptomOther"></i>Not selected</span>`
      : `<span>${layer === 'mood' ? face(0,'key') : icon('Insights')}${t(help[layer])}</span>`}</div>`;
}

export function markPrompt({start,end,edge}) {
  if (!start) return t('Select the first day of your period.');
  if (edge) return t(edge === 'start' ? 'Choose the first day on the calendar.' : 'Choose the last day on the calendar.');
  return t(end ? 'Tap a date to move the nearer end.' : 'Pick the other end, or review just this day.');
}

function rangeEditor({start,end = start,edge,amounts},days,today) {
  const dates = flowDates(start,end,today);
  const bound = (key,label,date) => btn('markEdge',
    `<span>${t(label)}</span><bdi>${fmt(date,'dated')}</bdi>${icon('pen')}`,'',
    `value="${key}" aria-pressed="${key===edge}"`);
  const through = end < today && diff(today,start) <= 365;
  return `<section class="rangeBar">
    ${start ? `<div class="markSummary" role="status"><strong>${icon('Calendar')}${count(diff(end,start)+1)}</strong>
      ${through ? btn('markThrough',t('Through today')+icon('right'),'link') : ''}</div>
      <div class="bounds" role="group" aria-label="${t('Period days')}">
        ${bound('start','First day',start)}${bound('end','Last day logged',end)}
      </div>
      ${dates.length ? flowShortcut(days,amounts,dates) : `<p role="alert">${t('This date is ahead of your device date. Check the date before saving.')}</p>`}` : ''}
    <div class="markActions">${btn('cancelMark','Cancel','secondary')}${btn('reviewMark','Review changes','primary',dates.length ? '' : 'disabled')}</div>
  </section>`;
}

function entryNavigation(trail) {
  if (!trail) return '';
  const {linked,previous,next,position,total} = trail;
  const step = (date,dir,label) => {
    const description = t(label) + (date ? ' · ' + fmt(date,'dated') : '');
    return btn('stepEntry',icon(dir),'recordStep',`data-dir="${dir}" title="${description}"
      aria-label="${description}" aria-describedby="recordDate" ${date ? `value="${date}"` : 'disabled'}`);
  };
  const status = !total ? t('No matching entries') : !position ? t('Outside results') :
    isFa() ? `${number(position)} از ${number(total)}` : `${position} of ${total}`;
  const center = icon('Journal') + `<span>${t(linked?'Back to results':'View in Journal')}
    ${linked ? `<small>${status}</small>` : ''}</span>`;
  return `<div class="recordNav" role="group" aria-label="${t('Logged dates')}">
    ${step(previous,'left',linked?'Earlier match':'Earlier entry')}
    ${btn('returnJournal',center,'recordListLink','aria-describedby="recordDate"')}
    ${step(next,'right',linked?'Later match':'Later entry')}
  </div>`;
}

function dayPanel(state, cycleLink, trail) {
  const { selected: d, today, stats, data } = state;
  const day = data.days[d], future = d > today, cycle = cycleAt(stats, today, d);
  const row = (id, name, value, art) => btn('dayField',
    `<i>${art}</i><span>${t(name)}</span><strong>${value}</strong>${icon('right')}`, 'dayField', `value="${id}"`);
  const tags = (items, fallback) => (items.length ? items : [fallback]).map(v => `<b>${t(v)}</b>`).join('');
  const details = day ? [
    day.flow && row('flow', 'Flow', flowLabel(day.flow), flowMark(day.flow)),
    day.mood && row('mood', 'Mood', t(day.mood), face(moods.indexOf(day.mood),'panel')),
    day.pain != null && row('pain', 'Pain', `<bdi>${number(day.pain)} / ${number(10)}</bdi>`, icon('pulse')),
    day.symptoms && row('symptoms', 'Symptoms', tags(day.symptoms,'No symptoms'), icon('leaf')),
    day.impact && row('impact', 'Daily impact', tags(day.impact,'No disruption'), icon('Insights')),
    day.context && row('change', 'Cycle change', t(day.context), icon('refresh')),
    day.note && `<div class="dayNote">${btn('dayField',icon('Journal') + t('Notes') + icon('pen'),'link','value="notes"')}
      <p class="note" dir="auto">${esc(day.note)}</p></div>`,
  ].filter(Boolean).join('') : `<p>${t(future ? 'You can log this day once it arrives.' : 'No entry for this day.')}</p>`;
  const quick = [['flow','drop','Flow'], ['mood','heart','Mood'], ['pain','pulse','Pain'], ['symptoms','leaf','Symptoms']];
  return `<section class="card dayPanel detail" aria-labelledby="recordDate">
    ${trail?.linked ? entryNavigation(trail) : ''}
    ${btn('backToDates','Back to calendar dates','focusJump')}
    <div class="dayHead"><div><h2 id="recordDate" tabindex="-1" aria-label="${esc(fmt(d,'full'))}">${fmt(d,'day')}</h2>
      ${cycle ? cycleLink(d,dayLabel(cycle.day),'link calendarCycle',cycle.start) : ''}</div>
      ${d === today ? '<b>Today</b>' : ''}</div>
    ${future ? '' : `<div class="dayActions">
      ${btn('entry',icon(day ? 'pen' : 'plus') + t(day ? 'Edit entry' : 'Log entry'),'primary')}
      ${btn('period',icon('drop') + t(bleeding(day) ? 'Edit period' : 'Log period'),'secondary')}</div>`}
    ${trail?.linked ? '' : entryNavigation(trail)}
    ${within(d, stats.window) ? estimateLink(stats.window) : ''}
    ${details}
    ${!day && !future ? `<details class="calendarShortcuts"><summary>${icon('pen')}${t('Quick log')}${icon('right')}</summary><div class="shortcuts">${quick.map(([id,art,name]) =>
      btn('dayField',icon(art) + t(name),'',`value="${id}"`)).join('')}</div></details>` : ''}
  </section>`;
}

function agenda({data, today, selected}, dates) {
  return `<section class="card agenda"><h2>This week</h2>${dates.filter(d => valid(d) && d <= '9998-12-31').map(d => {
    const day = data.days[d];
    const label = day ? join([day.flow && flowLabel(day.flow),day.mood && t(day.mood),
      day.pain != null && t('Pain') + ' ' + number(day.pain),
      day.symptoms && (day.symptoms.length ? t('Symptoms') + ' ' + number(day.symptoms.length) : t('No symptoms')),
      day.impact && (day.impact.length ? t('Daily impact') + ' ' + number(day.impact.length) : t('No disruption')),
      day.context && t('Cycle change'), day.note && t('Notes')]) : d > today ? '—' : t('No entry for this day.');
    return btn('date',`<b>${fmt(d,'weekday')} ${fmt(d,'number')}</b><span>${label}</span>${icon('right')}`,
      'agendaDay',`value="${d}" aria-pressed="${d === selected}"`);
  }).join('')}</section>`;
}

function periodLinks({stats}) {
  const jump = (name, period, symbol) => btn('date',
    `${icon(symbol)}<span>${t(name)}</span><strong>${range(period.start,period.end)}</strong>${icon('right')}`,
    'periodJump', `value="${period.start}"`);
  const w = stats.window;
  return `<div class="periodLinks">
    ${stats.last ? jump('Last period',stats.last,'drop') : ''}
    ${w ? jump('Estimated start',{start:w.from,end:w.to},'Calendar') : ''}
    ${!stats.last ? '<div class="firstPeriodHelp">Choose Mark period, then select the first and last days on the calendar.</div>' : ''}
    ${btn('periodDays',icon('Calendar') + 'Edit period days','batchOpen')}
    ${w ? '<small>Estimates can shift. Never use them for contraception.</small>' : ''}</div>`;
}

export function monthView(state, mode, cycleLink) {
  const { data, selected, today, filters, stats } = state;
  const { weekView: week, marking } = filters;
  const layer = marking ? 'overview' : filters.layer || 'overview';
  const visible = visibleDates(selected, data, week);
  const trail = !marking && stats.entries.length ? journalTrail(state) : undefined;
  const { dates } = visible;
  const max = marking ? today : '9998-12-31';
  const title = week ? range(dates[0],dates[6]) : fmt(visible.first,'month');
  const step = (action, arrow, label, disabled) => btn(action,icon(arrow),'tool',
    `aria-label="${t(label)}" ${disabled ? 'disabled' : ''}`);
  return `<div class="monthTools">${mode}
    ${marking ? '' : `<label class="layerPick">${icon('layers')}<select id="monthLayer" aria-label="Calendar layer">
      ${Object.entries(layers).map(([v,label])=>`<option value="${v}" ${layer === v ? 'selected' : ''}>${t(label)}</option>`).join('')}
      <optgroup label="${t('Symptoms')}">${symptoms.map(name => `<option value="${name}" ${layer === name ? 'selected' : ''}>${t(name)}</option>`).join('')}</optgroup>
    </select></label>`}</div>
    <div class="monthLayout${marking ? ' marking' : ''}">
    <div class="monthStack"><section class="card monthCard">
      <div class="row"><h2 aria-live="polite">${btn('jump',`<bdi>${title}</bdi>${icon('right')}`,'monthTitle',
        `aria-label="${t('Jump to date')}, ${title}"`)}</h2>
        <div class="arrows">${btn('now','Today','link','aria-label="Go to today"')}
        ${step('prev','left',week ? 'Previous week' : 'Previous month',(week ? dates[0] : visible.first) <= '1900-01-01')}
        ${step('next','right',week ? 'Next week' : 'Next month',week ? dates.at(-1) >= max : nextMonth(visible.first) > max)}</div>
      </div>
      ${grid(state,visible,layer,trail?.matches)}
      ${marking ? '' : '<span id="dateHelp" hidden>Use arrow keys to change dates. Press Enter for day details.</span>'}
      ${marking ? rangeEditor(marking,data.days,today) : keyView(layer,!!stats.window,trail?.matches)}
    </section>
    ${marking ? '' : `${week ? agenda(state, dates) : ''}${periodLinks(state)}`}
    </div>${marking ? '' : dayPanel(state,cycleLink,trail)}
    </div>`;
}
