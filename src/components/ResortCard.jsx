import { memo } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Star } from 'lucide-react';
import { ScoreBadge } from './ScoreBadge';
import { Chip } from './Chip';
import { BEACH_TYPES, FACILITIES, GUEST_PROFILES, formatCount, priceLabel } from '../lib/constants';

/**
 * Compact list card. Its `layoutId`s are shared with <ResortDetail>, which is
 * mounted in a root-level overlay so the morph escapes react-window's clipping.
 */
export const ResortCard = memo(function ResortCard({ resort, onSelect }) {
  const { id, decision_tags: tags } = resort;
  const beach = tags.beach_type ? BEACH_TYPES[tags.beach_type] : null;
  const profile = GUEST_PROFILES[tags.guest_profile[0]];
  const facts = resort.research?.facts ?? {};
  const facilityIcons = ['aqua_park', 'kids_club', 'dive_centre', 'kite_centre', 'spa'].filter((k) => facts[k]?.v === true).slice(0, 3);
  const topUpside = resort.research?.upsides[0]?.t;
  const subtitle = [resort.zone, resort.food_concept].filter(Boolean).join(' · ');

  return (
    <motion.button
      type="button"
      layoutId={`card-${id}`}
      onClick={() => onSelect(id)}
      data-testid="resort-card"
      data-resort-id={id}
      style={{ borderRadius: 24 }}
      className="flex h-full w-full items-center gap-3.5 bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] ring-1 ring-black/[0.04] outline-none focus-visible:ring-2 focus-visible:ring-teal-500 active:scale-[0.985] dark:bg-zinc-900 dark:ring-white/[0.06]"
    >
      <ScoreBadge score={resort.composite_score} layoutId={`score-${id}`} />

      <div className="min-w-0 flex-1">
        <motion.h3 layoutId={`title-${id}`} className="truncate text-[17px] font-semibold leading-tight tracking-tight">
          {resort.name}
        </motion.h3>
        <p className="mt-1 flex min-w-0 items-center gap-1 text-[13px] text-zinc-500 dark:text-zinc-400">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{subtitle}</span>
        </p>
        <div className="mt-2 flex min-w-0 gap-1.5 overflow-hidden">
          {beach && <Chip icon={beach.icon} label={beach.label} />}
          {profile && <Chip icon={profile.icon} label={profile.label} className="min-w-0 shrink" />}
          {!beach && !profile && <Chip label="Not yet tagged" className="text-zinc-400" />}
        </div>
        {topUpside && <p data-testid="card-upside" className="mt-1.5 truncate text-[12px] text-emerald-700 dark:text-emerald-400">✓ {topUpside}</p>}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5 self-stretch py-0.5">
        {resort.price_tier != null ? (
          <span className="text-[13px] font-semibold tracking-wider text-zinc-900 dark:text-zinc-100" aria-label={`Price tier ${resort.price_tier} of 4`}>
            {priceLabel(resort.price_tier)}
            <span className="text-zinc-300 dark:text-zinc-700">{priceLabel(4 - resort.price_tier)}</span>
          </span>
        ) : resort.stars ? (
          <span className="text-[13px] font-semibold text-zinc-500" aria-label={`${resort.stars} stars`}>{resort.stars}★</span>
        ) : null}
        {facilityIcons.length > 0 && (
          <span data-testid="card-facilities" className="flex gap-1 text-zinc-400">
            {facilityIcons.map((k) => {
              const Icon = FACILITIES[k].icon;
              return <Icon key={k} className="size-3.5" aria-label={FACILITIES[k].label} />;
            })}
          </span>
        )}
        {resort.google_rating != null ? (
          <>
            <span className="mt-auto flex items-center gap-1 text-[13px] font-medium tabular-nums">
              <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
              {resort.google_rating.toFixed(1)}
            </span>
            <span className="text-[11px] tabular-nums text-zinc-400">{formatCount(resort.google_count)} reviews</span>
          </>
        ) : (
          <span data-testid="rating-pending" className="mt-auto text-[11px] text-zinc-400">Ratings pending</span>
        )}
      </div>
    </motion.button>
  );
});
