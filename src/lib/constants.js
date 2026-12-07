import { Accessibility, Anchor, Baby, Droplets, Dumbbell, Fish, Flower2, Heart, Shell, Sparkles, Waves, Wallet, Wind, Wine } from 'lucide-react';

export const ZONES = [
  'El Gouna', 'Hurghada North', 'Hurghada Downtown', 'Hurghada South', 'Sahl Hasheesh', 'Makadi Bay', 'Soma Bay', 'Safaga',
];

export const FOOD_CONCEPTS = [
  'Ultra All Inclusive', 'All Inclusive', 'Full Board', 'Half Board', 'Bed & Breakfast',
];

export const PRICE_TIERS = [1, 2, 3, 4];

export const BEACH_TYPES = {
  sandy: { label: 'Sandy beach', icon: Waves },
  house_reef: { label: 'House reef', icon: Fish },
  lagoon: { label: 'Lagoon', icon: Shell },
  pontoon: { label: 'Pontoon', icon: Anchor },
  mixed: { label: 'Sand & reef', icon: Sparkles },
};

export const GUEST_PROFILES = {
  family: { label: 'Families', icon: Baby },
  couples: { label: 'Couples', icon: Heart },
  adults_only: { label: 'Adults only', icon: Wine },
  divers: { label: 'Divers', icon: Fish },
  kitesurfers: { label: 'Kitesurfers', icon: Wind },
  budget: { label: 'Budget', icon: Wallet },
};

export const FACILITIES = {
  aqua_park: { label: 'Aqua park', icon: Droplets },
  kids_club: { label: "Kids' club", icon: Baby },
  dive_centre: { label: 'Dive centre', icon: Fish },
  kite_centre: { label: 'Kite centre', icon: Wind },
  spa: { label: 'Spa', icon: Flower2 },
  gym: { label: 'Gym', icon: Dumbbell },
  accessible: { label: 'Accessible', icon: Accessibility },
};

export const SEA_ENTRY = {
  sand: 'Sandy entry',
  partly_coral: 'Partly coral',
  reef_plateau: 'Reef plateau, water shoes advised',
};

export const AI_STATUS = { included: 'Included', limited: 'Limited visits', extra: 'Extra charge', 'n/a': 'Not stated' };
export const DINING_LABELS = { restaurants: 'Restaurants (type not stated)', buffet: 'Buffet restaurants', a_la_carte: 'À la carte restaurants', bars: 'Bars', cafes: 'Cafés' };

/** Evidence levels (R2). */
export const LEVELS = {
  A: { label: 'Verified', hint: 'Read on the hotel\'s own page, or confirmed by two independent sources', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  B: { label: 'Sourced', hint: 'Backed by an official page named in the source, or two independent providers', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  C: { label: 'Single source', hint: 'One listing or summary, not confirmed elsewhere; not in the score', cls: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300' },
  E: { label: 'Estimate', hint: 'Worked out by a rule, e.g. price tier from the star rating; not researched', cls: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
  X: { label: 'Conflict', hint: 'Sources disagree', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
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

/** Filter groups rendered in the island; `key` maps to store.filters. */
export const FILTER_GROUPS = [
  { key: 'guestProfiles', title: 'Travelling as', options: Object.entries(GUEST_PROFILES).map(([value, o]) => ({ value, ...o })) },
  { key: 'beachTypes', title: 'Beach', options: Object.entries(BEACH_TYPES).map(([value, o]) => ({ value, ...o })) },
  { key: 'zones', title: 'Area', options: ZONES.map((value) => ({ value, label: value })) },
  { key: 'priceTiers', title: 'Price', options: PRICE_TIERS.map((value) => ({ value, label: '€'.repeat(value) })) },
  { key: 'foodConcepts', title: 'Board', options: FOOD_CONCEPTS.map((value) => ({ value, label: value })) },
  // Researched groups: `needs` names the coverage counter; below 80 % the title says how many resorts are covered.
  { key: 'facilities', title: 'Facilities (all selected)', needs: 'aqua_park', unit: 'researched',
    options: ['aqua_park', 'kids_club', 'dive_centre', 'kite_centre'].map((value) => ({ value, ...FACILITIES[value] })) },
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

export const formatCount = (n) =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const priceLabel = (tier) => '€'.repeat(tier);

/** Hex per scoreTone() tone — shared by SVG rings and Leaflet markers. */
export const TONE_HEX = {
  emerald: '#10b981',
  teal: '#14b8a6',
  sky: '#0ea5e9',
  amber: '#f59e0b',
  rose: '#f43f5e',
  unrated: '#a1a1aa',
};

/** One spring for every morph so the motion language stays consistent. */
export const SPRING = { type: 'spring', bounce: 0.16, duration: 0.5 };
