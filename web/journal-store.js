export const journalKey = 'mahora-v1';
const stale = 'Another window has made changes. Reload before editing.';
const unavailable = () => new DOMException('Journal storage unavailable', 'NotReadableError');

export function journalStore(native, storage = () => localStorage, events = globalThis.window) {
  let issue = null;
  let nativeReady = false;
  function nativeValue() {
    nativeReady = false;
    const value = native.read();
    if (value === '!' || typeof value !== 'string') throw unavailable();
    nativeReady = value !== '-' && value !== '0';
    return value === '-' ? null : value;
  }
  function forgetLegacy() {
    try {
      if (storage().getItem(journalKey) !== null) storage().removeItem(journalKey);
      issue = null;
    } catch { issue = 'cleanup'; }
  }
  function read() {
    if (!native) return storage().getItem(journalKey);
    const saved = nativeValue();
    if (saved !== null) {
      forgetLegacy();
      return saved === '0' ? null : saved;
    }
    const legacy = storage().getItem(journalKey);
    if (legacy === null || !legacy.startsWith('{')) {
      issue = null;
      return legacy;
    }
    // The bridge reports success only after rereading the file. On low disk
    // space allow the previous journal to be opened and exported unchanged.
    const result = native.replace('-', legacy);
    if (result === 'ok') forgetLegacy();
    if (result === 'changed') {
      const current = nativeValue();
      if (current === null) throw unavailable();
      forgetLegacy();
      return current === '0' ? null : current;
    }
    if (result !== 'ok') issue = 'migration';
    return legacy;
  }
  function write(expected, next) {
    if (!native) {
      if (storage().getItem(journalKey) !== expected) throw Error(stale);
      if (next === null) storage().removeItem(journalKey);
      else storage().setItem(journalKey, next);
      return;
    }
    // JournalStore.replace reads and compares the entire file under its
    // writer lock. Avoid sending that same file back across the bridge
    // for a second check. Empty and migrating stores need their sentinel.
    let saved = expected;
    if (!nativeReady || expected === null) {
      saved = nativeValue();
      const current = saved === null ? storage().getItem(journalKey) : saved === '0' ? null : saved;
      if (current !== expected) throw Error(stale);
    }
    const result = native.replace(saved ?? '-', next ?? '0');
    if (result === 'changed') throw Error(stale);
    if (result !== 'ok') throw unavailable();
    nativeReady = next !== null;
    forgetLegacy();
  }
  function canWriteEdit() {
    return nativeReady && !issue && typeof native?.beginReplace === 'function' &&
      typeof native.writeStatus === 'function';
  }
  async function writeEdit(expected, next) {
    if (!canWriteEdit() || !expected || !next) throw unavailable();
    const ticket = native.beginReplace(expected, next);
    if (!ticket) throw unavailable();
    // Do not infer success or failure from elapsed time. The native writer
    // might still be syncing, even after the screen has been covered.
    let delay = 12;
    for (;;) {
      // A completion event is only a wake-up hint. Lost, stale or duplicate
      // notifications cannot replace verification of this exact ticket.
      await new Promise(resolve => {
        const wake = () => {
          clearTimeout(timer);
          events?.removeEventListener('mahora-write-ready',wake);
          resolve();
        };
        const timer = setTimeout(wake,delay);
        events?.addEventListener('mahora-write-ready',wake);
      });
      const status = native.writeStatus(ticket);
      if (status === 'ok') return true;
      if (status === 'changed') return false;
      if (status !== 'pending') throw unavailable();
      delay = Math.min(120, delay * 2);
    }
  }
  return {read,write,canWriteEdit,writeEdit,get issue() { return issue; }};
}
