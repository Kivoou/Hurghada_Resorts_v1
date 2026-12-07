import { useEffect, useRef } from 'react';
import { motion, useDragControls } from 'framer-motion';
import { Clock, ExternalLink, ListChecks, MapPin, Utensils, Wallet, Waves, X } from 'lucide-react';
import { ScoreBadge } from './ScoreBadge';
import { Chip } from './Chip';
import { RESORTS_BY_ID, useFilterStore } from '../store/useFilterStore';
import { platformBreakdown, scoreTone } from '../scoring';
import { BEACH_TYPES, GUEST_PROFILES, TONE_HEX, formatCount, priceLabel } from '../lib/constants';

const PRICE_WORDS = { 1: 'Budget', 2: 'Mid-range', 3: 'Upscale', 4: 'Luxury' };
const DISMISS_OFFSET = 120;
const DISMISS_VELOCITY = 600;

const CONFIDENCE_COPY = {
  sourced: 'All tags backed by sources',
  partly_sourced: 'Some tags backed by sources; others estimated',
  estimated: 'Tags are editorial estimates, not yet sourced',
  untagged: 'No curated tags yet: price, board, beach and guest type are unknown',
};

const hostOf = (url) => new URL(url).host.replace(/^www\./, '');

/** `estimated` marks a value not backed by any cited source. */
function Fact({ icon: Icon, label, value, estimated }) {
  return (
    <div className="min-w-0 rounded-2xl bg-zinc-900/[0.04] p-3 dark:bg-white/[0.06]">
      <dt className="flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
        <Icon className="size-3.5" aria-hidden="true" /> {label}
        {estimated && value !== 'Unknown' && <span className="ml-auto text-[10px] uppercase tracking-wide text-zinc-400" title="Estimate, not yet sourced">est.</span>}
      </dt>
      <dd className="mt-1 truncate text-[15px] font-semibold">{value}</dd>
    </div>
  );
}

/**
 * Full detail sheet. Rendered from the root <AnimatePresence> in App.jsx (NOT
 * inside react-window) so the shared-layout morph from the card is never
 * clipped by the list's overflow container.
 */
export function ResortDetail({ resortId }) {
  const resort = RESORTS_BY_ID.get(resortId);
  const matchScore = useFilterStore((s) => s.results.find((r) => r.id === resortId)?.match_score);
  const closeResort = useFilterStore((s) => s.closeResort);
  const dragControls = useDragControls();
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => e.key === 'Escape' && closeResort();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeResort]);

  if (!resort) return null;
  const { id, decision_tags: tags } = resort;
  const tone = scoreTone(resort.composite_score);
  const platforms = platformBreakdown(resort);
  const totalReviews = platforms.reduce((n, p) => n + p.count, 0);
  const beach = tags.beach_type ? BEACH_TYPES[tags.beach_type] : null;
  const { selection } = resort;
  const sourcedFields = new Set(resort.sources.map((s) => s.field));
  const isEstimated = (field) => !sourcedFields.has(field);

  return (
    <>
      <motion.div
        className="fixed inset-0 z-[1190] bg-black/40 backdrop-blur-[2px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={closeResort}
        aria-hidden="true"
      />

      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[1200] flex justify-center px-2 pb-[max(8px,env(safe-area-inset-bottom))]"
        style={{ top: 'calc(env(safe-area-inset-top) + 56px)' }}
      >
        <motion.article
          layoutId={`card-${id}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`detail-title-${id}`}
          data-testid="resort-detail"
          style={{ borderRadius: 32 }}
          drag="y"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.6 }}
          onDragEnd={(_, info) => {
            if (info.offset.y > DISMISS_OFFSET || info.velocity.y > DISMISS_VELOCITY) closeResort();
          }}
          className="pointer-events-auto relative flex h-full w-full max-w-[480px] flex-col overflow-hidden bg-[#fbfaf8] shadow-2xl dark:bg-zinc-900"
        >
          {/* Grab handle (only drag origin, so inner scroll stays native) */}
          <div
            onPointerDown={(e) => dragControls.start(e)}
            className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-2.5"
          >
            <span className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={closeResort}
            aria-label="Close"
            data-testid="detail-close"
            className="absolute right-3.5 top-3.5 z-10 grid size-9 place-items-center rounded-full bg-zinc-900/[0.06] text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>

          <header className="flex shrink-0 items-center gap-4 px-5 pb-4 pt-2">
            <ScoreBadge score={resort.composite_score} size="lg" layoutId={`score-${id}`} />
            <div className="min-w-0 flex-1 pr-8">
              <motion.h2 layoutId={`title-${id}`} id={`detail-title-${id}`}
                className="text-[24px] font-bold leading-tight tracking-tight">
                {resort.name}
              </motion.h2>
              <p className="mt-1 flex items-center gap-1 text-[14px] text-zinc-500">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {resort.zone}
              </p>
            </div>
          </header>

          <motion.div
            layout="position"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { delay: 0.12, duration: 0.28 } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6"
          >
            {platforms.length ? (
              <p className="text-[15px]">
                <span className="font-semibold" style={{ color: TONE_HEX[tone.tone] }}>{tone.label}</span>
                <span className="text-zinc-500"> · blended from {formatCount(totalReviews)} reviews</span>
              </p>
            ) : (
              <p data-testid="ratings-pending" className="flex items-start gap-2 rounded-2xl bg-amber-500/10 p-3 text-[14px] text-amber-800 dark:text-amber-300">
                <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Ratings pending. Google, HolidayCheck and Tripadvisor scores haven’t been fetched yet.</span>
              </p>
            )}
            {matchScore !== undefined && matchScore !== resort.composite_score && (
              <p data-testid="match-score" className="mt-1 text-[14px] text-zinc-500">
                Your match: <span className="font-semibold text-teal-600 dark:text-teal-400">{Math.round(matchScore)}</span> / 100
              </p>
            )}

            <section aria-label="Ratings by platform" className={platforms.length ? 'mt-5 space-y-3.5' : 'hidden'}>
              {platforms.map((p) => (
                <div key={p.key}>
                  <div className="flex items-baseline justify-between text-[14px]">
                    <span className="font-medium">{p.label}</span>
                    <span className="tabular-nums text-zinc-500">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{p.rating.toFixed(1)}</span>
                      /{p.max} · {formatCount(p.count)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <motion.div
                      className="h-full rounded-full bg-teal-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${p.normalised * 100}%`, transition: { delay: 0.2, duration: 0.6, ease: 'easeOut' } }}
                    />
                  </div>
                </div>
              ))}
            </section>

            <dl className="mt-6 grid grid-cols-2 gap-2.5">
              <Fact icon={Wallet} label="Price" estimated={isEstimated('price_tier')}
                value={resort.price_tier != null ? `${priceLabel(resort.price_tier)} · ${PRICE_WORDS[resort.price_tier]}` : 'Unknown'} />
              <Fact icon={Utensils} label="Board" value={resort.food_concept ?? 'Unknown'} estimated={isEstimated('food_concept')} />
              <Fact icon={beach?.icon ?? Waves} label="Beach" value={beach?.label ?? 'Unknown'} estimated={isEstimated('beach_type')} />
              <Fact icon={MapPin} label="Area" value={resort.zone} />
            </dl>

            <h3 className="mb-2 mt-6 flex items-center text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
              Ideal for
              {isEstimated('guest_profile') && tags.guest_profile.length > 0 && <span className="ml-2 text-[10px] font-medium normal-case tracking-normal text-zinc-400">est.</span>}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {tags.guest_profile.map((p) => (
                <Chip key={p} icon={GUEST_PROFILES[p].icon} label={GUEST_PROFILES[p].label} className="h-8 px-3 text-[13px]" />
              ))}
              {tags.guest_profile.length === 0 && <span className="text-[14px] text-zinc-400">Not yet tagged</span>}
            </div>

            <section data-testid="selection-reason" aria-label="Why this resort is listed" className="mt-6">
              <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                <ListChecks className="size-3.5" aria-hidden="true" /> Why it’s listed
              </h3>
              <ul className="space-y-1 text-[14px] text-zinc-600 dark:text-zinc-300">
                <li>Beachfront: {selection.coast_distance_m} m from the coastline</li>
                <li>{selection.footprint_ha != null ? `Site size: ${selection.footprint_ha} ha` : `No site outline; ${resort.stars}★ in OpenStreetMap`}</li>
                <li>
                  {selection.selected_by === 'area_minimum'
                    ? `Among the ${resort.zone} area's largest: #${selection.zone_rank} of ${selection.zone_candidates} qualifying`
                    : `#${selection.overall_rank} by site size across all areas`}
                </li>
              </ul>
            </section>

            <section data-testid="sources" aria-label="Sources" className="mt-6">
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Sources</h3>
              <p className="mb-2 text-[13px] text-zinc-500">{CONFIDENCE_COPY[resort.tags_confidence]}.</p>
              <ul className="space-y-1.5">
                {resort.sources.map((source) => (
                  <li key={`${source.field}-${source.url}`} className="min-w-0">
                    <a href={source.url} target="_blank" rel="noopener noreferrer"
                      className="flex min-w-0 items-center gap-1.5 text-[13px] text-teal-700 dark:text-teal-400">
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{source.claim} · {hostOf(source.url)}</span>
                    </a>
                  </li>
                ))}
                <li className="min-w-0">
                  <a href={`https://www.openstreetmap.org/${resort.osm_ref}`} target="_blank" rel="noopener noreferrer"
                    className="flex min-w-0 items-center gap-1.5 text-[13px] text-teal-700 dark:text-teal-400">
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Location · openstreetmap.org</span>
                  </a>
                </li>
              </ul>
            </section>

            <p className="mt-8 text-center text-[11px] text-zinc-400">
              {resort.ratings_updated ? `Ratings updated ${resort.ratings_updated} · ` : ''}Map data © OpenStreetMap contributors (ODbL)
            </p>
          </motion.div>
        </motion.article>
      </div>
    </>
  );
}
