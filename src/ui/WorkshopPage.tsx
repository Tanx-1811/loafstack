import {
  ArrowRight,
  Check,
  CircleAlert,
  Hammer,
  LayoutGrid,
  Link2,
  Redo2,
  Route,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { dec, money, perSec, sec } from '../lessons/common.ts';
import { COMMAND } from '../lib/native.ts';
import { comfortable, sweep, type LoadPoint } from '../sim/measure.ts';
import type { Params } from '../sim/types.ts';
import { useProgress } from '../state/progress.ts';
import { Session } from '../state/session.ts';
import { BRIEFS, briefById, TEMPLATES } from '../workshop/briefs.ts';
import { CATALOG, KINDS, type PieceKind } from '../workshop/catalog.ts';
import {
  add,
  canAdd,
  decode,
  encode,
  intoOf,
  link,
  linkProblem,
  move,
  nameOf,
  outOf,
  pieceOf,
  remove,
  resize,
  tidy,
  unlink,
  type Design,
} from '../workshop/design.ts';
import {
  blow,
  breakable,
  costOf,
  inspect,
  judge,
  worldOf,
  type Blow,
  type Brief,
  type Goal,
} from '../workshop/judge.ts';
import { workshopScene } from '../workshop/scene.ts';
import { copyText, shareUrl } from './clipboard.ts';
import { Controls, paramsFromQuery } from './Controls.tsx';
import { Legend, LineChart, type Series } from './LineChart.tsx';
import { PlayStage } from './PlayStage.tsx';
import { Crumb } from './Practice.tsx';
import { Split } from './Split.tsx';

type TabId = 'de' | 'dung' | 'thu';
const TABS: { id: TabId; label: string }[] = [
  { id: 'de', label: 'Đề bài' },
  { id: 'dung', label: 'Dựng' },
  { id: 'thu', label: 'Thử sức' },
];
const FREE = 'tu-do';

export function WorkshopPage({ id, query }: { id?: string; query: URLSearchParams }) {
  const brief = id ? briefById(id) : undefined;
  // A new brief or a new shared link starts a fresh workshop.
  return <Workshop key={`${id ?? FREE}?${query}`} brief={brief} query={query} />;
}

function Workshop({ brief, query }: { brief?: Brief; query: URLSearchParams }) {
  const slot = brief?.id ?? FREE;
  const [design, setDesign] = useState<Design>(() => {
    const shared = query.get('d');
    const draft = useProgress.getState().drafts[slot];
    return (shared && decode(shared)) || (draft && decode(draft)) || brief?.start || TEMPLATES[1]!.design;
  });
  const [past, setPast] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>(brief ? 'de' : query.has('d') ? 'dung' : 'de');

  const live = useRef(design);
  /** The last committed design: dragging changes `design` many times before it counts as one step. */
  const before = useRef(design);
  const [session] = useState(() => {
    const scene = workshopScene(slot, live, brief?.budget);
    return new Session(scene, { params: brief ? brief.params : paramsFromQuery(scene.params, query) });
  });
  const [params, setParams] = useState<Params>(session.sim.p);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug'))
      (window as unknown as { __loafstack?: Session }).__loafstack = session;
  }, [session]);

  /** Shows a design at once; `commit` also makes it something to undo. */
  const show = useCallback(
    (next: Design, commit = true) => {
      if (commit) {
        const last = before.current;
        setPast((p) => [...p, last].slice(-60));
        setFuture([]);
        before.current = next;
        useProgress.getState().draft(slot, encode(next));
      }
      live.current = next;
      setDesign(next);
      session.redraw();
    },
    [session, slot],
  );

  const travel = (back: boolean) => {
    const [source, sink] = back ? [past, setFuture] : [future, setPast];
    const target = source.at(-1);
    if (!target) return;
    (back ? setPast : setFuture)(source.slice(0, -1));
    const last = before.current;
    sink((list) => [...list, last]);
    before.current = target;
    live.current = target;
    setDesign(target);
    useProgress.getState().draft(slot, encode(target));
    session.redraw();
  };

  const connect = (a: string, b: string) => {
    const why = linkProblem(design, a, b);
    setProblem(why);
    if (!why) show(link(design, a, b));
  };
  const pick = (id: string | null) => {
    if (from && id && id !== from) {
      connect(from, id);
      setFrom(null);
      return;
    }
    if (from) setFrom(null);
    setSelected(id);
    setProblem(null);
  };
  const drop = (id: string) => {
    show(remove(design, id));
    setSelected(null);
  };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, dialog')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        travel(!e.shiftKey);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') setFrom(null);
      const p = selected && pieceOf(design, selected);
      if (!p) return;
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (step && !el.closest('[role=tab], .chart-box, .inspector')) {
        e.preventDefault();
        show(move(design, p.id, p.x + step[0]!, p.z + step[1]!));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && p.kind !== 'people') drop(p.id);
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const setTraffic = (patch: Params) => {
    session.set(patch);
    setParams(session.sim.p);
  };

  return (
    <Split
      stage={
        <PlayStage
          session={session}
          selection={{ id: selected, pick }}
          onMove={(id, x, z, done) => {
            show(move(live.current, id, x, z), done);
          }}
          cardTools={(id) => (
            <div className="card-tools">
              <button type="button" className="button button-small" onClick={() => setFrom(id)}>
                <Route size={16} aria-hidden /> Nối tới…
              </button>
              <button type="button" className="button button-small" onClick={() => drop(id)}>
                <Trash2 size={16} aria-hidden /> Bỏ đi
              </button>
            </div>
          )}
          note={
            from ? (
              <>
                <p>
                  Bấm vào chỗ mà <b>{nameOf(design, from)}</b> sẽ gọi tới.
                </p>
                <button type="button" className="button button-small" onClick={() => setFrom(null)}>
                  Thôi
                </button>
              </>
            ) : problem && tab !== 'dung' ? (
              <>
                <p>{problem}</p>
                <button type="button" className="button button-small" onClick={() => setProblem(null)}>
                  Đã hiểu
                </button>
              </>
            ) : undefined
          }
        />
      }
    >
      <div className="lesson-head">
        {brief ? <Crumb to="#/xuong">Xưởng</Crumb> : <Crumb to="#/thuc-hanh">Thực hành</Crumb>}
        <h1>{brief ? brief.title : 'Xưởng'}</h1>
        <p>{brief ? 'Đề trong xưởng' : 'Tự đặt từng món, tự nối đường, rồi thử cho tới khi gãy.'}</p>
      </div>
      <div className="tabs" role="tablist" aria-label="Các phần của xưởng">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls="phan"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!by) return;
              const to = TABS[(i + by + TABS.length) % TABS.length]!;
              setTab(to.id);
              document.getElementById(`tab-${to.id}`)?.focus();
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="panel-body" id="phan" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {tab === 'de' &&
          (brief ? (
            <BriefCard brief={brief} design={design} onShow={show} onBuild={() => setTab('dung')} />
          ) : (
            <Lobby
              design={design}
              params={params}
              onShow={show}
              onTraffic={setTraffic}
              onBuild={() => setTab('dung')}
            />
          ))}
        {tab === 'dung' && (
          <Builder
            design={design}
            budget={brief?.budget}
            selected={selected}
            problem={problem}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            onTravel={travel}
            onSelect={(id) => {
              setSelected(id);
              setProblem(null);
            }}
            onShow={show}
            onConnect={connect}
            onRemove={drop}
          />
        )}
        {tab === 'thu' && <Trials design={design} params={params} slot={slot} />}
      </div>
    </Split>
  );
}

const mix = (p: Params) =>
  `${perSec(Number(p.khach))}, ${p.tinh}% chỉ xem hình, ${100 - Number(p.tinh) - Number(p.dat)}% hỏi đơn, ${p.dat}% đặt mua`;

function BriefCard({
  brief,
  design,
  onShow,
  onBuild,
}: {
  brief: Brief;
  design: Design;
  onShow: (d: Design) => void;
  onBuild: () => void;
}) {
  const [goals, setGoals] = useState<{ for: Design; list: Goal[] } | null>(null);
  const [hint, setHint] = useState(false);
  const done = useProgress((s) => s.missions.xuong?.includes(brief.id) ?? false);
  const next = BRIEFS[BRIEFS.indexOf(brief) + 1];
  const passed = goals?.list.every((g) => g.ok) ?? false;
  const stale = goals !== null && goals.for !== design;

  const mark = () => {
    const list = judge(design, brief);
    setGoals({ for: design, list });
    if (list.every((g) => g.ok)) useProgress.getState().addMission('xuong', brief.id);
  };
  return (
    <div className="story">
      <p>{brief.story}</p>
      <p className="quiet">
        {mix(brief.params)}
        {Number(brief.params.bot) > 0 && `, và ${brief.params.bot} lượt đầu cơ mỗi giây`}.
      </p>
      <h2>Phải đạt</h2>
      <ul className="goals">
        {(goals?.list ?? goalText(brief)).map((g) => (
          <li key={g.id} className={goals ? (g.ok ? 'ok' : 'bad') : ''}>
            {goals ? (
              g.ok ? (
                <Check size={18} aria-label="đạt" />
              ) : (
                <X size={18} aria-label="chưa đạt" />
              )
            ) : (
              <i aria-hidden />
            )}
            <span>{g.text}</span>
            {goals && <b>{g.got}</b>}
          </li>
        ))}
      </ul>
      <p role="status" className="quiet">
        {goals === null
          ? done
            ? 'Bạn đã giải được đề này.'
            : 'Chấm bằng ba lượt chạy khác nhau, lấy lượt tệ nhất.'
          : stale
            ? 'Bản vẽ đã đổi từ lần chấm này, hãy chấm lại.'
            : passed
              ? 'Đạt hết. Tiệm sống khoẻ.'
              : 'Chưa đạt. Mở phần Thử sức để xem nghẽn ở đâu.'}
      </p>
      <div className="lab-buttons">
        <button type="button" className="button button-main" onClick={mark}>
          Chấm bài
        </button>
        <button type="button" className="button" onClick={onBuild}>
          <Hammer size={17} aria-hidden /> Sửa bản vẽ
        </button>
      </div>
      {hint && <p className="mission-hint">{brief.hint}</p>}
      <div className="mission-tools">
        <button type="button" className="link-button" aria-expanded={hint} onClick={() => setHint(!hint)}>
          {hint ? 'Giấu gợi ý' : 'Gợi ý'}
        </button>
        <button type="button" className="link-button" onClick={() => onShow(brief.solution)}>
          Xem một lời giải
        </button>
        <button type="button" className="link-button" onClick={() => onShow(brief.start)}>
          Làm lại từ đầu
        </button>
      </div>
      <nav className="after" aria-label="Đề khác">
        {next && (
          <a href={`#/xuong/${next.id}`}>
            Đề sau: {next.title} <ArrowRight size={15} aria-hidden />
          </a>
        )}
      </nav>
    </div>
  );
}

/** The targets before anything has been measured. */
const goalText = (b: Brief): Goal[] => [
  { id: 'loi', text: `Khách bỏ về dưới ${Math.round(b.maxErr * 100)}%`, ok: false, got: '' },
  { id: 'cho', text: `95% khách chờ dưới ${dec(b.maxP95)} giây`, ok: false, got: '' },
  { id: 'tien', text: `Tiền thuê không quá ${b.budget} triệu`, ok: false, got: '' },
  ...(b.survive
    ? [
        {
          id: 'song',
          text: b.survive === 'any' ? 'Sập bất kỳ một chỗ nào cũng lỗi dưới 5%' : 'Sập một xe bất kỳ vẫn lỗi dưới 5%',
          ok: false,
          got: '',
        },
      ]
    : []),
];

function Lobby({
  design,
  params,
  onShow,
  onTraffic,
  onBuild,
}: {
  design: Design;
  params: Params;
  onShow: (d: Design) => void;
  onTraffic: (p: Params) => void;
  onBuild: () => void;
}) {
  const done = useProgress((s) => s.missions.xuong) ?? [];
  const designs = useProgress((s) => s.designs);
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const q = new URLSearchParams({ d: encode(design) });
    for (const [k, v] of Object.entries(params)) q.set(k, String(v));
    if (await copyText(shareUrl(`xuong?${q}`))) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };
  return (
    <>
      <h2 className="first">
        Bảy đề, {done.length}/{BRIEFS.length} đã giải
      </h2>
      <ul className="rows">
        {BRIEFS.map((b) => (
          <li key={b.id}>
            <a href={`#/xuong/${b.id}`}>
              <b>{b.title}</b>
              <span>
                {perSec(Number(b.params.khach))}, {money(b.budget)}
              </span>
              {done.includes(b.id) && <Check size={17} aria-label="đã giải" />}
            </a>
          </li>
        ))}
      </ul>
      <h2>Hoặc dựng tự do</h2>
      <p className="quiet">Chọn một bản mẫu rồi sửa:</p>
      <div className="chips">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            className="button button-small"
            onClick={() => {
              onShow(t.design);
              onBuild();
            }}
          >
            {t.name}
          </button>
        ))}
      </div>
      <Controls defs={workshopTraffic} params={params} onChange={onTraffic} />
      <div className="panel-tools">
        <button type="button" className="link-button" onClick={copy}>
          <Link2 size={15} aria-hidden /> {copied ? 'Đã sao chép' : 'Sao chép liên kết bản vẽ'}
        </button>
      </div>
      <h2>Bản vẽ đã cất</h2>
      <form
        className="save-form"
        onSubmit={(e) => {
          e.preventDefault();
          useProgress.getState().saveDesign({
            name: name.trim() || `Bản ${designs.length + 1}`,
            code: encode(design),
            params: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Number(v)])),
          });
          setName('');
        }}
      >
        <input
          type="text"
          value={name}
          maxLength={60}
          aria-label="Tên bản vẽ"
          placeholder="Tên bản vẽ"
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="button">
          <Save size={17} aria-hidden /> Cất
        </button>
      </form>
      {designs.length > 0 && (
        <ul className="rows">
          {[...designs].reverse().map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => {
                  const saved = decode(d.code);
                  if (!saved) return;
                  onShow(saved);
                  onTraffic(d.params);
                }}
              >
                <b>{d.name}</b>
                <span>{perSec(d.params.khach ?? 0)}</span>
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label={`Xoá bản vẽ ${d.name}`}
                onClick={() => useProgress.getState().dropDesign(d.id)}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const workshopTraffic = workshopScene(FREE, { current: { pieces: [], links: [] } }).params;

function Builder({
  design,
  budget,
  selected,
  problem,
  canUndo,
  canRedo,
  onTravel,
  onSelect,
  onShow,
  onConnect,
  onRemove,
}: {
  design: Design;
  budget?: number;
  selected: string | null;
  problem: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onTravel: (back: boolean) => void;
  onSelect: (id: string | null) => void;
  onShow: (d: Design) => void;
  onConnect: (a: string, b: string) => void;
  onRemove: (id: string) => void;
}) {
  const names = useProgress((s) => s.names);
  const cost = costOf(design);
  const findings = useMemo(() => inspect(design), [design]);
  const place = (kind: PieceKind) => {
    const made = add(design, kind);
    onShow(made.design);
    onSelect(made.id);
  };
  const order = [...design.pieces].sort((a, b) => CATALOG[a.kind].column - CATALOG[b.kind].column);
  return (
    <>
      <div className="build-bar">
        <p>
          Tiền thuê <b className={budget && cost > budget ? 'over' : ''}>{money(cost)}</b>
          {budget && ` trên ${budget} triệu`}
        </p>
        <button
          type="button"
          className="icon-button"
          disabled={!canUndo}
          onClick={() => onTravel(true)}
          aria-label="Hoàn tác"
          title={`Hoàn tác (${COMMAND} Z)`}
        >
          <Undo2 size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          disabled={!canRedo}
          onClick={() => onTravel(false)}
          aria-label="Làm lại"
          title={`Làm lại (${COMMAND} Shift Z)`}
        >
          <Redo2 size={18} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => onShow(tidy(design))}
          aria-label="Xếp lại cho ngay ngắn"
          title="Xếp lại cho ngay ngắn"
        >
          <LayoutGrid size={18} />
        </button>
      </div>
      <h2 className="first">Thêm món</h2>
      <div className="chips">
        {KINDS.filter((k) => k !== 'people').map((k) => (
          <button
            key={k}
            type="button"
            className="button button-small"
            disabled={!canAdd(design, k)}
            title={CATALOG[k].about}
            onClick={() => place(k)}
          >
            {CATALOG[k][names]}
          </button>
        ))}
      </div>
      <h2>Trên phố</h2>
      <ul className="pieces">
        {order.map((p) => {
          const open = selected === p.id;
          const info = CATALOG[p.kind];
          return (
            <li key={p.id} className={open ? 'is-open' : ''}>
              <button type="button" aria-expanded={open} onClick={() => onSelect(open ? null : p.id)}>
                <b>{nameOf(design, p.id, names)}</b>
                <span>
                  {outOf(design, p.id)
                    .map((x) => nameOf(design, x, names))
                    .join(', ') || (info.to.length ? 'chưa nối đi đâu' : '')}
                </span>
              </button>
              {open && (
                <div className="piece">
                  <p>{info.about}</p>
                  {info.sizes.length > 1 && (
                    <label className="field-row">
                      <span>{p.kind === 'supplier' || p.kind === 'gate' ? 'Cách xử' : 'Cỡ'}</span>
                      <select value={p.size} onChange={(e) => onShow(resize(design, p.id, Number(e.target.value)))}>
                        {info.sizes.map((z, i) => (
                          <option key={z.label} value={i}>
                            {z.label}
                            {z.cost > 0 && ` (${z.cost} triệu)`}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {outOf(design, p.id).length > 0 && (
                    <ul className="roads">
                      {outOf(design, p.id).map((x) => (
                        <li key={x}>
                          <span>Gọi tới {nameOf(design, x, names)}</span>
                          <button type="button" className="link-button" onClick={() => onShow(unlink(design, p.id, x))}>
                            Bỏ đường này
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Connect design={design} id={p.id} onConnect={onConnect} />
                  {problem && (
                    <p className="problem" role="alert">
                      <CircleAlert size={16} aria-hidden /> {problem}
                    </p>
                  )}
                  {p.kind !== 'people' && (
                    <button type="button" className="link-button" onClick={() => onRemove(p.id)}>
                      <Trash2 size={15} aria-hidden /> Bỏ {nameOf(design, p.id, names)}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <h2>Soát bản vẽ</h2>
      <ul className="findings">
        {findings.map((f) => (
          <li key={f.text} className={f.tone}>
            {f.tone === 'ok' ? <Check size={17} aria-hidden /> : <CircleAlert size={17} aria-hidden />}
            {f.piece ? (
              <button type="button" onClick={() => onSelect(f.piece!)}>
                {f.text}
              </button>
            ) : (
              <span>{f.text}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="quiet">
        Trong cảnh: kéo một món để dời chỗ, bấm vào nó rồi chọn "Nối tới…" để vẽ đường. Dời chỗ không đổi kết quả.
      </p>
    </>
  );
}

function Connect({ design, id, onConnect }: { design: Design; id: string; onConnect: (a: string, b: string) => void }) {
  const names = useProgress((s) => s.names);
  const options = design.pieces.filter((x) => !linkProblem(design, id, x.id));
  const back = design.pieces.filter((x) => !linkProblem(design, x.id, id) && !intoOf(design, id).includes(x.id));
  return (
    <>
      {options.length > 0 && (
        <label className="field-row">
          <span>Nối tới</span>
          <select value="" onChange={(e) => e.target.value && onConnect(id, e.target.value)}>
            <option value="">Chọn chỗ…</option>
            {options.map((x) => (
              <option key={x.id} value={x.id}>
                {nameOf(design, x.id, names)}
              </option>
            ))}
          </select>
        </label>
      )}
      {back.length > 0 && (
        <label className="field-row">
          <span>Nhận từ</span>
          <select value="" onChange={(e) => e.target.value && onConnect(e.target.value, id)}>
            <option value="">Chọn chỗ…</option>
            {back.map((x) => (
              <option key={x.id} value={x.id}>
                {nameOf(design, x.id, names)}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}

const LOADS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16];

interface Curve {
  code: string;
  cost: number;
  points: LoadPoint[];
}

/** Pinned results survive a change of tab, so two drawings can be compared. */
const pins = new Map<string, Curve>();

function Trials({ design, params, slot }: { design: Design; params: Params; slot: string }) {
  const code = encode(design);
  const [curve, setCurve] = useState<Curve | null>(null);
  const [pin, setPin] = useState<Curve | null>(pins.get(slot) ?? null);
  const [running, setRunning] = useState(false);
  const [blows, setBlows] = useState<{ code: string; list: Blow[] } | null>(null);
  const stop = useRef(false);
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );

  const run = async () => {
    stop.current = false;
    setRunning(true);
    const base: Curve = { code, cost: costOf(design), points: [] };
    await sweep(
      worldOf(design),
      params,
      'khach',
      LOADS,
      (p) => {
        base.points = [...base.points, p];
        setCurve({ ...base });
      },
      () => stop.current,
    );
    if (!stop.current) setRunning(false);
  };
  const keep = (c: Curve | null) => {
    if (c) pins.set(slot, c);
    else pins.delete(slot);
    setPin(c);
  };

  const good = curve && comfortable(curve.points);
  const over = curve?.points.find((p) => p.x > (good?.x ?? 0));
  const pinGood = pin && comfortable(pin.points);
  const series = (get: (p: LoadPoint) => number): Series[] => [
    {
      id: 'nay',
      name: 'Bản đang vẽ',
      tone: 'main' as const,
      points: (curve?.points ?? []).map((p) => ({ x: p.x, y: get(p) })),
    },
    ...(pin && pin !== curve
      ? [
          {
            id: 'ghim',
            name: 'Bản đã ghim',
            tone: 'ghost' as const,
            points: pin.points.map((p) => ({ x: p.x, y: get(p) })),
          },
        ]
      : []),
  ];
  const axis = { format: (v: number) => dec(v, v % 1 ? 1 : 0), label: 'Khách mỗi giây:', min: 1, max: 16 };

  return (
    <>
      <h2 className="first">Tăng khách tới khi gãy</h2>
      <p className="quiet">Chạy thử bản vẽ với 1 tới 16 khách mỗi giây, giữ nguyên tỉ lệ xem và mua.</p>
      <div className="lab-buttons">
        <button type="button" className="button button-main" disabled={running} onClick={run}>
          {running ? `Đang thử ${curve?.points.length ?? 0}/${LOADS.length}` : 'Chạy thử tải'}
        </button>
        {curve && !running && curve !== pin && (
          <button type="button" className="button" onClick={() => keep(curve)}>
            Ghim để so
          </button>
        )}
        {pin && (
          <button type="button" className="button" onClick={() => keep(null)}>
            Bỏ ghim
          </button>
        )}
      </div>
      {curve && !running && (
        <p role="status" className="headline">
          {good ? (
            <>
              Chịu êm tới <b>{perSec(good.x)}</b> khách.
            </>
          ) : (
            'Chưa chịu nổi cả 1 khách mỗi giây.'
          )}{' '}
          {over?.hot &&
            over.hot.busy > 0.6 &&
            `Quá mức đó, ${over.hot.name} nghẽn trước (bận ${Math.round(over.hot.busy * 100)}%).`}{' '}
          {pin &&
            pin !== curve &&
            `Bản ghim chịu ${pinGood ? perSec(pinGood.x) : 'dưới 1/s'} với ${money(pin.cost)}, bản này ${money(curve.cost)}.`}
          {curve.code !== code && ' Bản vẽ đã đổi từ lần thử này.'}
        </p>
      )}
      {(curve || pin) && (
        <>
          {series(() => 0).length > 1 && <Legend series={series(() => 0)} />}
          <LineChart
            title="Khách bỏ về"
            series={series((p) => p.err)}
            x={axis}
            y={{ format: (v) => `${Math.round(v * 100)}%`, max: 1 }}
          />
          <LineChart
            title="95% khách chờ dưới"
            series={series((p) => p.p95)}
            x={axis}
            y={{ format: (v) => sec(v).replace(',0', '') }}
          />
          {curve && (
            <details className="as-table">
              <summary>Xem bằng bảng số</summary>
              <table>
                <thead>
                  <tr>
                    <th>Khách/giây</th>
                    <th>Bỏ về</th>
                    <th>Chờ (95%)</th>
                    <th>Bận nhất</th>
                  </tr>
                </thead>
                <tbody>
                  {curve.points.map((p) => (
                    <tr key={p.x}>
                      <td>{p.x}</td>
                      <td>{Math.round(p.err * 100)}%</td>
                      <td>{sec(p.p95)}</td>
                      <td>{p.hot ? `${p.hot.name}, ${Math.round(p.hot.busy * 100)}%` : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </>
      )}
      <h2>Phá từng chỗ</h2>
      <p className="quiet">Lần lượt cho từng món sập, chờ mọi thứ lắng xuống, rồi xem khách có nhận ra không.</p>
      <button
        type="button"
        className="button"
        onClick={() => setBlows({ code, list: breakable(design).map((id) => blow(design, params, id)) })}
      >
        Thử phá từng chỗ
      </button>
      {blows && (
        <>
          <ul className="findings" role="status">
            {[...blows.list]
              .sort((a, b) => b.err - a.err)
              .map((b) => (
                <li key={b.id} className={b.verdict === 'calm' ? 'ok' : b.verdict === 'hurt' ? 'warn' : 'bad'}>
                  {b.verdict === 'calm' ? <Check size={17} aria-hidden /> : <CircleAlert size={17} aria-hidden />}
                  <span>
                    <b>{b.name}</b> sập:{' '}
                    {b.verdict === 'calm' ? 'khách không nhận ra' : `${Math.round(b.err * 100)}% khách bỏ về`}
                  </span>
                </li>
              ))}
          </ul>
          {blows.code !== code && <p className="quiet">Bản vẽ đã đổi từ lần phá này.</p>}
        </>
      )}
    </>
  );
}
