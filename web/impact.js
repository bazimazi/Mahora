import { activities, add } from './model.js';
import { btn } from './controls.js';
import { icon } from './icons.js';
import { t, number, isFa } from './language.js';
import { fmt, datedRange } from './dates.js';
import { dateList } from './observations.js';

// Each date contributes at most once to the headline, even with multiple choices.
export function impactStats(data, today, days = 90, filter = '') {
  if (![30, 90, 365].includes(days)) throw Error('Invalid impact range');
  let checked = 0, affected = 0;
  const counts = new Map(activities.map((name) => [name, 0]));
  const dates = [];
  for (let i = 0; i < days; i++) {
    const date = add(today,-i);
    const list = data.days[date]?.impact;
    if (!list) continue;
    if (filter && (filter === 'any' ? list.length > 0 : filter === 'none' ? !list.length : list.includes(filter)))
      dates.push(date);
    checked++;
    if (list.length) affected++;
    for (const name of list) counts.set(name, counts.get(name) + 1);
  }
  const ranking = [...counts].filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  return { checked, affected, ranking, ...(filter ? {dates} : {}) };
}

function impactDates(data, dates, filters) {
  const row = date => {
    const list = data.days[date].impact;
    const text = list.length ? list.map(t).join(isFa()?'، ':', ') : t('No disruption');
    return btn('impactDay',`<span><bdi>${fmt(date,'day')}</bdi><small>${text}</small></span>${icon('pen')}`,
      'impactDate',`value="${date}" aria-haspopup="dialog"`);
  };
  return `<div class="impactDates">
    ${dateList(dates,filters.impactOffset,row,'impactPage')}
    ${btn('impactJournal',icon('Journal')+t('View in Journal')+icon('right'),'link',`value="${filters.impactFilter}"`)}
    </div>`;
}

export function impactView({ data, today, filters }) {
  const days = filters.impactDays || 90;
  const { checked, affected, ranking, dates } = impactStats(data,today,days,filters.impactFilter);
  const active = dates?.length ? filters.impactFilter : '';
  const expanded = key => `value="${key}" aria-expanded="${active===key}"`;
  const ranges = [30, 90, 365].map((n) =>
    `<option value="${n}" ${days === n ? 'selected' : ''}>Last ${n} days</option>`).join('');
  const review = (key, label, n) => btn('impactFilter',
    `<span>${t(label)}</span><b>${number(n)}</b>${n ? icon('right') : ''}`,
    'impactStat', `${expanded(key)} ${n ? '' : 'disabled'}`);
  const all = filters.allActivities || ranking.findIndex(([name])=>name===active)>=3;
  const rows = ranking.slice(0,all ? ranking.length : 3).map(([name, n]) => btn('impactFilter',
    `<span>${t(name)}</span><meter aria-hidden="true" min="0" max="${checked}" value="${n}"></meter>
      <b>${number(n)}</b>${icon('right')}`, 'impactRow', expanded(name)) +
      (active===name ? impactDates(data,dates,filters) : '')).join('');
  const more = ranking.length > 3 ? btn('allActivities',
    (all ? t('Show fewer activities') : t('All activities')+' · '+number(ranking.length)) + icon('right'),
    'allActivities link',`aria-expanded="${!!all}"`) : '';
  const count = isFa() ? `${number(checked)} روز ثبت‌شده` :
    `${checked} ${checked===1?'day':'days'} logged`;
  return `<div class="row"><h2>Daily impact</h2><select id="impactDays" aria-label="Daily impact range">${ranges}</select></div>
    ${checked ? `<div class="impactPeriod" role="status"><span>${count}</span><bdi>${datedRange(add(today,1-days),today)}</bdi></div>
      <div class="impactStats">${review('any', 'Any disruption', affected)}${review('none', 'No disruption', checked - affected)}</div>
      ${active==='any'||active==='none' ? impactDates(data,dates,filters) : ''}
      ${ranking.length ? `<div class="impactLabels"><strong>${t('Affected activities')}</strong><span>${t('Days')}</span></div>
        ${rows}${more}<small>Each activity counts once per day. A day can include several activities.</small>` : ''}`
      : '<p>No impact check-ins in this range. Track how symptoms or bleeding affect your day.</p>'}
    ${btn('impact', icon('pen') + t(data.days[today]?.impact ? 'Edit today’s impact' : 'Log today’s impact'), 'secondary')}`;
}
