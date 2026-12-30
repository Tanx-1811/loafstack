import { ArrowRight, Check, Moon, Phone, Star, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { lessonById } from '../lessons/index.ts';
import {
  ACTIONS,
  actionById,
  CALM,
  isRight,
  isWell,
  nightById,
  NIGHTS,
  nightScene,
  starsOf,
  STEADY,
  type ActionId,
  type Move,
  type Night,
} from '../oncall/nights.ts';
import { useProgress } from '../state/progress.ts';
import { Session } from '../state/session.ts';
import { useSession } from './hooks.ts';
import { PlayStage } from './PlayStage.tsx';

export function NightPage({ id }: { id?: string }) {
  const night = id ? nightById(id) : undefined;
  return night ? <Shift key={night.id} night={night} /> : <Roster />;
}

function Stars({ n }: { n: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n} trên 3 sao`}>
      {[1, 2, 3].map((i) => (
        <Star key={i} size={17} fill={i <= n ? 'currentColor' : 'none'} aria-hidden />
      ))}
    </span>
  );
}

function Roster() {
  const nights = useProgress((s) => s.nights);
  const open = NIGHTS.filter((n) => !nights[n.id]);
  const any = () => {
    const pool = open.length ? open : NIGHTS;
    window.location.hash = `#/ca-truc/${pool[Math.floor(Math.random() * pool.length)]!.id}`;
  };
  return (
    <div className="page">
      <h1>Ca trực đêm</h1>
      <p className="lead">
        Điện thoại reo lúc nửa đêm: tiệm đang có chuyện. Bạn chỉ biết khách kêu gì. Soi, đoán ra nguyên nhân, rồi chọn
        một cách chữa. Chữa sai thì khách vẫn tiếp tục bỏ về.
      </p>
      <button type="button" className="button button-main" onClick={any}>
        <Moon size={17} aria-hidden /> Trực một đêm bất kỳ
      </button>
      <ol className="roster">
        {NIGHTS.map((n, i) => {
          const best = nights[n.id];
          return (
            <li key={n.id}>
              <a href={`#/ca-truc/${n.id}`}>
                <b>Đêm {i + 1}</b>
                <span>{best ? n.title : n.call}</span>
                {best ? <Stars n={best.stars} /> : <span className="quiet">chưa trực</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Shift({ night }: { night: Night }) {
  const [round, setRound] = useState(0);
  return <Watch key={round} night={night} seed={7 + round} onAgain={() => setRound(round + 1)} />;
}

interface Report {
  seconds: number;
  lost: number;
  extra: number;
  stars: number;
}

function Watch({ night, seed, onAgain }: { night: Night; seed: number; onAgain: () => void }) {
  const [session] = useState(() => new Session(nightScene(night), { seed }));
  useSession(session);
  const [moves, setMoves] = useState<Move[]>([]);
  const [target, setTarget] = useState('app1');
  const [report, setReport] = useState<Report | null>(null);
  const names = useProgress((s) => s.names);
  const steady = useRef<number | null>(null);
  const sim = session.sim;
  const began = sim.mem.began as number | undefined;
  // It takes a while for complaints to come in.
  const ringing = began !== undefined && sim.t > began + 6;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('debug'))
      (window as unknown as { __loafstack?: Session }).__loafstack = session;
  }, [session]);

  // Judged on every publish, i.e. a few times per second of watching.
  useEffect(() => {
    const judge = () => {
      const s = session.sim;
      const start = s.mem.began as number | undefined;
      if (report || start === undefined || !moves.length) return;
      if (!isWell(night, s, session.snap)) {
        steady.current = null;
        return;
      }
      steady.current ??= s.t;
      if (s.t - steady.current < STEADY) return;
      const seconds = Math.round(steady.current - start);
      const extra = moves.filter((m) => !m.right).length;
      const result = {
        seconds,
        lost: s.totals.failed - (s.mem.lostBefore ?? 0),
        extra,
        stars: starsOf(seconds, extra),
      };
      s.note('Tiệm chạy êm trở lại', 'good');
      useProgress.getState().finishNight(night.id, result);
      setReport(result);
    };
    return session.subscribe(judge);
  }, [session, night, moves, report]);

  const act = (id: ActionId) => {
    const a = actionById(id);
    const on = a.on ? target : undefined;
    const right = isRight(night, id, on);
    a.run(session.sim, on);
    session.sim.note(`Bạn: ${a.shop.toLowerCase()}${on ? ` (${sim.nodes.get(on)?.shop})` : ''}`);
    steady.current = null;
    setMoves([...moves, { at: session.sim.t, action: id, target: on, right }]);
    session.publish();
  };

  const used = (id: ActionId, on?: string) => moves.some((m) => m.action === id && m.target === on);
  const no = NIGHTS.indexOf(night) + 1;
  return (
    <div className="split lesson">
      <div className="panel">
        <div className="lesson-head">
          <h1>Đêm {no}</h1>
          <p>{report ? night.title : ringing ? 'Đang có sự cố' : 'Yên ắng'}</p>
        </div>
        <div className="panel-body" tabIndex={0} role="region" aria-label="Sổ trực">
          {report ? (
            <Debrief night={night} report={report} moves={moves} began={began ?? CALM} onAgain={onAgain} />
          ) : (
            <>
              <p className={`call${ringing ? ' is-ringing' : ''}`} role="status">
                <Phone size={18} aria-hidden />
                <span>{ringing ? night.call : 'Chưa ai gọi. Ngó qua cho biết lúc bình thường trông thế nào.'}</span>
              </p>
              <h2>Hôm nay có gì thay đổi</h2>
              <ul className="plain">
                {night.diary.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
              <h2>Chữa thế nào</h2>
              <p className="quiet">Bấm "Soi" dưới cảnh để theo chân một khách trước khi quyết định.</p>
              <ul className="fixes">
                {ACTIONS.map((a) => {
                  const done = used(a.id, a.on ? target : undefined);
                  return (
                    <li key={a.id}>
                      <div>
                        <b>{a[names]}</b>
                        <p>{a.about}</p>
                        {a.on && (
                          <select value={target} aria-label="Chọn xe" onChange={(e) => setTarget(e.target.value)}>
                            {[...sim.nodes.values()]
                              .filter((n) => n.model === 'cart')
                              .map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n[names]}
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                      <button
                        type="button"
                        className="button button-small"
                        disabled={!ringing || done}
                        aria-label={`Làm: ${a[names]}`}
                        onClick={() => act(a.id)}
                      >
                        {done ? 'Đã làm' : 'Làm'}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {moves.length > 0 && (
                <p className="quiet" role="status">
                  {steady.current !== null
                    ? 'Có vẻ ổn rồi, đợi thêm vài giây cho chắc.'
                    : 'Đang chờ xem có đỡ không. Nếu vẫn vậy thì soi lại.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      <PlayStage session={session} />
    </div>
  );
}

function Debrief({
  night,
  report,
  moves,
  began,
  onAgain,
}: {
  night: Night;
  report: Report;
  moves: Move[];
  began: number;
  onAgain: () => void;
}) {
  const names = useProgress((s) => s.names);
  const lesson = lessonById(night.lesson);
  const next = NIGHTS[NIGHTS.indexOf(night) + 1];
  return (
    <div className="debrief">
      <p className="headline" role="status">
        <Stars n={report.stars} /> Tiệm chạy êm lại sau <b>{report.seconds} giây</b>, {report.lost} khách đã bỏ về
        {report.extra > 0 && `, ${report.extra} lần chữa nhầm`}.
      </p>
      <h2>Biên bản sau sự cố</h2>
      <dl className="record">
        <div>
          <dt>Nguyên nhân</dt>
          <dd>{night.root}</dd>
        </div>
        <div>
          <dt>Dấu hiệu nhận ra</dt>
          <dd>{night.clue}</dd>
        </div>
        <div>
          <dt>Bạn đã làm</dt>
          <dd>
            <ol>
              {moves.map((m, i) => (
                <li key={i} className={m.right ? 'ok' : 'bad'}>
                  {m.right ? <Check size={16} aria-label="đúng" /> : <X size={16} aria-label="không trúng" />}
                  <span>
                    Giây {Math.round(m.at - began)}: {actionById(m.action)[names].toLowerCase()}
                  </span>
                </li>
              ))}
            </ol>
          </dd>
        </div>
        <div>
          <dt>Để lần sau không bị nữa</dt>
          <dd>{night.prevent}</dd>
        </div>
        <div>
          <dt>Trong nghề gọi là</dt>
          <dd>{night.term}</dd>
        </div>
      </dl>
      <div className="lab-buttons">
        {next ? (
          <a className="button button-main" href={`#/ca-truc/${next.id}`}>
            Trực đêm sau <ArrowRight size={17} aria-hidden />
          </a>
        ) : (
          <a className="button button-main" href="#/ca-truc">
            Về bảng trực
          </a>
        )}
        <button type="button" className="button" onClick={onAgain}>
          Trực lại đêm này
        </button>
      </div>
      {lesson && (
        <p className="quiet">
          Học kỹ hơn: <a href={`#/bai/${lesson.id}`}>{lesson.title}</a>
        </p>
      )}
    </div>
  );
}
