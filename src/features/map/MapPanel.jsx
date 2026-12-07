import { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, ZoomControl, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { RESORTS, RESORTS_BY_ID, useFilterStore } from '../../store/useFilterStore.js';
import { usePrefs } from '../../store/usePrefs.js';
import { toneFor } from '../../ui/tone.js';
import { useOnline } from '../../ui/useMedia.js';
import { useResolvedScheme } from '../shell/useTheme.js';

// ADR-0005: OpenStreetMap standard tiles (CARTO now answers keyless requests with
// "API KEY REQUIRED" images). Dusk dims them with a brightness/saturation filter, never invert.
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const AIRPORT = [27.1783, 33.7994]; // Hurghada International (HRG)
const LABEL_ZOOM = 13; // semantic zoom: name labels from here on

const toBounds = (resorts) => L.latLngBounds(resorts.map((r) => [r.geo.lat, r.geo.lng]));
const INITIAL_BOUNDS = toBounds(RESORTS);

/** Padding keeps markers clear of the overlapping list sheet (compact) or nothing (wide). */
function fitOptions(map) {
  const wide = map.getContainer().clientWidth > 700 && window.innerWidth >= 1024;
  return wide
    ? { paddingTopLeft: [40, 60], paddingBottomRight: [40, 40], maxZoom: 13 }
    : { paddingTopLeft: [24, 64], paddingBottomRight: [24, 40], maxZoom: 13 };
}

/** Re-frame the map whenever the visible result set changes. */
function FitToResults({ resorts }) {
  const map = useMap();
  const first = useRef(true);
  const signature = resorts.map((r) => r.id).join(',');
  useEffect(() => {
    if (first.current) {
      first.current = false;
      map.fitBounds(INITIAL_BOUNDS, fitOptions(map));
      return;
    }
    if (!resorts.length) return;
    map.flyToBounds(toBounds(resorts), { ...fitOptions(map), duration: 0.6 });
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Centre the selected resort. */
function FocusSelected({ selectedId }) {
  const map = useMap();
  useEffect(() => {
    const resort = selectedId && RESORTS_BY_ID.get(selectedId);
    if (resort) map.flyTo([resort.geo.lat, resort.geo.lng], Math.max(map.getZoom(), 12), { duration: 0.6 });
  }, [selectedId, map]);
  return null;
}

/** Explore mode unlocks pan/zoom gestures; otherwise vertical swipes scroll the page. */
function ExploreController({ explore }) {
  const map = useMap();
  useEffect(() => {
    const handlers = [map.dragging, map.touchZoom, map.scrollWheelZoom, map.doubleClickZoom, map.boxZoom, map.keyboard];
    handlers.forEach((h) => (explore ? h.enable() : h.disable()));
    map.getContainer().classList.toggle('is-exploring', explore);
  }, [explore, map]);
  return null;
}

function ZoomTracker({ onZoom }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()) });
  return null;
}

/** D3: when tiles fail (offline, blocked), draw the bundled OSM coastline instead. */
function useCoastlineFallback(tileErrors) {
  const online = useOnline();
  const [lines, setLines] = useState(null);
  const needed = !online || tileErrors >= 3;
  useEffect(() => {
    if (!needed || lines) return;
    import('virtual:coastline').then((m) => setLines(m.default)).catch(() => {});
  }, [needed, lines]);
  return needed ? lines : null;
}

/**
 * Map plane (P0). Markers are SVG circles whose fill comes from CSS classes,
 * so colour modes follow the theme. Hover/selection draw a separate halo.
 */
export function MapPanel() {
  const results = useFilterStore((s) => s.results);
  const selectedId = useFilterStore((s) => s.selectedId);
  const hoverId = useFilterStore((s) => s.hoverId);
  const explore = useFilterStore((s) => s.explore);
  const sortBy = useFilterStore((s) => s.sortBy);
  const airportFilter = useFilterStore((s) => s.active.airport);
  const selectResort = useFilterStore((s) => s.selectResort);
  const colourMode = usePrefs((s) => s.colourMode);
  const scheme = useResolvedScheme();
  const [zoom, setZoom] = useState(11);
  const [tileErrors, setTileErrors] = useState(0);
  const coastline = useCoastlineFallback(tileErrors);

  const markers = useMemo(() => results.map((r) => ({ r, tone: toneFor(r, colourMode) })), [results, colourMode]);
  const halo = (id, cls) => {
    const r = id && RESORTS_BY_ID.get(id);
    return r ? <CircleMarker key={`${cls}-${id}`} center={[r.geo.lat, r.geo.lng]} radius={cls === 'is-hover' ? 13 : 12} interactive={false} className={`marker-halo ${cls}`} /> : null;
  };
  const showRings = sortBy === 'airport' || airportFilter.length > 0;

  return (
    <MapContainer
      bounds={INITIAL_BOUNDS}
      className="size-full"
      style={{ touchAction: 'pan-y' }}
      dragging={false}
      touchZoom={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      boxZoom={false}
      keyboard={false}
      zoomControl={false}
      attributionControl
    >
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} className={`tiles-${scheme}`}
        eventHandlers={{ tileerror: () => setTileErrors((n) => n + 1), tileload: () => tileErrors && setTileErrors(0) }} />
      <ZoomControl position="bottomright" />
      <FitToResults resorts={results} />
      <FocusSelected selectedId={selectedId} />
      <ExploreController explore={explore} />
      <ZoomTracker onZoom={setZoom} />

      {coastline?.map((line, i) => <Polyline key={i} positions={line} interactive={false} className="coastline" />)}

      {showRings && [20, 40, 80].map((km) => (
        <Circle key={km} center={AIRPORT} radius={km * 1000} interactive={false} className="airport-ring" />
      ))}

      {markers.map(({ r, tone }) => (
        <CircleMarker
          key={`${r.id}-${tone ?? 'none'}`}
          center={[r.geo.lat, r.geo.lng]}
          radius={r.id === selectedId ? 9 : 6.5}
          // className must be a creation option: react-leaflet routes pathOptions through
          // setStyle(), which never applies classes (dev only worked via StrictMode remounts).
          className={`resort-marker t-${tone ?? 'none'}`}
          eventHandlers={{
            click: () => selectResort(r.id),
            mouseover: () => useFilterStore.getState().setHoverId(r.id),
            mouseout: () => useFilterStore.getState().setHoverId(null),
          }}
        >
          {zoom >= LABEL_ZOOM && (
            <Tooltip permanent direction="top" offset={[0, -8]} className="resort-label">
              {r.name}{r.composite_score != null ? ` · ${Math.round(r.composite_score)}` : ''}
            </Tooltip>
          )}
        </CircleMarker>
      ))}
      {halo(hoverId !== selectedId ? hoverId : null, 'is-hover')}
      {halo(selectedId, 'is-selected')}
    </MapContainer>
  );
}

