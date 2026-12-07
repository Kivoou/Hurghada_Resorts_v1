import { AnimatePresence, LayoutGroup, MotionConfig } from 'framer-motion';
import { MapPanel } from './components/MapPanel';
import { DynamicIsland } from './components/DynamicIsland';
import { ListHeader } from './components/ListHeader';
import { ResortList } from './components/ResortList';
import { ResortDetail } from './components/ResortDetail';
import { AboutSheet } from './components/AboutSheet';
import { useFilterStore } from './store/useFilterStore';
import { SPRING } from './lib/constants';

/**
 * Layout: sticky map (40dvh) + virtualised list sheet (60dvh).
 * Overlays (island, detail) live at the root so shared `layoutId` morphs are
 * never clipped by react-window's scroll container.
 */
export default function App() {
  const selectedId = useFilterStore((s) => s.selectedId);
  const aboutOpen = useFilterStore((s) => s.aboutOpen);

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <LayoutGroup>
        <div className="flex h-[100dvh] w-full flex-col overflow-hidden">
          {/* +1.5rem compensates for the sheet's -mt-6 overlap → 40/60 split */}
          <section aria-label="Resort map" className="sticky top-0 z-0 h-[calc(40dvh+1.5rem)] shrink-0 [touch-action:pan-y]">
            <MapPanel />
          </section>

          <main className="relative z-10 -mt-6 flex min-h-0 flex-1 flex-col rounded-t-[28px] bg-[#f4f1ec] pb-safe shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.18)] dark:bg-black">
            <ListHeader />
            <div className="min-h-0 flex-1">
              <ResortList />
            </div>
          </main>
        </div>

        <DynamicIsland />

        <AnimatePresence>
          {selectedId && <ResortDetail key={selectedId} resortId={selectedId} />}
          {aboutOpen && <AboutSheet key="about" />}
        </AnimatePresence>
      </LayoutGroup>
    </MotionConfig>
  );
}
