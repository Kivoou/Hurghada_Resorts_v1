import { useMemo } from 'react';
import { X } from 'lucide-react';
import { Sheet } from '../../ui/Sheet.jsx';
import { ScorePill } from '../../ui/ScorePill.jsx';
import { LevelBadge } from '../../ui/Evidence.jsx';
import { RESORTS_BY_ID, useFilterStore } from '../../store/useFilterStore.js';
import { useCollections } from '../../store/useCollections.js';
import { compareRows } from '../../domain/compare.js';
import { cn } from '../../lib/cn.js';

/**
 * Side-by-side compare (≤ 3). Rows where *known* values differ are
 * highlighted; unknown values never count as a difference.
 */
export function CompareSheet() {
  const ids = useCollections((s) => s.compare);
  const { toggleCompare, clearCompare } = useCollections.getState();
  const setCompareOpen = useFilterStore((s) => s.setCompareOpen);
  const selectResort = useFilterStore((s) => s.selectResort);
  const resorts = useMemo(() => ids.map((id) => RESORTS_BY_ID.get(id)).filter(Boolean), [ids]);
  const rows = useMemo(() => compareRows(resorts), [resorts]);
  const close = () => setCompareOpen(false);

  const header = (
    <div className="pb-2">
      <h2 id="compare-title" className="text-xl font-bold tracking-tight">Compare</h2>
      <p className="text-sm text-ink-2">{resorts.length} of 3 · highlighted rows differ</p>
    </div>
  );

  return (
    <Sheet labelledBy="compare-title" onClose={close} testid="compare-sheet" closeTestid="compare-close" header={header} z={1250} broad className="mesh mesh-decide">
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-6">
        {resorts.length === 0 ? (
          <p className="p-4 text-base text-ink-3">Nothing to compare yet. Long-press a resort or use its compare button.</p>
        ) : (
          <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
            <caption className="sr-only">Comparison of {resorts.map((r) => r.name).join(', ')}</caption>
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 top-0 z-10 w-[6.5rem] bg-surface/90 p-2 text-left text-2xs font-semibold uppercase tracking-wider text-ink-3"><span className="sr-only">Field</span></th>
                {resorts.map((r) => (
                  <th key={r.id} scope="col" className="sticky top-0 bg-surface/90 p-2 text-left align-top">
                    <div className="flex items-start gap-1">
                      <button type="button" onClick={() => { close(); selectResort(r.id); }} className="min-w-0 flex-1 text-left">
                        <ScorePill resort={r} />
                        <span title={r.name} className="mt-1 line-clamp-2 text-sm font-semibold leading-tight [overflow-wrap:anywhere]">{r.name}</span>
                      </button>
                      <button type="button" onClick={() => toggleCompare(r.id)} aria-label={`Remove ${r.name} from compare`}
                        className="grid size-7 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-raised">
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} data-differs={row.differs || undefined} className={cn(row.differs && 'bg-lavender/10')}>
                  <th scope="row" className="sticky left-0 border-t border-ink/[0.06] bg-surface/90 p-2 text-left text-xs font-medium text-ink-2">
                    {row.label}{row.differs && <span className="ml-1 text-lavender-ink" aria-label="differs">●</span>}
                  </th>
                  {row.cells.map((cell, i) => (
                    <td key={resorts[i].id} className="border-t border-ink/[0.06] p-2 align-top">
                      {cell.v != null ? (
                        <span className="flex flex-wrap items-center gap-1">
                          <span className={cn('num', cell.lvl && `ev ev-${cell.lvl}`)}>{String(cell.v)}</span>
                          <LevelBadge lvl={cell.lvl} />
                        </span>
                      ) : <span className="text-ink-3">{cell.empty ?? 'Unknown'}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {resorts.length > 0 && (
          <button type="button" onClick={() => { clearCompare(); close(); }} className="mt-4 h-10 rounded-pill px-4 text-sm font-medium text-coral-ink hover:bg-raised">
            Clear compare
          </button>
        )}
      </div>
    </Sheet>
  );
}
