import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { Chip } from './Chip';
import { META, selectActiveFilterCount, useFilterStore } from '../store/useFilterStore';
import { BEACH_TYPES, FILTER_GROUPS, GUEST_PROFILES, SPRING, priceLabel } from '../lib/constants';
import { cn } from '../lib/cn';

const fade = {
  initial: { opacity: 0, filter: 'blur(6px)' },
  animate: { opacity: 1, filter: 'blur(0px)', transition: { delay: 0.08, duration: 0.22 } },
  exit: { opacity: 0, filter: 'blur(6px)', transition: { duration: 0.12 } },
};

/** Human-readable labels for intents inferred from the free-text query. */
function describeIntents(intents) {
  return [
    ...intents.guestProfiles.map((v) => GUEST_PROFILES[v].label),
    ...intents.beachTypes.map((v) => BEACH_TYPES[v].label),
    ...intents.zones,
    ...(intents.priceTiers.length ? [intents.priceTiers.map(priceLabel).join(' / ')] : []),
    ...intents.foodConcepts,
  ];
}

/** Below 80 % coverage a filter only knows part of the list; say so (plan W14). */
function coverageHint(group) {
  if (!group.needs) return null;
  const count = META.coverage[group.needs] ?? 0;
  return count / META.total >= 0.8 ? null : <span className="ml-1 normal-case tracking-normal text-white/35">· {group.unit} {count}/{META.total}</span>;
}

function IslandCollapsed() {
  const query = useFilterStore((s) => s.query);
  const activeCount = useFilterStore(selectActiveFilterCount);
  const setIslandOpen = useFilterStore((s) => s.setIslandOpen);

  return (
    <motion.button
      {...fade}
      type="button"
      data-testid="island-trigger"
      aria-expanded="false"
      aria-label="Search and filter resorts"
      onClick={() => setIslandOpen(true)}
      className="flex h-11 w-full items-center gap-2.5 px-4 text-left"
    >
      <Search className="size-[18px] shrink-0 text-white/70" aria-hidden="true" />
      <span className={cn('min-w-0 flex-1 truncate text-[15px]', query ? 'text-white' : 'text-white/55')}>
        {query || 'Family, reef, Makadi…'}
      </span>
      {activeCount > 0 ? (
        <span data-testid="active-filter-count"
          className="grid h-6 min-w-6 place-items-center rounded-full bg-teal-400 px-1.5 text-[13px] font-semibold tabular-nums text-zinc-950">
          {activeCount}
        </span>
      ) : (
        <SlidersHorizontal className="size-[18px] shrink-0 text-white/70" aria-hidden="true" />
      )}
    </motion.button>
  );
}

function IslandExpanded() {
  const query = useFilterStore((s) => s.query);
  const filters = useFilterStore((s) => s.filters);
  const intents = useFilterStore((s) => s.intents);
  const resultCount = useFilterStore((s) => s.results.length);
  const { setQuery, toggleFilter, resetFilters, setIslandOpen } = useFilterStore.getState();
  const inputRef = useRef(null);
  const intentLabels = describeIntents(intents);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <motion.div {...fade} className="flex flex-col" role="dialog" aria-label="Search and filters">
      {/* Search row */}
      <div className="flex items-center gap-2 p-2.5">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-white/10 px-3.5">
          <Search className="size-[18px] shrink-0 text-white/60" aria-hidden="true" />
          <input
            ref={inputRef}
            data-testid="search-input"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setIslandOpen(false)}
            placeholder="Try “family reef makadi cheap”"
            aria-label="Search resorts"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-white placeholder:text-white/40 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search"
              className="grid size-6 shrink-0 place-items-center rounded-full bg-white/20">
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </label>
        <button type="button" onClick={() => setIslandOpen(false)} data-testid="island-done"
          className="h-11 shrink-0 rounded-full px-3 text-[15px] font-semibold text-teal-300">
          Done
        </button>
      </div>

      {/* Inferred intents */}
      {intentLabels.length > 0 && (
        <div data-testid="intent-row" className="flex flex-wrap items-center gap-1.5 px-4 pb-2">
          <Sparkles className="size-4 text-teal-300" aria-hidden="true" />
          <span className="sr-only">Understood:</span>
          {intentLabels.map((label) => <Chip key={label} variant="intent" label={label} />)}
        </div>
      )}

      {/* Filter groups */}
      <div className="max-h-[calc(100dvh-env(safe-area-inset-top)-210px)] overflow-y-auto overscroll-contain px-4 pb-2">
        {FILTER_GROUPS.map((group) => (
          <fieldset key={group.key} className="mb-3.5 min-w-0">
            <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-white/45">{group.title}{coverageHint(group)}</legend>
            <div className="flex flex-wrap gap-2">
              {group.options.map((option) => (
                <Chip
                  key={option.value}
                  variant="island"
                  icon={option.icon}
                  label={option.label}
                  pressed={filters[group.key].includes(option.value)}
                  onClick={() => toggleFilter(group.key, option.value)}
                  data-testid={`chip-${group.key}-${option.value}`}
                />
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 border-t border-white/10 p-2.5">
        <button type="button" onClick={resetFilters} data-testid="reset-filters"
          className="flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-medium text-white/70">
          <RotateCcw className="size-4" aria-hidden="true" /> Reset
        </button>
        <button type="button" onClick={() => setIslandOpen(false)} data-testid="show-results"
          className="h-11 flex-1 rounded-full bg-white text-[15px] font-semibold text-zinc-950 active:bg-white/80">
          Show {resultCount} {resultCount === 1 ? 'resort' : 'resorts'}
        </button>
      </div>
    </motion.div>
  );
}

/**
 * Pseudo-Dynamic-Island: a black capsule under the hardware island that morphs
 * (single `layout` element) into the search + filter panel.
 */
export function DynamicIsland() {
  const open = useFilterStore((s) => s.islandOpen);
  const setIslandOpen = useFilterStore((s) => s.setIslandOpen);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setIslandOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setIslandOpen]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="island-backdrop"
            className="fixed inset-0 z-[1090] bg-black/35 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIslandOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed inset-x-0 top-0 z-[1100] flex justify-center pt-safe">
        <motion.div
          layout
          transition={SPRING}
          data-testid="dynamic-island"
          data-state={open ? 'expanded' : 'collapsed'}
          style={{ borderRadius: open ? 30 : 24 }}
          className={cn(
            'pointer-events-auto mt-2 overflow-hidden bg-zinc-950/[0.92] text-white shadow-[0_12px_40px_-8px_rgba(0,0,0,0.5)] ring-1 ring-white/10 backdrop-blur-2xl backdrop-saturate-150',
            open ? 'w-[min(calc(100vw-24px),440px)]' : 'w-[min(calc(100vw-64px),300px)]',
          )}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {open ? <IslandExpanded key="expanded" /> : <IslandCollapsed key="collapsed" />}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
}
