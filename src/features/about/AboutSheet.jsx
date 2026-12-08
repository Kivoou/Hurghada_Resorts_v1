import { Sheet } from '../../ui/Sheet.jsx';
import { Segmented } from '../../ui/Segmented.jsx';
import { LevelLegend } from '../../ui/Evidence.jsx';
import { META, useFilterStore } from '../../store/useFilterStore.js';
import { THEMES, usePrefs } from '../../store/usePrefs.js';
import { LayoutPicker } from './LayoutPicker.jsx';

const SOURCES = [
  ['OpenStreetMap contributors (ODbL)', 'https://www.openstreetmap.org/copyright', 'Resort locations, outlines, stars, coastline'],
  ['OpenStreetMap tile servers', 'https://operations.osmfoundation.org/policies/tiles/', 'Map tiles'],
  ['Google Maps Platform', 'https://developers.google.com/maps/documentation/places/web-service/policies', 'Google ratings (shown for a limited time)'],
];

/** "About this data": appearance, method, evidence levels, attribution, privacy, disclaimer. */
export function AboutSheet() {
  const close = useFilterStore((s) => s.closeAbout);
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const header = <h2 id="about-title" className="pb-2 text-xl font-bold tracking-tight">About this data</h2>;

  return (
    <Sheet labelledBy="about-title" onClose={close} testid="about-sheet" closeTestid="about-close" header={header} z={1300}>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 pb-8 text-base leading-relaxed text-ink-2">
        <div>
          <h3 className="mb-1.5 font-semibold text-ink">Appearance</h3>
          <Segmented label="Appearance" value={theme} options={THEMES} onChange={setTheme} testid="theme-switch" />
        </div>
        <div>
          <h3 className="mb-1.5 font-semibold text-ink">Layouts</h3>
          <LayoutPicker />
          <p className="mt-1.5 text-sm text-ink-3">Changes apply at once and are saved on this device.</p>
        </div>
        <p data-testid="data-version" className="rounded-row bg-raised/70 p-3">
          Data version <span className="font-mono font-semibold text-ink">{META.data_version}</span><br />
          {META.total} resorts · {META.researched} researched · {META.done} complete
        </p>
        <div>
          <h3 className="mb-1 font-semibold text-ink">How resorts are chosen</h3>
          <p>Every resort comes from OpenStreetMap and passes the same rules: beachfront (≤ 300 m from the coast), resort-sized, no hostels or apartments, no duplicates. Each area keeps its largest resorts, and the rest of the {META.total} places go to the largest sites overall. Nothing is hand-picked. “Why it’s listed” on each resort shows the numbers.</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-ink">How facts are collected</h3>
          <p>Dining, facilities, year built and guest comments come from hotel and tour-operator pages and review summaries, with the source linked. Guest comments are summarised in our own words. Anything not found stays “Unknown”. Distances are straight-line.</p>
        </div>
        <div>
          <h3 className="mb-2 font-semibold text-ink">Evidence levels</h3>
          <LevelLegend />
          <p className="mt-2 text-sm text-ink-3">Only verified and sourced ratings count towards the score. Underlines repeat the level: solid = verified or sourced, dotted = single source, dashed = rule-based estimate, wavy = conflict.</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-ink">Colours</h3>
          <p className="text-sm">Every colour has a label or shape next to it. The ring around a score shows how complete a resort’s data is (tags, facts, guest reviews, ratings). Hatched means not known yet.</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-ink">Attribution</h3>
          <ul className="space-y-1">
            {SOURCES.map(([name, url, what]) => (
              <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="text-accent">{name}</a> <span className="text-ink-3">· {what}</span></li>
            ))}
          </ul>
          <p className="mt-1 text-sm text-ink-3">Tripadvisor ratings are read from the Tripadvisor Content API; HolidayCheck figures are researched estimates. The app is not affiliated with either.</p>
        </div>
        <div>
          <h3 className="mb-1 font-semibold text-ink">Privacy</h3>
          <p>No accounts, cookies or tracking. The map loads tiles from openstreetmap.org, which sees your IP address. Filters, shortlist and compare stay on your device.</p>
        </div>
        <p className="text-sm text-ink-3">Information is provided without guarantee and may be out of date. Check prices, board and policies with the hotel before booking.</p>
      </div>
    </Sheet>
  );
}
