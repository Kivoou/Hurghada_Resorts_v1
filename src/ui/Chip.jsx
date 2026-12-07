import { cn } from '../lib/cn.js';

/**
 * Filter chip (toggle button) with a live facet count. A chip whose count is 0
 * is dimmed but stays operable, and its accessible name says why.
 * Visual height 32 px; the hit area is extended to 44 px (HIG) with an inset pseudo-element.
 */
export function FilterChip({ icon: Icon, label, pressed, count, onClick, ...rest }) {
  const empty = count === 0 && !pressed;
  return (
    <button
      type="button"
      aria-pressed={Boolean(pressed)}
      aria-label={`${label}${count != null ? `, ${count} ${count === 1 ? 'resort' : 'resorts'}` : ''}`}
      onClick={onClick}
      className={cn(
        'relative inline-flex h-8 max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-3 text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96]',
        'before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[""]',
        pressed ? 'bg-accent text-accent-ink' : 'bg-raised text-ink-2 hover:bg-track',
        empty && 'opacity-45',
      )}
      {...rest}
    >
      {Icon && <Icon className="size-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />}
      <span className="truncate">{label}</span>
      {count != null && (
        <span aria-hidden="true" className={cn('num text-2xs font-semibold', pressed ? 'text-accent-ink/70' : 'text-ink-3')}>{count}</span>
      )}
    </button>
  );
}

/** Static tag. */
export function Tag({ icon: Icon, label, className, ...rest }) {
  return (
    <span className={cn('inline-flex h-5 max-w-full shrink-0 items-center gap-1 whitespace-nowrap rounded-badge bg-raised px-1.5 text-2xs font-medium text-ink-2', className)} {...rest}>
      {Icon && <Icon className="size-3 shrink-0" strokeWidth={2.2} aria-hidden="true" />}
      <span className="truncate">{label}</span>
    </span>
  );
}
