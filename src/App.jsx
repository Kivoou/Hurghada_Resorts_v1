import { useEffect, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { MapPanel } from './features/map/MapPanel.jsx';
import { MapControls } from './features/map/MapControls.jsx';
import { ListHeader } from './features/browse/ListHeader.jsx';
import { ResortList } from './features/browse/ResortList.jsx';
import { ResortTable } from './features/browse/ResortTable.jsx';
import { InsightsStrip } from './features/insights/InsightsStrip.jsx';
import { SearchDock } from './features/search/SearchDock.jsx';
import { ResortDetail } from './features/detail/ResortDetail.jsx';
import { CompareSheet } from './features/decide/CompareSheet.jsx';
import { AboutSheet } from './features/about/AboutSheet.jsx';
import { ToastHost } from './ui/Toast.jsx';
import { useMedia } from './ui/useMedia.js';
import { useApplyTheme } from './features/shell/useTheme.js';
import { useUrlSync } from './adapters/url.js';
import { useFilterStore } from './store/useFilterStore.js';

const SPRING = { type: 'spring', bounce: 0.16, duration: 0.5 };
const MAP_SHARE = 0.46; // compact: map takes 46 % of the viewport above the sheet

/** Height of the compact map plane in px (tracks viewport changes). */
function useMapHeight() {
  const [h, setH] = useState(() => Math.round(window.innerHeight * MAP_SHARE));
  useEffect(() => {
    const onResize = () => setH(Math.round(window.innerHeight * MAP_SHARE));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return h;
}

/** True once the sheet header has slid over the map (scroll-edge glass + map strip). */
function useStuck(threshold) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setStuck(window.scrollY >= threshold));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [threshold]);
  return stuck;
}

/** Global keys (regular size class and hardware keyboards): "/" search · "c" compare · Esc handled per sheet. */
function useShortcuts() {
  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea|select/i.test(e.target.tagName)) return;
      const s = useFilterStore.getState();
      if (e.key === '/') { e.preventDefault(); s.setPanelOpen(true); }
      if (e.key === 'c') s.setCompareOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/**
 * Spatial shell. Planes: P0 map (fixed) · P1 sheet/list (document scroll) ·
 * P2 glass dock + map controls · P3 sheets. Compact: the sheet slides over
 * the map, which parallaxes away (transform/opacity only). ≥ 1024 px: split
 * view with the list left and the map right; detail opens as an inspector.
 */
export default function App() {
  useApplyTheme();
  useUrlSync();
  useShortcuts();
  const wide = useMedia('(min-width: 1024px)');
  const reduceMotion = useReducedMotion();
  const mapH = useMapHeight();
  const stuck = useStuck(mapH - 24);
  const { scrollY } = useScroll();
  const mapY = useTransform(scrollY, [0, mapH], [0, -mapH * 0.35], { clamp: true });
  const mapOpacity = useTransform(scrollY, [0, mapH], [1, 0.45], { clamp: true });

  const selectedId = useFilterStore((s) => s.selectedId);
  const aboutOpen = useFilterStore((s) => s.aboutOpen);
  const compareOpen = useFilterStore((s) => s.compareOpen);
  const viewMode = useFilterStore((s) => s.viewMode);
  const listWidth = viewMode === 'table' ? 'min(62vw, 980px)' : '440px';
  const parallax = !wide && !reduceMotion;

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <LayoutGroup>
        <div style={{ '--list-w': listWidth, '--map-h': `${mapH}px` }}>
          <motion.section
            aria-label="Resort map"
            className="fixed inset-x-0 top-0 z-0 h-[var(--map-h)] [touch-action:pan-y] lg:left-[var(--list-w)] lg:h-full"
            style={parallax ? { y: mapY, opacity: mapOpacity } : undefined}
          >
            <MapPanel />
            <MapControls className="absolute left-3 top-[calc(env(safe-area-inset-top)+10px)] z-[500]" />
          </motion.section>

          <main
            className="relative z-10 mt-[calc(var(--map-h)-22px)] min-h-[100dvh] rounded-t-sheet bg-canvas pb-32 shadow-[0_-12px_32px_-14px_oklch(0.1_0.02_268/0.6)] lg:mt-0 lg:w-[var(--list-w)] lg:rounded-none lg:shadow-[12px_0_32px_-16px_oklch(0.1_0.02_268/0.6)]"
          >
            <ListHeader stuck={stuck || wide} compact={!wide} onExpandMap={() => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })} />
            <InsightsStrip />
            {viewMode === 'table' ? <ResortTable /> : <ResortList />}
          </main>
        </div>

        <SearchDock />
        <ToastHost />

        <AnimatePresence>
          {selectedId && <ResortDetail key={selectedId} resortId={selectedId} />}
          {aboutOpen && <AboutSheet key="about" />}
          {compareOpen && <CompareSheet key="compare" />}
        </AnimatePresence>
      </LayoutGroup>
    </MotionConfig>
  );
}
