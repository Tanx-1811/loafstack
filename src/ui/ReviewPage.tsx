import { ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { TERMS, lessonById, TRACKS } from '../lessons/index.ts';
import type { TrackId } from '../lessons/types.ts';
import { cardId, dayNumber, deckOf, INTERVALS, metTerms, NEW_PER_DAY, type Grade } from '../review/cards.ts';
import { buildExam, type ExamItem } from '../review/exam.ts';
import { INTERVIEWS, type Interview } from '../review/interviews.ts';
import { useProgress } from '../state/progress.ts';
import { Page } from './bits.tsx';
import { briefById } from '../workshop/briefs.ts';

const PARTS = [
  { to: '#/on-tap', label: 'Thẻ nhớ' },
  { to: '#/on-tap/thi', label: 'Bài thi' },
  { to: '#/on-tap/phong-van', label: 'Phỏng vấn thử' },
  { to: '#/tu-dien', label: 'Từ điển' },
];

export function ReviewNav({ at }: { at: string }) {
  return (
    <nav className="subnav" aria-label="Cách ôn">
      {PARTS.map((p) => (
        <a key={p.to} href={p.to} aria-current={p.to === at ? 'page' : undefined}>
          {p.label}
        </a>
      ))}
    </nav>
  );
}

export function ReviewPage({ part = '', id }: { part?: string; id?: string }) {
  const interview = part === 'phong-van' ? INTERVIEWS.find((x) => x.id === id) : undefined;
  return (
    <Page
      title="Ôn tập"
      lead="Gặp lại điều đã học đúng lúc sắp quên."
      nav={<ReviewNav at={`#/on-tap${part && `/${part}`}`} />}
    >
      {part === 'thi' ? (
        <Exam />
      ) : interview ? (
        <Rehearsal key={interview.id} interview={interview} />
      ) : part === 'phong-van' ? (
        <Interviews />
      ) : (
        <Cards />
      )}
    </Page>
  );
}

const GRADES: { id: Grade; label: string; key: string }[] = [
  { id: 'again', label: 'Quên mất', key: '1' },
  { id: 'hard', label: 'Mang máng', key: '2' },
  { id: 'good', label: 'Nhớ rõ', key: '3' },
];

function Cards() {
  const cards = useProgress((s) => s.cards);
  const grade = useProgress((s) => s.gradeCard);
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const [scope, setScope] = useState<'met' | 'all'>('met');
  const [open, setOpen] = useState(false);
  const [queue, setQueue] = useState<string[] | null>(null);
  const [seen, setSeen] = useState(0);
  const today = dayNumber();

  const met = useMemo(() => metTerms({ missions, answers }), [missions, answers]);
  const pool = scope === 'met' && met.length ? met : TERMS;
  const deck = useMemo(() => deckOf(cards, today, pool), [cards, today, pool]);
  const current = queue?.length ? TERMS.find((g) => cardId(g) === queue[0]) : undefined;

  const start = () => {
    setQueue([...deck.due, ...deck.fresh].map(cardId));
    setSeen(0);
    setOpen(false);
  };
  const answer = (g: Grade) => {
    if (!queue?.length || !open) return;
    const [id, ...rest] = queue as [string, ...string[]];
    grade(id, g);
    // A forgotten card comes round again in the same sitting.
    setQueue(g === 'again' ? [...rest, id] : rest);
    setSeen(seen + 1);
    setOpen(false);
  };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!current || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input, textarea, dialog')) return;
      const g = GRADES.find((x) => x.key === e.key);
      if (open && g) answer(g.id);
      else if (!open && e.key === ' ' && !(e.target as HTMLElement).closest('button, a')) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  if (current)
    return (
      <div className="deck deck-now">
        <p className="quiet" role="status">
          Còn {queue!.length} thẻ
        </p>
        <article className="flash" aria-live="polite">
          <p className="quiet">Ở tiệm bánh mì gọi là</p>
          <h2>{current.shop}</h2>
          {open ? (
            <>
              <p className="quiet">Trong nghề gọi là</p>
              <p className="flash-tech">{current.tech}</p>
              <p>{current.text}</p>
              <a href={`#/bai/${current.lesson.id}`}>Bài: {current.lesson.title}</a>
            </>
          ) : (
            <p>Trong nghề gọi là gì, và nghĩa là sao? Nói thành lời rồi hãy lật.</p>
          )}
        </article>
        <div className="lab-buttons">
          {open ? (
            GRADES.map((g) => (
              <button
                key={g.id}
                type="button"
                className={`button${g.id === 'good' ? ' button-main' : ''}`}
                onClick={() => answer(g.id)}
              >
                {g.label} <kbd>{g.key}</kbd>
              </button>
            ))
          ) : (
            <button type="button" className="button button-main" onClick={() => setOpen(true)} autoFocus>
              Lật thẻ
            </button>
          )}
        </div>
      </div>
    );

  const learnt = Object.values(cards).filter((c) => c.box >= 3).length;
  const waiting = deck.due.length + deck.fresh.length;
  return (
    <div className="columns">
      <section className="sheet deck">
        <h2>{waiting ? `${waiting} thẻ đang chờ bạn` : 'Hôm nay hết thẻ rồi'}</h2>
        {queue && seen > 0 ? (
          <p role="status">
            Xong lượt này, {seen} lần lật. Thẻ nào nhớ rõ sẽ quay lại thưa dần, thẻ nào quên thì gặp lại sớm.
          </p>
        ) : (
          <p>Mỗi thẻ là một thuật ngữ. Nhớ được thì thẻ quay lại sau {INTERVALS.slice(1).join(', ')} ngày.</p>
        )}
        <div className="segments" role="radiogroup" aria-label="Ôn từ nào">
          <label className={scope === 'met' ? 'on' : ''}>
            <input type="radio" name="pham-vi" checked={scope === 'met'} onChange={() => setScope('met')} />
            Bài đã học
          </label>
          <label className={scope === 'all' ? 'on' : ''}>
            <input type="radio" name="pham-vi" checked={scope === 'all'} onChange={() => setScope('all')} />
            Tất cả
          </label>
        </div>
        {scope === 'met' && !met.length && <p className="quiet">Bạn chưa học bài nào nên tạm lấy từ mọi bài.</p>}
        <div className="lab-buttons">
          <button type="button" className="button button-main" disabled={!waiting} onClick={start}>
            Bắt đầu lật thẻ
          </button>
        </div>
      </section>
      <section className="sheet">
        <h2>Bộ thẻ</h2>
        <dl className="facts">
          <div>
            <dt>Tới hạn</dt>
            <dd>{deck.due.length}</dd>
          </div>
          <div>
            <dt>Mới, tối đa {NEW_PER_DAY} thẻ mỗi lượt</dt>
            <dd>{deck.fresh.length}</dd>
          </div>
          <div>
            <dt>Đã nhớ lâu</dt>
            <dd>
              {learnt}/{TERMS.length}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

const SIZES = [10, 20, 30];

function Exam() {
  const exams = useProgress((s) => s.exams);
  const [track, setTrack] = useState<TrackId | 'all'>('all');
  const [size, setSize] = useState(10);
  const [items, setItems] = useState<ExamItem[] | null>(null);
  const [picks, setPicks] = useState<(number | null)[]>([]);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(false);

  const start = () => {
    const list = buildExam(track, size, Math.random);
    setItems(list);
    setPicks(list.map(() => null));
    setAt(0);
    setDone(false);
  };
  const right = items?.filter((x, i) => picks[i] === x.q.answer).length ?? 0;
  const finish = () => {
    setDone(true);
    useProgress.getState().finishExam(right, items!.length);
    window.scrollTo(0, 0);
  };

  if (items && done) {
    const wrong = items.map((x, i) => ({ ...x, pick: picks[i] })).filter((x) => x.pick !== x.q.answer);
    const weak = [...new Set(wrong.map((x) => x.lesson))];
    return (
      <div className="sheet exam">
        <p className="headline" role="status">
          Đúng <b>{right}</b> trên {items.length} câu.{' '}
          {wrong.length === 0 ? 'Không sai câu nào.' : `Nên xem lại ${weak.length} bài bên dưới.`}
        </p>
        <div className="lab-buttons">
          <button type="button" className="button button-main" onClick={() => setItems(null)}>
            <RotateCcw size={17} aria-hidden /> Thi lượt khác
          </button>
        </div>
        {wrong.map((x) => (
          <article key={x.q.q} className="missed">
            <h2>{x.q.q}</h2>
            <p className="bad">
              <X size={17} aria-hidden /> Bạn chọn:{' '}
              {x.pick === null || x.pick === undefined ? 'bỏ trống' : x.q.options[x.pick]}
            </p>
            <p className="ok">
              <Check size={17} aria-hidden /> Đúng là: {x.q.options[x.q.answer]}
            </p>
            <p>
              {x.q.why} <a href={`#/bai/${x.lesson.id}`}>Bài: {x.lesson.title}</a>
            </p>
          </article>
        ))}
      </div>
    );
  }

  if (items) {
    const x = items[at]!;
    const left = picks.filter((p) => p === null).length;
    return (
      <div className="sheet exam">
        <p className="quiet">
          Câu {at + 1} trên {items.length}
        </p>
        <progress value={items.length - left} max={items.length} aria-label="Đã trả lời" />
        <fieldset className="ask-box">
          <legend>{x.q.q}</legend>
          {x.order.map((o) => (
            <label key={o} className="option">
              <input
                type="radio"
                name={`cau-${at}`}
                checked={picks[at] === o}
                onChange={() => setPicks(picks.map((p, i) => (i === at ? o : p)))}
              />
              <span>{x.q.options[o]}</span>
            </label>
          ))}
        </fieldset>
        <div className="lab-buttons">
          <button type="button" className="button" disabled={at === 0} onClick={() => setAt(at - 1)}>
            Câu trước
          </button>
          {at < items.length - 1 ? (
            <button type="button" className="button button-main" onClick={() => setAt(at + 1)}>
              Câu sau
            </button>
          ) : (
            <button type="button" className="button button-main" onClick={finish}>
              Nộp bài{left > 0 && ` (còn trống ${left})`}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="columns">
      <section className="sheet exam">
        <h2>Ra một đề mới</h2>
        <p>Câu hỏi lấy từ mọi bài, đảo thứ tự, chấm một lượt ở cuối.</p>
        <div className="segments" role="radiogroup" aria-label="Phần nào">
          {[{ id: 'all' as const, title: 'Tất cả' }, ...TRACKS].map((t) => (
            <label key={t.id} className={track === t.id ? 'on' : ''}>
              <input type="radio" name="phan-thi" checked={track === t.id} onChange={() => setTrack(t.id)} />
              {t.title}
            </label>
          ))}
        </div>
        <div className="segments" role="radiogroup" aria-label="Bao nhiêu câu">
          {SIZES.map((n) => (
            <label key={n} className={size === n ? 'on' : ''}>
              <input type="radio" name="so-cau" checked={size === n} onChange={() => setSize(n)} />
              {n} câu
            </label>
          ))}
        </div>
        <div className="lab-buttons">
          <button type="button" className="button button-main" onClick={start}>
            Bắt đầu thi
          </button>
        </div>
      </section>
      <section className="sheet">
        <h2>Các lần trước</h2>
        {exams.length === 0 ? (
          <p className="quiet">Chưa thi lần nào. Kết quả sẽ hiện ở đây.</p>
        ) : (
          <ul className="rows">
            {[...exams]
              .reverse()
              .slice(0, 8)
              .map((e, i) => (
                <li key={exams.length - i}>
                  <div>
                    <b>
                      {e.right}/{e.total}
                    </b>
                    <span>{new Date(e.day * 86_400_000).toLocaleDateString('vi-VN', { timeZone: 'UTC' })}</span>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Interviews() {
  return (
    <section className="sheet">
      <h2>Chọn một đề</h2>
      <p className="quiet">
        Năm đề hay gặp. Bấm giờ, nói thành lời như đang ngồi trước người phỏng vấn, rồi tự đối chiếu xem đã nhắc tới gì.
      </p>
      <ul className="rows">
        {INTERVIEWS.map((x) => (
          <li key={x.id}>
            <a href={`#/on-tap/phong-van/${x.id}`}>
              <b>{x.title}</b>
              <span>{x.steps.reduce((sum, st) => sum + st.minutes, 0)} phút</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Rehearsal({ interview }: { interview: Interview }) {
  const [running, setRunning] = useState(false);
  const [spent, setSpent] = useState(0);
  const [shown, setShown] = useState<number[]>([]);
  const [said, setSaid] = useState<string[]>([]);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSpent((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  let from = 0;
  const steps = interview.steps.map((st) => {
    const start = from;
    from += st.minutes * 60;
    return { ...st, start, end: from };
  });
  const now = steps.findIndex((st) => spent < st.end);
  const points = interview.steps.flatMap((st) => st.points);
  const brief = interview.brief ? briefById(interview.brief) : undefined;
  return (
    <div className="sheet rehearsal">
      <h2>{interview.title}</h2>
      <p className="lead">{interview.ask}</p>
      <div className="timer">
        <b role="timer">{clock(spent)}</b>
        <span className="quiet">
          {now >= 0 ? `trên ${from / 60} phút, lúc này nên ở phần: ${steps[now]!.title.toLowerCase()}` : 'đã hết giờ'}
        </span>
        <button type="button" className="button" onClick={() => setRunning(!running)}>
          {running ? 'Tạm dừng' : spent ? 'Nói tiếp' : 'Bấm giờ'}
        </button>
      </div>
      <ol className="steps">
        {steps.map((st, i) => {
          const open = shown.includes(i);
          return (
            <li key={st.title} className={running && i === now ? 'is-now' : ''}>
              <h3>
                {st.title} <span className="quiet">{st.minutes} phút</span>
              </h3>
              {open ? (
                <ul>
                  {st.points.map((p) => (
                    <li key={p}>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={said.includes(p)}
                          onChange={(e) => setSaid(e.target.checked ? [...said, p] : said.filter((x) => x !== p))}
                        />
                        <span>{p}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <button type="button" className="link-button" onClick={() => setShown([...shown, i])}>
                  Nói xong phần này, cho xem gợi ý
                </button>
              )}
            </li>
          );
        })}
      </ol>
      {shown.length > 0 && (
        <p className="headline" role="status">
          Bạn đã nhắc tới {said.length} trên {points.length} ý.
        </p>
      )}
      <p className="quiet">
        Đây là danh sách ý thường được hỏi, không phải đáp án duy nhất. Học thêm:{' '}
        {interview.lessons.map((id, i) => {
          const l = lessonById(id)!;
          return (
            <span key={id}>
              {i > 0 && ', '}
              <a href={`#/bai/${id}`}>{l.title}</a>
            </span>
          );
        })}
        .
      </p>
      {brief && (
        <a className="button" href={`#/xuong/${brief.id}`}>
          Dựng thử trong xưởng: {brief.title} <ArrowRight size={16} aria-hidden />
        </a>
      )}
    </div>
  );
}
