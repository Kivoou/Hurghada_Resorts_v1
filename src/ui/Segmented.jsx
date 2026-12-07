import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../lib/cn.js';

/**
 * iOS-style segmented control as a radio group (arrow keys move, Space/Enter select).
 * The thumb slides with a shared layoutId spring.
 */
export function Segmented({ label, value, options, onChange, className, size = 'md', testid }) {
  const id = useId();
  const keys = Object.keys(options);
  const onKeyDown = (e) => {
    const i = keys.indexOf(value);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); onChange(keys[(i + 1) % keys.length]); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); onChange(keys[(i - 1 + keys.length) % keys.length]); }
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} data-testid={testid}
      className={cn('relative flex rounded-pill bg-raised p-0.5', className)}>
      {keys.map((key) => {
        const active = key === value;
        return (
          <button key={key} type="button" role="radio" aria-checked={active} tabIndex={active ? 0 : -1}
            onClick={() => onChange(key)} data-value={key}
            className={cn('relative z-0 flex-1 whitespace-nowrap rounded-[8px] font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-sm',
              active ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}>
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 -z-10 rounded-[8px] bg-surface depth-2" transition={{ type: 'spring', bounce: 0.12, duration: 0.35 }} />}
            {options[key]}
          </button>
        );
      })}
    </div>
  );
}
