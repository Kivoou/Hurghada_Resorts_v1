import { useEffect, useRef } from 'react';
import { motion, useDragControls } from 'framer-motion';
import { BedDouble, Calendar, ExternalLink, Globe, Hammer, ListChecks, MapPin, Star, Users, Utensils, Wallet, Waves, X } from 'lucide-react';
import { ScoreBadge } from './ScoreBadge';
import { Chip } from './Chip';
import {
  DiningSection, FacilitiesSection, LevelBadge, LevelLegend, LocationSection, RatingsSection, ReviewsSection, Section,
} from './detail/Sections';
import { hostOf } from '../lib/url';
import { RESORTS_BY_ID, useFilterStore } from '../store/useFilterStore';
import { platformBreakdown, scoreTone } from '../scoring';
import { BEACH_TYPES, GUEST_PROFILES, SEA_ENTRY, TONE_HEX, formatCount, priceLabel } from '../lib/constants';

const PRICE_WORDS = { 1: 'Budget', 2: 'Mid-range', 3: 'Upscale', 4: 'Luxury' };
const DISMISS_OFFSET = 120;
const DISMISS_VELOCITY = 600;

const CONFIDENCE_COPY = {
  sourced: 'All four core tags are sourced',
  partly_sourced: 'Some core tags sourced; others estimated or unknown',
  estimated: 'Core tags are estimates, not yet sourced',
  untagged: 'No tags yet: price, board, beach and guest type are unknown',
};

/** One tile; `lvl` shows the evidence level, `value` null renders "Unknown". */
function Fact({ icon: Icon, label, value, lvl, testid }) {
  return (
    <div data-testid={testid} className="min-w-0 rounded-2xl bg-zinc-900/[0.04] p-3 dark:bg-white/[0.06]">
      <dt className="flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{label}</span>
        <span className="ml-auto"><LevelBadge lvl={value == null ? null : lvl} /></span>
      </dt>
      <dd className={`mt-1 truncate text-[15px] font-semibold ${value == null ? 'text-zinc-400' : ''}`}>{value ?? 'Unknown'}</dd>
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
  const { id, decision_tags: tags, selection, research, levels } = resort;
  const facts = research?.facts ?? {};
  const tone = scoreTone(resort.composite_score);
  const platforms = platformBreakdown(resort);
  const totalReviews = platforms.reduce((n, p) => n + p.count, 0);
  const beach = tags.beach_type ? BEACH_TYPES[tags.beach_type] : null;
  const sea = facts.sea_entry;
  const website = facts.website?.v ?? resort.website;

  // Sources: researched facts first, then curated tags, then location.
  const sourceLinks = [
    ...Object.entries(facts).flatMap(([field, f]) => (f.src ?? []).map((url) => ({ url, label: field.replace(/_/g, ' ') }))),
    ...resort.sources.map((s) => ({ url: s.url, label: s.claim })),
  ].filter((s, i, all) => all.findIndex((o) => o.url === s.url && o.label === s.label) === i);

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
          <div onPointerDown={(e) => dragControls.start(e)} className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-2.5">
            <span className="h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
          </div>

          <button ref={closeRef} type="button" onClick={closeResort} aria-label="Close" data-testid="detail-close"
            className="absolute right-3.5 top-3.5 z-10 grid size-9 place-items-center rounded-full bg-zinc-900/[0.06] text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
            <X className="size-[18px]" aria-hidden="true" />
          </button>

          <header className="flex shrink-0 items-center gap-4 px-5 pb-4 pt-2">
            <ScoreBadge score={resort.composite_score} size="lg" layoutId={`score-${id}`} />
            <div className="min-w-0 flex-1 pr-8">
              <motion.h2 layoutId={`title-${id}`} id={`detail-title-${id}`} className="text-[24px] font-bold leading-tight tracking-tight">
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
            {platforms.length > 0 && (
              <p className="text-[15px]">
                <span className="font-semibold" style={{ color: TONE_HEX[tone.tone] }}>{tone.label}</span>
                <span className="text-zinc-500"> · blended from {formatCount(totalReviews)} reviews</span>
              </p>
            )}
            {matchScore != null && matchScore !== resort.composite_score && (
              <p data-testid="match-score" className="mt-1 text-[14px] text-zinc-500">
                Your match: <span className="font-semibold text-teal-600 dark:text-teal-400">{Math.round(matchScore)}</span> / 100
              </p>
            )}

            <RatingsSection resort={resort} />
            <ReviewsSection research={research} />
            <DiningSection fact={facts.dining} />

            <Section title="At a glance" testid="facts">
              <dl className="grid grid-cols-2 gap-2.5">
                <Fact icon={Wallet} label="Price" lvl={levels.price_tier} testid="fact-price"
                  value={resort.price_tier != null ? `${priceLabel(resort.price_tier)} · ${PRICE_WORDS[resort.price_tier]}` : null} />
                <Fact icon={Utensils} label="Board" lvl={levels.food_concept} value={resort.food_concept} testid="fact-board" />
                <Fact icon={beach?.icon ?? Waves} label="Beach" lvl={levels.beach_type} value={beach?.label ?? null} testid="fact-beach" />
                <Fact icon={Waves} label="Sea entry" lvl={sea?.lvl} value={sea ? SEA_ENTRY[sea.v] : null} testid="fact-sea" />
                <Fact icon={Calendar} label="Built" lvl={facts.year_built?.lvl} value={facts.year_built?.v ?? null} testid="fact-built" />
                <Fact icon={Hammer} label="Renovated" lvl={facts.renovation?.lvl} value={facts.renovation?.v ?? null} testid="fact-renovation" />
                <Fact icon={BedDouble} label="Rooms" lvl={facts.rooms?.lvl} value={facts.rooms?.v ?? null} testid="fact-rooms" />
                <Fact icon={Star} label="Category" value={resort.stars ? `${resort.stars}★` : null} lvl="B" testid="fact-stars" />
                {facts.min_age && <Fact icon={Users} label="Minimum age" lvl={facts.min_age.lvl} value={`${facts.min_age.v}+`} testid="fact-minage" />}
              </dl>
            </Section>

            <Section title="Ideal for" aside={<LevelBadge lvl={tags.guest_profile.length ? levels.guest_profile : null} />}>
              <div className="flex flex-wrap gap-1.5">
                {tags.guest_profile.map((p) => (
                  <Chip key={p} icon={GUEST_PROFILES[p].icon} label={GUEST_PROFILES[p].label} className="h-8 px-3 text-[13px]" />
                ))}
                {tags.guest_profile.length === 0 && <span className="text-[14px] text-zinc-400">Not yet tagged</span>}
              </div>
            </Section>

            <FacilitiesSection facts={facts} />
            <LocationSection distances={resort.distances} />

            <Section title="Why it’s listed" icon={ListChecks} testid="selection-reason">
              <ul className="space-y-1 text-[14px] text-zinc-600 dark:text-zinc-300">
                <li>Beachfront: {selection.coast_distance_m} m from the coastline</li>
                <li>{selection.footprint_ha != null ? `Site size: ${selection.footprint_ha} ha` : `No site outline; ${resort.stars}★ in OpenStreetMap`}</li>
                <li>
                  {selection.selected_by === 'pinned'
                    ? 'Kept from the original list; it no longer matches the selection rules and is under review'
                    : selection.selected_by === 'area_minimum'
                      ? `Among the ${resort.zone} area's largest: #${selection.zone_rank} of ${selection.zone_candidates} qualifying`
                      : `#${selection.overall_rank} by site size across all areas`}
                </li>
              </ul>
            </Section>

            <Section title="Sources" testid="sources">
              <p className="mb-2 text-[13px] text-zinc-500">{CONFIDENCE_COPY[resort.tags_confidence]}.</p>
              <ul className="space-y-1.5">
                {sourceLinks.map((s) => (
                  <li key={`${s.label}-${s.url}`} className="min-w-0">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-1.5 text-[13px] text-teal-700 dark:text-teal-400">
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{s.label} · {hostOf(s.url)}</span>
                    </a>
                  </li>
                ))}
                {website && (
                  <li className="min-w-0">
                    <a href={website} target="_blank" rel="noopener noreferrer" data-testid="website-link" className="flex min-w-0 items-center gap-1.5 text-[13px] text-teal-700 dark:text-teal-400">
                      <Globe className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">Official website · {hostOf(website)}</span>
                    </a>
                  </li>
                )}
                <li className="min-w-0">
                  <a href={`https://www.openstreetmap.org/${resort.osm_ref}`} target="_blank" rel="noopener noreferrer" className="flex min-w-0 items-center gap-1.5 text-[13px] text-teal-700 dark:text-teal-400">
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Location · openstreetmap.org</span>
                  </a>
                </li>
              </ul>
              <div className="mt-4"><LevelLegend /></div>
            </Section>

            <p className="mt-8 text-center text-[11px] text-zinc-400">
              {research ? `Researched ${research.checked_at} · ` : ''}Map data © OpenStreetMap contributors (ODbL)
            </p>
          </motion.div>
        </motion.article>
      </div>
    </>
  );
}
