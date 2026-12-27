import { validate } from './model.js';
import { equal } from './merge.js';
import { fmt, firstOfMonth } from './dates.js';
import { esc } from './controls.js';
import { number, t, isFa, localize } from './language.js';
import { icon } from './icons.js';

const fields = {
  flow: 'Flow', mood: 'Mood', symptoms: 'Symptoms', impact: 'Daily impact',
  pain: 'Pain level', note: 'Notes', context: 'Cycle change',
};

// Backups have no common edit history. Missing fields are never deletions.
// Selection order does not matter, but an empty check-in is meaningful.
export function importPlan(local, backup) {
  const items = [];
  for (const date of Object.keys(backup.days).sort().reverse()) {
    const day = backup.days[date];
    for (const field of Object.keys(fields)) {
      const value = day[field];
      const before = local.days[date]?.[field];
      if (value === undefined || equal(value, before) || (field === 'note' && !value.trim())) continue;
      items.push({ id: items.length, date, field, value, before, replace: before !== undefined });
    }
  }
  return items;
}

export function selectedChanges(plan, selected) {
  const items = plan.filter((item) => selected.has(item.id));
  if (!items.length || items.length !== selected.size) throw Error('Select a detail to import.');
  const dates = new Set(items.map((item) => item.date));
  const replace = items.filter((item) => item.replace).length;
  return { items, days: dates.size, add: items.length - replace, replace };
}

export function importDetails(local, items) {
  const next = structuredClone(local);
  for (const { date, field, value } of items) {
    next.days[date] ??= {};
    next.days[date][field] = structuredClone(value);
  }
  return validate(next);
}

function detail(field, value) {
  if (field === 'impact') return value.length ? value.map(t).join(' · ') : t('No disruption');
  if (field === 'note') return `<span class="note" dir="auto">${esc(value)}</span>`;
  if (field === 'symptoms') return value.length ? value.map(t).join(' · ') : t('No symptoms');
  if (field === 'pain') return `<bdi>${number(value)} / ${number(10)}</bdi>`;
  return t(value === 'Period' ? 'Unspecified flow' : value);
}

function row({ id, date, field, value, before, replace }, checked, review) {
  const body = `<span class="importField ${replace ? 'conflictValue' : 'missingValue'}"><strong>${t(fields[field])}</strong>
    ${replace ? `<span class="was"><small>This device</small>${detail(field, before)}</span>` : ''}
    <span class="proposed">${replace ? `<small>${t('From backup')}</small>` : ''}${detail(field, value)}</span>
    </span>`;
  if (review) return `<div class="importRow">${body}</div>`;
  return `<label class="importRow"><input type="checkbox" data-item="${id}" ${checked ? 'checked' : ''}
    aria-describedby="importDate-${date}">${body}</label>`;
}

export function selectionIntro() {
  return `<details class="importOptions">
    <summary>${icon('filter')}<b>Filters</b><span></span>${icon('right')}</summary>
    <div class="importTools">
      <select aria-label="Month" id="importMonth"></select>
      <select aria-label="Show details" id="importKind">
        <option value="all">All differences</option>
        <option value="add">Missing here</option>
        <option value="replace">Different values</option>
      </select>
    </div></details>
    <div class="bulkImport">
      <button type="button" class="link" data-pick="missing">Select all missing</button>
      <button type="button" class="link" data-pick="clear">Clear selection</button>
      <small>Select all missing covers the chosen month or all months. Check for details you previously deleted.</small>
    </div>`;
}

// Only mount one page of decrypted details, including on the final review.
// Use the original difference IDs so changing pages or filters keeps each choice.
export function mountTransfer(form, draft, review, blocked) {
  const { plan, selected } = draft;
  const find = (s) => form.querySelector(s);
  const list = find('.importList');
  const apply = find('.primary');
  const status = find('.importStatus');
  const pageSize = 12;
  let index = review ? 0 : draft.index;
  const kind = find('#importKind');
  const month = find('#importMonth');
  if (kind) kind.value = draft.kind;
  const items = review ? selectedChanges(plan, selected).items : plan;
  const byMonth = new Map();
  if (month) {
    // Dates are newest first. Determine the calendar boundary once per month.
    let first;
    for (const item of items) {
      if (!first || item.date < first) {
        first = firstOfMonth(item.date);
        byMonth.set(first, []);
      }
      byMonth.get(first).push(item);
    }
    month.add(new Option(t('All months'), ''));
    for (const key of byMonth.keys()) month.add(new Option(fmt(key, 'month'), key));
    month.value = draft.month || '';
    const options = find('.importOptions');
    options.open = !!draft.filtersOpen;
    options.ontoggle = () => { draft.filtersOpen = options.open; };
  }
  const scope = () => byMonth.get(month?.value) || items;
  function update() {
    if (review) return;
    find('.importOptions summary span').textContent =
      month.selectedOptions[0].textContent + ' · ' + kind.selectedOptions[0].textContent;
    status.textContent = isFa() ? number(selected.size) + ' مورد انتخاب شد' :
      selected.size + (selected.size === 1 ? ' detail selected' : ' details selected');
    apply.disabled = !selected.size;
    find('[data-pick=clear]').hidden = !selected.size;
    find('[data-pick=missing]').disabled = kind.value === 'replace' ||
      !scope().some((item) => !item.replace && !selected.has(item.id));
    find('.bulkImport small').hidden = kind.value === 'replace' || !scope().some(item => !item.replace);
  }
  function draw() {
    const visible = !kind || kind.value === 'all' ? scope() :
      scope().filter((item) => item.replace === (kind.value === 'replace'));
    const pages = Math.ceil(visible.length / pageSize);
    const slice = visible.slice(index * pageSize, (index + 1) * pageSize);
    let date;
    const html = slice.map((item) => {
      const heading = item.date === date ? '' :
        `<h3 id="importDate-${item.date}"><bdi>${fmt(item.date, 'day')}</bdi></h3>`;
      date = item.date;
      return heading + row(item, selected.has(item.id), review);
    }).join('');
    const page = isFa() ? `صفحه ${number(index + 1)} از ${number(pages)}` : `Page ${index + 1} of ${pages}`;
    const pagesView = (announce) => pages > 1 ? `<div class="row importPages">
      <button type="button" class="link" data-pick="prev" ${index ? '' : 'disabled'}>Previous</button>
      <span ${announce ? 'aria-live="polite"' : ''}>${page}</span>
      <button type="button" class="link" data-pick="next" ${index + 1 < pages ? '' : 'disabled'}>Next</button>
      </div>` : '';
    list.innerHTML = pagesView(true) + (html || '<p>No details in this group.</p>') + pagesView(false);
    localize(list);
    update();
  }
  form.onchange = (event) => {
    if (blocked() || review) return;
    const input = event.target;
    if (input === kind || input === month) {
      draft.kind = kind.value;
      draft.month = month.value;
      draft.index = index = 0;
      draw();
    } else if (input.hasAttribute('data-item')) {
      const id = Number(input.dataset.item);
      if (input.checked) selected.add(id);
      else selected.delete(id);
      update();
    }
  };
  form.onclick = (event) => {
    const action = event.target.closest('[data-pick]')?.dataset.pick;
    if (!action || blocked()) return;
    if (action === 'prev' || action === 'next') {
      index += action === 'next' ? 1 : -1;
      if (!review) draft.index = index;
      draw();
      const focus = list.querySelector(`[data-pick="${action}"]:enabled`) || list.querySelector('button:enabled');
      focus.focus({ preventScroll: true });
      list.scrollIntoView({block:'start'});
    } else if (!review) {
      if (action === 'clear') selected.clear();
      if (action === 'missing') for (const item of scope()) if (!item.replace) selected.add(item.id);
      draw();
    }
  };
  draw();
}

export function reviewIntro({ days, add, replace, items }) {
  const affectsCycles = items.some((item) => ['flow', 'context'].includes(item.field));
  return `<div class="changes"><div><b>${number(days)}</b>${t('Days affected')}</div>
    <div><b>${number(add)}</b>${t('New details')}</div><div><b>${number(replace)}</b>${t('Replacements')}</div></div>
    <p>Your calendar and reminder settings stay the same. No dates will be removed.</p>
    ${affectsCycles ? '<small>Flow and cycle changes can shift or pause estimates.</small>' : ''}`;
}
