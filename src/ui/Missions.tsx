import { Check, Lightbulb, Wand2 } from 'lucide-react';
import { useState } from 'react';
import type { Mission } from '../lessons/types.ts';
import { useProgress } from '../state/progress.ts';
import type { Session } from '../state/session.ts';
import { useSession } from './hooks.ts';
import { Rich } from './Rich.tsx';

export function Missions({ session }: { session: Session }) {
  useSession(session);
  const done = useProgress((s) => s.missions[session.scene.id]) ?? [];
  return (
    <ol className="missions">
      {session.scene.missions.map((m) => (
        <Row key={m.id} mission={m} session={session} done={done.includes(m.id)} />
      ))}
    </ol>
  );
}

function Row({ mission, session, done }: { mission: Mission; session: Session; done: boolean }) {
  const [hint, setHint] = useState(false);
  const progress = done ? 1 : session.tracker.progress(mission);
  const playing = session.demo?.mission.id === mission.id;
  return (
    <li className={`mission${done ? ' is-done' : ''}`}>
      <Ring progress={progress} done={done} />
      <div>
        <p>{mission.text}</p>
        {hint && (
          <p className="mission-hint">
            <Rich text={mission.hint} />
          </p>
        )}
        <div className="mission-tools">
          <button type="button" className="link-button" aria-expanded={hint} onClick={() => setHint(!hint)}>
            <Lightbulb size={15} aria-hidden /> {hint ? 'Giấu gợi ý' : 'Gợi ý'}
          </button>
          <button type="button" className="link-button" disabled={playing} onClick={() => session.playDemo(mission)}>
            <Wand2 size={15} aria-hidden /> {playing ? 'Đang làm mẫu' : 'Làm mẫu'}
          </button>
        </div>
      </div>
    </li>
  );
}

function Ring({ progress, done }: { progress: number; done: boolean }) {
  const r = 10;
  const length = 2 * Math.PI * r;
  return (
    <span
      className="ring"
      role="img"
      aria-label={done ? 'Đã xong' : progress > 0 ? `Đang giữ, ${Math.round(progress * 100)}%` : 'Chưa xong'}
    >
      <svg viewBox="0 0 26 26" width="26" height="26" aria-hidden>
        <circle cx="13" cy="13" r={r} className="ring-track" />
        {!done && progress > 0 && (
          <circle
            cx="13"
            cy="13"
            r={r}
            className="ring-fill"
            strokeDasharray={`${length * progress} ${length}`}
            transform="rotate(-90 13 13)"
          />
        )}
        {done && <circle cx="13" cy="13" r="12" className="ring-done" />}
      </svg>
      {done && <Check size={16} strokeWidth={3} aria-hidden />}
    </span>
  );
}
