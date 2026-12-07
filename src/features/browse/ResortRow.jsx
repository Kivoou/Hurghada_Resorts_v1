import { memo, useRef } from 'react';
import { motion } from 'framer-motion';
import { GitCompareArrows, Heart, Plane, Star } from 'lucide-react';
import { ScorePill } from '../../ui/ScorePill.jsx';
import { Tag } from '../../ui/Chip.jsx';
import { BEACH_ICONS, FACILITY_ICONS, GUEST_ICONS } from '../../ui/icons.js';
import { TONE_BG } from '../../ui/tone.js';
import { BEACH_LABELS, BOARD_MONOGRAM, FACILITY_LABELS, GUEST_LABELS, formatCount, priceLabel } from '../../domain/catalog.js';
import { cn } from '../../lib/cn.js';

const LONG_PRESS_MS = 450;

/**
 * Dense row (L0, ≤ 4 rem): the whole row is one ≥ 44 pt target (C4).
 * Secondary actions: long-press / right-click menu, plus screen-reader
 * buttons that become visible on keyboard focus (C12).
 * layoutIds `card-/title-/score-{id}` are shared with the detail sheet.
 */
export const ResortRow = memo(function ResortRow({
  resort, tone, selected, hovered, shortlisted, comparing, best, onSelect, onHover, onMenu, onToggleShortlist, onToggleCompare,
}) {
  const { id, decision_tags: tags } = resort;
  const facts = resort.research?.facts ?? {};
  const BeachIcon = tags.beach_type ? BEACH_ICONS[tags.beach_type] : null;
  const profile = tags.guest_profile[0];
  const facilityKeys = ['aqua_park', 'kids_club', 'dive_centre', 'kite_centre', 'spa'].filter((k) => facts[k]?.v === true).slice(0, 3);
  const topUpside = resort.research?.upsides[0]?.t;
  const timer = useRef(null);
  const longPressed = useRef(false);

  const startPress = (e) => {
    if (e.pointerType !== 'touch') return;
    longPressed.current = false;
    const rect = e.currentTarget.getBoundingClientRect();
    timer.current = setTimeout(() => { longPressed.current = true; onMenu(id, rect); }, LONG_PRESS_MS);
  };
  const cancelPress = () => clearTimeout(timer.current);

  return (
    <article className="group relative contain-row" aria-labelledby={`row-title-${id}`}>
      <motion.button
        type="button"
        layoutId={`card-${id}`}
        data-testid="resort-card"
        data-resort-id={id}
        onClick={() => { if (!longPressed.current) onSelect(id); }}
        onContextMenu={(e) => { e.preventDefault(); onMenu(id, e.currentTarget.getBoundingClientRect()); }}
        onPointerDown={startPress} onPointerUp={cancelPress} onPointerLeave={cancelPress} onPointerCancel={cancelPress}
        onMouseEnter={() => onHover(id)} onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(id)} onBlur={() => onHover(null)}
        style={{ borderRadius: 14 }}
        className={cn(
          'row-geom relative flex w-full items-center gap-2.5 overflow-hidden py-2 pl-3 pr-2.5 text-left outline-none transition-colors duration-150 active:scale-[0.99]',
          'focus-visible:ring-2 focus-visible:ring-accent',
          selected ? 'bg-raised' : hovered ? 'bg-surface/80' : 'bg-surface',
          best && 'mesh mesh-best',
        )}
      >
        {/* Colour-mode edge bar; hatched when the value is unknown. */}
        <span aria-hidden="true" className={cn('absolute inset-y-2 left-0 w-[3px] rounded-r-full', tone ? TONE_BG[tone] : 'hatch')} />
        <ScorePill resort={resort} layoutId={`score-${id}`} />

        <div className="min-w-0 flex-1">
          <motion.h3 layoutId={`title-${id}`} id={`row-title-${id}`} className="truncate text-base font-semibold leading-tight tracking-[-0.01em]">
            {resort.name}
          </motion.h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-ink-2">
            <span className="truncate">{resort.zone}</span>
            {resort.food_concept && <><span aria-hidden="true" className="text-ink-3">·</span><abbr title={resort.food_concept} className="no-underline font-semibold">{BOARD_MONOGRAM[resort.food_concept]}</abbr></>}
            <span aria-hidden="true" className="text-ink-3">·</span>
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
          ) : (
            <span data-testid="rating-pending" className="text-2xs text-ink-3">Ratings pending</span>
          )}
          {resort.price_tier != null ? (
            <span className="text-xs font-semibold tracking-wider text-lavender-ink num" aria-label={`Price tier ${resort.price_tier} of 4`}>
              {priceLabel(resort.price_tier)}<span className="text-ink-3/50">{priceLabel(4 - resort.price_tier)}</span>
            </span>
          ) : resort.stars ? (
            <span className="text-xs font-semibold text-ink-3" aria-label={`${resort.stars} stars`}>{resort.stars}★</span>
          ) : null}
          <span className="mt-auto flex items-center gap-1 text-ink-3">
            {facilityKeys.length > 0 && (
              <span data-testid="card-facilities" className="flex gap-0.5">
                {facilityKeys.map((k) => {
                  const Icon = FACILITY_ICONS[k];
                  return <Icon key={k} className="size-3" aria-label={FACILITY_LABELS[k]} />;
                })}
              </span>
            )}
            {comparing && <GitCompareArrows className="size-3 text-lavender-ink" aria-label="In compare" />}
            {shortlisted && <Heart className="size-3 fill-coral text-coral" aria-label="Shortlisted" />}
          </span>
        </div>
      </motion.button>

      {/* Custom actions: hidden until keyboard focus; always reachable by VoiceOver (C12). */}
      <div className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 gap-1">
        <button type="button" onClick={() => onToggleShortlist(id)} aria-pressed={shortlisted} data-testid="row-shortlist"
          className="sr-only focus-visible:not-sr-only focus-visible:pointer-events-auto focus-visible:grid focus-visible:size-9 focus-visible:place-items-center focus-visible:rounded-full focus-visible:bg-raised">
          <Heart className="size-4" aria-hidden="true" /><span className="sr-only">{shortlisted ? `Remove ${resort.name} from shortlist` : `Add ${resort.name} to shortlist`}</span>
        </button>
        <button type="button" onClick={() => onToggleCompare(id)} aria-pressed={comparing} data-testid="row-compare"
          className="sr-only focus-visible:not-sr-only focus-visible:pointer-events-auto focus-visible:grid focus-visible:size-9 focus-visible:place-items-center focus-visible:rounded-full focus-visible:bg-raised">
          <GitCompareArrows className="size-4" aria-hidden="true" /><span className="sr-only">{comparing ? `Remove ${resort.name} from compare` : `Add ${resort.name} to compare`}</span>
        </button>
      </div>
    </article>
  );
});
