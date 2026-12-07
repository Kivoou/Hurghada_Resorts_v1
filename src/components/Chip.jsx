import { cn } from '../lib/cn';

const VARIANTS = {
  // Island (dark glass) toggles
  island: {
    base: 'bg-white/10 text-white/80 ring-1 ring-inset ring-white/10 active:bg-white/20',
    active: 'bg-white text-zinc-900 ring-white',
  },
  // Static tags on cards / detail
  tag: {
    base: 'bg-zinc-900/[0.05] text-zinc-600 dark:bg-white/10 dark:text-zinc-300',
    active: '',
  },
  intent: {
    base: 'bg-teal-400/15 text-teal-200 ring-1 ring-inset ring-teal-300/30',
    active: '',
  },
};

/**
 * Pill used for filters (as <button>) and tags (as <span>).
 * Pass `pressed` to render an accessible toggle button.
 */
export function Chip({ icon: Icon, label, variant = 'tag', pressed, onClick, className, ...rest }) {
  const styles = VARIANTS[variant];
  const isButton = typeof onClick === 'function';
  const Tag = isButton ? 'button' : 'span';

  return (
    <Tag
      type={isButton ? 'button' : undefined}
      aria-pressed={isButton ? Boolean(pressed) : undefined}
      onClick={onClick}
      className={cn(
        'inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors',
        isButton ? 'h-9 px-3.5 text-[14px]' : 'h-6 px-2.5 text-[12px]',
        styles.base,
        pressed && styles.active,
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className={isButton ? 'size-4' : 'size-3.5'} strokeWidth={2.2} aria-hidden="true" />}
      <span className="truncate">{label}</span>
    </Tag>
  );
}
