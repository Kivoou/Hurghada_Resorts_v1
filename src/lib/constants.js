import { Anchor, Baby, Fish, Heart, Shell, Sparkles, Waves, Wallet, Wind, Wine } from 'lucide-react';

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

export const SORT_OPTIONS = {
  match: 'Best match',
  score: 'Top rated',
  price: 'Lowest price',
  popular: 'Most reviewed',
};

/** Filter groups rendered in the island; `key` maps to store.filters. */
export const FILTER_GROUPS = [
  { key: 'guestProfiles', title: 'Travelling as', options: Object.entries(GUEST_PROFILES).map(([value, o]) => ({ value, ...o })) },
  { key: 'beachTypes', title: 'Beach', options: Object.entries(BEACH_TYPES).map(([value, o]) => ({ value, ...o })) },
  { key: 'zones', title: 'Area', options: ZONES.map((value) => ({ value, label: value })) },
  { key: 'priceTiers', title: 'Price', options: PRICE_TIERS.map((value) => ({ value, label: '€'.repeat(value) })) },
  { key: 'foodConcepts', title: 'Board', options: FOOD_CONCEPTS.map((value) => ({ value, label: value })) },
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
