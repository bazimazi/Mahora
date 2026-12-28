export const journalKey = 'mahora-v1';
const stale = 'Another window has made changes. Reload before editing.';
const unavailable = () => new DOMException('Journal storage unavailable', 'NotReadableError');

export function journalStore(native, storage = () => localStorage) {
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
  return {read,write,get issue() { return issue; }};
}
