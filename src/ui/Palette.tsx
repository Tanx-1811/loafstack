import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GLOSSARY, LESSONS } from '../lessons/index.ts';
import { COMMAND } from '../lib/native.ts';
import { plain } from '../lib/text.ts';
import { NIGHTS } from '../oncall/nights.ts';
import { INTERVIEWS } from '../review/interviews.ts';
import { PRESETS } from '../state/look.ts';
import { useProgress, type Theme } from '../state/progress.ts';
import { BRIEFS } from '../workshop/briefs.ts';

interface Item {
  title: string;
  kind: string;
  /** Where it leads; for something to do rather than a place, a name for it. */
  to: string;
  text: string;
  run?: () => void;
}

const item = (kind: string, title: string, to: string, more = '', run?: () => void): Item => ({
  kind,
  title,
  to,
  text: ` ${plain(`${title} ${more}`)}`,
  run,
});
const theme = (title: string, id: Theme) =>
  item('Màu sắc', title, `theme-${id}`, 'giao dien theme mau', () => useProgress.getState().set({ theme: id }));

const ITEMS: Item[] = [
  item('Trang', 'Trang chủ', '#/', 'home bai hoc'),
  item('Trang', 'Thực hành', '#/thuc-hanh', 'practice'),
  item('Trang', 'Phố của bạn', '#/pho'),
  item('Trang', 'Xưởng', '#/xuong', 'workshop thiet ke'),
  item('Trang', 'Ca trực đêm', '#/ca-truc', 'on call incident su co'),
  item('Trang', 'Thẻ nhớ', '#/on-tap', 'flashcard on tap'),
  item('Trang', 'Bài thi', '#/on-tap/thi', 'exam on tap'),
  item('Trang', 'Phỏng vấn thử', '#/on-tap/phong-van', 'interview'),
  item('Trang', 'Từ điển', '#/tu-dien', 'glossary'),
  item('Trang', 'Sổ tay', '#/so-tay', 'sao luu tien do backup'),
  item('Trang', 'Giới thiệu', '#/gioi-thieu', 'about giay phep license ma nguon bao loi phien ban rieng tu'),
  item('Trang', 'Tuỳ chọn', 'settings', 'cai dat mau sac giao dien co chu settings'),
  ...LESSONS.map((l) => item('Bài học', l.title, `#/bai/${l.id}`, l.topic)),
  ...GLOSSARY.map((g) => item('Thuật ngữ', g.tech, `#/bai/${g.lesson.id}`, g.shop)),
  ...BRIEFS.map((b) => item('Đề trong xưởng', b.title, `#/xuong/${b.id}`)),
  ...INTERVIEWS.map((x) => item('Phỏng vấn', x.title, `#/on-tap/phong-van/${x.id}`)),
  theme('Chuyển sang nền tối', 'dark'),
  theme('Chuyển sang nền sáng', 'light'),
  ...PRESETS.map((p) =>
    item('Màu sắc', `Bộ màu ${p.label}`, `look-${p.id}`, 'giao dien theme', () => {
      const { look, set } = useProgress.getState();
      set({ look: { ...look, ...p.look } });
    }),
  ),
  // Titles would give the cause away.
  ...NIGHTS.map((n, i) => item('Ca trực', `Đêm ${i + 1}`, `#/ca-truc/${n.id}`)),
];

/** Every word has to match; matches at the start of a word, then of the title, come first. */
export function find(query: string, items: Item[] = ITEMS, limit = 9): Item[] {
  const words = plain(query).split(' ').filter(Boolean);
  if (!words.length) return items.slice(0, limit);
  return items
    .map((x, i) => {
      let score = 0;
      for (const w of words) {
        if (x.text.includes(` ${w}`)) score += 2;
        else if (x.text.includes(w)) score += 1;
        else return null;
      }
      if (x.text.startsWith(` ${words.join(' ')}`)) score += 5;
      return { x, i, score };
    })
    .filter((r) => r !== null)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((r) => r.x);
}

export function Palette({ open, onClose, onSettings }: { open: boolean; onClose: () => void; onSettings: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const list = useMemo(() => find(query), [query]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      setQuery('');
      setAt(0);
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open]);

  const go = (x: Item | undefined) => {
    if (!x) return;
    if (x.to === 'settings') return onSettings();
    if (x.run) x.run();
    else window.location.hash = x.to;
    onClose();
  };
  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label="Tìm nhanh"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <label className="search">
        <Search size={18} aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="tim-ket-qua"
          aria-activedescendant={list[at] ? `kq-${at}` : undefined}
          aria-label="Tìm bài học, thuật ngữ, đề, bộ màu"
          placeholder="Tìm bài học, thuật ngữ, đề, bộ màu…"
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setAt(Math.min(list.length - 1, at + 1));
            else if (e.key === 'ArrowUp') setAt(Math.max(0, at - 1));
            else if (e.key === 'Enter') go(list[at]);
            else return;
            e.preventDefault();
          }}
        />
      </label>
      <ul id="tim-ket-qua" role="listbox" aria-label="Kết quả">
        {list.map((x, i) => (
          <li
            key={`${x.kind}${x.to}${x.title}`}
            id={`kq-${i}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setAt(i)}
            onClick={() => go(x)}
          >
            <b>{x.title}</b> <span>{x.kind}</span>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="quiet">Không thấy gì. Thử gõ ngắn hơn, không dấu cũng được.</p>}
    </dialog>
  );
}

const KEYS: [string, string][] = [
  [`${COMMAND} K`, 'Tìm nhanh'],
  ['?', 'Mở bảng này'],
  ['Phím cách', 'Tạm dừng, chạy tiếp'],
  ['R', 'Chạy lại từ đầu'],
  ['C', 'Đưa góc nhìn về ban đầu'],
  ['I', 'Soi: hành trình, nhật ký, biểu đồ'],
  ['F', 'Chỉ xem cảnh phố, giấu bảng bên cạnh'],
  ['Mũi tên', 'Dời món đang chọn trong xưởng'],
  ['Delete', 'Bỏ món đang chọn trong xưởng'],
  [`${COMMAND} Z`, 'Hoàn tác trong xưởng'],
  ['1, 2, 3', 'Chấm thẻ nhớ'],
];

export function Shortcuts({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="keys"
      aria-labelledby="phim-tat"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <h2 id="phim-tat">Phím tắt</h2>
      <dl>
        {KEYS.map(([key, what]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="button button-main" onClick={onClose}>
        Đóng
      </button>
    </dialog>
  );
}
