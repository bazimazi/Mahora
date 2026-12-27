import { add, diff, valid } from './model.js';
import { fmt, datedRange } from './dates.js';
import { btn, esc } from './controls.js';
import { icon } from './icons.js';
import { t, isFa, number } from './language.js';
import { dateList } from './observations.js';

const pageSize = 35;
const measures = { flow: 'Flow', pain: 'Pain level', symptoms: 'Symptoms', impact: 'Daily impact' };

// Use the same observed boundaries as cycle history. A pause, a restart or
// a missing start can leave a calendar date without a countable cycle.
export function cycleAt(stats, today, date) {
  if (!valid(date) || date > today) return null;
  const { periods, cycles } = stats;
  let low = 0, high = periods.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (periods[mid].start <= date) low = mid + 1;
    else high = mid;
  }
  const i = low - 1;
  if (i < 0) return null;
  const current = i === periods.length - 1;
  const length = current ? stats.day : cycles[i];
  if (!length) return null;
  const { start } = periods[i];
  return {
    start, end: add(start, length - 1), length, current,
    day: diff(date, start) + 1,
    previous: cycles[i - 1] ? periods[i - 1].start : null,
    next: !current && (cycles[i + 1] || (i + 1 === periods.length - 1 && stats.day))
      ? periods[i + 1].start : null,
  };
}

export const dayLabel = n => isFa() ? `روز ${number(n)} چرخه` : `Cycle day ${n}`;

// Keep render work bounded even when years of observations are missing.
export function cyclePage(data, cycle, metric) {
  if (!Object.hasOwn(measures, metric)) throw Error('Unknown cycle measure');
  const first = Math.floor((cycle.day - 1) / pageSize) * pageSize + 1;
  const last = Math.min(first + pageSize - 1, cycle.length);
  const cells = [];
  for (let day = first; day <= last; day++) {
    const date = add(cycle.start, day - 1);
    const raw = data.days[date]?.[metric];
    const value = Array.isArray(raw) ? raw.length : raw;
    cells.push({ day, date, value });
  }
  return { first, last, cells };
}

export function moveCycleDay(cycle, key, rtl) {
  const { day, length } = cycle;
  const row = day - (day - 1) % 7;
  const positions = {
    ArrowLeft: day + (rtl ? 1 : -1), ArrowRight: day + (rtl ? -1 : 1),
    ArrowDown: day + 7, ArrowUp: day - 7, Home: row, End: row + 6,
    PageDown: day + pageSize, PageUp: day - pageSize,
  };
  if (!Object.hasOwn(positions, key)) return null;
  return Math.max(1, Math.min(length, positions[key]));
}

function marker(metric, value) {
  if (value === undefined) return { mark: '–', style: 'unlogged', label: t('Not recorded') };
  if (metric === 'flow') {
    if (value === 'Spotting') return { mark: '●', style: 'spot', label: t(value) };
    return { mark: icon('drop'), style: 'bleed',
      label: value === 'Period' ? t('Unspecified flow') : t('Flow') + ' · ' + t(value) };
  }
  const label = t(measures[metric]);
  return { mark: number(value), style: value ? 'recorded' : 'zero', label };
}

function cycleHeading(cycle) {
  const dates = cycle.start === cycle.end ? fmt(cycle.start, 'dated')
    : datedRange(cycle.start,cycle.end);
  const step = (direction, label, name) =>
    `<button type="button" class="tool" data-step="${direction}" aria-label="${t(label)}"
      ${cycle[direction] ? '' : 'disabled'}>${icon(name)}</button>`;
  const amount = isFa() ? number(cycle.length) + ' روز' : cycle.length + (cycle.length === 1 ? ' day' : ' days');
  return `<div class="cycleHeading row">${step('previous', 'Previous cycle', 'left')}
    <div aria-live="polite"><b>${cycle.current ? t('Current cycle') : t('Completed cycle')} · ${amount}</b>
    <span>${dates}</span></div>${step('next', 'Next cycle', 'right')}</div>`;
}

const fields = {...measures,mood:'Mood'};

function answer(metric,value) {
  if (value === undefined) return t('Not recorded');
  if (metric === 'pain') return isFa() ? number(value)+' از ۱۰' : value+' / 10';
  if (Array.isArray(value)) return value.length ? value.map(t).join(isFa()?'، ':', ') :
    t(metric === 'impact' ? 'No disruption' : 'No symptoms');
  return t(value === 'Period' ? 'Unspecified flow' : value);
}

function cycleDetail(data, date, day, metric, expanded = false) {
  // Read only the fields displayed here. Notes and tracking changes stay private.
  const entry = data.days[date] || {};
  const pair = key => `<div class="cycleReading"><span>${t(fields[key])}</span>
    <strong>${esc(answer(key,entry[key]))}</strong></div>`;
  const others = Object.keys(fields).filter(key=>key!==metric && entry[key]!==undefined);
  return `<div class="cycleStamp"><span>${dayLabel(day)}</span><bdi>${fmt(date,'day')}</bdi></div>
    ${pair(metric)}
    ${others.length ? `<details class="otherReadings" ${expanded?'open':''}>
      <summary>${t('Other details')} · ${number(others.length)}</summary>${others.map(pair).join('')}</details>` : ''}
    ${btn('reviewDate',icon('Calendar')+t('Open in Calendar')+icon('right'), 'link', `value="${date}"`)}`;
}

// Reuse the journal's sorted index. Even a very long cycle only visits actual entries.
export function recordedDates(data, entries, cycle, metric) {
  if (!Object.hasOwn(measures,metric)) throw Error('Unknown cycle measure');
  const dates = [];
  let low = 0, high = entries.length;
  while (low < high) {
    const mid = (low+high) >>> 1;
    if (entries[mid] <= cycle.end) low = mid+1;
    else high = mid;
  }
  for (let i=low-1;i>=0 && entries[i]>=cycle.start;i--) {
    if (data.days[entries[i]][metric] !== undefined) dates.push(entries[i]);
  }
  return dates;
}

function recordedList(data, cycle, metric, dates, offset) {
  if (!dates.length) return `<p class="noReadings" role="status">${t('No entries for this measure in this cycle.')}</p>`;
  const row = date => {
    const day = diff(date,cycle.start)+1;
    return `<button type="button" class="recordedDate" value="${day}" ${cycle.day===day?'aria-current="true"':''}>
      <span><bdi>${fmt(date,'dated')}</bdi><small>${dayLabel(day)}</small></span>
      <strong>${esc(answer(metric,data.days[date][metric]))}</strong>${icon('right')}</button>`;
  };
  return `<div class="recordedDates"><small>${t('Select a date to find it in the cycle.')}</small>
    ${dateList(dates,offset,row)}</div>`;
}

export function cycleView(data, cycle, metric, logged=null, offset=0, expanded=false) {
  const tab = (key,label) => `<button type="button" data-mode="${key}" aria-pressed="${key===(logged?'dates':'grid')}">${t(label)}</button>`;
  const header = `${cycleHeading(cycle)}
    <div class="cycleTools">
      <div class="cycleMode" role="group" aria-label="${t('Cycle display')}">
        ${tab('grid','All days')}${tab('dates','Logged dates')}
      </div>
      <select id="cycleMeasure" aria-label="${t('Show on cycle days')}">${Object.entries(measures)
        .map(([id,name])=>`<option value="${id}" ${id===metric?'selected':''}>${t(name)}</option>`).join('')}</select>
    </div>`;
  if (logged) return header + recordedList(data,cycle,metric,logged,offset);
  const { first, last, cells } = cyclePage(data, cycle, metric);
  const selected = cells[cycle.day - first];
  const legend = metric === 'flow'
    ? `<span>${icon('drop')} ${t('Period')}</span><span>● ${t('Spotting')}</span>`
    : `<span>${t({ pain: 'Pain score out of 10', symptoms: 'Number of symptoms', impact: 'Number of affected activities' }[metric])}</span>`;
  const pages = cycle.length <= pageSize ? '' :
    `<div class="cyclePaging row">
      <button type="button" data-shift="-1" ${first === 1 ? 'disabled' : ''}>${t('Earlier days')}</button>
      <bdi>${number(first)}–${number(last)} / ${number(cycle.length)}</bdi>
      <button type="button" data-shift="1" ${last === cycle.length ? 'disabled' : ''}>${t('Later days')}</button>
    </div>`;
  return `${header}${pages}
    <div class="cycleGrid" role="group" aria-label="${t('Cycle days')}">
      ${cells.map(({ day, date, value }) => {
        const { mark, label, style } = marker(metric, value);
        const active = day === cycle.day;
        const numeric = typeof value === 'number';
        return `<button type="button" class="cycleCell ${style}" value="${day}" tabindex="${active ? 0 : -1}"
          aria-pressed="${active}">
          <span class="spoken">${t('Cycle day')} </span><b class="${day >= 1000 ? 'longDay' : ''}">${number(day)}</b>
          <span class="spoken"> · ${fmt(date, 'day')} · ${esc(label)} </span>
          <span class="cycleMark"${numeric ? '' : ' aria-hidden="true"'}>${mark}</span></button>`;
      }).join('')}
    </div>
    <div class="cycleKey">${legend}<span>– ${t('Not recorded')}</span></div>
    <div class="cycleDetail" aria-live="polite" aria-atomic="true">${cycleDetail(data,selected.date,selected.day,metric,expanded)}</div>
    <details class="cycleHelp"><summary>${t('How to read this cycle')}</summary>
      <small>${t('Day 1 is the first logged period day. Missing entries can change the cycle count.')}</small></details>`;
}

export function mountCycle(form, { data, stats, today }, date, blocked) {
  let cycle = cycleAt(stats, today, date);
  let metric = 'flow', list = false, offset = 0;
  const panel = form.querySelector('.cyclePanel');
  const expanded = () => !!panel.querySelector('.otherReadings[open]');
  function draw(focus) {
    const dates = list ? recordedDates(data,stats.entries,cycle,metric) : null;
    panel.innerHTML = cycleView(data,cycle,metric,dates,offset,expanded());
    if (focus) {
      const control = panel.querySelector(focus);
      (control && !control.disabled ? control : list ?
        panel.querySelector('.dateMove:enabled') || panel.querySelector('.cycleMode [aria-pressed=true]') :
        panel.querySelector('.cycleCell[aria-pressed=true]')).focus();
    }
  }
  function select(day) {
    cycle.day = day;
    const target = panel.querySelector(`.cycleCell[value="${day}"]`);
    if (!target) return draw('.cycleCell[aria-pressed=true]');
    const old = panel.querySelector('.cycleCell[aria-pressed=true]');
    old.tabIndex = -1;
    old.setAttribute('aria-pressed', 'false');
    target.tabIndex = 0;
    target.setAttribute('aria-pressed', 'true');
    target.focus();
    panel.querySelector('.cycleDetail').innerHTML = cycleDetail(data,add(cycle.start,day-1),day,metric,expanded());
  }
  panel.onchange = event => {
    if (blocked() || event.target.id !== 'cycleMeasure') return;
    metric = event.target.value;
    offset = 0;
    draw('#cycleMeasure');
  };
  panel.onclick = event => {
    const button = event.target.closest('button');
    if (!button || blocked()) return;
    if (button.matches('.cycleCell')) return select(Number(button.value));
    if (button.matches('.recordedDate')) {
      list = false;
      cycle.day = Number(button.value);
      return draw('.cycleCell[aria-pressed=true]');
    }
    if (button.dataset.mode) {
      list = button.dataset.mode === 'dates';
      return draw('.cycleMode [aria-pressed=true]');
    }
    if (button.matches('.dateMove')) {
      offset = Number(button.dataset.offset);
      const direction = button.matches(':first-child') ? 'first' : 'last';
      return draw(`.dateMove:${direction}-child:enabled`);
    }
    const { step, shift } = button.dataset;
    if (step && cycle[step]) {
      const target = cycleAt(stats, today, cycle[step]);
      target.day = Math.min(cycle.day, target.length);
      cycle = target;
      offset = 0;
      draw(`[data-step="${step}"]`);
    } else if (shift) {
      const { first, last } = cyclePage(data, cycle, metric);
      select(shift === '-1' ? first - 1 : last + 1);
    }
  };
  panel.onkeydown = event => {
    if (!event.target.matches('.cycleCell') || blocked() || event.altKey || event.ctrlKey || event.metaKey) return;
    const day = moveCycleDay(cycle, event.key, isFa());
    if (day == null) return;
    event.preventDefault();
    select(day);
  };
  draw();
}

