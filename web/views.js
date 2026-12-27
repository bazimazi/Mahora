import { add, moods, bleeding, symptoms, resume } from './model.js';
import { fmt, range, firstOfMonth, monthInfo, persian, calendarNames } from './dates.js';
export { fmt, range };
import { symptomHistory } from './patterns.js';
import { compareCycles } from './comparison.js';
import { yearView } from './year.js';
import { icon, face } from './icons.js';
import { t, isFa, number, languageButton, searchKey } from './language.js';

export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const brand = '<div class="brand"><img width="39" height="39" src="mark.svg" alt="">Mahora</div>';
export const btn = (action, label, cls = '', attrs = '') =>
  `<button type="button" class="${cls}" data-do="${action}" ${attrs}>${label}</button>`;
export const tool = (action, name, label) =>
  btn(action, icon(name), 'tool', `aria-label="${label}" title="${label}"`);
export const pages = ['Today', 'Calendar', 'Insights', 'Journal'];
export const moodRow = (mood) =>
  `<div class="moods">${moods.map((m, i) => btn('mood', face(i) + m, 'mood', `value="${m}" aria-pressed="${m === mood}"`)).join('')}</div>`;
const count = (n) => (isFa() ? number(n) + ' روز' : n + ' day' + (n === 1 ? '' : 's'));

function calendar({ month, today, data, stats, selected, page }) {
  const big = page === 'Calendar';
  const { first, days, offset, labels } = monthInfo(month, data.saturday ? 6 : data.monday ? 1 : 0);
  const cells = [];
  for (let i = -offset; i < Math.ceil((days + offset) / 7) * 7 - offset; i++) {
    const d = add(first, i);
    const day = data.days[d];
    const period = bleeding(day);
    const predicted = stats.window && d >= stats.window.from && d <= stats.window.to && !period;
    const other = i < 0 || i >= days;
    const marked = day && (!period || Object.keys(day).length > 1);
    const label = [
      fmt(d, 'full'),
      d === today ? 'Today' : '',
      period ? 'Period' : '',
      predicted ? 'Estimated start' : '',
      marked ? 'Entry' : '',
    ]
      .filter(Boolean)
      .map(t)
      .join(isFa() ? '، ' : ', ');
    cells.push(
      btn(
        'date',
        `<span>${fmt(d, 'number')}</span>`,
        `date ${other ? 'other' : ''} ${period ? 'period' : ''} ${predicted ? 'forecast' : ''} ${d === today ? 'today' : ''} ${marked ? 'marked' : ''} ${big && d === selected ? 'selected' : ''}`,
        `value="${d}" aria-label="${label}" ${d < '1900-01-01' ? 'disabled' : ''}`,
      ),
    );
  }
  return `<section class="card calendar ${big ? 'expanded' : ''}">
    <div class="row"><h2>${btn('jump', `<bdi>${fmt(first, 'month')}</bdi>${icon('right')}`, 'monthTitle', 'aria-label="' + t('Jump to date') + ', ' + fmt(first, 'month') + '"')}</h2><div class="arrows">
    ${first !== firstOfMonth(today) ? btn('now', 'Today', 'link') : ''}
    ${tool('prev', 'left', 'Previous month')}${tool('next', 'right', 'Next month')}</div></div>
    <div class="grid" ${persian() ? 'lang="fa" dir="rtl"' : ''}>${labels
      .map((s) => `<span class="weekday">${s}</span>`)
      .join('')}${cells.join('')}</div>
    <div class="legend"><span><i></i>Period</span>${data.estimates && !stats.paused ? '<span><i></i>Estimated start</span>' : ''}<span><i></i>Entry</span></div>
    ${btn('periodDays', icon('Calendar') + 'Edit period days', 'batchOpen')}
  </section>`;
}

function hero({ stats, today, data }) {
  const { day, last, window: w, reason } = stats;
  let title = 'Track your cycle';
  let copy = 'Log your last period to start learning your cycle patterns.';
  if (stats.paused || (stats.boundary && !day)) {
    title = stats.paused ? 'Estimates paused' : 'A fresh start';
    copy = reason;
  } else if (last) {
    title = isFa() ? `روز ${number(day)} چرخه` : `Cycle day ${day}`;
    copy = w
      ? isFa()
        ? `شروع احتمالی قاعدگی بعدی <strong>${range(w.from, w.to)}</strong><br>${w.count ? 'بر اساس ' + number(w.count) + ' چرخه اخیر' : 'بر اساس طول معمول چرخه شما'}`
        : `Next period may start <strong>${range(w.from, w.to)}</strong>.<br>${w.count ? 'Based on ' + w.count + ' recent cycle' + (w.count === 1 ? '' : 's') : 'Based on your usual cycle length'}.`
      : reason;
  }
  return `<section class="hero">
    <div class="eyebrow">${icon('drop')} My cycle</div><h2>${title}</h2>
    <p>${copy}</p><div class="actions">${btn('period', icon('plus') + (bleeding(data.days[today]) ? 'Edit period' : 'Log period'), 'primary')}
    ${stats.paused ? btn('reviewChanges', 'Review changes', 'secondary') : last ? tool('method', 'info', 'About cycle estimates') : ''}</div>
  </section>`;
}
function dashboard(state) {
  const day = state.data.days[state.today] || {};
  return `<div class="dashboard">
    ${hero(state)}
    ${calendar(state)}
    <section class="card checkin"><div class="row"><h2>How are you feeling?</h2>${btn('entry', 'Full check-in ' + icon('arrow'), 'link')}</div>
    ${moodRow(day.mood)}
    <div class="symptoms"><div class="row"><h3>Symptoms</h3>${btn('symptoms', icon('plus') + ' Add symptoms', 'link')}</div>
    ${day.symptoms ? `<div class="tags">${(day.symptoms.length ? day.symptoms : ['No symptoms']).map((s) => `<span>${s}</span>`).join('')}</div>` : '<p>No symptom check-in yet</p>'}</div></section>
    <section class="card quick"><h2>Quick log</h2>
    ${[
      ['drop', 'Flow', day.flow],
      ['pulse', 'Pain', day.pain != null ? day.pain + '/10' : ''],
      ['pen', 'Notes', day.note ? 'Edit note' : ''],
    ]
      .map(([ic, label, v]) =>
        btn(
          label.toLowerCase(),
          `<span class="badge">${icon(ic)}</span>${label}<small>${v || ''}</small>${icon('right')}`,
          'quickrow',
        ),
      )
      .join('')}
    </section></div>`;
}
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
  ]
    .filter(Boolean)
    .map((s) => (localized ? t(s) : s))
    .join(' · ');
}
export function conflictView(conflicts) {
  const labels = {
    flow: 'Flow',
    mood: 'Mood',
    pain: 'Pain level',
    symptoms: 'Symptoms',
    note: 'Notes',
    context: 'Cycle change',
    entry: 'Entry',
    usual: 'Usual cycle length',
    weekStart: 'First day of the week',
    calendar: 'Calendar & date labels',
  };
  function valueText(field, value) {
    if (value === undefined || (field === 'usual' && !value))
      return `<em>${t(field === 'entry' ? 'Entry deleted' : 'Not recorded')}</em>`;
    if (field === 'entry')
      return `<span>${summary(value)}</span>${value.note ? valueText('note', value.note) : ''}`;
    if (field === 'note') return `<span dir="auto" class="note">${esc(value)}</span>`;
    if (field === 'symptoms') return value.length ? value.map(t).join(' · ') : t('No symptoms');
    if (field === 'pain') return number(value) + ' / ' + number(10);
    if (field === 'usual') return count(value);
    if (field === 'calendar') return t(calendarNames[value]);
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
  const annual = !!state.filters.year;
  const mode = `<div class="calendarMode" role="group" aria-label="Calendar view">
    ${btn('monthView', 'Month', '', `aria-pressed="${!annual}"`)}
    ${btn('yearView', 'Year', '', `aria-pressed="${annual}"`)}</div>`;
  if (annual) return mode + yearView(state);
  const { selected: d, data, today, stats } = state;
  const day = data.days[d];
  const w = stats.window;
  const period = stats.periods.find((p) => p.start <= d && p.end >= d);
  return mode + `<div class="split">${calendar(state)}<section class="card detail"><h2>${fmt(d, 'day')}</h2>
    ${w && d >= w.from && d <= w.to ? '<p>Estimated period start window</p>' : ''}
    ${day ? `<p>${summary(day)}</p><p class="note">${esc(day.note || '')}</p>` : '<p>' + (d > today ? 'You can log this day once it arrives.' : 'No entry for this day.') + '</p>'}
    ${
      d <= today
        ? `<div class="stack">${btn('entry', icon(day ? 'pen' : 'plus') + (day ? 'Edit entry' : 'Log entry'), 'primary')}
    ${btn('period', icon('drop') + (period ? 'Edit period' : 'Log period'), 'secondary')}</div>`
        : ''
    }
    <div class="explain">${icon('info')}<span>Select a day to see its details. Estimates can shift and should never be used for contraception.</span></div></section></div>`;
}
export function history({ stats, data }, q = '', limit = 30) {
  const query = searchKey(q);
  const keys = [];
  for (let i = stats.entries.length - 1; i >= 0 && keys.length <= limit; i--) {
    const d = stats.entries[i];
    if (
      !query ||
      searchKey(
        [
          d,
          fmt(d, 'full'),
          summary(data.days[d]),
          isFa() ? summary(data.days[d], false) : '',
          data.days[d].note,
        ].join(' '),
      ).includes(query)
    )
      keys.push(d);
  }
  return keys.length
    ? keys
        .slice(0, limit)
        .map((d) => {
          const day = data.days[d];
          return btn(
            'history',
            `<span><b>${fmt(d, 'day')}</b><span>${summary(day)}</span>${day.note ? `<span class="excerpt">${esc(day.note)}</span>` : ''}</span>${icon('right')}`,
            'entryrow',
            `value="${d}"`,
          );
        })
        .join('') + (keys.length > limit ? btn('more', 'Load more', 'secondary') : '')
    : `<div class="empty">${icon('Journal')}<h2>${q ? 'No matching entries' : 'Your journal is ready'}</h2><p>${q ? 'Try another date, feeling or symptom.' : 'Keep a record of your flow, moods, symptoms and notes.'}</p>${q ? '' : btn('entry', icon('plus') + 'Log entry', 'primary')}</div>`;
}
function journal(state) {
  return `<section class="card journal">${state.stats.entries.length ? `<label class="search">${icon('search')}<input type="search" id="search" placeholder="Search dates, symptoms and notes" aria-label="Search journal"></label>` : ''}<div id="results">${history(state)}</div></section>`;
}

export const method = `<h3>How estimates work</h3><p>Day 1 is the first logged day of a period. Consecutive flow days count as one period. Spotting is separate. A missing day splits a period.</p><p>We use the middle length (median) of up to six recent cycles, or your usual length until two starts are logged. The estimate spans at least three days either side and includes the shortest and longest recent cycles.</p><p>Recording a cycle change pauses estimates. Intervals during or across a pause are excluded. After a restart, we wait for two new starts and ignore the previous usual length.</p><p>This planning range is unvalidated. Missed logs, hormonal changes, pregnancy and irregular cycles can make it unreliable. Never use it for contraception, fertility timing or diagnosis.</p>`;
export const care = `<h3>When to seek care</h3><p>Talk with a clinician if bleeding disrupts your life, lasts more than seven days, occurs between periods, or comes with severe pain. Seek urgent medical help for severe or worsening pelvic pain that painkillers haven’t helped.</p><small>Sources · NHS, Heavy periods and Period pain</small>`;
function trend(stats) {
  if (stats.currentCycles.length < 2) return '';
  const values = stats.currentCycles.slice(-6);
  const max = Math.max(...values);
  const starts = stats.periods.slice(-values.length - 1, -1);
  return `<h3>Recent cycle lengths</h3><div class="trend" role="list" aria-label="Cycle length in days by start date">
    ${values
      .map((n, i) => {
        const height = Math.max(1, Math.round((94 * n) / max));
        return `<div role="listitem" aria-label="${fmt(starts[i].start, 'day')}, ${count(n)}"><b>${n}</b>
        <svg aria-hidden="true" viewBox="0 0 32 94" preserveAspectRatio="none"><rect y="${94 - height}" width="32" height="${height}" rx="6"/></svg>
        <small>${fmt(starts[i].start)}</small></div>`;
      })
      .join('')}</div>`;
}
export function patternView({ data, today, filters }) {
  const { focus, weeks, week } = filters;
  const { blocks, checked, reported, withFlow, clear, ranking, start } = symptomHistory(
    data,
    today,
    weeks,
    focus,
  );
  const active = week ?? blocks.findLastIndex((b) => b.checked);
  const chosen = blocks[active],
    label = focus || 'Any symptom';
  return `<div class="row"><h2>Symptom patterns</h2>
    <select id="patternWeeks" aria-label="Time range">${[4, 8, 12].map((n) => `<option value="${n}" ${n === weeks ? 'selected' : ''}>${n} weeks</option>`).join('')}</select></div>
    ${
      !checked
        ? `<p>${isFa() ? `از ${fmt(start)} تا ${fmt(today)} وضعیت علائم ثبت نشده است. علائم را انتخاب کنید یا «بدون علامت» را بزنید.` : `No symptom check-ins from ${fmt(start)} to ${fmt(today)}. Select symptoms or choose “No symptoms” to start a pattern.`}</p>${btn('symptoms', icon('plus') + 'Check in today', 'secondary')}`
        : `<div class="row patternFilter"><select aria-label="Symptom" id="patternFocus"><option value="">Any symptom</option>${symptoms.map((s) => `<option ${focus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <span>${range(start, today)}</span></div>
    <div class="patternMetrics"><div><b>${isFa() ? number(reported) + ' از ' + number(checked) : reported + ' / ' + checked}</b>${isFa() ? 'ثبت با ' + t(focus || 'Symptoms') : 'Check-ins with ' + (focus ? focus.toLowerCase() : 'symptoms')}</div><div><b>${withFlow}</b>Also on period days</div><div><b>${clear}</b>Symptom-free days</div></div>
    <div class="weekChart" role="group" aria-label="Weekly symptom check-ins">
    ${blocks
      .map((b, i) =>
        btn(
          'week',
          `<span class="weekStack">${Array.from({ length: 7 }, (_, k) => `<i class="${k < b.reported ? 'hit' : k < b.checked ? 'logged' : ''}"></i>`).join('')}</span>
     <span>${fmt(b.first).replace(' ', '<br>')}</span>`,
          'weekBar',
          `value="${i}" aria-pressed="${active === i}" aria-label="${range(b.first, b.last)}, ${isFa() ? `${number(b.reported)} از ${number(b.checked)} ثبت با ${t(label)}` : `${b.reported} of ${b.checked} check-ins with ${label.toLowerCase()}`}"`,
        ),
      )
      .join('')}
    </div>
    <div class="chartKey"><span><i class="hit"></i>${label}</span><span><i class="logged"></i>Other check-in</span><span><i></i>Unrecorded</span></div>
    <div class="weekDetails" aria-live="polite">
      <div class="row"><h3>${range(chosen.first, chosen.last)}</h3><small>${chosen.checked} check-in${chosen.checked === 1 ? '' : 's'}</small></div>
      ${chosen.dates.length ? chosen.dates.map(({ d, match }) => btn('history', `<span>${fmt(d)}</span><span>${data.days[d].symptoms.map(t).join(isFa() ? '، ' : ', ') || 'No symptoms'}</span>${icon('right')}`, `dayLink ${match ? 'match' : ''}`, `value="${d}"`)).join('') : '<p>No symptom check-ins this week.</p>'}
    </div>
    <small>Each column counts seven days. Only days with a symptom check-in contribute to the totals. Select a week to review its entries.</small>
    ${ranking.length ? `<details class="frequency"><summary>All symptoms in this range</summary>${ranking.map(([name, n]) => `<div class="bar"><span>${name}</span><meter aria-label="${name}" min="0" max="${checked}" value="${n}"></meter>${count(n)}</div>`).join('')}</details>` : ''}`
    }`;
}
export function comparisonView({ data, stats, filters }) {
  const heading = '<h2>Compare cycles</h2>';
  if (!stats.currentCycles.length) {
    const message = stats.paused
      ? 'Comparisons are paused. After a restart, two new period starts will create the first row.'
      : 'Log two period starts to see one complete cycle. Each later start adds a row for comparison.';
    return `${heading}<p class="comparisonIntro">${message}</p>`;
  }
  const { metric = '', limit = 6, side = 'first' } = filters.comparison || {};
  const { rows, totals, pain, overlap } = compareCycles(data, stats, { metric, limit });
  const fa = isFa();
  const measure = pain ? 'Pain level' : metric || 'Any symptom';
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
  const metrics = ['', 'pain', ...symptoms]
    .map((m) => option(m, m === 'pain' ? 'Pain level' : m || 'Any symptom', metric))
    .join('');
  const tab = (key, label) =>
    btn(
      'compareSide',
      `<span>${label}</span><b>${ratio(totals[key])}</b><small>${coverage(totals[key])}</small>`,
      'compareTab',
      `aria-pressed="${side === key}" value="${key}"`,
    );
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
  const body = rows
    .map(
      (row) => `<div class="compareRow" role="group" aria-label="${fmt(row.start, 'dated')}">
    <div class="compareStart"><bdi>${fmt(row.start, 'dated')}</bdi><small>${count(row.length)}</small></div>
    <div class="compareDays">${row[side].days.map(cell).join('')}</div>
    </div>`,
    )
    .join('');
  return `<div class="row">${heading}<select id="cycleLimit" aria-label="Number of cycles">${periods}</select></div>
    <div class="row compareFilters"><select id="cycleMetric" aria-label="Compare by">${metrics}</select>
    <span>${pain ? 'Average pain score' : 'Days reported'}</span></div>
    <div class="compareTabs" role="group" aria-label="Comparison window">${tab('first', 'First 7 days')}${tab('last', 'Last 7 days')}</div>
    <div aria-live="polite" class="compareCaption">${side === 'first' ? 'Day 1 is the period start.' : 'Day 1 here means one day before the next period.'}</div>
    <div class="compareTable">
      <div class="compareHead"><span>Cycle start</span><span>${windowLabel}</span></div>
      <div class="compareRow compareNumbers" aria-hidden="true"><span></span><div class="compareDays">${header}</div></div>
      ${body}
    </div>
    <div class="compareKey">${pain ? '<span>Scores from 0 to 10</span>' : '<span><b>✓</b>Reported</span><span><b>○</b>Not selected</span>'}<span><b>–</b>Unrecorded</span></div>
    <small class="compareHelp">Select a day to review or edit it. Only logged values count. The current cycle is excluded.</small>
    ${overlap ? '<small class="compareHelp">For cycles under 14 days the two windows overlap. Blank spaces are outside the cycle.</small>' : ''}
    <details class="compareInfo"><summary>How to read this comparison</summary>
    <p>Each row runs from one period start to the day before the next. Only completed cycles since your latest restart are included. Missing period dates may change the rows.</p>
    <p>${pain ? 'Each average uses days with a pain score, including zero. A dash means no pain score was recorded.' : 'The top number counts days with the selected symptom out of days with a symptom check-in. An open circle means the symptom was not selected. A dash means there was no check-in.'}</p>
    <p>Each window is counted separately. These observations cannot establish a cause or a diagnosis.</p></details>`;
}
function insights(state) {
  const s = state.stats;
  return `<div class="split"><div class="stack">
    <section class="card"><div class="row"><h2>Cycle history</h2>${tool('method', 'info', 'About cycle estimates')}</div>
    <div class="metrics"><div>Typical cycle<b>${s.median ? count(s.median) : '—'}</b></div><div>Last period start<b>${s.last ? fmt(s.last.start) : '—'}</b></div></div>
    <p>${s.window ? (isFa() ? 'شروع احتمالی بعدی · ' : 'Estimated next start · ') + range(s.window.from, s.window.to) : s.reason}</p>
    ${trend(s)}
    ${
      s.periods.length
        ? `<div class="periodHistory"><table><thead><tr><th>Start</th><th>Flow logged</th><th>Cycle</th></tr></thead><tbody>${s.periods
            .map(
              (p, i) =>
                `<tr><td>${btn('pastPeriod', fmt(p.start, 'dated'), 'link', `value="${p.start}"`)}</td><td>${count(p.length)}</td><td>${s.cycles[i] ? count(s.cycles[i]) : i === s.periods.length - 1 && s.day ? 'Current' : 'Excluded'}</td></tr>`,
            )
            .reverse()
            .join('')}</tbody></table></div>`
        : ''
    }
    ${btn('period', icon('plus') + 'Log period', 'secondary')}</section>
    <section class="card" id="comparison">${comparisonView(state)}</section>
    <section class="card" id="patterns">${patternView(state)}</section>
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
    <section class="card prose">${method}</section><section class="card prose">${care}</section></div></div>`;
}
export function view(state) {
  const { page, secret, today } = state;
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
  return `<header><div class="wrap">${brand}<nav aria-label="Main">${nav}</nav>
    <div class="actions">${tool('hide', 'hide', 'Hide screen')}${secret ? tool('lock', 'lock', 'Lock now') : ''}${tool('reminder', 'bell', 'Daily reminder')}${tool('settings', 'settings', 'Settings')}</div></div></header>
    <main class="wrap"><div class="heading row"><div><h1>${page}</h1>${page === 'Today' ? `<span>${fmt(today, 'full')}</span>` : ''}</div>
    ${btn('log', icon('plus') + 'Log entry', 'primary')}</div>
    ${{ Today: dashboard, Calendar: calendarView, Journal: journal, Insights: insights }[page](state)}
    ${btn('storage', icon('refresh') + 'Update ready' + icon('right'), 'releaseAlert', 'hidden')}
    <footer>${btn('settings', secret ? icon('lock') + 'Encrypted on this device' : icon('info') + 'Privacy & storage', 'muted')}${languageButton()}${btn('method', 'Tracking guide', 'muted')}</footer></main>`;
}
