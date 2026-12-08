/**
 * Lightweight natural-language query parser.
 * "family resort with house reef in makadi, cheap" →
 *   intents { guestProfiles:[family], beachTypes:[house_reef], zones:[Makadi Bay], priceTiers:[1,2] }
 *   freeText ""   (left-over words go to Fuse fuzzy search)
 */

/** [phrase(s), filterKey, value(s)] — longer phrases are matched first. */
export const LEXICON = [
  [['ultra all inclusive', 'ultra all-inclusive', 'ultra ai', 'uai', 'ultra'], 'foodConcepts', 'Ultra All Inclusive'],
  [['all inclusive', 'all-inclusive', 'ai'], 'foodConcepts', 'All Inclusive'],
  [['half board', 'halfboard', 'hb'], 'foodConcepts', 'Half Board'],
  [['full board', 'fullboard', 'fb'], 'foodConcepts', 'Full Board'],
  [['bed and breakfast', 'bed & breakfast', 'b&b', 'breakfast'], 'foodConcepts', 'Bed & Breakfast'],

  [['house reef', 'housereef', 'reef', 'coral'], 'beachTypes', 'house_reef'],
  [['sandy', 'sand', 'sand beach'], 'beachTypes', 'sandy'],
  [['lagoon', 'lagoons'], 'beachTypes', 'lagoon'],
  [['pontoon', 'jetty', 'pier'], 'beachTypes', 'pontoon'],

  [['adults only', 'adults-only', 'adult only', 'no kids', 'adults', 'adult'], 'guestProfiles', 'adults_only'],
  [['family', 'families', 'kids', 'kid', 'children', 'child', 'toddler'], 'guestProfiles', 'family'],
  [['couple', 'couples', 'romantic', 'honeymoon'], 'guestProfiles', 'couples'],
  [['diving', 'divers', 'diver', 'dive', 'snorkel', 'snorkeling', 'snorkelling', 'scuba'], 'guestProfiles', 'divers'],
  [['kitesurf', 'kitesurfing', 'kitesurfers', 'kite', 'kiting', 'windsurf'], 'guestProfiles', 'kitesurfers'],

  [['aqua park', 'aquapark', 'water park', 'waterpark', 'water slides', 'slides'], 'facilities', 'aqua_park'],
  [['kids club', "kids' club", 'kidsclub', "children's club", 'mini club'], 'facilities', 'kids_club'],
  [['dive center', 'dive centre', 'diving center', 'diving centre'], 'facilities', 'dive_centre'],
  [['kite center', 'kite centre', 'kite school'], 'facilities', 'kite_centre'],
  [['no water shoes', 'sandy entry', 'sand entry', 'easy sea entry'], 'seaEntry', 'sand'],
  [['reef plateau'], 'seaEntry', 'reef_plateau'],
  [['near airport', 'close to airport', 'near the airport'], 'airport', 20],
  [['top rated', 'highly rated', 'excellent'], 'minRating', 80],
  [['renovated', 'newly renovated', 'refurbished'], 'quality', 'renovated'],

  [['cheap', 'budget', 'affordable', 'low cost', 'inexpensive'], 'priceTiers', [1, 2]],
  [['mid range', 'mid-range', 'midrange', 'moderate'], 'priceTiers', [2, 3]],
  [['luxury', 'luxurious', 'premium', '5 star', '5-star', 'five star', 'upscale'], 'priceTiers', [4]],

  [['el gouna', 'gouna'], 'zones', 'El Gouna'],
  [['hurghada north', 'north hurghada', 'north'], 'zones', 'Hurghada North'],
  [['hurghada downtown', 'downtown', 'sakkala', 'dahar', 'city'], 'zones', 'Hurghada Downtown'],
  [['hurghada south', 'south hurghada', 'south', 'village road', 'magawish'], 'zones', 'Hurghada South'],
  [['sahl hasheesh', 'sahl hashish', 'hasheesh'], 'zones', 'Sahl Hasheesh'],
  [['makadi bay', 'makadi'], 'zones', 'Makadi Bay'],
  [['soma bay', 'soma'], 'zones', 'Soma Bay'],
  [['safaga', 'port safaga'], 'zones', 'Safaga'],
];

export const STOPWORDS = new Set([
  'a', 'an', 'and', 'the', 'with', 'for', 'in', 'at', 'near', 'on', 'of', 'to', 'by', 'or', 'me', 'my', 'i',
  'want', 'need', 'looking', 'show', 'find', 'some', 'good', 'best', 'great', 'nice', 'top',
  'resort', 'resorts', 'hotel', 'hotels', 'place', 'stay', 'beach', 'hurghada', 'egypt', 'red', 'sea',
]);

// Flatten + sort by phrase length so "ultra all inclusive" wins over "all inclusive".
const ENTRIES = LEXICON.flatMap(([phrases, key, value]) => phrases.map((phrase) => ({ phrase, key, value })))
  .sort((a, b) => b.phrase.length - a.phrase.length);

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = ENTRIES.map((entry) => ({
  ...entry,
  regex: new RegExp(`(^|[^a-z0-9&])${escapeRegExp(entry.phrase)}(?=$|[^a-z0-9&])`, 'g'),
}));

export const emptyIntents = () => ({
  zones: [], priceTiers: [], foodConcepts: [], beachTypes: [], guestProfiles: [],
  facilities: [], seaEntry: [], airport: [], minRating: [], quality: [],
});

/**
 * @param {string} query
 * @returns {{ intents: ReturnType<typeof emptyIntents>, freeText: string, matchedPhrases: string[] }}
 */
export function parseQuery(query) {
  const intents = emptyIntents();
  const matchedPhrases = [];
  let text = ` ${query.toLowerCase().trim()} `;

  for (const { phrase, key, value, regex } of PATTERNS) {
    regex.lastIndex = 0;
    if (!regex.test(text)) continue;
    regex.lastIndex = 0;
    text = text.replace(regex, '$1 ');
    matchedPhrases.push(phrase);
    for (const v of [value].flat()) if (!intents[key].includes(v)) intents[key].push(v);
  }

  const freeText = text
    .split(/[^a-z0-9&'-]+/)
    .filter((token) => token && !STOPWORDS.has(token))
    .join(' ');

  return { intents, freeText, matchedPhrases };
}
