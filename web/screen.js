import { isFa, number, localize } from './language.js';
import { icon } from './icons.js';

// Device-only preferences. No entry dates, activity records, or credentials.
export const screenKey = 'mahora-screen-v1';
export const lockSignal = 'mahora-lock-now';
export const delays = [1, 2, 5, 15];
export function screenPolicy(raw) {
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    /* Safe defaults for unreadable preferences. */
  }
  return {
    away: ['off', 'cover', 'lock'].includes(saved?.away) ? saved.away : 'cover',
    minutes: delays.includes(saved?.minutes) ? saved.minutes : 5,
    ...(saved?.recover === true ? { recover:true } : {}),
  };
}
export function readPolicy() {
  try {
    return screenPolicy(localStorage.getItem(screenKey));
  } catch {
    return screenPolicy(null);
  }
}
export function idleLabel(minutes) {
  return isFa() ? number(minutes) + ' دقیقه' : minutes + (minutes === 1 ? ' minute' : ' minutes');
}

export function screenForm(policy, encrypted) {
  const choice = (id, label, detail) => `<label class="awayChoice">
    <input type="radio" name="away" value="${id}" ${policy.away === id ? 'checked' : ''}>
    <span><b>${label}</b><small>${detail}</small></span></label>`;
  return `<fieldset class="awayOptions"><legend>When I switch away</legend>
  ${choice('cover', 'Cover the screen', encrypted
    ? 'Keep drafts open. Anyone can uncover the screen until the app locks.'
    : 'Keep drafts open. Anyone can uncover the screen without a passphrase.')}
  ${encrypted ? choice('lock', 'Lock immediately', 'Require the passphrase on return.') : ''}
  ${choice('off', 'Leave the screen as it is', 'Records may stay visible when you leave.')}
  </fieldset>
  ${
    encrypted
      ? `<label>Lock after inactivity<select name="minutes">${delays.map((n) => `<option value="${n}" ${policy.minutes === n ? 'selected' : ''}>${idleLabel(n)}</option>`).join('')}</select></label>
      <label class="awayChoice recoverChoice"><input name="recover" type="checkbox" ${policy.recover ? 'checked' : ''}>
        <span><b>Recover daily entries after locking</b>
        <small class="recoveryOn">Keep an unfinished entry encrypted in this window for 30 minutes after locking. Closing, reloading or replacing the journal clears it.</small>
        <small class="recoveryOff">When off, locking discards unsaved edits unless you choose “Pause & lock”. Other forms are always discarded.</small></span></label>`
      : `<p class="notice">Enable passphrase protection in Settings to require a password or set an inactivity timer.</p>`
  }
  <details class="privacyHelp"><summary>How screen privacy works</summary>
    ${encrypted ? '<small>The timer keeps running under the cover. “Lock now” also locks other open Mahora tabs in this profile.</small><small>Recovery only works for daily entries. Locking discards changes in all other forms.</small>' : ''}
    <small>Use the eye button or press Escape outside a dialog to hide the screen. This preference stays on this device.</small>
  </details>`;
}

// A modal cover makes the underlying page inert, including an open editor.
// The cover itself never holds references to drafts, dates or session keys.
export function screenCover({ onResume, onLock }) {
  let layer;
  function dismiss() {
    if (!layer) return;
    document.body.classList.remove('covered');
    layer.close();
    layer.remove();
    layer = null;
  }
  function raise() {
    if (!layer) return;
    if (layer.open) layer.close();
    layer.showModal();
  }
  function show(encrypted, waiting = false, locked = false) {
    if (!layer) {
      layer = document.createElement('dialog');
      layer.id = 'screenCover';
      layer.setAttribute('closedby', 'none');
      layer.setAttribute('aria-labelledby', 'coverTitle');
      layer.addEventListener('cancel', (event) => event.preventDefault());
      document.body.append(layer);
      document.body.classList.add('covered');
    }
    layer.innerHTML = `<div class="coverCard">
      <div class="coverIcon">${icon(waiting ? 'lock' : 'hide')}</div>
      <h1 id="coverTitle">${waiting ? 'Locking…' : 'Screen hidden'}</h1>
      ${
        waiting
          ? ''
          : `<p>${encrypted ? 'The inactivity timer is still running.' : locked ? 'Your records are still locked.' : 'Anyone can uncover this screen. Set a passphrase in Settings for protection.'}</p>
      <button type="button" class="primary" id="uncover">${icon('eye')}Show screen</button>
      ${encrypted ? '<button type="button" class="secondary" id="coverLock">Lock now</button>' : ''}`
      }
    </div>`;
    localize(layer);
    layer.querySelector('#uncover')?.addEventListener('click', onResume);
    layer.querySelector('#coverLock')?.addEventListener('click', onLock);
    if (!layer.open) raise();
  }
  return {
    show,
    dismiss,
    raise,
    get active() {
      return !!layer;
    },
  };
}
