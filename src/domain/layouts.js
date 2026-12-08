/**
 * Layout catalogue: 1 current + 5 alternatives for rows and for the detail
 * view. `rowH` (rem) is the fixed row height, shared with the boot skeleton
 * through html[data-card] so every layout keeps zero layout shift.
 */
export const CARD_VARIANTS = {
  k2: { label: 'Boarding pass', description: 'Score stub with all three platforms, key facts, top and flop', rowH: 24 },
  classic: { label: 'Classic', description: 'Completeness ring, tags, top upside, price and facility icons', rowH: 4.75 },
  scoreboard: { label: 'Scoreboard', description: 'Big score with HolidayCheck rating, reviews, stars, price and board', rowH: 4 },
  ledger: { label: 'Ledger', description: 'One line per resort with aligned columns, like a table', rowH: 3.25 },
  verdict: { label: 'Verdict', description: 'Leads with what guests praise and criticise most', rowH: 5.25 },
  facts: { label: 'Fact chips', description: 'Rooms, restaurants, board and facilities as yes / no / unknown chips', rowH: 4.25 },
  place: { label: 'Place', description: 'Distances to airport, town and sea, plus site size, as mini bars', rowH: 4.25 },
};

export const DETAIL_VARIANTS = {
  tabs: { label: 'Tabs', description: 'Score stub and key facts, then Ratings · Guests · Fit · Stay · Data' },
  classic: { label: 'Classic', description: 'Sections with jump navigation' },
  dashboard: { label: 'Dashboard', description: 'Every key number as a tile on one screen' },
  spec: { label: 'Spec sheet', description: 'Two-column data sheet; unknown fields grouped into one line' },
  reviews: { label: 'Review digest', description: 'Ratings and guest comments first, weighted by sources' },
  context: { label: 'In context', description: 'Every number ranked against all resorts and its area' },
  checklist: { label: 'Checklist', description: 'Traveller needs answered yes, no or unknown' },
};

export const cardRowHeight = (key) => (CARD_VARIANTS[key] ?? CARD_VARIANTS.k2).rowH;
