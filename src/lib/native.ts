import type { StateStorage } from 'zustand/middleware';

/** Set by the installed app; see src-tauri/src/main.rs. */
declare global {
  interface Window {
    loafstackApp?: { platform: string; version: string };
    __TAURI_INTERNALS__?: { invoke: (command: string, args?: object) => Promise<unknown> };
  }
}

export const isApp = (): boolean => typeof window !== 'undefined' && Boolean(window.loafstackApp);

/** Which key people here press for shortcuts. */
export const COMMAND = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';

/** Calls one of the few things the app can do for the page. */
export const native = <T>(command: 'save_progress' | 'save_file', args: object): Promise<T> =>
  window.__TAURI_INTERNALS__!.invoke(command, args) as Promise<T>;

let waiting: string | null = null;
let timer = 0;
function flush(): void {
  window.clearTimeout(timer);
  if (waiting === null) return;
  const text = waiting;
  waiting = null;
  native('save_progress', { text }).catch(() => {
    // Still in the page's own storage; the next change tries again.
  });
}

/**
 * The page's storage, plus a real file when running as an app:
 * web views may clear their storage, a file in the app's folder stays.
 */
export const storage: StateStorage = {
  getItem: (key) => globalThis.localStorage?.getItem(key) ?? null,
  removeItem: (key) => globalThis.localStorage?.removeItem(key),
  setItem: (key, value) => {
    globalThis.localStorage?.setItem(key, value);
    if (!isApp()) return;
    // Tells the app next time whether this copy or the file is the newer one.
    localStorage.setItem('loafstack:at', String(Date.now()));
    waiting = value;
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, 300);
  },
};

if (isApp()) {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => document.hidden && flush());
  // The browser's own menu (reload, back, save as) makes no sense in an app; keep it where text is edited.
  document.addEventListener('contextmenu', (e) => {
    const el = e.target as HTMLElement;
    if (!el.closest('input, textarea') && !window.getSelection()?.toString()) e.preventDefault();
  });
}
