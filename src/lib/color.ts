// Colours are worked out in OKLCH, where equal steps of lightness also look equal.

export interface Lch {
  l: number;
  c: number;
  /** Degrees. */
  h: number;
}

type Rgb = [number, number, number];

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v);

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const fromLinear = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const linear = (hex: string): Rgb =>
  [1, 3, 5].map((i) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255)) as Rgb;

function toLab(hex: string): Rgb {
  const [r, g, b] = linear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function labToLinear([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const hexOf = (rgb: Rgb): string =>
  `#${rgb
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, fromLinear(Math.max(0, v)))) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

export function lchOf(hex: string): Lch {
  const [l, a, b] = toLab(hex);
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** The closest colour a screen can show: keeps lightness and hue, gives up some strength if it has to. */
export function oklch(l: number, c: number, h: number): string {
  const a = Math.cos((h * Math.PI) / 180);
  const b = Math.sin((h * Math.PI) / 180);
  for (let k = c; k > 0; k -= 0.004) {
    const rgb = labToLinear([l, a * k, b * k]);
    if (rgb.every((v) => v > -0.002 && v < 1.002)) return hexOf(rgb);
  }
  return hexOf(labToLinear([l, 0, 0]));
}

export function mix(a: string, b: string, share: number): string {
  const [p, q] = [toLab(a), toLab(b)];
  return hexOf(labToLinear(p.map((v, i) => v + (q[i]! - v) * share) as Rgb));
}

/** What to paint something so that light of this strength makes it look like `hex`. */
export const under = (hex: string, light: [number, number, number]): string =>
  hexOf(linear(hex).map((v, i) => v / light[i]!) as Rgb);

const luminance = (hex: string) => {
  const [r, g, b] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** The same hue, made darker or lighter only as far as it takes to be read on every one of these. */
export function readable(hex: string, on: string[], ratio: number, way: 'darker' | 'lighter'): string {
  const { l, c, h } = lchOf(hex);
  let out = hex;
  for (let k = l; k >= 0 && k <= 1; k += way === 'darker' ? -0.008 : 0.008) {
    out = k === l ? hex : oklch(k, c, h);
    if (on.every((x) => contrast(out, x) >= ratio)) return out;
  }
  return way === 'darker' ? '#000000' : '#ffffff';
}

/** Degrees between two hues, 0 to 180. */
export const apart = (a: number, b: number) => 180 - Math.abs(((((a - b) % 360) + 360) % 360) - 180);
