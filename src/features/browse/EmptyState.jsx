import { SearchX, Undo2 } from 'lucide-react';
import { useFilterStore } from '../../store/useFilterStore.js';

/** D10: zero results → one-tap relaxers that promise an exact count. */
export function EmptyState() {
  const relaxers = useFilterStore((s) => s.relaxers);
  const resetFilters = useFilterStore((s) => s.resetFilters);
  const removeFilter = useFilterStore((s) => s.removeFilter);
  return (
    <div data-testid="empty-state" className="mesh mesh-empty mx-2.5 flex flex-col items-center gap-3 rounded-widget px-6 py-10 text-center">
      <SearchX className="size-9 text-ink-3" aria-hidden="true" />
      <p className="text-base text-ink-2">No resorts match this combination.</p>
      {relaxers.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-1.5" aria-label="Ways to get results">
          {relaxers.map((r) => (
            <li key={`${r.key}-${r.value}`}>
              <button type="button" data-testid="relaxer" onClick={() => removeFilter(r.key, r.value)}
                className="inline-flex h-9 items-center gap-1.5 rounded-pill bg-raised px-3 text-sm font-medium hover:bg-track">
                <Undo2 className="size-3.5 text-ink-3" aria-hidden="true" />
                Remove {r.label} <span className="num text-ink-3">→ {r.count}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={resetFilters} className="h-10 rounded-pill bg-accent px-5 text-base font-semibold text-accent-ink">
        Clear filters
      </button>
    </div>
  );
}
