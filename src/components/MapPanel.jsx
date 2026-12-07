import { useEffect, useMemo, useRef } from 'react';
import { CircleMarker, MapContainer, TileLayer, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useFilterStore, RESORTS, RESORTS_BY_ID } from '../store/useFilterStore';
import { scoreTone } from '../scoring';
import { TONE_HEX } from '../lib/constants';

const TILE_URL = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>';

// Extra top padding clears the island; bottom clears the overlapping list sheet.
const FIT_OPTIONS = { paddingTopLeft: [28, 72], paddingBottomRight: [28, 44], maxZoom: 13 };

const toBounds = (resorts) => L.latLngBounds(resorts.map((r) => [r.geo.lat, r.geo.lng]));
const INITIAL_BOUNDS = toBounds(RESORTS);

/** Re-frame the map whenever the visible result set changes. */
function FitToResults({ resorts }) {
  const map = useMap();
  const isFirstRun = useRef(true);
  const signature = resorts.map((r) => r.id).join(',');

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      map.fitBounds(INITIAL_BOUNDS, FIT_OPTIONS);
      return;
    }
    if (!resorts.length) return;
    map.flyToBounds(toBounds(resorts), { ...FIT_OPTIONS, duration: 0.6 });
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

/** Centre the selected resort (offset upward so the detail sheet doesn't cover it). */
function FocusSelected({ selectedId }) {
  const map = useMap();
  useEffect(() => {
    const resort = selectedId && RESORTS_BY_ID.get(selectedId);
    if (!resort) return;
    map.flyTo([resort.geo.lat, resort.geo.lng], Math.max(map.getZoom(), 12), { duration: 0.6 });
  }, [selectedId, map]);
  return null;
}

/**
 * Map is intentionally non-draggable: vertical swipes must scroll the page
 * (CSS touch-action: pan-y). Zoom via the +/- control only.
 */
export function MapPanel() {
  const results = useFilterStore((s) => s.results);
  const selectedId = useFilterStore((s) => s.selectedId);
  const selectResort = useFilterStore((s) => s.selectResort);

  // Render the selected marker last so it sits on top.
  const ordered = useMemo(
    () => [...results].sort((a, b) => (a.id === selectedId) - (b.id === selectedId)),
    [results, selectedId],
  );

  return (
    <MapContainer
      bounds={INITIAL_BOUNDS}
      boundsOptions={FIT_OPTIONS}
      className="size-full"
      style={{ touchAction: 'pan-y' }}
      dragging={false}
      touchZoom={false}
      scrollWheelZoom={false}
      boxZoom={false}
      keyboard={false}
      zoomControl={false}
      attributionControl
    >
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} subdomains="abcd" detectRetina />
      <ZoomControl position="bottomleft" />
      <FitToResults resorts={results} />
      <FocusSelected selectedId={selectedId} />

      {ordered.map((resort) => {
        const isSelected = resort.id === selectedId;
        const color = TONE_HEX[scoreTone(resort.composite_score).tone];
        return (
          <CircleMarker
            key={resort.id}
            center={[resort.geo.lat, resort.geo.lng]}
            radius={isSelected ? 11 : 7}
            pathOptions={{
              color: '#ffffff',
              weight: isSelected ? 3 : 2,
              fillColor: color,
              fillOpacity: 1,
              className: 'resort-marker',
            }}
            eventHandlers={{ click: () => selectResort(resort.id) }}
          />
        );
      })}
    </MapContainer>
  );
}
