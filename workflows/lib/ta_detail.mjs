/** Tripadvisor detail kept in the dataset: sub-ratings (1–5), star spread and page URL. */
export const TA_SUB = { RATE_CLEANLINESS: 'cleanliness', RATE_VALUE: 'value', RATE_SLEEP: 'sleep', RATE_ROOM: 'rooms', RATE_LOCATION: 'location', RATE_SERVICE: 'service' };

/** Tripadvisor sub-ratings (1–5) and star spread [1★ … 5★] from the stored profile; null when absent. */
export function taDetail(ta) {
  const tr = ta?.profile?.traveler_ratings;
  const sub = {};
  for (const s of tr?.subratings ?? []) if (TA_SUB[s.type] && typeof s.rating === 'number') sub[TA_SUB[s.type]] = s.rating;
  const spread = tr?.breakdowns?.length ? [1, 2, 3, 4, 5].map((k) => tr.breakdowns.find((b) => b.rating === k)?.count ?? 0) : null;
  return { ta_sub: Object.keys(sub).length ? sub : null, ta_spread: spread && spread.some(Boolean) ? spread : null, ta_url: ta?.url ?? null };
}
