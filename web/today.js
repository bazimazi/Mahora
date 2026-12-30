import { moods, defaultTopics, todayTopics } from './model.js';
import { topicInfo } from './shortcuts.js';
import { btn, esc } from './controls.js';
import { icon, face } from './icons.js';
import { t, number, isFa, localize } from './language.js';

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

export function todayCheckin(day, starting, topics=defaultTopics) {
  if (!topics.length) return '';
  const mood=topics.includes('mood');
  const links=topics.filter(key=>key!=='mood').map(key=>{
    const [label,art]=topicInfo[key];
    const text=shortcutText(day,key) || t(label);
    return btn(key,icon(art)+`<span>${text}</span>`,'todayLink','aria-haspopup="dialog"');
  }).join('');
  return `<section class="card checkin">
    ${mood ? moodPicker(day.mood) : '<h2>'+t('Daily check-in')+'</h2>'}
    ${links ? `<div class="checkinLinks">${links}</div>` : ''}
  </section>`;
}

function shortcutText(day,key) {
  switch (key) {
    case 'mood': return day.mood ? t(day.mood) : '';
    case 'flow': return flowLabel(day.flow);
    case 'symptoms': return symptomLabel(day.symptoms);
    case 'pain': return day.pain == null ? t('Add pain') :
      `${t('Pain')} <bdi dir="ltr">${number(day.pain)}/${number(10)}</bdi>`;
    case 'impact': return day.impact ? t(day.impact.length ? 'Impact logged' : 'No disruption') : '';
    case 'notes': return day.note ? t('Edit note') : day.context ? t('Cycle change') : '';
  }
}

function flowLabel(flow) {
  if (!flow) return '';
  if (flow === 'Spotting' || flow === 'Period') return t(flow);
  return isFa() ? t('Flow') + ' ' + t(flow) : flow + ' flow';
}

// Preview saved answers without copying notes, cycle-change reasons, symptom
// names or the activities affected onto the home screen.
export function quickLog(day, starting, topics) {
  const other=todayTopics.filter(key=>!(topics ?? defaultTopics).includes(key));
  const edit=btn('todaySetup',icon('settings')+t('Edit shortcuts'),'link editShortcuts','aria-haspopup="dialog"');
  if (!other.length) return `<div class="card quick onlyEdit">${edit}</div>`;
  // A custom layout also removes unchosen answers from the collapsed preview.
  const preview=topics || starting ? '' : [
    flowLabel(day.flow), shortcutText(day,'impact'),
    day.note && t('Note saved'), day.context && t('Cycle change'),
  ].filter(Boolean).join(' · ');
  const rows=other.map(key=>{
    const [label,art]=topicInfo[key];
    const text=key==='flow' ? t(day.flow || '') :
      key==='pain' ? (day.pain==null ? '' : `<bdi dir="ltr">${number(day.pain)}/${number(10)}</bdi>`) :
      key==='symptoms' && day.symptoms==null ? '' : shortcutText(day,key);
    return btn(key==='mood'?'openMood':key,
      `<span class="badge">${icon(art)}</span>${t(label)}<small>${text}</small>${icon('right')}`,
      'quickrow','aria-haspopup="dialog"');
  });
  return `<details class="card quick">
    <summary>${icon('pen')}<span>${t('Quick log')}${preview ? `<small>${esc(preview)}</small>` : ''}</span>${icon('right')}</summary>
    ${rows.join('')}${edit}
  </details>`;
}

// Existing-day edits that preserve cycle analysis can affect two cards.
// Compare the actual previews, so a change to private note text, for example,
// can leave both the cards and their focus and expansion state untouched.
export function refreshAnswers(root, previous, current, topics) {
  if (previous === current) return;
  for (const [selector, render] of [['.checkin',todayCheckin],['.quick',quickLog]]) {
    const markup = render(current,false,topics);
    if (markup === render(previous,false,topics)) continue;
    const old = root.querySelector('.dashboard ' + selector);
    const template = document.createElement('template');
    template.innerHTML = markup;
    const card = template.content.firstElementChild;
    localize(card);
    if (selector === '.quick' && old.open) card.open = true;
    if (selector === '.checkin' && previous.mood === current.mood && old.querySelector('.savedMood[open]'))
      card.querySelector('.savedMood').open = true;
    old.replaceWith(card);
  }
}

// On phones the fixed navigation can hide the first actions in an expanded
// panel. Only scroll in response to opening one, never on a restored render.
export function mountToday(root, monthHTML) {
  for (const section of root.querySelectorAll('.dashboard details')) {
    if (section.ontoggle) continue;
    let restored = section.open;
    const calendar = section.querySelector('.calendar');
    // A rerender during month navigation restores the panel synchronously.
    // The parent localizes the whole page after mounting.
    if (calendar && restored) calendar.innerHTML = monthHTML();
    section.ontoggle = () => {
      if (!section.isConnected) return;
      if (calendar && !section.open) calendar.replaceChildren();
      if (calendar && section.open && !calendar.firstElementChild) {
        calendar.innerHTML = monthHTML();
        localize(calendar);
      }
      const skip = restored;
      restored = false;
      if (skip || !section.open || document.querySelector('dialog[open]')) return;
      const panel = section.closest('.homeDates') || section;
      const nav = root.querySelector('nav');
      const bottom = getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : innerHeight;
      if (panel.getBoundingClientRect().bottom > bottom - 10)
        panel.scrollIntoView({block:panel.offsetHeight > bottom - 20 ? 'start' : 'nearest'});
    };
  }
}
