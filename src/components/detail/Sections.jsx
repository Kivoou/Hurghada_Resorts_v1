import { Check, Clock, ExternalLink, Minus, Plane, ThumbsDown, ThumbsUp } from 'lucide-react';
import { platformBreakdown } from '../../scoring';
import { AI_STATUS, DINING_LABELS, FACILITIES, LEVELS, formatCount } from '../../lib/constants';
import { GOOGLE_MAX_AGE_DAYS } from '../../lib/freshness';
import { cn } from '../../lib/cn';

const isScored = (lvl) => lvl === 'A' || lvl === 'B';

/** Evidence level pill. `lvl` null renders nothing. */
export function LevelBadge({ lvl, label }) {
  if (!lvl || !LEVELS[lvl]) return null;
  return (
    <span title={LEVELS[lvl].hint} data-level={lvl}
      className={cn('inline-flex h-[18px] shrink-0 items-center rounded-full px-1.5 text-[10px] font-semibold uppercase tracking-wide', LEVELS[lvl].cls)}>
      {label ?? LEVELS[lvl].label}
    </span>
  );
}

export function Section({ title, icon: Icon, testid, aside, children }) {
  return (
    <section data-testid={testid} aria-label={title} className="mt-6 min-w-0">
      <h3 className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
        {Icon && <Icon className="size-3.5" aria-hidden="true" />} {title}
        {aside && <span className="ml-auto normal-case tracking-normal">{aside}</span>}
      </h3>
      {children}
    </section>
  );
}

const Pending = ({ children }) => <p className="text-[14px] text-zinc-400">{children}</p>;

/** Google + researched platforms. Level C/X ratings are shown but marked "not in score". */
export function RatingsSection({ resort }) {
  const scored = platformBreakdown(resort);
  const facts = resort.research?.facts ?? {};
  const rows = [['google', 'Google'], ['hc', 'HolidayCheck'], ['ta', 'Tripadvisor']].map(([key, label]) => {
    const platform = scored.find((p) => p.key === key);
    const est = key !== 'google' && facts[key] && !isScored(facts[key].lvl) ? facts[key] : null;
    return { key, label, platform, est };
  });
  const any = rows.some((r) => r.platform || r.est);

  return (
    <Section title="Ratings" testid="ratings" aside={resort.ratings_updated && <span className="text-[11px] text-zinc-400">updated {resort.ratings_updated}</span>}>
      {!any && (
        <p data-testid="ratings-pending" className="flex items-start gap-2 rounded-2xl bg-amber-500/10 p-3 text-[14px] text-amber-800 dark:text-amber-300">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>Ratings pending. Google, HolidayCheck and Tripadvisor scores haven’t been added yet.</span>
        </p>
      )}
      {resort.google_expired && (
        <p data-testid="google-expired" className="mb-2 text-[13px] text-zinc-500">
          Google rating hidden: older than {GOOGLE_MAX_AGE_DAYS} days. Update due.
        </p>
      )}
      <div className="space-y-3">
        {rows.map(({ key, label, platform, est }) => {
          if (!platform && !est) return null;
          const lvl = key === 'google' ? null : facts[key]?.lvl;
          return (
            <div key={key} data-testid={`rating-${key}`}>
              <div className="flex items-baseline justify-between gap-2 text-[14px]">
                <span className="flex items-center gap-1.5 font-medium">
                  {label}
                  {platform ? <LevelBadge lvl={lvl} /> : <LevelBadge lvl={est.lvl} />}
                  {key === 'google' && resort.google_url && (
                    <a href={resort.google_url} target="_blank" rel="noopener noreferrer" aria-label="Open in Google Maps" className="text-teal-700 dark:text-teal-400">
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  )}
                </span>
                <span className="tabular-nums text-zinc-500">
                  {platform ? (
                    <>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{platform.rating.toFixed(1)}</span>/{platform.max} · {formatCount(platform.count)}
                    </>
                  ) : (
                    <>{est.v.rating.toFixed(1)}/{key === 'hc' ? 6 : 5} · {formatCount(est.v.count)} <span className="text-[11px]">· not in score</span></>
                  )}
                </span>
              </div>
              {platform && (
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div className="h-full rounded-full bg-teal-500" style={{ width: `${platform.normalised * 100}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {resort.google_fetched_at && (
        <p className="mt-2 text-[11px] text-zinc-400">Google data fetched {resort.google_fetched_at.slice(0, 10)}. Ratings © their platforms.</p>
      )}
    </Section>
  );
}

function PointList({ items, icon: Icon, tone, testid }) {
  return (
    <ul data-testid={testid} className="space-y-1.5">
      {items.map((p) => (
        <li key={p.t} className="flex items-start gap-2 text-[14px] leading-snug">
          <Icon className={cn('mt-0.5 size-4 shrink-0', tone)} aria-hidden="true" />
          <span className="min-w-0 flex-1">{p.t}</span>
          <span className="shrink-0 text-[11px] tabular-nums text-zinc-400" title={`${p.n} source${p.n === 1 ? '' : 's'}`}>{p.n}×</span>
        </li>
      ))}
    </ul>
  );
}

export function ReviewsSection({ research }) {
  const ups = research?.upsides ?? [];
  const downs = research?.downsides ?? [];
  if (!ups.length && !downs.length) {
    return <Section title="What guests say" testid="reviews"><Pending>Review insights not yet researched.</Pending></Section>;
  }
  const incomplete = ups.length < 3 || downs.length < 3;
  return (
    <Section title="What guests say" testid="reviews" aside={research.period && <span className="text-[11px] text-zinc-400">reviews {research.period}</span>}>
      <div className="space-y-3.5">
        <div><PointList items={ups} icon={ThumbsUp} tone="text-emerald-600" testid="upsides" /></div>
        <div><PointList items={downs} icon={ThumbsDown} tone="text-rose-500" testid="downsides" /></div>
      </div>
      <p className="mt-2 text-[11px] text-zinc-400">
        Summarised in our own words; “n×” = number of sources mentioning it.
        {incomplete && <span data-testid="reviews-incomplete"> Incomplete: fewer than 3 upsides or downsides found.</span>}
      </p>
    </Section>
  );
}

export function DiningSection({ fact }) {
  if (!fact) return <Section title="Dining" testid="dining"><Pending>Not yet researched.</Pending></Section>;
  const rows = Object.entries(DINING_LABELS).filter(([type]) => fact.v[type]);
  return (
    <Section title="Dining" testid="dining" aside={<LevelBadge lvl={fact.lvl} />}>
      <table className="w-full text-[14px]">
        <thead className="sr-only"><tr><th>Type</th><th>Number</th><th>All-inclusive</th></tr></thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
          {rows.map(([type, label]) => (
            <tr key={type}>
              <td className="py-1.5 pr-2">{label}</td>
              <td className="py-1.5 pr-2 text-right font-semibold tabular-nums">{fact.v[type].n}</td>
              <td className="py-1.5 text-right text-zinc-500">{AI_STATUS[fact.v[type].ai]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

export function FacilitiesSection({ facts }) {
  const known = Object.keys(FACILITIES).filter((k) => facts[k]);
  if (!known.length) return <Section title="Facilities" testid="facilities"><Pending>Not yet researched.</Pending></Section>;
  return (
    <Section title="Facilities" testid="facilities">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        {Object.entries(FACILITIES).map(([key, { label, icon: Icon }]) => {
          const f = facts[key];
          const state = f ? (f.v ? 'yes' : 'no') : 'unknown';
          return (
            <li key={key} data-facility={key} data-state={state} className={cn('flex items-center gap-2 text-[14px]', state !== 'yes' && 'text-zinc-400')}>
              {state === 'yes' ? <Check className="size-4 text-teal-600" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
              <Icon className="size-3.5" aria-hidden="true" />
              <span className="truncate">{label}</span>
              <span className="sr-only">{state}</span>
              {state === 'unknown' && <span className="ml-auto text-[10px] uppercase tracking-wide">?</span>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function LocationSection({ distances }) {
  return (
    <Section title="Location" testid="location" icon={Plane}>
      <p className="text-[14px]">
        <span className="font-semibold tabular-nums">{distances.airport_km} km</span> to Hurghada Airport ·{' '}
        <span className="font-semibold tabular-nums">{distances.town_km} km</span> to {distances.town}
      </p>
      <p className="mt-1 text-[11px] text-zinc-400">Straight-line distances, not driving routes.</p>
    </Section>
  );
}

export function LevelLegend() {
  return (
    <ul data-testid="level-legend" className="space-y-1.5">
      {Object.entries(LEVELS).map(([lvl, { hint }]) => (
        <li key={lvl} className="flex items-center gap-2 text-[13px] text-zinc-500">
          <LevelBadge lvl={lvl} /> <span>{hint}</span>
        </li>
      ))}
    </ul>
  );
}
