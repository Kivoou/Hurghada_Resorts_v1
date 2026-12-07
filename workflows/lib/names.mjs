/** Name matching for overlaying curated tags onto rule-selected resorts. */

// Words that don't identify a resort: generic terms, places, and chain names shared by neighbours.
const GENERIC_WORDS = new Set(('resort resorts hotel hotels beach club spa aqua park aquapark waterpark bay the and of el al '
  + 'hurghada makadi sahl hasheesh hashesh gouna soma safaga abu naga red sea family star suites villas '
  + 'sunrise pickalbatros albatros jaz steigenberger serenity siva tui blue iberotel sentido labranda three corners').split(' '));
const nameTokens = (name) => new Set(name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !GENERIC_WORDS.has(w)));
export const sharesDistinctiveWord = (a, b) => [...nameTokens(a)].some((w) => nameTokens(b).has(w));
