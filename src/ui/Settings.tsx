import { Link2, Pipette, RotateCcw, Save, Shuffle, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { isHex, mix } from '../lib/color.ts';
import { paletteOf, seenGround } from '../scene/palette.ts';
import {
  accentOf,
  ACCENTS,
  awningOf,
  DEFAULT_LOOK,
  groundOf,
  labelOf,
  NIGHTS,
  PRESETS,
  sameLook,
  STREETS,
  TINTS,
  tokens,
  washOf,
  type Hour,
  type Look,
  type Night,
  type Signals,
  type Swatch,
} from '../state/look.ts';
import { VERSION } from '../lib/project.ts';
import { MAX_LOOKS, useProgress, type Quality, type TextSize, type Theme } from '../state/progress.ts';
import { useDark } from './hooks.ts';

/** Percent of the browser's own text size. The same numbers are in index.html. */
export const TEXT: Record<TextSize, number> = { small: 100, normal: 106.25, large: 115, huge: 125 };
const ORDER: TextSize[] = ['small', 'normal', 'large', 'huge'];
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

const paint = (color: string) => ({ '--swatch': color }) as CSSProperties;

/** A row of colours to pick from, and a well for any other colour. */
function Swatches({
  name,
  label,
  value,
  options,
  own,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  options: Swatch[];
  /** What the picker opens with; leave out where only the listed colours make sense. */
  own?: string;
  onChange: (v: string) => void;
}) {
  const mine = isHex(value);
  return (
    <div className="setting">
      <h3>
        {label} <span className="quiet">{labelOf(options, value)}</span>
      </h3>
      <div className="swatches" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <label key={o.id} className="swatch" title={o.label} style={paint(o.color)}>
            <input
              type="radio"
              name={name}
              aria-label={o.label}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
            />
            {o.id === 'accent' && <Link2 size={16} aria-hidden />}
          </label>
        ))}
        {own && (
          <label
            className={`swatch swatch-own${mine ? ' is-on' : ''}`}
            title="Màu của bạn"
            style={mine ? paint(value) : undefined}
          >
            <input
              type="color"
              aria-label={`${label}: màu của bạn`}
              value={mine ? value : own}
              onChange={(e) => onChange(e.target.value)}
            />
            <Pipette size={16} aria-hidden />
          </label>
        )}
      </div>
    </div>
  );
}

/** The page on the left, the street on the right, in the colours of a set. */
function Mini({ look, dark }: { look: Look; dark: boolean }) {
  const t = tokens(look, dark);
  const lit: Look = { ...look, hour: 'auto' };
  const { brand } = paletteOf(lit, dark);
  const ground = seenGround(lit, dark);
  const w = 7;
  return (
    <svg viewBox="0 0 112 64" aria-hidden focusable="false">
      <rect width="112" height="64" fill={t['--wash']} />
      <rect x="64" width="48" height="64" fill={ground} />
      <rect x="8" y="9" width="46" height="46" rx="5" fill={t['--paper']} stroke={t['--line']} />
      <rect x="15" y="17" width="26" height="5" rx="2.5" fill={t['--ink']} />
      <rect x="15" y="27" width="32" height="3" rx="1.5" fill={t['--edge']} />
      <rect x="15" y="33" width="24" height="3" rx="1.5" fill={t['--edge']} />
      <rect x="15" y="42" width="20" height="7" rx="3.5" fill={t['--accent']} />
      <rect x="66" y="50" width="44" height="6" rx="3" fill={mix(ground, dark ? '#ffffff' : '#8f8a80', 0.2)} />
      {Array.from({ length: 5 }, (_, i) => (
        <rect key={i} x={70.5 + i * w} y="16" width={w} height="11" fill={i % 2 ? '#ffffff' : brand} />
      ))}
      <path d="M74 27v22M102 27v22" stroke={dark ? '#93a1b8' : '#9a9f98'} strokeWidth="2" />
      <rect x="72" y="37" width="32" height="13" rx="2" fill="#ffffff" />
      <rect x="72" y="45" width="32" height="5" fill={brand} />
    </svg>
  );
}

const random = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;

function Colours() {
  const { theme, look, looks, set } = useProgress();
  const dark = useDark();
  const change = (patch: Partial<Look>) => set({ look: { ...look, ...patch } });
  const saved = looks.some((l) => JSON.stringify(l.look) === JSON.stringify(look));
  const listed = PRESETS.some((p) => sameLook(p.look, look));
  const save = () =>
    set({
      looks: [
        ...looks,
        {
          id: Date.now().toString(36),
          name: `${labelOf(TINTS, look.tint)}, ${labelOf(ACCENTS, look.accent).toLowerCase()}`,
          look,
        },
      ],
    });
  return (
    <>
      <div className="setting">
        <h3>Sáng và tối</h3>
        <Choice<Theme>
          name="giao-dien"
          label="Sáng và tối"
          value={theme}
          options={[
            { id: 'light', label: 'Sáng' },
            { id: 'dark', label: 'Tối' },
            { id: 'auto', label: 'Theo máy' },
          ]}
          onChange={(v) => set({ theme: v })}
        />
      </div>
      <div className="setting">
        <h3>Bộ màu</h3>
        <div className="looks" role="radiogroup" aria-label="Bộ màu">
          {PRESETS.map((p) => (
            <label key={p.id} className="look">
              <Mini look={{ ...look, ...p.look }} dark={dark} />
              <span>
                <input type="radio" name="bo-mau" checked={sameLook(p.look, look)} onChange={() => change(p.look)} />
                {p.label}
              </span>
            </label>
          ))}
        </div>
      </div>
      {looks.length > 0 && (
        <div className="setting">
          <h3>Bộ của bạn</h3>
          <ul className="looks">
            {looks.map((l) => (
              <li key={l.id}>
                <label className="look">
                  <Mini look={l.look} dark={dark} />
                  <span>
                    <input
                      type="radio"
                      name="bo-cua-ban"
                      checked={JSON.stringify(l.look) === JSON.stringify(look)}
                      onChange={() => set({ look: l.look })}
                    />
                    {l.name}
                  </span>
                </label>
                <button
                  type="button"
                  className="icon-button look-drop"
                  aria-label={`Bỏ bộ ${l.name}`}
                  onClick={() => set({ looks: looks.filter((x) => x.id !== l.id) })}
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="setting setting-tools">
        <button
          type="button"
          className="button button-small"
          onClick={() =>
            change({
              tint: random(TINTS).id,
              accent: random(ACCENTS).id,
              street: random(STREETS).id,
              awning: Math.random() < 0.6 ? 'accent' : random(ACCENTS).id,
            })
          }
        >
          <Shuffle size={16} aria-hidden /> Phối ngẫu nhiên
        </button>
        <button
          type="button"
          className="button button-small"
          disabled={saved || listed || looks.length >= MAX_LOOKS}
          onClick={save}
        >
          <Save size={16} aria-hidden /> Cất bộ này
        </button>
      </div>
      {dark ? (
        <Swatches
          name="nen-toi"
          label="Nền khi tối"
          value={look.night}
          options={NIGHTS}
          onChange={(v) => change({ night: v as Night })}
        />
      ) : (
        <Swatches
          name="nen"
          label="Nền"
          value={look.tint}
          options={TINTS}
          own={washOf(look)}
          onChange={(v) => change({ tint: v })}
        />
      )}
      <Swatches
        name="mau-nhan"
        label="Màu nhấn"
        value={look.accent}
        options={ACCENTS}
        own={accentOf(look)}
        onChange={(v) => change({ accent: v })}
      />
      <Swatches
        name="mai-xe"
        label="Mái xe"
        value={look.awning}
        options={[{ id: 'accent', label: 'Theo màu nhấn', color: accentOf(look) }, ...ACCENTS]}
        own={awningOf(look)}
        onChange={(v) => change({ awning: v })}
      />
      <Swatches
        name="mat-dat"
        label="Mặt đất"
        value={look.street}
        options={STREETS}
        own={groundOf(look)}
        onChange={(v) => change({ street: v })}
      />
      <div className="setting">
        <h3>Giờ trong phố</h3>
        <Choice<Hour>
          name="gio"
          label="Giờ trong phố"
          value={look.hour}
          options={[
            { id: 'auto', label: 'Tự đổi' },
            { id: 'day', label: 'Ngày' },
            { id: 'dusk', label: 'Chiều' },
            { id: 'night', label: 'Đêm' },
          ]}
          onChange={(v) => change({ hour: v })}
        />
      </div>
      <button
        type="button"
        className="link-button"
        disabled={JSON.stringify(look) === JSON.stringify(DEFAULT_LOOK)}
        onClick={() => set({ look: DEFAULT_LOOK })}
      >
        <RotateCcw size={15} aria-hidden /> Về màu ban đầu
      </button>
    </>
  );
}

function Display({ onKeys }: { onKeys: () => void }) {
  const { text, quality, look, set } = useProgress();
  const change = (patch: Partial<Look>) => set({ look: { ...look, ...patch } });
  return (
    <>
      <div className="setting">
        <h3>Cỡ chữ</h3>
        <Choice<TextSize>
          name="co-chu"
          label="Cỡ chữ"
          value={text}
          options={[
            { id: 'small', label: 'Nhỏ' },
            { id: 'normal', label: 'Vừa' },
            { id: 'large', label: 'Lớn' },
            { id: 'huge', label: 'Rất lớn' },
          ]}
          onChange={(v) => set({ text: v })}
        />
      </div>
      <div className="setting">
        <h3>Độ đậm của chữ và viền</h3>
        <Choice<Look['contrast']>
          name="tuong-phan"
          label="Độ đậm của chữ và viền"
          value={look.contrast}
          options={[
            { id: 'normal', label: 'Vừa' },
            { id: 'high', label: 'Đậm' },
          ]}
          onChange={(v) => change({ contrast: v })}
        />
      </div>
      <div className="setting">
        <h3>Màu báo tốt, xấu</h3>
        <Choice<Signals>
          name="bao-hieu"
          label="Màu báo tốt, xấu"
          value={look.signals}
          options={[
            { id: 'green', label: 'Xanh lá và đỏ' },
            { id: 'blue', label: 'Xanh dương và cam' },
          ]}
          onChange={(v) => change({ signals: v })}
        />
        <p>Chọn xanh dương và cam nếu bạn khó phân biệt đỏ với xanh lá.</p>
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
      <button type="button" className="link-button" onClick={onKeys}>
        Xem phím tắt
      </button>
    </>
  );
}

const TABS = [
  { id: 'mau', label: 'Màu sắc' },
  { id: 'hien', label: 'Hiển thị' },
] as const;

/** Slides in from the side, so that the page behind it shows every change at once. */
export function Settings({ open, onClose, onKeys }: { open: boolean; onClose: () => void; onKeys: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('mau');
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    else if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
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
      <div className="tabs" role="tablist" aria-label="Nhóm tuỳ chọn">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tuy-chon-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="tuy-chon-nhom"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              const to = TABS[1 - i]!;
              setTab(to.id);
              document.getElementById(`tuy-chon-${to.id}`)?.focus();
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {open && (
        <div className="settings-body" id="tuy-chon-nhom" role="tabpanel" aria-labelledby={`tuy-chon-${tab}`}>
          {tab === 'mau' ? <Colours /> : <Display onKeys={onKeys} />}
          <p className="quiet">
            Loafstack {VERSION}.{' '}
            <a href="#/gioi-thieu" onClick={onClose}>
              Giới thiệu, báo lỗi, giấy phép
            </a>
          </p>
        </div>
      )}
    </dialog>
  );
}
