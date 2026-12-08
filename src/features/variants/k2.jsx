/**
 * K2 "boarding pass" (ADR-0010): score stub on the left, perforation, details
 * on the right. Shared by the K2 row and the tabbed detail. Every value is
 * from the record; unknown reads "—", a doubtful platform match is labelled
 * and left out of the score, a thin rating says "few reviews".
 */
import { motion } from 'framer-motion';
import { scoreTone } from '../../scoring.js';
import { SCORE_TONE } from '../../design/tokens.js';
import { TONE_BG } from '../../ui/tone.js';
import { PRICE_WORDS, priceLabel, GUEST_LABELS, BEACH_LABELS } from '../../domain/catalog.js';
import { diningSummary } from '../../domain/profile.js';
import { agePolicy, platformRows } from '../../domain/ratingsInsight.js';
import { RESORTS } from '../../store/useFilterStore.js';
import { STATS } from './stats.js';
import { Marks } from './atoms.jsx';
import { cn } from '../../lib/cn.js';

const km = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`;
const fmt = (n) => n.toLocaleString('en-GB');
const LABEL = 'text-3xs font-semibold uppercase tracking-[0.08em]';

/** One segment per scale point, filled to the value. Purely visual: the number beside it carries the meaning. */
export function Segments({ value, max, className, fill = 'bg-current', height = 'h-1.5' }) {
  return (
    <span aria-hidden="true" className={cn('grid grid-flow-col gap-0.5', className)}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={cn('relative overflow-hidden rounded-[2px]', height)}>
          <span className="absolute inset-0 bg-current opacity-15" />
          <span className={cn('relative block h-full', fill)} style={{ width: `${value == null ? 0 : Math.max(0, Math.min(1, value - i)) * 100}%` }} />
        </span>
      ))}
    </span>
  );
}

/** Always five stars; the resort's own are gold, the rest dimmed; unknown = five dimmed. */
export function StarChip({ stars }) {
  const n = stars ?? 0;
  return (
    <span role="img" aria-label={stars ? `${stars} of 5 stars` : 'Stars unknown'} title={stars ? `${stars} stars` : 'Stars unknown'}
      className="inline-flex shrink-0 items-center rounded-[6px] bg-butter/15 px-1.5 py-px text-2xs tracking-[1px] text-butter-ink ring-1 ring-inset ring-butter/40">
      <span aria-hidden="true">{'★'.repeat(n)}</span><span aria-hidden="true" className="text-ink/20">{'★'.repeat(5 - n)}</span>
    </span>
  );
}

/** Platform line inside the stub. */
function PlatformLine({ p }) {
  const note = p.rating == null ? 'No rating yet' : p.unverified ? 'Match unverified · not scored' : `${fmt(p.count)} ratings${p.thin ? ' · few reviews' : ''}`;
  return (
    <div data-testid={`stub-${p.key}`} data-unverified={p.unverified || undefined} data-thin={p.thin || undefined}
      className={cn('grid grid-cols-[1fr_auto] gap-y-0.5 text-2xs leading-tight', p.unverified && 'opacity-60')}>
      <span className="font-semibold opacity-80">{p.label}</span>
      <b className="text-xs num">{p.rating == null ? '—' : p.rating.toFixed(1)}</b>
      <Segments value={p.rating} max={p.max} className={cn('col-span-2', p.unverified && 'opacity-50')} />
      <span className="col-span-2 text-3xs opacity-75">{note}</span>
    </div>
  );
}

/**
 * Score stub: tone-filled panel with score, band, rank and the three platforms.
 * `wide` lays score and platforms side by side (detail); otherwise stacked (row).
 */
export function ScoreStub({ resort, wide = false, footer = null }) {
  const score = resort.composite_score;
  const band = scoreTone(score);
  const pos = STATS.position(resort, 'score');
  const rows = platformRows(resort, RESORTS);
  const total = rows.filter((p) => p.rating != null && !p.unverified).reduce((n, p) => n + p.count, 0);
  const unrated = score == null;
  return (
    <div data-testid="score-stub" data-unrated={unrated || undefined} className={cn(unrated ? 'bg-track text-ink' : `${TONE_BG[SCORE_TONE[band.tone]]} text-fillink`,
      wide ? 'grid grid-cols-[7rem_1fr] gap-4 p-4' : 'flex flex-col gap-2 p-3')}>
      <div>
        <span className={cn(LABEL, 'opacity-80')}>Score</span>
        <b role="img" aria-label={unrated ? 'Not yet rated' : `Score ${Math.round(score)}, ${band.label}`}
          className="block font-rounded text-[2.35rem] font-extrabold leading-none tracking-tight num">{unrated ? '–' : Math.round(score)}</b>
        <span className="mt-0.5 block text-sm font-bold">{band.label}</span>
        <span className="block text-2xs opacity-80">{pos ? <><b>#{pos.rank}</b> of {pos.of}</> : 'Not ranked'}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {rows.map((p) => <PlatformLine key={p.key} p={p} />)}
        <span aria-hidden="true" className="h-px bg-current opacity-15" />
        <span className="text-3xs opacity-80">{total ? <><b className="num">{fmt(total)}</b> ratings in the score</> : 'No ratings in the score yet'}</span>
      </div>
      {footer}
    </div>
  );
}

/** Header: name, star chip, area, airport distance. */
export function PassHeader({ resort, as = 'h3', idPrefix = 'row-title' }) {
  const H = as === 'h2' ? motion.h2 : motion.h3;
  return (
    <div className="min-w-0">
      <H layoutId={`title-${resort.id}`} id={`${idPrefix}-${resort.id}`} className={cn('font-bold tracking-[-0.01em]', as === 'h2' ? 'text-xl' : 'text-base', 'leading-tight')}>
        {resort.name}
      </H>
      <p className="mt-1.5 flex min-w-0 items-center gap-2 text-xs text-ink-2">
        <StarChip stars={resort.stars} />
        <span className="truncate">{resort.zone}</span>
        <span className="ml-auto shrink-0 num" title="Straight-line distance to Hurghada Airport">✈ {km(resort.distances.airport_km)}</span>
      </p>
    </div>
  );
}

/** K2 3×3 key-fact grid, fixed order. */
export function KeyGrid({ resort, className }) {
  const facts = resort.research?.facts ?? {};
  const dining = diningSummary(resort);
  const age = agePolicy(resort);
  const family = age ? ['Adults', age.label] : facts.kids_club?.v === true ? ['Kids club', null] : [null, null];
  const wellness = [facts.spa?.v === true && 'Spa', facts.gym?.v === true && 'Gym'].filter(Boolean).join(', ') || null;
  const town = resort.distances.town?.split(' (')[0] ?? null;
  const cells = [
    ['Town', town, resort.distances.town_km != null ? km(resort.distances.town_km) : null],
    ['Price', resort.price_tier != null ? <span className="tracking-wider text-lavender-ink">{priceLabel(resort.price_tier)}<span className="text-ink-3/50">{priceLabel(4 - resort.price_tier)}</span></span> : null,
      resort.price_tier != null ? `${PRICE_WORDS[resort.price_tier]}${resort.levels?.price_tier === 'E' ? ' · est.' : ''}` : null],
    ['Built', facts.year_built?.v ?? null, facts.renovation?.v ? `ren. ${facts.renovation.v}` : null],
    ['Meal plan', resort.food_concept, null],
    ['Rooms', facts.rooms?.v ?? null, null],
    ['Sea', resort.selection?.coast_distance_m != null ? `${resort.selection.coast_distance_m} m` : null, null],
    ['Dining', dining ? `${dining.total} outlets` : null, null],
    ['Family', family[0], family[1]],
    ['Wellness', wellness, null],
  ];
  return (
    <dl data-testid="key-grid" className={cn('grid grid-cols-[1.3fr_1fr_1fr] gap-y-2.5', className)}>
      {cells.map(([label, value, sub], i) => (
        <div key={label} className={cn('min-w-0', i % 3 ? 'border-l border-dashed border-ink/15 pl-1.5' : 'pr-1')}>
          <dt className={cn(LABEL, 'tracking-normal text-ink-3')}>{label}</dt>
          <dd className={cn('mt-0.5 text-sm font-bold leading-tight [overflow-wrap:anywhere]', value == null && 'font-medium text-ink-3')}>{value ?? '—'}</dd>
          {sub && value != null && <dd className="text-3xs text-ink-3">{sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Top / Flop: shaded columns, tick per item, one line each (short headline, full text on hover / for screen readers). */
export function TopFlop({ resort, limit = 3 }) {
  const r = resort.research;
  if (!r) return <p className="text-xs text-ink-3">Guest comments not researched yet</p>;
  const col = (title, items, tone) => (
    <div className={cn('min-w-0 rounded-[10px] px-2.5 py-2', tone === 'up' ? 'bg-mint/10' : 'bg-coral/10')}>
      <span className={cn(LABEL, tone === 'up' ? 'text-mint-ink' : 'text-coral-ink')}>{title}</span>
      {items.length ? (
        <ul className="mt-1 space-y-1">
          {items.slice(0, limit).map((x) => (
            <li key={x.t} title={x.t} className="flex items-center gap-1.5 whitespace-nowrap text-xs">
              <span aria-hidden="true" className={cn('h-3 w-0.5 shrink-0 rounded-full', tone === 'up' ? 'bg-mint' : 'bg-coral')} />
              <span aria-hidden="true">{x.s ?? x.t}</span><span className="sr-only">{x.t}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-xs text-ink-3">None reported</p>}
    </div>
  );
  const byWeight = (list) => [...list].sort((a, b) => b.n - a.n);
  return (
    <div data-testid="top-flop" className="grid grid-cols-2 gap-2">
      {col('Top', byWeight(r.upsides), 'up')}
      {col('Flop', byWeight(r.downsides), 'dn')}
    </div>
  );
}

/** Guest-type and beach tags (only when tagged). */
function TagLine({ resort }) {
  const tags = [...resort.decision_tags.guest_profile.map((g) => GUEST_LABELS[g]), resort.decision_tags.beach_type && BEACH_LABELS[resort.decision_tags.beach_type]].filter(Boolean);
  if (!tags.length) return null;
  return (
    <p className="flex flex-wrap gap-1">
      {tags.map((t) => <span key={t} className="rounded-pill px-2 py-0.5 text-2xs text-ink-2 ring-1 ring-inset ring-ink/15">{t}</span>)}
    </p>
  );
}

/** K2 row body: fills the row shell edge to edge; Top / Flop spans the full width underneath. */
export function K2Card({ resort, shortlisted, comparing }) {
  return (
    <div className="-my-2 -ml-3 -mr-2.5 grid min-w-0 flex-1 grid-cols-[8.25rem_1fr] self-stretch">
      <ScoreStub resort={resort} footer={<span className="mt-auto"><Marks shortlisted={shortlisted} comparing={comparing} /></span>} />
      <div className="relative min-w-0 border-l-2 border-dashed border-canvas">
        <div className="border-b border-ink/[0.08] bg-raised/40 px-3 pb-2.5 pt-3"><PassHeader resort={resort} /></div>
        <div className="space-y-3 px-3 py-3">
          <KeyGrid resort={resort} />
          <TagLine resort={resort} />
        </div>
      </div>
      <div className="col-span-2 border-t-2 border-dashed border-canvas px-3 py-2.5">
        <TopFlop resort={resort} />
      </div>
    </div>
  );
}
