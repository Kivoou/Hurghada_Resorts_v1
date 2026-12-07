import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { META, useFilterStore } from '../store/useFilterStore';
import { LevelLegend } from './detail/Sections';
import { GOOGLE_MAX_AGE_DAYS } from '../lib/freshness';

const SOURCES = [
  ['OpenStreetMap contributors (ODbL)', 'https://www.openstreetmap.org/copyright', 'Resort locations, outlines, stars'],
  ['CARTO basemap', 'https://carto.com/attributions', 'Map tiles'],
  ['Google Maps Platform', 'https://developers.google.com/maps/documentation/places/web-service/policies', 'Google ratings (shown for a limited time)'],
];

/** "About this data": method, evidence levels, attribution, privacy, disclaimer. */
export function AboutSheet() {
  const close = useFilterStore((s) => s.closeAbout);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  return (
    <>
      <motion.div className="fixed inset-0 z-[1290] bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} aria-hidden="true" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[1300] flex justify-center px-2 pb-[max(8px,env(safe-area-inset-bottom))]" style={{ top: 'calc(env(safe-area-inset-top) + 56px)' }}>
        <motion.section
          role="dialog" aria-modal="true" aria-label="About this data" data-testid="about-sheet"
          initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
          className="pointer-events-auto relative flex h-full w-full max-w-[480px] flex-col overflow-hidden rounded-[32px] bg-[#fbfaf8] shadow-2xl dark:bg-zinc-900"
        >
          <header className="flex shrink-0 items-center justify-between px-5 pb-2 pt-5">
            <h2 className="text-[22px] font-bold tracking-tight">About this data</h2>
            <button type="button" onClick={close} aria-label="Close" data-testid="about-close"
              className="grid size-9 place-items-center rounded-full bg-zinc-900/[0.06] dark:bg-white/10"><X className="size-[18px]" aria-hidden="true" /></button>
          </header>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pb-8 text-[14px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            <p data-testid="data-version" className="rounded-2xl bg-zinc-900/[0.04] p-3 dark:bg-white/[0.06]">
              Data version <span className="font-mono font-semibold">{META.data_version}</span><br />
              {META.total} resorts · {META.researched} researched · {META.done} complete
            </p>
            <div>
              <h3 className="mb-1 font-semibold">How resorts are chosen</h3>
              <p>Every resort comes from OpenStreetMap and passes the same rules: beachfront (≤ 300 m from the coast), resort-sized, no hostels or apartments, no duplicates. Each area keeps its largest resorts, and the rest of the {META.total} places go to the largest sites overall. Nothing is hand-picked. “Why it’s listed” on each resort shows the numbers.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold">How facts are collected</h3>
              <p>Dining, facilities, year built and guest comments come from hotel and tour-operator pages and review summaries, with the source linked. Guest comments are summarised in our own words. Anything not found stays “Unknown”. Distances are straight-line.</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Evidence levels</h3>
              <LevelLegend />
              <p className="mt-2 text-[13px] text-zinc-500">Only verified and sourced ratings count towards the score. Google ratings are hidden {GOOGLE_MAX_AGE_DAYS} days after they were fetched.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold">Attribution</h3>
              <ul className="space-y-1">
                {SOURCES.map(([name, url, what]) => (
                  <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="text-teal-700 dark:text-teal-400">{name}</a> <span className="text-zinc-500">· {what}</span></li>
                ))}
              </ul>
              <p className="mt-1 text-[13px] text-zinc-500">Tripadvisor and HolidayCheck figures are researched estimates and not affiliated with the app.</p>
            </div>
            <div>
              <h3 className="mb-1 font-semibold">Privacy</h3>
              <p>No accounts, cookies or tracking. The map loads tiles from CARTO, which sees your IP address. Filters stay on your device.</p>
            </div>
            <p className="text-[13px] text-zinc-500">Information is provided without guarantee and may be out of date. Check prices, board and policies with the hotel before booking.</p>
          </div>
        </motion.section>
      </div>
    </>
  );
}
