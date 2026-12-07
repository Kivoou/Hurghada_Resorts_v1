import { create } from 'zustand';

let seq = 0;

/** Transient notices; one visible at a time (newest wins), each optionally undoable. */
export const useToasts = create((set, get) => ({
  toast: null,
  show: ({ message, tone = 'neutral', action = null, duration = 5000 }) => {
    seq += 1;
    const id = seq;
    set({ toast: { id, message, tone, action } });
    if (duration) setTimeout(() => get().toast?.id === id && set({ toast: null }), duration);
    return id;
  },
  dismiss: () => set({ toast: null }),
}));
