import { WifiOff } from 'lucide-react';

/** Degradation row D1: first visit while offline, nothing cached yet. */
export function Unavailable({ error, onRetry }) {
  return (
    <main data-testid="unavailable" className="mesh mesh-empty grid min-h-[100dvh] place-items-center px-6 text-center">
      <div className="max-w-[340px]">
        <WifiOff className="mx-auto size-10 text-ink-3" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-bold">Connect once to load the resorts</h1>
        <p className="mt-2 text-base text-ink-2">
          The resort list downloads on your first visit and then works offline. It couldn’t be loaded just now.
        </p>
        <p className="mt-1 text-xs text-ink-3">{String(error?.message ?? error)}</p>
        <button type="button" onClick={onRetry} className="mt-5 h-11 rounded-pill bg-accent px-6 text-base font-semibold text-accent-ink">
          Try again
        </button>
      </div>
    </main>
  );
}
