/**
 * Runtime dataset holder (ADR-0006: data ships as a hashed JSON file, not in
 * the JS bundle). main.jsx loads it before the app module graph is evaluated,
 * so stores can read it synchronously at import time.
 */
let current = null;

export function setDataset(resorts, meta) {
  current = { resorts, meta, byId: new Map(resorts.map((r) => [r.id, r])) };
}

export function getDataset() {
  if (!current) throw new Error('Dataset not loaded: call loadDataset() before importing the app');
  return current;
}
