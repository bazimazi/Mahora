import { add, bleeding, diff, valid } from './model.js';
import { fmt } from './dates.js';
import { btn, esc } from './controls.js';
import { icon } from './icons.js';
import { isFa, number, t } from './language.js';

// Only offer one-tap dates when the first-save decision is still ahead.
// An empty journal after deletion or Undo may already have a storage policy.
export function firstUse({data, stats, secret}) {
  return !secret && data.storage !== 'plain' && !data.usual && !stats.entries.length && !Object.keys(data.days).length;
}

export function startCard(today) {
  const choice = (date, label, name, style) => btn('startPeriod', t(label), style,
    `value="${date}" aria-label="${esc(t(name))}" aria-haspopup="dialog"`);
  const yesterday = add(today,-1);
  return `<section class="hero startCard">
    <div class="eyebrow">${icon('drop')}Track your cycle</div>
    <h2>When did your period start?</h2>
    <p>One date is enough to start.</p>
    <div class="startDates">
      ${choice(today,'Today','Period started today','primary')}
      ${valid(yesterday) ? choice(yesterday,'Yesterday','Period started yesterday','secondary') : ''}
      ${btn('period', icon('Calendar') + t('Pick dates'),'secondary','aria-haspopup="dialog"')}
    </div>
  </section>`;
}

// This preview is also used for a first mood, a multi-day edit and Settings.
// Only show dates from the pending change, never notes or individual answers.
export function firstSaveSummary(next) {
  const dates = Object.keys(next.days).filter(valid).sort();
  if (!dates.length) return t('Cycle settings');
  const first = dates[0], last = dates.at(-1);
  if (diff(last,first) + 1 !== dates.length)
    return isFa() ? number(dates.length) + ' روز انتخاب شده' : dates.length + ' days selected';
  const period = dates.every(d => bleeding(next.days[d]));
  const label = period ? (dates.length === 1 ? 'Period start' : 'Period days') : 'Journal';
  return `${t(label)} · <bdi>${fmt(first,'dated')}</bdi>` +
    (first === last ? '' : ` – <bdi>${fmt(last,'dated')}</bdi>`);
}

export function firstSaveView(next, passwordField) {
  return `<div class="firstPreview">${icon('Calendar')}<div><small>Ready to save on this device</small>
      <b>${firstSaveSummary(next)}</b></div></div>
    <p>A passphrase encrypts your records and turns on automatic locking.</p>
    ${passwordField('password', 'Passphrase', true)}
    <small id="passHint">Use at least 12 characters. A forgotten passphrase can’t be recovered.</small>
    ${passwordField('repeat', 'Repeat passphrase', true)}
    <details class="plainOption"><summary>Save without a passphrase</summary>
      <small>Anyone with access to this profile could read your records. You can turn on protection later.</small>
      ${btn('plain',icon('unlock')+'Save without encryption','danger')}
    </details>`;
}

export function mountFirstSave(form) {
  // Android WebView uses the localized placeholder as its accessible hint.
  // Keep the separate passphrase guidance immediately after the field.
  if (!form.elements.password.hasAttribute('placeholder'))
    form.elements.password.setAttribute('aria-describedby','passHint');
  const option = form.querySelector('.plainOption');
  option.ontoggle = () => {
    if (option.open && option.isConnected) option.scrollIntoView({block:'nearest'});
  };
  form.querySelector('.end .secondary').textContent = t('Back');
}
