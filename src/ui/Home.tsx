import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { lessonById, LESSONS, lessonsOf, TRACKS } from '../lessons/index.ts';
import { GROWTH, LEVELS, street } from '../lessons/street.ts';
import type { Lesson, Track } from '../lessons/types.ts';
import { lessonStatus, nextLesson, useProgress } from '../state/progress.ts';
import { Session } from '../state/session.ts';
import { useCalm } from './hooks.ts';
import { PlayStage } from './PlayStage.tsx';

const STEP_EVERY = 5200;

export function Home() {
  return (
    <>
      <Hero />
      <Menu />
      <More />
      <How />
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

function Menu() {
  const [system, ...others] = TRACKS as [Track, ...Track[]];
  return (
    <section className="menu" aria-labelledby="menu-title">
      <div className="menu-inner">
        <h2 id="menu-title">Thực đơn hôm nay: {LESSONS.length} món</h2>
        <div className="menu-cols">
          <Board track={system} />
          <div>
            {others.map((t) => (
              <Board key={t.id} track={t} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Board({ track }: { track: Track }) {
  const lessons = useMemo(() => lessonsOf(track.id), [track.id]);
  return (
    <div className="board">
      <h3>{track.title}</h3>
      <p>{track.blurb}</p>
      <ul>
        {lessons.map((l) => (
          <Dish key={l.id} lesson={l} />
        ))}
      </ul>
    </div>
  );
}

function Dish({ lesson }: { lesson: Lesson }) {
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const st = lessonStatus(lesson, { missions, answers, notes });
  return (
    <li>
      <a href={`#/bai/${lesson.id}`} className="dish">
        <span className="dish-name">{lesson.title}</span>
        <span className="dish-dots" aria-hidden />
        <span className="dish-side">
          {st.status === 'done' ? (
            <>
              <Check size={16} aria-hidden /> xong
            </>
          ) : st.status === 'started' ? (
            `${st.missions}/${lesson.missions.length} nhiệm vụ`
          ) : lesson.scale ? (
            `${lesson.scale} khách`
          ) : (
            `${lesson.minutes} phút`
          )}
        </span>
        <span className="dish-topic">{lesson.topic}</span>
      </a>
    </li>
  );
}

const MORE = [
  {
    to: '#/xuong',
    img: 'cards/xuong.webp',
    title: 'Xưởng',
    text: 'Tự đặt từng món, tự nối đường. Thử tải tới khi gãy, phá từng chỗ, giải bảy đề có chấm điểm.',
  },
  {
    to: '#/ca-truc',
    img: 'cards/ca-truc.webp',
    title: 'Ca trực đêm',
    text: 'Chín đêm sự cố. Bạn chỉ nghe khách kêu gì, còn nguyên nhân phải tự tìm.',
  },
  {
    to: '#/on-tap',
    img: 'cards/on-tap.webp',
    title: 'Ôn tập',
    text: 'Thẻ nhớ tự hẹn ngày quay lại, bài thi trộn câu hỏi, và năm đề phỏng vấn có bấm giờ.',
  },
];

function More() {
  return (
    <section className="more" aria-labelledby="more-title">
      <h2 id="more-title">Học xong thì đem ra dùng</h2>
      <ul>
        {MORE.map((m) => (
          <li key={m.to}>
            <img src={m.img} alt="" width={640} height={400} loading="lazy" />
            <h3>
              <a href={m.to}>{m.title}</a>
            </h3>
            <p>{m.text}</p>
          </li>
        ))}
      </ul>
    </section>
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
