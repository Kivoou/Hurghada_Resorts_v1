import { ChevronDown, Info } from 'lucide-react';
import { useFilterStore } from '../store/useFilterStore';
import { SORT_OPTIONS } from '../lib/constants';
import { OfflineBadge } from './OfflineBadge';

/** Sheet header: grabber, result count and a native (iOS picker) sort menu. */
export function ListHeader() {
  const count = useFilterStore((s) => s.results.length);
  const sortBy = useFilterStore((s) => s.sortBy);
  const setSortBy = useFilterStore((s) => s.setSortBy);
  const openAbout = useFilterStore((s) => s.openAbout);

  return (
    <header className="shrink-0 px-5 pb-2 pt-2">
      <div className="mx-auto mb-2 h-1.5 w-9 rounded-full bg-zinc-300 dark:bg-zinc-700" aria-hidden="true" />
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="min-w-0 truncate text-[22px] font-bold tracking-tight">
            <span data-testid="result-count" className="tabular-nums">{count}</span>{' '}
            {count === 1 ? 'resort' : 'resorts'}
          </h1>
          <OfflineBadge />
          <button type="button" onClick={openAbout} data-testid="about-open" aria-label="About this data"
            className="grid size-8 shrink-0 place-items-center rounded-full text-zinc-400 active:bg-zinc-900/[0.06]">
            <Info className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <label className="relative flex h-9 shrink-0 items-center rounded-full bg-zinc-900/[0.06] pl-3.5 pr-8 text-[14px] font-medium dark:bg-white/10">
          <span className="sr-only">Sort by</span>
          {SORT_OPTIONS[sortBy]}
          <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-zinc-500" aria-hidden="true" />
          <select
            data-testid="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            aria-label="Sort by"
          >
            {Object.entries(SORT_OPTIONS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}
