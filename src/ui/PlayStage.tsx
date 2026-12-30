import { Activity, Check, Focus, Maximize2, Minimize2, Pause, Play, Power, RotateCcw, Wrench, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import type { Readout } from '../lessons/types.ts';
import { contrast } from '../lib/color.ts';
import { seenGround } from '../scene/palette.ts';
import type { NodeDef } from '../sim/types.ts';
import type { Hour } from '../state/look.ts';
import { useProgress } from '../state/progress.ts';
import type { Session } from '../state/session.ts';
import { useView } from '../state/view.ts';
import { useCalm, useDark, useMedia, useSession, webglWorks } from './hooks.ts';
import { Inspector } from './Inspector.tsx';
import { REASONS } from './reasons.ts';
import { NamesChoice } from './Settings.tsx';

const Stage = lazy(() => import('../scene/Stage.tsx').then((m) => ({ default: m.Stage })));

const SPEEDS = [1, 2, 4];

interface Props {
  session: Session;
  interactive?: boolean;
  /** Hides the numbers and buttons, for the home page. */
  bare?: boolean;
  active?: boolean;
  toast?: string | null;
  /** Hands the selection to the page, which then decides what a click means. */
  selection?: { id: string | null; pick: (id: string | null) => void };
  onMove?: (id: string, x: number, z: number, done: boolean) => void;
  /** Extra buttons on the card of a selected station. */
  cardTools?: (id: string) => ReactNode;
  /** Keeps the street at this hour, whatever the settings say. */
  hour?: Hour;
  /** A sentence shown over the scene while the page waits for a click. */
  note?: ReactNode;
}

export function PlayStage({
  session,
  interactive = true,
  bare = false,
  active = true,
  toast,
  selection,
  onMove,
  cardTools,
  hour,
  note,
}: Props) {
  const dark = useDark();
  const calm = useCalm();
  const quality = useProgress((s) => s.quality);
  const chosen = useProgress((s) => s.look);
  const look = useMemo(() => (hour ? { ...chosen, hour } : chosen), [chosen, hour]);
  const backdrop = useMemo(() => {
    const ground = seenGround(look, dark);
    const ink = contrast(ground, '#ffffff') > 4.5 ? '#ffffff' : '#1c1b19';
    // Only for words written straight on the ground; everything else sits on paper and keeps the page's ink.
    return { background: ground, '--ground-ink': ink } as CSSProperties;
  }, [look, dark]);
  const small = useMedia('(max-width: 999px)');
  const [own, setOwn] = useState<string | null>(null);
  const selected = selection ? selection.id : own;
  const setSelected = selection ? selection.pick : setOwn;
  const [inspecting, setInspecting] = useState(false);
  const [recentre, setRecentre] = useState(0);
  const [ready, setReady] = useState(false);
  const [can3d] = useState(webglWorks);
  const labels = useRef(new Map<string, HTMLElement>());
  const picked = selected !== null;
  const insets = useMemo(() => {
    if (bare) return { top: 16, right: 16, bottom: 16, left: 16 };
    // Leave room for the numbers on top, the buttons below and the card beside.
    if (small) return { top: 74, right: 8, bottom: picked ? 150 : 56, left: 8 };
    return { top: 104, right: picked ? 170 : 24, bottom: inspecting ? 330 : 72, left: 24 };
  }, [bare, small, picked, inspecting]);

  const pick = useRef(setSelected);
  useEffect(() => {
    pick.current = setSelected;
  });

  useEffect(() => {
    if (bare) return;
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === ' ' && !el.closest('button, a, summary')) {
        e.preventDefault();
        session.setPaused(!session.paused);
      } else if (e.key === 'r') session.reset();
      else if (e.key === 'c') setRecentre((n) => n + 1);
      else if (e.key === 'i') setInspecting((v) => !v);
      else if (e.key === 'f') useView.getState().toggleWide();
      else if (e.key === 'Escape') pick.current(null);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [bare, session]);

  return (
    <div className={`stage${bare ? ' stage-bare' : ''}`} style={backdrop}>
      {can3d ? (
        <Suspense fallback={null}>
          <Stage
            session={session}
            dark={dark}
            look={look}
            calm={calm}
            quality={quality}
            interactive={interactive}
            active={active}
            insets={insets}
            selected={selected}
            onSelect={interactive ? setSelected : undefined}
            onMove={onMove}
            labels={labels}
            recentre={recentre}
            onReady={() => setReady(true)}
          />
        </Suspense>
      ) : (
        <FlatMap session={session} active={active} />
      )}
      {can3d && !ready && <p className="stage-wait">Đang dọn hàng ra…</p>}
      {can3d && (
        <Labels
          session={session}
          store={labels.current}
          selected={selected}
          onSelect={interactive ? setSelected : undefined}
          pickSources={Boolean(onMove)}
        />
      )}
      {!bare && (
        <>
          <Readouts session={session} />
          <Bar
            session={session}
            onRecentre={() => setRecentre((n) => n + 1)}
            inspecting={inspecting}
            onInspect={() => setInspecting(!inspecting)}
          />
          {inspecting && <Inspector session={session} onClose={() => setInspecting(false)} />}
          <NodeCard session={session} id={selected} onClose={() => setSelected(null)} tools={cardTools} />
          <DemoNote session={session} />
          {note && (
            <div className="demo-note" role="status">
              {note}
            </div>
          )}
          {can3d && ready && !note && !inspecting && !picked && <Tip session={session} />}
          <div className="toast-area" role="status">
            {toast && (
              <p className="toast" key={toast}>
                <Check size={18} aria-hidden /> <span>{toast}</span>
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

const toneOf = (util: number) => (util < 0.75 ? 'ok' : util < 0.92 ? 'warn' : 'bad');

function Labels({
  session,
  store,
  selected,
  onSelect,
  pickSources,
}: {
  session: Session;
  store: Map<string, HTMLElement>;
  selected: string | null;
  onSelect?: (id: string | null) => void;
  pickSources: boolean;
}) {
  useSession(session);
  const names = useProgress((s) => s.names);
  const small = useMedia('(max-width: 999px)');
  const s = session.sim;
  const crowds = new Map<string, number>();
  for (const n of s.world.nodes) crowds.set(n.model, (crowds.get(n.model) ?? 0) + 1);
  const keep = (id: string) => (el: HTMLElement | null) => {
    if (el) store.set(id, el);
    else store.delete(id);
  };
  return (
    <div className="labels">
      {s.world.sources.map((src) => {
        const name = names === 'shop' ? src.shop : src.tech;
        return pickSources && onSelect ? (
          <button
            key={src.id}
            ref={keep(src.id)}
            type="button"
            className="tag tag-source"
            aria-pressed={selected === src.id}
            onClick={() => onSelect(selected === src.id ? null : src.id)}
          >
            {name}
          </button>
        ) : (
          <span key={src.id} ref={keep(src.id)} className="tag tag-source">
            {name}
          </span>
        );
      })}
      {s.world.nodes.map((n) => {
        const name = names === 'shop' ? n.shop : n.tech;
        const compact = (crowds.get(n.model) ?? 0) > (small ? 2 : 4) && selected !== n.id;
        const finite = Number.isFinite(n.slots ?? 1) && !n.pull;
        const util = s.util(n.id);
        const waiting = s.queue(n.id);
        const down = s.isDown(n.id);
        const state = down
          ? 'đã sập'
          : [finite && `bận ${Math.round(util * 100)}%`, waiting > 0 && `${waiting} đang chờ`]
              .filter(Boolean)
              .join(', ');
        const body = (
          <>
            {!compact && <span className="tag-name">{name}</span>}
            {down ? (
              <span className="tag-down">sập</span>
            ) : n.pull ? (
              <span className="tag-count">{waiting}</span>
            ) : (
              finite && (
                <span className={`tag-bar ${toneOf(util)}`}>
                  <i style={{ width: `${Math.round(util * 100)}%` }} />
                </span>
              )
            )}
          </>
        );
        const cls = `tag${compact ? ' tag-compact' : ''}${down ? ' is-down' : ''}${selected === n.id ? ' is-on' : ''}`;
        return onSelect ? (
          <button
            key={n.id}
            ref={keep(n.id)}
            type="button"
            className={cls}
            aria-label={`${name}${state ? `, ${state}` : ''}`}
            aria-pressed={selected === n.id}
            onClick={() => onSelect(selected === n.id ? null : n.id)}
          >
            {body}
          </button>
        ) : (
          <span key={n.id} ref={keep(n.id)} className={cls}>
            {body}
          </span>
        );
      })}
    </div>
  );
}

function Spark({ data }: { data: number[] }) {
  if (data.length < 3) return <svg className="spark" viewBox="0 0 60 16" aria-hidden />;
  const max = Math.max(...data, 0.0001) * 1.2;
  const step = 60 / 59;
  const offset = 60 - (data.length - 1) * step;
  const points = data
    .map((v, i) => `${(offset + i * step).toFixed(1)},${(14.5 - (v / max) * 13).toFixed(1)}`)
    .join(' ');
  return (
    <svg className="spark" viewBox="0 0 60 16" preserveAspectRatio="none" aria-hidden>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Readouts({ session }: { session: Session }) {
  useSession(session);
  const names = useProgress((s) => s.names);
  const { sim, snap, scene } = session;
  const codes = [...sim.codes()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const settling = sim.t < 2.5;
  // The fine print in brackets does not fit on a phone.
  const narrow = useMedia('(max-width: 999px)');
  const short = (label: string) => (narrow ? label.replace(/ \(.*\)$/, '') : label);
  return (
    <div className="readouts">
      <dl tabIndex={0} aria-label="Các chỉ số đang chạy">
        {scene.readouts.map((r: Readout) => {
          const tone = settling ? undefined : r.tone?.(sim, snap);
          return (
            <div key={r.id} className="readout">
              <dt>{short(names === 'shop' ? r.shop : r.tech)}</dt>
              <dd className={tone}>{r.value(sim, snap)}</dd>
              {r.spark && <Spark data={(session.history.get(r.id) ?? []).slice(-60)} />}
            </div>
          );
        })}
      </dl>
      {codes.length > 0 && (
        <p className="reasons">
          <b>{names === 'shop' ? 'Vì sao bỏ về:' : 'Mã lỗi:'}</b>{' '}
          {codes
            .map(([code, n]) => (names === 'shop' ? `${REASONS[code] ?? code} (${n})` : `${code} × ${n}`))
            .join(', ')}
        </p>
      )}
    </div>
  );
}

function Bar({
  session,
  onRecentre,
  inspecting,
  onInspect,
}: {
  session: Session;
  onRecentre: () => void;
  inspecting: boolean;
  onInspect: () => void;
}) {
  useSession(session);
  const { wide, toggleWide } = useView();
  return (
    <div className="bar">
      <button
        type="button"
        className="icon-button"
        onClick={() => session.setPaused(!session.paused)}
        title={session.paused ? 'Chạy tiếp (phím cách)' : 'Tạm dừng (phím cách)'}
        aria-label={session.paused ? 'Chạy tiếp' : 'Tạm dừng'}
      >
        {session.paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
      <div className="speed" role="group" aria-label="Tốc độ mô phỏng">
        {SPEEDS.map((v) => (
          <button key={v} type="button" aria-pressed={session.speed === v} onClick={() => session.setSpeed(v)}>
            {v}×
          </button>
        ))}
      </div>
      <button
        type="button"
        className="icon-button"
        onClick={() => session.reset()}
        title="Dọn sạch khách, chạy lại từ đầu (R)"
        aria-label="Chạy lại từ đầu"
      >
        <RotateCcw size={18} />
      </button>
      <button
        type="button"
        className="icon-button"
        onClick={onRecentre}
        title="Đưa góc nhìn về ban đầu (C)"
        aria-label="Đưa góc nhìn về ban đầu"
      >
        <Focus size={18} />
      </button>
      <button
        type="button"
        className="bar-inspect"
        aria-pressed={inspecting}
        onClick={onInspect}
        title="Hành trình một khách, nhật ký, biểu đồ (I)"
      >
        <Activity size={18} aria-hidden /> Soi
      </button>
      <NamesChoice name="ten-canh" />
      <button
        type="button"
        className="icon-button"
        onClick={toggleWide}
        aria-pressed={wide}
        title={wide ? 'Hiện lại bảng bên cạnh (F)' : 'Chỉ xem cảnh phố (F)'}
        aria-label={wide ? 'Hiện lại bảng bên cạnh' : 'Chỉ xem cảnh phố'}
      >
        {wide ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
      </button>
    </div>
  );
}

function NodeCard({
  session,
  id,
  onClose,
  tools,
}: {
  session: Session;
  id: string | null;
  onClose: () => void;
  tools?: (id: string) => ReactNode;
}) {
  useSession(session);
  const s = session.sim;
  const n: NodeDef | undefined = id ? s.nodes.get(id) : undefined;
  if (!n) return null;
  const r = s.rt(n.id);
  const finite = Number.isFinite(n.slots ?? 1) && !n.pull;
  return (
    <aside className="node-card" aria-label={n.shop}>
      <button type="button" className="icon-button node-close" onClick={onClose} aria-label="Đóng">
        <X size={18} />
      </button>
      <h3>{n.shop}</h3>
      <p className="node-tech">{n.tech}</p>
      <p>{n.about}</p>
      <dl>
        {finite && (
          <div>
            <dt>Đang phục vụ</dt>
            <dd>
              {r.busy}/{n.slots ?? 1}
            </dd>
          </div>
        )}
        <div>
          <dt>Đang chờ</dt>
          <dd>{r.queue.length}</dd>
        </div>
        {finite && (
          <div>
            <dt>Mức bận</dt>
            <dd>{r.down ? '–' : `${Math.round(r.util * 100)}%`}</dd>
          </div>
        )}
        <div>
          <dt>Đã xong</dt>
          <dd>{r.handled}</dd>
        </div>
      </dl>
      {tools?.(n.id)}
      {n.killable && (
        <button
          type="button"
          className={`button ${r.down ? '' : 'button-danger'}`}
          onClick={() => session.toggleDown(n.id)}
        >
          {r.down ? <Wrench size={16} aria-hidden /> : <Power size={16} aria-hidden />}
          {r.down ? 'Sửa lại' : 'Cho sập'}
        </button>
      )}
    </aside>
  );
}

function DemoNote({ session }: { session: Session }) {
  useSession(session);
  if (!session.demo) return null;
  return (
    <div className="demo-note" role="status">
      <p>
        <b>Đang làm mẫu.</b> {session.demo.say || 'Chuẩn bị…'}
      </p>
      <button type="button" className="button button-small" onClick={() => session.stopDemo()}>
        Để tôi tự làm
      </button>
    </div>
  );
}

/** Said once, the first time somebody opens a street. */
function Tip({ session }: { session: Session }) {
  useSession(session);
  const seen = useProgress((s) => s.tipSeen);
  const close = useProgress((s) => s.hideTip);
  const touch = useMedia('(pointer: coarse), (max-width: 999px)');
  if (seen || session.demo) return null;
  return (
    <div className="demo-note tip">
      <p>
        {touch
          ? 'Kéo để xoay. Bấm vào một xe hay một kho để xem bên trong.'
          : 'Kéo để xoay, cuộn để phóng to. Bấm vào một xe hay một kho để xem bên trong, hoặc cho nó sập. Mọi thứ quay chậm khoảng 10 lần so với máy chủ thật.'}
      </p>
      <button type="button" className="button button-small" onClick={close}>
        Đã hiểu
      </button>
    </div>
  );
}

/** Shown when the browser has no WebGL: same simulation, plain list. */
function FlatMap({ session, active }: { session: Session; active: boolean }) {
  useSession(session);
  const names = useProgress((s) => s.names);
  useEffect(() => {
    if (!active) return;
    let last = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      session.frame((now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(raf);
  }, [session, active]);
  const s = session.sim;
  return (
    <div className="flat-map">
      <p>Trình duyệt này không mở được cảnh 3D. Mô phỏng vẫn chạy, xem bằng danh sách bên dưới.</p>
      <ul>
        {s.world.nodes.map((n) => (
          <li key={n.id}>
            <span>{names === 'shop' ? n.shop : n.tech}</span>
            <span>
              {s.isDown(n.id) ? 'đã sập' : `bận ${Math.round(s.util(n.id) * 100)}%, ${s.queue(n.id)} đang chờ`}
            </span>
            {n.killable && (
              <button type="button" className="button button-small" onClick={() => session.toggleDown(n.id)}>
                {s.isDown(n.id) ? 'Sửa lại' : 'Cho sập'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
