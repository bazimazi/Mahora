import { add, dateOf, moods, symptoms, valid, setDay } from './model.js';
import { symptomGrid, mountGrid, toggleWeekSymptom, focusSymptom } from './week-symptoms.js';
import { fmt, datedRange, persian } from './dates.js';
import { t, number, isFa } from './language.js';
import { btn, esc } from './controls.js';
import { icon, face } from './icons.js';

const fields = ['mood','pain','symptoms'];
const ratings = ['mood','pain'];
const label = field=>t({mood:'Mood',pain:'Pain level',symptoms:'Symptoms'}[field]);
const score = n=>number(n)+' / '+number(10);
const description = (field,value)=>field === 'mood' ? t(value) : field==='pain' ? score(value) :
  value.length ? value.map(t).join(isFa()?'، ':', ') : t('No symptoms');
const countLabel = n=>isFa() ? number(n)+' روز با پاسخ جدید' :
  number(n)+(n===1 ? ' day with new answers' : ' days with new answers');

// A day can be partially recorded. A saved zero is just as definite as a ten.
// Only the count of earlier symptoms is needed to protect that answer.
export function weekRows(days,start,today) {
  if (!valid(start) || add(start,6) > today) throw Error('Choose a date through today.');
  return Array.from({length:7},(_,i)=>{
    const date=add(start,i);
    const {mood,pain,symptoms}=days[date] || {};
    return {date,saved:{mood,pain,symptoms:symptoms?.length},draft:{}};
  });
}

export function weekChanges(rows,today) {
  const changes = [];
  for (const [i,{date,saved,draft}] of rows.entries()) {
    if (i>=7 || !valid(date) || date !== add(rows[0].date,i)) throw Error('Check the entry date.');
    const updates = {};
    for (const field of fields) {
      const value = draft[field];
      if (value == null) continue;
      if (date > today) throw Error('This date is ahead of your device date. Check the date before saving.');
      const validAnswer = field==='mood' ? moods.includes(value) :
        field==='pain' ? Number.isInteger(value) && value>=0 && value<=10 :
        Array.isArray(value) && new Set(value).size===value.length && value.every(name=>symptoms.includes(name));
      if (saved[field] != null || !validAnswer) throw Error('Check the answers for this week.');
      updates[field] = field==='symptoms' ? [...value] : value;
    }
    if (Object.keys(updates).length) changes.push({date,updates});
  }
  return changes;
}

export function applyWeek(data,rows,today) {
  const changes = weekChanges(rows,today);
  if (!changes.length || changes.some(({date,updates})=>
    Object.keys(updates).some(field=>data.days[date]?.[field]!=null)))
    throw Error('Check the answers for this week.');
  for (const {date,updates} of changes) setDay(data,date,{...data.days[date],...updates});
}

function dayTile(row,current,today) {
  const {date,saved,draft} = row;
  const {mood,pain} = {...saved,...draft};
  const details = ratings.map(field=>{
    const value = draft[field] ?? saved[field];
    const state = value == null ? t('Not recorded') :
      (saved[field]!=null ? t('Saved') : t('New answer'))+' '+description(field,value);
    return label(field)+' · '+state;
  });
  const changed = Object.keys(draft).length>0;
  const weekday = persian() ? ['ی','د','س','چ','پ','ج','ش'][dateOf(date).getUTCDay()] : fmt(date,'weekday');
  const name = [weekday+' '+fmt(date,'number'),fmt(date,'month'),date===today && t('Today'),...details].filter(Boolean).join(' · ');
  return btn('weekSelect',`<small>${weekday}</small> <b>${fmt(date,'number')}</b>
    <span aria-hidden="true">${mood ? face(moods.indexOf(mood),'tile'+date) : ''}</span>
    <strong aria-hidden="true" data-score="${pain==null?'–':number(pain)}"></strong><i></i>`,changed?'hasDraft':'',
    `value="${date}" aria-pressed="${current===date}" tabindex="${current===date?0:-1}" aria-label="${esc(name)}" ${date===today?'aria-current="date"':''}`);
}

function choices(field,row) {
  const values = field==='mood' ? moods : Array.from({length:11},(_,n)=>n);
  const fixed = row.saved[field]!=null;
  const value = row.saved[field] ?? row.draft[field];
  const info = fixed ? icon('check')+t('Saved') : '';
  return `<section class="weekQuestion" aria-labelledby="week-${field}">
    <div><h3 id="week-${field}">${label(field)}</h3><span class="weekValue">
      ${info} <bdi>${value==null?'':description(field,value)}</bdi></span></div>
    <div class="${field==='mood'?'weekMoods':'weekPain'}">${values.map((v,i)=>
      btn('weekAnswer',field==='mood'?face(i,'weekChoice')+t(v):number(v),'',
        `data-field="${field}" value="${v}" aria-pressed="${value===v}" ${fixed?'disabled':''}`)
    ).join('')}</div>
    ${field==='pain'?`<div class="scaleLabels"><small>${t('No pain')}</small><small>${t('Worst imaginable')}</small></div>`:''}
  </section>`;
}

function overview(form) {
  const {rows,current,today}=form.week;
  const row=rows.find(item=>item.date===current);
  const step = (dir,caption,art,disabled)=>btn('weekStep',icon(art),'tool',
    `value="${dir}" aria-label="${t(caption)}" ${disabled?'disabled':''}`);
  return `<div class="weekSummary">
    <strong><bdi>${datedRange(rows[0].date,rows[6].date)}</bdi></strong>
    <div class="weekDates" role="group" aria-label="${t('Choose date')}" dir="${persian()?'rtl':'ltr'}">
      ${rows.map(day=>dayTile(day,current,today)).join('')}
    </div>
    <div class="weekLegend"><span><i></i>${t('New answers')}</span><span>– ${t('Not recorded')}</span></div>
  </div>
  <div class="weekCurrent">
    ${step(-1,'Previous day','left',row===rows[0])}
    <strong aria-live="polite" tabindex="-1">${fmt(current,'day')}</strong>
    ${step(1,'Next day','right',row===rows[6])}
  </div>
  ${ratings.map(field=>choices(field,row)).join('')}
  <small class="weekHint">${t('Choose only what you remember. Saved answers stay in place.')}</small>`;
}

function review(rows) {
  return `<p>${t('Only these new answers will be saved. Select a day to make changes.')}</p>
    <div class="weekReview">${rows.filter(row=>Object.keys(row.draft).length).map(({date,draft})=>{
      const marks = fields.filter(f=>draft[f]!=null).map(f=>
        `<span>${f==='mood'?face(moods.indexOf(draft.mood),'review'+date):icon(f==='pain'?'pulse':'leaf')}${label(f)} · ${esc(description(f,draft[f]))}</span>`);
      return btn('weekSelect',`<div><strong>${fmt(date,'day')}</strong><div>${marks.join('')}</div></div>${icon('right')}`,'',`value="${date}"`);
    }).join('')}</div>`;
}

function updateCount(form) {
  const count=form.week.rows.filter(row=>Object.keys(row.draft).length).length;
  const status=form.querySelector('.weekCount');
  if (status.textContent!==countLabel(count)) status.textContent=countLabel(count);
  form.querySelector('.end .primary').disabled=!count;
  form.querySelector('.error').textContent='';
}

function sections(week) {
  const tab=(id,caption,art)=>btn('weekSection',icon(art)+t(caption),'',
    `value="${id}" aria-pressed="${week.section===id}"`);
  return `<div class="weekSections" role="group" aria-label="${t('Entry sections')}">
    ${tab('ratings','Mood & pain','heart')}${tab('symptoms','Symptoms','leaf')}
  </div>`;
}

function render(form,focus) {
  const {rows,mode}=form.week;
  const body=form.querySelector('.body');
  const panel=form.querySelector('.weekPanel');
  const discard=mode==='discard', reviewing=mode==='review';
  const grid=mode==='edit' && form.week.section==='symptoms';
  form.classList.toggle('showGrid',grid);
  form.querySelector('#title').textContent=t(discard?'Discard changes?':reviewing?'Review changes':'Log several days');
  panel.innerHTML = discard ? `<p>${t('Discard this week’s new answers? Saved records will stay unchanged.')}</p>` :
    reviewing ? review(rows) : sections(form.week)+(grid ? symptomGrid(form.week) : overview(form));
  if (grid) mountGrid(form);
  form.querySelector('.end .secondary').textContent=t(discard?'Keep editing':reviewing?'Back':'Cancel');
  const submit=form.querySelector('.end .primary');
  submit.textContent=t(discard?'Discard changes':reviewing?'Save changes':'Review');
  submit.classList.toggle('weekDiscard',discard);
  updateCount(form);
  if (focus) {
    const target=form.querySelector(focus+':not(:disabled)') || form.querySelector('.weekCurrent strong');
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'nearest'});
  } else {
    body.scrollTop=0;
    (discard ? form.querySelector('.end .secondary') : form.querySelector('.weekReview button,.weekDates [aria-pressed=true],.showGrid .weekSections [aria-pressed=true]'))?.focus({preventScroll:true});
  }
}

export function mountWeek(form,editor,days,today) {
  const rows=weekRows(days,editor.querySelector('.entryStrip button').value,today);
  const first=rows.find(row=>ratings.some(f=>row.saved[f]==null)) || rows[0];
  const section=editor.guideStep==='symptoms' ? 'symptoms' : 'ratings';
  form.week={rows,today,current:first.date,mode:'edit',editor,section,query:''};
  form.addEventListener('keydown',event=>{
    if (!event.target.closest('.weekDates') || event.altKey || event.ctrlKey || event.metaKey) return;
    const index=rows.findIndex(row=>row.date===form.week.current);
    const forward=persian()?-1:1;
    const next={Home:0,End:6,ArrowLeft:index-forward,ArrowRight:index+forward}[event.key];
    if (next==null) return;
    event.preventDefault();
    form.querySelectorAll('.weekDates button')[next]?.click();
  });
  form.querySelector('.end').insertAdjacentHTML('afterbegin','<span class="weekCount" role="status"></span>');
  render(form);
}

export function weekAction(button) {
  const form=button.form, {rows,current}=form.week;
  const row=rows.find(item=>item.date===current);
  const {do:action,field}=button.dataset;
  if (action==='weekSection') {
    if (form.week.section===button.value) return;
    form.week.section=button.value;
    form.querySelector('.body').scrollTop=0;
    return render(form,'.weekSections [aria-pressed=true]');
  }
  if (action==='weekSymptom') {
    toggleWeekSymptom(form,button);
    return updateCount(form);
  }
  if (action==='weekSelect') {
    form.week.current=button.value;
    const editing=form.week.mode==='edit';
    form.week.mode='edit';
    if (!editing) {
      const target=rows.find(r=>r.date===button.value);
      const hasRatings=ratings.some(f=>target.draft[f]!=null);
      const useGrid=target.draft.symptoms!=null && (!hasRatings || form.week.section==='symptoms');
      form.week.section=useGrid?'symptoms':'ratings';
      if (useGrid) {
        form.week.query='';
        render(form);
        return focusSymptom(form,target);
      }
    }
    return render(form,editing?'.weekDates [aria-pressed=true]':'.weekCurrent strong');
  }
  if (action==='weekStep') {
    form.week.current=add(current,Number(button.value));
    return render(form,`[data-do=weekStep][value="${button.value}"]`);
  }
  if (!ratings.includes(field) || row.saved[field]!=null) return;
  const value=field==='pain'?Number(button.value):button.value;
  if (row.draft[field]===value) delete row.draft[field];
  else row.draft[field]=value;
  // Keep the actual input in place for touch, focus and screen readers.
  const question=button.closest('.weekQuestion');
  for (const choice of question.querySelectorAll('button'))
    choice.setAttribute('aria-pressed',String(choice.value===String(row.draft[field])));
  question.querySelector('bdi').textContent=row.draft[field]==null?'':description(field,row.draft[field]);
  form.querySelector('.weekDates [aria-pressed=true]').outerHTML=dayTile(row,current,form.week.today);
  updateCount(form);
}

export function weekBack(form) {
  const state=form.week;
  if (state.mode!=='edit') {
    state.mode='edit';
    render(form);
  } else if (state.rows.some(row=>Object.keys(row.draft).length)) {
    state.mode='discard';
    render(form);
  } else return state.editor;
}

export function reviewWeek(form,today) {
  const state=form.week;
  if (state.mode==='discard') return state.editor;
  if (!weekChanges(state.rows,today).length) return;
  if (state.mode==='review') return true;
  state.mode='review';
  render(form);
}
