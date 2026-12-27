import { dateOf, symptoms } from './model.js';
import { fmt, datedRange, persian } from './dates.js';
import { t, number, isFa } from './language.js';
import { btn, esc } from './controls.js';
import { icon } from './icons.js';
import { symbol } from './observation-icons.js';
import { matchingSymptoms } from './symptom-picker.js';

const none='No symptoms';
const names=[none,...symptoms];
const checked=(row,name)=>name===none ? row.draft.symptoms?.length===0 : !!row.draft.symptoms?.includes(name);

// Each date owns its choices. Clearing an ordinary selection leaves a blank.
// Only the explicit "No symptoms" choice creates an empty answer.
export function toggleSymptom(row,name) {
  if (row.saved.symptoms!=null || !names.includes(name)) return;
  const before=row.draft.symptoms;
  if (name===none) {
    if (before?.length===0) {
      if (row.previousSymptoms) row.draft.symptoms=row.previousSymptoms;
      else delete row.draft.symptoms;
      delete row.previousSymptoms;
    } else {
      row.previousSymptoms=before;
      row.draft.symptoms=[];
    }
    return;
  }
  delete row.previousSymptoms;
  const chosen=new Set(before);
  if (!chosen.delete(name)) chosen.add(name);
  if (chosen.size) row.draft.symptoms=symptoms.filter(item=>chosen.has(item));
  else delete row.draft.symptoms;
}

function heading(row,today) {
  const {date,draft,saved}=row;
  const weekday=persian()?['ی','د','س','چ','پ','ج','ش'][dateOf(date).getUTCDay()]:fmt(date,'weekday');
  const count=saved.symptoms ?? draft.symptoms?.length;
  const status=count==null ? t('Not recorded') :
    (saved.symptoms!=null?t('Saved'):t('New answer'))+' · '+(count?number(count):t(none));
  return `<div class="symDate" ${date===today?'aria-current="date"':''} role="img"
    aria-label="${esc(fmt(date,'full')+' · '+t('Symptoms')+' · '+status)}">
    <small>${weekday}</small><b>${fmt(date,'number')}</b>
    <span class="${saved.symptoms!=null?'fixed':count!=null?'added':''}">${count==null?'–':number(count)}</span></div>`;
}

function line(name,rows,active) {
  const art=name===none ? icon('check') : symbol(name);
  const title=t(name);
  const cells=rows.map(row=>{
    const {date,saved}=row;
    const fixed=saved.symptoms!=null;
    const label=[title,fmt(date,'full'),fixed && t('Saved')].filter(Boolean).join(' · ');
    return btn('weekSymptom',icon(fixed?'lock':checked(row,name)?'check':'plus'),'',
      `value="${date}" aria-label="${esc(label)}" tabindex="${date===active?0:-1}"
       ${fixed?'disabled':`aria-pressed="${checked(row,name)}"`}`);
  });
  return `<section class="symLine" data-symptom="${esc(name)}">
    <h3>${art}${title}</h3><div class="symColumns" role="group" aria-label="${esc(title)}">${cells.join('')}</div>
    ${name===none?'<div class="symRestore" role="status"></div>':''}
  </section>`;
}

function restoreHint(form) {
  const days=form.week.rows.filter(row=>row.previousSymptoms).map(row=>fmt(row.date));
  form.querySelector('.symRestore').textContent=days.length ?
    days.join(isFa()?'، ':', ')+' · '+t('Tap No symptoms again to restore your choices.') : '';
}

export function symptomGrid({rows,current,today,query}) {
  const active=rows.find(row=>row.date===current && row.saved.symptoms==null)?.date ??
    rows.find(row=>row.saved.symptoms==null)?.date;
  const dir=persian()?'rtl':'ltr';
  return `<div class="weekSymIntro">
    <strong><bdi>${datedRange(rows[0].date,rows[6].date)}</bdi></strong>
    <small>${t('Tap each day you had a symptom. Locked days already have an answer.')}</small>
  </div>
  <div class="symFind">${icon('search')}<input type="search" dir="auto" spellcheck="false" autocomplete="off"
    value="${esc(query)}" placeholder="${t('Find a symptom')}" aria-label="${t('Find a symptom')}">
    <button type="button" class="tool" aria-label="${t('Reset search')}" hidden>${icon('close')}</button>
  </div>
  <div class="symHeader" dir="${dir}">
    <div class="symColumns">${rows.map(row=>heading(row,today)).join('')}</div>
    <div class="symLegend" dir="${isFa()?'rtl':'ltr'}"><span>${icon('leaf')}${t('Symptoms per day')}</span>
      <span>${icon('lock')}${t('Saved')}</span></div>
  </div>
  <div class="symMessage" role="status"></div>
  <div class="symLines" dir="${dir}">${names.map(name=>line(name,rows,active)).join('')}</div>`;
}

function filter(form) {
  const {query}=form.week;
  const matches=matchingSymptoms(query);
  for (const section of form.querySelectorAll('.symLine')) {
    const name=section.dataset.symptom;
    section.hidden=name===none ? !!query.trim() : !matches.includes(name);
  }
  form.querySelector('.symFind button').hidden=!query;
  form.querySelector('.symMessage').textContent=matches.length?'':t('No matching symptoms');
}

function markColumn(form,date) {
  for (const button of form.querySelectorAll(`.symLine [tabindex="0"],.symLine [value="${date}"]`)) {
    const index=button.value===date?0:-1;
    if (button.tabIndex!==index) button.tabIndex=index;
  }
}

export function focusSymptom(form,row) {
  const name=row.draft.symptoms[0] || none;
  const target=form.querySelector(`[data-symptom="${name}"] [value="${row.date}"]`);
  target.focus({preventScroll:true});
  target.closest('section').scrollIntoView({block:'nearest'});
}

export function mountGrid(form) {
  const input=form.querySelector('.symFind input');
  const clear=form.querySelector('.symFind button');
  const lines=form.querySelector('.symLines');
  const search=()=>{
    form.week.query=input.value;
    filter(form);
  };
  search();
  restoreHint(form);
  input.addEventListener('input',search);
  clear.addEventListener('click',()=>{
    input.value='';
    search();
    input.focus();
  });
  input.addEventListener('keydown',event=>{
    if (event.key!=='Enter' || event.isComposing) return;
    event.preventDefault();
    lines.querySelector('.symLine:not([hidden]) [tabindex="0"]')?.focus();
  });
  lines.addEventListener('keydown',event=>{
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const source=event.target.closest('button');
    if (!source) return;
    const enabled=[...source.parentNode.querySelectorAll('button:enabled')];
    const index=enabled.indexOf(source);
    const forward=persian()?-1:1;
    const column={ArrowLeft:index-forward,ArrowRight:index+forward,Home:0,End:enabled.length-1}[event.key];
    let next;
    if (column!=null) next=enabled[column];
    else if (['ArrowDown','ArrowUp'].includes(event.key)) {
      const options=[...lines.querySelectorAll(`.symLine:not([hidden]) [value="${source.value}"]`)];
      next=options[options.indexOf(source)+(event.key==='ArrowDown'?1:-1)];
    } else return;
    event.preventDefault();
    if (next) {
      markColumn(form,next.value);
      next.focus();
    }
  });
}

export function toggleWeekSymptom(form,button) {
  const {rows,today}=form.week;
  const index=rows.findIndex(row=>row.date===button.value);
  const row=rows[index];
  if (!row || row.saved.symptoms!=null) return;
  const name=button.closest('.symLine').dataset.symptom;
  toggleSymptom(row,name);
  form.week.current=row.date;
  markColumn(form,row.date);
  for (const cell of form.querySelectorAll(`.symLine [value="${row.date}"]`)) {
    const on=checked(row,cell.closest('.symLine').dataset.symptom);
    if (cell.getAttribute('aria-pressed')===String(on)) continue;
    cell.setAttribute('aria-pressed',String(on));
    cell.innerHTML=icon(on?'check':'plus');
  }
  form.querySelectorAll('.symDate')[index].outerHTML=heading(row,today);
  restoreHint(form);
}
