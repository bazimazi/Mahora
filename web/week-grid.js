import { dateOf, symptoms, activities } from './model.js';
import { fmt, datedRange, persian } from './dates.js';
import { t, number, isFa } from './language.js';
import { btn, esc } from './controls.js';
import { icon } from './icons.js';
import { symbol } from './observation-icons.js';
import { matchingSymptoms } from './symptom-picker.js';

export const grids={
  symptoms:{items:symptoms,none:'No symptoms',label:'Symptoms',attribute:'symptom',
    intro:'Tap each day you had a symptom. Locked days already have an answer.',
    total:'Symptoms per day',art:'leaf',restore:'Tap No symptoms again to restore your choices.'},
  impact:{items:activities,none:'No disruption',label:'Daily impact',attribute:'activity',
    intro:'Tap the days when symptoms or bleeding disrupted each activity. Leave days blank if you’re unsure.',
    total:'Activities disrupted',art:'Insights',restore:'Tap No disruption again to restore your choices.'},
};
const checked=(row,field,name)=>name===grids[field].none ? row.draft[field]?.length===0 : !!row.draft[field]?.includes(name);

// Each date owns its choices. Clearing an ordinary selection leaves a blank.
// Keep the two explicit empty answers and their undo histories independent.
export function toggleObservation(row,field,name) {
  const {items,none}=grids[field];
  if (row.saved[field]!=null || (name!==none && !items.includes(name))) return;
  const before=row.draft[field];
  const previous=row.previous ??= {};
  if (name===none) {
    if (before?.length===0) {
      if (previous[field]) row.draft[field]=previous[field];
      else delete row.draft[field];
      delete previous[field];
    } else {
      previous[field]=before;
      row.draft[field]=[];
    }
    return;
  }
  delete previous[field];
  const chosen=new Set(before);
  if (!chosen.delete(name)) chosen.add(name);
  if (chosen.size) row.draft[field]=items.filter(item=>chosen.has(item));
  else delete row.draft[field];
}

function heading(row,today,field) {
  const {label,none}=grids[field];
  const {date,draft,saved}=row;
  const weekday=persian()?['ی','د','س','چ','پ','ج','ش'][dateOf(date).getUTCDay()]:fmt(date,'weekday');
  const count=saved[field] ?? draft[field]?.length;
  const status=count==null ? t('Not recorded') :
    (saved[field]!=null?t('Saved'):t('New answer'))+' · '+(count?number(count):t(none));
  return `<div class="symDate" ${date===today?'aria-current="date"':''} role="img"
    aria-label="${esc(fmt(date,'full')+' · '+t(label)+' · '+status)}">
    <small>${weekday}</small><b>${fmt(date,'number')}</b>
    <span class="${saved[field]!=null?'fixed':count!=null?'added':''}">${count==null?'–':number(count)}</span></div>`;
}

function line(name,rows,active,field) {
  const {none,attribute}=grids[field];
  const art=name===none ? icon('check') : symbol(name);
  const title=t(name);
  const cells=rows.map(row=>{
    const {date,saved}=row;
    const fixed=saved[field]!=null;
    const on=checked(row,field,name);
    const label=[title,fmt(date,'full'),fixed && t('Saved')].filter(Boolean).join(' · ');
    return btn('weekMark',icon(fixed?'lock':on?'check':'plus'),'',
      `value="${date}" aria-label="${esc(label)}" tabindex="${date===active?0:-1}"
       ${fixed?'disabled':`aria-pressed="${on}"`}`);
  });
  return `<section class="symLine" data-${attribute}="${esc(name)}">
    <h3>${art}${title}</h3><div class="symColumns" role="group" aria-label="${esc(title)}">${cells.join('')}</div>
    ${name===none?'<div class="symRestore" role="status"></div>':''}
  </section>`;
}

function restoreHint(form) {
  const {section,rows}=form.week;
  const days=rows.filter(row=>row.previous?.[section]).map(row=>fmt(row.date));
  form.querySelector('.symRestore').textContent=days.length ?
    days.join(isFa()?'، ':', ')+' · '+t(grids[section].restore) : '';
}

export function observationGrid({rows,current,today,query,section}) {
  const {items,none,intro,art,total}=grids[section];
  const active=rows.find(row=>row.date===current && row.saved[section]==null)?.date ??
    rows.find(row=>row.saved[section]==null)?.date;
  const dir=persian()?'rtl':'ltr';
  return `<div class="weekSymIntro">
    <strong><bdi>${datedRange(rows[0].date,rows[6].date)}</bdi></strong>
    <small>${t(intro)}</small>
  </div>
  ${section==='symptoms'?`<div class="symFind">${icon('search')}<input type="search" dir="auto" spellcheck="false" autocomplete="off"
    value="${esc(query)}" placeholder="${t('Find a symptom')}" aria-label="${t('Find a symptom')}">
    <button type="button" class="tool" aria-label="${t('Reset search')}" hidden>${icon('close')}</button>
  </div>`:''}
  <div class="symHeader" dir="${dir}">
    <div class="symColumns">${rows.map(row=>heading(row,today,section)).join('')}</div>
    <div class="symLegend" dir="${isFa()?'rtl':'ltr'}"><span>${icon(art)}${t(total)}</span>
      <span>${icon('lock')}${t('Saved')}</span></div>
  </div>
  <div class="symMessage" role="status"></div>
  <div class="symLines" dir="${dir}">${[none,...items].map(name=>line(name,rows,active,section)).join('')}</div>`;
}

function filter(form) {
  const {query}=form.week;
  const matches=matchingSymptoms(query);
  for (const section of form.querySelectorAll('.symLine')) {
    const name=section.dataset.symptom;
    section.hidden=name===grids.symptoms.none ? !!query.trim() : !matches.includes(name);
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

export function focusChoice(form,row) {
  const {section}=form.week;
  const {attribute,none}=grids[section];
  const name=row.draft[section][0] || none;
  const target=form.querySelector(`[data-${attribute}="${name}"] [value="${row.date}"]`);
  target.focus({preventScroll:true});
  target.closest('section').scrollIntoView({block:'nearest'});
}

function mountSearch(form,lines) {
  const input=form.querySelector('.symFind input');
  const clear=form.querySelector('.symFind button');
  const search=()=>{
    form.week.query=input.value;
    filter(form);
  };
  search();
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
}

export function mountGrid(form) {
  const lines=form.querySelector('.symLines');
  if (form.week.section==='symptoms') mountSearch(form,lines);
  restoreHint(form);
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

export function toggleWeekMark(form,button) {
  const {rows,today,section}=form.week;
  const item=cell=>cell.closest('.symLine').dataset[grids[section].attribute];
  const index=rows.findIndex(row=>row.date===button.value);
  const row=rows[index];
  if (!row || row.saved[section]!=null) return;
  toggleObservation(row,section,item(button));
  form.week.current=row.date;
  markColumn(form,row.date);
  for (const cell of form.querySelectorAll(`.symLine [value="${row.date}"]`)) {
    const on=checked(row,section,item(cell));
    if (cell.getAttribute('aria-pressed')===String(on)) continue;
    cell.setAttribute('aria-pressed',String(on));
    cell.innerHTML=icon(on?'check':'plus');
  }
  form.querySelectorAll('.symDate')[index].outerHTML=heading(row,today,section);
  restoreHint(form);
}
