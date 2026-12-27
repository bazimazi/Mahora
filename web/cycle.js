import { add, diff, valid } from './model.js';
import { fmt } from './dates.js';
import { btn, esc } from './controls.js';
import { icon } from './icons.js';
import { t, isFa, number } from './language.js';
import { summary } from './journal.js';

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
    : fmt(cycle.start, 'dated') + ' – ' + fmt(cycle.end, 'dated');
  const step = (direction, label, name) =>
    `<button type="button" class="tool" data-step="${direction}" aria-label="${t(label)}"
      ${cycle[direction] ? '' : 'disabled'}>${icon(name)}</button>`;
  const amount = isFa() ? number(cycle.length) + ' روز' : cycle.length + (cycle.length === 1 ? ' day' : ' days');
  return `<div class="cycleHeading row">${step('previous', 'Previous cycle', 'left')}
    <div aria-live="polite"><b>${cycle.current ? t('Current cycle') : t('Completed cycle')} · ${amount}</b>
    <span>${dates}</span></div>${step('next', 'Next cycle', 'right')}</div>`;
}

function cycleDetail(data, date, day) {
  // Free text and changes to tracking are deliberately outside this view.
  const { flow, pain, mood, symptoms, impact } = data.days[date] || {};
  const details = summary({ flow: flow === 'Period' ? 'Unspecified flow' : flow, pain, mood, symptoms, impact });
  return `<span>${dayLabel(day)}</span>
    <h3>${fmt(date, 'day')}</h3>
    <p>${esc(details || t('No flow, mood, pain, symptoms or daily impact recorded.'))}</p>
    ${btn('reviewDate', t('Open in Calendar') + icon('right'), 'link', `value="${date}"`)}`;
}

export function cycleView(data, cycle, metric) {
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
  return `${cycleHeading(cycle)}
    <div class="cycleOptions row"><b>${t('Cycle day')}</b>
      <select id="cycleMeasure" aria-label="${t('Show on cycle days')}">${Object.entries(measures)
        .map(([id, name]) => `<option value="${id}" ${id === metric ? 'selected' : ''}>${t(name)}</option>`).join('')}</select>
    </div>${pages}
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
    <div class="cycleDetail" aria-live="polite" aria-atomic="true">${cycleDetail(data, selected.date, selected.day)}</div>
    <small>${t('Day 1 is the first logged period day. Missing entries can change the cycle count.')}</small>`;
}

export function mountCycle(form, { data, stats, today }, date, blocked) {
  let cycle = cycleAt(stats, today, date);
  let metric = 'flow';
  const panel = form.querySelector('.cyclePanel');
  function draw(focus) {
    panel.innerHTML = cycleView(data, cycle, metric);
    if (focus) {
      const control = panel.querySelector(focus);
      (control && !control.disabled ? control : panel.querySelector('.cycleCell[aria-pressed=true]')).focus();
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
    panel.querySelector('.cycleDetail').innerHTML = cycleDetail(data, add(cycle.start, day - 1), day);
  }
  panel.onchange = event => {
    if (blocked() || event.target.id !== 'cycleMeasure') return;
    metric = event.target.value;
    draw('#cycleMeasure');
  };
  panel.onclick = event => {
    const button = event.target.closest('button');
    if (!button || blocked()) return;
    if (button.matches('.cycleCell')) return select(Number(button.value));
    const { step, shift } = button.dataset;
    if (step && cycle[step]) {
      const target = cycleAt(stats, today, cycle[step]);
      target.day = Math.min(cycle.day, target.length);
      cycle = target;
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

