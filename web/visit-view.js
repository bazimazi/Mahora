import { add, diff, valid } from './model.js';
import { datedRange, fmt, solar } from './dates.js';
import { icon } from './icons.js';
import { btn, esc } from './controls.js';
import { isFa, number, t } from './language.js';
import { visitSummary, summaryPreview, summaryText } from './summary.js';

const formats = [
  ['daily','Daily entries','Journal'],
  ['overview','Overview','Insights'],
  ['timeline','Period timeline','steps'],
];
const categories = [
  ['flow','Flow & spotting'], ['pain','Pain scores'], ['symptoms','Symptoms'],
  ['impact','Daily impact'], ['mood','Mood'], ['notes','Personal notes'],
];
const help = {
  daily:'Show the selected details day by day.',
  overview:'Show totals and the date range only. Individual entries and notes stay private.',
  timeline:'Show dates for period flow and spotting, with totals for other selections. Notes stay private.',
};

export function visitView(previous, today, field) {
  const options = previous?.options || { flow:true, pain:true, symptoms:true };
  return `<details class="visitRange"><summary>${icon('Calendar')}
    <span><b>Date range</b><bdi></bdi></span>${icon('right')}</summary>
    <div class="chips presets">${[30,90,180,365].map(n =>
      btn('preset',n+' days','chip',`value="${n}"`)).join('')}</div>
    <div class="dateRange">${field('from','From',previous?.from || add(today,-89))}
      ${field('to','Through',previous?.to || today)}</div></details>
    <fieldset id="reportFormat" aria-describedby="formatHint"><legend>Summary format</legend>
      <div class="visitFormats">${formats.map(([value,title,glyph]) =>
        `<label><input type="radio" name="format" value="${value}" ${value === (options.format || 'daily') ? 'checked' : ''}>
          ${icon(glyph)}<span>${title}</span></label>`).join('')}</div>
      <p id="formatHint" role="status"></p>
    </fieldset>
    <fieldset class="include"><legend>Include in summary</legend>
      <div class="visitChoices">${categories.map(([key,title]) =>
        `<label class="option"><input type="checkbox" name="${key}" ${options[key] ? 'checked' : ''}>${title}</label>`
      ).join('')}</div>
    </fieldset>
    <div class="visitNotes" hidden>
      <div class="row"><strong role="status"></strong>
        <button type="button" class="link"></button></div>
      <div class="noteChoices"></div>
    </div>`;
}

function noteCount(count) {
  if (!count) return t('No personal notes included');
  if (isFa()) return number(count) + ' یادداشت شخصی در خلاصه';
  return count + (count === 1 ? ' personal note included' : ' personal notes included');
}

export function mountVisit(form, data, today, previous) {
  const $ = sel => form.querySelector(sel);
  const { from, to, format, flow, notes } = form.elements;
  const dates = $('.visitRange');
  const panel = $('.visitNotes');
  const list = $('.noteChoices');
  const bulk = panel.querySelector('button');
  let range, emptyNotes = false;
  const selected = new Set(previous?.options.noteDates);
  const noteInputs = () => [...list.querySelectorAll('input')];

  function showNotes() {
    // Only read personal text after an explicit request. Snippets are never exported.
    const rows = [];
    if (valid(from.value) && valid(to.value) && diff(to.value,from.value) <= 365) {
      for (let date=to.value; date>=from.value; date=add(date,-1)) {
        const note = data.days[date]?.note;
        if (!note) continue;
        const snippet = note.length > 100 ? note.slice(0,100) + '…' : note;
        rows.push(`<label class="option"><input type="checkbox" value="${date}" ${selected.has(date)?'checked':''}>
          <span><bdi>${fmt(date,'day')}</bdi><span class="note" dir="auto">${esc(snippet)}</span></span></label>`);
      }
    }
    list.innerHTML = rows.join('');
    panel.hidden = false;
  }

  function refresh() {
    const next = from.value + '/' + to.value;
    const changed = range !== undefined && range !== next;
    range = next;
    const daily = format.value === 'daily';
    if (changed || !daily) {
      notes.checked = false;
      emptyNotes = false;
    }
    if (notes.checked && panel.hidden) {
      showNotes();
      emptyNotes = list.childElementCount === 0;
      if (emptyNotes) notes.checked = false;
    }
    notes.disabled = !daily || emptyNotes;
    notes.closest('label').hidden = !daily;
    if (!notes.checked && !emptyNotes) {
      selected.clear();
      panel.hidden = true;
      list.replaceChildren();
    } else {
      const count = list.childElementCount;
      panel.querySelector('strong').textContent = !count ? t('No notes in this date range.') :
        selected.size ? noteCount(selected.size) : t('Choose notes to include');
      bulk.hidden = !count;
      bulk.textContent = t(count === selected.size ? 'Clear selection' : 'Select all notes');
    }
    const needsFlow = format.value === 'timeline' && !flow.checked;
    $('.primary').disabled = needsFlow || (notes.checked && !selected.size);
    $('#formatHint').textContent = t(needsFlow ? 'Select period flow and spotting to create a timeline.' : help[format.value]);
    $('#formatHint').classList.toggle('needsFlow',needsFlow);
    $('.error').textContent = '';
    $('summary bdi').textContent = valid(from.value) && valid(to.value) && from.value <= to.value
      ? datedRange(from.value,to.value) : t('Choose a start and end date through today.');
    for (const button of form.querySelectorAll('.presets button'))
      button.setAttribute('aria-pressed',to.value === today && from.value === add(today,1-Number(button.value)));
  }
  form.visitNotes = selected;
  form.refreshVisit = refresh;
  dates.ontoggle = () => {
    if (!dates.open) for (const picker of dates.querySelectorAll('.picker')) picker.hidden = true;
  };
  dates.addEventListener('invalid', () => { dates.open = true; },true);
  form.oninput = e => { if (e.target === from || e.target === to) refresh(); };
  form.onchange = e => {
    const input = e.target;
    if (list.contains(input)) {
      if (input.checked) selected.add(input.value);
      else selected.delete(input.value);
    }
    refresh();
    if (input === notes && !panel.hidden) {
      panel.scrollIntoView({block:'nearest'});
      if (emptyNotes) $('.primary').focus({preventScroll:true});
    }
  };
  bulk.onclick = () => {
    const all = selected.size === list.childElementCount;
    selected.clear();
    for (const input of noteInputs()) {
      input.checked = !all;
      if (!all) selected.add(input.value);
    }
    refresh();
  };
  refresh();
}

export function prepareVisit(form, fields, data, today) {
  const { from, to, ...options } = Object.fromEntries(fields);
  if (!categories.some(([key]) => options[key])) throw Error('Select at least one category.');
  if (options.notes) {
    options.noteDates = new Set(form.visitNotes);
    if (!options.noteDates.size) throw Error('Choose notes to include');
  }
  const result = visitSummary(data,from,to,today,options);
  if (!result.hasData) throw Error('No entries match this range and selection. Try other dates or details.');
  return { from,to,options,result,text:summaryText(result) };
}

export function visitPreview({ result }) {
  const count = result.rows.filter(row => row.note).length;
  return `<div class="reviewBar">
      <span class="noteStatus${count ? ' sharingNotes' : ''}">${icon(count?'pen':'check')}${noteCount(count)}</span>
      <button type="button" class="link fileToggle" aria-controls="reportText" aria-expanded="false">View file text</button>
    </div>
    ${summaryPreview(result)}
    <pre id="reportText" tabindex="0" hidden></pre>
    <div class="end"><p class="notice">The text file is unencrypted. Keep it private.${solar()?' <strong>Saved files use Gregorian dates.</strong>':''}<span id="fileStatus" role="status"></span></p>
    ${btn('revise','Edit selection','secondary')}${btn('saveReport','Save text file','primary')}</div>`;
}

export function mountPreview(form, text) {
  const file = form.querySelector('#reportText');
  const toggle = form.querySelector('.fileToggle');
  const article = form.querySelector('.report');
  form.append(form.querySelector('.end'));
  toggle.onclick = () => {
    const open = file.hidden;
    article.hidden = open;
    file.hidden = !open;
    file.replaceChildren();
    if (open) {
      // Isolate Gregorian dates in RTL prose without adding characters to the file.
      const parts = text.split(/(\b\d{4}-\d{2}-\d{2}\b)/);
      const fragment = document.createDocumentFragment();
      parts.forEach((value,i) => {
        if (i % 2 === 0) return fragment.append(value);
        const date = document.createElement('bdi');
        date.dir = 'ltr';
        date.textContent = value;
        fragment.append(date);
      });
      file.append(fragment);
    }
    toggle.textContent = t(open ? 'View summary' : 'View file text');
    toggle.setAttribute('aria-expanded',open);
    form.querySelector('.body').scrollTop = 0;
  };
}
