import { Link2, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { Session } from '../state/session.ts';
import { Controls, queryFromParams } from './Controls.tsx';
import { useSession } from './hooks.ts';

/** Buttons that cause events, then every setting of the scene. */
export function PlayPanel({ session, path }: { session: Session; path: string }) {
  useSession(session);
  const [copied, setCopied] = useState(false);
  const { scene, sim } = session;
  const copy = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/${path}${queryFromParams(scene.params, sim.p)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.hash = url.slice(url.indexOf('#'));
    }
  };
  return (
    <>
      {scene.actions && (
        <div className="actions">
          {scene.actions.map((a) => (
            <button
              key={a.id}
              type="button"
              className={`button${a.tone === 'danger' ? ' button-danger' : ''}`}
              onClick={() => session.act(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
      <Controls defs={scene.params} params={sim.p} onChange={(patch) => session.set(patch)} />
      <div className="panel-tools">
        <button type="button" className="link-button" onClick={() => session.reset(true)}>
          <RotateCcw size={15} aria-hidden /> Về cài đặt ban đầu
        </button>
        <button type="button" className="link-button" onClick={copy}>
          <Link2 size={15} aria-hidden /> {copied ? 'Đã sao chép' : 'Sao chép liên kết cấu hình này'}
        </button>
      </div>
    </>
  );
}
