export const journalKey = 'mahora-v1';
const stale = 'Another window has made changes. Reload before editing.';
const unavailable = () => new DOMException('Journal storage unavailable', 'NotReadableError');

export function journalStore(native, storage = () => localStorage) {
  function nativeValue() {
    const value = native.read();
    if (value === '!' || typeof value !== 'string') throw unavailable();
    return value === '-' ? null : value;
  }
  function forgetLegacy() {
    try {
      if (storage().getItem(journalKey) !== null) storage().removeItem(journalKey);
    } catch { /* The native snapshot stays authoritative. Retry on the next read. */ }
  }
  function read() {
    if (!native) return storage().getItem(journalKey);
    const saved = nativeValue();
    if (saved !== null) {
      forgetLegacy();
      return saved === '0' ? null : saved;
    }
    const legacy = storage().getItem(journalKey);
    if (legacy === null || !legacy.startsWith('{')) return legacy;
    // The bridge reports success only after rereading the file. On low disk
    // space allow the previous journal to be opened and exported unchanged.
    const result = native.replace('-', legacy);
    if (result === 'ok') forgetLegacy();
    if (result === 'changed') {
      const current = nativeValue();
      return current === '0' ? null : current;
    }
    return legacy;
  }
  function write(expected, next) {
    if (!native) {
      if (next === null) storage().removeItem(journalKey);
      else storage().setItem(journalKey, next);
      return;
    }
    const saved = nativeValue();
    const current = saved === null ? storage().getItem(journalKey) : saved === '0' ? null : saved;
    if (current !== expected) throw Error(stale);
    const result = native.replace(saved ?? '-', next ?? '0');
    if (result === 'changed') throw Error(stale);
    if (result !== 'ok') throw unavailable();
    forgetLegacy();
  }
  return {read,write};
}
