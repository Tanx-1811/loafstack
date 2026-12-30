// Small pieces that several pages share.
import { ArrowLeft, Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { streakOf, useProgress, weekOf } from '../state/progress.ts';

/** Every reading page: its name on the page itself, then white sheets below. */
export function Page({
  title,
  lead,
  crumb,
  nav,
  tools,
  children,
}: {
  title: string;
  lead?: ReactNode;
  crumb?: ReactNode;
  nav?: ReactNode;
  tools?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          {crumb}
          <h1>{title}</h1>
          {lead && <p className="lead">{lead}</p>}
        </div>
        {tools && <div className="page-tools">{tools}</div>}
      </header>
      {nav}
      {children}
    </div>
  );
}

/** A thin bar with its number in words beside it. */
export function Meter({ have, all, label }: { have: number; all: number; label: string }) {
  return (
    <div className="meter">
      <progress value={have} max={all} aria-label={label} />
      <span>{label}</span>
    </div>
  );
}

/** Back to where this page was opened from. */
export function Crumb({ to, children }: { to: string; children: string }) {
  return (
    <a className="crumb" href={to}>
      <ArrowLeft size={16} aria-hidden /> {children}
    </a>
  );
}

/** A circle that fills up, and turns into a tick when full. */
export function Ring({ progress, label, size = 26 }: { progress: number; label: string; size?: number }) {
  const r = 10;
  const length = 2 * Math.PI * r;
  const done = progress >= 1;
  return (
    <span className="ring" role="img" aria-label={label} style={{ width: size, height: size }}>
      <svg viewBox="0 0 26 26" width={size} height={size} aria-hidden>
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
      {done && <Check size={size * 0.6} strokeWidth={3} aria-hidden />}
    </span>
  );
}

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function Week() {
  const days = useProgress((s) => s.days);
  const streak = streakOf(days);
  return (
    <div className="week">
      <ol aria-label="Bảy ngày gần nhất">
        {weekOf(days).map((d) => (
          <li key={d.day} className={d.done ? 'is-done' : ''}>
            <span>{WEEKDAY[(d.day + 4) % 7]}</span>
            {d.done ? <Check size={15} strokeWidth={3} aria-label="có học" /> : <i role="img" aria-label="chưa học" />}
          </li>
        ))}
      </ol>
      <p>
        {streak > 1 ? `${streak} ngày liền` : streak === 1 ? 'Ngày đầu của chuỗi mới' : 'Học một chút để nối chuỗi'}
      </p>
    </div>
  );
}
