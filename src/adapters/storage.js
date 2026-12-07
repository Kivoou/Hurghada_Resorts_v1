/**
 * Versioned localStorage adapter (degradation rows D7 and D8).
 * Reads never throw: corrupt or foreign data falls back to defaults.
 * Writes report failure so callers can roll back optimistic updates.
 */
const PREFIX = 'hr:v1:';

export function readJSON(key, fallback, validate = () => true) {
  try {
    const raw = globalThis.localStorage?.getItem(PREFIX + key);
    if (raw == null) return { value: fallback, corrupt: false };
    const value = JSON.parse(raw);
    return validate(value) ? { value, corrupt: false } : { value: fallback, corrupt: true };
  } catch {
    return { value: fallback, corrupt: true };
  }
}

/** @returns {boolean} true when persisted */
export function writeJSON(key, value) {
  try {
    globalThis.localStorage?.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
