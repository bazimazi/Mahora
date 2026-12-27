import { add, bleeding, diff, setDay, valid } from './model.js';
import { firstOfMonth, fmt, monthInfo, nextMonth, persian } from './dates.js';
import { t, number, isFa } from './language.js';
import { icon } from './icons.js';

// Each date represents one toggle relative to the original, saved journal.
// Toggling twice restores even a measured intensity or a spotting entry.
export function periodChanges(data, toggles, today) {
  const dates = [...new Set(toggles)].sort();
  if (!dates.length) throw Error('Select at least one day.');
  if (dates.some((d) => !valid(d) || d > today)) throw Error('Choose a date through today.');
  return dates.map((date) => ({
    date,
    before: data.days[date]?.flow,
    after: bleeding(data.days[date]) ? undefined : 'Period',
  }));
}

export function applyChanges(data, changes) {
  for (const { date, after } of changes) setDay(data, date, { ...data.days[date], flow: after });
}

export function groupChanges(changes) {
  const ranges = [];
  for (const { date, before, after } of changes) {
    const last = ranges.at(-1);
    if (last && last.before === before && last.after === after && diff(date, last.end) === 1)
      last.end = date;
    else ranges.push({ start: date, end: date, before, after });
  }
  return ranges;
}

export function flowChangesView(changes) {
  const label = flow => t(flow === 'Period' ? 'Unspecified flow' : flow || 'No flow logged');
  const rows = groupChanges(changes).map(({ start, end, before, after }) => {
    const dates = fmt(start, 'dated') + (end === start ? '' : ' – ' + fmt(end, 'dated'));
    return `<li><bdi>${dates}</bdi><span>${label(before)} <span class="spoken">${isFa() ? 'به' : 'to'}</span>${icon('arrow')} ${label(after)}</span></li>`;
  });
  return `<ul class="batchReview">${rows.join('')}</ul>`;
}

const minimum = '1900-01-01';
export function moveDate(cursor, key, today, week, rtl) {
  const { first, offset } = monthInfo(cursor, week);
  const column = (diff(cursor, first) + offset) % 7;
  const steps = {
    ArrowLeft: rtl ? 1 : -1,
    ArrowRight: rtl ? -1 : 1,
    ArrowUp: -7,
    ArrowDown: 7,
    Home: -column,
    End: 6 - column,
  };
  let result;
  if (key === 'PageUp' || key === 'PageDown') {
    const dest = key === 'PageUp' ? firstOfMonth(add(first, -1)) : nextMonth(first);
    result = add(dest, Math.min(diff(cursor, first), diff(nextMonth(dest), dest) - 1));
  } else if (Object.hasOwn(steps, key)) result = add(cursor, steps[key]);
  else return;
  return result < minimum ? minimum : result > today ? today : result;
}

// Keep the draft on the editor form. Cancelling the first-save prompt restores
// that same form. Lock, cancellation and successful save release the draft.
export function mountDays(form, { data, today, month }, blocked) {
  let cursor = month > today ? today : month;
  const week = data.saturday ? 6 : data.monday ? 1 : 0;
  const toggles = new Set();
  let reviewed;
  const $ = (selector) => form.querySelector(selector);
  const body = $('.body');
  const primary = $('.end .primary');
  const secondary = $('.end .secondary');
  const action = (name, label, disabled = false) =>
    `<button type="button" class="tool" data-batch="${name}" aria-label="${t(label)}" ${disabled ? 'disabled' : ''}>${icon(name === 'prev' ? 'left' : 'right')}</button>`;
  function edit() {
    reviewed = undefined;
    primary.type = 'button';
    primary.dataset.batch = 'review';
    primary.textContent = t('Review changes');
    secondary.dataset.do = 'close';
    delete secondary.dataset.batch;
    secondary.textContent = t('Cancel');
    body.innerHTML = `<p>${t('Select days to add or remove period flow. Tap again to undo.')}</p>
      <div class="row batchMonth"><bdi aria-live="polite"></bdi><div class="arrows"></div></div>
      <div class="batchGrid" role="group" aria-label="${t('Period days')}" dir="${persian() ? 'rtl' : 'ltr'}"></div>
      <div class="batchKey">${['Period', 'Spotting', 'Added', 'Removed'].map((label, i) => `<span><i aria-hidden="true">${['', '•', '+', '−'][i]}</i>${t(label)}</span>`).join('')}</div>
      <div class="row batchTotal"><strong role="status"></strong><button type="button" class="link" data-batch="reset">${t('Reset')}</button></div>
      <div role="alert" class="error"></div>`;
    draw();
    body.scrollTop = 0;
    $('[tabindex="0"]').focus({ preventScroll: true });
  }
  function draw() {
    const { first, offset, days, labels } = monthInfo(cursor, week);
    const grid = $('.batchGrid');
    if (grid.dataset.month !== first) {
      grid.dataset.month = first;
      $('.batchMonth bdi').textContent = fmt(first, 'month');
      $('.batchMonth .arrows').innerHTML =
        (first === firstOfMonth(today)
          ? ''
          : `<button type="button" class="link" data-batch="now">${t('Today')}</button>`) +
        action('prev', 'Previous month', first <= minimum) +
        action('next', 'Next month', nextMonth(first) > today);
    }
    const cells = labels.map((s) => `<span class="weekday" aria-hidden="true">${s}</span>`);
    for (let i = 0; i < offset; i++) cells.push('<span></span>');
    for (let i = 0; i < days; i++) {
      const d = add(first, i),
        flow = data.days[d]?.flow;
      const was = bleeding(data.days[d]),
        changed = toggles.has(d),
        on = was !== changed;
      const state = changed ? (was ? 'Removed' : 'Added') : was ? 'kept' : flow ? 'spot' : '';
      const label = [
        fmt(d, 'full'),
        d === today ? t('Today') : '',
        flow ? t(flow) : '',
        changed ? t(state) : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const mark = changed ? (was ? '−' : '+') : flow === 'Spotting' ? '•' : '';
      cells.push(
        `<button type="button" data-batch="day" value="${d}" class="batchDay ${state}" tabindex="${cursor === d ? 0 : -1}" aria-pressed="${on}" aria-label="${label}" ${d === today ? 'aria-current="date"' : ''} ${d < minimum || d > today ? 'disabled' : ''}><span>${fmt(d, 'number')}${mark ? `<i aria-hidden="true">${mark}</i>` : ''}</span></button>`,
      );
    }
    grid.innerHTML = cells.join('');
    const n = toggles.size;
    $('.batchTotal strong').textContent = isFa()
      ? `${number(n)} روز تغییر کرده است`
      : `${n} day${n === 1 ? '' : 's'} changed`;
    primary.disabled = $('[data-batch=reset]').disabled = !n;
  }
  function review() {
    reviewed = periodChanges(data, toggles, today);
    body.innerHTML = `<h3 tabindex="-1">${t('Review changes')}</h3>
      <p>${t('Only flow will change. Other details stay. Consecutive days count as one period.')}</p>
      ${flowChangesView(reviewed)}<div role="alert" class="error"></div>`;
    delete secondary.dataset.do;
    secondary.dataset.batch = 'edit';
    secondary.textContent = t('Edit selection');
    primary.textContent = t('Save changes');
    delete primary.dataset.batch;
    primary.type = 'submit';
    body.scrollTop = 0;
    $('h3').focus({ preventScroll: true });
  }
  form.addEventListener('click', (event) => {
    const button = event.target.closest('[data-batch]');
    if (!button || button.disabled) return;
    event.preventDefault();
    // Edit selection turns this same button back into Cancel. Keep this
    // click from reaching the document handler as a new close action.
    event.stopPropagation();
    if (blocked()) return;
    switch (button.dataset.batch) {
      case 'review':
        return review();
      case 'edit':
        return edit();
      case 'reset':
        toggles.clear();
        break;
      case 'day':
        cursor = button.value;
        if (!toggles.delete(cursor)) toggles.add(cursor);
        break;
      case 'now':
        cursor = today;
        break;
      default:
        cursor = moveDate(
          cursor,
          button.dataset.batch === 'prev' ? 'PageUp' : 'PageDown',
          today,
          week,
          persian(),
        );
    }
    draw();
    const repeat = $('[data-batch="' + button.dataset.batch + '"]:not(:disabled)');
    const target =
      ['prev', 'next'].includes(button.dataset.batch) && repeat ? repeat : $('[tabindex="0"]');
    target.focus({ preventScroll: true });
  });
  form.addEventListener('keydown', (event) => {
    if (
      blocked() ||
      !event.target.matches('.batchDay') ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    const next = moveDate(event.target.value, event.key, today, week, persian());
    if (!next) return;
    event.preventDefault();
    cursor = next;
    draw();
    $('[tabindex="0"]').focus();
  });
  form.reviewedDays = () => reviewed;
  edit();
}
