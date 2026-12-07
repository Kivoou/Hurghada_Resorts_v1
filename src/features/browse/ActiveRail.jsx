import { Heart, Sparkles, X } from 'lucide-react';
import { useFilterStore } from '../../store/useFilterStore.js';
import { FILTER_GROUPS, filterValueLabel } from '../../domain/catalog.js';

/**
 * Active-filter rail: explicit chips (removable) and intents inferred from
 * the search text (✨, removed by clearing the text). Hidden when empty.
 */
export function ActiveRail() {
  const filters = useFilterStore((s) => s.filters);
  const intents = useFilterStore((s) => s.intents);
  const query = useFilterStore((s) => s.query);
  const onlyShortlist = useFilterStore((s) => s.onlyShortlist);
  const removeFilter = useFilterStore((s) => s.removeFilter);

  const explicit = FILTER_GROUPS.flatMap((g) => filters[g.key].map((value) => ({ key: g.key, value, label: filterValueLabel(g.key, value) })));
  const inferred = FILTER_GROUPS.flatMap((g) => intents[g.key].filter((v) => !filters[g.key].includes(v)).map((value) => ({ key: g.key, value, label: filterValueLabel(g.key, value) })));
  if (!explicit.length && !inferred.length && !query && !onlyShortlist) return null;

  const pill = 'inline-flex h-7 shrink-0 items-center gap-1 rounded-pill pl-2.5 pr-1.5 text-xs font-medium';
  return (
    <ul data-testid="active-rail" aria-label="Active filters" className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 pt-2">
      {onlyShortlist && (
        <li><button type="button" onClick={() => removeFilter('shortlist', true)} className={`${pill} bg-coral text-fillink`} aria-label="Remove filter: shortlist only">
          <Heart className="size-3" aria-hidden="true" /> Shortlist <X className="size-3.5" aria-hidden="true" />
        </button></li>
      )}
      {query && (
        <li><button type="button" onClick={() => removeFilter('query', query)} className={`${pill} bg-raised text-ink`} aria-label={`Clear search ${query}`}>
          “{query}” <X className="size-3.5 text-ink-3" aria-hidden="true" />
        </button></li>
      )}
      {explicit.map((f) => (
        <li key={`${f.key}-${f.value}`}><button type="button" onClick={() => removeFilter(f.key, f.value)} className={`${pill} bg-accent text-accent-ink`} aria-label={`Remove filter: ${f.label}`}>
          {f.label} <X className="size-3.5" aria-hidden="true" />
        </button></li>
      ))}
      {inferred.map((f) => (
        <li key={`i-${f.key}-${f.value}`} className={`${pill} bg-aqua/15 pr-2.5 text-aqua-ink`}>
          <Sparkles className="size-3" aria-hidden="true" /><span className="sr-only">Understood from search:</span> {f.label}
        </li>
      ))}
    </ul>
  );
}
