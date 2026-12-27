import { add, diff, valid, bleeding, flows } from './model.js';
import { listenDateSwipes } from './date-swipe.js';
import { fmt, persian, nextMonth } from './dates.js';
import { visibleDates } from './month.js';
import { moveDate } from './periods.js';
import { flowDates, updateFlowShortcut } from './flow-days.js';
import { firstWeekday } from './year.js';
import { isFa, number, t } from './language.js';
import { icon } from './icons.js';
import { esc } from './controls.js';

const minimum = '1900-01-01';
const limitMessage = 'Choose up to 366 days, ending today or earlier.';

export function periodChanged(form) {
  return form.amounts.size>0 || ['start','end','usual'].some((key,i)=>
    form.elements[key].value!==form.initialDates[i] || form.elements[key].validity.badInput);
}

export function endForLength(start,length,today) {
  if (!valid(start) || !Number.isInteger(length) || length<1 || length>366) return;
  const end=add(start,length-1);
  if (valid(end) && end<=today) return end;
}

const dayCount=n=>isFa() ? number(n)+' روز' : n+(n===1?' day':' days');

// A single tap is always enough to log one day. Adjusting the first day
// of a longer selection keeps the end unless the new start passes it.
export function pickBoundary(start, end, active, date, today) {
  if (!valid(date) || date > today) throw Error(limitMessage);
  let a = date, b = date;
  if (active === 'start') {
    if (valid(end) && end <= today && end > date && start !== end) b = end;
  } else if (valid(start) && start <= today) {
    [a, b] = [start, date].sort();
  }
  if (diff(b, a) > 365) throw Error(limitMessage);
  return [a, b];
}

export function periodCalendar() {
  const button = (action, text, label = '') =>
    `<button type="button" data-boundary="${action}" ${label ? `aria-label="${label}"` : ''}>${text}</button>`;
  return `<div class="periodCalendar">
    <div id="periodLengths" hidden>
      <strong>${t('Days from the first day')}</strong>
      <div>${Array.from({length:7},(_,i)=>button('length-'+(i+1),number(i+1),dayCount(i+1))).join('')}</div>
      <small>${t('For longer periods, choose the last day on the calendar.')}</small>
    </div>
    <div class="bounds" role="group" aria-label="Period days">
      ${button('start','<span>First day</span><bdi></bdi>')}
      ${button('end','<span>Last day logged</span><bdi></bdi>')}
    </div>
    <div class="periodHint">
      <div class="periodPrompt" id="periodPrompt" aria-live="polite"></div>
      ${button('undo',icon('undo'),t('Undo date change'))}${button('redo',icon('redo'),t('Redo date change'))}
    </div>
    <div class="periodNav">${button('prev',icon('left'),'Previous month')}
      <bdi aria-live="polite"></bdi>${button('next',icon('right'),'Next month')}</div>
    <div class="periodGrid" dir="${persian() ? 'rtl' : 'ltr'}" role="group" aria-label="Period days" aria-describedby="periodPrompt"></div>
    <div class="periodLegend"><span class="saved">Saved period</span><span class="spot">Spotting</span></div>
    <div class="periodShortcuts">${button('single','First day only')}${button('through','Through today')}${button('reset', 'Reset dates')}</div>
    <small class="outsideAmounts" role="status" hidden></small>
  </div>`;
}

export function mountPeriodCalendar(form, { today, data }, syncDates, blocked) {
  const { start, end } = form.elements;
  const [initialStart, initialEnd] = form.initialDates;
  const initialSide = form.dataset.start ? 'end' : 'start';
  const openedOn = today;
  let active = initialSide, cursor = form.elements[active].value;
  let followStart = !form.dataset.start;
  const $ = selector => form.querySelector(selector);
  const control = key => $(`[data-boundary="${key}"]`);
  const grid = $('.periodGrid');
  const lengths=$('#periodLengths');
  const back=[], forward=[];
  let recorded=[initialStart,initialEnd,initialSide,followStart];
  $('.modalhead').insertAdjacentHTML('beforeend',
    `<button type="button" class="periodCount" aria-expanded="false" aria-controls="periodLengths">
      ${icon('drop')}<strong id="interval" role="status"></strong><b></b>${icon('right')}</button>`);
  const count=$('.periodCount');
  const closeLengths=()=>{
    lengths.hidden=true;
    count.setAttribute('aria-expanded','false');
  };
  count.onclick=()=>{
    if (blocked()) return;
    if (!lengths.hidden) return closeLengths();
    lengths.hidden=false;
    count.setAttribute('aria-expanded','true');
    $('.body').scrollTop=0;
    (lengths.querySelector('[aria-pressed=true]:enabled') || lengths.querySelector('button:enabled'))?.focus({preventScroll:true});
  };
  const available = d => valid(d) && d <= today;
  form.amounts = new Map();
  form.refreshAmounts = () => {
    form.amountDates = flowDates(start.value,end.value,today);
    updateFlowShortcut(form,data.days,form.amountDates);
    const included = new Set(form.amountDates);
    const outside=[...form.amounts.keys()].filter(d=>!included.has(d)).length;
    const warning=$('.outsideAmounts');
    warning.hidden=!outside;
    warning.textContent=outside ? t('Amounts outside these dates won’t be saved.')+' · '+number(outside) : '';
  };

  function draw() {
    const a = start.value, b = end.value;
    const complete = available(a) && available(b) && a <= b;
    const n = complete ? diff(b, a) + 1 : 0;
    for (const input of [start, end]) {
      const button = control(input.name);
      button.setAttribute('aria-pressed', active === input.name);
      button.querySelector('bdi').textContent = valid(input.value) ? fmt(input.value,'dated') : t('Choose date');
    }
    const prompt = active === 'start' ? 'Choose the first day on the calendar.'
      : n > 1 ? 'Select either date above to adjust it.'
        : n === 1 ? 'Choose the last day or save just one day.' : 'Choose the last day on the calendar.';
    $('#periodPrompt').textContent = t(prompt);
    $('#interval').textContent = !n ? t('Choose date') : isFa() ? number(n) + ' روز خون‌ریزی'
      : n + (n === 1 ? ' day' : ' days') + ' of flow';
    count.querySelector('b').textContent=n ? dayCount(n) : t('Choose date');
    count.setAttribute('aria-label',t('Set duration')+' · '+$('#interval').textContent);
    count.disabled=!available(a) || a===today;
    if (count.disabled) closeLengths();
    for (let i=1;i<=7;i++) {
      const option=control('length-'+i);
      option.disabled=!endForLength(a,i,today);
      option.setAttribute('aria-pressed',String(n===i));
    }
    control('undo').hidden=!back.length;
    control('redo').hidden=!forward.length;
    control('reset').hidden=a===initialStart && b===initialEnd;
    const future = a > today || b > today;
    $('.end .primary').disabled = future;
    const notice = $('.dayChange');
    notice.hidden = today === openedOn && !future;
    notice.querySelector('span').textContent = future
      ? t('This date is ahead of your device date. Check the date before saving.')
      : t('Today') + ' · ' + fmt(today,'day');
    control('through').disabled = !available(a) || diff(today,a) > 365 || b === today;
    control('single').disabled = !available(a) || a === b;
    const { first, dates, labels, other } = visibleDates(cursor, data, false);
    $('.periodLegend').hidden=!dates.some(d=>data.days[d]?.flow);
    $('.periodNav bdi').textContent = fmt(first,'month');
    control('prev').disabled = first <= minimum;
    control('next').disabled = nextMonth(first) > today;
    const cells = labels.map(label => `<span aria-hidden="true">${label}</span>`);
    for (const d of dates) {
      const day = data.days[d];
      const saved = bleeding(day), spot = day?.flow === 'Spotting';
      const selected = complete && d >= a && d <= b;
      const level=selected ? form.amounts.get(d) ?? day?.flow : undefined;
      const bars=flows.indexOf(level);
      const amount=bars>0 && bars<=4 ? `<i class="periodAmount" aria-hidden="true">${'<i></i>'.repeat(bars)}</i>` : '';
      const classes = [other(d) && 'outside', saved && 'saved', spot && 'spot',
        selected && d === a && 'first', selected && d === b && 'last'].filter(Boolean);
      const label = [fmt(d,'full'), d === today && t('Today'), saved && t('Saved period'), spot && t('Spotting'),
        d === a && t('First day'), d === b && t('Last day logged'), amount && t(level)].filter(Boolean).join(' · ');
      cells.push(`<button type="button" value="${d}" class="${classes.join(' ')}"
        aria-label="${esc(label)}" aria-pressed="${selected}" tabindex="${d === cursor ? 0 : -1}"
        ${d === today ? 'aria-current="date"' : ''} ${available(d) ? '' : 'disabled'}>
        <span>${fmt(d,'number')}${amount}</span></button>`);
    }
    grid.innerHTML = cells.join('');
  }
  function focusCursor() {
    grid.querySelector('[tabindex="0"]').focus({preventScroll:true});
    const cell = document.activeElement.getBoundingClientRect();
    const body = $('.body').getBoundingClientRect();
    if (cell.top < body.top || cell.bottom > body.bottom)
      document.activeElement.scrollIntoView({block:'nearest'});
  }
  function sync(remember=true) {
    if (remember && (recorded[0]!==start.value || recorded[1]!==end.value)) {
      if (valid(recorded[0]) && valid(recorded[1])) back.push(recorded);
      if (back.length>60) back.shift();
      forward.length=0;
    }
    recorded=[start.value,end.value,active,followStart];
    closeLengths();
    end.min = available(start.value) ? start.value : minimum;
    syncDates();
    for (const p of form.querySelectorAll('.picker')) p.hidden = true;
    $('.error').textContent = '';
    form.refreshAmounts();
    draw();
    form.dispatchEvent(new Event('periodchange'));
  }
  form.redrawPeriod=draw;
  listenDateSwipes(form,'.periodGrid',blocked,(_,dir)=>control(dir>0?'next':'prev').click());
  start.onchange = () => {
    const d = start.value;
    if (available(d)) {
      if (!available(end.value) || d > end.value || followStart)
        end.value = d;
      cursor = d;
      active = 'end';
    }
    sync();
  };
  end.onchange = () => {
    followStart = false;
    if (available(end.value)) cursor = end.value;
    active = 'end';
    sync();
  };
  form.addEventListener('click', event => {
    if (blocked()) return;
    const button = event.target.closest('.periodCalendar button');
    if (!button || button.disabled) return;
    const action = button.dataset.boundary;
    closeLengths();
    if (action==='undo' || action==='redo') {
      const from=action==='undo'?back:forward;
      if (!from.length) return;
      (from===back?forward:back).push(recorded);
      [start.value,end.value,active,followStart]=from.pop();
      cursor=available(form.elements[active].value) ? form.elements[active].value : today;
      sync(false);
      if (button.hidden) control(action==='undo'?'redo':'undo').focus({preventScroll:true});
      return;
    }
    if (action === 'prev' || action === 'next') {
      cursor = moveDate(cursor, action === 'prev' ? 'PageUp' : 'PageDown', today, firstWeekday(data), persian());
      draw();
      if (button.disabled) focusCursor();
      return;
    }
    if (action === 'start' || action === 'end') {
      active = action;
      recorded[2]=active;
      if (available(form.elements[active].value)) cursor = form.elements[active].value;
      draw();
      if (!event.detail) focusCursor();
      return;
    }
    if (action?.startsWith('length-')) {
      const day=endForLength(start.value,Number(action.slice(7)),today);
      if (!day) return;
      cursor=end.value=day;
      followStart=false;
      active='end';
    } else if (action === 'reset') {
      start.value = initialStart;
      end.value = initialEnd;
      active = initialSide;
      followStart = !form.dataset.start;
      cursor = available(form.elements[active].value) ? form.elements[active].value : today;
    } else {
      const value = action === 'through' ? today : action === 'single' ? start.value : button.value;
      try {
        [start.value, end.value] = pickBoundary(start.value, end.value, action ? 'end' : active, value, today);
      } catch (error) {
        $('.error').textContent = t(error.message);
        $('.error').scrollIntoView({block:'nearest'});
        return;
      }
      followStart = !action && active === 'start' && start.value === end.value;
      active = 'end';
      cursor = value;
    }
    sync();
    focusCursor();
  });
  grid.addEventListener('keydown', event => {
    if (blocked() || event.altKey || event.ctrlKey || event.metaKey) return;
    const date = moveDate(event.target.value, event.key, today, firstWeekday(data), persian());
    if (!date) return;
    event.preventDefault();
    cursor = date;
    draw();
    focusCursor();
  });
  $('.modalhead').insertAdjacentHTML('afterend',
    `<div class="dayChange" hidden>${icon('Calendar')}<span role="status"></span></div>`);
  form.refreshPeriod = now => {
    today = now;
    const focused = grid.contains(document.activeElement);
    if (cursor > today) cursor = today;
    start.max = end.max = today;
    form.refreshAmounts();
    draw();
    if (focused) focusCursor();
  };
  sync();
}
