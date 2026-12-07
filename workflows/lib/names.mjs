/** Name matching for overlaying curated tags onto rule-selected resorts. */

// Words that don't identify a resort: generic terms, places, and chain names shared by neighbours.
const GENERIC_WORDS = new Set(('resort resorts hotel hotels beach club spa aqua park aquapark waterpark bay the and of el al '
  + 'hurghada makadi sahl hasheesh hashesh gouna soma safaga abu naga red sea family star suites villas '
  + 'sunrise pickalbatros albatros jaz steigenberger serenity siva tui blue iberotel sentido labranda three corners').split(' '));
const nameTokens = (name) => new Set(name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !GENERIC_WORDS.has(w)));
export const sharesDistinctiveWord = (a, b) => [...nameTokens(a)].some((w) => nameTokens(b).has(w));

// ---- whole-name comparison (Google place names vs ours)
const FILLER = new Set(['hotel', 'hotels', 'resort', 'resorts', 'spa', 'the', 'and', 'by', 'hurghada', 'egypt']);
/** Lower-case, no accents, filler words removed, everything else glued: "Al Dau" == "ALDAU". */
export const compactName = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w)).join('');

/** Same hotel written differently: equal, or one contains the other (≥ 6 characters and ≥ 60 % of the longer). */
export function namesEquivalent(a, b) {
  const ca = compactName(a);
  const cb = compactName(b);
  if (!ca || !cb) return false;
  if (ca === cb) return true;
  const [short, long] = ca.length <= cb.length ? [ca, cb] : [cb, ca];
  return short.length >= 6 && short.length / long.length >= 0.6 && long.includes(short);
}
