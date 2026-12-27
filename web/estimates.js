import { add, diff, estimateAtStart } from './model.js';
import { fmt, datedRange, monthInfo, parts, persian, range } from './dates.js';
import { firstWeekday } from './year.js';
import { btn } from './controls.js';
import { icon } from './icons.js';
import { t, number, isFa, localize } from './language.js';

// Reconstruct each window at the preceding start. The next interval, later
// flow days and today's usual-length preference must never enter its inputs.
export function reviewEstimates({ data, stats }, limit = 6) {
  if (![3, 6, 12].includes(limit)) throw Error('Invalid review limit');
  const rows = [];
  const totals = { early: 0, inside: 0, late: 0, skipped: 0 };
  if (!data.estimates || stats.paused) return { rows, totals };
  const cycles = stats.currentCycles;
  const first = stats.periods.length - cycles.length - 1;
  for (let i = cycles.length - 1; i >= 0 && rows.length < limit; i--) {
    const start = stats.periods[first + i].start;
    const inputs = cycles.slice(Math.max(0, i - 6), i);
    const { window, withheld } = estimateAtStart(start, inputs);
    const actual = stats.periods[first + i + 1].start;
    const offset = window
      ? Math.min(0, diff(actual, window.from)) + Math.max(0, diff(actual, window.to))
      : undefined;
    const result = !window ? 'skipped' : offset < 0 ? 'early' : offset > 0 ? 'late' : 'inside';
    totals[result]++;
    rows.push({ start, inputs, actual, window, withheld, offset, result });
  }
  return { rows, totals };
}

const dayCount = (n) => isFa() ? number(n) + ' روز' : n + (n === 1 ? ' day' : ' days');
const dates = (w) => `<bdi>${fmt(w.from, 'dated')}</bdi> – <bdi>${fmt(w.to, 'dated')}</bdi>`;
const lengths = (list) => list.map(number).join(' · ');

export function estimateSource(w) {
  if (!w.count) return t('Based on your usual cycle length.');
  if (isFa()) return `بر اساس ${number(w.count)} چرخهٔ اخیر`;
  return `Based on ${w.count} recent cycle${w.count === 1 ? '' : 's'}.`;
}

export function estimateLink(w) {
  return btn('estimateReview',`${icon('Calendar')}<span>${t('Possible next start')}
    <bdi>${range(w.from,w.to)}</bdi></span>${icon('right')}`,
    'estimateLink','aria-haspopup="dialog"');
}

// Keep every possible start equally prominent. No single date is a prediction.
function dateStrip(w, today, data) {
  const { offset, labels } = monthInfo(w.from,firstWeekday(data));
  const lead = (offset + parts(w.from).day - 1) % 7;
  const cells = labels.map(label => `<span aria-hidden="true">${label}</span>`);
  for (let i=0;i<lead;i++) cells.push('<i aria-hidden="true"></i>');
  for (let date=w.from;date<=w.to;date=add(date,1)) {
    const now = date === today;
    const name = (now ? t('Today') + ' · ' : '') + fmt(date,'full');
    cells.push(btn('reviewDate',fmt(date,'number'),'startDate',
      `value="${date}" aria-label="${name}" ${now?'aria-current="date"':''}`));
  }
  return `<div class="startStrip" role="group" aria-label="Possible start dates" ${persian()?'dir="rtl"':''}>
    ${cells.join('')}</div>`;
}

function currentRange({ stats, today, data }) {
  const w = stats.window;
  if (!w) {
    const missing = stats.last && !stats.boundary && !stats.currentCycles.length && !data.usual;
    const link = missing ? btn('estimateSettings',icon('settings')+'Set usual cycle length','link') :
      stats.day ? btn('reviewDate',icon('Calendar')+'View last logged start','link',`value="${stats.last.start}"`) : '';
    return `<section class="reviewNow noRange"><h3>No current estimate</h3><p>${t(stats.reason)}</p>${link}</section>`;
  }
  return `<section class="reviewNow">
    <h3>Possible start dates</h3>
    <strong><bdi>${datedRange(w.from,w.to)}</bdi></strong>
    <p>${today >= w.from ? t('Today is in this range.') + ' ' : ''}${t('Your period could start earlier or later.')}</p>
    ${dateStrip(w,today,data)}
    <small>Choose a day to open Calendar.</small>
  </section>`;
}

function calculation({ stats }) {
  const w = stats.window;
  const recent = stats.currentCycles.slice(-6);
  const source = w ? `
    <div class="estimateFacts"><span>${t(w.count?'Median cycle length':'Usual cycle length')}</span><b>${dayCount(w.center)}</b></div>
    <div class="estimateFacts"><span>Last period start</span><bdi>${fmt(stats.last.start,'dated')}</bdi></div>
    <p>${w.count ? 'The range extends at least three days on either side of this length and includes the shortest and longest cycles used.' :
      'The range extends three days on either side of your usual cycle length.'}</p>` : '';
  const inputs = recent.map((n,i) => {
    const d = stats.periods.at(i - recent.length - 1).start;
    return btn('reviewDate',`<bdi>${fmt(d,'dated')}</bdi><b>${dayCount(n)}</b>${icon('right')}`,
      'link',`value="${d}"`);
  }).reverse().join('');
  if (!w && !inputs) return '';
  return `<details class="reviewInputs"><summary>${icon('steps')}<span>${w ?
    t('How it’s calculated') + `<small>${estimateSource(w)}</small>` : t('Recent lengths in days')}</span>${icon('right')}</summary>
    ${source}
    ${inputs ? `<p>Each cycle runs from one period start to the next. Choose a start to check it in Calendar.</p>${inputs}` : ''}
    ${!w ? '<p>A range is skipped when there is no earlier cycle, a length falls outside 10–120 days, or the lengths differ by more than 14 days. These limits are only for estimates.</p>' : ''}
    </details>`;
}
function status(row) {
  if (!row.window) return t('No estimate');
  if (!row.offset) return t('In range');
  const days = dayCount(Math.abs(row.offset));
  if (isFa()) return days + (row.offset < 0 ? ' زودتر' : ' دیرتر');
  return days + (row.offset < 0 ? ' early' : ' late');
}

function comparisonRow(row) {
  const { actual, start, inputs, window, withheld, result } = row;
  const detail = window ? dates(window)
    : t(withheld === 'history' ? 'No earlier cycle length' : 'Earlier lengths were too variable or outside the limits');
  return `<details class="estimateRow ${result}" data-start="${actual}">
    <summary><span class="row"><bdi>${fmt(actual, 'dated')}</bdi><span class="estimateTag">${status(row)}</span>${icon('right')}</span>
    <small>${window ? t('Range') + ' · ' : ''}${detail}</small></summary>
    <div class="estimateDetail"><span>${t('Previous start')} · <bdi>${fmt(start, 'dated')}</bdi></span>
      ${inputs.length ? `<span>${t('Earlier lengths in days')} · <bdi>${lengths(inputs)}</bdi></span>` : ''}
      ${btn('reviewDate',icon('Calendar') + 'View logged start', 'link', `value="${actual}"`)}
    </div></details>`;
}

export function reviewHistory(state, limit = 6) {
  const { rows, totals } = reviewEstimates(state, limit);
  const scored = rows.length - totals.skipped;
  const options = [3, 6, 12].map((n) =>
    `<option value="${n}" ${n === limit ? 'selected' : ''}>${isFa() ? `تا ${number(n)} چرخه` : `Up to ${n} cycles`}</option>`
  ).join('');
  const count = isFa() ? `${number(totals.inside)} از ${number(scored)}` : `${totals.inside} of ${scored}`;
  const labels = { early:'Earlier', inside:'In range', late:'Later', skipped:'No estimate' };
  const values = Object.entries(labels).map(([key,label]) =>
    `<div class="${key}"><b>${number(totals[key])}</b>${t(label)}</div>`).join('');
  return `<div class="row reviewHeading"><h3>Past cycles</h3><select id="reviewLimit" aria-label="Cycles to review">${options}</select></div>
    <p>These ranges are recalculated from your current records. They can differ from what you saw at the time.</p>
    <div aria-live="polite" class="reviewScore">
      ${scored ? `<strong>${count}</strong> <span>logged starts in range</span>` : '<span>No ranges to compare yet</span>'}
      <div class="reviewTotals">${values}</div>
    </div>
    <p class="pastCaution">Past matches do not predict your next start.</p>
    <small>Only cycles with a range count toward the total. Early and late are measured from the nearest edge of the range.</small>
    <h3 class="reviewRowsLabel">Logged starts</h3>
    ${rows.map(comparisonRow).join('')}`;
}

export function estimateView(state) {
  const { stats, data } = state;
  if (!data.estimates || stats.paused) return `<p>${t(stats.reason)}</p>`;
  return `${currentRange(state)}
    <div class="estimateSections">
    ${calculation(state)}
    <details class="pastRanges"><summary>${icon('Insights')}${t('Compare past ranges')}${icon('right')}</summary>
    ${stats.currentCycles.length >= 2 ? '<section id="reviewHistory"></section>'
      : '<p>Log three period starts to compare a past range with the next recorded start. Only starts since your latest restart count.</p>'}
    <details class="reviewMethod"><summary>How this review works</summary>
    <p>Each range uses up to six earlier cycle lengths available on day one. The review ignores your usual length and cycles before your latest restart.</p>
    <p>A range is skipped when there is no earlier cycle, a length falls outside 10–120 days, or the lengths differ by more than 14 days. These limits are only for estimates.</p>
    <p>Missing or edited dates can change the results. Past matches cannot tell you the chance of a future match.</p></details>
    </details></div>
    <small class="rangeSafety">For planning only. Never use these ranges for contraception, fertility timing or diagnosis.</small>`;
}

export function mountEstimates(form,state,refresh=false) {
  // Keep the user's place if the local day changes while checking earlier starts.
  const body = form.querySelector('.body');
  const limit = Number(form.querySelector('#reviewLimit')?.value || 6);
  if (refresh) {
    const top = body.scrollTop;
    const focus = document.activeElement;
    const selector = d => d.dataset.start ? `[data-start="${d.dataset.start}"]` : '.'+d.classList[0];
    const open = [...form.querySelectorAll('details[open]')].map(selector);
    const target = focus.matches('summary') ? selector(focus.parentElement)+' > summary' :
      focus.matches('[data-do=reviewDate]') ? `[data-do=reviewDate][value="${focus.value}"]` :
      focus.id === 'reviewLimit' ? '#reviewLimit' : '';
    body.innerHTML = estimateView(state)+'<div role="alert" class="error"></div>';
    if (open.includes('.pastRanges') && body.querySelector('#reviewHistory'))
      body.querySelector('#reviewHistory').innerHTML = reviewHistory(state,limit);
    for (const name of open) {
      const details = body.querySelector('details'+name);
      if (details) details.open = true;
    }
    localize(body);
    body.scrollTop = top;
    if (!focus.isConnected) ((target && body.querySelector(target)) || form.querySelector('.modalhead button')).focus();
  }
  const past = form.querySelector('.pastRanges');
  const history = form.querySelector('#reviewHistory');
  if (!history) return;
  past.ontoggle = () => {
    if (!past.open || !form.isConnected || history.childElementCount) return;
    history.innerHTML = reviewHistory(state,limit);
    localize(history);
  };
}
