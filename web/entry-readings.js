import { add, moods, flows } from './model.js';
import { fmt } from './dates.js';
import { number, t, isFa } from './language.js';
import { face, icon } from './icons.js';
import { changedFields } from './draft.js';

export function drop(flow, prefix = '') {
  // A consistent silhouette with a changing fill line, plus separate marks
  // for spotting and an unspecified period. Text remains visible throughout.
  const path = 'M18 3C15 9 7 15 7 23a11 11 0 0 0 22 0C29 15 21 9 18 3Z';
  const i = flows.indexOf(flow);
  const y = [0,26,21,15,7][i];
  const fill = ['','#f08494','#ed5979','#d2375c','#b32150'][i];
  const art = !i ? '<circle cx="11" cy="21" r="4" fill="#d55570"/><circle cx="22" cy="12" r="3" fill="#f3a1a1"/><circle cx="24" cy="26" r="5" fill="#eb788b"/>' :
    `<path d="${path}" stroke="#b12c51" stroke-width="1.7" fill="#ffebee" />
     ${flow === 'Period' ? '<path d="M13 24q.5 4 5 5" fill="none" stroke="#b12c51" stroke-width="2" stroke-linecap="round"/>' :
       `<clipPath id="${prefix}drop${i}"><path d="${path}"/></clipPath><path d="M5 ${y}q6-3 13 0t13 0v30H5Z" clip-path="url(#${prefix}drop${i})" fill="${fill}"/>`}`;
  return `<svg class="entryDrop" viewBox="0 0 36 38" aria-hidden="true">${art}</svg>`;
}

const captions = {
  flow:'Saved flow', mood:'Saved mood', pain:'Saved pain scores',
  symptoms:'Saved symptom counts', impact:'Activities disrupted', notes:'Saved notes',
};

// Summarize the saved journal only. Never return free text, individual symptoms,
// affected activity names or cycle changes, even for the accessible label.
export function dayReading(step, day, prefix) {
  const value = day?.[step === 'notes' ? 'note' : step];
  if (value == null) return {kind:'missing', label:t('Not recorded'), mark:'–'};
  if (step === 'notes') return {kind:'noted', label:t('Note included'), mark:icon('check')};
  if (step === 'flow') return {kind:'flow', label:t(value === 'Period' ? 'Unspecified flow' : value),
    mark:drop(value,prefix)};
  if (step === 'mood') return {kind:'mood', label:t(value), mark:face(moods.indexOf(value),prefix)};
  const score = step === 'pain' ? value : value.length;
  const label = step === 'pain' ? number(score)+' / '+number(10) :
    score ? number(score) : t(step === 'symptoms' ? 'No symptoms' : 'No disruption');
  const kind = !score ? 'zero' : step === 'pain' ? (score <= 3 ? 'low' : score <= 6 ? 'mid' : 'high') : step;
  return {kind, label, mark:number(score)};
}

export function paintReadings(form, surface = form) {
  const {calendarState:{today,data}} = form;
  let step = form.guideStep || form.simpleSection;
  // Keep the plain date picker for a new topic with no history nearby.
  // A change in whether history is shown affects both the week and month.
  if (form.simpleSection) {
    const field = step === 'notes' ? 'note' : step;
    const dates = form.querySelectorAll('.entryDay:not(:disabled)');
    if (![...dates].some(button=>data.days[button.value]?.[field]!=null)) step = null;
  }
  const wasShowing = form.classList.contains('hasReadings');
  if (!step && !wasShowing) return;
  if (wasShowing !== !!step) surface = form;
  form.classList.toggle('hasReadings',!!step);
  const key = form.querySelector('.readingKey');
  key.hidden = !step;
  if (step) key.querySelector('strong').textContent = t(captions[step]);
  for (const button of surface.querySelectorAll('.entryDay:not(:disabled)')) {
    if (!step) {
      if (button.baseLabel) button.setAttribute('aria-label',button.baseLabel);
      button.querySelector('.reading')?.remove();
      continue;
    }
    const date = button.value, strip = button.closest('.entryStrip');
    const {kind,label,mark} = dayReading(step,data.days[date],(strip ? 'week' : 'month')+date+'-');
    button.baseLabel ??= button.getAttribute('aria-label');
    const name = strip ? button.querySelector('small').textContent+' '+fmt(date,'number')+' · '+fmt(date,'month') : fmt(date,'full');
    button.setAttribute('aria-label',[name,date === today && t('Today'),
      date === form.entryDate && t('Editing'),t(captions[step]),label].filter(Boolean).join(' · '));
    let badge = button.querySelector('.reading');
    if (!badge) {
      badge = document.createElement('span');
      badge.setAttribute('aria-hidden','true');
      button.append(badge);
    }
    badge.className = 'reading';
    badge.dataset.kind = kind;
    if (kind === 'flow' || kind === 'mood' || kind === 'noted') {
      delete badge.dataset.score;
      badge.innerHTML = mark;
    } else {
      badge.replaceChildren();
      badge.dataset.score = mark;
    }
  }
}

// Only offer a single-answer save when that one visible question is the
// entire edit. Clearing an answer and changes to cycle context use Review.
export function advanceDate(step, date, today, original, draft) {
  if (!step || date >= today) return;
  const field = step === 'notes' ? 'note' : step;
  if (draft[field] == null) return;
  const changes = changedFields(original,draft);
  if (changes.length === 1 && changes[0] === field) return add(date,1);
}

export function updateAdvance(form,draft) {
  const button = form.querySelector('.advanceDay');
  const next = advanceDate(form.guideStep || form.simpleSection,form.entryDate,form.calendarState.today,form.initialEntry,draft);
  button.hidden = !next;
  if (!next || button.value === next) return;
  button.value = next;
  button.querySelector('span').textContent = isFa() ? `ذخیره و رفتن به ${fmt(next,'dated')}` :
    `Save & open ${fmt(next,'dated')}`;
}
