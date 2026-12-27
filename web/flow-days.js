import { add, diff, flows, valid } from './model.js';
import { fmt } from './dates.js';
import { t, number, isFa } from './language.js';
import { icon } from './icons.js';
import { drop } from './entry-readings.js';
import { btn, esc } from './controls.js';

const levels = flows.filter(flow => flow !== 'Spotting' && flow !== 'Period');
const pageSize = 7;

export function flowDates(start,end,today) {
  if (!valid(start) || !valid(end) || start > end || end > today || diff(end,start) > 365) return [];
  return Array.from({length:diff(end,start)+1},(_,i)=>add(start,i));
}

// Unspecified period flow is distinct from spotting. The range review
// still requires confirmation before any saved spotting is replaced.
function baseline(days,date) {
  const flow = days[date]?.flow;
  return levels.includes(flow) ? flow : 'Period';
}
const valueAt = (days,edits,date) => edits.get(date) ?? baseline(days,date);

export function chooseAmount(days,edits,date,choice) {
  if (!valid(date) || !levels.includes(choice)) throw Error('Choose a period flow amount.');
  const next = valueAt(days,edits,date) === choice ? 'Period' : choice;
  if (next === baseline(days,date)) edits.delete(date);
  else edits.set(date,next);
}

function progress(days,edits,dates) {
  const count = dates.filter(date=>valueAt(days,edits,date) !== 'Period').length;
  if (dates.length === 1) return count ? t(valueAt(days,edits,dates[0])) : t('Unspecified');
  return isFa() ? `${number(count)} روز از ${number(dates.length)} روز تکمیل شده` :
    `${count} of ${dates.length} days filled`;
}

function shortcutContents(days,edits,dates) {
  const measured = dates.some(date=>edits.has(date) || baseline(days,date) !== 'Period');
  const label = !dates.length ? t('Choose date') :
    measured ? progress(days,edits,dates) : t('Add amounts (optional)');
  const bars = dates.length > 7 ? '' :
    dates.map(date=>`<i data-level="${levels.indexOf(valueAt(days,edits,date))+1}"></i>`).join('');
  return `<span class="amountIcon">${icon('drop')}</span>
    <span><b>${t('Flow by day')}</b><small>${label}</small></span><i aria-hidden="true">${bars}</i>${icon('right')}`;
}

export function flowShortcut(days,edits = new Map(),dates = []) {
  return btn('flowDays',shortcutContents(days,edits,dates),'flowDaysOpen',
    'aria-haspopup="dialog"'+(dates.length ? '' : ' disabled'));
}

export function updateFlowShortcut(form,days,dates) {
  const open = form.querySelector('.flowDaysOpen');
  open.disabled = !dates.length;
  open.innerHTML = shortcutContents(days,form.amounts,dates);
}

export function flowDaysView(dates,calendar = false) {
  const action = (name,label,art) => `<button type="button" class="tool" data-flow-page="${name}"
    aria-label="${t(label)}">${icon(art)}</button>`;
  return `<div class="amountSummary">
    <strong>${fmt(dates[0],'dated')}${dates.length>1 ? ' – '+fmt(dates.at(-1),'dated') : ''}</strong>
    <div class="amountProgress" role="status"></div>
  </div>
  <p>${t('Select a drop for each day you remember. Tap it again to leave the amount unspecified.')}</p>
  <div class="amountPaging" ${dates.length<=pageSize ? 'hidden' : ''}>
    ${action(-1,'Previous 7 days of flow','left')}<strong aria-live="polite"></strong>${action(1,'Next 7 days of flow','right')}
  </div>
  <div class="amountTable">
    <div class="amountHead"><span>${t('Date')}</span>${levels.map(flow=>`<span>${t(flow)}</span>`).join('')}</div>
    <div class="amountRows"></div>
  </div>
  <div class="amountActions"><small>${t(calendar ? 'Review and save the changes on Calendar.' : 'Amounts are saved when you save the period.')}</small>
    <button type="button" class="link" data-reset-amounts>${t('Reset amounts')}</button>
  </div>`;
}

export function mountFlowDays(form,previous,days,dates,blocked,calendarRange) {
  // Cancel drops only the inner edits, including a reset. The original form
  // retains its date boundaries, manual inputs and any earlier applied edits.
  form.previousPeriod = previous;
  form.calendarRange = calendarRange;
  const edits = form.amounts = new Map((previous || calendarRange).amounts);
  const $ = selector=>form.querySelector(selector);
  const rows = $('.amountRows');
  const prev = $('[data-flow-page="-1"]'), next = $('[data-flow-page="1"]');
  let offset = 0;
  function paintRow(row) {
    const date = row.dataset.date;
    const value = valueAt(days,edits,date);
    const label = value === 'Period' ? t('Unspecified') : t(value);
    row.querySelector('small').textContent = label;
    row.classList.toggle('hasAmount',value !== 'Period');
    for (const button of row.querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(button.value === value));
  }
  function status() {
    $('.amountProgress').textContent = progress(days,edits,dates);
    $('[data-reset-amounts]').disabled = !dates.some(date=>edits.has(date));
  }
  function paintPage() {
    const page = dates.slice(offset,offset+pageSize);
    prev.disabled = offset === 0;
    next.disabled = offset + pageSize >= dates.length;
    $('.amountPaging strong').textContent = fmt(page[0],'dated') +
      (page.length===1 ? '' : ' – ' + fmt(page.at(-1),'dated'));
    rows.innerHTML = page.map((date,i)=>`<div class="amountDay" role="group" data-date="${date}" aria-label="${esc(fmt(date,'full'))}">
      <div><bdi>${fmt(date)}</bdi><small></small></div>
      ${levels.map(level=>`<button type="button" value="${level}" aria-label="${esc(t(level)+' · '+fmt(date,'full'))}">
        ${drop(level,'amount'+i+'-')}${icon('check')}</button>`).join('')}
    </div>`).join('');
    for (const row of rows.children) paintRow(row);
    status();
  }
  function focusDay(index,col) {
    const start = index - index%pageSize;
    if (start !== offset) {offset=start; paintPage();}
    const button = rows.children[index-offset].querySelectorAll('button')[col];
    button.focus({preventScroll:true});
    button.scrollIntoView({block:'nearest'});
  }
  form.addEventListener('click',event=>{
    if (blocked()) return;
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.dataset.flowPage) {
      offset += Number(button.dataset.flowPage)*pageSize;
      paintPage();
      if (button.disabled) focusDay(offset,0);
    } else if (button.hasAttribute('data-reset-amounts')) {
      for (const date of dates) edits.delete(date);
      paintPage();
      focusDay(offset,0);
    } else if (rows.contains(button)) {
      const row = button.closest('.amountDay');
      chooseAmount(days,edits,row.dataset.date,button.value);
      paintRow(row);
      status();
    }
  });
  rows.addEventListener('keydown',event=>{
    if (blocked() || event.altKey || event.ctrlKey || event.metaKey) return;
    const button = event.target.closest('button');
    if (!button) return;
    let index = dates.indexOf(button.closest('.amountDay').dataset.date);
    let col = levels.indexOf(button.value);
    switch(event.key) {
      case 'ArrowUp': index--; break;
      case 'ArrowDown': index++; break;
      case 'ArrowLeft': col += isFa() ? 1 : -1; break;
      case 'ArrowRight': col += isFa() ? -1 : 1; break;
      case 'Home': col=0; break;
      case 'End': col=levels.length-1; break;
      case 'PageUp': index-=pageSize; break;
      case 'PageDown': index+=pageSize; break;
      default: return;
    }
    event.preventDefault();
    focusDay(Math.max(0,Math.min(index,dates.length-1)),Math.max(0,Math.min(col,levels.length-1)));
  });
  paintPage();
}
