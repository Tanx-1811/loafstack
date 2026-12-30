import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { neighbours } from '../lessons/index.ts';
import type { Lesson } from '../lessons/types.ts';
import { lessonStatus, useProgress } from '../state/progress.ts';
import { Lab } from './labs.tsx';
import { Missions } from './Missions.tsx';
import { PlayPanel } from './PlayPanel.tsx';
import { PlayStage } from './PlayStage.tsx';
import { Rich } from './Rich.tsx';
import { Teach } from './Teach.tsx';
import { usePlay } from './usePlay.ts';
import { Split } from './Split.tsx';

const TABS = [
  { id: 'chuyen', label: 'Chuyện' },
  { id: 'nghich', label: 'Nghịch' },
  { id: 'ten', label: 'Gọi tên' },
  { id: 'giang', label: 'Giảng lại' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export function LessonPage({ lesson, query }: { lesson: Lesson; query: URLSearchParams }) {
  const { session, toast } = usePlay(lesson, query);
  // A shared configuration is meant to be played with, so open that tab.
  const [tab, setTab] = useState<TabId>(query.size ? 'nghich' : 'chuyen');
  const body = useRef<HTMLDivElement>(null);
  const missions = useProgress((s) => s.missions);
  const answers = useProgress((s) => s.answers);
  const notes = useProgress((s) => s.notes);
  const st = lessonStatus(lesson, { missions, answers, notes });
  const { prev, next } = neighbours(lesson.id);

  const open = (id: TabId) => {
    setTab(id);
    body.current?.scrollTo({ top: 0 });
  };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (window.innerWidth < 1000) document.querySelector('.tabs')?.scrollIntoView({ block: 'nearest' });
  }, [tab]);

  const steps: Partial<Record<TabId, [have: number, all: number]>> = {
    nghich: [st.missions, lesson.missions.length],
    giang: [st.right, lesson.quiz.length],
  };

  return (
    <Split stage={<PlayStage session={session} toast={toast} />}>
      <div className="lesson-head">
        <h1>{lesson.title}</h1>
        <p>
          {lesson.topic}
          {lesson.scale && <span className="scale">{lesson.scale} khách/ngày</span>}
        </p>
      </div>
      <div className="tabs" role="tablist" aria-label="Các bước của bài">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="buoc"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => open(t.id)}
            onKeyDown={(e) => {
              const i = TABS.findIndex((x) => x.id === tab);
              const to =
                e.key === 'ArrowRight'
                  ? TABS[(i + 1) % TABS.length]
                  : e.key === 'ArrowLeft'
                    ? TABS[(i + TABS.length - 1) % TABS.length]
                    : undefined;
              if (!to) return;
              open(to.id);
              document.getElementById(`tab-${to.id}`)?.focus();
            }}
          >
            {t.label}
            <Step count={steps[t.id]} />
          </button>
        ))}
      </div>
      <div className="panel-body" id="buoc" role="tabpanel" aria-labelledby={`tab-${tab}`} ref={body} tabIndex={0}>
        {tab === 'chuyen' && <Story lesson={lesson} onNext={() => open('nghich')} />}
        {tab === 'nghich' && (
          <>
            <Missions session={session} />
            <PlayPanel session={session} path={`bai/${lesson.id}`} />
            <button type="button" className="button button-main button-wide" onClick={() => open('ten')}>
              Thứ này trong nghề gọi là gì? <ArrowRight size={17} aria-hidden />
            </button>
          </>
        )}
        {tab === 'ten' && <Names lesson={lesson} onNext={() => open('giang')} />}
        {tab === 'giang' && <Teach lesson={lesson} />}
      </div>
      <nav className="lesson-nav" aria-label="Bài trước và bài sau">
        {prev ? (
          <a href={`#/bai/${prev.id}`} title={prev.title}>
            <ArrowLeft size={16} aria-hidden /> <span>{prev.title}</span>
          </a>
        ) : (
          <span />
        )}
        {next ? (
          <a href={`#/bai/${next.id}`} title={next.title}>
            <span>{next.title}</span> <ArrowRight size={16} aria-hidden />
          </a>
        ) : (
          <a href="#/pho">
            <span>Phố của bạn</span> <ArrowRight size={16} aria-hidden />
          </a>
        )}
      </nav>
    </Split>
  );
}

function Step({ count }: { count?: [have: number, all: number] }) {
  if (!count || !count[0]) return null;
  const [have, all] = count;
  if (have === all) return <Check size={14} strokeWidth={3} aria-label="đã xong" />;
  return (
    <small>
      {have}/{all}
    </small>
  );
}

function Story({ lesson, onNext }: { lesson: Lesson; onNext: () => void }) {
  return (
    <div className="story">
      {lesson.story.map((p) => (
        <p key={p}>
          <Rich text={p} />
        </p>
      ))}
      <p className="question">{lesson.question}</p>
      <button type="button" className="button button-main button-wide" onClick={onNext}>
        Nghịch thử <ArrowRight size={17} aria-hidden />
      </button>
    </div>
  );
}

function Names({ lesson, onNext }: { lesson: Lesson; onNext: () => void }) {
  return (
    <div className="names">
      <dl className="terms">
        {lesson.terms.map((t) => (
          <div key={t.tech}>
            <dt>
              <b>{t.tech}</b> <span>{t.shop}</span>
            </dt>
            <dd>{t.text}</dd>
          </div>
        ))}
      </dl>
      <h2>Được gì, mất gì</h2>
      <ul className="plain">
        {lesson.tradeoffs.map((t) => (
          <li key={t}>
            <Rich text={t} />
          </li>
        ))}
      </ul>
      <h2>Dễ hiểu sai</h2>
      <div className="myth">
        <p>
          <b>Nhiều người nghĩ:</b> {lesson.myth.wrong}
        </p>
        <p>
          <b>Thật ra:</b> {lesson.myth.right}
        </p>
      </div>
      {lesson.code && (
        <>
          <h2>{lesson.code.title}</h2>
          <pre className="code" tabIndex={0}>
            <code>{lesson.code.text}</code>
          </pre>
        </>
      )}
      {lesson.lab && <Lab id={lesson.lab} />}
      <button type="button" className="button button-main button-wide" onClick={onNext}>
        Tới lượt bạn giảng lại <ArrowRight size={17} aria-hidden />
      </button>
    </div>
  );
}
