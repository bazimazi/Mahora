import { diff, valid, bleeding } from './model.js';
import { fmt, esc } from './views.js';

// Filter before aggregating so excluded fields cannot affect dates or counts.
export function visitSummary(data, from, to, today, options) {
  if (!valid(from) || !valid(to) || from > to || to > today)
    throw Error('Choose a start and end date through today.');
  if (diff(to, from) > 365) throw Error('Choose up to 366 days for one summary.');
  const rows = [];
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
        day.flow === 'Period'
          ? 'Period (flow unspecified)'
          : day.flow === 'Spotting'
            ? 'Spotting'
            : day.flow + ' flow',
      );
    }
    if (options.pain && day.pain != null) {
      pain.push(day.pain);
      parts.push('Pain ' + day.pain + '/10');
    }
    if (options.symptoms && day.symptoms) {
      for (const s of day.symptoms) symptoms.set(s, (symptoms.get(s) || 0) + 1);
      parts.push(day.symptoms.length ? day.symptoms.join(', ') : 'No symptoms');
    }
    if (options.mood && day.mood) parts.push('Mood: ' + day.mood);
    const note = options.notes ? day.note : undefined;
    if (parts.length || note) rows.push({ date: d, description: parts.join(' · '), note });
  }
  const lines = [];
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
    from + ' to ' + to,
    caveat,
    '',
    ...lines,
    '',
    ...rows.map((row) =>
      [row.date, row.description, row.note ? 'Note: ' + row.note.replaceAll('\n', '\n  ') : '']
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
      ${row.note ? `<p class="note">Note: ${esc(row.note)}</p>` : ''}</section>`,
      )
      .join('')}</article>`;
}
