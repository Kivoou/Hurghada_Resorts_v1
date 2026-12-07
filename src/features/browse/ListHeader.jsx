import { ChevronDown, Info, Map as MapIcon, WifiOff } from 'lucide-react';
import { META, useFilterStore } from '../../store/useFilterStore.js';
import { SORT_OPTIONS } from '../../domain/catalog.js';
import { sortAvailability } from '../../domain/availability.js';
import { Segmented } from '../../ui/Segmented.jsx';
import { useOnline } from '../../ui/useMedia.js';
import { ActiveRail } from './ActiveRail.jsx';
import { cn } from '../../lib/cn.js';

const AVAILABILITY = sortAvailability(META);
const VIEW_OPTIONS = { rows: 'Rows', table: 'Table' };

function OfflineBadge() {
  if (useOnline()) return null;
  return (
    <span data-testid="offline-badge" role="status" className="inline-flex h-6 shrink-0 items-center gap-1 rounded-pill bg-butter px-2 text-2xs font-semibold text-fillink">
      <WifiOff className="size-3" aria-hidden="true" /> Offline
    </span>
  );
}

/**
 * Sticky sheet header. `stuck` = the map has collapsed under it: the glass
 * fades in (opacity only, C2) and a map-strip button appears (C10: a real
 * button, first in the sheet's reading order).
 */
export function ListHeader({ stuck, compact, onExpandMap }) {
  const count = useFilterStore((s) => s.results.length);
  const sortBy = useFilterStore((s) => s.sortBy);
  const viewMode = useFilterStore((s) => s.viewMode);
  const setSortBy = useFilterStore((s) => s.setSortBy);
  const setViewMode = useFilterStore((s) => s.setViewMode);
  const openAbout = useFilterStore((s) => s.openAbout);
  const zone = useFilterStore((s) => s.results[0]?.zone);

  return (
    <header className="sticky top-0 z-20 px-4 pb-2 pt-[max(8px,env(safe-area-inset-top))]">
      <div aria-hidden="true" className={cn('material material-regular absolute inset-0 -z-10 transition-opacity duration-200', stuck ? 'opacity-100' : 'opacity-0')} />
      {compact && (
        stuck ? (
          <button type="button" onClick={onExpandMap} data-testid="map-strip"
            className="mb-1 flex h-8 w-full items-center gap-2 rounded-pill bg-raised/80 px-3 text-left text-sm text-ink-2">
            <MapIcon className="size-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">Expand map{zone ? ` · ${zone}` : ''}</span>
            <ChevronDown className="size-4 rotate-180" aria-hidden="true" />
          </button>
        ) : (
          // Same 32 px slot as the strip: the header never changes height while scrolling (no anchoring jumps).
          <div className="mb-1 flex h-8 items-start justify-center pt-0.5" aria-hidden="true"><div className="h-[5px] w-9 rounded-full bg-ink-3/40" /></div>
        )
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <h1 className="min-w-0 truncate text-xl font-bold tracking-tight">
            <span data-testid="result-count" className="font-rounded num">{count}</span>{' '}
            <span className="font-semibold">{count === 1 ? 'resort' : 'resorts'}</span>
          </h1>
          <OfflineBadge />
          <button type="button" onClick={openAbout} data-testid="about-open" aria-label="About this data and appearance"
            className="grid size-8 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-raised">
            <Info className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <label className="relative flex h-8 items-center rounded-pill bg-raised pl-3 pr-7 text-sm font-medium">
            <span className="sr-only">Sort by</span>
            <span className="max-w-[9.5rem] truncate">{SORT_OPTIONS[sortBy]}</span>
            <ChevronDown className="pointer-events-none absolute right-2 size-4 text-ink-3" aria-hidden="true" />
            <select data-testid="sort-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0" aria-label="Sort by">
              {Object.entries(SORT_OPTIONS).map(([value, label]) => (
                <option key={value} value={value}>{AVAILABILITY[value]?.reason ? `${label} (${AVAILABILITY[value].reason})` : label}</option>
              ))}
            </select>
          </label>
          <Segmented label="Layout" value={viewMode} options={VIEW_OPTIONS} onChange={setViewMode} size="sm" testid="view-toggle" />
        </div>
      </div>
      <ActiveRail />
    </header>
  );
}
