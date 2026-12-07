import { LEVELS } from '../domain/catalog.js';
import { cn } from '../lib/cn.js';

const LEVEL_CLS = {
  A: 'bg-mint text-fillink',
  B: 'bg-sky text-fillink',
  C: 'bg-transparent text-ink-3 ring-1 ring-inset ring-ink-3/60 [border-style:dotted]',
  E: 'bg-transparent text-lavender-ink ring-1 ring-inset ring-lavender [border-style:dashed]',
  X: 'bg-butter text-fillink [background-image:repeating-linear-gradient(135deg,transparent_0_4px,oklch(0_0_0/0.12)_4px_6px)]',
};

/** Evidence level badge: letter + word, distinct without colour (solid / dotted / dashed / striped). */
export function LevelBadge({ lvl, label, className }) {
  if (!lvl || !LEVELS[lvl]) return null;
  return (
    <span title={LEVELS[lvl].hint} data-level={lvl}
      className={cn('inline-flex h-[18px] shrink-0 items-center gap-0.5 rounded-badge px-1.5 text-3xs font-bold uppercase tracking-wide', LEVEL_CLS[lvl], className)}>
      {label ?? LEVELS[lvl].label}
    </span>
  );
}

export function LevelLegend() {
  return (
    <ul data-testid="level-legend" className="space-y-1.5">
      {Object.entries(LEVELS).map(([lvl, { hint }]) => (
        <li key={lvl} className="flex items-center gap-2 text-sm text-ink-2">
          <span className="w-[68px] shrink-0"><LevelBadge lvl={lvl} /></span> <span>{hint}</span>
        </li>
      ))}
    </ul>
  );
}

/** Stacked A/B/C/E/X distribution bar with a text twin for screen readers. */
export function EvidenceBar({ dist, className }) {
  const total = Object.values(dist).reduce((a, b) => a + b, 0);
  const parts = [['A', 'bg-mint'], ['B', 'bg-sky'], ['C', 'bg-track'], ['E', 'bg-lavender'], ['X', 'bg-butter']];
  const words = parts.map(([k]) => `${LEVELS[k].label} ${dist[k]}`).join(', ');
  if (!total) return <p className={cn('text-xs text-ink-3', className)}>No evidence recorded yet.</p>;
  return (
    <div className={className}>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-raised" role="img" aria-label={`Evidence levels: ${words}`}>
        {parts.map(([k, cls]) => dist[k] > 0 && <span key={k} className={cls} style={{ width: `${(dist[k] / total) * 100}%` }} />)}
      </div>
      <p className="mt-1 flex flex-wrap gap-x-2.5 text-2xs text-ink-3 num" aria-hidden="true">
        {parts.map(([k]) => <span key={k}>{k} {dist[k]}</span>)}
      </p>
    </div>
  );
}
