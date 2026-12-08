import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BedDouble, Calendar, ChevronLeft, ChevronRight, CircleCheck, CircleDashed, ExternalLink, GitCompareArrows, Globe, Hammer,
  Heart, ListChecks, MapPin, Share2, Star, Users, Utensils, Wallet, Waves,
} from 'lucide-react';
import { Sheet } from '../../ui/Sheet.jsx';
import { ScorePill } from '../../ui/ScorePill.jsx';
import { EvidenceBar, LevelBadge, LevelLegend } from '../../ui/Evidence.jsx';
import { Tag } from '../../ui/Chip.jsx';
import { BEACH_ICONS, GUEST_ICONS } from '../../ui/icons.js';
import { DiningSection, FacilitiesSection, LocationSection, RatingsSection, ReviewsSection, Section } from './Sections.jsx';
import { hostOf } from '../../lib/url.js';
import { RESORTS_BY_ID, useFilterStore } from '../../store/useFilterStore.js';
import { useCollections } from '../../store/useCollections.js';
import { platformBreakdown, scoreTone } from '../../scoring.js';
import { whyMatch } from '../../domain/compare.js';
import { evidenceDistribution } from '../../domain/insights.js';
import { BEACH_LABELS, GUEST_LABELS, PRICE_WORDS, SEA_ENTRY, formatCount, priceLabel } from '../../domain/catalog.js';
import { shareResort } from '../decide/share.js';
import { usePrefs } from '../../store/usePrefs.js';
import { DETAIL_BODIES } from '../variants/index.js';
import { PassHeader } from '../variants/k2.jsx';
import { cn } from '../../lib/cn.js';

const CONFIDENCE_COPY = {
  sourced: 'All four core tags are sourced',
  partly_sourced: 'Some core tags sourced; others estimated or unknown',
  estimated: 'Core tags are estimates, not yet sourced',
  untagged: 'No tags yet: price, board, beach and guest type are unknown',
};

const JUMPS = [['d-overview', 'Overview'], ['d-ratings', 'Ratings'], ['d-guests', 'Guests'], ['d-dining', 'Dining'], ['d-facts', 'Facts'], ['d-location', 'Location'], ['d-sources', 'Sources']];

/** Bento fact tile; `value` null renders "Unknown"; evidence shows as badge + underline style. */
function Fact({ icon: Icon, label, value, lvl, testid, wide }) {
  const known = value != null;
  return (
    <div data-testid={testid} className={cn('min-w-0 rounded-row bg-raised/70 px-3 py-2', wide && 'col-span-2')}>
      <dt className="flex items-center gap-1.5 text-2xs font-medium text-ink-3">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{label}</span>
        <span className="ml-auto"><LevelBadge lvl={known ? lvl : null} /></span>
      </dt>
      <dd className={cn('mt-0.5 truncate text-base font-semibold', known ? lvl && `ev ev-${lvl}` : 'text-ink-3')}>{known ? value : 'Unknown'}</dd>
    </div>
  );
}

/** Scroll-spy for the jump bar (IntersectionObserver on the sheet's scroller). */
function useScrollSpy(rootRef) {
  const [active, setActive] = useState(JUMPS[0][0]);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActive(visible[0].target.id);
    }, { root, rootMargin: '0px 0px -65% 0px' });
    JUMPS.forEach(([id]) => { const el = root.querySelector(`#${id}`); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [rootRef]);
  return active;
}

/**
 * Detail sheet (compact) / inspector (≥ 1024 px). Mounted at the root, never
 * inside the virtualised list, so the shared-layout morph is never clipped.
 */
export function ResortDetail({ resortId }) {
  const resort = RESORTS_BY_ID.get(resortId);
  const matchScore = useFilterStore((s) => s.results.find((r) => r.id === resortId)?.match_score);
  const active = useFilterStore((s) => s.active);
  const resultCount = useFilterStore((s) => s.results.length);
  const { closeResort, stepResort } = useFilterStore.getState();
  const shortlisted = useCollections((s) => s.shortlist.includes(resortId));
  const comparing = useCollections((s) => s.compare.includes(resortId));
  const { toggleShortlist, toggleCompare } = useCollections.getState();
  const layout = usePrefs((s) => s.detail);
  const VariantBody = DETAIL_BODIES[layout] ?? null;
  const scrollRef = useRef(null);
  const [condensed, setCondensed] = useState(false);
  const spy = useScrollSpy(scrollRef);

  const why = useMemo(() => (resort ? whyMatch(resort, active) : []), [resort, active]);
  const dist = useMemo(() => (resort ? evidenceDistribution([resort]) : null), [resort]);
  if (!resort) return null;

  const { id, decision_tags: tags, selection, research, levels } = resort;
  const facts = research?.facts ?? {};
  const tone = scoreTone(resort.composite_score);
  const platforms = platformBreakdown(resort);
  const totalReviews = platforms.reduce((n, p) => n + p.count, 0);
  const beach = tags.beach_type;
  const sea = facts.sea_entry;
  const website = facts.website?.v ?? resort.website;
  const sourceLinks = [
    ...Object.entries(facts).flatMap(([field, f]) => (f.src ?? []).map((url) => ({ url, label: field.replace(/_/g, ' ') }))),
    ...resort.sources.map((s) => ({ url: s.url, label: s.claim })),
  ].filter((s, i, all) => all.findIndex((o) => o.url === s.url && o.label === s.label) === i);

  const jump = (target) => scrollRef.current?.querySelector(`#${target}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const iconBtn = 'grid size-9 shrink-0 place-items-center rounded-full bg-raised text-ink-2 hover:bg-track';

  const header = layout === 'tabs' ? (
    <div className="pb-1 pr-1"><PassHeader resort={resort} as="h2" idPrefix="detail-title" /></div>
  ) : (
    <div className="flex items-center gap-3 pb-1">
      <ScorePill resort={resort} size={condensed ? 'sm' : 'lg'} layoutId={`score-${id}`} />
      <div className="min-w-0 flex-1">
        <motion.h2 layoutId={`title-${id}`} id={`detail-title-${id}`} className={cn('font-bold leading-tight tracking-tight', condensed ? 'truncate text-lg' : 'text-xl')}>
          {resort.name}
        </motion.h2>
        {!condensed && (
          <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-2">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {resort.zone}
            {resort.stars ? <span className="text-ink-3"> · {resort.stars}★</span> : null}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Sheet label={undefined} labelledBy={`detail-title-${id}`} onClose={closeResort} testid="resort-detail" closeTestid="detail-close"
      morphId={`card-${id}`} header={header} className="mesh mesh-selected">
      {/* Actions + jump bar */}
      <div className="flex shrink-0 items-center gap-1.5 px-4 pb-2 pt-1">
        <button type="button" onClick={() => toggleShortlist(id)} aria-pressed={shortlisted} data-testid="detail-shortlist"
          aria-label={shortlisted ? 'Remove from shortlist' : 'Add to shortlist'} className={cn(iconBtn, shortlisted && 'bg-coral text-fillink hover:bg-coral')}>
          <Heart className={cn('size-[18px]', shortlisted && 'fb-success fill-current')} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => toggleCompare(id)} aria-pressed={comparing} data-testid="detail-compare"
          aria-label={comparing ? 'Remove from compare' : 'Add to compare'} className={cn(iconBtn, comparing && 'bg-lavender text-fillink hover:bg-lavender')}>
          <GitCompareArrows className="size-[18px]" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => shareResort(resort)} aria-label="Share" className={iconBtn}>
          <Share2 className="size-[18px]" aria-hidden="true" />
        </button>
        <span className="flex-1" />
        {resultCount > 1 && (
          <>
            <button type="button" onClick={() => stepResort(-1)} aria-label="Previous resort" data-testid="detail-prev" className={iconBtn}><ChevronLeft className="size-[18px]" aria-hidden="true" /></button>
            <button type="button" onClick={() => stepResort(1)} aria-label="Next resort" data-testid="detail-next" className={iconBtn}><ChevronRight className="size-[18px]" aria-hidden="true" /></button>
          </>
        )}
      </div>
      {VariantBody ? (
        <div ref={scrollRef} onScroll={(e) => setCondensed(e.currentTarget.scrollTop > 60)}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
          <VariantBody resort={resort} />
        </div>
      ) : (<>
      <nav aria-label="Sections" className="scrollbar-none flex shrink-0 gap-1 overflow-x-auto border-b border-ink/[0.08] px-3 pb-2">
        {JUMPS.map(([target, label]) => (
          <button key={target} type="button" onClick={() => jump(target)} aria-current={spy === target ? 'true' : undefined}
            className={cn('h-7 shrink-0 rounded-pill px-2.5 text-xs font-medium transition-colors', spy === target ? 'bg-ink text-canvas' : 'text-ink-2 hover:bg-raised')}>
            {label}
          </button>
        ))}
      </nav>

      <div ref={scrollRef} onScroll={(e) => setCondensed(e.currentTarget.scrollTop > 60)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
        <section id="d-overview" aria-label="Overview" className="scroll-mt-14 pt-3">
          {platforms.length > 0 && (
            <p className="text-base">
              <span className="font-semibold">{tone.label}</span>
              <span className="text-ink-2"> · blended from {formatCount(totalReviews)} reviews</span>
            </p>
          )}
          {matchScore != null && matchScore !== resort.composite_score && (
            <p data-testid="match-score" className="mt-1 text-sm text-ink-2">
              Your match: <span className="font-rounded text-lg font-bold text-accent num">{Math.round(matchScore)}</span> / 100
            </p>
          )}
          {why.length > 0 && (
            <div data-testid="why-match" className="mt-2 rounded-row bg-raised/60 p-3">
              <h3 className="mb-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3">Why this match</h3>
              <ul className="space-y-1">
                {why.map((line) => (
                  <li key={line.label} className="flex items-center gap-2 text-sm">
                    {line.hit ? <CircleCheck className="size-4 text-mint-ink" aria-hidden="true" /> : <CircleDashed className="size-4 text-ink-3" aria-hidden="true" />}
                    <span className={line.hit ? '' : 'text-ink-3'}>{line.label}</span>
                    <span className="sr-only">{line.hit ? 'matches' : 'does not match or unknown'}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-2xs text-ink-3">Match = 60 % rating quality + 40 % fit with your choices. Unknown values count as no fit.</p>
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {tags.guest_profile.map((p) => <Tag key={p} icon={GUEST_ICONS[p]} label={GUEST_LABELS[p]} className="h-6 px-2 text-xs" />)}
            {beach && <Tag icon={BEACH_ICONS[beach]} label={BEACH_LABELS[beach]} className="h-6 px-2 text-xs" />}
            {tags.guest_profile.length === 0 && <span className="text-sm text-ink-3">Not yet tagged</span>}
            <span className="ml-auto"><LevelBadge lvl={tags.guest_profile.length ? levels.guest_profile : null} /></span>
          </div>
          <div className="mt-3">
            <h3 className="mb-1 text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3">Evidence for this resort</h3>
            <EvidenceBar dist={dist} />
          </div>
        </section>

        <RatingsSection resort={resort} id="d-ratings" />
        <ReviewsSection research={research} id="d-guests" />
        <DiningSection fact={facts.dining} id="d-dining" />

        <Section id="d-facts" title="At a glance" testid="facts">
          <dl className="grid grid-cols-2 gap-1.5">
            <Fact icon={Wallet} label="Price" lvl={levels.price_tier} testid="fact-price"
              value={resort.price_tier != null ? `${priceLabel(resort.price_tier)} · ${PRICE_WORDS[resort.price_tier]}` : null} />
            <Fact icon={Utensils} label="Board" lvl={levels.food_concept} value={resort.food_concept} testid="fact-board" />
            <Fact icon={beach ? BEACH_ICONS[beach] : Waves} label="Beach" lvl={levels.beach_type} value={beach ? BEACH_LABELS[beach] : null} testid="fact-beach" />
            <Fact icon={Waves} label="Sea entry" lvl={sea?.lvl} value={sea ? SEA_ENTRY[sea.v] : null} testid="fact-sea" />
            <Fact icon={Calendar} label="Built" lvl={facts.year_built?.lvl} value={facts.year_built?.v ?? null} testid="fact-built" />
            <Fact icon={Hammer} label="Renovated" lvl={facts.renovation?.lvl} value={facts.renovation?.v ?? null} testid="fact-renovation" />
            <Fact icon={BedDouble} label="Rooms" lvl={facts.rooms?.lvl} value={facts.rooms?.v ?? null} testid="fact-rooms" />
            <Fact icon={Star} label="Category" value={resort.stars ? `${resort.stars}★` : null} lvl="B" testid="fact-stars" />
            {facts.min_age && <Fact icon={Users} label="Minimum age" lvl={facts.min_age.lvl} value={`${facts.min_age.v}+`} testid="fact-minage" wide />}
          </dl>
        </Section>

        <FacilitiesSection facts={facts} />
        <LocationSection distances={resort.distances} id="d-location" />

        <Section title="Why it’s listed" icon={ListChecks} testid="selection-reason">
          <ul className="space-y-1 text-base text-ink-2">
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

        <Section id="d-sources" title="Sources" testid="sources">
          <p className="mb-2 text-sm text-ink-2">{CONFIDENCE_COPY[resort.tags_confidence]}.</p>
          <ul className="space-y-1">
            {sourceLinks.map((s) => (
              <li key={`${s.label}-${s.url}`} className="min-w-0">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex min-h-8 min-w-0 items-center gap-1.5 text-sm text-accent">
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{s.label} · {hostOf(s.url)}</span>
                </a>
              </li>
            ))}
            {website && (
              <li className="min-w-0">
                <a href={website} target="_blank" rel="noopener noreferrer" data-testid="website-link" className="flex min-h-8 min-w-0 items-center gap-1.5 text-sm text-accent">
                  <Globe className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Official website · {hostOf(website)}</span>
                </a>
              </li>
            )}
            <li className="min-w-0">
              <a href={`https://www.openstreetmap.org/${resort.osm_ref}`} target="_blank" rel="noopener noreferrer" className="flex min-h-8 min-w-0 items-center gap-1.5 text-sm text-accent">
                <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">Location · openstreetmap.org</span>
              </a>
            </li>
          </ul>
          <div className="mt-4"><LevelLegend /></div>
        </Section>

        <p className="mt-8 text-center text-2xs text-ink-3">
          {research ? `Researched ${research.checked_at} · ` : ''}Map data © OpenStreetMap contributors (ODbL)
        </p>
      </div>
      </>)}
    </Sheet>
  );
}
