import { equal, fields } from './merge.js';
import { fmt } from './dates.js';
import { t } from './language.js';
import { icon } from './icons.js';
import { btn } from './controls.js';

const labels = {
  flow: 'Flow', mood: 'Mood', symptoms: 'Symptoms', impact: 'Daily impact',
  pain: 'Pain level', note: 'Notes', context: 'Cycle change',
};

// Use the same values for saving and reviewing. The date selects an editor,
// never a destination for copying the current day's answers.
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

export function changedFields(original, draft) {
  return fields.filter(field => !equal(original[field], draft[field]));
}

export function draftChanges(form) {
  return changedFields(form.initialEntry, readEntry(form));
}

// Only field identifiers cross into the review. The live form is held in
// memory while the user decides, never serialized into the preview or storage.
export function draftView(date, changes, destination, resumed = false) {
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
      ? `<p>${t('Save changes on the original date or discard them before opening another day.')}</p>
         <div class="draftTarget"><span>${t('Open next')}</span><bdi>${fmt(destination, 'day')}</bdi></div>`
      : `<p>${t('Save these changes before closing the entry?')}</p>`}
    <div class="draftActions">
      ${btn('saveDraft', t(action), 'primary')}
      ${btn('close', t('Keep editing'), 'secondary')}
      ${btn('discardDraft', t(discard), 'danger')}
    </div>`;
}
