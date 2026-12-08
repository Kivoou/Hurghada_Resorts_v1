import { memo, useRef } from 'react';
import { motion } from 'framer-motion';
import { GitCompareArrows, Heart } from 'lucide-react';
import { TONE_BG } from '../../ui/tone.js';
import { CARD_BODIES } from '../variants/index.js';
import { cn } from '../../lib/cn.js';
const LONG_PRESS_MS = 450;

/**
 * Dense row shell (height = the layout's --row-h); the content comes from the chosen layout body: the whole row is one ≥ 44 pt target (C4).
 * Secondary actions: long-press / right-click menu, plus screen-reader
 * buttons that become visible on keyboard focus (C12).
 * layoutIds `card-/title-/score-{id}` are shared with the detail sheet.
 */
export const ResortRow = memo(function ResortRow({
  variant = 'classic', resort, tone, selected, hovered, shortlisted, comparing, best, onSelect, onHover, onMenu, onToggleShortlist, onToggleCompare,
}) {
  const { id } = resort;
  const Body = CARD_BODIES[variant] ?? CARD_BODIES.classic;
  const timer = useRef(null);
  const longPressed = useRef(false);

  const startPress = (e) => {
    if (e.pointerType !== 'touch') return;
    longPressed.current = false;
    const rect = e.currentTarget.getBoundingClientRect();
    timer.current = setTimeout(() => { longPressed.current = true; onMenu(id, rect); }, LONG_PRESS_MS);
  };
  const cancelPress = () => clearTimeout(timer.current);

  return (
    <article className="group relative contain-row" aria-labelledby={`row-title-${id}`}>
      <motion.button
        type="button"
        layoutId={`card-${id}`}
        data-testid="resort-card"
        data-resort-id={id}
        data-variant={variant}
        onClick={() => { if (!longPressed.current) onSelect(id); }}
        onContextMenu={(e) => { e.preventDefault(); onMenu(id, e.currentTarget.getBoundingClientRect()); }}
        onPointerDown={startPress} onPointerUp={cancelPress} onPointerLeave={cancelPress} onPointerCancel={cancelPress}
        onMouseEnter={() => onHover(id)} onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(id)} onBlur={() => onHover(null)}
        style={{ borderRadius: 14 }}
        className={cn(
          'row-geom relative flex w-full items-center gap-2.5 overflow-hidden py-2 pl-3 pr-2.5 text-left outline-none transition-colors duration-150 active:scale-[0.99]',
          'focus-visible:ring-2 focus-visible:ring-accent',
          selected ? 'bg-raised' : hovered ? 'bg-surface/80' : 'bg-surface',
          best && 'mesh mesh-best',
        )}
      >
        {/* Colour-mode edge bar; hatched when the value is unknown. */}
        <span aria-hidden="true" className={cn('absolute inset-y-2 left-0 w-[3px] rounded-r-full', tone ? TONE_BG[tone] : 'hatch')} />
        <Body resort={resort} shortlisted={shortlisted} comparing={comparing} />
      </motion.button>

      {/* Custom actions: hidden until keyboard focus; always reachable by VoiceOver (C12). */}
      <div className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 gap-1">
        <button type="button" onClick={() => onToggleShortlist(id)} aria-pressed={shortlisted} data-testid="row-shortlist"
          className="sr-only focus-visible:not-sr-only focus-visible:pointer-events-auto focus-visible:grid focus-visible:size-9 focus-visible:place-items-center focus-visible:rounded-full focus-visible:bg-raised">
          <Heart className="size-4" aria-hidden="true" /><span className="sr-only">{shortlisted ? `Remove ${resort.name} from shortlist` : `Add ${resort.name} to shortlist`}</span>
        </button>
        <button type="button" onClick={() => onToggleCompare(id)} aria-pressed={comparing} data-testid="row-compare"
          className="sr-only focus-visible:not-sr-only focus-visible:pointer-events-auto focus-visible:grid focus-visible:size-9 focus-visible:place-items-center focus-visible:rounded-full focus-visible:bg-raised">
          <GitCompareArrows className="size-4" aria-hidden="true" /><span className="sr-only">{comparing ? `Remove ${resort.name} from compare` : `Add ${resort.name} to compare`}</span>
        </button>
      </div>
    </article>
  );
});
