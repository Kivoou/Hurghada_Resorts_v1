/**
 * Domain vocabulary: labels, filter groups and sort modes. Pure data (no icons,
 * no React) so it runs in Node unit tests and in the browser alike.
 * Icons are attached in the presentation layer (src/ui/icons.js).
 */

export const ZONES = [
  'El Gouna', 'Hurghada North', 'Hurghada Downtown', 'Hurghada South', 'Sahl Hasheesh', 'Makadi Bay', 'Soma Bay', 'Safaga',
];

export const FOOD_CONCEPTS = ['Ultra All Inclusive', 'All Inclusive', 'Full Board', 'Half Board', 'Bed & Breakfast'];

/** Two-letter monograms for dense rows. */
export const BOARD_MONOGRAM = {
  'Ultra All Inclusive': 'UA', 'All Inclusive': 'AI', 'Full Board': 'FB', 'Half Board': 'HB', 'Bed & Breakfast': 'BB',
};

export const PRICE_TIERS = [1, 2, 3, 4];
export const PRICE_WORDS = { 1: 'Budget', 2: 'Mid-range', 3: 'Upscale', 4: 'Luxury' };

export const BEACH_LABELS = {
  sandy: 'Sandy beach', house_reef: 'House reef', lagoon: 'Lagoon', pontoon: 'Pontoon', mixed: 'Sand & reef',
};

export const GUEST_LABELS = {
  family: 'Families', couples: 'Couples', adults_only: 'Adults only', divers: 'Divers', kitesurfers: 'Kitesurfers', budget: 'Budget',
};

export const FACILITY_LABELS = {
  aqua_park: 'Aqua park', kids_club: "Kids' club", dive_centre: 'Dive centre', kite_centre: 'Kite centre',
  spa: 'Spa', gym: 'Gym', accessible: 'Accessible',
};

export const SEA_ENTRY = {
  sand: 'Sandy entry', partly_coral: 'Partly coral', reef_plateau: 'Reef plateau, water shoes advised',
};

export const AI_STATUS = { included: 'Included', limited: 'Limited visits', extra: 'Extra charge', 'n/a': 'Not stated' };
export const DINING_LABELS = {
  restaurants: 'Restaurants (type not stated)', buffet: 'Buffet restaurants', a_la_carte: 'À la carte restaurants', bars: 'Bars', cafes: 'Cafés',
};

/** Evidence levels (docs/data/RUBRICS.md). */
export const LEVELS = {
  A: { label: 'Verified', hint: 'Read on the hotel\'s own page, or confirmed by two independent sources' },
  B: { label: 'Sourced', hint: 'Backed by an official page named in the source, or two independent providers' },
  C: { label: 'Single source', hint: 'One listing or summary, not confirmed elsewhere; not in the score' },
  E: { label: 'Estimate', hint: 'Worked out by a rule, e.g. price tier from the star rating; not researched' },
  X: { label: 'Conflict', hint: 'Sources disagree' },
};

/** A resort counts as recently renovated from this year on. */
export const RENOVATED_FROM = 2021;

export const SORT_OPTIONS = {
  match: 'Best match',
  score: 'Top rated',
  price: 'Lowest price',
  popular: 'Most reviewed',
  airport: 'Closest to airport',
  renovated: 'Recently renovated',
};

/** Fuzzy-search configuration (also read by the iOS bundle generator, ADR-0015). */
export const FUSE_OPTIONS = Object.freeze({
  keys: [
    { name: 'name', weight: 0.6 },
    { name: 'zone', weight: 0.25 },
    { name: 'food_concept', weight: 0.15 },
  ],
  threshold: 0.38,
  ignoreLocation: true,
  includeScore: true,
});

export const priceLabel = (tier) => '€'.repeat(tier);

/** Filter groups; `key` maps to store.filters. `needs` names the coverage counter in meta.json. */
export const FILTER_GROUPS = [
  { key: 'guestProfiles', title: 'Travelling as', options: Object.entries(GUEST_LABELS).map(([value, label]) => ({ value, label })) },
  { key: 'beachTypes', title: 'Beach', options: Object.entries(BEACH_LABELS).map(([value, label]) => ({ value, label })) },
  { key: 'zones', title: 'Area', options: ZONES.map((value) => ({ value, label: value })) },
  { key: 'priceTiers', title: 'Price', options: PRICE_TIERS.map((value) => ({ value, label: priceLabel(value) })) },
  { key: 'foodConcepts', title: 'Board', options: FOOD_CONCEPTS.map((value) => ({ value, label: value })) },
  { key: 'facilities', title: 'Facilities (all selected)', needs: 'aqua_park', unit: 'researched',
    options: ['aqua_park', 'kids_club', 'dive_centre', 'kite_centre'].map((value) => ({ value, label: FACILITY_LABELS[value] })) },
  { key: 'seaEntry', title: 'Sea entry', needs: 'sea_entry', unit: 'researched',
    options: Object.entries(SEA_ENTRY).map(([value, label]) => ({ value, label })) },
  { key: 'airport', title: 'Distance to airport', options: [20, 40, 80].map((value) => ({ value, label: `≤ ${value} km` })) },
  { key: 'minRating', title: 'Rating (score)', needs: 'ratings', unit: 'rated',
    options: [70, 80, 90].map((value) => ({ value, label: `${value}+` })) },
  { key: 'quality', title: 'Data', options: [
    { value: 'renovated', label: `Renovated ${RENOVATED_FROM}+` },
    { value: 'researched', label: 'Researched' },
  ] },
];

/** Human label for one filter value (rail pills, relaxers). */
export function filterValueLabel(key, value) {
  const group = FILTER_GROUPS.find((g) => g.key === key);
  return group?.options.find((o) => o.value === value)?.label ?? String(value);
}

/** Below 80 % coverage a filter only knows part of the list; the UI says so. */
export function coverageNote(group, meta) {
  if (!group.needs) return null;
  const count = meta.coverage[group.needs] ?? 0;
  return count / meta.total >= 0.8 ? null : `${group.unit} ${count}/${meta.total}`;
}

export const formatCount = (n) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
