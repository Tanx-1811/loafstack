import { BookOpen, Layers, NotebookPen, Palette as Paint, Search, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { lessonById } from '../lessons/index.ts';
import { COMMAND, isApp } from '../lib/native.ts';
import { useProgress } from '../state/progress.ts';
import { useView } from '../state/view.ts';
import { About } from './About.tsx';
import { Glossary } from './Glossary.tsx';
import { Guard } from './Guard.tsx';
import { Home } from './Home.tsx';
import { Page } from './bits.tsx';
import { useDark, useLook, useRoute } from './hooks.ts';
import { LessonPage } from './LessonPage.tsx';
import { Mark } from './Logo.tsx';
import { NightPage } from './NightPage.tsx';
import { Notebook } from './Notebook.tsx';
import { Palette, Shortcuts } from './Palette.tsx';
import { PracticePage } from './Practice.tsx';
import { ReviewPage } from './ReviewPage.tsx';
import { Settings, stepText, TEXT } from './Settings.tsx';
import { StreetPage } from './StreetPage.tsx';
import { WorkshopPage } from './WorkshopPage.tsx';

/** Four places, so that they all fit under a thumb on a phone. */
const LINKS = [
  { to: '#/', label: 'Bài học', icon: BookOpen, pages: ['', 'bai'] },
  { to: '#/thuc-hanh', label: 'Thực hành', icon: Wrench, pages: ['thuc-hanh', 'pho', 'xuong', 'ca-truc'] },
  { to: '#/on-tap', label: 'Ôn tập', icon: Layers, pages: ['on-tap', 'tu-dien'] },
  { to: '#/so-tay', label: 'Sổ tay', icon: NotebookPen, pages: ['so-tay'] },
];

const TITLES: Record<string, string> = {
  'thuc-hanh': 'Thực hành',
  pho: 'Phố của bạn',
  xuong: 'Xưởng',
  'ca-truc': 'Ca trực đêm',
  'on-tap': 'Ôn tập',
  'tu-dien': 'Từ điển',
  'so-tay': 'Sổ tay',
  'gioi-thieu': 'Giới thiệu',
};

type Dialog = 'find' | 'keys' | 'settings' | null;

export function App() {
  const { path, query } = useRoute();
  const [page = '', id = ''] = path;
  const dark = useDark();
  const lesson = page === 'bai' ? lessonById(id) : undefined;

  useLook(dark);

  const title = lesson
    ? `${lesson.title} (${lesson.topic})`
    : (TITLES[page] ?? 'Học System Design qua một xe bánh mì 3D');
  useEffect(() => {
    document.title = `${title} | Loafstack`;
    window.scrollTo(0, 0);
  }, [title]);

  const text = useProgress((s) => s.text);
  useEffect(() => {
    document.documentElement.style.fontSize = text === 'normal' ? '' : `${TEXT[text]}%`;
  }, [text]);

  const [dialog, setDialog] = useState<Dialog>(null);
  useEffect(() => {
    // Sent by the menu bar of the Mac app.
    const on = (e: Event) => {
      const what = (e as CustomEvent<string>).detail;
      const { text: now, set } = useProgress.getState();
      if (what === 'find' || what === 'settings') setDialog(what);
      else if (what === 'wide') useView.getState().toggleWide();
      else if (what === 'bigger') set({ text: stepText(now, 1) });
      else if (what === 'smaller') set({ text: stepText(now, -1) });
    };
    window.addEventListener('loafstack-menu', on);
    return () => window.removeEventListener('loafstack-menu', on);
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDialog('find');
      } else if (isApp() && (e.metaKey || e.ctrlKey) && LINKS[Number(e.key) - 1]) {
        // A browser keeps these keys for its own tabs.
        e.preventDefault();
        window.location.hash = LINKS[Number(e.key) - 1]!.to;
      } else if (e.key === '?' && !typing) setDialog('keys');
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  return (
    <>
      <a
        className="skip"
        href="#noi-dung"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('noi-dung')?.focus();
        }}
      >
        Tới nội dung chính
      </a>
      <Header page={page} onOpen={setDialog} />
      <Palette open={dialog === 'find'} onClose={() => setDialog(null)} onSettings={() => setDialog('settings')} />
      <Shortcuts open={dialog === 'keys'} onClose={() => setDialog(null)} />
      <Settings open={dialog === 'settings'} onClose={() => setDialog(null)} onKeys={() => setDialog('keys')} />
      <main id="noi-dung" tabIndex={-1}>
        <Guard key={path.join('/')}>
          {lesson ? (
            <LessonPage key={lesson.id} lesson={lesson} query={query} />
          ) : page === 'thuc-hanh' ? (
            <PracticePage />
          ) : page === 'pho' ? (
            <StreetPage query={query} />
          ) : page === 'xuong' ? (
            <WorkshopPage id={id} query={query} />
          ) : page === 'ca-truc' ? (
            <NightPage id={id} />
          ) : page === 'on-tap' ? (
            <ReviewPage part={id} id={path[2]} />
          ) : page === 'tu-dien' ? (
            <Glossary />
          ) : page === 'so-tay' ? (
            <Notebook />
          ) : page === 'gioi-thieu' ? (
            <About />
          ) : page === 'bai' ? (
            <Missing />
          ) : (
            <Home />
          )}
        </Guard>
      </main>
    </>
  );
}

function Header({ page, onOpen }: { page: string; onOpen: (d: Dialog) => void }) {
  return (
    <header className="header">
      <a className="brand" href="#/" aria-label="Loafstack, về trang chủ">
        <Mark size={28} />
        <span>Loafstack</span>
      </a>
      <nav className="nav" aria-label="Chính">
        {LINKS.map(({ to, label, icon: Icon, pages }) => (
          <a key={to} href={to} aria-current={pages.includes(page) ? 'page' : undefined}>
            <Icon size={21} aria-hidden /> {label}
          </a>
        ))}
      </nav>
      <div className="header-tools">
        <button type="button" className="find" onClick={() => onOpen('find')}>
          <Search size={18} aria-hidden /> <span>Tìm bài, thuật ngữ</span> <kbd aria-hidden>{COMMAND} K</kbd>
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => onOpen('settings')}
          aria-label="Tuỳ chọn"
          title="Tuỳ chọn"
        >
          <Paint size={21} />
        </button>
      </div>
    </header>
  );
}

function Missing() {
  return (
    <Page title="Không có bài này" lead="Đường dẫn có thể đã cũ hoặc gõ nhầm.">
      <a className="button button-main" href="#/">
        <BookOpen size={17} aria-hidden /> Xem các bài đang có
      </a>
    </Page>
  );
}
