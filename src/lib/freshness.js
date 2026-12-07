import { computeCompositeScore } from '../scoring.js';

/**
 * How long a fetched Google rating is shown, in days. `null` = no limit (current setting:
 * the owner lifted the 30-day limit). Google's Places terms may restrict how long ratings
 * and review counts may be kept; that is the owner's call. Set a number to bring the limit back.
 */
export const GOOGLE_MAX_AGE_DAYS = null;

/** Hide a Google rating older than `maxAgeDays` (and recompute the score without it). Pure; `now` injectable. */
export function applyFreshness(resort, now = Date.now(), maxAgeDays = GOOGLE_MAX_AGE_DAYS) {
  if (maxAgeDays == null) return resort;
  if (!resort.google_fetched_at || resort.google_rating == null) return resort;
  const ageDays = (now - Date.parse(resort.google_fetched_at)) / 86_400_000;
  if (ageDays <= maxAgeDays) return resort;
  const next = { ...resort, google_rating: null, google_count: null, google_expired: true };
  next.composite_score = computeCompositeScore(next);
  return next;
}
