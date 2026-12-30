import { validate } from './model.js';
import { equal, fields } from './merge.js';
import { fmt } from './dates.js';
import { t, number, isFa } from './language.js';
import { btn } from './controls.js';
import { icon } from './icons.js';
import { flowChangesView } from './periods.js';

// Keep one in-memory difference. The source must be the journal immediately
// before this write, including any edits merged from another window.
export function journalChange(source, saved) {
  const changes = [];
  function record(date, field, before, after) {
    if (!equal(before, after)) changes.push({date, field, before, after});
  }
  function compare(date, old, next) {
    if (old !== next)
      for (const field of fields) record(date, field, old?.[field], next?.[field]);
  }
  // Existing dates (including removals) first, then additions. This keeps
  // the review order stable without constructing a union of every date.
  for (const date of Object.keys(source.days)) compare(date,source.days[date],saved.days[date]);
  for (const date of Object.keys(saved.days))
    if (!Object.hasOwn(source.days,date)) compare(date,undefined,saved.days[date]);
  // The period editor also has an optional usual-length input.
  record(null, 'usual', source.usual, saved.usual);
  if (changes.length) return {changes:structuredClone(changes), redo:false};
}

function direction({changes, redo}) {
  return redo ? changes : changes.map(({date, field, before, after}) =>
    ({date, field, before:after, after:before}));
}

export function applyRevision(current, revision) {
  const next = structuredClone(current);
  for (const {date,field,before,after} of direction(revision)) {
    const stored = date ? current.days[date]?.[field] : current.usual;
    if (!equal(before, stored)) throw Error('The journal changed. This action is no longer available.');
    if (date) {
      const day = next.days[date] ??= {};
      if (after === undefined) delete day[field];
      else day[field] = structuredClone(after);
      if (!Object.keys(day).length) delete next.days[date];
    } else next.usual = after;
  }
  return validate(next);
}

const labels = {
  mood:'Mood', symptoms:'Symptoms', impact:'Daily impact', pain:'Pain level',
  note:'Notes', context:'Cycle change', usual:'Usual cycle length',
};
function detail(field, value) {
  if (value === undefined || (field === 'usual' && !value)) return t('Not recorded');
  if (field === 'pain') return isFa() ? number(value) + ' از ۱۰' : value + ' / 10';
  if (field === 'usual') return isFa() ? number(value) + ' روز' : value + ' days';
  if (Array.isArray(value))
    return value.map(t).join(isFa() ? '، ' : ', ') || t(field === 'impact' ? 'No disruption' : 'No symptoms');
  return t(value);
}
function detailRow({field,before,after}) {
  // A deleted or edited note must never be copied into preview markup.
  const value = field === 'note'
    ? t(after === undefined ? 'Remove note' : before === undefined ? 'Restore note' : 'Replace note')
    : `<span>${detail(field,before)}</span><span class="spoken">${isFa() ? 'به' : 'to'}</span>
      ${icon('arrow')}<strong>${detail(field,after)}</strong>`;
  return `<li><b>${t(labels[field])}</b><div>${value}</div></li>`;
}

export function revisionView(revision) {
  const changes = direction(revision);
  const flow = changes.filter(c => c.field === 'flow').sort((a,b) => a.date.localeCompare(b.date));
  const groups = new Map();
  for (const change of changes) {
    if (change.field === 'flow') continue;
    if (!groups.has(change.date)) groups.set(change.date, []);
    groups.get(change.date).push(change);
  }
  const dates = new Set(changes.map(c => c.date).filter(Boolean)).size;
  const count = isFa() ? `${number(dates)} روز تغییر می‌کند`
    : dates + (dates === 1 ? ' day will change' : ' days will change');
  const action = revision.redo ? 'redo' : 'undo';
  return `<div class="revisionIntro"><div>${icon(action)}</div><div>
    <h3>${dates ? count : t('Usual cycle length')}</h3>
    <small>${revision.redo ? 'Review what will change if you redo this edit.' : 'Review what will change if you undo your last edit.'}</small>
    </div></div>
    ${flow.length ? `<section><h3>Flow changes</h3>${flowChangesView(flow)}</section>` : ''}
    ${[...groups].map(([date,items]) => `<section>${date ? `<h3><bdi>${fmt(date,'day')}</bdi></h3>` : ''}
      <ul class="revisionDetails">${items.map(detailRow).join('')}</ul></section>`).join('')}
    ${changes.some(c => c.field === 'note') ? '<small>Note text stays hidden in this preview.</small>' : ''}
    <div class="revisionPrivacy"><small>Only your last edit is kept in memory. Locking, reloading or saving another change clears this option.</small>
      ${btn('forgetRevision', revision.redo ? 'Clear redo' : 'Clear undo', 'link')}</div>`;
}
