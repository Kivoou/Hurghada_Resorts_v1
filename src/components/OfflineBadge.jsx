import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

const subscribe = (onChange) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};
const getOnline = () => navigator.onLine;

/** Small pill shown while the device is offline (data still works; new map areas won't load). */
export function OfflineBadge() {
  const online = useSyncExternalStore(subscribe, getOnline, () => true);
  if (online) return null;
  return (
    <span data-testid="offline-badge" role="status"
      className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 text-[12px] font-semibold text-amber-800 dark:text-amber-300">
      <WifiOff className="size-3.5" aria-hidden="true" /> Offline
    </span>
  );
}
