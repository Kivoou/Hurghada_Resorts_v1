/**
 * Semantic colour mapping (spec §4.4). Every colour returned here has a
 * non-colour backup in the UI (label, icon or pattern); `null` means unknown
 * and renders hatched/dashed, never a band colour.
 */
import { scoreTone } from '../scoring.js';
import { BEACH_TONE, SCORE_TONE } from '../design/tokens.js';
import { completeness } from '../domain/insights.js';
import { BEACH_LABELS, PRICE_WORDS, priceLabel } from '../domain/catalog.js';

const PRICE_TONE = { 1: 'mint', 2: 'aqua', 3: 'lavender', 4: 'peach' };
const DATA_TONE = { 1: 'coral', 2: 'butter', 3: 'sky', 4: 'mint' };

export function toneFor(resort, mode) {
  switch (mode) {
    case 'beach': return BEACH_TONE[resort.decision_tags.beach_type] ?? null;
    case 'price': return PRICE_TONE[resort.price_tier] ?? null;
    case 'data': return DATA_TONE[completeness(resort).filled] ?? null;
    case 'score': return SCORE_TONE[scoreTone(resort.composite_score).tone] ?? null;
    default: return null;
  }
}

/** Legend rows for the map colour mode. */
export function legendFor(mode) {
  switch (mode) {
    case 'beach': return [...Object.entries(BEACH_TONE).map(([k, t]) => ({ tone: t, label: BEACH_LABELS[k] })), { tone: null, label: 'Not yet tagged' }];
    case 'price': return [...Object.entries(PRICE_TONE).map(([k, t]) => ({ tone: t, label: `${priceLabel(Number(k))} ${PRICE_WORDS[k]}` })), { tone: null, label: 'Unknown' }];
    case 'data': return [4, 3, 2, 1].map((n) => ({ tone: DATA_TONE[n], label: `${n} of 4 data parts` })).concat({ tone: null, label: 'None yet' });
    case 'score': return [['mint', '85+ Exceptional'], ['aqua', '75+ Excellent'], ['sky', '65+ Very good'], ['butter', '55+ Good'], ['coral', 'Mixed']]
      .map(([tone, label]) => ({ tone, label })).concat({ tone: null, label: 'Not yet rated' });
    default: return [];
  }
}

/** Tailwind classes per tone (kept literal so the JIT compiler sees them). */
export const TONE_BG = {
  mint: 'bg-mint', aqua: 'bg-aqua', sky: 'bg-sky', butter: 'bg-butter', coral: 'bg-coral', lavender: 'bg-lavender', sand: 'bg-sand', peach: 'bg-peach',
};
export const TONE_TEXT = {
  mint: 'text-mint-ink', aqua: 'text-aqua-ink', sky: 'text-sky-ink', butter: 'text-butter-ink', coral: 'text-coral-ink', lavender: 'text-lavender-ink', sand: 'text-sand-ink', peach: 'text-peach-ink',
};
export const TONE_SOFT = {
  mint: 'bg-mint/15', aqua: 'bg-aqua/15', sky: 'bg-sky/15', butter: 'bg-butter/15', coral: 'bg-coral/15', lavender: 'bg-lavender/15', sand: 'bg-sand/15', peach: 'bg-peach/15',
};
