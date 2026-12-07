import { Check, Clock, ExternalLink, Minus, Plane, ThumbsDown, ThumbsUp } from 'lucide-react';
import { platformBreakdown } from '../../scoring.js';
import { AI_STATUS, DINING_LABELS, FACILITY_LABELS, formatCount } from '../../domain/catalog.js';
import { GOOGLE_MAX_AGE_DAYS } from '../../lib/freshness.js';
import { AI_TONE } from '../../design/tokens.js';
import { FACILITY_ICONS } from '../../ui/icons.js';
import { LevelBadge } from '../../ui/Evidence.jsx';
import { TONE_BG } from '../../ui/tone.js';
import { cn } from '../../lib/cn.js';

const isScored = (lvl) => lvl === 'A' || lvl === 'B';

export function Section({ id, title, icon: Icon, testid, aside, children }) {
  return (
    <section id={id} data-testid={testid} aria-labelledby={id ? `${id}-h` : undefined} aria-label={id ? undefined : title} className="mt-5 min-w-0 scroll-mt-14">
      <h3 id={id ? `${id}-h` : undefined} className="mb-2 flex items-center gap-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3">
        {Icon && <Icon className="size-3.5" aria-hidden="true" />} {title}
        {aside && <span className="ml-auto normal-case tracking-normal">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

const Pending = ({ children }) => <p className="text-base text-ink-3">{children}</p>;

/**
 * Ratings: platform bars normalised to 0–100 with a confidence whisker that
 * narrows as review counts grow (≈ 1/√n). A data table twin carries the numbers.
 */
export function RatingsSection({ resort, id }) {
  const scored = platformBreakdown(resort);
  const facts = resort.research?.facts ?? {};
  const rows = [['google', 'Google'], ['hc', 'HolidayCheck'], ['ta', 'Tripadvisor']].map(([key, label]) => {
    const platform = scored.find((p) => p.key === key);
    const est = key === 'hc' && facts[key] && !isScored(facts[key].lvl) ? facts[key] : null;
    return { key, label, platform, est };
  });
  const any = rows.some((r) => r.platform || r.est);

  return (
    <Section id={id} title="Ratings" testid="ratings" aside={resort.ratings_updated && <span className="text-2xs text-ink-3">updated {resort.ratings_updated}</span>}>
      {!any && (
        <p data-testid="ratings-pending" className="flex items-start gap-2 rounded-row bg-butter/15 p-3 text-base text-butter-ink">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>Ratings pending. Google, HolidayCheck and Tripadvisor scores haven’t been added yet.</span>
        </p>
      )}
      {resort.google_expired && (
        <p data-testid="google-expired" className="mb-2 text-sm text-ink-3">Google rating hidden: older than {GOOGLE_MAX_AGE_DAYS} days.</p>
      )}
      <div className="space-y-3">
        {rows.map(({ key, label, platform, est }) => {
          if (!platform && !est) return null;
          const lvl = key === 'hc' ? facts[key]?.lvl : null; // Google + Tripadvisor come straight from their APIs
          const whisker = platform ? Math.min(25, 100 / Math.sqrt(platform.count + 1)) : 0;
          return (
            <div key={key} data-testid={`rating-${key}`}>
              <div className="flex items-baseline justify-between gap-2 text-base">
                <span className="flex items-center gap-1.5 font-medium">
                  {label}
                  {platform ? <LevelBadge lvl={lvl} /> : <LevelBadge lvl={est.lvl} />}
                  {key === 'google' && resort.google_url && (
                    <a href={resort.google_url} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps" className="text-accent">
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </span>
                <span className="text-ink-2 num">
                  {platform ? (
                    <><span className="font-semibold text-ink">{platform.rating.toFixed(1)}</span>/{platform.max} · {formatCount(platform.count)}</>
                  ) : (
                    <>{est.v.rating.toFixed(1)}/{key === 'hc' ? 6 : 5} · {formatCount(est.v.count)} <span className="text-2xs">· not in score</span></>
                  )}
                </span>
              </div>
              {platform && (
                <div className="relative mt-1.5 h-2 rounded-full bg-raised" aria-hidden="true">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${platform.normalised * 100}%` }} />
                  <span className="absolute top-1/2 h-3 -translate-y-1/2 border-x-2 border-ink/40"
                    style={{ left: `${Math.max(0, platform.normalised * 100 - whisker / 2)}%`, width: `${whisker}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {resort.google_fetched_at && <p className="mt-2 text-2xs text-ink-3">Google data fetched {resort.google_fetched_at.slice(0, 10)}. Ratings © their platforms.</p>}
    </Section>
  );
}

function PointList({ items, icon: Icon, tone, testid, label }) {
  return (
    <ul data-testid={testid} aria-label={label} className="space-y-1.5">
      {items.map((p) => (
        <li key={p.t} className="flex items-start gap-2 text-base leading-snug">
          <Icon className={cn('mt-0.5 size-4 shrink-0', tone)} aria-hidden="true" />
          <span className="min-w-0 flex-1">{p.t}</span>
          <span className="flex shrink-0 gap-0.5 pt-1.5" title={`${p.n} source${p.n === 1 ? '' : 's'}`} aria-label={`${p.n} sources`}>
            {Array.from({ length: Math.min(p.n, 4) }, (_, i) => <span key={i} className="size-1.5 rounded-full bg-ink-3" />)}
            <span className="sr-only">{p.n}×</span>
          </span>
          <span className="w-5 shrink-0 text-right text-2xs text-ink-3 num" aria-hidden="true">{p.n}×</span>
        </li>
      ))}
    </ul>
  );
}

export function ReviewsSection({ research, id }) {
  const ups = research?.upsides ?? [];
  const downs = research?.downsides ?? [];
  if (!ups.length && !downs.length) {
    return <Section id={id} title="What guests say" testid="reviews"><Pending>Review insights not yet researched.</Pending></Section>;
  }
  const incomplete = ups.length < 3 || downs.length < 3;
  return (
    <Section id={id} title="What guests say" testid="reviews" aside={research.period && <span className="text-2xs text-ink-3">reviews {research.period}</span>}>
      <div className="space-y-3">
        <PointList items={ups} icon={ThumbsUp} tone="text-mint-ink" testid="upsides" label="Upsides" />
        <PointList items={downs} icon={ThumbsDown} tone="text-coral-ink" testid="downsides" label="Downsides" />
      </div>
      <p className="mt-2 text-2xs text-ink-3">
        Summarised in our own words; dots / “n×” = number of sources mentioning it.
        {incomplete && <span data-testid="reviews-incomplete"> Incomplete: fewer than 3 upsides or downsides found.</span>}
      </p>
    </Section>
  );
}

export function DiningSection({ fact, id }) {
  if (!fact) return <Section id={id} title="Dining" testid="dining"><Pending>Not yet researched.</Pending></Section>;
  const rows = Object.entries(DINING_LABELS).filter(([type]) => fact.v[type]);
  return (
    <Section id={id} title="Dining" testid="dining" aside={<LevelBadge lvl={fact.lvl} />}>
      <table className="w-full text-base">
        <thead className="sr-only"><tr><th>Type</th><th>Number</th><th>All-inclusive</th></tr></thead>
        <tbody className="divide-y divide-ink/[0.08]">
          {rows.map(([type, label]) => {
            const tone = AI_TONE[fact.v[type].ai];
            return (
              <tr key={type}>
                <td className="py-1.5 pr-2">{label}</td>
                <td className="py-1.5 pr-2 text-right font-semibold num">{fact.v[type].n}</td>
                <td className="py-1.5 text-right text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn('size-2 rounded-full', tone ? TONE_BG[tone] : 'hatch ring-1 ring-ink-3')} aria-hidden="true" />
                    {AI_STATUS[fact.v[type].ai]}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

export function FacilitiesSection({ facts, id }) {
  const known = Object.keys(FACILITY_LABELS).filter((k) => facts[k]);
  if (!known.length) return <Section id={id} title="Facilities" testid="facilities"><Pending>Not yet researched.</Pending></Section>;
  return (
    <Section id={id} title="Facilities" testid="facilities">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {Object.entries(FACILITY_LABELS).map(([key, label]) => {
          const f = facts[key];
          const state = f ? (f.v ? 'yes' : 'no') : 'unknown';
          const Icon = FACILITY_ICONS[key];
          return (
            <li key={key} data-facility={key} data-state={state} className={cn('flex items-center gap-2 text-base', state !== 'yes' && 'text-ink-3')}>
              {state === 'yes' ? <Check className="size-4 text-mint-ink" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
              <Icon className="size-3.5" aria-hidden="true" />
              <span className="truncate">{label}</span>
              <span className="sr-only">{state}</span>
              {state === 'unknown' && <span className="ml-auto text-3xs uppercase tracking-wide">?</span>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function LocationSection({ distances, id }) {
  return (
    <Section id={id} title="Location" testid="location" icon={Plane}>
      <p className="text-base">
        <span className="font-semibold num">{distances.airport_km} km</span> to Hurghada Airport ·{' '}
        <span className="font-semibold num">{distances.town_km} km</span> to {distances.town}
      </p>
      <p className="mt-1 text-2xs text-ink-3">Straight-line distances, not driving routes.</p>
    </Section>
  );
}
