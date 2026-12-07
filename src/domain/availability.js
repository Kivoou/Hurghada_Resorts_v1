/**
 * Coverage-aware controls. A control whose data barely exists says why,
 * instead of silently returning nothing.
 */

/** Map colour modes; `needs` = coverage key in meta.json, `min` = share needed to be the default. */
export const COLOUR_MODES = {
  beach: { label: 'Beach' },
  price: { label: 'Price' },
  data: { label: 'Data' },
  score: { label: 'Score', needs: 'ratings' },
};

export const RATED_DEFAULT_SHARE = 0.3;

/** Score colours become the default only once ≥ 30 % of resorts are rated. */
export function defaultColourMode(meta) {
  return (meta.coverage.ratings ?? 0) / meta.total >= RATED_DEFAULT_SHARE ? 'score' : 'beach';
}

/** { enabled, reason } for sort options that depend on sparse data. */
export function sortAvailability(meta) {
  const rated = meta.coverage.ratings ?? 0;
  const note = rated === 0 ? `none rated yet (0/${meta.total})` : `${rated}/${meta.total} rated`;
  return {
    score: { enabled: rated > 0, reason: rated / meta.total < 0.8 ? note : null },
    popular: { enabled: rated > 0, reason: rated / meta.total < 0.8 ? note : null },
  };
}
