import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { cn } from '../lib/cn.js';

/**
 * Contextual intent menu (spec §6.3): anchored to a rect, clamped to the
 * viewport, arrow-key navigable, Esc / outside tap closes, focus returns.
 */
export function IntentMenu({ anchor, title, items, onClose }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ left: anchor.left, top: anchor.bottom + 6 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const margin = 10;
    const left = Math.min(Math.max(margin, anchor.left + anchor.width - width), window.innerWidth - width - margin);
    const below = anchor.bottom + 6;
    const top = below + height > window.innerHeight - margin ? Math.max(margin, anchor.top - height - 6) : below;
    setPos({ left, top });
  }, [anchor]);

  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.querySelector('[role="menuitem"]')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = [...ref.current.querySelectorAll('[role="menuitem"]')];
        const i = list.indexOf(document.activeElement);
        list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [onClose]);

  return createPortal(
    <>
      <div className="fixed inset-0 z-[1390]" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} aria-hidden="true" />
      <motion.div
        ref={ref} role="menu" aria-label={title} data-testid="intent-menu"
        initial={{ opacity: 0, scale: 0.94, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.12, duration: 0.3 }}
        style={{ left: pos.left, top: pos.top, transformOrigin: 'top right' }}
        className="material material-regular depth-3 fixed z-[1400] min-w-[220px] overflow-hidden rounded-row py-1"
      >
        <p className="truncate px-3.5 pb-1 pt-1.5 text-2xs font-semibold uppercase tracking-wider text-ink-3">{title}</p>
        {items.map(({ label, icon: Icon, onSelect, tone }) => (
          <button key={label} type="button" role="menuitem"
            onClick={() => { onSelect(); onClose(); }}
            className={cn('flex h-11 w-full items-center gap-3 px-3.5 text-left text-base outline-none hover:bg-raised focus-visible:bg-raised', tone)}>
            {Icon && <Icon className="size-[18px] shrink-0 text-ink-2" aria-hidden="true" />}
            {label}
          </button>
        ))}
      </motion.div>
    </>,
    document.body,
  );
}
