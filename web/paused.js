import { blank, valid, validate } from './model.js';
import { readEntry, draftChanges } from './draft.js';
import { icon } from './icons.js';
import { t } from './language.js';

// Separate authenticated context from vault files. Only an encrypted payload
// and its random nonce survive in this window. Nothing is written to storage.
const purpose = new TextEncoder().encode('mahora:paused-entry:v1');
const lifetime = 30 * 60 * 1000;
const steps = ['flow','mood','pain','symptoms','impact','notes'];
const algorithm = iv => ({ name:'AES-GCM', iv, additionalData:purpose });

export function captureEntry(editor) {
  if (editor?.id !== 'entry' || !draftChanges(editor).length) return;
  return {
    date:editor.entryDate,
    step:editor.guideStep || null,
    answers:{...readEntry(editor), note:editor.elements.note.value || undefined},
  };
}

function checkDraft(draft) {
  const { date, step, answers } = draft;
  if (!valid(date) || (step !== null && !steps.includes(step)) ||
      !answers || answers.constructor !== Object) throw Error('Invalid entry');
  // Clearing every answer is a meaningful unsaved edit as well.
  if (Object.keys(answers).length) validate({...blank(),days:{[date]:answers}});
  return draft;
}

async function protect(draft, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(draft));
  try {
    const cipher = await crypto.subtle.encrypt(algorithm(iv),key,bytes);
    return {iv,cipher};
  } finally {
    bytes.fill(0);
  }
}

// A per-window, single-use slot. The lock path can drop the editor and key
// immediately, without awaiting encryption or postponing the lock deadline.
export function pausedEntry() {
  let slot, timer;
  function clear() {
    clearTimeout(timer);
    slot = undefined;
  }
  function keep(draft, key) {
    clear();
    const pending = protect(draft,key).catch(()=>null);
    slot = {pending, start:Date.now(), elapsed:performance.now()};
    timer = setTimeout(clear,lifetime);
    return pending.then(result=>!!result && slot?.pending === pending);
  }
  function current(item) {
    return item === slot && Date.now() >= item.start && Date.now()-item.start < lifetime &&
      performance.now()-item.elapsed < lifetime;
  }
  async function take(key) {
    const item = slot;
    if (!item) return;
    try {
      const sealed = await item.pending;
      if (!current(item)) return;
      if (!sealed) throw Error('Draft unavailable');
      const bytes = new Uint8Array(await crypto.subtle.decrypt(algorithm(sealed.iv),key,sealed.cipher));
      try {
        if (current(item)) return checkDraft(JSON.parse(new TextDecoder().decode(bytes)));
      } finally {
        bytes.fill(0);
      }
    } finally {
      if (item === slot) clear();
    }
  }
  return { keep, take, clear, get pending() { return !!slot; } };
}

export function pauseButton() {
  return `<button type="button" class="pauseEntry" data-do="pauseEntry">
    ${icon('lock')}<span><b>${t('Pause & lock')}</b>
    <small>${t('Lock just this window and keep the draft encrypted for 30 minutes. Closing or reloading clears it.')}</small></span>
    ${icon('right')}</button>`;
}
