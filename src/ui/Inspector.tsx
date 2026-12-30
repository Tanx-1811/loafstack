import { X } from 'lucide-react';
import { useState } from 'react';
import { dec, sec } from '../lessons/common.ts';
import type { Span, Trace } from '../sim/types.ts';
import { useProgress } from '../state/progress.ts';
import type { Session } from '../state/session.ts';
import { useSession } from './hooks.ts';
import { LineChart } from './LineChart.tsx';
import { REASONS } from './reasons.ts';

const TABS = [
  { id: 'khach', label: 'Theo chân một khách' },
  { id: 'nhat-ky', label: 'Nhật ký' },
  { id: 'bieu-do', label: 'Biểu đồ' },
] as const;

const DOING: Record<Span['kind'], string> = {
  walk: 'đi tới',
  queue: 'xếp hàng ở',
  serve: 'được phục vụ ở',
  wait: 'đứng chờ kết quả ở',
};

/** A closer look at what just happened: one journey, the log, or the numbers over time. */
export function Inspector({ session, onClose }: { session: Session; onClose: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('khach');
  return (
    <section className="inspector" aria-label="Soi bên trong">
      <header>
        <div className="segments segments-small" role="radiogroup" aria-label="Muốn soi gì">
          {TABS.map((t) => (
            <label key={t.id} className={tab === t.id ? 'on' : ''}>
              <input type="radio" name="soi" checked={tab === t.id} onChange={() => setTab(t.id)} />
              {t.label}
            </label>
          ))}
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng ngăn soi">
          <X size={18} />
        </button>
      </header>
      <div className="inspector-body" tabIndex={0} role="group" aria-label="Nội dung">
        {tab === 'khach' ? (
          <Journeys session={session} />
        ) : tab === 'nhat-ky' ? (
          <Log session={session} />
        ) : (
          <Charts session={session} />
        )}
      </div>
    </section>
  );
}

const outcome = (t: Trace, shop: boolean) =>
  t.outcome === 'ok'
    ? shop
      ? 'có bánh'
      : '200'
    : shop
      ? `${t.outcome === 'block' ? 'bị chặn' : 'bỏ về'}: ${REASONS[t.code] ?? t.code}`
      : t.code;

function Journeys({ session }: { session: Session }) {
  useSession(session);
  const shop = useProgress((s) => s.names) === 'shop';
  // Holding on to one journey: new ones keep arriving underneath.
  const [picked, setPicked] = useState<Trace | null>(null);
  const [only, setOnly] = useState<'all' | 'slow' | 'fail'>('all');
  const sim = session.sim;
  const recent = sim.traces.filter((t) => t.outcome !== 'block' || t.evil);
  const list =
    only === 'fail'
      ? recent.filter((t) => t.outcome === 'fail').slice(-12)
      : only === 'slow'
        ? [...recent].sort((a, b) => a.t1 - a.t0 - (b.t1 - b.t0)).slice(-12)
        : recent.slice(-12);
  const trace = picked ?? list.at(-1);
  if (!recent.length) return <p className="quiet">Chưa có khách nào đi hết đường. Chờ vài giây.</p>;
  return (
    <div className="journeys">
      <div className="journey-list">
        <div className="segments segments-small" role="radiogroup" aria-label="Lọc khách">
          {(
            [
              ['all', 'Mới nhất'],
              ['slow', 'Chậm nhất'],
              ['fail', 'Bỏ về'],
            ] as const
          ).map(([id, label]) => (
            <label key={id} className={only === id ? 'on' : ''}>
              <input
                type="radio"
                name="loc-khach"
                checked={only === id}
                onChange={() => {
                  setOnly(id);
                  setPicked(null);
                }}
              />
              {label}
            </label>
          ))}
        </div>
        {list.length === 0 && <p className="quiet">Không có ai.</p>}
        <ul>
          {[...list].reverse().map((t) => (
            <li key={t.id}>
              <button type="button" aria-pressed={trace?.id === t.id} onClick={() => setPicked(t)}>
                <span>Khách {t.id}</span> <b>{sec(t.t1 - t.t0)}</b> <span>{outcome(t, shop)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {trace && <Waterfall trace={trace} session={session} shop={shop} />}
    </div>
  );
}

/** One row per stretch, so the longest bar is where the time went. */
function Waterfall({ trace, session, shop }: { trace: Trace; session: Session; shop: boolean }) {
  const total = Math.max(0.05, trace.t1 - trace.t0);
  const name = (id: string) => {
    const n = session.sim.nodes.get(id);
    return n ? (shop ? n.shop : n.tech) : 'chỗ đã dọn đi';
  };
  const spans = trace.spans.filter((x) => Number.isFinite(x.t1) && x.t1 - x.t0 > 0.02 && x.t0 <= trace.t1);
  const own = spans.filter((x) => x.depth === 0);
  const longest = spans
    .filter((x) => x.kind !== 'wait')
    .reduce<Span | null>((a, b) => (!a || b.t1 - b.t0 > a.t1 - a.t0 ? b : a), null);
  return (
    <div className="waterfall">
      <p>
        Khách {trace.id} mất <b>{sec(total)}</b>, {outcome(trace, shop)}.{' '}
        {longest && (
          <>
            Lâu nhất là lúc {DOING[longest.kind]} <b>{name(longest.node)}</b>, {sec(longest.t1 - longest.t0)}.
          </>
        )}
      </p>
      <ol>
        {spans.map((x, i) => (
          <li key={i} style={{ '--depth': x.depth } as React.CSSProperties}>
            <span>
              {DOING[x.kind]} {name(x.node)}
            </span>
            <span className="track" aria-hidden>
              <i
                className={x === longest ? 'longest' : x.kind}
                style={{
                  left: `${((x.t0 - trace.t0) / total) * 100}%`,
                  width: `${((Math.min(x.t1, trace.t1) - x.t0) / total) * 100}%`,
                }}
              />
            </span>
            <b>{dec(x.t1 - x.t0)}</b>
          </li>
        ))}
      </ol>
      {own.length === 0 && <p className="quiet">Khách này bỏ về ngay, chưa vào được đâu.</p>}
    </div>
  );
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function Log({ session }: { session: Session }) {
  useSession(session);
  const events = session.sim.events;
  if (!events.length)
    return <p className="quiet">Chưa có gì đáng ghi. Thử cho một chỗ sập, hoặc tăng khách lên quá sức.</p>;
  return (
    <ol className="log-lines">
      {[...events].reverse().map((e, i) => (
        <li key={events.length - i} className={e.tone}>
          <time>{clock(e.t)}</time> <span>{e.text}</span>
        </li>
      ))}
    </ol>
  );
}

function Charts({ session }: { session: Session }) {
  useSession(session);
  const shop = useProgress((s) => s.names) === 'shop';
  const now = session.sim.t;
  const list = session.scene.readouts.filter((r) => r.spark && (session.history.get(r.id)?.length ?? 0) > 3);
  if (!list.length) return <p className="quiet">Đang gom số liệu, chờ vài giây.</p>;
  return (
    <div className="charts">
      {list.map((r) => {
        const data = session.history.get(r.id)!;
        const share = r.value(session.sim, session.snap).endsWith('%');
        return (
          <LineChart
            key={r.id}
            title={shop ? r.shop : r.tech}
            height={150}
            series={[
              {
                id: r.id,
                name: r.shop,
                tone: 'main',
                points: data.map((y, i) => ({ x: Math.round((now - (data.length - 1 - i) * 0.5) * 2) / 2, y })),
              },
            ]}
            x={{ format: clock, label: 'Lúc' }}
            y={{
              format: share ? (v) => `${dec(v * 100, v * 100 < 10 && v > 0 ? 1 : 0)}%` : (v) => dec(v, v < 10 ? 1 : 0),
            }}
          />
        );
      })}
    </div>
  );
}
