import { contrast, isHex, lchOf, oklch, readable } from '../lib/color.ts';

/** Every colour choice. Wherever a list is offered, any '#rrggbb' of one's own will do as well. */
export interface Look {
  /** The page behind the white sheets. */
  tint: string;
  accent: string;
  /** What the page turns into when dark. */
  night: Night;
  street: string;
  /** Awnings and roofs; 'accent' follows the accent. */
  awning: string;
  hour: Hour;
  signals: Signals;
  contrast: 'normal' | 'high';
}
export type Night = 'than' | 'xanh' | 'den';
export type Hour = 'auto' | 'day' | 'dusk' | 'night';
export type Signals = 'green' | 'blue';

export interface Swatch {
  id: string;
  label: string;
  color: string;
}

interface Tint extends Swatch {
  paper: string;
}

export const TINTS: Tint[] = [
  { id: 'kem', label: 'Kem', color: '#faf5e9', paper: '#ffffff' },
  { id: 'trang', label: 'Trắng', color: '#ffffff', paper: '#ffffff' },
  { id: 'nga', label: 'Ngà', color: '#fffdf6', paper: '#fffdf6' },
  { id: 'sua-dac', label: 'Sữa đặc', color: '#f4ead3', paper: '#fffcf5' },
  { id: 'phan', label: 'Hồng phấn', color: '#fbf1ef', paper: '#ffffff' },
  { id: 'bac-ha', label: 'Bạc hà', color: '#eff6ef', paper: '#ffffff' },
  { id: 'suong', label: 'Sương', color: '#f0f4fa', paper: '#ffffff' },
  { id: 'xam', label: 'Xám nhạt', color: '#f4f4f3', paper: '#ffffff' },
];

export const ACCENTS: Swatch[] = [
  { id: 'coban', label: 'Xanh coban', color: '#1f49cc' },
  { id: 'troi', label: 'Xanh trời', color: '#0f7ac6' },
  { id: 'co-vit', label: 'Cổ vịt', color: '#0a7f88' },
  { id: 'rau', label: 'Rau thơm', color: '#1d8040' },
  { id: 'o-liu', label: 'Ô liu', color: '#6d7a1e' },
  { id: 'nghe', label: 'Nghệ', color: '#d99a0b' },
  { id: 'ca-rot', label: 'Cà rốt', color: '#dd6212' },
  { id: 'ca-chua', label: 'Cà chua', color: '#d0372f' },
  { id: 'sen', label: 'Hoa sen', color: '#cc2f74' },
  { id: 'khoai', label: 'Khoai tím', color: '#7a43c6' },
  { id: 'ca-phe', label: 'Cà phê', color: '#7c4b2d' },
  { id: 'than', label: 'Than', color: '#33363b' },
];

export const NIGHTS: (Swatch & { id: Night; paper: string })[] = [
  { id: 'than', label: 'Than', color: '#171614', paper: '#201f1c' },
  { id: 'xanh', label: 'Xanh đêm', color: '#0c1424', paper: '#131d33' },
  { id: 'den', label: 'Đen', color: '#000000', paper: '#111111' },
];

/** The ground of the street as it looks by day; the rest of its colours follow from it. */
export const STREETS: Swatch[] = [
  { id: 'kem', label: 'Kem', color: '#f4ebd8' },
  { id: 'tuyet', label: 'Trắng', color: '#edf0f1' },
  { id: 'co', label: 'Cỏ non', color: '#d3e9cd' },
  { id: 'bien', label: 'Biển', color: '#c6e3f2' },
  { id: 'dao', label: 'Hoa đào', color: '#f7dcde' },
  { id: 'oai-huong', label: 'Oải hương', color: '#e1dbf4' },
];

export const DEFAULT_LOOK: Look = {
  tint: 'kem',
  accent: 'coban',
  night: 'than',
  street: 'kem',
  awning: 'accent',
  hour: 'auto',
  signals: 'green',
  contrast: 'normal',
};

export interface Preset {
  id: string;
  label: string;
  look: Pick<Look, 'tint' | 'accent' | 'street' | 'awning'>;
}
const preset = (id: string, label: string, tint: string, accent: string, street: string): Preset => ({
  id,
  label,
  look: { tint, accent, street, awning: 'accent' },
});
export const PRESETS: Preset[] = [
  preset('kem-sua', 'Kem sữa', 'kem', 'coban', 'kem'),
  preset('giay-trang', 'Giấy trắng', 'trang', 'coban', 'tuyet'),
  preset('rau-thom', 'Rau thơm', 'kem', 'rau', 'co'),
  preset('ca-chua', 'Cà chua', 'trang', 'ca-chua', 'kem'),
  preset('ca-rot', 'Cà rốt', 'nga', 'ca-rot', 'kem'),
  preset('bien-som', 'Biển sớm', 'trang', 'co-vit', 'bien'),
  preset('hoa-dao', 'Hoa đào', 'phan', 'sen', 'dao'),
  preset('khoai-tim', 'Khoai tím', 'nga', 'khoai', 'oai-huong'),
  preset('suong-mai', 'Sương mai', 'suong', 'coban', 'co'),
];
export const sameLook = (a: Preset['look'], b: Preset['look']) =>
  a.tint === b.tint && a.accent === b.accent && a.street === b.street && a.awning === b.awning;

const pick = <T extends Swatch>(list: T[], id: string): T | undefined => list.find((x) => x.id === id);
export const labelOf = (list: Swatch[], value: string) => pick(list, value)?.label ?? 'Màu của bạn';
export const accentOf = (look: Look) => pick(ACCENTS, look.accent)?.color ?? look.accent;
/** What the awnings are really painted with. */
export const awningOf = (look: Look) =>
  look.awning === 'accent' ? accentOf(look) : (pick(ACCENTS, look.awning)?.color ?? look.awning);

/** A colour of one's own becomes a hint of itself, or a page full of text would be hard to look at. */
function tintOf(value: string): Tint {
  const known = pick(TINTS, value);
  if (known) return known;
  const { c, h } = lchOf(value);
  return { id: value, label: '', color: oklch(0.967, Math.min(c, 0.026), h), paper: '#ffffff' };
}
export const washOf = (look: Pick<Look, 'tint'>) => tintOf(look.tint).color;

export function groundOf(look: Pick<Look, 'street'>): string {
  const known = pick(STREETS, look.street);
  if (known) return known.color;
  const { l, c, h } = lchOf(look.street);
  return oklch(Math.min(0.93, Math.max(0.82, l)), Math.min(c, 0.07), h);
}

const SIGNALS = {
  // Told apart by most people at a glance.
  green: { ok: '#0a7a4c', warn: '#9a5200', bad: '#c42b32', bars: ['#12a06a', '#f0a020', '#e5484d'] },
  // Blue and orange stay apart for people who do not see red and green as different.
  blue: { ok: '#0a62ad', warn: '#806000', bad: '#b3420b', bars: ['#2a7fd0', '#e8c02c', '#d55e00'] },
} as const;

/** The CSS variables of a look. Whatever was chosen, text comes out dark or light enough to read. */
export function tokens(look: Look, dark: boolean): Record<string, string> {
  const high = look.contrast === 'high';
  const page = dark ? pick(NIGHTS, look.night)! : tintOf(look.tint);
  const { color: wash, paper } = page;
  const cast = lchOf(wash);
  // Greys lean a little towards the page, so that nothing on it looks foreign.
  const hue = cast.c < 0.004 ? 85 : cast.h;
  const lean = Math.min(0.02, cast.c * 1.3);
  const grey = (l: number, share = 1) => oklch(l, lean * share, hue);
  const own = lchOf(accentOf(look));
  const soft = (hex: string, strength = 1) => {
    const { c, h } = lchOf(hex);
    return dark ? oklch(0.31, Math.min(c, 0.06) * strength, h) : oklch(0.952, Math.min(c, 0.028) * strength, h);
  };
  const way = dark ? 'lighter' : 'darker';
  // Light on dark needs a little more than the minimum to look as clear as dark on light.
  const text = (hex: string, ...on: string[]) => readable(hex, [paper, wash, ...on], high ? 7 : dark ? 5.5 : 4.5, way);
  const accentWash = soft(accentOf(look));
  const accent = text(accentOf(look), accentWash);
  const onAccent = dark ? (contrast(wash, accent) >= 4.5 ? wash : '#000000') : '#ffffff';
  const hover = lchOf(accent);
  const s = SIGNALS[look.signals];
  const okWash = soft(s.ok, 1.1);
  const badWash = soft(s.bad, 1.1);
  const L = dark
    ? {
        ink: high ? 1 : 0.945,
        ink2: high ? 0.88 : 0.77,
        line: high ? 0.5 : 0.32,
        edge: high ? 0.68 : 0.43,
        strong: high ? 0.75 : 0.62,
      }
    : {
        ink: high ? 0.14 : 0.235,
        ink2: high ? 0.34 : 0.455,
        line: high ? 0.76 : 0.915,
        edge: high ? 0.5 : 0.82,
        strong: high ? 0.45 : 0.6,
      };
  const ink = grey(L.ink, 0.7);
  return {
    '--paper': paper,
    '--wash': wash,
    '--ink': ink,
    '--ink-2': readable(grey(L.ink2), [paper, wash, accentWash], high ? 7 : 4.5, way),
    '--line': grey(L.line, 0.9),
    '--edge': grey(L.edge),
    '--line-strong': readable(grey(L.strong), [paper, wash], 3, way),
    '--accent': accent,
    '--accent-hover': oklch(hover.l + (dark ? 0.06 : -0.06), own.c, hover.h),
    '--on-accent': onAccent,
    '--accent-wash': accentWash,
    '--ok': text(s.ok, okWash),
    '--ok-wash': okWash,
    '--warn': text(s.warn),
    '--bad': text(s.bad, badWash),
    '--bad-wash': badWash,
    '--bar-ok': s.bars[0],
    '--bar-warn': s.bars[1],
    '--bar-bad': s.bars[2],
  };
}

export const cssOf = (vars: Record<string, string>) =>
  Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');

/** Reads a look from a file or an older version; anything unknown falls back to the default. */
export function readLook(raw: unknown): Look {
  const v = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const from = (key: 'tint' | 'accent' | 'street' | 'awning', list: Swatch[]) => {
    const x = v[key];
    const ok = isHex(x) || list.some((s) => s.id === x) || (key === 'awning' && x === 'accent');
    return ok ? (x as string) : DEFAULT_LOOK[key];
  };
  const one = <T extends string>(x: unknown, list: readonly T[], or: T): T => (list.includes(x as T) ? (x as T) : or);
  // Same order as Look, since looks are compared as text.
  return {
    tint: from('tint', TINTS),
    accent: from('accent', ACCENTS),
    night: one(v.night, ['than', 'xanh', 'den'], DEFAULT_LOOK.night),
    street: from('street', STREETS),
    awning: from('awning', ACCENTS),
    hour: one(v.hour, ['auto', 'day', 'dusk', 'night'], DEFAULT_LOOK.hour),
    signals: one(v.signals, ['green', 'blue'], DEFAULT_LOOK.signals),
    contrast: one(v.contrast, ['normal', 'high'], DEFAULT_LOOK.contrast),
  };
}
