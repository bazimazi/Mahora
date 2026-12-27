import { diff, valid, bleeding } from './model.js';
import { fmt, esc } from './views.js';
import { t, isFa, number } from './language.js';

// Filter before aggregating so excluded fields cannot affect dates or counts.
export function visitSummary(data, from, to, today, options) {
  if (!valid(from) || !valid(to) || from > to || to > today)
    throw Error('Choose a start and end date through today.');
  if (diff(to, from) > 365) throw Error('Choose up to 366 days for one summary.');
  const rows = [];
  let impactDays = 0, disrupted = 0;
  let flowDays = 0,
    spotting = 0;
  const symptoms = new Map(),
    pain = [];
  for (const d of Object.keys(data.days).sort()) {
    if (d < from || d > to) continue;
    const day = data.days[d],
      parts = [];
    if (options.flow && day.flow) {
      if (bleeding(day)) flowDays++;
      else spotting++;
      parts.push(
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
      parts.push(isFa() ? 'درد ' + number(day.pain) + ' از ۱۰' : 'Pain ' + day.pain + '/10');
    }
    if (options.symptoms && day.symptoms) {
      for (const s of day.symptoms) symptoms.set(s, (symptoms.get(s) || 0) + 1);
      parts.push(
        day.symptoms.length ? day.symptoms.map(t).join(isFa() ? '، ' : ', ') : t('No symptoms'),
      );
    }
    if (options.impact && day.impact) {
      impactDays++;
      if (day.impact.length) disrupted++;
      const detail = day.impact.map(t).join(isFa() ? '، ' : ', ') || t('No disruption');
      parts.push(t('Daily impact') + ' · ' + detail);
    }
    if (options.mood && day.mood) parts.push(t('Mood') + ': ' + t(day.mood));
    const note = options.notes ? day.note : undefined;
    if (parts.length || note) rows.push({ date: d, description: parts.join(' · '), note });
  }
  const lines = [];
  if (impactDays) lines.push(isFa()
    ? `اختلال در فعالیت‌های روزانه در ${number(disrupted)} روز از ${number(impactDays)} روز دارای ثبت تأثیر روزانه`
    : `Days with disruption · ${disrupted} of ${impactDays} daily impact check-ins`);
  if (isFa()) {
    if (options.flow)
      lines.push('روزهای قاعدگی ثبت‌شده: ' + number(flowDays), 'روزهای لکه‌بینی: ' + number(spotting));
    if (pain.length)
      lines.push(
        `شدت درد: ${number(Math.min(...pain))} تا ${number(Math.max(...pain))} از ۱۰ در ${number(pain.length)} روز`,
      );
    if (symptoms.size)
      lines.push(
        'تعداد روزهای هر علامت: ' +
          [...symptoms]
            .sort((a, b) => b[1] - a[1])
            .map(([s, n]) => t(s) + ' (' + number(n) + ')')
            .join('، '),
      );
    return { from, to, rows, lines };
  }
  if (options.flow) lines.push('Period days logged: ' + flowDays, 'Spotting days logged: ' + spotting);
  if (pain.length)
    lines.push(
      'Pain scores: ' +
        Math.min(...pain) +
        '–' +
        Math.max(...pain) +
        ' out of 10 across ' +
        pain.length +
        ' recorded ' +
        (pain.length === 1 ? 'day' : 'days'),
    );
  if (symptoms.size)
    lines.push(
      'Symptom days: ' +
        [...symptoms]
          .sort((a, b) => b[1] - a[1])
          .map(([s, n]) => s + ' (' + n + ')')
          .join(', '),
    );
  return { from, to, rows, lines };
}

const caveat =
  'Self-reported observations only. Missing dates and fields are unknown. Some details may have been excluded.';
export function summaryText({ from, to, rows, lines }) {
  return [
    'Mahora | Visit summary',
    isFa() ? `خلاصه برای پزشک · از ${from} تا ${to} (میلادی)` : from + ' to ' + to,
    t(caveat),
    '',
    ...lines,
    '',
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
export function summaryPreview({ from, to, rows, lines }) {
  return `<article class="report"><div class="eyebrow">Mahora · Visit summary</div>
    <h3>${fmt(from, 'day')} – ${fmt(to, 'day')}</h3>
    <p>${caveat}</p>
    ${lines.length ? `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}
    ${rows
      .map(
        (row) => `<section><b>${fmt(row.date, 'day')}</b>
      ${row.description ? `<p>${esc(row.description)}</p>` : ''}
      ${row.note ? `<p class="note">${isFa() ? 'یادداشت: ' : 'Note: '}${esc(row.note)}</p>` : ''}</section>`,
      )
      .join('')}</article>`;
}
