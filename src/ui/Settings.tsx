import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useProgress, type Quality, type TextSize, type Theme } from '../state/progress.ts';

/** Percent of the browser's own text size. */
export const TEXT: Record<TextSize, number> = { normal: 100, large: 112.5, huge: 125 };
const ORDER: TextSize[] = ['normal', 'large', 'huge'];
export const stepText = (now: TextSize, by: 1 | -1): TextSize =>
  ORDER[Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(now) + by))]!;

export function Choice<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="segments" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.id} className={value === o.id ? 'on' : ''}>
          <input type="radio" name={name} checked={value === o.id} onChange={() => onChange(o.id)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function NamesChoice({ name }: { name: string }) {
  const names = useProgress((s) => s.names);
  const set = useProgress((s) => s.set);
  return (
    <Choice
      name={name}
      label="Cách gọi tên"
      value={names}
      options={[
        { id: 'shop', label: 'Tiệm' },
        { id: 'tech', label: 'Kỹ thuật' },
      ]}
      onChange={(v) => set({ names: v })}
    />
  );
}

export function Settings({ open, onClose, onKeys }: { open: boolean; onClose: () => void; onKeys: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { theme, text, quality, set } = useProgress();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  const app = window.loafstackApp;
  return (
    <dialog
      ref={dialog}
      className="settings"
      aria-labelledby="tuy-chon"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <header>
        <h2 id="tuy-chon">Tuỳ chọn</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng">
          <X size={20} />
        </button>
      </header>
      <div className="setting">
        <h3>Giao diện</h3>
        <Choice<Theme>
          name="giao-dien"
          label="Giao diện"
          value={theme}
          options={[
            { id: 'auto', label: 'Theo máy' },
            { id: 'light', label: 'Sáng' },
            { id: 'dark', label: 'Tối' },
          ]}
          onChange={(v) => set({ theme: v })}
        />
      </div>
      <div className="setting">
        <h3>Cỡ chữ</h3>
        <Choice<TextSize>
          name="co-chu"
          label="Cỡ chữ"
          value={text}
          options={[
            { id: 'normal', label: 'Vừa' },
            { id: 'large', label: 'Lớn' },
            { id: 'huge', label: 'Rất lớn' },
          ]}
          onChange={(v) => set({ text: v })}
        />
      </div>
      <div className="setting">
        <h3>Cảnh 3D</h3>
        <Choice<Quality>
          name="canh-3d"
          label="Cảnh 3D"
          value={quality}
          options={[
            { id: 'auto', label: 'Tự chỉnh' },
            { id: 'sharp', label: 'Nét' },
            { id: 'light', label: 'Nhẹ' },
          ]}
          onChange={(v) => set({ quality: v })}
        />
        <p>Tự chỉnh sẽ giảm độ nét khi máy vẽ không kịp. Chọn Nhẹ nếu máy nóng hoặc mau hết pin.</p>
      </div>
      <div className="setting">
        <h3>Gọi tên theo</h3>
        <NamesChoice name="ten-tuy-chon" />
        <p>Tiệm là tên trong câu chuyện, Kỹ thuật là thuật ngữ trong nghề.</p>
      </div>
      <footer>
        <button type="button" className="link-button" onClick={onKeys}>
          Xem phím tắt
        </button>
        {app && <span className="quiet">Bản {app.version}</span>}
      </footer>
    </dialog>
  );
}
