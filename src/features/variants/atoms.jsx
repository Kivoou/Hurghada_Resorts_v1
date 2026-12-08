import { Check, CircleHelp, ExternalLink, GitCompareArrows, Globe, Heart, X } from 'lucide-react';
import { ratingSummary } from '../../domain/profile.js';
import { formatCount, priceLabel } from '../../domain/catalog.js';
import { SCORE_TONE } from '../../design/tokens.js';
import { TONE_BG } from '../../ui/tone.js';
import { hostOf } from '../../lib/url.js';
import { cn } from '../../lib/cn.js';

const BADGE = { xs: 'h-5 min-w-7 px-1 text-xs', sm: 'h-7 min-w-9 px-1.5 text-sm', md: 'size-11 text-lg', lg: 'size-14 text-2xl' };

/** Score as a tone-filled badge. Unrated: hatched with an en dash, never a number. */
export function ScoreBadge({ resort, size = 'sm', showBand = false, className }) {
  const { score, band } = ratingSummary(resort);
  const unrated = score == null;
  const label = unrated ? 'Not yet rated' : `Score ${Math.round(score)}, ${band.label}`;
  return (
    <span role="img" aria-label={label} title={label} data-unrated={unrated || undefined}
      className={cn('inline-grid shrink-0 place-items-center rounded-[10px] font-rounded font-bold leading-none num',
        BADGE[size], unrated ? 'hatch text-ink-3' : `${TONE_BG[SCORE_TONE[band.tone]]} text-fillink`, className)}>
      <span className="flex flex-col items-center">
        {unrated ? '–' : Math.round(score)}
        {showBand && <span className="mt-0.5 text-[0.5rem] font-semibold uppercase tracking-wide opacity-80">{unrated ? 'unrated' : band.label.split(' ').at(-1)}</span>}
      </span>
    </span>
  );
}

/** HolidayCheck rating on its own 6-point scale, with review volume. */
export function HcRating({ resort, className, long = false }) {
  const { hc } = ratingSummary(resort);
  if (!hc) return <span className={cn('text-ink-3', className)}>{long ? 'No HolidayCheck rating yet' : 'HC –'}</span>;
  return (
    <span className={cn('whitespace-nowrap num', className)} aria-label={`HolidayCheck ${hc.rating.toFixed(1)} of 6 from ${hc.count} reviews`}>
      <span aria-hidden="true">{long ? 'HolidayCheck ' : 'HC '}<b className="font-semibold text-ink">{hc.rating.toFixed(1)}</b>/6 · {formatCount(hc.count)}</span>
    </span>
  );
}

export const PriceText = ({ tier, className }) => (tier == null
  ? <span className={cn('text-ink-3', className)} aria-label="Price unknown">€?</span>
  : <span className={cn('font-semibold tracking-wider text-lavender-ink num', className)} aria-label={`Price tier ${tier} of 4`}>
      {priceLabel(tier)}<span className="text-ink-3/50" aria-hidden="true">{priceLabel(4 - tier)}</span>
    </span>);

const STATE = {
  yes: { Icon: Check, cls: 'bg-mint text-fillink', word: 'yes' },
  no: { Icon: X, cls: 'bg-coral/25 text-coral-ink', word: 'no' },
  unknown: { Icon: CircleHelp, cls: 'text-ink-3 ring-1 ring-inset ring-ink-3/40 [border-style:dashed]', word: 'unknown' },
};

/** Yes / no / unknown glyph: distinct by shape, not only colour. */
export function StateGlyph({ state, label, size = 'sm' }) {
  if (state === 'info') return null;
  const { Icon, cls, word } = STATE[state];
  return (
    <span role="img" aria-label={`${label}: ${word}`} title={`${label}: ${word}`}
      className={cn('inline-grid shrink-0 place-items-center rounded-full', size === 'sm' ? 'size-4' : 'size-5', cls)}>
      <Icon className={size === 'sm' ? 'size-2.5' : 'size-3'} strokeWidth={3} aria-hidden="true" />
    </span>
  );
}

/** Thin proportional bar (0..1). Purely visual; the number next to it carries the meaning. */
export const MicroBar = ({ pct, className, tone = 'bg-accent' }) => (
  <span aria-hidden="true" className={cn('block h-1 overflow-hidden rounded-full bg-track', className)}>
    <span className={cn('block h-full rounded-full', tone)} style={{ width: `${Math.max(4, Math.round((pct ?? 0) * 100))}%` }} />
  </span>
);

/** Shortlist / compare indicators shown on every row layout. */
export function Marks({ shortlisted, comparing }) {
  if (!shortlisted && !comparing) return null;
  return (
    <span className="flex items-center gap-1">
      {comparing && <GitCompareArrows className="size-3 text-lavender-ink" aria-label="In compare" />}
      {shortlisted && <Heart className="size-3 fill-coral text-coral" aria-label="Shortlisted" />}
    </span>
  );
}

/** Compact provenance block every detail layout ends with (always shows OpenStreetMap). */
export function SourcesBlock({ resort }) {
  const facts = resort.research?.facts ?? {};
  const website = facts.website?.v ?? resort.website;
  const links = [
    ...Object.entries(facts).flatMap(([field, f]) => (f.src ?? []).map((url) => ({ url, label: field.replace(/_/g, ' ') }))),
    ...resort.sources.map((s) => ({ url: s.url, label: s.claim })),
  ].filter((s, i, all) => all.findIndex((o) => o.url === s.url && o.label === s.label) === i);
  return (
    <section data-testid="sources" aria-label="Sources" className="mt-4 border-t border-ink/[0.08] pt-3 text-sm">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <a href={`https://www.openstreetmap.org/${resort.osm_ref}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-accent">
          <ExternalLink className="size-3.5" aria-hidden="true" /> OpenStreetMap
        </a>
        {website && (
          <a href={website} target="_blank" rel="noopener noreferrer" data-testid="website-link" className="inline-flex min-h-8 items-center gap-1 text-accent">
            <Globe className="size-3.5" aria-hidden="true" /> {hostOf(website)}
          </a>
        )}
      </div>
      {links.length > 0 && (
        <details className="mt-1">
          <summary className="min-h-8 cursor-pointer py-1 text-ink-2">{links.length} research sources</summary>
          <ul className="space-y-0.5 pb-1">
            {links.map((s) => (
              <li key={`${s.label}-${s.url}`} className="min-w-0">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="block min-h-7 truncate py-0.5 text-xs text-accent">{s.label} · {hostOf(s.url)}</a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-1 text-2xs text-ink-3">{resort.research ? `Researched ${resort.research.checked_at} · ` : 'Not yet researched · '}Ratings updated {resort.ratings_updated ?? '—'} · Map © OpenStreetMap (ODbL)</p>
    </section>
  );
}
