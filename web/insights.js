import {add} from './model.js';
import {fmt, datedRange} from './dates.js';
import {number, t, isFa} from './language.js';
import {btn, esc} from './controls.js';
import {icon} from './icons.js';
import {impactStats} from './impact.js';
import {symptomHistory} from './patterns.js';

const days = n=>isFa() ? number(n)+' روز' : n+(n===1?' day':' days');

// Only completed intervals in the active history. The start of the open
// cycle bounds the last interval but the open cycle has no length yet.
export function recentLengths({periods,currentCycles}) {
  const recent = currentCycles.slice(-6);
  const size = recent.length;
  return recent.map((length,i)=>{
    const start = periods[periods.length-size-1+i].start;
    const previous = currentCycles[currentCycles.length-size+i-1];
    return {start,end:add(start,length-1),length,previous};
  });
}

function difference({length,previous}) {
  if (previous==null) return t('First completed cycle');
  const diff = length-previous;
  if (!diff) return t('Same length as the previous cycle');
  if (isFa()) return days(Math.abs(diff))+(diff>0?' بلندتر از چرخهٔ قبلی':' کوتاه‌تر از چرخهٔ قبلی');
  return days(Math.abs(diff))+(diff>0?' longer':' shorter')+' than the previous cycle';
}

export function recentCaption(stats) {
  if (stats.currentCycles.length<2) return '';
  const length = stats.currentCycles.at(-1);
  return `<small>${t('Last completed cycle')} · ${days(length)}</small>`;
}

function selection(row) {
  const range = datedRange(row.start,row.end);
  return btn('cycleView',`<span><b>${days(row.length)}</b><bdi>${range}</bdi>
      <small>${difference(row)}</small></span><i>${t('View cycle')}${icon('right')}</i>`,
    'lengthDetail',`value="${row.start}" aria-haspopup="dialog"`);
}

export function lengthChart(stats,selected) {
  const rows = recentLengths(stats);
  if (!rows.length) return '';
  const row = rows.find(item=>item.start===selected) || rows.at(-1);
  const values = rows.map(item=>item.length);
  const max = Math.max(...values), min = Math.min(...values);
  const range = min===max ? days(max) : number(min)+'–'+days(max);
  const bars = rows.map(({start,length})=>{
    const height = Math.max(1,Math.round(78*length/max));
    const label = fmt(start,'day')+' · '+days(length);
    return btn('length',`<b>${number(length)}</b>
      <svg aria-hidden="true" viewBox="0 0 24 78" preserveAspectRatio="none">
        <rect x="0" y="${78-height}" width="24" height="${height}" rx="5"/></svg>
      <small>${fmt(start).replace(' ','<br> ')}</small>`,'lengthBar',
      `value="${start}" aria-description="${esc(label)}" aria-pressed="${row.start===start}" aria-controls="lengthSelection"`);
  }).join('');
  return `<div class="lengthChart">
    ${rows.length===1 ? '' : `<div class="lengthHead"><h3>${t('Recent cycle lengths')}</h3><bdi>${range}</bdi></div>
      <div class="lengthBars" role="group" aria-label="${t('Cycle length in days by start date')}">${bars}</div>`}
    <div id="lengthSelection" role="status" aria-atomic="true">${selection(row)}</div>
    <p>${t('Each cycle ends the day before the next logged period. Missing starts can change these lengths.')}</p>
  </div>`;
}

export function selectLength(button,stats) {
  const row = recentLengths(stats).find(item=>item.start===button.value);
  if (!row) return;
  const chart = button.closest('.lengthChart');
  for (const cell of chart.querySelectorAll('.lengthBar'))
    cell.setAttribute('aria-pressed',String(cell===button));
  chart.querySelector('#lengthSelection').innerHTML = selection(row);
}

export function lengthKey(event,stats) {
  const bars = [...event.target.parentElement.querySelectorAll('.lengthBar')];
  const index = bars.indexOf(event.target);
  const direction = isFa() ? -1 : 1;
  const next = {Home:0,End:bars.length-1,ArrowLeft:index-direction,ArrowRight:index+direction}[event.key];
  if (!Number.isInteger(next)) return;
  event.preventDefault();
  if (!bars[next]) return;
  bars[next].focus();
  selectLength(bars[next],stats);
}

// Give a returning user a preview in the existing caption. Each tally uses
// the same range and denominator as its destination. No free text is read.
export function chartHint(key,{data,stats,today,filters},fallback) {
  const fa = isFa();
  if (key==='patterns') {
    const {weeks=8,focus=''} = filters;
    const {checked,reported} = symptomHistory(data,today,weeks,focus);
    if (!checked) return t(fallback);
    const topic = focus ? t(focus) : t('Symptoms');
    return fa ? `${topic} در ${number(reported)} از ${number(checked)} ثبت · ${number(weeks)} هفته` :
      `${topic} in ${reported} of ${checked} check-ins · ${weeks} weeks`;
  }
  if (key==='dailyImpact') {
    const range = filters.impactDays || 90;
    const {checked,affected} = impactStats(data,today,range);
    if (!checked) return t(fallback);
    return fa ? `اختلال در ${number(affected)} از ${number(checked)} ثبت · ${days(range)}` :
      `Disruption in ${affected} of ${checked} check-ins · ${days(range)}`;
  }
  const n = Math.min(filters.comparison?.limit || 6,stats.currentCycles.length);
  if (!n) return t(fallback);
  return fa ? `۷ روز اول و آخر · ${number(n)} چرخه` :
    `First and last 7 days · ${n} ${n===1?'cycle':'cycles'}`;
}
