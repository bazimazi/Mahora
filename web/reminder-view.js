import { add, todayKey } from './model.js';
import { fmt } from './dates.js';
import { icon } from './icons.js';
import { t, isFa, number } from './language.js';
import { everyDay, validTime, nextReminderDate, reminderText, sameReminder } from './reminders.js';

const names = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const shorts = ['Su','Mo','Tu','We','Th','Fr','Sa'];
const faShorts = ['ی','د','س','چ','پ','ج','ش'];

export function reminderView({mode,supportsSystem}, plan, first) {
  const days = plan?.days ?? everyDay;
  const buttons = names.map((_,i) => {
    const index = (first+i)%7;
    return `<button type="button" class="repeatDay" value="${index}"
      aria-pressed="${!!(days & (1 << index))}"
      aria-label="${isFa() ? t(names[index]) : shorts[index] + ', ' + names[index]}" title="${names[index]}">
      ${(isFa() ? faShorts : shorts)[index]}${icon('check')}</button>`;
  }).join('');
  const delivery = {
    android:'Android can show this reminder even when Mahora is closed. Battery settings may delay it.',
    windows:'Keep Mahora running, even if minimized. Closing the window stops reminders until you reopen it.',
    web:'Keep this tab open. Sleeping tabs may delay reminders. In-app reminders appear when the tab is visible.'
  }[mode];
  const notify = plan?.system ?? mode === 'windows';
  return `<label class="dailyToggle">
      ${icon('bell')}<span><b>Remind me to check in</b><small class="reminderStatus" role="status"></small></span>
      <input type="checkbox" role="switch" name="enabled" aria-label="Remind me to check in" ${plan?'checked':''}>
    </label>
    <div class="scheduleOptions" hidden>
      <label class="reminderTime">Local time<input name="time" type="time" value="${plan?.time || '20:00'}" required></label>
      <details class="repeatBlock">
        <summary><b id="repeatHeading">Repeat</b><span class="repeatLabel"></span>${icon('right')}</summary>
        <div class="repeatDays" role="group" aria-labelledby="repeatHeading">${buttons}</div>
        <button type="button" class="selectEveryDay">Select all days</button>
      </details>
      <section class="reminderDelivery">
        ${mode !== 'android' && supportsSystem ?
          `<label class="option"><input type="checkbox" name="system" ${notify?'checked':''}>${mode === 'windows' ? 'Use Windows notifications' : 'Use browser notifications'}</label>` : ''}
        <small class="deliveryHint"></small>
      </section>
      <div class="reminderSample">
        ${icon('bell')}<div><b>Mahora</b><span>${reminderText}</span></div>
        <bdi dir="ltr"></bdi>
      </div>
      <details class="reminderHelp"><summary>Privacy & delivery</summary>
        <small>${delivery}</small>
        <small>The schedule and delivery status stay on this device, outside your journal and backups. Alerts may show the app name. They never include health details.</small>
        <small>Reminders are independent of your entries. Logging early does not cancel an alert.</small>
      </details>
    </div>`;
}

function deliveryHint(mode, system, blocked) {
  if (!system) return 'Only inside Mahora while it’s open and visible.';
  if (mode === 'android') return blocked ? 'Notifications are blocked in Android settings.' :
    'Android can notify you even when Mahora is closed.';
  if (mode === 'windows') return 'Keep Mahora open, even if minimized.';
  return blocked ? 'Browser alerts are blocked. You can still use in-app reminders.' :
    'Keep a Mahora tab open. Browser permission is required.';
}

export function repeatLabel(days,first) {
  if (!days) return t('Choose at least one day.');
  if (days === everyDay) return t('Every day');
  const selected = names.map((_,i) => (first+i)%7).filter(i => days & (1 << i));
  if (selected.length === 1) return t(names[selected[0]]);
  return selected.map(i => isFa() ? faShorts[i] : shorts[i]).join(isFa() ? '، ' : ', ');
}

function localClock(time) {
  if (!validTime(time)) return '';
  if (isFa()) return number(time);
  const [hour,minute] = time.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:'UTC'})
    .format(new Date(Date.UTC(2000,0,1,hour,minute)));
}

export function previewDate(time, days, now, sent) {
  if (!days) return t('Choose at least one day.');
  if (!validTime(time)) return t('Choose a valid local time.');
  const next = nextReminderDate(time, days, now, sent);
  const today = todayKey(now);
  const date = next === today ? t('Today') : next === add(today,1) ? t('Tomorrow') : fmt(next,'day');
  return t('Next reminder') + ' · ' + date + ' · ' + localClock(time);
}

export function mountReminder(form, service, initial) {
  const {enabled, time, system} = form.elements;
  const $ = sel => form.querySelector(sel);
  const buttons = [...form.querySelectorAll('.repeatDay')];
  const days = () => buttons.reduce((mask,button) =>
    button.getAttribute('aria-pressed') === 'true' ? mask | (1 << Number(button.value)) : mask, 0);
  form.originalReminder = initial;
  form.readReminder = () => enabled.checked ? {
    days:days(), time:time.value, system:service.mode === 'android' || !!system?.checked,
  } : null;
  function refresh() {
    const plan = form.readReminder();
    const current = service.read();
    const changed = !sameReminder(initial,plan);
    const blocked = service.mode === 'android' ? current?.blocked :
      service.mode === 'web' && window.Notification?.permission === 'denied';
    $('.scheduleOptions').hidden = !plan;
    time.disabled = !plan;
    if (system) system.disabled = !plan;
    $('.end').hidden = !changed;
    $('.end .primary').disabled = !!plan && (!plan.days || !validTime(plan.time));
    $('.end .primary').textContent = t(plan ? 'Save reminder' : 'Turn off reminder');
    const status = !plan ? t(initial ? 'Confirm below to stop reminders' : 'Off') :
      previewDate(plan.time,plan.days,new Date(),current?.sent);
    if ($('.reminderStatus').textContent !== status) $('.reminderStatus').textContent = status;
    if (!plan) return;
    $('.repeatLabel').textContent = repeatLabel(plan.days,Number(buttons[0].value));
    $('.selectEveryDay').hidden = plan.days === everyDay;
    $('.reminderSample bdi').textContent = localClock(time.value);
    $('.deliveryHint').textContent = t(deliveryHint(service.mode,plan.system,blocked));
    $('.deliveryHint').classList.toggle('blocked',!!plan.system && !!blocked);
  }
  form.refreshReminder = refresh;
  function edit() {
    $('.error').textContent = '';
    refresh();
  }
  for (const button of buttons) button.onclick = () => {
    button.setAttribute('aria-pressed',button.getAttribute('aria-pressed') !== 'true');
    edit();
  };
  $('.selectEveryDay').onclick = () => {
    for (const button of buttons) button.setAttribute('aria-pressed','true');
    edit();
    buttons[0].focus({preventScroll:true});
  };
  form.oninput = form.onchange = edit;
  for (const section of form.querySelectorAll('details'))
    section.ontoggle = () => {
      if (section.open && form.isConnected) section.scrollIntoView({block:'nearest'});
    };
  refresh();
}
