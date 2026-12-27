import { equal, fields } from './merge.js';
import { add, valid } from './model.js';
import { fmt } from './dates.js';
import { t } from './language.js';
import { icon } from './icons.js';
import { btn } from './controls.js';

const labels = {
  flow: 'Flow', mood: 'Mood', symptoms: 'Symptoms', impact: 'Daily impact',
  pain: 'Pain level', note: 'Notes', context: 'Cycle change',
};

// Use the same values for saving and reviewing. Selecting a date alone
// never carries answers to another day.
export function readEntry(form) {
  const values = { context: form.elements.context.value || undefined,
    note: form.elements.note.value.trim() || undefined };
  for (const button of form.querySelectorAll('[aria-pressed=true]')) {
    if (button.dataset.do === 'none') values.symptoms = [];
    else if (button.dataset.do === 'unaffected') values.impact = [];
    else if (button.matches('.mood')) values.mood = button.value;
    else if (button.name === 'pain') values.pain = Number(button.value);
    else if (button.name === 'symptoms' || button.name === 'impact')
      (values[button.name] ??= []).push(button.value);
    else if (button.name === 'flow') values.flow = button.value;
  }
  return values;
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

export function changedFields(original, draft) {
  return fields.filter(field => !equal(original[field], draft[field]));
}

export function hasSavableAnswers(original,draft) {
  return Object.values(draft).some(value=>value!=null) ||
    (original.context!=null && Object.values(original).filter(value=>value!=null).length===1);
}

// Each editor owns one reversible change per structured topic. Never copy
// free text or cycle context into this history, including on draft recovery.
const reversible=['flow','mood','pain','symptoms','impact'];
// Read just one structured field. A changed saved answer takes precedence
// over equivalent earlier days, then each distinct answer appears once.
export function topicAnswers(days,date,field,original,current) {
  const choices=[];
  if (!reversible.includes(field) || !valid(date)) return choices;
  for (let offset=0;offset<=7;offset++) {
    const source=offset ? add(date,-offset) : date;
    if (!valid(source)) break;
    const value=offset ? days[source]?.[field] : original;
    if (value==null || equal(value,current) || choices.some(item=>equal(item.value,value))) continue;
    choices.push({source,value,saved:offset===0});
  }
  return choices;
}

export function trackChoices(history,draft) {
  for (const field of reversible) {
    const last=history.get(field);
    const value=draft[field];
    if (last && equal(last.value,value)) continue;
    history.set(field,last ? {value,previous:last.value,action:'undo'} : {value});
  }
}

export function reverseChoice(history,field) {
  const last=history.get(field);
  if (!last?.action) return;
  const next={value:last.previous,previous:last.value,action:last.action==='undo'?'redo':'undo'};
  history.set(field,next);
  return next;
}

export function draftChanges(form) {
  return changedFields(form.initialEntry, readEntry(form));
}

export function canUndoMove(editor, draft = readEntry(editor)) {
  const origin = editor.moveOrigin;
  return !!origin && origin.note === editor.elements.note.value &&
    !changedFields(origin.answers,draft).length;
}

// A correction is all or nothing. Saved answers on either date, cleared
// fields and changes to the cycle timeline never travel with a draft.
export function movePlan(original, draft, target = {}) {
  const changed = changedFields(original,draft);
  if (!changed.length || changed.includes('context') ||
      changed.some(field=>original[field] != null || draft[field] == null)) return;
  const conflicts = changed.filter(field=>target[field] != null);
  if (conflicts.length) return {conflicts};
  return {answers:Object.fromEntries(changed.map(field=>[field,draft[field]]))};
}

function destinationView(destination,conflicts) {
  const date = `<bdi>${fmt(destination,'day')}</bdi>`;
  const target = `<div class="draftTarget"><span>${t('Open next')}</span>${date}</div>`;
  if (!conflicts) return `<p>${t('Save changes on the original date or discard them before opening another day.')}</p>${target}`;
  if (conflicts.length) return `${target}<p class="moveConflict">${t('This draft can’t move because the other day already has answers for these sections.')}
    <strong>${conflicts.map(field=>t(labels[field])).join(' · ')}</strong></p>`;
  return `<div class="moveCard">
    <div class="draftTarget">${icon('Calendar')}<div><small>${t('Selected date')}</small>${date}</div></div>
    ${btn('moveDraft',icon('arrow')+t('Move draft here'),'moveDraft','aria-describedby="moveHint"')}
    <small id="moveHint">${t('Only the new answers above will move. Nothing is saved yet.')}</small>
  </div>`;
}

// Only field identifiers cross into the review. The live form is held in
// memory while the user decides, never serialized into the preview or storage.
export function draftView(date, changes, destination, resumed = false, conflicts) {
  const action = destination ? 'Save and switch dates' : 'Save entry';
  const discard = destination ? 'Discard and switch dates' : 'Discard changes';
  const heading = `<div class="draftHeading"><span>${icon(resumed ? 'lock' : 'pen')}</span><div>
    <small>${t('Editing')}</small><h3>${fmt(date, 'day')}</h3></div></div>
    <ul class="draftFields" aria-label="${t('Changed fields')}">${changes
      .map(field => `<li>${t(labels[field])}</li>`).join('')}</ul>`;
  if (resumed) return `${heading}
    <p>${t('These changes are still a draft. Resume editing to review them before saving.')}</p>
    <div class="draftActions">
      ${btn('close',t('Resume editing'),'primary')}
      ${btn('discardDraft',t('Discard changes'),'danger')}
    </div>`;
  return `${heading}
    ${destination
      ? destinationView(destination,conflicts)
      : `<p>${t('Save these changes before closing the entry?')}</p>`}
    <div class="draftActions">
      ${btn('saveDraft', conflicts ? t('Save on')+' <bdi>'+fmt(date,'dated')+'</bdi> '+t('and switch dates') : t(action), 'primary')}
      ${btn('close', t('Keep editing'), 'secondary')}
      ${btn('discardDraft', t(discard), 'danger')}
    </div>`;
}
