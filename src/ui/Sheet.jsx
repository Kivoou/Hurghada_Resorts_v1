import { useEffect, useRef } from 'react';
import { motion, useDragControls } from 'framer-motion';
import { X } from 'lucide-react';
import { useMedia } from './useMedia.js';
import { cn } from '../lib/cn.js';

const DISMISS_OFFSET = 120;
const DISMISS_VELOCITY = 600;

/**
 * Modal sheet on plane P3: bottom sheet on compact widths, right-hand
 * inspector from 1024 px. Focus moves in on open and returns on close;
 * Esc closes; the grabber drag has a button alternative (✕) — WCAG 2.5.7.
 */
export function Sheet({ label, labelledBy, onClose, children, testid, closeTestid, z = 1200, className, side, header, morphId, broad = false }) {
  const wide = useMedia('(min-width: 1024px)');
  const placement = side ?? (wide ? 'right' : 'bottom');
  const dragControls = useDragControls();
  const closeRef = useRef(null);
  const returnFocus = useRef(typeof document !== 'undefined' ? document.activeElement : null);

  useEffect(() => {
    const previous = returnFocus.current;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [onClose]);

  const bottom = placement === 'bottom';
  return (
    <>
      <motion.div
        className="fixed inset-0 bg-[oklch(0.15_0.02_268/0.45)]"
        style={{ zIndex: z - 10 }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose} aria-hidden="true"
      />
      <div
        className={cn('pointer-events-none fixed flex', bottom ? 'inset-x-0 bottom-0 justify-center px-1.5 pb-[max(6px,env(safe-area-inset-bottom))]' : 'inset-y-0 right-0 p-3')}
        style={{ zIndex: z, top: bottom ? 'calc(env(safe-area-inset-top) + 44px)' : 0 }}
      >
        <motion.section
          layoutId={morphId}
          role="dialog" aria-modal="true" aria-label={label} aria-labelledby={labelledBy}
          data-testid={testid}
          initial={morphId ? undefined : bottom ? { y: '100%' } : { x: '105%' }}
          animate={morphId ? undefined : { y: 0, x: 0 }}
          exit={morphId ? undefined : bottom ? { y: '100%' } : { x: '105%' }}
          drag={bottom ? 'y' : false}
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.6 }}
          onDragEnd={(_, info) => (info.offset.y > DISMISS_OFFSET || info.velocity.y > DISMISS_VELOCITY) && onClose()}
          style={{ borderRadius: 28 }}
          className={cn(
            'material material-thick depth-3 pointer-events-auto relative flex h-full flex-col overflow-hidden',
            bottom ? 'w-full max-w-[560px]' : broad ? 'w-[min(720px,calc(100vw-24px))]' : 'w-[440px] max-w-[calc(100vw-24px)]',
            className,
          )}
        >
          {bottom && (
            <div onPointerDown={(e) => dragControls.start(e)} className="flex shrink-0 cursor-grab touch-none justify-center pb-0.5 pt-2" aria-hidden="true">
              <span className="h-[5px] w-9 rounded-full bg-ink-3/50" />
            </div>
          )}
          <div className="flex shrink-0 items-start gap-2 px-4 pt-2">
            <div className="min-w-0 flex-1">{header}</div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" data-testid={closeTestid}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-raised text-ink-2 hover:bg-track">
              <X className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
          {children}
        </motion.section>
      </div>
    </>
  );
}
