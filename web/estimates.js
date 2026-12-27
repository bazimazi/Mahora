import { diff, estimateAtStart } from './model.js';
import { fmt } from './dates.js';
import { btn } from './controls.js';
import { icon } from './icons.js';
import { t, number, isFa } from './language.js';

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
  return `<details class="estimateRow ${result}">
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
    <small>Only cycles with a range count toward the total. Early and late are measured from the nearest edge of the range.</small>
    <h3 class="reviewRowsLabel">Logged starts</h3>
    ${rows.map(comparisonRow).join('')}`;
}

export function estimateView(state) {
  const { stats, data } = state;
  if (!data.estimates || stats.paused) return `<p>${t(stats.reason)}</p>`;
  const w = stats.window;
  const recent = stats.currentCycles.slice(-6);
  const current = w
    ? `<strong>${dates(w)}</strong><small>${t(w.count ? 'Median cycle length' : 'Usual cycle length')} · ${dayCount(w.center)}</small>`
    : `<p>${t(stats.reason)}</p>`;
  const inputs = recent.length ? `<details class="reviewInputs"><summary>Recent lengths in days</summary>
      ${recent.map((n, i) => {
        const d = stats.periods.at(i - recent.length - 1).start;
        return btn('reviewDate', `<bdi>${fmt(d, 'dated')}</bdi><b>${dayCount(n)}</b>${icon('right')}`,
          'link', `value="${d}"`);
      }).reverse().join('')}</details>` : '';
  return `<section class="reviewNow"><h3>Next period start</h3>${current}${inputs}</section>
    ${stats.currentCycles.length >= 2 ? `<section id="reviewHistory">${reviewHistory(state)}</section>`
      : '<p>Log three period starts to compare a past range with the next recorded start. Only starts since your latest restart count.</p>'}
    <details class="reviewMethod"><summary>How this review works</summary>
    <p>Each range uses up to six earlier cycle lengths available on day one. The review ignores your usual length and cycles before your latest restart.</p>
    <p>A range is skipped when there is no earlier cycle, a length falls outside 10–120 days, or the lengths differ by more than 14 days. These limits are only for estimates.</p>
    <p>Missing or edited dates can change the results. Past matches cannot tell you the chance of a future match.</p></details>
    <small>For planning only. Never use these ranges for contraception, fertility timing or diagnosis.</small>`;
}
