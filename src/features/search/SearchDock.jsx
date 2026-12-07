import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { GitCompareArrows, Heart, RotateCcw, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { META, selectActiveFilterCount, useFilterStore } from '../../store/useFilterStore.js';
import { useCollections } from '../../store/useCollections.js';
import { FILTER_GROUPS, coverageNote, filterValueLabel } from '../../domain/catalog.js';
import { FilterChip } from '../../ui/Chip.jsx';
import { OPTION_ICONS } from '../../ui/icons.js';
import { cn } from '../../lib/cn.js';

const SPRING = { type: 'spring', bounce: 0.16, duration: 0.5 };
const fade = {
  initial: { opacity: 0, filter: 'blur(6px)' },
  animate: { opacity: 1, filter: 'blur(0px)', transition: { delay: 0.08, duration: 0.2 } },
  exit: { opacity: 0, filter: 'blur(6px)', transition: { duration: 0.1 } },
};

/** Keep the dock above the iOS keyboard (visualViewport). */
function useKeyboardInset(active) {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return undefined;
    const update = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => { vv.removeEventListener('resize', update); vv.removeEventListener('scroll', update); setInset(0); };
  }, [active]);
  return inset;
}

/** Bar minimises while scrolling down, restores on scroll up (iOS 26 tab-bar behaviour). */
function useMinimiseOnScroll() {
  const [mini, setMini] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        if (Math.abs(y - last) > 8) setMini(y > last && y > 240);
        last = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);
  return mini;
}

function DockBar({ mini }) {
  const query = useFilterStore((s) => s.query);
  const activeCount = useFilterStore(selectActiveFilterCount);
  const onlyShortlist = useFilterStore((s) => s.onlyShortlist);
  const { setPanelOpen, setOnlyShortlist, setCompareOpen } = useFilterStore.getState();
  const shortlist = useCollections((s) => s.shortlist);
  const compare = useCollections((s) => s.compare);
  const pulse = useCollections((s) => s.pulse);

  return (
    <motion.div {...fade} className="flex items-center gap-1 p-1">
      <button type="button" data-testid="island-trigger" aria-expanded="false" aria-label="Search and filter resorts"
        onClick={() => setPanelOpen(true)}
        className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-pill bg-ink/[0.07] px-3.5 text-left">
        <Search className="size-[18px] shrink-0 text-ink-2" aria-hidden="true" />
        <span className={cn('min-w-0 flex-1 truncate text-base', query ? 'text-ink' : 'text-ink-3')}>
          {query || (mini ? 'Search' : 'Family, reef, Makadi…')}
        </span>
        {activeCount > 0 ? (
          <span data-testid="active-filter-count" className="grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-sm font-bold text-accent-ink num">{activeCount}</span>
        ) : (
          <SlidersHorizontal className="size-[18px] shrink-0 text-ink-2" aria-hidden="true" />
        )}
      </button>
      <button type="button" data-testid="shortlist-toggle" aria-pressed={onlyShortlist} onClick={() => setOnlyShortlist(!onlyShortlist)}
        aria-label={`Shortlist only, ${shortlist.length} saved`}
        className={cn('relative grid size-11 shrink-0 place-items-center rounded-full', onlyShortlist ? 'bg-coral text-fillink' : 'text-ink-2 hover:bg-raised')}>
        <Heart key={pulse?.kind === 'shortlist' ? pulse.at : 'h'} className={cn('size-5', pulse?.kind === 'shortlist' && 'fb-success', shortlist.length && !onlyShortlist && 'fill-coral text-coral')} aria-hidden="true" />
        {shortlist.length > 0 && <span className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-3xs font-bold text-canvas num" aria-hidden="true">{shortlist.length}</span>}
      </button>
      {compare.length > 0 && (
        <button type="button" data-testid="compare-open" onClick={() => setCompareOpen(true)} aria-label={`Compare ${compare.length} resorts`}
          className="mesh mesh-decide relative flex h-11 shrink-0 items-center gap-1.5 rounded-pill bg-lavender px-3.5 text-sm font-semibold text-fillink">
          <GitCompareArrows key={pulse?.at} className={cn('size-[18px]', pulse?.kind === 'compare' && 'fb-success', pulse?.kind === 'warning' && 'fb-warning')} aria-hidden="true" />
          <span className="num">{compare.length}</span>
        </button>
      )}
    </motion.div>
  );
}

function DockPanel() {
  const query = useFilterStore((s) => s.query);
  const filters = useFilterStore((s) => s.filters);
  const intents = useFilterStore((s) => s.intents);
  const facets = useFilterStore((s) => s.facets);
  const resultCount = useFilterStore((s) => s.results.length);
  const { setQuery, toggleFilter, resetFilters, setPanelOpen } = useFilterStore.getState();
  const inputRef = useRef(null);
  const intentLabels = FILTER_GROUPS.flatMap((g) => intents[g.key].map((v) => filterValueLabel(g.key, v)));

  useEffect(() => { inputRef.current?.focus({ preventScroll: true }); }, []);

  return (
    <motion.div {...fade} className="flex max-h-[calc(100dvh-env(safe-area-inset-top)-24px)] flex-col" role="dialog" aria-label="Search and filters">
      <div className="flex items-center gap-2 p-2">
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-pill bg-ink/[0.07] px-3.5">
          <Search className="size-[18px] shrink-0 text-ink-2" aria-hidden="true" />
          <input
            ref={inputRef}
            data-testid="search-input"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setPanelOpen(false)}
            placeholder="Try “family reef makadi cheap”"
            aria-label="Search resorts"
            className="min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-ink-3 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="grid size-6 shrink-0 place-items-center rounded-full bg-ink/15">
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </label>
        <button type="button" onClick={() => setPanelOpen(false)} data-testid="island-done" className="h-11 shrink-0 rounded-pill px-3 text-base font-semibold text-accent">
          Done
        </button>
      </div>

      {intentLabels.length > 0 && (
        <div data-testid="intent-row" className="flex flex-wrap items-center gap-1.5 px-4 pb-2">
          <Sparkles className="size-4 text-aqua-ink" aria-hidden="true" />
          <span className="sr-only">Understood:</span>
          {intentLabels.map((label) => (
            <span key={label} className="inline-flex h-6 items-center rounded-pill bg-aqua/15 px-2.5 text-xs font-medium text-aqua-ink">{label}</span>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
        {FILTER_GROUPS.map((group) => {
          const note = coverageNote(group, META);
          return (
            <fieldset key={group.key} className="mb-3 min-w-0">
              <legend className="mb-1.5 text-2xs font-semibold uppercase tracking-[0.08em] text-ink-3">
                {group.title}{note && <span className="ml-1 normal-case tracking-normal text-ink-3/80">· {note}</span>}
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {group.options.map((option) => (
                  <FilterChip
                    key={option.value}
                    icon={OPTION_ICONS[group.key]?.[option.value]}
                    label={option.label}
                    count={facets[group.key][option.value]}
                    pressed={filters[group.key].includes(option.value)}
                    onClick={() => toggleFilter(group.key, option.value)}
                    data-testid={`chip-${group.key}-${option.value}`}
                  />
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="flex items-center gap-2 border-t border-ink/10 p-2">
        <button type="button" onClick={resetFilters} data-testid="reset-filters" className="flex h-11 items-center gap-1.5 rounded-pill px-4 text-base font-medium text-ink-2">
          <RotateCcw className="size-4" aria-hidden="true" /> Reset
        </button>
        <button type="button" onClick={() => setPanelOpen(false)} data-testid="show-results"
          className="h-11 flex-1 rounded-pill bg-accent text-base font-semibold text-accent-ink active:opacity-80">
          Show <span className="num">{resultCount}</span> {resultCount === 1 ? 'resort' : 'resorts'}
        </button>
      </div>
    </motion.div>
  );
}

/**
 * Floating glass dock (plane P2). One `layout` element morphs from the bar
 * into the search + filter panel (spec §6.3 / C1 glass budget: thin tier).
 */
export function SearchDock() {
  const open = useFilterStore((s) => s.panelOpen);
  const setPanelOpen = useFilterStore((s) => s.setPanelOpen);
  const mini = useMinimiseOnScroll();
  const keyboard = useKeyboardInset(open);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setPanelOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setPanelOpen]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div key="dock-backdrop" className="fixed inset-0 z-[1090] bg-[oklch(0.15_0.02_268/0.4)]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setPanelOpen(false)} aria-hidden="true" />
        )}
      </AnimatePresence>
      <div className="pointer-events-none fixed inset-x-0 z-[1100] flex justify-center px-2.5 lg:right-auto lg:w-[440px]"
        style={{ bottom: `calc(max(10px, env(safe-area-inset-bottom)) + ${keyboard}px)` }}>
        <motion.div
          layout
          transition={SPRING}
          data-testid="dynamic-island"
          data-state={open ? 'expanded' : 'collapsed'}
          style={{ borderRadius: open ? 26 : 28 }}
          animate={{ scale: !open && mini ? 0.94 : 1, y: !open && mini ? 4 : 0 }}
          className={cn('material material-thin depth-3 pointer-events-auto w-full overflow-hidden', open ? 'max-w-[560px]' : 'max-w-[460px]')}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {open ? <DockPanel key="panel" /> : <DockBar key="bar" mini={mini} />}
          </AnimatePresence>
        </motion.div>
      </div>
    </>
  );
}
