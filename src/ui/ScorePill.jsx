import { motion } from 'framer-motion';
import { scoreTone } from '../scoring.js';
import { completeness } from '../domain/insights.js';
import { SCORE_TONE } from '../design/tokens.js';
import { cn } from '../lib/cn.js';
import { TONE_BG } from './tone.js';

const SIZES = { sm: { box: 40, r: 17, text: 'text-sm' }, lg: { box: 64, r: 28, text: 'text-xl' } };
const SEGMENTS = ['tags', 'facts', 'reviews', 'ratings'];
const SEGMENT_LABEL = { tags: 'tags', facts: 'facts', reviews: 'guest reviews', ratings: 'ratings' };

/**
 * Score + 4-segment completeness ring (tags · facts · reviews · ratings).
 * Unrated renders a hatched core and an en dash — never a number.
 * `layoutId` keeps the row ↔ detail morph.
 */
export function ScorePill({ resort, size = 'sm', layoutId, className }) {
  const { box, r, text } = SIZES[size];
  const score = resort.composite_score;
  const unrated = score == null;
  const band = scoreTone(score);
  const tone = SCORE_TONE[band.tone];
  const { segments, filled } = completeness(resort);
  const circ = 2 * Math.PI * r;
  const gap = 3.5;
  const seg = circ / 4 - gap;
  const label = `${unrated ? 'Not yet rated' : `Score ${Math.round(score)}, ${band.label}`}. Data ${filled} of 4 complete`;

  return (
    <motion.div
      layoutId={layoutId}
      role="img"
      aria-label={label}
      title={`${label}: ${SEGMENTS.filter((s) => segments[s]).map((s) => SEGMENT_LABEL[s]).join(', ') || 'nothing yet'}`}
      data-unrated={unrated || undefined}
      className={cn('relative grid shrink-0 place-items-center', className)}
      style={{ width: box, height: box }}
    >
      <svg width={box} height={box} viewBox={`0 0 ${box} ${box}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        {SEGMENTS.map((key, i) => (
          <circle key={key} cx={box / 2} cy={box / 2} r={r} fill="none" strokeWidth={size === 'lg' ? 4 : 3} strokeLinecap="round"
            strokeDasharray={`${seg} ${circ - seg}`} strokeDashoffset={-i * (seg + gap)}
            className={segments[key] ? 'stroke-accent' : 'stroke-track'} />
        ))}
      </svg>
      <span
        className={cn(
          'grid place-items-center rounded-full font-rounded font-bold num',
          size === 'lg' ? 'size-[50px]' : 'size-[28px]', text,
          unrated ? 'hatch text-ink-3' : `${TONE_BG[tone]} text-fillink`,
        )}
      >
        {unrated ? '–' : Math.round(score)}
      </span>
    </motion.div>
  );
}
