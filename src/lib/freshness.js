import { computeCompositeScore } from '../scoring.js';

/**
 * Google ratings are shown only for a limited time after they were fetched.
 * ASSUMPTION: 30 days. Verify against Google's current Places terms and adjust here.
 */
export const GOOGLE_MAX_AGE_DAYS = 30;

/** Hide an expired Google rating (and recompute the score without it). Pure; `now` injectable. */
export function applyFreshness(resort, now = Date.now()) {
  if (!resort.google_fetched_at || resort.google_rating == null) return resort;
  const ageDays = (now - Date.parse(resort.google_fetched_at)) / 86_400_000;
  if (ageDays <= GOOGLE_MAX_AGE_DAYS) return resort;
  const next = { ...resort, google_rating: null, google_count: null, google_expired: true };
  next.composite_score = computeCompositeScore(next);
  return next;
}
