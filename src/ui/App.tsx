import { BookOpen, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { lessonById } from '../lessons/index.ts';
import { useProgress } from '../state/progress.ts';
import { Glossary } from './Glossary.tsx';
import { Guard } from './Guard.tsx';
import { Home } from './Home.tsx';
import { useDark, useRoute } from './hooks.ts';
import { LessonPage } from './LessonPage.tsx';
import { Mark } from './Logo.tsx';
import { NightPage } from './NightPage.tsx';
import { Notebook } from './Notebook.tsx';
import { Palette, Shortcuts } from './Palette.tsx';
import { ReviewPage } from './ReviewPage.tsx';
import { StreetPage } from './StreetPage.tsx';
import { WorkshopPage } from './WorkshopPage.tsx';

const LINKS = [
  { to: '#/', page: '', label: 'Bài học' },
  { to: '#/pho', page: 'pho', label: 'Phố của bạn' },
  { to: '#/xuong', page: 'xuong', label: 'Xưởng' },
  { to: '#/ca-truc', page: 'ca-truc', label: 'Ca trực' },
  { to: '#/on-tap', page: 'on-tap', label: 'Ôn tập' },
  { to: '#/tu-dien', page: 'tu-dien', label: 'Từ điển' },
  { to: '#/so-tay', page: 'so-tay', label: 'Sổ tay' },
];

export function App() {
  const { path, query } = useRoute();
  const [page = '', id = ''] = path;
  const dark = useDark();
  const lesson = page === 'bai' ? lessonById(id) : undefined;

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  const title = lesson
    ? `${lesson.title} (${lesson.topic})`
    : (LINKS.find((l) => l.page && l.page === page)?.label ?? 'Học System Design qua một xe bánh mì 3D');
  useEffect(() => {
    document.title = `${title} | Loafstack`;
    window.scrollTo(0, 0);
  }, [title]);

  const [dialog, setDialog] = useState<'find' | 'keys' | null>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select, dialog');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDialog('find');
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
      <Header page={page === 'bai' ? '' : page} onFind={() => setDialog('find')} />
      <Palette open={dialog === 'find'} onClose={() => setDialog(null)} />
      <Shortcuts open={dialog === 'keys'} onClose={() => setDialog(null)} />
      <main id="noi-dung" tabIndex={-1}>
        <Guard key={path.join('/')}>
          {lesson ? (
            <LessonPage key={lesson.id} lesson={lesson} query={query} />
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

function Header({ page, onFind }: { page: string; onFind: () => void }) {
  const [open, setOpen] = useState(false);
  const names = useProgress((s) => s.names);
  const setNames = useProgress((s) => s.setNames);
  const setTheme = useProgress((s) => s.setTheme);
  const dark = useDark();
  return (
    <header className="header">
      <a className="brand" href="#/" aria-label="Loafstack, về trang chủ">
        <Mark size={28} />
        <span>Loafstack</span>
      </a>
      <nav className={open ? 'nav is-open' : 'nav'} aria-label="Chính">
        {LINKS.map((l) => (
          <a key={l.to} href={l.to} aria-current={l.page === page ? 'page' : undefined} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
      </nav>
      <div className="header-tools">
        <div className="segments segments-small" role="radiogroup" aria-label="Cách gọi tên">
          <label className={names === 'shop' ? 'on' : ''} title="Gọi tên theo câu chuyện tiệm bánh mì">
            <input type="radio" name="names" checked={names === 'shop'} onChange={() => setNames('shop')} />
            Tiệm
          </label>
          <label className={names === 'tech' ? 'on' : ''} title="Gọi tên theo thuật ngữ kỹ thuật">
            <input type="radio" name="names" checked={names === 'tech'} onChange={() => setNames('tech')} />
            Kỹ thuật
          </label>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onFind}
          aria-label="Tìm nhanh"
          title="Tìm nhanh (Ctrl K)"
        >
          <Search size={19} />
        </button>
        <button
          type="button"
          className="icon-button"
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          aria-label={dark ? 'Chuyển sang ban ngày' : 'Chuyển sang ban đêm'}
          title={dark ? 'Ban ngày' : 'Ban đêm'}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <button
          type="button"
          className="icon-button nav-toggle"
          aria-expanded={open}
          aria-label="Mở danh mục"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </header>
  );
}

function Missing() {
  return (
    <div className="page">
      <h1>Không có bài này</h1>
      <p>Đường dẫn có thể đã cũ hoặc gõ nhầm.</p>
      <a className="button button-main" href="#/">
        <BookOpen size={17} aria-hidden /> Xem các bài đang có
      </a>
    </div>
  );
}
