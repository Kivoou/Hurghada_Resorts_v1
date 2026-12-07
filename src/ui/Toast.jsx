import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Info } from 'lucide-react';
import { useToasts } from '../store/useToasts.js';
import { cn } from '../lib/cn.js';

/** Single toast host above the bottom bar; polite live region; Undo / action button. */
export function ToastHost() {
  const toast = useToasts((s) => s.toast);
  const dismiss = useToasts((s) => s.dismiss);
  const Icon = toast?.tone === 'error' || toast?.tone === 'warning' ? AlertTriangle : Info;
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[1500] flex justify-center px-3 lg:left-0 lg:right-auto lg:w-[440px]"
      style={{ bottom: 'calc(max(10px, env(safe-area-inset-bottom)) + 76px)' }}
      role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} data-testid="toast"
            initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }}
            className={cn('material material-regular depth-2 pointer-events-auto flex max-w-[420px] items-center gap-2.5 rounded-pill py-2 pl-3 pr-2 text-sm',
              toast.tone === 'error' && 'ring-1 ring-coral/60', toast.tone === 'warning' && 'ring-1 ring-butter/60')}>
            <Icon className={cn('size-4 shrink-0', toast.tone === 'error' ? 'text-coral-ink' : toast.tone === 'warning' ? 'text-butter-ink' : 'text-ink-3')} aria-hidden="true" />
            <span className="min-w-0 flex-1">{toast.message}</span>
            {toast.action && (
              <button type="button" data-testid="toast-action"
                onClick={() => { toast.action.run(); dismiss(); }}
                className="h-8 shrink-0 rounded-[8px] px-3 text-sm font-semibold text-accent hover:bg-raised">
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
