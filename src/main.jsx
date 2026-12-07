/**
 * Boot sequence (app lifecycle state machine, spec §3.2):
 *   booting (static skeleton in index.html) → loadingData → ready
 *                                             ↘ unavailable (D1: first visit offline) → retry
 * The app module graph is imported only after the dataset is in memory, so
 * stores can read it synchronously.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import resortsUrl from './data/resorts_master.json?url';
import meta from './data/meta.json';
import { setDataset } from './data/dataset.js';
import { applyFreshness } from './lib/freshness.js';
import { Unavailable } from './features/shell/Unavailable.jsx';

const root = createRoot(document.getElementById('root'));

async function boot() {
  let resorts;
  try {
    const response = await fetch(resortsUrl);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    resorts = await response.json();
    if (!Array.isArray(resorts) || resorts.length !== meta.total) throw new Error('Data does not match its version');
  } catch (error) {
    root.render(<Unavailable error={error} onRetry={boot} />);
    return;
  }
  // Expired Google ratings are hidden at load time (see lib/freshness.js).
  setDataset(resorts.map((r) => applyFreshness(r)), meta);
  const { default: App } = await import('./App.jsx');
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

boot();
// Retry automatically once the connection comes back (D1).
window.addEventListener('online', () => document.querySelector('[data-testid="unavailable"]') && boot());
