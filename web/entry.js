import { symbol } from './observation-icons.js';
import { add, bleeding, dateOf, flows, moods, symptoms, activities } from './model.js';
import { fmt, datedRange, firstOfMonth, nextMonth, persian, closeDatePickers } from './dates.js';
import { listenDateSwipes } from './date-swipe.js';
import { visibleDates } from './month.js';
import { firstWeekday } from './year.js';
import { moveDate } from './periods.js';
import { cycleAt, dayLabel } from './cycle.js';
import { t, isFa, number, localize } from './language.js';
import { pickerView, refreshSymptoms, repeatableSymptoms, revealSymptoms, searchSymptoms, setSymptomScope } from './symptom-picker.js';
import { icon, face } from './icons.js';
import { btn, esc } from './controls.js';
import { canUndoMove, changedFields, readEntry, hasSavableAnswers, trackChoices, reverseChoice, setAnswer, topicAnswers } from './draft.js';
import { drop, paintReadings, updateAdvance } from './entry-readings.js';

const minimum = '1900-01-01';
export const entryViewKey = 'mahora-entry-view';
function preferredView() {
  try {
    const mode=localStorage.getItem(entryViewKey);
    if (mode==='steps' || mode==='all') return mode;
  } catch { /* The editor also works without a saved preference. */ }
  return 'simple';
}
const groups = [
  ['flow','Flow','drop','How was your flow?'],
  ['mood','Mood','heart','How did you feel?'],
  ['pain','Pain','pulse','How much pain did you feel?'],
  ['symptoms','Symptoms','leaf','Symptoms'],
  ['impact','Impact','Insights','Which activities were affected?'],
  ['notes','Notes','Journal','Anything to remember?'],
];
const dayName = (date,today) => date === today ? t('Today') :
  date === add(today,-1) ? t('Yesterday') : fmt(date,'weekday');

// The initial strip includes the day being edited. Near today we show
// recent days instead of filling the row with unavailable future dates.
export function nearbyDays(date,today) {
  const end = add(date,3) > today ? today : add(date,3);
  const start = add(end,-6) < minimum ? minimum : add(end,-6);
  return Array.from({length:7},(_,i)=>add(start,i));
}

function dateKey(d, state, selected, cursor, strip, other = false) {
  const { data, today } = state;
  const day = data.days[d];
  const mark = bleeding(day) ? 'flowDay' : day?.flow ? 'spotDay' : day ? 'loggedDay' : '';
  const weekday = !strip ? '' : persian() ? ['ی','د','س','چ','پ','ج','ش'][dateOf(d).getUTCDay()] : fmt(d,'weekday');
  const label = [strip ? weekday + ' ' + fmt(d,'number') + ' · ' + fmt(d,'month') : fmt(d,'full'),d === today && t('Today'),d === selected && t('Editing'),
    day?.flow ? t(day.flow) : day && t('Entry')].filter(Boolean).join(' · ');
  const style = ['entryDay', mark, d === selected && 'editingDay', other && 'outside'].filter(Boolean).join(' ');
  return btn('entryDate',`${strip ? `<small>${weekday}</small> ` : ''}<b>${fmt(d,'number')}</b><i></i>`,style,
    `value="${d}" aria-label="${esc(label)}" ${d === today ? 'aria-current="date"' : ''}
     tabindex="${d === cursor ? 0 : -1}" ${d < minimum || d > today ? 'disabled' : ''}`);
}

export function dateGrid(state, selected, cursor) {
  const { today, data } = state;
  const { first, dates, labels, other } = visibleDates(cursor, data, false);
  const step = (value, label, art, disabled) => btn('entryStep',icon(art),'tool',
    `value="${value}" aria-label="${t(label)}" ${disabled ? 'disabled' : ''}`);
  return `<div class="row"><strong aria-live="polite">${fmt(first,'month')}</strong><div class="arrows">
      ${step(-1,'Previous month','left',first <= minimum)}${step(1,'Next month','right',nextMonth(first) > today)}
    </div></div>
    <div class="entryGrid grid" dir="${persian() ? 'rtl' : 'ltr'}" role="group" aria-label="${t('Choose date')}">
      ${labels.map(label=>`<span>${label}</span>`).join('')}
      ${dates.map(d=>dateKey(d,state,selected,cursor,false,other(d))).join('')}
    </div>
    <div class="entryKey"><span><i class="flowDay"></i>Period</span><span><i class="spotDay"></i>Spotting</span><span><i class="loggedDay"></i>Entry</span></div>
    <div class="entryReturn">${btn('entryDate',icon('Today')+t('Today'),'link',`value="${today}" aria-label="${t('Go to today')}"`)}
    ${firstOfMonth(selected) !== first ? btn('entryReturn',icon('undo')+t('Editing')+' · '+fmt(selected),'link') : ''}</div>`;
}

function when(state, d, field) {
  const {today} = state;
  const days = nearbyDays(d,today);
  const arrow = (direction,label,art,disabled)=>btn('entryWeek',icon(art),'tool',
    `value="${direction}" aria-label="${t(label)}" aria-controls="entryWeek" ${disabled?'disabled':''}`);
  const cycle = cycleAt(state.stats,today,d);
  return `<div class="entryWhen" id="entryWhen">
    <div class="entryBanner"><div><strong>${dayName(d,today)}</strong>
      ${cycle ? `<span>${dayLabel(cycle.day)}</span>` : ''}</div>
      ${btn('entryDate',t('Today'),'returnToday',`value="${today}" aria-label="${t('Go to today')}" ${d===today?'hidden':''}`)}
      ${btn('expandDates',icon('Calendar')+'<span>'+t('Month')+'</span>'+icon('right'),'expandDates','aria-controls="entryMonth" aria-expanded="false"')}
    </div>
    <div class="entryWeekNav" dir="${persian() ? 'rtl' : 'ltr'}">
      ${arrow(-1,'Previous week','left',days[0] <= minimum)}
      <div><bdi aria-live="polite" aria-atomic="true">${datedRange(days[0],days[6])}</bdi>
        ${btn('weekReturn',icon('undo')+t('Back to entry')+' · <bdi>'+fmt(d)+'</bdi>','weekReturn','hidden')}</div>
      ${arrow(1,'Next week','right',days[6] >= today)}
    </div>
    <div class="readingKey" hidden><strong></strong><span>– ${t('Not recorded')}</span></div>
    <div class="entryStrip grid" id="entryWeek" role="group" aria-label="${t('Nearby days')}" dir="${persian() ? 'rtl' : 'ltr'}">
      ${days.map(day=>dateKey(day,state,d,d,true)).join('')}
    </div>
    <div id="entryMonth">${globalThis.matchMedia?.('(max-width:780px)').matches ? '' : dateGrid(state,d,d)}</div>
    <div class="entryPrecise">${field('date','Jump to date',d)}</div>
    <div class="entryShortcuts">
      ${btn('openWeek',icon('Calendar')+'<span>'+t('Log several days')+'</span>','weekOpen',
        `aria-haspopup="dialog" aria-label="${t('Log several days')} · ${t('Mood, pain, symptoms and daily impact')}"`)}
    </div>
    <small id="weekBlocked" class="weekBlocked" role="status" hidden>${t('Finish this entry before logging several days.')}</small>
  </div>`;
}

// Update only the date controls. The answer buttons, keyboard focus in
// a note, symptom search and partially edited date input all stay intact.
export function updateEntryDay(form,state) {
  const {today} = state;
  const date = form.entryDate;
  const cursor = form.cursor > today ? today : form.cursor;
  const strip = form.querySelector('.entryStrip');
  const calendar = form.querySelector('#entryMonth');
  const focused = document.activeElement;
  const oldPanel = strip.contains(focused) ? strip : calendar.contains(focused) ? calendar : null;
  Object.assign(form.calendarState,state);
  form.cursor = cursor;
  const banner = form.querySelector('.entryBanner');
  const cycle = cycleAt(state.stats,today,date);
  banner.querySelector('div').innerHTML = `<strong>${dayName(date,today)}</strong>` +
    (cycle ? `<span>${dayLabel(cycle.day)}</span>` : '');
  const reset = banner.querySelector('.returnToday');
  reset.value = today;
  reset.hidden = date===today;
  if (form.elements.date.type==='date') form.elements.date.max = today;
  const active = date > today ? today : date;
  const anchor = strip.querySelector('.editingDay') ? active : strip.children[3].value;
  const days = nearbyDays(anchor,today);
  renderWeek(form,state,days,days.includes(cursor) ? cursor : days[3]);
  if (calendar.firstElementChild) renderMonth(form,state,cursor);
  if (form.guideStep || form.simpleSection) updateAdvance(form,readEntry(form));
  if (oldPanel) {
    const same = [...oldPanel.querySelectorAll('button:not(:disabled)')].find(b=>
      b.dataset.do===focused.dataset.do && b.value===focused.value);
    const destination = same || oldPanel.querySelector('[tabindex="0"]');
    if (destination?.classList.contains('entryDay')) {
      oldPanel.querySelector('[tabindex="0"]').tabIndex = -1;
      destination.tabIndex = 0;
    }
    destination?.focus({preventScroll:true});
  }
}

const tick = `<i class="entryTick">${icon('check')}</i>`;
// Keep the real inputs, labels and pressed states in the draft. Only the
// artwork waits until its section is shown, once per editor instance.
function illustrate(form, topic) {
  const section = form.querySelector('#' + topic);
  if (!section || section.illustrated) return;
  for (const button of section.querySelectorAll('.entryChoice,.mood')) {
    const value = button.value;
    const art = topic === 'flow' ? drop(value) : topic === 'mood' ? face(moods.indexOf(value),'editor') :
      topic === 'pain' ? '' : symbol(value);
    if (art) button.insertAdjacentHTML('afterbegin',art);
    button.insertAdjacentHTML('beforeend',tick);
  }
  section.illustrated = true;
}

function illustrateAll(form) {
  for (const [topic] of groups) illustrate(form,topic);
}

function choice(day, name, value) {
  const checked = Array.isArray(day[name]) ? day[name].includes(value) : day[name] === value;
  const noPain=name==='pain' && value===0 ? `<span class="noPainLabel">${t('No pain')}</span>` : '';
  return btn('choose',`<span>${name === 'pain' ? number(value) : t(value)}</span>`+noPain,'entryChoice',
    `name="${name}" value="${value}" aria-pressed="${checked}"`);
}
function heading(name, title, extra = '') {
  return `<div class="entryHeading"><h3 tabindex="-1" id="heading-${name}">${t(title)}</h3>${extra}</div>`;
}
function multi(day, name, title, values, none, action, intro) {
  return `<section id="${name}" aria-labelledby="heading-${name}">
    ${heading(name,title,btn(action,icon('check')+t(none),'negativeChoice',`aria-pressed="${day[name]?.length === 0}"`))}
    ${intro}
    <div class="chips entryMulti">${values.map(v=>choice(day,name,v)).join('')}</div>
    ${name==='symptoms' ? '<div class="filteredAnswers" hidden></div>' : ''}
  </section>`;
}
export function entryView(state, date, field, changeField) {
  const day = state.data.days[date] || {};
  const links = groups.map(([id,label,art])=>btn('entryJump',
    `<b class="topicArt" aria-hidden="true">${icon(art)}<em>${icon('check')}${icon('pen')}</em></b>`+
    `<span>${t(label)}</span><i></i><small></small>`,'',
    `value="${id}" aria-controls="${id}"`)).join('');
  return `${when(state,date,field)}
    <div class="entryFields">
    <h3 class="pickTitle" tabindex="-1">${t('What would you like to log?')}</h3>
    <div class="topicBar">
      ${btn('entryMode',icon('left')+t('All topics'),'pickAgain','value="topics"')}
      ${btn('topicHistory',icon('clock')+t('Past answers'),'topicHistory','hidden aria-haspopup="dialog"')}
      ${btn('reverseChoice','','topicUndo','hidden')}
      <span class="topicFeedback" role="status"></span>
    </div>
    <div class="entryModes" role="group" aria-label="${t('Entry view')}">
      ${btn('entryMode',icon('Today')+t('Simple'),'','value="simple"')}
      ${btn('entryMode',icon('layers')+t('All sections'),'','value="all" aria-current="true"')}
      ${btn('entryMode',icon('steps')+t('Step by step'),'','value="steps"')}
    </div>
    <div class="entryNav" role="group" aria-label="${t('Entry sections')}">${links}</div>
    <small class="viewHint">${t('This device remembers your view.')}</small>
    <div class="entryContent">
      <div class="guideProgress" hidden><span></span><i></i><small></small></div>
      ${btn('advanceDay','<span></span>'+icon('arrow'),'advanceDay','hidden')}
      <section id="flow" aria-labelledby="heading-flow">
        ${heading('flow','Flow')}
        <div class="chips entryFlow">${flows.map(v=>choice(day,'flow',v)).join('')}</div>
        <small>Choose Period for unspecified flow. Spotting won’t start a cycle.</small>
      </section>
      <section id="mood" aria-labelledby="heading-mood">
        ${heading('mood','Mood')}
        <div class="moods">${moods.map(v=>btn('mood',t(v),'mood',
          `value="${v}" aria-pressed="${day.mood === v}"`)).join('')}</div>
      </section>
      <section id="pain" aria-labelledby="heading-pain">
        ${heading('pain','Pain level','<b class="painValue"></b>')}
        <div class="chips entryPain">${Array.from({length:11},(_,n)=>choice(day,'pain',n)).join('')}</div>
        <div class="scaleLabels"><small>No pain</small><small>Worst imaginable</small></div>
      </section>
      ${multi(day,'symptoms','Symptoms',symptoms,'No symptoms','none',pickerView())}
      ${multi(day,'impact','Daily impact',activities,'No disruption','unaffected',
        '<small>What did symptoms or bleeding disrupt? Leave blank if you’re unsure.</small>')}
      <section id="notes" aria-labelledby="heading-notes">
        ${heading('notes','Notes','<small class="noteLength"></small>')}
        <textarea aria-labelledby="heading-notes" dir="auto" name="note" rows="4" maxlength="3000" spellcheck="false"
          placeholder="Anything you’d like to remember?">${esc(day.note || '')}</textarea>
      </section>
      <section id="change">
        <details class="cycleOptions" open>
          <summary>${icon('refresh')}${t('Cycle change')}<small></small>${icon('right')}</summary>
          ${changeField(day.context)}
        </details>
      </section>
      <p class="emptyEntryHint" role="status" hidden>${t('To delete this entry, go to All topics and choose Delete entry.')}</p>
      <div class="nextTopics" hidden>
        <h4>${t('Other topics')}</h4>
        <div role="group" aria-label="${t('Other topics')}"></div>
      </div>
      ${state.data.days[date] ? btn('delete',icon('trash')+t('Delete entry'),'danger',`value="${date}"`) : ''}
    </div></div>`;
}

function updateLabel(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function updateSaveButton(form) {
  const simple=form.classList.contains('simpleEntry');
  const validEdit=form.classList.contains('hasEdits') && form.canSaveAnswers;
  form.querySelector('.end .primary').disabled=form.entryDate>form.calendarState.today || (simple && !validEdit);
}

const answeredTopic=(draft,id)=>id==='notes' ? !!(draft.note || draft.context) : draft[id]!=null;

// Notes and cycle changes share one tile but are independent changes in Review.
export function topicSummary(id,draft,changes) {
  const edited = id==='notes' ? changes.includes('note') || changes.includes('context') : changes.includes(id);
  const filled = answeredTopic(draft,id);
  const value = draft[id];
  const total = Array.isArray(value) ? value.length : 0;
  let text='';
  if (!filled) text=edited ? t('Cleared') : '';
  else if (id==='notes') text=t(draft.note && draft.context ? 'Note and change' : draft.note ? 'Note included' : 'Cycle change');
  else if (id==='pain') text=number(value)+' / '+number(10);
  else if (Array.isArray(value)) {
    if (!total) text=t(id==='impact'?'No disruption':'No symptoms');
    else if (id==='impact') text=isFa() ? number(total)+' فعالیت' : total+(total===1?' activity':' activities');
    else text=isFa() ? number(total)+' علامت' : total+(total===1?' symptom':' symptoms');
  } else text=t(value);
  return {filled,edited,total,text};
}

function updatePickerHeading(form,changes) {
  const title=form.querySelector('.pickTitle');
  const n=changes.length;
  const text=!n ? t('What would you like to log?') :
    isFa() ? number(n)+' تغییر ذخیره‌نشده' : n+(n===1?' unsaved change':' unsaved changes');
  updateLabel(title,text);
}

function updateTopic(form,draft) {
  const id=form.simpleSection || form.guideStep;
  form.querySelector('.emptyEntryHint').hidden=!id || !form.classList.contains('hasEdits') || form.canSaveAnswers;
  updateLabel(form.querySelector('.cycleOptions summary small'),t(draft.context?'Answered':'Optional'));
  const rest=form.querySelector('.nextTopics');
  const chosen=answeredTopic(draft,id);
  rest.hidden=!form.simpleSection || !chosen;
  if (!id) return;
  const history=form.querySelector('.topicHistory');
  history.hidden=!topicAnswers(form.calendarState.data.days,form.entryDate,id,form.initialEntry[id],draft[id]).length;
  history.disabled=form.entryDate>form.calendarState.today;
  const undo=form.querySelector('.topicUndo');
  const action=form.choiceHistory.get(id)?.action;
  undo.hidden=!action;
  if (action) {
    const label=t(action==='undo'?'Undo':'Redo');
    const title=t(groups.find(([key])=>key===id)[1]);
    undo.setAttribute('aria-label',label+' · '+title);
    if (undo.dataset.action!==action) {
      undo.dataset.action=action;
      undo.innerHTML=icon(action)+label;
    }
  }
  if (!chosen || form.guideStep) return;
  for (const link of rest.querySelectorAll('button')) {
    const answered=answeredTopic(draft,link.value);
    link.classList.toggle('answered',answered);
    if (answered) link.setAttribute('aria-description',t('Answered'));
    else link.removeAttribute('aria-description');
  }
}

export function updateEntry(form) {
  const draft = readEntry(form);
  const week = form.querySelector('.weekOpen');
  const changes = changedFields(form.initialEntry,draft);
  const changed = changes.length>0;
  updatePickerHeading(form,changes);
  form.classList.toggle('hasEdits',changed);
  form.canSaveAnswers=hasSavableAnswers(form.initialEntry,draft);
  updateSaveButton(form);
  trackChoices(form.choiceHistory,draft);
  form.querySelector('.topicFeedback').textContent='';
  updateTopic(form,draft);
  if (changed) week.setAttribute('aria-describedby','weekBlocked');
  else {
    week.removeAttribute('aria-describedby');
    form.querySelector('.weekBlocked').hidden=true;
  }
  week.title = t(changed ? 'Finish this entry before logging several days.' : 'Mood, pain, symptoms and daily impact');
  if (form.moveOrigin && !canUndoMove(form,draft)) {
    delete form.moveOrigin;
    form.querySelector('.moveNotice')?.remove();
  }
  const count = groups.filter(([id])=>answeredTopic(draft,id)).length;
  const text = isFa() ? number(count) + ' بخش تکمیل شده' : count + (count === 1 ? ' section filled' : ' sections filled');
  const empty = form.canSaveAnswers ? t('Remove change') : t('Add any detail');
  updateLabel(form.querySelector('.entryCount'), count ? text : empty);
  for (const [id] of groups) {
    const link = form.querySelector(`[data-do=entryJump][value=${id}]`);
    const {filled,edited,total,text}=topicSummary(id,draft,changes);
    link.classList.toggle('filled',filled);
    link.classList.toggle('edited',edited);
    if (id==='notes' && form.classList.contains('simpleEntry'))
      updateLabel(link.querySelector('span'),t(filled || edited ? 'Notes':'Notes and cycle changes'));
    updateLabel(link.querySelector('small'),text);
    if (edited || filled) link.setAttribute('aria-description',t(edited?'Unsaved changes':'Saved'));
    else link.removeAttribute('aria-description');
    const badge = link.querySelector('i');
    if (total) badge.dataset.count = number(total);
    else delete badge.dataset.count;
  }
  refreshSymptoms(form);
  updateLabel(form.querySelector('.painValue'),draft.pain == null ? '' : number(draft.pain) + ' / ' + number(10));
  updateLabel(form.querySelector('.noteLength'),number(form.elements.note.value.length) + ' / ' + number(3000));
  if (form.guideStep) updateProgress(form,draft);
  else if (form.simpleSection) updateAdvance(form,draft);
}

// Keep a single set of controls for both layouts. Hidden answers remain in
// the same draft, including explicitly recorded zero and empty lists.
function updateProgress(form,draft) {
  const step = form.guideStep;
  updateAdvance(form,draft);
  const answered = answeredTopic(draft,step);
  updateLabel(form.querySelector('.guideProgress small'),t(answered ? 'Answered' : 'Optional'));
  updateLabel(form.querySelector('.guideNext span'),t(answered ? 'Next' : 'Skip'));
}

function setHeadings(form,questions) {
  for (const [key,,,question] of groups) {
    const title=form.querySelector('#heading-'+key);
    title.dataset.original ??= title.textContent;
    title.textContent=questions ? t(question) : title.dataset.original;
  }
}

function showTopicHistory(form,step) {
  if (step) illustrate(form,step);
  paintReadings(form);
  const advance = form.querySelector('.advanceDay');
  if (step) form.querySelector('#'+step).append(advance);
  else advance.hidden = true;
}

function showStep(form,id,focus = true) {
  const step = id === 'change' ? 'notes' : id;
  const index = groups.findIndex(([key])=>key === step);
  const last = index === groups.length - 1;
  form.guideStep = step;
  form.querySelector('.cycleOptions').open=true;
  form.classList.toggle('guided',!!step);
  showTopicHistory(form,step);
  for (const mode of form.querySelectorAll('.entryModes button')) {
    if (mode.value === (step ? 'steps' : 'all')) mode.setAttribute('aria-current','true');
    else mode.removeAttribute('aria-current');
  }
  setHeadings(form,!!step);
  for (const [key] of groups) {
    const section = form.querySelector('#'+key);
    section.hidden = !!step && step !== key;
  }
  form.querySelector('#change').hidden = !!step && !last;
  const remove = form.querySelector('[data-do=delete]');
  if (remove) remove.hidden = !!step && !last;
  const progress = form.querySelector('.guideProgress');
  const actions = form.querySelector('.topicBar');
  if (step) progress.append(actions);
  else form.querySelector('.pickTitle').after(actions);
  const bulk=form.querySelector('.pastOpen span');
  if (bulk) updateLabel(bulk,t(step?'Fill blanks':'Use past answers'));
  progress.hidden = !step;
  form.querySelector('.end [data-do=close]').hidden = index > 0;
  form.querySelector('.guideBack').hidden = index <= 0;
  form.querySelector('.guideNext').hidden = !step || last;
  form.querySelector('.end .primary').hidden = !!step && !last;
  if (!step) return;
  progress.querySelector('span').textContent = isFa() ? `مرحلهٔ ${number(index+1)} از ${number(groups.length)}` :
    `Step ${index+1} of ${groups.length}`;
  progress.querySelector('i').innerHTML = groups.map((_,n)=>n <= index ? '<b class="reached"></b>' : '<b></b>').join('');
  highlight(form,step);
  const draft=readEntry(form);
  updateProgress(form,draft);
  updateTopic(form,draft);
  form.querySelector('.entryContent').scrollTop = 0;
  if (!focus) return;
  const target = id === 'change' ? form.elements.context : form.querySelector('#heading-'+step);
  target.focus({preventScroll:true});
  const body = form.querySelector('.body');
  if (matchMedia('(max-width:780px)').matches) {
    // Keep the controls in place across short and long steps. On a
    // short screen the date remains available from the heading.
    const top = form.querySelector('.entryFields').getBoundingClientRect().top - body.getBoundingClientRect().top;
    body.scrollTop = step === 'symptoms' || body.clientHeight < 610 || form.classList.contains('monthOpen') ? body.scrollTop + top : 0;
  }
  if (id === 'change') target.scrollIntoView({block:'nearest'});
}

function highlight(form,id) {
  if (id === 'change') id = 'notes';
  for (const link of form.querySelectorAll('[data-do=entryJump]')) {
    if (link.value === id) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}

// Change DOM order as well as visual order for keyboard and screen reader users.
// The guided sequence and the saved answers are independent of this preference.
function orderTopics(form,simple) {
  const chosen=form.calendarState.data.todayTopics;
  if (!chosen?.length) return;
  const keys=groups.map(([id])=>id);
  const order=simple ? [...chosen,...keys.filter(key=>!chosen.includes(key))] : keys;
  const nav=form.querySelector('.entryNav');
  for (const id of order) nav.append(nav.querySelector('[value="'+id+'"]'));
}

// Simple, full and guided views share the same inputs and the same draft.
// Only an explicit change of view updates the device preference.
function simpleSection(form,id,focus=true) {
  const section=id==='change'?'notes':id;
  if (!form.classList.contains('simpleEntry')) orderTopics(form,true);
  form.classList.add('simpleEntry');
  form.classList.toggle('picking',!section);
  form.simpleSection=section;
  if (section==='notes') form.querySelector('.cycleOptions').open=id==='change' || !!form.elements.context.value;
  setHeadings(form,true);
  form.querySelector('.topicFeedback').textContent='';
  form.querySelector('.nextTopics > div').innerHTML=section ?
    groups.filter(([key])=>key!==section).map(([key,label,art])=>
      btn('entryJump',icon(art)+t(label)+icon('check'),'',`value="${key}" aria-controls="${key}"`)).join('') : '';
  const draft=readEntry(form);
  showTopicHistory(form,section);
  updateAdvance(form,draft);
  updateTopic(form,draft);
  updateSaveButton(form);
  const nav=form.querySelector('.entryNav');
  const notes=nav.querySelector('[value=notes]');
  updateLabel(notes.querySelector('span'),t(notes.matches('.filled,.edited')?'Notes':'Notes and cycle changes'));
  // Keep the keyboard sequence aligned with the visual order. Bulk tools
  // follow the six topics in Simple and stay by the date in the other views.
  const tools=form.querySelector('.entryShortcuts');
  const modes=form.querySelector('.entryModes');
  if (nav.nextElementSibling!==tools) nav.after(tools,form.querySelector('.weekBlocked'),modes);
  for (const mode of form.querySelectorAll('.entryModes button')) {
    if (mode.value==='simple') mode.setAttribute('aria-current','true');
    else mode.removeAttribute('aria-current');
  }
  for (const item of form.querySelectorAll('.entryContent section'))
    item.hidden=item.id!==section && !(section==='notes' && item.id==='change');
  const remove=form.querySelector('[data-do=delete]');
  if (remove) remove.hidden=!!section;
  highlight(form,section);
  const fields=form.querySelector('.entryFields');
  fields.classList.remove('focusQuestion');
  fields.scrollTop=0;
  form.querySelector('.entryContent').scrollTop=0;
  if (!focus) return;
  const target=!section ? form.querySelector('.pickTitle') : id==='change'?form.elements.context :
    id==='notes'?form.elements.note:form.querySelector('#heading-'+section);
  target.focus({preventScroll:true});
  const body=form.querySelector('.body');
  body.scrollTop=0;
  if (section && matchMedia('(max-width:780px)').matches) {
    if (form.classList.contains('monthOpen') || body.clientHeight<600 || ['symptoms','notes'].includes(section)) {
      fields.classList.add('focusQuestion');
      body.scrollTop=fields.getBoundingClientRect().top-body.getBoundingClientRect().top;
    }
  }
  if (id==='change') target.scrollIntoView({block:'nearest'});
}

export function jumpEntry(form,id) {
  if (form.classList.contains('simpleEntry')) return simpleSection(form,id);
  if (form.guideStep) {
    showStep(form,id);
    if (id === 'notes') form.elements.note.focus();
    return;
  }
  const section = form.querySelector('#'+id);
  const destination = section.querySelector('textarea, h3, select');
  (id === 'notes' ? form.elements.note : destination).focus({preventScroll:true});
  section.scrollIntoView({block:'start'});
  highlight(form,id);
}

// Keep browsing separate from editing. Only activating a date requests a switch.
function renderWeek(form,state,days,cursor) {
  const bar = form.querySelector('.entryWeekNav');
  const strip = form.querySelector('.entryStrip');
  bar.querySelector('[value="-1"]').disabled = days[0] <= minimum;
  bar.querySelector('[value="1"]').disabled = days[6] >= state.today;
  bar.querySelector('div > bdi').textContent = datedRange(days[0],days[6]);
  bar.querySelector('.weekReturn').hidden = days.includes(form.entryDate) || form.entryDate > state.today;
  strip.innerHTML = days.map(day=>dateKey(day,state,form.entryDate,cursor,true)).join('');
  if (form.guideStep || form.simpleSection) paintReadings(form,strip);
}

function renderMonth(form,state,cursor) {
  form.cursor = cursor;
  form.monthObserver?.disconnect();
  delete form.monthObserver;
  const calendar = form.querySelector('#entryMonth');
  calendar.innerHTML = dateGrid(state,form.entryDate,cursor);
  localize(calendar);
  if (form.guideStep || form.simpleSection) paintReadings(form,calendar);
  return calendar;
}

function browse(form, state, cursor, focus) {
  if (cursor > state.today) cursor = state.today;
  const calendar = renderMonth(form,state,cursor);
  renderWeek(form,state,nearbyDays(cursor,state.today),cursor);
  if (focus === false) return;
  const target = focus && calendar.querySelector(focus);
  (target && !target.disabled ? target : calendar.querySelector('[tabindex="0"]')).focus();
}

function browseWeek(form,state,dir,focusDate) {
  const strip = form.querySelector('.entryStrip');
  const center = dir ? add(strip.children[3].value,dir*7) : form.entryDate;
  const days = nearbyDays(center,state.today);
  const cursor = focusDate || (days.includes(form.entryDate) ? form.entryDate : days[3]);
  renderWeek(form,state,days,cursor);
  syncMonth(form,state,cursor);
  if (focusDate || !dir || form.querySelector(`.entryWeekNav [value="${dir}"]`).disabled)
    strip.querySelector('[tabindex="0"]').focus({preventScroll:true});
}

function syncMonth(form,state,cursor) {
  // Keep the wider layout in sync if the device rotates.
  if (!form.querySelector('#entryMonth').firstElementChild) {
    form.cursor = cursor;
    return;
  }
  if (firstOfMonth(cursor) !== firstOfMonth(form.cursor)) renderMonth(form,state,cursor);
  else {
    form.cursor = cursor;
    const calendar = form.querySelector('#entryMonth');
    calendar.querySelector('[tabindex="0"]').tabIndex = -1;
    calendar.querySelector(`.entryDay[value="${cursor}"]`).tabIndex = 0;
  }
}

function pageMonth(form,state,dir,swipe = false) {
  const cursor = moveDate(form.cursor,dir > 0 ? 'PageDown' : 'PageUp',
    state.today,firstWeekday(state.data),persian());
  if (cursor !== form.cursor)
    browse(form,state,cursor,swipe ? false : `[data-do=entryStep][value="${dir}"]`);
}

export function entryAction(button, state) {
  const form = button.form;
  const action = button.dataset.do;
  if (action==='reverseChoice') {
    const field=form.simpleSection || form.guideStep;
    const next=reverseChoice(form.choiceHistory,field);
    if (!next) return;
    setAnswer(form,field,next.value);
    updateEntry(form);
    form.querySelector('.topicFeedback').textContent=t(next.action==='redo'?'Change undone':'Change redone');
    return;
  }
  if (action === 'entryMode') {
    if (button.hasAttribute('aria-current')) return;
    if (button.value==='topics') return simpleSection(form);
    try { localStorage.setItem(entryViewKey,button.value); } catch { /* Keep this view for the open editor. */ }
    const step = form.guideStep || form.querySelector('.entryNav [aria-current]')?.value || 'flow';
    if (form.classList.contains('simpleEntry')) {
      orderTopics(form,false);
      form.querySelector('.entryNav [value=notes] span').textContent=t('Notes');
      form.querySelector('.entryWhen').append(form.querySelector('.entryShortcuts'),form.querySelector('.weekBlocked'));
      form.querySelector('.entryNav').before(form.querySelector('.entryModes'));
      form.simpleSection=undefined;
      form.querySelector('.entryFields').scrollTop=0;
      form.querySelector('.body').scrollTop=0;
    }
    form.classList.remove('simpleEntry','picking');
    updateSaveButton(form);
    if (button.value === 'steps') return showStep(form,step);
    showStep(form,null);
    if (button.value==='simple') return simpleSection(form);
    illustrateAll(form);
    if (step === 'flow') {
      form.querySelector('.entryContent').scrollTop = 0;
      return;
    }
    return jumpEntry(form,step);
  }
  if (action === 'guideMove') {
    const index = groups.findIndex(([id])=>id === form.guideStep);
    const target = groups[index+Number(button.value)];
    if (index >= 0 && target) showStep(form,target[0]);
    return;
  }
  if (action === 'entryJump') return jumpEntry(form,button.value);
  if (action === 'symptomScope') {
    setSymptomScope(form,button.value);
    return revealSymptoms(form,'.symptomScopes');
  }
  if (action === 'symptomBatch') {
    const scope=form.symptomScope;
    const current=readEntry(form).symptoms;
    if (button.value==='undo') {
      if (form.symptomBatch?.history!==form.choiceHistory.get('symptoms')) return;
      const next=reverseChoice(form.choiceHistory,'symptoms');
      if (!next) return;
      delete form.symptomBatch;
      setAnswer(form,'symptoms',next.value);
    } else {
      const repeat=scope==='recent' && repeatableSymptoms(form.calendarState.data.days,form.entryDate,current);
      if (button.value==='add' && repeat) {
        setAnswer(form,'symptoms',[...(current || []),...repeat.missing]);
      } else if (button.value==='clear' && scope==='selected' && current?.length) {
        setAnswer(form,'symptoms',undefined);
      } else return;
      trackChoices(form.choiceHistory,readEntry(form));
      form.symptomBatch={scope,source:repeat?.source,history:form.choiceHistory.get('symptoms')};
    }
    updateEntry(form);
    button.focus({preventScroll:true});
    return revealSymptoms(form,'.symptomScopes');
  }
  if (action === 'removeSymptom') {
    const target = form.querySelectorAll('[name=symptoms]')[Number(button.dataset.index)];
    target.setAttribute('aria-pressed','false');
    return updateEntry(form);
  }
  if (action === 'restoreSymptoms') {
    if (!form.replacedSymptoms) return;
    for (const target of form.querySelectorAll('[name=symptoms]'))
      target.setAttribute('aria-pressed',String(form.replacedSymptoms.includes(target.value)));
    const none = form.querySelector('[data-do=none]');
    none.setAttribute('aria-pressed','false');
    updateEntry(form);
    none.focus();
    return;
  }
  if (action === 'clearSymptomSearch') {
    setSymptomScope(form,'all');
    form.querySelector('.symptomScopes [value=all]').focus({preventScroll:true});
    return;
  }
  if (action === 'expandDates') {
    const expanded = form.classList.toggle('monthOpen');
    if (!expanded) closeDatePickers(form);
    if (expanded && !form.querySelector('#entryMonth').firstElementChild)
      renderMonth(form,form.calendarState,form.cursor);
    button.setAttribute('aria-expanded',String(expanded));
    button.querySelector('span').textContent = t(expanded ? 'Week' : 'Month');
    return;
  }
  if (action === 'entryReturn') return browse(form,state,form.entryDate);
  if (action === 'entryStep') return pageMonth(form,state,Number(button.value));
  if (action === 'entryWeek') return browseWeek(form,state,Number(button.value));
  if (action === 'weekReturn') return browseWeek(form,state,0);
  closeDatePickers(form);
  const input = form.elements.date;
  if (form.entryDate === button.value) {
    input.value = form.entryDate;
    if (form.classList.contains('monthOpen')) entryAction(form.querySelector('.expandDates'),state);
    return;
  }
  input.value = button.value;
  input.dispatchEvent(new Event('change',{bubbles:true}));
}

export function mountEntry(form, state, blocked, step) {
  form.choiceHistory=new Map();
  form.openedOn = state.today;
  form.calendarState = state;
  form.cursor = form.entryDate;
  // The phone layout starts with seven dates. Build the month only on
  // expansion or when a wider layout exposes it, even after a draft review.
  const month = form.querySelector('#entryMonth');
  if (!month.firstElementChild) {
    form.monthObserver = new ResizeObserver(() => {
      if (month.isConnected && !month.firstElementChild && month.getClientRects().length)
        renderMonth(form,form.calendarState,form.cursor);
    });
    form.monthObserver.observe(month);
  }
  listenDateSwipes(form,'.entryStrip,.entryGrid',blocked,(grid,dir)=>{
    const week = grid.classList.contains('entryStrip');
    const control = form.querySelector(`[data-do=${week?'entryWeek':'entryStep'}][value="${dir}"]`);
    if (control.disabled) return;
    if (week) browseWeek(form,state,dir);
    else pageMonth(form,state,dir,true);
  });
  const title = form.querySelector('#title');
  title.insertAdjacentHTML('afterend',`<a class="editingDate" href="#entryWhen" aria-label="${t('Jump to date')} · ${fmt(form.entryDate,'day')}">
    ${icon('Calendar')}<bdi>${fmt(form.entryDate,'day')}</bdi></a>`);
  form.querySelector('.editingDate').addEventListener('click',event=>{
    event.preventDefault();
    if (blocked()) return;
    if (!form.classList.contains('monthOpen') && matchMedia('(max-width:780px)').matches)
      entryAction(form.querySelector('.expandDates'), state);
    form.querySelector('.body').scrollTop = 0;
    form.querySelector('.entryWhen').scrollTop = 0;
    browse(form,state,form.entryDate);
  });
  form.querySelector('.end').insertAdjacentHTML('afterbegin',btn('checkEntry',
    `<span>${t('Review')}${icon('right')}</span><small class="entryCount" role="status"></small>`,
    'reviewEntryButton','aria-haspopup="dialog"'));
  form.querySelector('.end .primary').insertAdjacentHTML('beforebegin',
    btn('guideMove',icon('left')+t('Back'),'guideBack','value="-1" hidden')+
    btn('guideMove','<span></span>'+icon('right'),'guideNext','value="1" hidden'));
  const search = form.querySelector('.symptomSearch input');
  search.addEventListener('focus',()=>searchSymptoms(form));
  search.addEventListener('input',()=>searchSymptoms(form));
  form.addEventListener('input',event=>{ if (event.target !== search) updateEntry(form); });
  form.addEventListener('keydown',event=>{
    if (blocked() || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.target === search && event.key === 'Enter') {
      event.preventDefault();
      form.querySelector('[name=symptoms]:not([hidden])')?.focus();
      return;
    }
    if (event.target.matches('[name=symptoms]') && ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
      const visible=[...form.querySelectorAll('[name=symptoms]:not([hidden])')];
      const index=visible.indexOf(event.target);
      const horizontal=isFa() ? -1 : 1;
      const offset={ArrowRight:horizontal,ArrowLeft:-horizontal,ArrowUp:-2,ArrowDown:2};
      const next=event.key==='Home' ? 0 : event.key==='End' ? visible.length-1 : index+offset[event.key];
      event.preventDefault();
      visible[next]?.focus();
      return;
    }
    if (!event.target.matches('.entryDay')) return;
    const strip = event.target.closest('.entryStrip');
    const next = strip && event.key === 'Home' ? strip.firstElementChild.value :
      strip && event.key === 'End' ? strip.lastElementChild.value :
      moveDate(event.target.value,event.key,state.today,firstWeekday(state.data),persian());
    if (!next) return;
    event.preventDefault();
    if (strip) {
      if (event.key === 'PageUp' || event.key === 'PageDown') {
        renderWeek(form,state,nearbyDays(next,state.today),next);
        syncMonth(form,state,next);
        return strip.querySelector('[tabindex="0"]').focus();
      }
      const direction = next < strip.firstElementChild.value ? -1 : next > strip.lastElementChild.value ? 1 : 0;
      if (direction) return browseWeek(form,state,direction,next);
      event.target.tabIndex = -1;
      const target = strip.querySelector(`[value="${next}"]`);
      target.tabIndex = 0;
      syncMonth(form,state,next);
      target.focus();
      return;
    }
    browse(form,state,next);
  });
  const fields = form.querySelector('.entryContent');
  const body = form.querySelector('.body');
  const nav = form.querySelector('.entryNav');
  const sections = [...fields.querySelectorAll('section')];
  let scheduled = false;
  const track = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(()=>{
      scheduled = false;
      if (!form.isConnected || form.guideStep || form.classList.contains('simpleEntry')) return;
      const edge = nav.getBoundingClientRect().bottom + 45;
      const active = sections.filter(s=>s.getBoundingClientRect().top <= edge).at(-1);
      const scroller = getComputedStyle(fields).overflowY === 'auto' ? fields : body;
      const bottom = scroller.scrollTop > 0 && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 2;
      highlight(form,bottom ? 'notes' : active?.id || 'flow');
    });
  };
  fields.addEventListener('scroll',track,{passive:true});
  body.addEventListener('scroll',track,{passive:true});
  updateEntry(form);
  highlight(form,'flow');
  const mode=preferredView();
  if (step || mode==='steps') showStep(form,step || 'flow',false);
  else if (mode==='simple') simpleSection(form,null,false);
  else illustrateAll(form);
}
