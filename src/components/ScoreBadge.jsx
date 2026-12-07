import { motion } from 'framer-motion';
import { scoreTone } from '../scoring';
import { TONE_HEX } from '../lib/constants';
import { cn } from '../lib/cn';

const SIZES = {
  sm: { box: 52, stroke: 4.5, text: 'text-[17px]' },
  lg: { box: 76, stroke: 6, text: 'text-[26px]' },
};

/**
 * Circular composite-score gauge. `layoutId` enables the card ↔ detail morph.
 * `score === null` renders a dashed "not yet rated" ring.
 */
export function ScoreBadge({ score, size = 'sm', layoutId, className }) {
  const { box, stroke, text } = SIZES[size];
  const radius = (box - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const color = TONE_HEX[scoreTone(score).tone];
  const unrated = score == null;

  return (
    <motion.div
      layoutId={layoutId}
      className={cn('relative grid shrink-0 place-items-center', className)}
      style={{ width: box, height: box }}
      aria-label={unrated ? 'Not yet rated' : `Composite score ${score} out of 100`}
      data-unrated={unrated || undefined}
    >
      <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} className="-rotate-90" aria-hidden="true">
        <circle cx={box / 2} cy={box / 2} r={radius} fill="none" strokeWidth={stroke}
          strokeDasharray={unrated ? '3 5' : undefined}
          className="stroke-zinc-200 dark:stroke-zinc-800" />
        {!unrated && <circle cx={box / 2} cy={box / 2} r={radius} fill="none" strokeWidth={stroke} stroke={color}
          strokeLinecap="round" strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)} />}
      </svg>
      <span className={cn('absolute font-semibold tabular-nums tracking-tight', text, unrated && 'text-zinc-400')}>
        {unrated ? '–' : Math.round(score)}
      </span>
    </motion.div>
  );
}
