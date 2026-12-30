import { add, bleeding, symptoms, resume } from './model.js';
import { impactView } from './impact.js';
import { fmt, range, firstOfMonth, nextMonth, persian, calendarNames } from './dates.js';
export { fmt, range };
import { symptomHistory } from './patterns.js';
import { compareCycles } from './comparison.js';
import { chartHint, lengthChart, recentCaption } from './insights.js';
import { monthView, markPrompt, visibleDates } from './month.js';
import { dayLabel } from './cycle.js';
import { yearView } from './year.js';
import { icon } from './icons.js';
import { t, isFa, number, languageButton } from './language.js';

import { journal, summary } from './journal.js';
import { btn, esc } from './controls.js';
import { firstUse, startCard } from './first-use.js';
import { todayCheckin, quickLog } from './today.js';
import { topicNames } from './shortcuts.js';
import { estimateLink, estimateSource } from './estimates.js';
export { btn, esc, summary };

export const brand = '<div class="brand"><img width="39" height="39" src="mark.svg" alt=""><span>Mahora</span></div>';
export const tool = (action, name, label) =>
  btn(action, icon(name), 'tool', `aria-label="${label}" title="${label}"`);
export const pages = ['Today', 'Calendar', 'Insights', 'Journal'];
const count = (n) => (isFa() ? number(n) + ' روز' : n + ' day' + (n === 1 ? '' : 's'));

export function homeMonth({ month, today, data, stats }) {
  const { first, dates, labels, other } = visibleDates(month, data, false);
  let spotting = false;
  const cells = dates.map(d => {
    const day = data.days[d];
    const period = bleeding(day);
    const predicted = stats.window && d >= stats.window.from && d <= stats.window.to && !period;
    const spot = day?.flow === 'Spotting';
    if (spot) spotting = true;
    const marked = day && (!day.flow || Object.keys(day).length > 1);
    const label = [
      fmt(d, 'full'),
      d === today ? 'Today' : '',
      period ? 'Period' : '',
      day?.flow && day.flow !== 'Period' ? day.flow : '',
      predicted ? 'Estimated start' : '',
      marked ? 'Entry' : '',
    ]
      .filter(Boolean)
      .map(t)
      .join(isFa() ? '، ' : ', ');
    const classes = ['date', other(d) && 'other', period && 'period', spot && 'spotting',
      predicted && 'forecast', d === today && 'today', marked && 'marked'].filter(Boolean).join(' ');
    return btn('date', `<span>${fmt(d, 'number')}</span>`, classes,
      `value="${d}" aria-label="${esc(label)}" tabindex="${d === month ? 0 : -1}"
      ${d === today ? 'aria-current="date"' : ''} ${d < '1900-01-01' || d > '9998-12-31' ? 'disabled' : ''}`);
  });
  const step = (action, name, label, disabled) => btn(action, icon(name), 'tool',
    `aria-label="${t(label)}" title="${t(label)}" ${disabled ? 'disabled' : ''}`);
  return `<div class="row"><h2>${btn('jump', `<bdi>${fmt(first, 'month')}</bdi>${icon('right')}`, 'monthTitle', 'aria-label="' + t('Jump to date') + ', ' + fmt(first, 'month') + '"')}</h2><div class="arrows">
    ${first !== firstOfMonth(today) ? btn('now', 'Today', 'link') : ''}
    ${step('prev','left','Previous month',first <= '1900-01-01')}${step('next','right','Next month',nextMonth(first) > '9998-12-31')}</div></div>
    <div class="grid homeGrid" role="group" aria-label="${t('Calendar')}" aria-describedby="homeDateHelp" dir="${persian() ? 'rtl' : 'ltr'}">${labels
      .map((s) => `<span class="weekday">${s}</span>`)
      .join('')}${cells.join('')}</div>
    <span hidden id="homeDateHelp">Use arrow keys to change dates. Press Enter for day details.</span>
    <div class="legend"><span><i class="flowDay"></i>Period</span>${stats.window ? '<span><i class="estimateKey"></i>Estimated start</span>' : ''}${spotting ? '<span><i class="spotDay"></i>Spotting</span>' : ''}<span><i class="loggedDay"></i>Entry</span></div>`;
}

function calendar() {
  return `<section class="card homeDates">
    <details>
      <summary>${icon('Calendar')}${t('View month')}${icon('right')}</summary>
      <div class="calendar"></div>
    </details>
    ${btn('periodDays', icon('drop') + 'Edit period days', 'batchOpen')}
  </section>`;
}

function cycleLink(date, label, style = 'link', start = date) {
  const name = [label, t('View cycle'), t('Start') + ' ' + fmt(start, 'dated')].join(' · ');
  return btn('cycleView', `<span>${label}</span>` + icon('right'), style,
    `value="${date}" aria-haspopup="dialog" title="${t('View cycle')}" aria-label="${esc(name)}"`);
}
function hero({ stats, today, data }) {
  const { day, last, window: w, reason } = stats;
  let title = 'Track your cycle';
  let copy = 'Log your last period to start learning your cycle patterns.';
  if (stats.paused || (stats.boundary && !day)) {
    title = stats.paused ? 'Estimates paused' : 'A fresh start';
    copy = reason;
  } else if (last) {
    title = cycleLink(today, dayLabel(day), 'cycleTitle', last.start);
    copy = w ? `${t('Next period may start')} <strong>${range(w.from,w.to)}</strong>
      ${today >= w.from ? t('Today is in this range.') : estimateSource(w)}` : reason;
  }
  return `<section class="hero">
    <div class="eyebrow">${icon('drop')} My cycle</div><h2>${title}</h2>
    <p>${copy}</p><div class="actions">${btn('period', icon('plus') + (bleeding(data.days[today]) ? 'Edit period' : 'Log period'), 'primary')}
    ${stats.paused ? btn('reviewChanges', 'Review changes', 'secondary') :
      data.estimates && last ? btn('estimateReview',w ? 'Why these dates?' : 'About estimates','whyEstimate','aria-haspopup="dialog"') :
      last ? tool('method', 'info', 'About cycle estimates') : ''}</div>
  </section>`;
}
function dashboard(state) {
  const day = state.data.days[state.today] || {};
  const starting = firstUse(state);
  return `<div class="dashboard${starting ? '' : ' returning'}">
    ${starting ? startCard(state.today) : hero(state)}
    ${todayCheckin(day, starting, state.data.todayTopics)}
    ${calendar()}
    ${quickLog(day, starting, state.data.todayTopics)}
  </div>`;
}
export function conflictView(conflicts) {
  const labels = {
    flow: 'Flow',
    mood: 'Mood',
    pain: 'Pain level',
    symptoms: 'Symptoms',
    impact: 'Daily impact',
    note: 'Notes',
    context: 'Cycle change',
    entry: 'Entry',
    usual: 'Usual cycle length',
    weekStart: 'First day of the week',
    todayTopics: 'Today shortcuts',
    calendar: 'Calendar & date labels',
  };
  function valueText(field, value) {
    if (value === undefined || (field === 'usual' && !value))
      return `<em>${t(field === 'entry' ? 'Entry deleted' : 'Not recorded')}</em>`;
    if (field === 'entry')
      return `<span>${summary(value)}</span>${value.note ? valueText('note', value.note) : ''}`;
    if (field === 'note') return `<span dir="auto" class="note">${esc(value)}</span>`;
    if (field === 'symptoms') return value.length ? value.map(t).join(' · ') : t('No symptoms');
    if (field === 'impact') return value.length ? value.map(t).join(' · ') : t('No disruption');
    if (field === 'pain') return number(value) + ' / ' + number(10);
    if (field === 'usual') return count(value);
    if (field === 'calendar') return t(calendarNames[value]);
    if (field === 'todayTopics') return topicNames(value ? value.split(',') : []);
    return t(value);
  }
  return (
    `<p>${t('Another window edited the same details. Choose which version to save for each one. Other changes will be kept.')}</p>` +
    conflicts
      .map(({ date, field, mine, theirs }, i) => {
        const choice = (id, title, value) =>
          `<label><input required type="radio" name="pick${i}" value="${id}"><span><small>${t(title)}</small>${valueText(field, value)}</span></label>`;
        return `<fieldset class="conflict"><legend>${t(labels[field])}${date ? ' · <bdi>' + fmt(date, 'dated') + '</bdi>' : ''}</legend>
      ${choice('mine', 'My edit', mine)}${choice('saved', 'Saved in the other window', theirs)}</fieldset>`;
      })
      .join('')
  );
}
function calendarView(state) {
  const { year, weekView, marking } = state.filters;
  const mode = marking ? `<strong class="markTitle" role="status">${markPrompt(marking)}</strong>` :
    `<div class="calendarMode" role="group" aria-label="Calendar view">
      ${btn('weekView', 'Week', '', `aria-pressed="${!!weekView && !year}"`)}
      ${btn('monthView', 'Month', '', `aria-pressed="${!weekView && !year}"`)}
      ${btn('yearView', 'Year', '', `aria-pressed="${!!year}"`)}</div>`;
  return year ? mode + yearView(state) : monthView(state,mode,cycleLink);
}
export const method = `<h3>How estimates work</h3><p>Day 1 is the first logged day of a period. Consecutive flow days count as one period. Spotting is separate. A missing day splits a period.</p><p>We use the middle length (median) of up to six recent cycles, or your usual length until two starts are logged. The estimate spans at least three days either side and includes the shortest and longest recent cycles.</p><p>Recording a cycle change pauses estimates. Intervals during or across a pause are excluded. After a restart, we wait for two new starts and ignore the previous usual length.</p><p>This planning range is unvalidated. Missed logs, hormonal changes, pregnancy and irregular cycles can make it unreliable. Never use it for contraception, fertility timing or diagnosis.</p>`;
export const care = `<h3>When to seek care</h3><p>Talk with a clinician if bleeding disrupts your life, lasts more than seven days, occurs between periods, or comes with severe pain. Seek urgent medical help for severe or worsening pelvic pain that painkillers haven’t helped.</p><small>Sources · NHS, Heavy periods and Period pain</small>`;
function weekRow(block, index, state) {
  const {data, filters:{week,focus}} = state;
  const {first,last,checked,reported} = block;
  const expanded = week === index;
  const label = focus || 'Any symptom';
  const dates = Array.from({length:7},(_,i) => {
    const date = add(first,i);
    const item = block.dates.find(item=>item.d===date);
    return {date,kind:!item ? 'missing' : item.match ? 'hit' : 'other'};
  });
  const marks = dates.map(({kind})=>`<i class="${kind}"></i>`).join('');
  const total = checked ? (isFa() ? `${number(reported)} از ${number(checked)}` : `${reported} of ${checked}`) : '—';
  const period = range(first,last);
  const title = checked ? isFa() ? `${total} ثبت با ${t(label)}` :
    `${total} check-ins with ${label.toLowerCase()}` : t('No symptom check-ins this week.');
  const toggle = btn('week',`<bdi>${period}</bdi><span class="dayMarks" aria-hidden="true">${marks}</span>
    <strong>${total}</strong>${icon('right')}`,'weekBar',
    `value="${index}" aria-expanded="${expanded}" aria-label="${period} · ${title}"`);
  if (!expanded) return toggle;
  const links = dates.map(({date,kind}) => {
    const list = data.days[date]?.symptoms;
    return btn('patternDay',
    `<bdi>${fmt(date)}</bdi><span>${list ? list.map(t).join(isFa()?'، ':', ') || t('No symptoms') : t('Unrecorded')}</span>${icon(list?'right':'plus')}`,
    'dayLink '+kind,`value="${date}" aria-haspopup="dialog"`);
  }).join('');
  return toggle + `<div class="weekDetails">${checked?'':'<p>No symptom check-ins this week.</p>'}${links}</div>`;
}

export function patternView(state) {
  const {data,today,filters:{focus,weeks}} = state;
  const {blocks, checked, reported, withFlow, clear, ranking, start} = symptomHistory(data,today,weeks,focus);
  const select = `<select id="patternWeeks" aria-label="Time range">${[4,8,12].map(n=>
    `<option value="${n}" ${n===weeks?'selected':''}>${n} weeks</option>`).join('')}</select>`;
  const heading = '<h2>Symptom patterns</h2>';
  if (!checked) return `<div class="row">${heading}${select}</div>
    <p>${isFa() ? `از ${fmt(start)} تا ${fmt(today)} وضعیت علائم ثبت نشده است. علائم را انتخاب کنید یا «بدون علامت» را بزنید.` :
    `No symptom check-ins from ${fmt(start)} to ${fmt(today)}. Select symptoms or choose “No symptoms” to start a pattern.`}</p>
    ${btn('symptoms',icon('plus')+'Check in today','secondary')}`;
  const label = isFa() ? 'ثبت با '+t(focus || 'Symptoms') : 'Check-ins with '+(focus ? focus.toLowerCase() : 'symptoms');
  return `${heading}
    <div class="chartFilters"><select aria-label="Symptom" id="patternFocus"><option value="">Any symptom</option>
      ${symptoms.map(s => `<option value="${s}" ${focus===s?'selected':''}>${s}</option>`).join('')}</select>${select}</div>
    <div class="patternMetrics" role="status">
      <div><span>${label}</span><b>${isFa() ? number(reported)+' از '+number(checked) : reported+' / '+checked}</b></div>
      <bdi>${range(start,today)}</bdi>
      <div class="patternCounts"><span>${t('Also on period days')} <strong>${number(withFlow)}</strong></span>
        <span>${t('Symptom-free days')} <strong>${number(clear)}</strong></span></div>
    </div>
    <div class="chartKey"><span><i class="hit"></i>${t(focus || 'Any symptom')}</span><span><i class="other"></i>Other check-in</span>
      <span><i class="missing"></i>Unrecorded</span></div>
    <div class="weekChart" role="group" aria-label="Weekly symptom check-ins">
      ${blocks.map((b,i)=>weekRow(b,i,state)).reverse().join('')}
    </div>
    ${ranking.length ? `<details class="frequency"><summary>All symptoms in this range</summary>${ranking.map(([name,n])=>
      btn('patternSymptom',`<span>${t(name)}</span><meter aria-hidden="true" min="0" max="${checked}" value="${n}"></meter><span>${count(n)}</span>${icon('right')}`,
      'symptomFrequency',`value="${name}"`)).join('')}</details>` : ''}
    <details class="patternInfo"><summary>How to read these weeks</summary>
      <p>Each row covers seven days in date order. Select a week to see or edit each day.</p>
      <p>Only days with a symptom check-in count. A missing day is different from choosing “No symptoms”.</p>
    </details>`;
}
export function comparisonView({ data, stats, filters }) {
  const heading = '<h2>Compare cycles</h2>';
  if (!stats.currentCycles.length) {
    const message = stats.paused
      ? 'Comparisons are paused. After a restart, two new period starts will create the first row.'
      : stats.day ? 'Log one more period start to compare the first and last seven days.' :
        'Log two period starts to see one complete cycle. Each later start adds a row for comparison.';
    return `${heading}<p class="comparisonIntro">${message}</p>`;
  }
  const { metric = '', limit = 6, side } = filters.comparison || {};
  const { rows, totals, pain, overlap } = compareCycles(data, stats, { metric, limit });
  const fa = isFa();
  const measure = metric === 'impact' ? 'Daily impact' : pain ? 'Pain level' : metric || 'Any symptom';
  const windowLabel = side === 'first' ? 'Cycle day' : 'Days before next period';
  const ratio = ({ recorded, positive, sum }) => {
    if (!recorded) return '—';
    if (!pain) return fa ? number(positive) + ' از ' + number(recorded) : positive + ' of ' + recorded;
    const mean = (sum / recorded).toLocaleString(fa ? 'fa-IR' : 'en-US', { maximumFractionDigits: 1 });
    return fa ? mean + ' از ۱۰' : mean + ' / 10';
  };
  const coverage = ({ recorded, total }) =>
    fa ? `${number(recorded)} از ${number(total)} روز ثبت شده` : `${recorded} of ${total} days logged`;
  const option = (value, label, current) =>
    `<option value="${value}" ${value === current ? 'selected' : ''}>${label}</option>`;
  const periods = [3, 6, 12]
    .map((n) => option(n, fa ? `تا ${number(n)} چرخه` : `Up to ${n} cycles`, limit))
    .join('');
  const metrics = ['', 'pain', 'impact', ...symptoms]
    .map((m) => option(m, m === 'impact' ? 'Daily impact' : m === 'pain' ? 'Pain level' : m || 'Any symptom', metric))
    .join('');
  const tab = (key, label) => {
    const values = totals[key];
    const value = pain ? values.sum : values.positive;
    const max = values.recorded * (pain ? 10 : 1);
    const bar = max ? `<meter aria-hidden="true" min="0" max="${max}" value="${value}"></meter>` : '';
    return btn('compareSide',
      `<span>${t(label)}</span><b>${max ? ratio(values) : t('No check-ins')}</b>${icon('right')}
       ${bar}<small>${coverage(values)}</small>`,
      'compareTab',`aria-expanded="${side===key}" value="${key}"`);
  };
  const cell = (day) => {
    if (!day) return '<span class="outside" aria-hidden="true"></span>';
    const { value, date } = day;
    const missing = value === undefined;
    const kind = missing
      ? 'unknown'
      : pain
        ? value === 0
          ? 'clear'
          : value <= 3
            ? 'low'
            : value <= 6
              ? 'mid'
              : 'high'
        : value
          ? 'high'
          : 'clear';
    const marker = missing ? '–' : pain ? number(value) : value ? '✓' : '○';
    const description = missing
      ? t('Unrecorded')
      : pain
        ? fa
          ? `درد ${number(value)} از ۱۰`
          : `Pain ${value} of 10`
        : metric === 'impact' ? t(value ? 'Any disruption' : 'No disruption')
        : t(measure) + ' · ' + t(value ? 'Reported' : 'Not selected');
    const title = [fmt(date, 'day'), t('Cycle day') + ' ' + number(day.day), description].join(' · ');
    return btn(
      'compareDay',
      marker,
      'compareDay ' + kind,
      `value="${date}" data-cycle-day="${day.day}" aria-label="${title}" title="${title}"`,
    );
  };
  const header = Array.from(
    { length: 7 },
    (_, i) => `<span>${number(side === 'first' ? i + 1 : 7 - i)}</span>`,
  ).join('');
  const body = side ? rows.map(row=>`<div class="compareRow" role="group" aria-label="${fmt(row.start, 'dated')}">
    <div class="compareStart"><bdi>${fmt(row.start, 'dated')}</bdi><small>${count(row.length)}</small></div>
    <div class="compareDays">${row[side].days.map(cell).join('')}</div>
    </div>`).join('') : '';
  const countLabel = fa ? `${number(rows.length)} چرخهٔ کامل` :
    `${rows.length} completed cycle${rows.length===1?'':'s'}`;
  const detail = side ? `<div class="compareDetail">
    <div class="compareCaption">${side === 'first' ? 'Day 1 is the period start.' : 'Day 1 here means one day before the next period.'}</div>
    <div class="compareKey">${pain ? '<span>Scores from 0 to 10</span>' : metric === 'impact' ? '<span><b>✓</b>Any disruption</span><span><b>○</b>No disruption</span>' : '<span><b>✓</b>Reported</span><span><b>○</b>Not selected</span>'}<span><b>–</b>Unrecorded</span></div>
    <div class="compareTable">
      <div class="compareHead"><span>Cycle start</span><span>${windowLabel}</span></div>
      <div class="compareRow compareNumbers" aria-hidden="true"><span></span><div class="compareDays">${header}</div></div>
      ${body}
    </div>
    <small class="compareHelp">Select a day to review or edit it. Only logged values count. The current cycle is excluded.</small>
    </div>` : '';
  return `${heading}
    <div class="chartFilters"><select id="cycleMetric" aria-label="Compare by">${metrics}</select>
      <select id="cycleLimit" aria-label="Number of cycles">${periods}</select></div>
    <div class="comparisonSummary" role="status"><strong>${t(pain ? 'Average pain score' : metric==='impact' ? 'Days with disruption' : 'Days reported')}</strong>
      <span>${countLabel}</span></div>
    <div class="compareTabs" role="group" aria-label="Comparison window">${tab('first','First 7 days')}${tab('last','Last 7 days')}</div>
    ${overlap ? '<small class="compareHelp">For cycles under 14 days the two windows overlap. Blank spaces are outside the cycle.</small>' : ''}
    ${detail || '<small class="compareHelp">Only logged days count. Choose a row to see individual days.</small>'}
    <details class="compareInfo"><summary>How to read this comparison</summary>
    <p>Each row runs from one period start to the day before the next. Only completed cycles since your latest restart are included. Missing period dates may change the rows.</p>
    <p>${metric === 'impact' ? 'The count shows days with any disruption out of days with an impact check-in. Each day counts once.' : pain ? 'Each average uses days with a pain score, including zero. A dash means no pain score was recorded.' : 'The top number counts days with the selected symptom out of days with a symptom check-in. An open circle means the symptom was not selected. A dash means there was no check-in.'}</p>
    <p>Each window is counted separately. These observations cannot establish a cause or a diagnosis.</p></details>`;
}
const charts = [
  ['patterns','leaf','Symptom patterns','See how symptoms vary by week',patternView],
  ['comparison','layers','Compare cycles','Compare the first or last seven days',comparisonView],
  ['dailyImpact','heart','Daily impact','See which activities were affected',impactView],
];

export function chartPanel(state) {
  const active = charts.find(([key])=>key===state.filters.chart);
  const choices = charts.filter(chart=>chart!==active).map(([key,art,title,hint])=>
    btn('chart',icon(art)+`<span><strong>${t(title)}</strong><small>${esc(chartHint(key,state,hint))}</small></span>`+icon('right'),
      'chartChoice',`value="${key}"`)).join('');
  const heading = active ? 'Other charts' : state.stats.entries.length ? 'Explore charts' : '';
  const menu = `<div class="chartChoices">${heading ? `<h2>${t(heading)}</h2>` : ''}${choices}</div>`;
  if (!active) return menu;
  const [key,,title,,draw] = active;
  return `${btn('chart',icon('left')+t('All charts'),'chartBack',`aria-description="${t(title)}"`)}
    <section id="${key}">${draw(state)}</section>${menu}`;
}

export function periodHistory({stats:s,today},selected) {
  const rows = s.periods.map((p,i)=>{
    const cycle = s.cycles[i] ? cycleLink(p.start,count(s.cycles[i]))
      : i === s.periods.length-1 && s.day ? cycleLink(today,t('Current'),'link',p.start) : 'Excluded';
    const start = btn('pastPeriod',fmt(p.start,'dated'),'link',`value="${p.start}"`);
    return `<tr><td>${start}</td><td>${count(p.length)}</td><td>${cycle}</td></tr>`;
  });
  return `${lengthChart(s,selected)}
    <div class="periodHistory"><table><thead><tr><th>Start</th><th>Flow logged</th><th>Cycle</th></tr></thead>
    <tbody>${rows.reverse().join('')}</tbody></table></div>`;
}

function insights(state) {
  const s = state.stats;
  const metric = s.currentCycles.length>1 ? ['Typical cycle',count(s.median)] :
    s.currentCycles.length===1 ? ['Completed cycle',count(s.median)] :
    s.day ? ['Cycle day',number(s.day)] : ['Flow logged',count(s.last?.length || 0)];
  return `<div class="split insightPage"><div class="stack">
    <section class="card cycleOverview"><div class="row"><h2>Cycle overview</h2>${tool('method', 'info', 'About cycle estimates')}</div>
    ${s.last?`<div class="metrics"><div>${icon('refresh')}<span>${t(metric[0])}<b>${metric[1]}</b></span></div><div>${icon('drop')}<span>Last period start<b>${fmt(s.last.start)}</b></span></div></div>`:''}
    <div class="estimateLine">${s.window ? estimateLink(s.window) : `<p>${s.reason}</p>
    ${state.data.estimates && !s.paused && s.last ? btn('estimateReview', 'Review estimates' + icon('right'), 'link reviewLink') : ''}`}</div>
    ${
      s.periods.length
        ? `<details class="cycleRecords"><summary>${icon('Calendar')}<div>${t('Period history')} <span>${number(s.periods.length)}</span>${recentCaption(s)}</div>${icon('right')}</summary>
          <div class="recordList"></div></details>`
        : ''
    }
    ${btn('addPeriods', icon('plus') + 'Add past periods', s.periods.length?'link addHistory':'secondary')}</section>
    ${s.entries.length ? `<div class="card chartPanel">${chartPanel(state)}</div>` :
      `<details class="card emptyCharts" ${state.filters.chart?'open':''}>
        <summary>${icon('Insights')}${t('Explore charts')}${icon('right')}</summary>
        <div class="chartPanel">${chartPanel(state)}</div></details>`}
    </div><div class="stack">
    <section class="card context"><h2>Cycle changes</h2>
    <p>${s.paused ? (isFa() ? 'توقف تخمین از ' : 'Estimates paused since ') + fmt(s.boundary, 'dated') + '.' : s.boundary ? (isFa() ? 'محاسبه بر اساس شروع‌های قاعدگی از ' : 'Using period starts since ') + fmt(s.boundary, 'dated') + '.' : 'Record a change such as pregnancy or a new contraceptive to pause estimates.'}</p>
    ${s.changes
      .slice(-3)
      .reverse()
      .map((d) =>
        btn(
          'changeDate',
          `<span>${state.data.days[d].context === resume ? 'Estimates restarted' : state.data.days[d].context}<small>${fmt(d, 'day')}</small></span>${icon('pen')}`,
          'entryrow',
          `value="${d}"`,
        ),
      )
      .join('')}
    ${s.changes.length > 3 ? '<p>Earlier changes are in Journal.</p>' : ''}
    ${btn('context', icon('plus') + (s.paused ? 'Update or restart' : 'Log a change'), 'secondary')}</section>
    <section class="card visit"><h2>${icon('Journal')} Visit summary</h2><p>Review selected entries together or save a copy for your appointment.</p>${btn('report', 'Create summary ' + icon('arrow'), 'secondary')}</section>
    <section class="card prose">${care}</section></div></div>`;
}
export function revisionButton(action) {
  const label = action === 'redo' ? 'Redo last change' : 'Undo last change';
  return action ? btn('revision', icon(action) + `<small>${action === 'redo' ? 'Redo' : 'Undo'}</small>`,
    'revisionAction', `aria-label="${label}" title="${label}" aria-haspopup="dialog"`) : '';
}

export function view(state) {
  const { page, secret, today } = state;
  const starting = page === 'Today' && firstUse(state);
  const recovery = revisionButton(state.revisionAction);
  const mainAction = page === 'Calendar' && !state.filters.year
    ? state.filters.marking ? btn('resetMark', icon('refresh') + t('Reset'), 'secondary', state.filters.marking.start ? '' : 'disabled')
      : btn('markPeriod',icon('drop') + t('Mark period'),'primary')
    : page==='Journal' && !state.stats.entries.length ? '' :
      btn('log', icon('plus') + 'Log entry', page==='Today'?'secondary':'primary');
  const nav = pages
    .map((name) =>
      btn(
        'page',
        icon(name) + name,
        'navitem',
        `value="${name}" ${page === name ? 'aria-current="page"' : ''}`,
      ),
    )
    .join('');
  return `${btn('skipMain','Skip to main content','focusJump')}<header><div class="wrap">${brand}<nav aria-label="Main">${nav}</nav>
    <div class="actions">${starting ? languageButton() : ''}${tool('hide', 'hide', 'Hide screen')}${secret ? tool('lock', 'lock', 'Lock now') : ''}${tool('reminder', 'bell', 'Check-in reminder')}${tool('settings', 'settings', 'Settings')}</div></div></header>
    <main class="wrap"><div class="heading row"><div><h1 tabindex="-1">${page}</h1>${page === 'Today' ?
      `<span><time datetime="${today}" aria-label="${fmt(today,'full')}"><bdi>${fmt(today,'full')}</bdi><bdi>${fmt(today,'day')}</bdi></time></span>` : ''}</div>
    <div class="entryActions">${recovery}${mainAction}</div></div>
    ${{ Today: dashboard, Calendar: calendarView, Journal: journal, Insights: insights }[page](state)}
    ${btn('storage', icon('refresh') + 'Update ready' + icon('right'), 'releaseAlert', 'hidden')}
    <footer>${btn('settings', secret ? icon('lock') + 'Encrypted on this device' : icon('info') + 'Privacy & storage', 'muted')}${starting ? btn('restore', 'Open backup', 'muted') : languageButton()}${btn('method', 'Tracking guide', 'muted')}</footer></main>`;
}
