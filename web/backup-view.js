import { icon } from './icons.js';
import { btn } from './controls.js';
import { t, number, isFa } from './language.js';
import { fmt } from './dates.js';

function summary({total, coverage, comparison}, verified) {
  const matched = verified && comparison?.state === 'match';
  return `<div class="fileSummary ${verified ? 'verified' : ''}${matched ? ' matched' : ''}">
    ${icon(matched ? 'check' : verified ? 'Journal' : 'lock')}<div>
    ${verified ? '<strong>Backup opened</strong>' : ''}
    <b>${total} logged ${total === 1 ? 'day' : 'days'}</b>
    ${total ? `<small>${coverage}</small>` : ''}</div></div>`;
}

export function exportView(info, passwordField, recovery) {
  const explanation = recovery ? `<section class="recoveryInfo">
    <strong>This edit is still unsaved on this device.</strong>
    <p>The encrypted file includes your last save attempt, all other entries, notes and journal settings. Choose a new filename to keep earlier backups.</p>
    ${recovery.lock ? '<p>Leaving for the file picker can lock Mahora and close your draft.</p>' : ''}
    </section>` : `<details class="fileHelp"><summary>What’s in the file?</summary>
    <p>All saved entries, including notes, and your cycle and calendar settings. Reminders and unsaved drafts stay on this device.</p></details>`;
  return summary(info,false) + explanation + `
    ${passwordField('password','Backup passphrase',true)}
    ${passwordField('repeat','Repeat passphrase',true)}
    <small id="backupHint">Use at least 12 characters. A forgotten passphrase can’t be recovered.</small>
    ${recovery ? '<p id="recoveryStatus" role="status"></p>' : ''}`;
}

export function openFileView(pass) {
  return `<label class="filePicker">
    ${icon('Journal')}<span><b>Choose backup file</b><small>Mahora JSON · 10 MB max</small></span>${icon('right')}
    <input required name="file" type="file" aria-label="Choose backup file" aria-describedby="fileState">
    </label><small id="fileState" role="status">Checking a file won’t change your journal.</small>
    <div class="fileKey" hidden>${pass(false,'Backup passphrase')}</div>`;
}

export function mountFilePicker(form) {
  const {file,password} = form.elements;
  const picker = form.querySelector('.filePicker');
  const status = form.querySelector('#fileState');
  function choose() {
    const item = file.files[0];
    const valid = item?.size > 0 && item.size <= 10000000;
    password.value = '';
    password.disabled = !valid;
    form.querySelector('.fileKey').hidden = !valid;
    form.querySelector('.end').hidden = !valid;
    picker.classList.toggle('chosen',!!item);
    picker.querySelector('b').textContent = t(item ? 'Change file' : 'Choose backup file');
    file.setAttribute('aria-label',picker.querySelector('b').textContent);
    picker.querySelector('small').textContent = item ? item.name : t('Mahora JSON · 10 MB max');
    status.textContent = t('Checking a file won’t change your journal.');
    form.querySelector('.error').textContent = item && !valid ? t('Choose a nonempty backup up to 10 MB.') : '';
  }
  file.onchange = choose;
  choose();
}

function option(action, glyph, title, caption) {
  return btn(action,`${icon(glyph)}<span><b>${title}</b><small>${caption}</small></span>${icon('right')}`,'fileChoice');
}

function preferenceList(settings) {
  if (!settings.length) return '';
  return `<details class="backupSettings"><summary>Settings that would change</summary>
    <ul>${settings.map(label=>`<li>${t(label)}</li>`).join('')}</ul></details>`;
}

function coverageView({comparison}) {
  if (!comparison) return '';
  const {state,affected,settings} = comparison;
  const count = `<bdi>${number(affected)}</bdi>`;
  const title = {
    match:'All saved entries and journal settings match.',
    extra:'This backup includes your saved answers and more.',
    settings:'Your saved answers are included, but settings differ.',
    risk:isFa()
      ? `با بازیابی کامل، پاسخ‌های ${count} روز در این دستگاه تغییر می‌کنند یا پاک می‌شوند.`
      : `A full restore would replace or remove answers on ${count} ${affected===1 ? 'day' : 'days'}.`,
  }[state];
  return `<section class="backupCoverage" data-state="${state}">
    <strong>${t(title)}</strong>
    ${preferenceList(settings)}
    ${affected || settings.length ? btn('backupCurrent',t('Back up this journal first'),'link') : ''}
  </section>`;
}

export function verifiedView(info, canUnlock, hasDifferences, existing) {
  const selective = canUnlock ? option('compareLocked','lock','Unlock to compare',
    'Use this device’s passphrase to compare entries.') :
    hasDifferences ? option('selectImport','layers','Choose details to import',
      'Keep your journal and pick individual answers.') :
    '';
  return summary(info,true) + (existing ? coverageView(info) : '') + `<p>Your local records haven’t changed.</p>
    <div class="fileChoices">
    ${selective}
    ${option('reviewRestore','refresh',existing ? 'Review full restore' : 'Use this backup on this device',
      existing ? 'Replace all entries and cycle settings on this device.' : 'Bring over the complete journal and its settings.')}
    </div>${btn('close','Done','secondary')}`;
}

const groups = { add:'Added', replace:'Changed', remove:'Removed' };
export function restoreView(info, existing) {
  const { counts } = info;
  const comparison = !counts ? '<p>Current records are locked or unreadable. A comparison is unavailable.</p>' :
    !Object.values(counts).some(Boolean) ? '<p>Daily entries match.</p>' :
    `<div class="dateComparison">
      <small>Choose a count to see the dates.</small>
      <div class="changes">${Object.entries(groups).map(([key,title]) =>
        `<button type="button" data-dates="${key}" aria-pressed="false" aria-controls="affectedDates"
         ${counts[key] ? '' : 'disabled'}><b>${counts[key]}</b>${title}</button>`).join('')}</div>
      <div id="affectedDates" hidden></div></div>`;
  return summary(info,true) + (existing ? comparison + preferenceList(info.comparison?.settings || []) : '') +
    `<div class="restoreWarning">${existing ? '<strong>This replaces all entries and cycle settings on this device.</strong>' : ''}
    <p>The backup passphrase becomes your app lock. This device’s reminder stays unchanged.</p></div>` +
    (existing ? '<label>Type REPLACE to continue<input required name="confirmation" pattern="REPLACE" autocomplete="off" dir="ltr" spellcheck="false" autocapitalize="characters"></label>' :
    '<label class="option"><input type="checkbox" name="useBackup" required>Use this backup on this device</label>');
}

export function mountRestore(form, changes) {
  const buttons = [...form.querySelectorAll('[data-dates]')];
  const panel = form.querySelector('#affectedDates');
  let active, start;
  const size = 8;
  function draw() {
    const dates = changes[active];
    const end = Math.min(start + size,dates.length);
    const range = isFa() ? `${number(start+1)} تا ${number(end)} از ${number(dates.length)}` :
      `${start+1}–${end} of ${dates.length}`;
    panel.querySelector('strong').textContent = t(groups[active]) + ' · ' + range;
    panel.querySelector('ul').innerHTML = dates.slice(dates.length-end,dates.length-start).reverse()
      .map(date => `<li><bdi>${fmt(date,'day')}</bdi></li>`).join('');
    const prev = panel.querySelector('[data-page=prev]');
    const next = panel.querySelector('[data-page=next]');
    prev.hidden = next.hidden = dates.length <= size;
    prev.disabled = start === 0;
    next.disabled = end === dates.length;
  }
  if (panel) {
    panel.innerHTML = `<div class="row"><button type="button" class="link" data-page="prev">${t('Previous')}</button>
      <strong role="status"></strong><button type="button" class="link" data-page="next">${t('Next')}</button></div><ul></ul>`;
    for (const button of buttons) button.onclick = () => {
      active = active === button.dataset.dates ? null : button.dataset.dates;
      start = 0;
      for (const item of buttons) item.setAttribute('aria-pressed',item.dataset.dates === active);
      panel.hidden = !active;
      if (active) draw();
    };
    for (const button of panel.querySelectorAll('button')) button.onclick = () => {
      start += button.dataset.page === 'prev' ? -size : size;
      draw();
      if (button.disabled) panel.querySelector('button:enabled').focus({preventScroll:true});
    };
  }
  const action = form.querySelector('.end .primary');
  form.oninput = () => { action.disabled = !confirmed(form); };
  form.oninput();
}

export function confirmed(form) {
  const {confirmation, useBackup} = form.elements;
  return confirmation ? confirmation.value === 'REPLACE' : !!useBackup?.checked;
}
