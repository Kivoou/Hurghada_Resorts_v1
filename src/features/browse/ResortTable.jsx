import { useLayoutEffect, useRef, useState } from 'react';
import { useFilterStore } from '../../store/useFilterStore.js';
import { usePrefs, DENSITIES } from '../../store/usePrefs.js';
import { fitColumns } from '../../domain/layoutMath.js';
import { completeness } from '../../domain/insights.js';
import { lastRenovationYear } from '../../domain/derive.js';
import { BEACH_LABELS, BOARD_MONOGRAM, GUEST_LABELS, priceLabel } from '../../domain/catalog.js';
import { Segmented } from '../../ui/Segmented.jsx';
import { ScorePill } from '../../ui/ScorePill.jsx';
import { ResortList } from './ResortList.jsx';
import { EmptyState } from './EmptyState.jsx';
import { cn } from '../../lib/cn.js';

const dash = <span className="text-ink-3">–</span>;
/** Columns in priority order (spec §7.2); minCh drives fitColumns (C5). */
const COLUMNS = [
  { key: 'name', label: 'Resort', minCh: 20, priority: 1, cell: (r) => r.name },
  { key: 'score', label: 'Score', minCh: 6, priority: 1, cell: (r) => <ScorePill resort={r} /> },
  { key: 'zone', label: 'Area', minCh: 12, priority: 2, cell: (r) => r.zone },
  { key: 'board', label: 'Board', minCh: 5, priority: 2, cell: (r) => (r.food_concept ? BOARD_MONOGRAM[r.food_concept] : dash) },
  { key: 'price', label: 'Price', minCh: 5, priority: 2, cell: (r) => (r.price_tier ? priceLabel(r.price_tier) : dash) },
  { key: 'beach', label: 'Beach', minCh: 9, priority: 2, cell: (r) => (r.decision_tags.beach_type ? BEACH_LABELS[r.decision_tags.beach_type] : dash) },
  { key: 'airport', label: 'Airport', minCh: 7, priority: 3, cell: (r) => `${r.distances.airport_km} km` },
  { key: 'guests', label: 'Ideal for', minCh: 12, priority: 3, cell: (r) => r.decision_tags.guest_profile.map((g) => GUEST_LABELS[g]).join(', ') || dash },
  { key: 'stars', label: 'Stars', minCh: 5, priority: 3, cell: (r) => (r.stars ? `${r.stars}★` : dash) },
  { key: 'rooms', label: 'Rooms', minCh: 6, priority: 4, cell: (r) => r.research?.facts?.rooms?.v ?? dash },
  { key: 'renovated', label: 'Renov.', minCh: 6, priority: 4, cell: (r) => lastRenovationYear(r) ?? dash },
  { key: 'data', label: 'Data', minCh: 5, priority: 4, cell: (r) => `${completeness(r).filled}/4` },
];
const ROW_H = { compact: 'h-9', regular: 'h-11', comfortable: 'h-14' };

/**
 * Semantic <table> (VoiceOver table navigation). Columns appear by priority
 * as width allows; when the core columns do not fit (narrow screen or large
 * Dynamic Type) it falls back to stacked rows.
 */
export function ResortTable() {
  const results = useFilterStore((s) => s.results);
  const selectResort = useFilterStore((s) => s.selectResort);
  const density = usePrefs((s) => s.density);
  const setDensity = usePrefs((s) => s.setDensity);
  const wrapRef = useRef(null);
  const chRef = useRef(null);
  const [fit, setFit] = useState({ mode: 'table', visible: COLUMNS.map((c) => c.key) });

  useLayoutEffect(() => {
    const measure = () => {
      if (!wrapRef.current || !chRef.current) return;
      const ch = chRef.current.getBoundingClientRect().width / 10;
      setFit(fitColumns(wrapRef.current.clientWidth - 24, ch, COLUMNS, 16));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const cols = COLUMNS.filter((c) => fit.visible.includes(c.key));
  return (
    <div ref={wrapRef} data-testid="resort-table-wrap" data-mode={fit.mode} className="px-2.5">
      <span ref={chRef} aria-hidden="true" className="invisible absolute text-sm">0000000000</span>
      {fit.mode === 'stacked' ? (
        <>
          <p className="px-1 pb-2 text-xs text-ink-3">Not enough width for a table at this text size, so showing rows.</p>
          <ResortList />
        </>
      ) : !results.length ? <EmptyState /> : (
        <>
          <div className="flex items-center justify-between px-1 pb-2">
            <p className="text-xs text-ink-3 num">{cols.length} of {COLUMNS.length} columns fit</p>
            <Segmented label="Row density" value={density} options={DENSITIES} onChange={setDensity} size="sm" testid="density" />
          </div>
          <div className="overflow-hidden rounded-row bg-surface">
            <table data-testid="resort-table" className="w-full border-collapse text-sm">
              <caption className="sr-only">{results.length} resorts, sorted as selected</caption>
              <thead className="text-left text-2xs uppercase tracking-wider text-ink-3">
                <tr>{cols.map((c) => <th key={c.key} scope="col" className="px-2 py-2 font-semibold first:pl-3">{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.id} className={cn('border-t border-ink/[0.06] hover:bg-raised', ROW_H[density])}>
                    {cols.map((c) => c.key === 'name' ? (
                      <th key={c.key} scope="row" className="max-w-[16rem] px-2 pl-3 text-left font-semibold">
                        <button type="button" onClick={() => selectResort(r.id)} className="block w-full truncate text-left hover:text-accent">{r.name}</button>
                      </th>
                    ) : (
                      <td key={c.key} className={cn('whitespace-nowrap px-2 text-ink-2 num', c.key === 'score' && 'py-0.5')}>
                        {c.key === 'score' ? c.cell(r) : (
                          // Cap each cell near its column budget so long values ellipsize instead of overflowing (C5).
                          <span className="block truncate" style={{ maxWidth: `${c.minCh + 4}ch` }}>{c.cell(r)}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
