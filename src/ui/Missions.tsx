import { Check, Lightbulb, Wand2 } from 'lucide-react';
import { useState } from 'react';
import type { Mission } from '../lessons/types.ts';
import { useProgress } from '../state/progress.ts';
import type { Session } from '../state/session.ts';
import { useSession } from './hooks.ts';
import { Rich } from './Rich.tsx';

/** One mission at a time: the first unfinished one is open, the rest are a line each. */
export function Missions({ session }: { session: Session }) {
  useSession(session);
  const done = useProgress((s) => s.missions[session.scene.id]) ?? [];
  const [picked, setPicked] = useState<{ id: string | null; at: number } | null>(null);
  const [all, setAll] = useState(false);
  const list = session.scene.missions;
  // Finishing a mission moves on to the next, whatever was open before.
  const current =
    session.demo?.mission.id ??
    (picked && picked.at === done.length ? picked.id : list.find((m) => !done.includes(m.id))?.id);
  // Eight goals would push the controls off the screen.
  const long = list.length > 4;
  const from = Math.max(
    0,
    Math.min(
      list.length - 2,
      list.findIndex((m) => m.id === current),
    ),
  );
  const shown = long && !all ? list.slice(from, from + 2) : list;
  return (
    <section className="missions" aria-label="Nhiệm vụ">
      <h2>
        Nhiệm vụ{' '}
        <span className="quiet">
          {list.filter((m) => done.includes(m.id)).length}/{list.length}
        </span>
      </h2>
      <ol>
        {shown.map((m) => (
          <Row
            key={m.id}
            mission={m}
            session={session}
            done={done.includes(m.id)}
            open={current === m.id}
            onToggle={() => setPicked({ id: current === m.id ? null : m.id, at: done.length })}
          />
        ))}
      </ol>
      {long && (
        <button type="button" className="link-button mission-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Thu gọn' : `Xem cả ${list.length} nhiệm vụ`}
        </button>
      )}
    </section>
  );
}

function Row({
  mission,
  session,
  done,
  open,
  onToggle,
}: {
  mission: Mission;
  session: Session;
  done: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const [hint, setHint] = useState(false);
  const progress = done ? 1 : session.tracker.progress(mission);
  const playing = session.demo?.mission.id === mission.id;
  return (
    <li className={`mission${done ? ' is-done' : ''}${open ? ' is-open' : ''}`}>
      <button type="button" className="mission-head" aria-expanded={open} onClick={onToggle}>
        <Ring progress={progress} done={done} />
        <span>{mission.text}</span>
      </button>
      {open && (
        <div className="mission-body">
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
      )}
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
