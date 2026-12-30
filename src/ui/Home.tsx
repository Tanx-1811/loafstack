import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { lessonById, LESSONS, lessonsOf, TRACKS } from '../lessons/index.ts';
import { GROWTH, LEVELS, street } from '../lessons/street.ts';
import type { Lesson, Track } from '../lessons/types.ts';
import { NIGHTS } from '../oncall/nights.ts';
import { dayNumber, deckOf, metTerms } from '../review/cards.ts';
import { lessonStatus, nextLesson, streakOf, useProgress, weekOf } from '../state/progress.ts';
import { Session } from '../state/session.ts';
import { BRIEFS } from '../workshop/briefs.ts';
import { useCalm } from './hooks.ts';
import { PlayStage } from './PlayStage.tsx';
import { Meter, PracticeCards } from './Practice.tsx';

const STEP_EVERY = 5200;

export function Home() {
  const started = useProgress((s) => s.days.length > 0 || Object.keys(s.missions).length > 0);
  return (
    <>
      {started ? <Today /> : <Hero />}
      <Courses />
      <section className="more" aria-labelledby="more-title">
        <h2 id="more-title">Học xong thì đem ra dùng</h2>
        <PracticeCards level={3} />
      </section>
      {!started && <How />}
      <footer className="footer">
        <p>
          Loafstack chạy hoàn toàn trên máy bạn. Không tài khoản, không theo dõi, tiến độ và ghi chép không gửi đi đâu.
        </p>
        <p>
          Các con số trong mô phỏng được thu nhỏ để dễ nhìn. Chúng cho thấy quy luật, không thay cho việc đo trên hệ
          thống thật.
        </p>
      </footer>
    </>
  );
}

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** For someone who has been here before: where they were, and what is worth doing now. */
function Today() {
  const s = useProgress();
  const lesson = nextLesson(s);
  const st = lessonStatus(lesson, s);
  const { due, fresh } = deckOf(s.cards, dayNumber(), metTerms(s));
  const cards = due.length + fresh.length;
  const brief = BRIEFS.find((b) => !s.missions.xuong?.includes(b.id));
  const night = NIGHTS.findIndex((n) => !s.nights[n.id]);
  const streak = streakOf(s.days);
  const all = LESSONS.every((l) => lessonStatus(l, s).status === 'done');
  return (
    <section className="today">
      <div className="today-lesson">
        <p className="quiet">
          {all ? 'Bạn đã học hết, ôn lại từ đầu' : st.status === 'started' ? 'Đang học dở' : 'Bài tiếp theo'}
        </p>
        <h1>{lesson.title}</h1>
        <p className="lead">{lesson.topic}</p>
        <div className="today-meters">
          <Meter
            have={st.missions}
            all={lesson.missions.length}
            label={`${st.missions}/${lesson.missions.length} nhiệm vụ`}
          />
          <Meter have={st.right} all={lesson.quiz.length} label={`${st.right}/${lesson.quiz.length} câu hỏi`} />
        </div>
        <a className="button button-main" href={`#/bai/${lesson.id}`}>
          {st.status === 'started' ? 'Học tiếp' : 'Vào bài'} <ArrowRight size={18} aria-hidden />
        </a>
      </div>
      <div className="today-side">
        <h2>Hôm nay</h2>
        <ul className="todo">
          <li>
            <a href="#/on-tap">
              <b>Thẻ nhớ</b>
              <span>{cards ? `${cards} thẻ đang chờ` : 'hết thẻ rồi'}</span>
            </a>
          </li>
          <li>
            <a href={brief ? `#/xuong/${brief.id}` : '#/xuong'}>
              <b>Xưởng</b>
              <span>{brief ? brief.title : 'đã giải hết đề'}</span>
            </a>
          </li>
          <li>
            <a href={night >= 0 ? `#/ca-truc/${NIGHTS[night]!.id}` : '#/ca-truc'}>
              <b>Ca trực</b>
              <span>{night >= 0 ? `Đêm ${night + 1}` : 'đã trực hết'}</span>
            </a>
          </li>
        </ul>
        <div className="week">
          <ol aria-label="Bảy ngày gần nhất">
            {weekOf(s.days).map((d) => (
              <li key={d.day} className={d.done ? 'is-done' : ''}>
                <span>{WEEKDAY[(d.day + 4) % 7]}</span>
                {d.done ? <Check size={15} strokeWidth={3} aria-label="có học" /> : <i aria-label="chưa học" />}
              </li>
            ))}
          </ol>
          <p>
            {streak > 1 ? `${streak} ngày liền` : streak === 1 ? 'Ngày đầu của chuỗi mới' : 'Học một chút để nối chuỗi'}
          </p>
        </div>
      </div>
    </section>
  );
}

function Hero() {
  const calm = useCalm();
  const [level, setLevel] = useState(calm ? LEVELS.length - 1 : 0);
  const [auto, setAuto] = useState(!calm);
  const [session] = useState(() => {
    const s = new Session({ ...street, missions: [] }, { params: GROWTH[level]!.params });
    s.sim.advance(6);
    return s;
  });
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const next = nextLesson({ missions, answers, notes });
  const fresh = Object.keys(missions).length === 0 && Object.keys(answers).length === 0;
  const ref = useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(true);

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry!.isIntersecting), { threshold: 0.05 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => session.set(GROWTH[level]!.params), [session, level]);

  // The street grows by itself until someone takes the slider, then never again.
  useEffect(() => {
    if (!auto || !onScreen || level >= LEVELS.length - 1) return;
    const id = window.setTimeout(() => setLevel((l) => l + 1), STEP_EVERY);
    return () => window.clearTimeout(id);
  }, [auto, onScreen, level]);

  const stop = GROWTH[level]!;
  const lesson = lessonById(stop.lesson)!;
  return (
    <section className="split hero" ref={ref}>
      <div className="panel hero-panel">
        <h1>Một xe bánh mì phục vụ 100 triệu khách thì phải đổi những gì?</h1>
        <p className="lead">
          Kéo thanh bên dưới. Mỗi thứ mọc thêm trên phố là một bài học về System Design, CI/CD hoặc bảo mật API, và bạn
          được tự tay vận hành nó.
        </p>
        <div className="grow">
          <label htmlFor="muc-khach">Khách mỗi ngày</label>
          <output htmlFor="muc-khach">{LEVELS[level]!.label}</output>
          <input
            id="muc-khach"
            type="range"
            min={0}
            max={LEVELS.length - 1}
            step={1}
            value={level}
            aria-valuetext={`${LEVELS[level]!.label} khách mỗi ngày`}
            style={{ '--fill': `${(level / (LEVELS.length - 1)) * 100}%` } as React.CSSProperties}
            onPointerDown={() => setAuto(false)}
            onChange={(e) => {
              setAuto(false);
              setLevel(Number(e.target.value));
            }}
          />
          <p className="grow-what">
            <strong>{stop.what}</strong> {stop.why} <a href={`#/bai/${lesson.id}`}>Bài: {lesson.title}</a>
          </p>
        </div>
        <div className="hero-actions">
          <a className="button button-main" href={`#/bai/${next.id}`}>
            {fresh ? 'Học bài đầu tiên' : `Học tiếp: ${next.title}`} <ArrowRight size={18} aria-hidden />
          </a>
          <a className="button" href="#/pho">
            Tự xây phố
          </a>
        </div>
      </div>
      <PlayStage session={session} bare interactive={false} active={onScreen} />
    </section>
  );
}

function Courses() {
  const [system, ...others] = TRACKS as [Track, ...Track[]];
  return (
    <section className="courses" aria-labelledby="courses-title">
      <h2 id="courses-title">{LESSONS.length} bài học</h2>
      <div className="courses-cols">
        <Course track={system} />
        <div>
          {others.map((t) => (
            <Course key={t.id} track={t} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Course({ track }: { track: Track }) {
  const lessons = useMemo(() => lessonsOf(track.id), [track.id]);
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const done = lessons.filter((l) => lessonStatus(l, { missions, answers, notes }).status === 'done').length;
  return (
    <div className="course">
      <h3>{track.title}</h3>
      <p>{track.blurb}</p>
      <Meter have={done} all={lessons.length} label={`${done}/${lessons.length} bài`} />
      <ol>
        {lessons.map((l, i) => (
          <Row key={l.id} lesson={l} no={i + 1} status={lessonStatus(l, { missions, answers, notes })} />
        ))}
      </ol>
    </div>
  );
}

function Row({ lesson, no, status: st }: { lesson: Lesson; no: number; status: ReturnType<typeof lessonStatus> }) {
  return (
    <li>
      <a href={`#/bai/${lesson.id}`} className={`course-row is-${st.status}`}>
        <span className="course-no">
          {st.status === 'done' ? <Check size={17} strokeWidth={3} aria-label="đã xong" /> : no}
        </span>
        <span className="course-name">
          <b>{lesson.title}</b>
          <span>{lesson.topic}</span>
        </span>
        <span className="course-side">
          {st.status === 'started'
            ? `${st.missions}/${lesson.missions.length} nhiệm vụ`
            : lesson.scale
              ? `${lesson.scale} khách`
              : `${lesson.minutes} phút`}
        </span>
      </a>
    </li>
  );
}

const STEPS = [
  { name: 'Nghe chuyện', text: 'Tiệm gặp rắc rối gì. Không một từ chuyên môn.' },
  { name: 'Nghịch', text: 'Vặn từng nút, đánh sập từng xe, xem hàng người phản ứng ra sao.' },
  { name: 'Gọi đúng tên', text: 'Thứ bạn vừa nghịch trong nghề gọi là gì, viết bằng mã ra sao.' },
  { name: 'Giảng lại', text: 'Viết lại cho một đứa trẻ hiểu. Chỗ nào viết không ra là chỗ chưa hiểu.' },
];

function How() {
  return (
    <section className="how" aria-labelledby="how-title">
      <h2 id="how-title">Mỗi bài đi bốn bước, theo cách học của Richard Feynman</h2>
      <ol>
        {STEPS.map((s) => (
          <li key={s.name}>
            <h3>{s.name}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
