import { activities, add } from './model.js';
import { btn } from './controls.js';
import { icon } from './icons.js';
import { t, number, isFa } from './language.js';

// Each date contributes at most once to the headline, even with multiple choices.
export function impactStats(data, today, days = 90) {
  if (![30, 90, 365].includes(days)) throw Error('Invalid impact range');
  let checked = 0, affected = 0;
  const counts = new Map(activities.map((name) => [name, 0]));
  for (let i = 0; i < days; i++) {
    const list = data.days[add(today, -i)]?.impact;
    if (!list) continue;
    checked++;
    if (list.length) affected++;
    for (const name of list) counts.set(name, counts.get(name) + 1);
  }
  const ranking = [...counts].filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  return { checked, affected, ranking };
}

export function impactView({ data, today, filters }) {
  const days = filters.impactDays || 90;
  const { checked, affected, ranking } = impactStats(data, today, days);
  const ranges = [30, 90, 365].map((n) =>
    `<option value="${n}" ${days === n ? 'selected' : ''}>Last ${n} days</option>`).join('');
  const review = (key, label, n) => btn('impactJournal',
    `<span>${t(label)}</span><b>${number(n)}</b>${n ? icon('right') : ''}`,
    'impactStat', `value="${key}" ${n ? '' : 'disabled'}`);
  const rows = ranking.map(([name, n]) => btn('impactJournal',
    `<span>${t(name)}</span><meter aria-hidden="true" min="0" max="${checked}" value="${n}"></meter>
      <b>${number(n)}</b>${icon('right')}`, 'impactRow', `value="${name}"`)).join('');
  const count = isFa() ? `تأثیر روزانه در ${number(checked)} روز ثبت شده است.`
    : `${checked} ${checked === 1 ? 'day' : 'days'} with an impact check-in`;
  return `<div class="row"><h2>Daily impact</h2><select id="impactDays" aria-label="Daily impact range">${ranges}</select></div>
    ${checked ? `<p aria-live="polite">${count}</p>
      <div class="impactStats">${review('any', 'Any disruption', affected)}${review('none', 'No disruption', checked - affected)}</div>
      ${rows}${ranking.length ? '<small>Each activity counts once per day. A day can include several activities.</small>' : ''}`
      : '<p>No impact check-ins in this range. Track how symptoms or bleeding affect your day.</p>'}
    ${btn('impact', icon('pen') + 'Log today’s impact', 'secondary')}`;
}
