import { add, bleeding, symptoms } from './model.js';
import { fmt, monthInfo, monthStart, parts, persian } from './dates.js';
import { digits, isFa, number, t } from './language.js';
import { icon } from './icons.js';

const firstDate = '1900-01-01';
export const firstWeekday = (data) => (data.saturday ? 6 : data.monday ? 1 : 0);

// A second mark is a different recorded observation. An empty field never
// contributes to either count, even when other fields were saved that day.
function classify(day, metric) {
  if (metric === 'Flow') return bleeding(day) ? 'hit' : day?.flow ? 'otherMark' : '';
  if (metric === 'Pain') return day?.pain == null ? '' : day.pain ? 'hit' : 'otherMark';
  if (metric === 'Daily impact') return !day?.impact ? '' : day.impact.length ? 'hit' : 'otherMark';
  if (!day?.symptoms) return '';
  const hit = metric === 'Any symptom' ? day.symptoms.length : day.symptoms.includes(metric);
  return hit ? 'hit' : 'otherMark';
}

export function yearHistory(data, today, anchor, metric = 'Flow') {
  const { year } = parts(anchor > today ? today : anchor);
  const totals = { hit: 0, otherMark: 0 };
  const months = Array.from({ length: 12 }, (_, i) => {
    const info = monthInfo(monthStart(year, i + 1), firstWeekday(data));
    const counts = { hit: 0, otherMark: 0 };
    const dates = Array.from({ length: info.days }, (_, index) => {
      const date = add(info.first, index);
      const disabled = date < firstDate || date > today;
      const mark = disabled ? '' : classify(data.days[date], metric);
      if (mark) {
        counts[mark]++;
        totals[mark]++;
      }
      return { date, mark, disabled };
    });
    return { ...info, counts, dates };
  });
  return { months, year, totals };
}

const yearNumber = (n) => (persian() ? digits(n) : String(n));
const option = (value, text, chosen) =>
  `<option value="${value}" ${chosen ? 'selected' : ''}>${text}</option>`;
const labels = (metric) => {
  if (metric === 'Flow') return ['Period days', 'Spotting days'];
  if (metric === 'Pain') return ['Pain above zero', 'Pain score of zero'];
  if (metric === 'Daily impact') return ['Any disruption', 'No disruption'];
  if (metric === 'Any symptom') return ['With symptoms', 'No symptoms'];
  return [metric, 'Not selected at check-in'];
};

export function yearView({ data, today, filters }) {
  const { anchor, metric = 'Flow' } = filters.year;
  const { months, year, totals } = yearHistory(data, today, anchor, metric);
  const min = parts(firstDate).year;
  const max = parts(today).year;
  const [positive, secondary] = labels(metric).map(t);
  const arrow = (step, name, label, disabled) =>
    `<button type="button" class="tool" data-do="yearStep" value="${step}" aria-label="${label}" ${disabled ? 'disabled' : ''}>${icon(name)}</button>`;
  const years = Array.from({ length: max - min + 1 }, (_, i) =>
    option(max - i, yearNumber(max - i), max - i === year),
  ).join('');
  const metrics = ['Flow', 'Pain', 'Daily impact', 'Any symptom', ...symptoms]
    .map((m) => option(m, t(m), m === metric)).join('');
  const unit = (n) => isFa() ? number(n) + ' روز' : n + (n === 1 ? ' day' : ' days');
  const stat = (kind, label) =>
    `<span><i class="${kind}"></i>${label} <b>${number(totals[kind])}</b></span>`;
  const monthOptions = [];
  const cards = months.map(({ first, dates, labels, offset, counts }) => {
    const enabled = dates.find((d) => !d.disabled);
    const current = dates.some((d) => d.date === anchor && !d.disabled);
    const focus = current ? anchor : enabled?.date;
    const name = fmt(first, 'name');
    if (enabled) monthOptions.push(option(first, name, false));
    const cells = dates.map(({ date, mark, disabled }) => {
      let info = t('Not recorded');
      if (mark) {
        const day = data.days[date];
        if (metric === 'Pain') info = t('Pain') + ' ' + number(day.pain) + ' / ' + number(10);
        else if (metric === 'Flow') info = t(day.flow);
        else if (metric === 'Daily impact') info = day.impact.map(t).join(' · ') || secondary;
        else if (!day.symptoms.length) info = t('No symptoms');
        else info = mark === 'hit' ? positive : secondary;
      }
      const label = fmt(date, 'full') + (disabled ? '' : ' · ' + info);
      return `<button type="button" class="yearDay ${mark}" data-do="yearDay" value="${date}"
        ${disabled ? 'disabled' : ''} tabindex="${focus === date ? 0 : -1}"
        ${date === today ? 'aria-current="date"' : ''} aria-label="${label}" title="${label}"><span>${fmt(date, 'number')}</span></button>`;
    }).join('');
    const hasData = counts.hit + counts.otherMark > 0;
    const count = hasData ? unit(counts.hit) : '—';
    return `<section class="yearMonth" data-first="${first}">
      <div class="row"><h2><bdi>${name}</bdi></h2>${enabled ? `<small title="${hasData ? positive : t('Not recorded')}">${count}</small>` : ''}</div>
      <div class="yearGrid" dir="${persian() ? 'rtl' : 'ltr'}" ${persian() ? 'lang="fa"' : ''}>
        ${labels.map((d) => `<span aria-hidden="true">${d}</span>`).join('')}
        ${'<span></span>'.repeat(offset)}${cells}
      </div></section>`;
  }).join('');
  return `<section class="annual" data-metric="${metric}">
    <div class="yearTools card">
      <div class="yearHead">
        <div class="arrows">${arrow(-1, 'left', 'Previous year', year === min)}
        <select id="calendarYear" aria-label="Year">${years}</select>
        ${arrow(1, 'right', 'Next year', year === max)}</div>
        <select id="yearMetric" aria-label="Highlight">${metrics}</select>
        <select id="yearJump" aria-label="Jump to month"><option value="">Jump to month</option>${monthOptions.join('')}</select>
      </div>
      <div class="yearStats" role="status">${stat('hit', positive)}${stat('otherMark', secondary)}</div>
      <p>Monthly counts show filled circles. A dash means no records for this category. Select a day to review it.</p>
    </div>
    <div class="yearMonths">${cards}</div></section>`;
}
