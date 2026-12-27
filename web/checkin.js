import { add, moods } from './model.js';
import { fmt } from './dates.js';
import { t, number, isFa } from './language.js';
import { esc, btn } from './controls.js';
import { icon, face } from './icons.js';
import { readEntry, changedFields } from './draft.js';
import { updateEntry } from './entry.js';

// This is the optional, explicitly opened review. The generic dismissal
// prompt in draft.js only identifies changed fields, never their answers.
export const sections = [
  ['flow', 'Flow', 'drop'], ['mood', 'Mood', 'heart'], ['pain', 'Pain level', 'pulse'],
  ['symptoms', 'Symptoms', 'leaf'], ['impact', 'Daily impact', 'Insights'],
  ['note', 'Notes', 'Journal'], ['context', 'Cycle change', 'refresh'],
];

export function answerText(field, value) {
  if (value == null) return t('Not recorded');
  if (field === 'note') return t('Note included');
  if (field === 'pain') return number(value) + ' / ' + number(10);
  if (field === 'flow' && value === 'Period') return t('Unspecified flow');
  if (Array.isArray(value)) {
    if (!value.length) return t(field === 'impact' ? 'No disruption' : 'No symptoms');
    return value.map(t).join(isFa() ? '، ' : ', ');
  }
  return t(value);
}

function answerRow([field, label, art], value, change, canRedo) {
  const jump = field === 'note' ? 'notes' : field === 'context' ? 'change' : field;
  const symbol = field === 'mood' && value ? face(moods.indexOf(value),'checkin') : icon(art);
  const badge = change ? t(change) : canRedo ? t('Restored') : '';
  const row = `<i>${symbol}</i><span><small>${t(label)}${badge ? `<b>${badge}</b>` : ''}</small>
    <strong>${esc(answerText(field,value))}</strong></span>${icon('right')}`;
  const action = t(canRedo ? 'Redo' : 'Undo') + ' · ' + t(label);
  // A note is edited in the original textarea. No copy of it belongs in
  // review markup, a title, an accessible name or a per-field redo record.
  return `<div class="answerRow${value == null ? ' emptyAnswer' : ''}">
    ${btn('editAnswer',row,'answerLink',`value="${jump}"`)}
    ${field !== 'note' && (change || canRedo) ? btn('restoreAnswer',icon(canRedo ? 'redo' : 'undo'),
      'answerUndo',`value="${field}" aria-label="${action}" title="${action}"`) : ''}
  </div>`;
}

export function checkinRows(original, draft, redo) {
  const changes = changedFields(original,draft);
  return sections.map(section => {
    const field = section[0];
    const change = !changes.includes(field) ? '' : draft[field] == null ? 'Removed' :
      original[field] == null ? 'Added' : 'Changed';
    return answerRow(section,draft[field],change,redo.has(field));
  }).join('');
}

function nextOption(date, today, data) {
  const next = date < today ? add(date,1) : null;
  const title = next && (isFa() ? `پس از ذخیره، ${fmt(next,'dated')} را باز کن` : `Open ${fmt(next,'dated')} after saving`);
  return next ? `<label class="nextCheckin"><input type="checkbox" name="continueEntry" value="${next}">
      <span>${title}<small>${t(data.days[next] ? 'The next day has an entry. Its answers stay separate.' : 'No answers will be copied to the next day.')}</small></span></label>` : '';
}

export function checkinView(date, today, data) {
  return `<div class="checkinDate">${icon('Calendar')}<h3>${fmt(date,'full')}</h3></div>
    <div class="checkinRows"></div>
    <small class="checkinStatus" role="status"></small>
    ${nextOption(date,today,data)}`;
}

export function updateReviewDay(form,today,data) {
  const date = form.editor.entryDate;
  const next = form.querySelector('.nextCheckin');
  if (date >= today) next?.remove();
  else if (!next) form.querySelector('.end').insertAdjacentHTML('afterbegin',nextOption(date,today,data));
  form.querySelector('.end .primary').disabled = date > today || !form.canSave;
}

function refreshReview(form, feedback) {
  const {editor, redoFields} = form;
  const draft = readEntry(editor);
  const pause = form.querySelector('.pauseEntry');
  if (pause) pause.hidden = !changedFields(editor.initialEntry,draft).length;
  const hasAnswers = Object.values(draft).some(value => value != null);
  const canSave = hasAnswers || (editor.initialEntry.context &&
    Object.values(editor.initialEntry).filter(value=>value != null).length === 1);
  form.querySelector('.checkinRows').innerHTML = checkinRows(editor.initialEntry,draft,redoFields);
  form.querySelector('.checkinStatus').textContent = canSave ? feedback || t('Select any row to edit it.')
    : t('Add a detail to save, or delete an existing entry.');
  form.canSave = canSave;
  form.querySelector('.end .primary').disabled = !canSave || editor.entryDate > editor.calendarState.today;
}

export function mountCheckin(form, editor) {
  form.editor = editor;
  form.redoFields = new Map();
  form.querySelector('.end .secondary').textContent = t('Keep editing');
  const next = form.querySelector('.nextCheckin');
  if (next) form.querySelector('.end').prepend(next);
  refreshReview(form);
  form.querySelector('.answerLink').focus({preventScroll:true});
}

export function setAnswer(editor, field, value) {
  if (field === 'context') {
    editor.elements.context.value = value || '';
    return;
  }
  const selector = field === 'mood' ? '.mood' : `[name="${field}"]`;
  for (const control of editor.querySelectorAll(selector)) {
    const on = Array.isArray(value) ? value.includes(control.value) :
      value != null && control.value === String(value);
    control.setAttribute('aria-pressed',String(on));
  }
  if (field === 'symptoms' || field === 'impact') {
    const none = editor.querySelector(field === 'symptoms' ? '[data-do=none]' : '[data-do=unaffected]');
    none.setAttribute('aria-pressed',String(value?.length === 0));
  }
}

export function restoreAnswer(form, field) {
  const section = sections.find(([key])=>key === field);
  if (!section || field === 'note') return;
  const {editor, redoFields} = form;
  const reapply = redoFields.has(field);
  const value = reapply ? redoFields.get(field) : editor.initialEntry[field];
  if (reapply) redoFields.delete(field);
  else redoFields.set(field,readEntry(editor)[field]);
  setAnswer(editor,field,value);
  updateEntry(editor);
  refreshReview(form,t(section[1]) + ' · ' + answerText(field,value));
  const target = form.querySelector(`[data-do=restoreAnswer][value="${field}"]`);
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'nearest'});
}
