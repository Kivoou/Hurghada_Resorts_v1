import { serializeViewState, defaultViewState } from '../../domain/viewState.js';
import { useToasts } from '../../store/useToasts.js';

/** Web Share API with a Clipboard API fallback (no deprecated execCommand). */
export async function shareResort(resort) {
  const url = `${location.origin}${location.pathname}${serializeViewState({ ...defaultViewState(), selectedId: resort.id })}`;
  const data = { title: resort.name, text: `${resort.name} · ${resort.zone}`, url };
  try {
    if (navigator.share) {
      await navigator.share(data);
      return;
    }
    await navigator.clipboard.writeText(url);
    useToasts.getState().show({ message: 'Link copied' });
  } catch (error) {
    if (error?.name !== 'AbortError') useToasts.getState().show({ message: 'Couldn’t share this link', tone: 'error' });
  }
}
