import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { cssOf, tokens } from '../state/look.ts';
import { useProgress } from '../state/progress.ts';
import type { Session } from '../state/session.ts';

/** Re-renders the caller each time the session publishes fresh numbers. */
export const useSession = (session: Session): number =>
  useSyncExternalStore(session.subscribe, session.getVersion, session.getVersion);

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

export const useCalm = (): boolean => useMedia('(prefers-reduced-motion: reduce)');

export function useDark(): boolean {
  const theme = useProgress((s) => s.theme);
  const system = useMedia('(prefers-color-scheme: dark)');
  return theme === 'dark' || (theme === 'auto' && system);
}

/** Puts the chosen colours on the page, and leaves a copy for index.html to use before anything is drawn. */
export function useLook(dark: boolean): void {
  const look = useProgress((s) => s.look);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    const vars = tokens(look, dark);
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', vars['--paper']!);
    try {
      localStorage.setItem(
        'loafstack:look',
        JSON.stringify({ light: cssOf(tokens(look, false)), dark: cssOf(tokens(look, true)) }),
      );
    } catch {
      // No storage: the page only shows its first colours a moment later.
    }
  }, [look, dark]);
}

/** The page address after the #, split into path and settings. */
export interface Route {
  path: string[];
  query: URLSearchParams;
}

const readRoute = (): Route => {
  const [path = '', query = ''] = window.location.hash.replace(/^#\/?/, '').split('?');
  return { path: path.split('/').filter(Boolean), query: new URLSearchParams(query) };
};

export function useRoute(): Route {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function webglWorks(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

/** Width of an element, kept up to date. */
export function useWidth(ref: RefObject<HTMLElement | null>, fallback: number): number {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}
