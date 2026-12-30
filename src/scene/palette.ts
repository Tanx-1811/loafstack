import { apart, lchOf, mix, under } from '../lib/color.ts';
import { awningOf, groundOf, type Hour, type Look } from '../state/look.ts';

export interface ScenePalette {
  sky: string;
  ground: string;
  slab: string;
  path: string;
  /** Strength and colour of the sun, or of the moon. */
  sun: number;
  sunColor: string;
  fill: number;
  fillColor: string;
  /** Street lamps throw pools of light. */
  lamps: boolean;
  /** Awnings and roofs, and the paler shade that goes with them. */
  brand: string;
  brandSoft: string;
  /** Shops running the new version: must never be mistaken for the brand. */
  other: string;
}

/** How much the light of day brightens level ground, measured on screen. */
const DAYLIGHT: [number, number, number] = [1.157, 1.104, 1.033];

const hourOf = (hour: Hour, dark: boolean) => (hour === 'auto' ? (dark ? 'night' : 'day') : hour);

export function paletteOf(look: Look, dark: boolean): ScenePalette {
  const ground = groundOf(look);
  const brand = awningOf(look);
  const { c, h } = lchOf(brand);
  const paint = {
    brand,
    brandSoft: mix(brand, '#ffffff', 0.55),
    other: c > 0.05 && apart(h, lchOf(C.green).h) < 50 ? '#f08a24' : C.green,
  };
  const slab = mix(ground, '#ffffff', 0.86);
  const path = mix(ground, '#8f8a80', 0.06);
  switch (hourOf(look.hour, dark)) {
    case 'day':
      return {
        ...paint,
        sky: mix(ground, '#ffffff', 0.45),
        ground: under(ground, DAYLIGHT),
        slab: under(slab, DAYLIGHT),
        path: under(path, DAYLIGHT),
        sun: 2.3,
        sunColor: '#fff6e6',
        fill: 1.75,
        fillColor: '#ffffff',
        lamps: false,
      };
    case 'dusk':
      return {
        ...paint,
        sky: mix(mix(ground, '#ffffff', 0.4), '#f7c8ad', 0.5),
        ground: mix(ground, '#efc4ae', 0.22),
        slab: mix(slab, '#fbe3d2', 0.5),
        path: mix(path, '#eab79f', 0.22),
        sun: 1.9,
        sunColor: '#ffe2c8',
        fill: 1.8,
        fillColor: '#fff4ee',
        lamps: true,
      };
    case 'night':
      return {
        ...paint,
        sky: '#141d33',
        ground: mix(ground, '#17233f', 0.76),
        slab: mix(slab, '#1d2a49', 0.64),
        path: mix(slab, '#1d2a49', 0.46),
        sun: 1.5,
        sunColor: '#d3dfff',
        fill: 1.75,
        fillColor: '#ccd9ff',
        lamps: true,
      };
  }
}

/** Flat colours shared by every model. `blue`, `blueSoft` and `green` stand for the brand; see parts.ts. */
export const C = {
  white: '#ffffff',
  paper: '#f4f7fb',
  blue: '#2457e6',
  blueSoft: '#9dbbff',
  sky: '#bcd6f7',
  green: '#12a06a',
  mint: '#bfe6d3',
  red: '#e5484d',
  coral: '#ffb8a8',
  yellow: '#ffc53d',
  lemon: '#ffe7a3',
  dark: '#26344f',
  steel: '#9aabc2',
  steelLight: '#cfd9e6',
  wood: '#c08a5a',
  bread: '#e9a13b',
  breadTop: '#c97b22',
  leaf: '#4fae79',
  leafDark: '#3b9566',
  skin: '#f1c7a3',
  glass: '#cfe6fb',
  glow: '#ffd36b',
  fire: '#ff7a3d',
} as const;

export const SHIRTS = [
  '#2f6df6',
  '#f2705f',
  '#ffc53d',
  '#19a974',
  '#6b8afd',
  '#ff9f6e',
  '#4cc3c7',
  '#e06aa3',
  '#ffffff',
];

/** The ground as it ends up on screen: what to show behind the street while it loads, and in small previews. */
export const seenGround = (look: Look, dark: boolean): string =>
  hourOf(look.hour, dark) === 'day' ? groundOf(look) : paletteOf(look, dark).ground;
