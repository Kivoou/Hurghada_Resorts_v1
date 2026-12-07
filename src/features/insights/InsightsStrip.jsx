import { useMemo } from 'react';
import { META, useFilterStore } from '../../store/useFilterStore.js';
import { evidenceDistribution, summary, zoneDistribution } from '../../domain/insights.js';
import { ZONE_TONE } from '../../design/tokens.js';
import { EvidenceBar } from '../../ui/Evidence.jsx';
import { TONE_BG } from '../../ui/tone.js';
import { cn } from '../../lib/cn.js';

const Widget = ({ title, children, className, testid }) => (
  <section aria-label={title} data-testid={testid}
    className={cn('flex h-[4.4rem] w-[13.5rem] shrink-0 snap-start flex-col justify-between rounded-row bg-surface px-3 py-2', className)}>
    <h2 className="text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3">{title}</h2>
    {children}
  </section>
);

/**
 * Insights strip (spec §5/§7): Summary · Zones (brushing) · Data health.
 * Each chart follows the Chart Accessibility Protocol: heading, summary
 * sentence, real controls or a data-table twin.
 */
export function InsightsStrip() {
  const results = useFilterStore((s) => s.results);
  const zonesActive = useFilterStore((s) => s.filters.zones);
  const toggleFilter = useFilterStore((s) => s.toggleFilter);
  const s = useMemo(() => summary(results), [results]);
  const zones = useMemo(() => zoneDistribution(results), [results]);
  const dist = useMemo(() => evidenceDistribution(results), [results]);
  const max = Math.max(1, ...zones.map((z) => z.count));

  return (
    <div className="scrollbar-none flex snap-x gap-2 overflow-x-auto px-2.5 pb-2" data-testid="insights">
      <Widget title="Overview" testid="widget-summary">
        <p className="flex items-baseline gap-3 text-sm text-ink-2">
          <span><b className="font-rounded text-xl font-bold text-ink num">{s.total}</b> shown</span>
          <span className="num"><b className="text-ink">{s.rated}</b> rated</span>
          <span className="num"><b className="text-ink">{s.tagged}</b> tagged</span>
        </p>
        <p className="text-2xs text-ink-3 num">{META.researched}/{META.total} researched · {META.done} complete</p>
      </Widget>

      <Widget title="By area · tap to filter" testid="widget-zones" className="w-[17rem]">
        <p className="sr-only">Resorts per area in the current results: {zones.map((z) => `${z.zone} ${z.count}`).join(', ')}.</p>
        <div role="group" aria-label="Filter by area" className="flex h-8 items-end gap-[3px]">
          {zones.map((z, i) => {
            const on = zonesActive.includes(z.zone);
            return (
              <button key={z.zone} type="button" onClick={() => toggleFilter('zones', z.zone)} aria-pressed={on}
                aria-label={`${z.zone}, ${z.count} resorts`} title={`${z.zone}: ${z.count}`}
                className="group relative flex h-full flex-1 items-end before:absolute before:-inset-y-2 before:inset-x-0 before:content-['']">
                <span className={cn('w-full rounded-t-[3px] transition-[height,opacity] duration-300 ease-out', TONE_BG[ZONE_TONE[i]], on ? 'opacity-100 ring-2 ring-ink' : z.count ? 'opacity-75 group-hover:opacity-100' : 'opacity-20')}
                  style={{ height: `${Math.max(8, (z.count / max) * 100)}%` }} />
              </button>
            );
          })}
        </div>
      </Widget>

      <Widget title="Data health" testid="widget-health">
        <EvidenceBar dist={dist} />
      </Widget>
    </div>
  );
}
