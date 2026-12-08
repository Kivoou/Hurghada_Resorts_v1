/** Persisted presentation preferences: appearance, map colour mode, table density, row and detail layouts. */
import { create } from 'zustand';
import { readJSON, writeJSON } from '../adapters/storage.js';
import { COLOUR_MODES, defaultColourMode } from '../domain/availability.js';
import { getDataset } from '../data/dataset.js';
import { CARD_VARIANTS, DETAIL_VARIANTS } from '../domain/layouts.js';

export const THEMES = { dusk: 'Dusk', sand: 'Sand', system: 'System' };
export const DENSITIES = { compact: 'Compact', regular: 'Regular', comfortable: 'Comfortable' };

const KEY = 'prefs';
const valid = (v) => v && typeof v === 'object';

export const usePrefs = create((set, get) => {
  const { value } = readJSON(KEY, {}, valid);
  const initial = {
    theme: value.theme in THEMES ? value.theme : 'dusk',
    colourMode: value.colourMode in COLOUR_MODES ? value.colourMode : defaultColourMode(getDataset().meta),
    density: value.density in DENSITIES ? value.density : 'regular',
    card: value.card in CARD_VARIANTS ? value.card : 'classic',
    detail: value.detail in DETAIL_VARIANTS ? value.detail : 'classic',
  };
  const persist = () => writeJSON(KEY, { theme: get().theme, colourMode: get().colourMode, density: get().density, card: get().card, detail: get().detail });
  return {
    ...initial,
    setTheme: (theme) => { set({ theme }); persist(); },
    setColourMode: (colourMode) => { set({ colourMode }); persist(); },
    setDensity: (density) => { set({ density }); persist(); },
    setCard: (card) => { if (card in CARD_VARIANTS) { set({ card }); persist(); } },
    setDetail: (detail) => { if (detail in DETAIL_VARIANTS) { set({ detail }); persist(); } },
  };
});
