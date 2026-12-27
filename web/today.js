import { moods } from './model.js';
import { btn, esc } from './controls.js';
import { icon, face } from './icons.js';
import { t, number, isFa } from './language.js';

function moodRow(mood) {
  return `<div class="moods">${moods.map((m,i) =>
    btn('mood', face(i) + t(m), 'mood', `value="${m}" aria-pressed="${m === mood}"`)).join('')}</div>`;
}

function moodPicker(mood) {
  if (!mood) return `<h2>How are you feeling?</h2>${moodRow()}`;
  return `<details class="savedMood">
    <summary>${face(moods.indexOf(mood),'saved')}
      <span><small>Mood</small><strong>${t(mood)}</strong></span>
      <span class="changeMood">Change mood</span>${icon('right')}
    </summary>
    ${moodRow(mood)}
    <small>Choose the same mood again to clear it.</small>
  </details>`;
}

function symptomLabel(value) {
  if (value == null) return t('Add symptoms');
  if (!value.length) return t('No symptoms');
  if (isFa()) return number(value.length) + ' علامت';
  return value.length + (value.length === 1 ? ' symptom' : ' symptoms');
}

export function todayCheckin(day, starting) {
  const symptoms = symptomLabel(day.symptoms);
  const pain = day.pain == null ? t('Add pain') :
    `${t('Pain')} <bdi dir="ltr">${number(day.pain)}/${number(10)}</bdi>`;
  return `<section class="card checkin">
    ${moodPicker(day.mood)}
    ${starting ? `<div class="symptoms">${btn('symptoms',icon('leaf') + symptoms + icon('right'),'link')}</div>` :
    `<div class="checkinLinks">
      ${btn('symptoms',icon('leaf') + `<span>${symptoms}</span>`,'todayLink','aria-haspopup="dialog"')}
      ${btn('pain',icon('pulse') + `<span>${pain}</span>`,'todayLink','aria-haspopup="dialog"')}
    </div>`}
  </section>`;
}

function flowLabel(flow) {
  if (!flow) return '';
  if (flow === 'Spotting' || flow === 'Period') return t(flow);
  return isFa() ? t('Flow') + ' ' + t(flow) : flow + ' flow';
}

// Preview saved answers without copying notes, cycle-change reasons, symptom
// names or the activities affected onto the home screen.
export function quickLog(day, starting) {
  const impact = day.impact ? (day.impact.length ? 'Impact logged' : 'No disruption') : '';
  const preview = [
    flowLabel(day.flow),
    impact && t(impact),
    day.note && t('Note saved'),
    day.context && t('Cycle change'),
  ].filter(Boolean).join(' · ');
  const rows = [
    ['drop','Flow', day.flow],
    ...(starting ? [['pulse','Pain','']] : []),
    ['heart','Impact',impact],
    ['pen','Notes',day.note ? 'Edit note' : day.context ? 'Cycle change' : ''],
  ];
  return `<details class="card quick">
    <summary>${icon('pen')}<span>${t('Quick log')}${preview ? `<small>${esc(preview)}</small>` : ''}</span>${icon('right')}</summary>
    ${rows.map(([art,label,value]) => btn(label.toLowerCase(),
      `<span class="badge">${icon(art)}</span>${t(label)}<small>${esc(t(value || ''))}</small>${icon('right')}`,
      'quickrow','aria-haspopup="dialog"')).join('')}
  </details>`;
}

// On phones the fixed navigation can hide the first actions in an expanded
// panel. Only scroll in response to opening one, never on a restored render.
export function mountToday(root) {
  for (const section of root.querySelectorAll('.dashboard details')) {
    let restored = section.open;
    section.ontoggle = () => {
      const skip = restored;
      restored = false;
      if (skip || !section.open || !section.isConnected || document.querySelector('dialog[open]')) return;
      const panel = section.closest('.homeDates') || section;
      const nav = root.querySelector('nav');
      const bottom = getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight;
      if (panel.getBoundingClientRect().bottom > bottom - 10)
        panel.scrollIntoView({block:panel.offsetHeight > bottom - 20 ? 'start' : 'nearest'});
    };
  }
}
