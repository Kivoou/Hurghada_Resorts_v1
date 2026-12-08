import { useEffect } from 'react';
import { usePrefs } from '../../store/usePrefs.js';
import { useMedia } from '../../ui/useMedia.js';

const THEME_COLOR = { dark: '#2e3443', light: '#f5f2ed' };

/** 'dark' | 'light' after resolving the System appearance. */
export function useResolvedScheme() {
  const theme = usePrefs((s) => s.theme);
  const prefersLight = useMedia('(prefers-color-scheme: light)');
  if (theme === 'system') return prefersLight ? 'light' : 'dark';
  return theme === 'sand' ? 'light' : 'dark';
}

/** Mirror the appearance onto <html data-theme> and the status-bar colour. */
export function useApplyTheme() {
  const theme = usePrefs((s) => s.theme);
  const card = usePrefs((s) => s.card);
  useEffect(() => { document.documentElement.dataset.card = card; }, [card]); // drives --row-h
  const scheme = useResolvedScheme();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.scheme = scheme; // resolved light/dark (System included)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[scheme]);
  }, [theme, scheme]);
}
