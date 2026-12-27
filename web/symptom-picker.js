import { add, symptoms } from './model.js';
import { t, number, searchKey, isFa } from './language.js';
import { fmt } from './dates.js';
import { icon } from './icons.js';
import { btn, esc } from './controls.js';

// Search terms help find a labelled choice. Only the user's explicit
// selections, using the existing symptom names, reach the journal.
const aliases = {
  Cramps: ['period cramps','cramping','گرفتگی شکم','دل پیچه','درد پریود'],
  Bloating: ['bloated','نفخ','باد شکم'],
  Headache: ['head pain','سردرد','درد سر'],
  Backache: ['back pain','sore back','کمردرد','درد کمر'],
  'Tender breasts': ['breast tenderness','sore breasts','breast pain','حساسیت پستان','درد سینه','درد پستان'],
  Acne: ['pimples','breakouts','جوش','آکنه'],
  Fatigue: ['tired','exhaustion','low energy','خستگی','بی حالی','کم انرژی'],
  Nausea: ['nauseous','queasy','تهوع','حالت تهوع'],
  Cravings: ['food cravings','هوس غذایی','هوس خوراکی'],
  Insomnia: ['trouble sleeping','sleepless','بی خوابی','مشکل خواب'],
  Anxiety: ['anxious','اضطراب','دلشوره'],
  Irritability: ['irritable','تحریک پذیری','زودرنجی'],
  Dizziness: ['dizzy','سرگیجه','گیجی'],
  Diarrhea: ['diarrhoea','loose stools','اسهال'],
  Constipation: ['constipated','یبوست'],
  'Hot flashes': ['hot flushes','گرگرفتگی'],
};
const normalize = text=>searchKey(text).replace(/[\s\u0640\u064b-\u065f-]/g,'');
const terms = new Map(symptoms.map(name=>[name,[name,...aliases[name]].map(normalize)]));

export function matchingSymptoms(text) {
  const query = normalize(text);
  return symptoms.filter(name=>terms.get(name).some(term=>term.includes(query)));
}

export function recentSymptoms(days,date) {
  const found = new Set();
  for (let i=1;i<=30;i++) {
    const key = add(date,-i);
    if (key < '1900-01-01') break;
    for (const name of days[key]?.symptoms || []) found.add(name);
  }
  return symptoms.filter(name=>found.has(name));
}

// Only the latest explicit answer can be repeated. A symptom-free day
// ends the lookback, while an unanswered day says nothing about symptoms.
export function repeatableSymptoms(days,date,current) {
  if (current?.length===0) return null;
  for (let offset=1;offset<=7;offset++) {
    const source=add(date,-offset);
    if (source<'1900-01-01') break;
    const answer=days[source]?.symptoms;
    if (!answer) continue;
    const missing=symptoms.filter(name=>answer.includes(name) && !current?.includes(name));
    return missing.length ? {source,missing} : null;
  }
  return null;
}

export function pickerView() {
  const scope = (value,label)=>btn('symptomScope',t(label)+
    (value==='selected' ? '<b>0</b>' : ''),'',`value="${value}" ${value==='all' ? 'aria-current="true"' : ''}`);
  return `<div class="symptomTools">
    <div class="symptomSearch">${icon('search')}
    <input type="search" enterkeyhint="search" aria-label="${t('Find a symptom')}" placeholder="${t('Find a symptom')}" autocomplete="off" spellcheck="false">
    ${btn('clearSymptomSearch',icon('close'),'tool','aria-label="Reset search" hidden')}
    </div>
    <div class="symptomScopes" role="group" aria-label="${t('Filter symptoms')}">
      ${scope('all','All')}${scope('recent','Recent')}${scope('selected','Selected')}
    </div>
    </div>
    ${btn('symptomBatch','','symptomBatch','hidden')}
    <small class="symptomResult" role="status"></small>
    ${btn('restoreSymptoms',icon('undo')+'<span></span>','restoreSymptoms','hidden')}`;
}

export function setSymptomScope(form,scope) {
  const input = form.querySelector('.symptomSearch input');
  input.value = '';
  input.closest('.symptomTools').classList.remove('searchOpen');
  form.symptomScope = scope;
  refreshSymptoms(form);
}

export function searchSymptoms(form) {
  form.symptomScope = 'all';
  form.querySelector('.symptomTools').classList.add('searchOpen');
  refreshSymptoms(form);
  revealSymptoms(form,'.symptomSearch');
}

// Keep the control being used in view, even when the keyboard leaves too
// little space to show both the filter and the first result.
export function revealSymptoms(form,anchor) {
  const first = form.querySelector('[name=symptoms]:not([hidden])') || form.querySelector('.symptomResult');
  const box = form.querySelector(anchor).getBoundingClientRect();
  const edge = form.querySelector('.end').getBoundingClientRect().top;
  const overflow = first.getBoundingClientRect().bottom + 6 - edge;
  if (overflow <= 0) return;
  const fields = form.querySelector('.entryContent');
  const nav = form.querySelector('.entryNav');
  const scroller = getComputedStyle(fields).overflowY==='auto' ? fields : form.querySelector('.body');
  const top = scroller===fields || getComputedStyle(nav).position==='sticky' ?
    nav.getBoundingClientRect().bottom : scroller.getBoundingClientRect().top;
  scroller.scrollTop += Math.max(0,Math.min(overflow,box.top-top-4));
}

function refreshBatch(form,scope,current) {
  const button=form.querySelector('.symptomBatch');
  const last=form.symptomBatch;
  const undo=last && last.history===form.choiceHistory.get('symptoms') && last.scope===scope;
  const repeat=scope==='recent' && !undo
    ? repeatableSymptoms(form.calendarState.data.days,form.entryDate,current) : null;
  const clear=scope==='selected' && current?.length;
  button.hidden=!(undo || repeat || clear);
  if (button.hidden) {
    button.replaceChildren();
    return;
  }
  button.value=undo ? 'undo' : repeat ? 'add' : 'clear';
  const source=undo ? last.source : repeat?.source;
  const title=source ? t(undo?'Added from':'Add from')+' '+fmt(source,'dated')
    : t(undo?'Selection cleared':'Clear selection');
  const detail=repeat ? repeat.missing.map(t).join(isFa()?'، ':', ')
    : !undo && clear ? t('Leave this question unanswered') : '';
  button.innerHTML=icon(undo?'undo':repeat?'plus':'close')+
    `<span>${esc(title)}${detail ? `<small>${esc(detail)}</small>` : ''}</span>`+
    (undo ? `<b>${t('Undo')}</b>` : '');
}

export function refreshSymptoms(form) {
  const scope = form.symptomScope || 'all';
  const search = form.querySelector('.symptomSearch input');
  const controls = [...form.querySelectorAll('[name=symptoms]')];
  const selected = controls.filter(b=>b.getAttribute('aria-pressed')==='true');
  const none = form.querySelector('[data-do=none]').getAttribute('aria-pressed')==='true';
  if (!none) delete form.replacedSymptoms;
  const previous = form.replacedSymptoms;
  const expandedSearch=search.closest('.symptomTools').classList.contains('searchOpen');
  const signature = [scope,search.value,expandedSearch,none,...selected.map(b=>b.value),previous?.length,form.choiceHistory.get('symptoms')];
  if (form.symptomState?.length===signature.length && signature.every((v,i)=>v===form.symptomState[i])) return;
  form.symptomState = signature;
  const query = search.value.trim();
  form.recentSymptoms ??= recentSymptoms(form.calendarState.data.days,form.entryDate);
  const names = scope==='selected' ? selected.map(b=>b.value) :
    scope==='recent' ? form.recentSymptoms : matchingSymptoms(query);
  const views = form.querySelector('.symptomScopes');
  for (const button of views.querySelectorAll('button')) {
    if (button.value===scope) button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  }
  views.querySelector('b').textContent = number(selected.length);
  views.querySelector('[value=recent]').hidden=!form.recentSymptoms.length;
  views.closest('.symptomTools').classList.toggle('noRecent',!form.recentSymptoms.length);
  refreshBatch(form,scope,none ? [] : selected.length ? selected.map(b=>b.value) : undefined);
  form.querySelector('[data-do=clearSymptomSearch]').hidden = !expandedSearch;
  const active = controls.indexOf(document.activeElement);
  controls.forEach(b=>b.hidden=!names.includes(b.value));
  const result = form.querySelector('.symptomResult');
  result.textContent = scope==='recent' ? t(names.length ? 'Past 30 days' : 'No symptoms logged in the previous 30 days.') :
    scope==='selected' && !names.length && form.querySelector('.symptomBatch').hidden ? t(none ? 'You marked no symptoms.' : 'No selections yet. Choose All to add a symptom.') :
    !query ? '' : names.length ? t('Matches')+' · '+number(names.length) : t('No matching symptoms');
  const hidden = selected.filter(b=>b.hidden);
  const list = form.querySelector('.filteredAnswers');
  const index = [...list.querySelectorAll('button')].indexOf(document.activeElement);
  list.hidden = !hidden.length;
  const chips = hidden.map(b=>
    btn('removeSymptom',t(b.value)+icon('close'),'',
      `data-index="${symptoms.indexOf(b.value)}" aria-label="${esc(t('Remove')+' · '+t(b.value))}"`)).join('');
  const expanded = list.querySelector('details')?.open && form.symptomQuery===query;
  form.symptomQuery = query;
  list.innerHTML = hidden.length > 3 ?
    `<details ${expanded ? 'open' : ''}><summary>${t('Also selected')} · ${number(hidden.length)}</summary><div>${chips}</div></details>` :
    hidden.length ? `<small>${t('Also selected')}</small>${chips}` : '';
  const restore = form.querySelector('.restoreSymptoms');
  restore.hidden = !previous;
  restore.querySelector('span').textContent = previous ? t('Restore previous selections')+' · '+number(previous.length) : '';
  if (active >= 0 && controls[active].hidden) {
    (controls.slice(active+1).find(b=>!b.hidden) || controls.findLast(b=>!b.hidden) || views.querySelector('[aria-current]')).focus();
  } else if (index >= 0) {
    (list.querySelectorAll('button')[index] || list.querySelector('button:last-child') || views.querySelector('[aria-current]')).focus();
  }
}
