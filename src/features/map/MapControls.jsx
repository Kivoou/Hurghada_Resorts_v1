import { useState } from 'react';
import { Hand, Layers, MapPinned } from 'lucide-react';
import { usePrefs } from '../../store/usePrefs.js';
import { useFilterStore } from '../../store/useFilterStore.js';
import { COLOUR_MODES } from '../../domain/availability.js';
import { legendFor, TONE_BG } from '../../ui/tone.js';
import { Segmented } from '../../ui/Segmented.jsx';
import { cn } from '../../lib/cn.js';

/** Floating controls on the map (plane P2): colour mode, legend, Explore toggle. */
export function MapControls({ className }) {
  const colourMode = usePrefs((s) => s.colourMode);
  const setColourMode = usePrefs((s) => s.setColourMode);
  const explore = useFilterStore((s) => s.explore);
  const setExplore = useFilterStore((s) => s.setExplore);
  const [legendOpen, setLegendOpen] = useState(false);
  const options = Object.fromEntries(Object.entries(COLOUR_MODES).map(([k, v]) => [k, v.label]));

  return (
    <div className={cn('pointer-events-none flex flex-col items-start gap-1.5', className)}>
      <div className="pointer-events-auto flex items-center gap-1.5">
        <div className="material material-thin depth-2 rounded-pill p-0.5">
          <Segmented label="Colour markers by" value={colourMode} options={options} onChange={setColourMode} size="sm" testid="colour-mode" className="bg-transparent" />
        </div>
        <button type="button" onClick={() => setLegendOpen((v) => !v)} aria-expanded={legendOpen} aria-label="Map legend"
          className="material material-thin depth-2 grid size-8 place-items-center rounded-pill text-ink-2">
          <Layers className="size-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => setExplore(!explore)} aria-pressed={explore} data-testid="explore-toggle"
          aria-label={explore ? 'Stop exploring the map' : 'Explore the map (pan and zoom)'}
          className={cn('material material-thin depth-2 grid size-8 place-items-center rounded-pill', explore ? 'text-accent' : 'text-ink-2')}>
          {explore ? <MapPinned className="size-4" aria-hidden="true" /> : <Hand className="size-4" aria-hidden="true" />}
        </button>
      </div>
      {legendOpen && (
        <ul data-testid="map-legend" className="material material-regular depth-2 pointer-events-auto rounded-row px-3 py-2 text-xs text-ink-2">
          {legendFor(colourMode).map(({ tone, label }) => (
            <li key={label} className="flex items-center gap-2 py-0.5">
              <span className={cn('size-2.5 rounded-full', tone ? TONE_BG[tone] : 'hatch ring-1 ring-ink-3')} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
