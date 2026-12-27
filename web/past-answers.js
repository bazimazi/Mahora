import { add, valid, moods } from './model.js';
import { fmt, persian } from './dates.js';
import { t, number } from './language.js';
import { drop } from './entry-readings.js';
import { esc, btn } from './controls.js';
import { icon, face } from './icons.js';
import { readEntry, setAnswer, topicAnswers } from './draft.js';
import { answerText, sections } from './checkin.js';
import { updateEntry } from './entry.js';

// Only these observations can be offered. Never transfer journal text,
// cycle events or future fields by default.
const fields = ['flow','mood','pain','symptoms','impact'];
const labels = new Map(sections.map(([key,label,art])=>[key,{label,art}]));

// Unlike the multi-topic picker, this action compares complete answers to one
// question. The source date is the only value sent back by a choice button.
function offeredAnswers(editor) {
  const field=editor.simpleSection || editor.guideStep;
  const current=readEntry(editor)[field];
  const choices=topicAnswers(editor.calendarState.data.days,editor.entryDate,field,editor.initialEntry[field],current);
  return {field,current,choices};
}

export function topicHistoryView(editor) {
  const {field,current,choices}=offeredAnswers(editor);
  if (!choices.length) return '';
  const {label,art}=labels.get(field);
  const description=value=>esc(answerText(field,value));
  const row=({source,value,saved})=>{
    const symbol = field==='mood' ? face(moods.indexOf(value),'reuse'+source) :
      field==='flow' ? drop(value,'reuse'+source) : icon(saved?'undo':art);
    const date = saved ? t('Saved answer') : fmt(source,'day');
    return btn('useTopicAnswer',`<i>${symbol}</i><span><small>${date}</small>
      <strong>${description(value)}</strong></span><b>${t(saved?'Restore':'Use')}</b>`,
      'reuseAnswer'+(saved?' savedAnswer':''),`value="${source}"`);
  };
  const earlier=choices.filter(item=>!item.saved);
  return `<div class="reuseTarget"><div>${icon(art)}<strong>${t(label)}</strong>
      <bdi>${fmt(editor.entryDate,'dated')}</bdi></div>
      <small>${t('In this draft')}</small><strong>${description(current)}</strong></div>
    <p class="reuseHint">${t('Choose one answer for this draft. Nothing is saved yet.')}</p>
    ${choices[0].saved ? row(choices[0]) : ''}
    ${earlier.length ? `<h3>${t('Previous 7 days')}</h3>
      <div class="reuseList">${earlier.map(row).join('')}</div>` : ''}
    ${btn('close',t('Back to entry'),'secondary reuseBack')}`;
}

export function useTopicAnswer(editor,source) {
  const {field,choices}=offeredAnswers(editor);
  const answer=choices.find(item=>item.source===source);
  if (!answer || editor.entryDate>editor.calendarState.today) return false;
  setAnswer(editor,field,answer.value);
  updateEntry(editor);
  editor.querySelector('.topicFeedback').textContent=t('Draft updated')+' · '+answerText(field,answer.value);
  return true;
}

export function earlierDays(days, target) {
  const sources = [];
  for (let i=7; i>0; i--) {
    const date = add(target,-i);
    if (!valid(date)) continue;
    const day = days[date];
    const available = fields.some(field => day?.[field] != null);
    sources.push({date,available});
  }
  return sources;
}

// Each item has a stable key within this day. Empty lists and zero pain
// are recorded answers. An unanswered field never produces a choice.
export function pastChoices(day, draft, original = {}) {
  const choices = [];
  for (const field of fields) {
    const value = day?.[field];
    if (value == null) continue;
    const locked = draft[field] != null || original[field] != null;
    const values = Array.isArray(value) && value.length ? value : [value];
    values.forEach((v,i)=>choices.push({id:field+'-'+i,field,value:v,locked}));
  }
  return choices;
}

export function chosenAnswers(days, target, source, draft, original, ids) {
  const answers = {};
  if (!earlierDays(days,target).some(day=>day.available && day.date === source)) return answers;
  for (const {id,field,value,locked} of pastChoices(days[source],draft,original)) {
    if (locked || !ids.includes(id)) continue;
    if (field === 'symptoms' || field === 'impact') {
      answers[field] ??= [];
      if (!Array.isArray(value)) answers[field].push(value);
    } else answers[field] = value;
  }
  return answers;
}

export function offerPastAnswers(editor, days) {
  if (!earlierDays(days,editor.entryDate).some(day=>day.available)) return;
  const label = icon('clock') + '<span>' + t('Use past answers') + '</span>' + icon('right');
  editor.querySelector('.entryShortcuts').insertAdjacentHTML('beforeend',
    btn('pastAnswers',label,'pastOpen','aria-haspopup="dialog"'));
}

export function pastView(date) {
  return `<div class="pastTarget">
      <div class="pastSource"><small>${t('From')}</small><bdi aria-live="polite"></bdi></div>
      ${icon('arrow')}
      <div><small>${t('Adding to')}</small><bdi>${fmt(date,'dated')}</bdi></div>
    </div>
    <div>
      <div class="pastDays" role="group" aria-label="${t('Previous 7 days')}" dir="${persian() ? 'rtl' : 'ltr'}"></div>
      <small class="pastReset" hidden>${t('Changing the day clears your choices here.')}</small></div>
    <div><div class="pastTools"><strong>${t('What still applies?')}</strong>
      <button type="button" class="link pastAll" aria-controls="pastOptions" hidden></button></div>
      <div class="pastChoices" id="pastOptions"></div></div>
    <small>${t('Only blank sections can be filled. Notes and cycle changes stay on their original dates.')}</small>`;
}

function preview(field,value) {
  if (field==='flow') return drop(value,'past-');
  if (field==='mood') return face(moods.indexOf(value),'past-');
  return '';
}

function renderRows(choices) {
  let html = '';
  for (const field of fields) {
    const items = choices.filter(item=>item.field === field);
    if (!items.length) continue;
    const { label, art } = labels.get(field);
    const locked = items[0].locked;
    const heading = `<div class="pastLabel">${icon(art)}${t(label)}</div>`;
    const controls = locked ? `<small>${t('Already answered')}</small>` :
      items.map(item=>`<label class="pastItem">
        <input type="checkbox" name="pastChoice" value="${item.id}">
        ${preview(field,item.value)}<span>${esc(answerText(field,item.value))}</span>${icon('check')}</label>`).join('');
    html += `<div class="pastRow ${locked ? 'pastLocked' : ''}" data-topic="${field}" role="group" aria-label="${t(label)}">
      ${heading}<div>${controls}</div></div>`;
  }
  return html + (choices.every(item=>item.locked) ? `<p role="status">${t('No blank sections match this day.')}</p>` : '');
}

export function mountPastAnswers(form, editor, days, blocked) {
  form.editor = editor;
  const sources = earlierDays(days,editor.entryDate);
  const draft = readEntry(editor);
  const options = date=>pastChoices(days[date],draft,editor.initialEntry);
  const available = sources.filter(day=>day.available);
  const initial = available.filter(day=>options(day.date).some(item=>!item.locked)).at(-1) || available.at(-1);
  const $ = selector=>form.querySelector(selector);
  $('.pastDays').innerHTML = sources.map(({date,available})=>
    `<button type="button" value="${date}" aria-label="${esc(fmt(date,'weekday')+' '+fmt(date,'number')+' · '+fmt(date,'month'))}" ${available ? '' : 'disabled'}>
      <small>${fmt(date,'weekday')}</small> <b>${fmt(date,'number')}</b><i></i></button>`).join('');
  $('.end').insertAdjacentHTML('afterbegin','<span class="pastCount" role="status"></span>');
  $('.pastReset').hidden = available.length < 2;
  const all = $('.pastAll');
  const inputs = ()=>[...form.querySelectorAll('[name=pastChoice]')];
  function count() {
    const choices = inputs();
    const n = choices.filter(item=>item.checked).length;
    all.hidden = choices.length < 2;
    all.textContent = n===choices.length ? t('Clear selection') : t('Select all')+' ('+number(choices.length)+')';
    $('.pastCount').textContent = t('Selected') + ' · ' + number(n);
    $('.end .primary').disabled = !n || form.future;
  }
  all.addEventListener('click',()=>{
    if (blocked()) return;
    const choices = inputs();
    const select = choices.some(item=>!item.checked);
    for (const item of choices) item.checked = select;
    count();
  });
  function change(date) {
    if (date === form.pastDate) return;
    form.pastDate = date;
    $('.pastSource bdi').textContent = fmt(date,'dated');
    for (const button of form.querySelectorAll('.pastDays button'))
      button.setAttribute('aria-pressed',String(date === button.value));
    $('.pastChoices').innerHTML = renderRows(options(date));
    count();
  }
  $('.pastDays').addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (button && !button.disabled && !blocked()) change(button.value);
  });
  form.addEventListener('change',count);
  change(initial.date);
  $('.pastDays [aria-pressed=true]').focus({preventScroll:true});
}

export function applyPastAnswers(form, days) {
  const {editor,pastDate} = form;
  const ids = new FormData(form).getAll('pastChoice');
  const answers = chosenAnswers(days,editor.entryDate,pastDate,readEntry(editor),editor.initialEntry,ids);
  if (!Object.keys(answers).length) return false;
  for (const [field,value] of Object.entries(answers)) setAnswer(editor,field,value);
  updateEntry(editor);
  return true;
}
