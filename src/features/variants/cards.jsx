/**
 * Row layouts (1 + 5). Each body renders inside the shared row button
 * (ResortRow), fits its fixed --row-h exactly and keeps: an <h3> title with
 * the shared layoutId, a role="img" score with a text label, and the
 * shortlist/compare marks. Unknown values read "–"/"?" — never a guess.
 */
import { motion } from 'framer-motion';
import { BedDouble, Building2, Plane, Ruler, Star, ThumbsDown, ThumbsUp, Utensils, Waves } from 'lucide-react';
import { ScorePill } from '../../ui/ScorePill.jsx';
import { Tag } from '../../ui/Chip.jsx';
import { BEACH_ICONS, FACILITY_ICONS, GUEST_ICONS } from '../../ui/icons.js';
import { BEACH_LABELS, BOARD_MONOGRAM, FACILITY_LABELS, GUEST_LABELS, formatCount } from '../../domain/catalog.js';
import { diningSummary, facilityStates, prosCons, ratingSummary } from '../../domain/profile.js';
import { HcRating, Marks, MicroBar, PriceText, ScoreBadge } from './atoms.jsx';
import { STATS } from './stats.js';
import { cn } from '../../lib/cn.js';

// `leading-tight` goes last: tailwind-merge drops a line-height that precedes a font-size class.
const Title = ({ resort, className }) => (
  <motion.h3 layoutId={`title-${resort.id}`} id={`row-title-${resort.id}`}
    className={cn('truncate font-semibold tracking-[-0.01em]', className ?? 'text-base', 'leading-tight')}>
    {resort.name}
  </motion.h3>
);
const Dot = () => <span aria-hidden="true" className="text-ink-3">·</span>;
const km = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`;

/* ------------------------------------------------------------------ Classic */
export function ClassicCard({ resort, shortlisted, comparing }) {
  const { id, decision_tags: tags } = resort;
  const facts = resort.research?.facts ?? {};
  const BeachIcon = tags.beach_type ? BEACH_ICONS[tags.beach_type] : null;
  const profile = tags.guest_profile[0];
  const facilityKeys = ['aqua_park', 'kids_club', 'dive_centre', 'kite_centre', 'spa'].filter((k) => facts[k]?.v === true).slice(0, 3);
  const topUpside = resort.research?.upsides[0]?.t;
  const { hc } = ratingSummary(resort);
  return (
    <>
      <ScorePill resort={resort} layoutId={`score-${id}`} />
      <div className="min-w-0 flex-1">
        <Title resort={resort} />
        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-2">
          <span className="truncate">{resort.zone}</span>
          {resort.food_concept && <><Dot /><abbr title={resort.food_concept} className="no-underline font-semibold">{BOARD_MONOGRAM[resort.food_concept]}</abbr></>}
          <Dot />
          <span className="inline-flex shrink-0 items-center gap-0.5 num" title="Straight-line distance to Hurghada Airport"><Plane className="size-3" aria-label="Airport" />{Math.round(resort.distances.airport_km)} km</span>
        </p>
        <div className="mt-1 flex min-w-0 items-center gap-1 overflow-hidden">
          {BeachIcon && <Tag icon={BeachIcon} label={BEACH_LABELS[tags.beach_type]} />}
          {profile && (BeachIcon
            ? <Tag icon={GUEST_ICONS[profile]} label="" role="img" aria-label={GUEST_LABELS[profile]} title={GUEST_LABELS[profile]} className="px-1" />
            : <Tag icon={GUEST_ICONS[profile]} label={GUEST_LABELS[profile]} />)}
          {!BeachIcon && !profile && <Tag label="Not yet tagged" className="bg-transparent px-0 text-ink-3" />}
          {topUpside && <span data-testid="card-upside" className="ml-0.5 min-w-0 truncate text-2xs text-mint-ink">✓ {topUpside}</span>}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 self-stretch py-0.5 text-right">
        {resort.google_rating != null ? (
          <span className="flex items-center gap-0.5 text-sm font-semibold num">
            <Star className="size-3 fill-butter text-butter" aria-hidden="true" />{resort.google_rating.toFixed(1)}
            <span className="text-2xs font-normal text-ink-3">{formatCount(resort.google_count)}</span>
          </span>
        ) : hc ? (
          <span data-testid="card-rating" className="text-2xs text-ink-2"><HcRating resort={resort} /></span>
        ) : (
          <span data-testid="rating-pending" className="text-2xs text-ink-3">Ratings pending</span>
        )}
        {resort.price_tier != null ? <PriceText tier={resort.price_tier} className="text-xs" />
          : resort.stars ? <span className="text-xs font-semibold text-ink-3" aria-label={`${resort.stars} stars`}>{resort.stars}★</span> : null}
        <span className="mt-auto flex items-center gap-1 text-ink-3">
          {facilityKeys.length > 0 && (
            <span data-testid="card-facilities" className="flex gap-0.5">
              {facilityKeys.map((k) => { const Icon = FACILITY_ICONS[k]; return <Icon key={k} className="size-3" aria-label={FACILITY_LABELS[k]} />; })}
            </span>
          )}
          <Marks shortlisted={shortlisted} comparing={comparing} />
        </span>
      </div>
    </>
  );
}

/* --------------------------------------------------------------- Scoreboard */
export function ScoreboardCard({ resort, shortlisted, comparing }) {
  const { reviews, band, score } = ratingSummary(resort);
  return (
    <>
      <ScoreBadge resort={resort} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <Title resort={resort} className="min-w-0 flex-1 text-base" />
          <Marks shortlisted={shortlisted} comparing={comparing} />
        </div>
        <p className="mt-0.5 flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap text-xs text-ink-2">
          <span className={cn('font-semibold', score == null ? 'text-ink-3' : 'text-ink')}>{band.label}</span>
          <Dot />
          <HcRating resort={resort} />
          <Dot />
          <span className="num" aria-label={resort.stars ? `${resort.stars} stars` : 'Stars unknown'}>{resort.stars ? `${resort.stars}★` : '?★'}</span>
          <Dot />
          <PriceText tier={resort.price_tier} />
          <Dot />
          <abbr title={resort.food_concept ?? 'Board unknown'} className={cn('no-underline font-semibold', !resort.food_concept && 'text-ink-3')}>{resort.food_concept ? BOARD_MONOGRAM[resort.food_concept] : 'B?'}</abbr>
          <Dot />
          <span className="truncate">{resort.zone}</span>
        </p>
        <p className="sr-only">{reviews ? `${reviews} reviews in total` : 'No reviews yet'}</p>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------- Ledger */
/** Ledger column widths, shared with the header row in ResortList (LEDGER_COLUMNS). */
const Cell = ({ label, children, className, unknown }) => (
  <span title={label} className={cn('shrink-0 text-right text-xs num', unknown ? 'text-ink-3' : 'text-ink-2', className)}>
    <span className="sr-only">{label}: </span>{children}
  </span>
);
/** Header row shown above the list in the Ledger layout (visual; each cell also carries its own label). */
export function LedgerHeader() {
  const h = 'shrink-0 text-right';
  return (
    <div aria-hidden="true" className="mx-2.5 flex items-center gap-2.5 pb-1 pl-3 pr-2.5 text-3xs font-semibold uppercase tracking-wider text-ink-3">
      <span className="w-9 shrink-0 text-left">Score</span>
      <span className="min-w-0 flex-1">Resort</span>
      <span className={cn(h, 'w-6')}>HC</span>
      <span className={cn(h, 'w-9')}>Price</span>
      <span className={cn(h, 'w-5')}>Bd</span>
      <span className={cn(h, 'w-7')}>Rms</span>
      <span className={cn(h, 'w-6')}>km✈</span>
    </div>
  );
}

export function LedgerCard({ resort, shortlisted, comparing }) {
  const { hc } = ratingSummary(resort);
  const rooms = resort.research?.facts?.rooms?.v ?? null;
  return (
    <>
      <ScoreBadge resort={resort} size="sm" />
      <div className="min-w-0 flex-1">
        <Title resort={resort} className="text-sm" />
        <p className="flex min-w-0 items-center gap-1 truncate text-2xs text-ink-3">{resort.zone}<Marks shortlisted={shortlisted} comparing={comparing} /></p>
      </div>
      <Cell label="HolidayCheck of 6" unknown={!hc} className="w-6">{hc ? hc.rating.toFixed(1) : '–'}</Cell>
      <Cell label="Price" unknown={resort.price_tier == null} className="w-9">{resort.price_tier != null ? <PriceText tier={resort.price_tier} className="text-[0.6rem] tracking-normal" /> : '–'}</Cell>
      <Cell label="Board" unknown={!resort.food_concept} className="w-5">{resort.food_concept ? BOARD_MONOGRAM[resort.food_concept] : '–'}</Cell>
      <Cell label="Rooms" unknown={rooms == null} className="w-7">{rooms ?? '–'}</Cell>
      <Cell label="Airport km" className="w-6">{Math.round(resort.distances.airport_km)}</Cell>
    </>
  );
}

/* ------------------------------------------------------------------ Verdict */
export function VerdictCard({ resort, shortlisted, comparing }) {
  const { researched, pros, cons } = prosCons(resort);
  const line = (item, more, positive) => (
    <p className={cn('flex min-w-0 items-center gap-1 text-xs', positive ? 'text-mint-ink' : 'text-coral-ink')}>
      {positive ? <ThumbsUp className="size-3 shrink-0" aria-label="Guests praise" /> : <ThumbsDown className="size-3 shrink-0" aria-label="Guests criticise" />}
      <span className="min-w-0 truncate">{item ? item.t : positive ? 'No praise recorded' : 'No criticism recorded'}</span>
      {more > 0 && <span className="shrink-0 text-2xs text-ink-3">+{more}</span>}
    </p>
  );
  return (
    <div className="min-w-0 flex-1">
      <div className="flex min-w-0 items-center gap-1.5">
        <Title resort={resort} className="min-w-0 flex-1 text-base" />
        <Marks shortlisted={shortlisted} comparing={comparing} />
        <ScoreBadge resort={resort} size="xs" />
      </div>
      <p className="truncate text-2xs text-ink-3">{resort.zone} · <HcRating resort={resort} /></p>
      {researched ? (
        <>
          {line(pros[0], pros.length - 1, true)}
          {line(cons[0], cons.length - 1, false)}
        </>
      ) : <p className="mt-1 text-xs text-ink-3">Guest comments not yet researched</p>}
    </div>
  );
}

/* --------------------------------------------------------------- Fact chips */
export function FactsCard({ resort, shortlisted, comparing }) {
  const rooms = resort.research?.facts?.rooms?.v ?? null;
  const dining = diningSummary(resort);
  const chip = 'inline-flex h-5 shrink-0 items-center gap-0.5 rounded-badge bg-raised px-1.5 text-2xs font-medium num';
  return (
    <>
      <ScoreBadge resort={resort} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <Title resort={resort} className="min-w-0 flex-1 text-base" />
          <Marks shortlisted={shortlisted} comparing={comparing} />
          <span className="shrink-0 text-2xs text-ink-2"><HcRating resort={resort} /></span>
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-1 overflow-hidden">
          <span className={cn(chip, rooms == null && 'text-ink-3')} title="Rooms"><BedDouble className="size-3" aria-label="Rooms" />{rooms ?? '?'}</span>
          <span className={cn(chip, !dining && 'text-ink-3')} title="Restaurants + bars">
            <Utensils className="size-3" aria-label="Restaurants and bars" />{dining ? `${dining.restaurants}+${dining.bars}` : '?'}
          </span>
          <span className={cn(chip, !resort.food_concept && 'text-ink-3')} title={resort.food_concept ?? 'Board unknown'}>{resort.food_concept ? BOARD_MONOGRAM[resort.food_concept] : 'B?'}</span>
          <span className={chip}><PriceText tier={resort.price_tier} /></span>
          <span className="ml-0.5 flex shrink-0 items-center gap-1" aria-label="Facilities">
            {facilityStates(resort).map(({ key, label, state }) => {
              const Icon = FACILITY_ICONS[key];
              return (
                <span key={key} role="img" aria-label={`${label}: ${state}`} title={`${label}: ${state}`}
                  className={cn('relative', state === 'yes' ? 'text-accent' : state === 'no' ? 'text-coral-ink' : 'text-ink-3/50')}>
                  <Icon className="size-3.5" aria-hidden="true" />
                  {state === 'no' && <span aria-hidden="true" className="absolute left-0 top-1/2 h-px w-full -rotate-45 bg-current" />}
                </span>
              );
            })}
          </span>
        </div>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------- Place */
export function PlaceCard({ resort, shortlisted, comparing }) {
  const metrics = [
    ['airport', Plane, km(resort.distances.airport_km), 'to airport'],
    ['town', Building2, resort.distances.town_km != null ? km(resort.distances.town_km) : '?', 'to town'],
    ['coast', Waves, `${resort.selection.coast_distance_m} m`, 'to the sea'],
    ['size', Ruler, resort.selection.footprint_ha != null ? `${resort.selection.footprint_ha} ha` : '?', 'site size'],
  ];
  return (
    <>
      <ScoreBadge resort={resort} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <Title resort={resort} className="min-w-0 flex-1 text-base" />
          <Marks shortlisted={shortlisted} comparing={comparing} />
          <span className="shrink-0 truncate text-2xs text-ink-3">{resort.zone}</span>
        </div>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {metrics.map(([key, Icon, value, what]) => {
            const p = STATS.position(resort, key);
            return (
              <span key={key} className="min-w-0" title={`${value} ${what}`}>
                <span className="flex items-center gap-0.5 truncate text-2xs text-ink-2 num"><Icon className="size-3 shrink-0" aria-hidden="true" /><span className="sr-only">{what}: </span>{value}</span>
                <MicroBar pct={p?.pct} className="mt-0.5" tone={key === 'size' ? 'bg-sand' : 'bg-aqua'} />
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
}
