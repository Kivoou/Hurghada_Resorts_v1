import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { ExternalLink, GitCompareArrows, Heart, MapPin, Share2 } from 'lucide-react';
import { ResortRow } from './ResortRow.jsx';
import { EmptyState } from './EmptyState.jsx';
import { IntentMenu } from '../../ui/IntentMenu.jsx';
import { toneFor } from '../../ui/tone.js';
import { useFilterStore, RESORTS_BY_ID } from '../../store/useFilterStore.js';
import { useCollections } from '../../store/useCollections.js';
import { usePrefs } from '../../store/usePrefs.js';
import { shareResort } from '../decide/share.js';
import { cardRowHeight } from '../../domain/layouts.js';
import { LedgerHeader } from '../variants/cards.jsx';

// --row-h of the chosen layout in px at the current root size; real heights are still measured (Dynamic Type safe).
const ESTIMATE = (card) => cardRowHeight(card) * parseFloat(getComputedStyle(document.documentElement).fontSize || '17');
const GAP = 6;

/**
 * Virtualised rows on the *document* scroll (ADR-0004): native momentum,
 * rubber-banding and tap-status-bar-to-top work, and the map can collapse
 * against the same scroll position.
 */
export function ResortList() {
  const results = useFilterStore((s) => s.results);
  const selectedId = useFilterStore((s) => s.selectedId);
  const hoverId = useFilterStore((s) => s.hoverId);
  const sortBy = useFilterStore((s) => s.sortBy);
  const selectResort = useFilterStore((s) => s.selectResort);
  const setHoverId = useFilterStore((s) => s.setHoverId);
  const shortlist = useCollections((s) => s.shortlist);
  const compare = useCollections((s) => s.compare);
  const toggleShortlist = useCollections((s) => s.toggleShortlist);
  const toggleCompare = useCollections((s) => s.toggleCompare);
  const colourMode = usePrefs((s) => s.colourMode);
  const card = usePrefs((s) => s.card);
  const listRef = useRef(null);
  const [margin, setMargin] = useState(0);
  const [menu, setMenu] = useState(null);

  useLayoutEffect(() => {
    const measure = () => listRef.current && setMargin(listRef.current.getBoundingClientRect().top + window.scrollY);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);

  const virtualizer = useWindowVirtualizer({
    count: results.length,
    estimateSize: () => ESTIMATE(card) + GAP,
    overscan: 6,
    scrollMargin: margin,
    getItemKey: (i) => results[i].id,
  });

  // A new layout changes every row height: re-estimate, then rows re-measure themselves.
  useEffect(() => { virtualizer.measure(); }, [card, virtualizer]);

  // A new result set starts at its top (only if the user had scrolled past it).
  const firstId = results[0]?.id;
  const count = results.length;
  useEffect(() => {
    const top = margin - 140;
    if (window.scrollY > top && top > 0) window.scrollTo({ top, behavior: 'instant' });
  }, [firstId, count]); // eslint-disable-line react-hooks/exhaustive-deps

  const onMenu = useCallback((id, rect) => setMenu({ id, rect }), []);
  const shortSet = new Set(shortlist);
  const compareSet = new Set(compare);

  if (!results.length) return <EmptyState />;

  const menuResort = menu && RESORTS_BY_ID.get(menu.id);
  const best = sortBy === 'match' && results[0]?.match_score != null ? results[0].id : null;

  return (
    <>
      {card === 'ledger' && <LedgerHeader />}
      <div ref={listRef} data-testid="resort-list" role="feed" aria-label="Resorts" aria-busy="false"
        className="relative px-2.5" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => {
          const resort = results[item.index];
          return (
            <div key={item.key} data-index={item.index} ref={virtualizer.measureElement}
              aria-posinset={item.index + 1} aria-setsize={results.length}
              className="absolute inset-x-2.5 top-0" style={{ transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)`, paddingBottom: GAP }}>
              <ResortRow
                variant={card}
                resort={resort}
                tone={toneFor(resort, colourMode)}
                selected={resort.id === selectedId}
                hovered={resort.id === hoverId}
                shortlisted={shortSet.has(resort.id)}
                comparing={compareSet.has(resort.id)}
                best={resort.id === best}
                onSelect={selectResort}
                onHover={setHoverId}
                onMenu={onMenu}
                onToggleShortlist={toggleShortlist}
                onToggleCompare={toggleCompare}
              />
            </div>
          );
        })}
      </div>
      {menuResort && (
        <IntentMenu
          anchor={menu.rect}
          title={menuResort.name}
          onClose={() => setMenu(null)}
          items={[
            { label: 'Open', icon: ExternalLink, onSelect: () => selectResort(menuResort.id) },
            { label: shortSet.has(menuResort.id) ? 'Remove from shortlist' : 'Add to shortlist', icon: Heart, onSelect: () => toggleShortlist(menuResort.id) },
            { label: compareSet.has(menuResort.id) ? 'Remove from compare' : 'Add to compare', icon: GitCompareArrows, onSelect: () => toggleCompare(menuResort.id) },
            { label: 'Show on map', icon: MapPin, onSelect: () => { setHoverId(menuResort.id); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
            { label: 'Share', icon: Share2, onSelect: () => shareResort(menuResort) },
          ]}
        />
      )}
    </>
  );
}
