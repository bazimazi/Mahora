import { diff, valid, bleeding } from './model.js';
import { fmt, esc } from './views.js';
import { t, isFa, number } from './language.js';

function count(map, key) {
  map.set(key, (map.get(key) || 0) + 1);
}
function counts(map) {
  return [...map]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b, 'en'))
    .map(([key, n]) => t(key === 'Period' ? 'Unspecified flow' : key) + ' (' + number(n) + ')')
    .join(isFa() ? '، ' : ', ');
}
function appendFlow(runs, date, flow) {
  const kind = flow === 'Spotting' ? 'Spotting' : 'Period';
  let run = runs.at(-1);
  if (!run || run.kind !== kind || diff(date, run.end) !== 1) {
    run = { kind, start: date, end: date, days: 0, amounts: new Map() };
    runs.push(run);
  }
  run.end = date;
  run.days++;
  if (kind === 'Period') count(run.amounts, flow);
}

// Filter before aggregating so excluded fields cannot affect dates or counts.
export function visitSummary(data, from, to, today, options) {
  if (!valid(from) || !valid(to) || from > to || to > today)
    throw Error('Choose a start and end date through today.');
  if (diff(to, from) > 365) throw Error('Choose up to 366 days for one summary.');
  const format = options.format ?? 'daily';
  if (!['daily', 'overview', 'timeline'].includes(format)) throw Error('Choose a summary format.');
  if (format === 'timeline' && !options.flow)
    throw Error('Select period flow and spotting to create a timeline.');
  const daily = format === 'daily';
  const rows = [], runs = [];
  const amounts = new Map(), activities = new Map(), moods = new Map();
  let symptomFree = 0;
  let impactDays = 0, disrupted = 0;
  let flowDays = 0,
    spotting = 0;
  const symptoms = new Map(),
    pain = [];
  for (const d of Object.keys(data.days).filter(d => d >= from && d <= to).sort()) {
    const day = data.days[d],
      parts = [];
    if (options.flow && day.flow) {
      if (bleeding(day)) {
        flowDays++;
        if (!daily) count(amounts, day.flow);
      } else spotting++;
      if (format === 'timeline') appendFlow(runs, d, day.flow);
      if (daily) parts.push(
        isFa()
          ? day.flow === 'Spotting'
            ? t(day.flow)
            : day.flow === 'Period'
              ? 'قاعدگی (مقدار نامشخص)'
              : 'خون‌ریزی ' + t(day.flow)
          : day.flow === 'Period'
            ? 'Period (flow unspecified)'
            : day.flow === 'Spotting'
              ? 'Spotting'
              : day.flow + ' flow',
      );
    }
    if (options.pain && day.pain != null) {
      pain.push(day.pain);
      if (daily) parts.push(isFa() ? 'درد ' + number(day.pain) + ' از ۱۰' : 'Pain ' + day.pain + '/10');
    }
    if (options.symptoms && day.symptoms) {
      if (!day.symptoms.length) symptomFree++;
      for (const s of day.symptoms) count(symptoms, s);
      if (daily) parts.push(
        day.symptoms.length ? day.symptoms.map(t).join(isFa() ? '، ' : ', ') : t('No symptoms'),
      );
    }
    if (options.impact && day.impact) {
      impactDays++;
      if (day.impact.length) disrupted++;
      if (daily) {
        const detail = day.impact.map(t).join(isFa() ? '، ' : ', ') || t('No disruption');
        parts.push(t('Daily impact') + ' · ' + detail);
      } else for (const activity of day.impact) count(activities, activity);
    }
    if (options.mood && day.mood) {
      if (daily) parts.push(t('Mood') + ': ' + t(day.mood));
      else count(moods, day.mood);
    }
    const note = daily && options.notes && (options.noteDates === undefined || options.noteDates.has(d))
      ? day.note : undefined;
    if (parts.length || note) rows.push({ date: d, description: parts.join(' · '), note });
  }
  if (format === 'timeline' && !runs.length)
    throw Error('No period flow or spotting in this range. Try other dates or choose Overview.');
  const lines = [];
  const hasData = Boolean(rows.length || flowDays || spotting || pain.length || symptoms.size ||
    symptomFree || impactDays || moods.size);
  if (options.flow) {
    lines.push(
      isFa() ? 'روزهای قاعدگی ثبت‌شده: ' + number(flowDays) : 'Period days logged: ' + flowDays,
      isFa() ? 'روزهای لکه‌بینی: ' + number(spotting) : 'Spotting days logged: ' + spotting,
    );
    if (amounts.size) lines.push(t('Days by flow') + ' · ' + counts(amounts));
  }
  if (impactDays) lines.push(isFa()
    ? `اختلال در فعالیت‌های روزانه در ${number(disrupted)} روز از ${number(impactDays)} روز دارای ثبت تأثیر روزانه`
    : `Days with disruption · ${disrupted} of ${impactDays} daily impact check-ins`);
  if (activities.size) lines.push(t('Days by affected activity') + ' · ' + counts(activities));
  if (pain.length) {
    const min = Math.min(...pain), max = Math.max(...pain);
    const scores = min === max ? number(min) : number(min) + (isFa() ? ' تا ' : '–') + number(max);
    lines.push(isFa()
      ? `شدت درد: ${scores} از ۱۰ در ${number(pain.length)} روز`
      : `Pain ${pain.length === 1 ? 'score' : 'scores'}: ${scores} out of 10 across ${pain.length} recorded ${pain.length === 1 ? 'day' : 'days'}`,
    );
  }
  if (symptoms.size)
    lines.push((isFa() ? 'تعداد روزهای هر علامت: ' : 'Symptom days: ') + counts(symptoms));
  if (!daily && symptomFree) lines.push(t('Days with no symptoms') + ' · ' + number(symptomFree));
  if (moods.size) lines.push(t('Days by mood') + ' · ' + counts(moods));
  const timeline = runs.map(({ amounts, ...run }) => ({ ...run, detail: counts(amounts) }));
  return { from, to, format, rows, lines, timeline, hasData };
}

const timelineHint = 'Only consecutive logged days within this range are grouped. A gap may mean a missing entry.';
function span(run, showDate) {
  return run.start === run.end ? showDate(run.start) : showDate(run.start) + ' – ' + showDate(run.end);
}
function caption({ kind, days }) {
  const unit = isFa() ? 'روز' : days === 1 ? 'day' : 'days';
  return t(kind) + ' · ' + number(days) + ' ' + unit;
}
const caveat =
  'Self-reported observations only. Missing dates and fields are unknown. Some details may have been excluded.';
export function summaryText({ from, to, rows, lines, timeline, format }) {
  return [
    'Mahora | Visit summary',
    isFa() ? `خلاصه برای پزشک · از ${from} تا ${to} (میلادی)` : from + ' to ' + to,
    t(caveat),
    ...(format === 'overview' ? [t('Overview')] : []),
    '',
    ...lines,
    '',
    ...(timeline.length ? [t('Period timeline'), t(timelineHint), ...timeline.map(run =>
      [span(run, d => d), caption(run), run.detail].filter(Boolean).join('   '))] : []),
    ...rows.map((row) =>
      [
        row.date,
        row.description,
        row.note ? (isFa() ? 'یادداشت: ' : 'Note: ') + row.note.replaceAll('\n', '\n  ') : '',
      ]
        .filter(Boolean)
        .join('   '),
    ),
  ].join('\n');
}
export function summaryPreview({ from, to, rows, lines, timeline, format }) {
  return `<article class="report"><div class="eyebrow">Mahora · Visit summary</div>
    <h3>${fmt(from, 'day')} – ${fmt(to, 'day')}</h3>
    <p>${t(caveat)}</p>
    ${format === 'overview' ? `<h4>${t('Overview')}</h4>` : ''}
    ${lines.length ? `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}
    ${timeline.length ? `<h4>${t('Period timeline')}</h4><p>${t(timelineHint)}</p>
    <ol class="visitTimeline">${timeline.map(run =>
      `<li class="timelineRow${run.kind === 'Spotting' ? ' spotting' : ''}">
        <strong>${span(run, d => fmt(d, 'dated'))}</strong><b>${caption(run)}</b>
        ${run.detail ? `<span>${esc(run.detail)}</span>` : ''}</li>`).join('')}</ol>` : ''}
    ${rows
      .map(
        (row) => `<section><b>${fmt(row.date, 'day')}</b>
      ${row.description ? `<p>${esc(row.description)}</p>` : ''}
      ${row.note ? `<p class="note">${isFa() ? 'یادداشت: ' : 'Note: '}${esc(row.note)}</p>` : ''}</section>`,
      )
      .join('')}</article>`;
}
