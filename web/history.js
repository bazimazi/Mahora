import { add, bleeding, diff, flows, revisePeriod, valid } from './model.js';
import { fmt } from './dates.js';
import { t, number, isFa, localize } from './language.js';
import { btn } from './controls.js';
import { icon } from './icons.js';
import { flowChangesView } from './periods.js';

// New ranges only add flow. Only an explicit single-period edit owns an
// original range and can remove its old days. Build a preview without writes.
export function planPeriods(data, ranges, today, original, amounts = new Map()) {
  if (!ranges.length || (original && ranges.length !== 1)) throw Error('Choose a first day.');
  const staged = { days: { ...data.days } };
  const selected = new Set();
  for (const {start, end = start} of ranges) {
    if (!valid(start)) throw Error('Choose a first day.');
    if (valid(end) && end < start) throw Error('Choose a last day on or after the first day.');
    revisePeriod(staged, original, start, end, today);
    for (let d = start; d <= end; d = add(d,1)) selected.add(d);
  }
  const touched = new Set(selected);
  // Edits follow their calendar date when a boundary changes. Never apply
  // a hidden choice outside the final range or to an adjoining period.
  for (const [date, flow] of amounts) {
    if (!selected.has(date)) continue;
    if (!flows.includes(flow) || flow === 'Spotting') throw Error('Choose a period flow amount.');
    staged.days[date] = { ...staged.days[date], flow };
  }
  if (original)
    for (let d = original.start; d <= original.end; d = add(d,1)) touched.add(d);

  const changes = [];
  const periods = [];
  let kept = 0;
  for (const date of [...touched].sort()) {
    const before = data.days[date]?.flow;
    const after = staged.days[date]?.flow;
    if (before !== after) changes.push({date, before, after});
    else if (selected.has(date)) kept++;
    if (!selected.has(date) || date <= periods.at(-1)?.end) continue;
    // Include adjacent saved days in the resulting range, even if they were
    // outside all the input rows. A single added day can join two periods.
    let start = date, end = date;
    while (bleeding(staged.days[add(start,-1)])) start = add(start,-1);
    while (bleeding(staged.days[add(end,1)])) end = add(end,1);
    periods.push({start, end, length:diff(end,start)+1});
  }
  return {
    changes, periods, kept,
    joined: periods.length < ranges.length || periods.some(p => !selected.has(p.start) || !selected.has(p.end)),
    replacing: changes.some(c => c.before !== undefined),
    removing: changes.some(c => c.after === undefined),
  };
}

const dayCount = n => isFa() ? number(n) + ' روز' : n + (n === 1 ? ' day' : ' days');
export function periodReview(plan) {
  const {changes, periods, kept, replacing, removing, joined} = plan;
  const changedAmount = changes.some(c => c.before && c.before !== 'Spotting');
  const rows = periods.map(({start,end,length}) =>
    `<li><bdi>${fmt(start,'dated')}${start === end ? '' : ' – ' + fmt(end,'dated')}</bdi>
      <span>${dayCount(length)}</span></li>`).join('');
  return `<section><h3>Periods after saving</h3><ul class="rangeResults">${rows}</ul>
    ${joined ? '<small>Overlapping or consecutive dates form one period, including any adjoining days already logged.</small>' : ''}
    ${kept ? `<small>${t('Already logged and unchanged')} · ${dayCount(kept)}</small>` : ''}</section>
    <section><h3>Flow changes</h3>${flowChangesView(changes)}
      <small>${changes.some(c=>c.after && c.after !== 'Period') || changedAmount
        ? 'Days without an amount still count as period days. Other daily details stay on their original dates.'
        : 'New period days have unspecified flow. Other daily details stay on their original dates.'}</small></section>
    ${replacing ? `<label class="option rangeConfirm"><input type="checkbox" name="confirmFlow">
      ${removing || changedAmount ? 'I’ve reviewed the flow that will be removed or replaced.' : 'Replace the listed spotting with period flow.'}</label>` : ''}`;
}

export function historyEditor() {
  return `<p>Enter one first day per period. Add the last day only if you know it. Existing periods stay in your journal.</p>
    <div class="historyRanges"></div>
    ${btn('morePeriods', icon('plus') + 'Add another period', 'link')}
    <small>Dates can be in any order. Review the combined dates before saving.</small>`;
}

export function addRange(form, field) {
  const list = form.querySelector('.historyRanges');
  const id = form.nextRange = (form.nextRange || 0) + 1;
  const row = document.createElement('fieldset');
  row.className = 'historyRange';
  row.innerHTML = `<legend></legend>
    ${btn('removeRange',icon('trash'),'tool')}
    <div class="rangeStart">${field('first' + id, 'First day', '')}</div>
    ${btn('rangeEnd', icon('plus') + 'Add last day', 'link', 'aria-expanded="false"')}
    <div class="rangeEnd" hidden></div>`;
  list.append(row);
  localize(row);
  renumberRanges(list);
  if (id > 1) row.querySelector('.rangeStart :is(input:not([type=hidden]),button)').focus();
}
export function renumberRanges(list) {
  [...list.children].forEach((row,i) => {
    const label = t('Period') + ' ' + number(i+1);
    row.querySelector('legend').textContent = label;
    const remove = row.querySelector('[data-do=removeRange]');
    remove.hidden = list.children.length === 1;
    remove.setAttribute('aria-label', t('Remove row') + ' · ' + label);
  });
}
export function toggleLastDay(button, field) {
  const row = button.closest('fieldset');
  const first = row.querySelector('.rangeStart input');
  const panel = row.querySelector('.rangeEnd');
  const open = panel.hidden;
  panel.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
  button.innerHTML = open ? t('Remove last day') : icon('plus') + t('Add last day');
  panel.innerHTML = open ? field('last' + first.name.slice(5), 'Last day logged', first.value) : '';
  if (open) {
    localize(panel);
    panel.querySelector('input:not([type=hidden]),button').focus();
  }
}
export function readRanges(form) {
  return [...form.querySelectorAll('.historyRange')].map(row => {
    const start = row.querySelector('.rangeStart input').value;
    const last = row.querySelector('.rangeEnd input');
    const end = last ? last.value : start;
    if (!start || !end || end < start) {
      const group = row.querySelector(!start ? '.rangeStart' : '.rangeEnd');
      group.querySelector('input:not([type=hidden]),button').focus();
      throw Error(!start ? 'Choose a first day.' : 'Choose a last day on or after the first day.');
    }
    return {start,end};
  });
}
