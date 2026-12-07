import { useCallback, useEffect, useMemo } from 'react';
import { List, useListRef } from 'react-window';
import { SearchX } from 'lucide-react';
import { ResortCard } from './ResortCard';
import { useFilterStore } from '../store/useFilterStore';

const CARD_HEIGHT = 128;
const ROW_GAP = 12;
const ROW_HEIGHT = CARD_HEIGHT + ROW_GAP;

function ResortRow({ index, style, ariaAttributes, resorts, onSelect }) {
  const resort = resorts[index];
  return (
    <div style={style} {...ariaAttributes} className="px-4" >
      <div style={{ height: CARD_HEIGHT }}>
        <ResortCard resort={resort} onSelect={onSelect} />
      </div>
    </div>
  );
}

function EmptyState() {
  const resetFilters = useFilterStore((s) => s.resetFilters);
  return (
    <div data-testid="empty-state" className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
      <SearchX className="size-10 text-zinc-300 dark:text-zinc-700" aria-hidden="true" />
      <p className="text-[15px] text-zinc-500">No resorts match this combination.</p>
      <button type="button" onClick={resetFilters}
        className="h-10 rounded-full bg-zinc-900 px-5 text-[15px] font-medium text-white dark:bg-white dark:text-zinc-900">
        Clear filters
      </button>
    </div>
  );
}

/** Virtualised card list (react-window v2). */
export function ResortList() {
  const results = useFilterStore((s) => s.results);
  const selectedId = useFilterStore((s) => s.selectedId);
  const selectResort = useFilterStore((s) => s.selectResort);
  const listRef = useListRef(null);

  const rowProps = useMemo(() => ({ resorts: results, onSelect: selectResort }), [results, selectResort]);
  const rowKey = useCallback((index, { resorts }) => resorts[index].id, []);

  // New result set → back to the top.
  useEffect(() => {
    if (results.length) listRef.current?.scrollToRow({ index: 0, behavior: 'instant' });
  }, [results, listRef]);

  // Selecting from the map keeps the source card mounted, so close morphs back to it.
  useEffect(() => {
    if (!selectedId) return;
    const index = results.findIndex((r) => r.id === selectedId);
    if (index >= 0) listRef.current?.scrollToRow({ index, align: 'smart', behavior: 'instant' });
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!results.length) return <EmptyState />;

  return (
    <List
      listRef={listRef}
      data-testid="resort-list"
      aria-label="Resorts"
      className="overscroll-contain pt-1"
      style={{ height: '100%' }}
      rowComponent={ResortRow}
      rowCount={results.length}
      rowHeight={ROW_HEIGHT}
      rowProps={rowProps}
      rowKey={rowKey}
      overscanCount={4}
    />
  );
}
