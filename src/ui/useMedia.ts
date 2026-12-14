import { useSyncExternalStore } from 'react';

/** Whether a media query matches, kept up to date as the window resizes or rotates. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', on);
      return () => m.removeEventListener('change', on);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** iPad landscape and up: room for a list with a side panel. Below this, panels open as sheets. */
export const useWide = () => useMedia('(min-width: 981px)');
