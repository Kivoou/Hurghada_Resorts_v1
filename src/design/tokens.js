/**
 * Design tokens — single source of truth (spec §4.4, task T2.1).
 * Colours are OKLCH "L C H" triplets: wide-gamut aware (P3 displays render the
 * full chroma, sRGB displays gamut-map). `scripts/tokens.mjs` generates
 * src/design/tokens.css from this file and fails if a contrast pair regresses.
 *
 * Rule: a pastel is either a *fill with dark ink* or *ink on canvas*; the
 * `-ink` variants exist for text on the canvas.
 */

const semanticDusk = {
  mint: '0.86 0.085 162', aqua: '0.85 0.075 195', sky: '0.83 0.07 245', butter: '0.89 0.09 92',
  coral: '0.81 0.095 25', lavender: '0.82 0.075 298', sand: '0.87 0.06 78', peach: '0.85 0.075 55',
};

export const THEMES = {
  dusk: {
    scheme: 'dark',
    'bg-0': '0.325 0.028 268', // canvas: slate-blue dusk, deliberately not near-black
    'bg-1': '0.37 0.03 268', // surfaces
    'bg-2': '0.42 0.032 268', // raised / pressed
    'bg-3': '0.48 0.034 268', // hairline-strong / tracks
    'fg-1': '0.96 0.008 280',
    'fg-2': '0.85 0.018 280',
    'fg-3': '0.80 0.024 276',
    accent: '0.85 0.085 192',
    'accent-ink': '0.25 0.035 262', // ink on the accent fill
    'fill-ink': '0.25 0.035 262', // dark ink on pastel fills (both themes)
    ...semanticDusk,
    ...Object.fromEntries(Object.entries(semanticDusk).map(([k, v]) => [`${k}-ink`, v])),
    'map-bg': '0.31 0.032 245',
  },
  sand: {
    scheme: 'light',
    'bg-0': '0.962 0.008 80',
    'bg-1': '0.995 0.002 80',
    'bg-2': '0.93 0.012 80',
    'bg-3': '0.88 0.014 80',
    'fg-1': '0.25 0.025 265',
    'fg-2': '0.42 0.025 265',
    'fg-3': '0.50 0.022 265',
    accent: '0.52 0.09 200',
    'accent-ink': '0.99 0.005 200',
    'fill-ink': '0.25 0.035 262',
    ...semanticDusk,
    'mint-ink': '0.48 0.11 162', 'aqua-ink': '0.48 0.09 200', 'sky-ink': '0.48 0.12 250', 'butter-ink': '0.50 0.10 80',
    'coral-ink': '0.52 0.15 25', 'lavender-ink': '0.48 0.12 298', 'sand-ink': '0.50 0.08 70', 'peach-ink': '0.52 0.11 50',
    'map-bg': '0.93 0.02 220',
  },
};

/** Text/background pairs that must pass (WCAG 2.2 ratio, APCA |Lc|). */
export const CONTRAST_PAIRS = [
  ['fg-1', 'bg-0', 7, 75], ['fg-1', 'bg-1', 7, 75], ['fg-1', 'bg-2', 4.5, 60],
  ['fg-2', 'bg-1', 4.5, 60], ['fg-2', 'bg-0', 4.5, 60],
  ['fg-3', 'bg-1', 4.5, 45], ['fg-3', 'bg-0', 4.5, 45],
  ['accent', 'bg-1', 4.5, 45], ['accent-ink', 'accent', 4.5, 60],
  ...['mint', 'aqua', 'sky', 'butter', 'coral', 'lavender', 'sand', 'peach'].flatMap((c) => [
    ['fill-ink', c, 4.5, 60], // dark ink on pastel fill
    [`${c}-ink`, 'bg-1', 4.5, 45], // pastel ink on surface
  ]),
];

/** Semantic colour map (spec §2.2): which token encodes which meaning. */
export const BEACH_TONE = { sandy: 'sand', house_reef: 'coral', lagoon: 'aqua', pontoon: 'lavender', mixed: 'peach' };
export const SCORE_TONE = { emerald: 'mint', teal: 'aqua', sky: 'sky', amber: 'butter', rose: 'coral' };
export const AI_TONE = { included: 'mint', limited: 'butter', extra: 'coral', 'n/a': null };
export const LEVEL_TONE = { A: 'mint', B: 'sky', C: null, E: 'lavender', X: 'butter' };
export const ZONE_TONE = ['aqua', 'sky', 'lavender', 'peach', 'mint', 'butter', 'coral', 'sand'];
