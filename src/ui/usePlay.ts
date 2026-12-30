import { useEffect, useState } from 'react';
import type { Playable } from '../lessons/street.ts';
import { useProgress } from '../state/progress.ts';
import { Session } from '../state/session.ts';
import { paramsFromQuery } from './Controls.tsx';

/** Creates the running scene for a page and records finished missions. */
export function usePlay(scene: Playable, query: URLSearchParams): { session: Session; toast: string | null } {
  const [session] = useState(
    () =>
      new Session(scene, {
        params: paramsFromQuery(scene.params, query),
        done: useProgress.getState().missions[scene.id],
      }),
  );
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let timer = 0;
    session.onMission = (m) => {
      useProgress.getState().addMission(scene.id, m.id);
      setToast(m.text);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast(null), 5000);
    };
    return () => window.clearTimeout(timer);
  }, [session, scene.id]);

  useEffect(() => {
    // Lets the browser tests move the clock without waiting.
    if (new URLSearchParams(window.location.search).has('debug'))
      (window as unknown as { __loafstack?: Session }).__loafstack = session;
  }, [session]);

  return { session, toast };
}
