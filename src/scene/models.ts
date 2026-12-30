import type { ModelKind, NodeDef } from '../sim/types.ts';
import { C } from './palette.ts';
import { baked, ball, box, cone, cyl, dome, lit, move, type Baked, type Part } from './parts.ts';

// Every counter faces -x, where visitors come from.

const person = (shirt: string, hat = true): Part[] => [
  cyl(C.dark, [0, 0.16, 0], 0.13, 0.32),
  cyl(shirt, [0, 0.52, 0], 0.19, 0.46),
  ball(C.skin, [0, 0.9, 0], 0.3),
  ...(hat ? [cone(C.lemon, [0, 1.08, 0], 0.32, 0.2, 14)] : [box(C.blue, [0, 1.04, 0], [0.32, 0.1, 0.32])]),
];

const loaf = (x: number, y: number, z: number, along: 'x' | 'z' = 'z'): Part[] => {
  const long = 0.42;
  return [
    ball(C.bread, [x, y, z], along === 'z' ? [0.17, 0.15, long] : [long, 0.15, 0.17]),
    ball(C.breadTop, [x, y + 0.035, z], along === 'z' ? [0.09, 0.1, long * 0.72] : [long * 0.72, 0.1, 0.09]),
  ];
};

function awning(color: string, width: number, y: number, x: number, depth: number): Part[] {
  const n = Math.max(5, Math.round(width / 0.32) | 1);
  const w = width / n;
  return Array.from({ length: n }, (_, i) =>
    box(i % 2 ? C.white : color, [x, y, -width / 2 + w * (i + 0.5)], [depth, 0.08, w], [0, 0, 0.2]),
  );
}

function cart(size: number, color: string): Part[] {
  const people = Math.min(4, Math.max(1, size));
  const len = 1.5 + (people - 1) * 0.42;
  const parts: Part[] = [
    box(C.white, [0, 0.66, 0], [1, 0.62, len]),
    box(color, [0, 0.44, 0], [1.03, 0.2, len + 0.03]),
    box(C.steelLight, [0, 0.99, 0], [1.14, 0.06, len + 0.12]),
    // Glass display on the customer side.
    box(C.glass, [-0.24, 1.24, 0], [0.46, 0.44, len - 0.1]),
    box(C.white, [-0.24, 1.48, 0], [0.52, 0.05, len - 0.04]),
    // Posts and awning.
    ...[-1, 1].flatMap((side) => [
      cyl(C.steel, [-0.46, 1.6, side * (len / 2 - 0.04)], 0.03, 1.2, undefined, 8),
      cyl(C.steel, [0.46, 1.7, side * (len / 2 - 0.04)], 0.03, 1.4, undefined, 8),
    ]),
    ...awning(color, len + 0.34, 2.28, -0.08, 1.56),
    // Wheels.
    ...[-1, 1].flatMap((side) => [
      cyl(C.dark, [0.12, 0.27, side * (len / 2 + 0.04)], 0.27, 0.09, [Math.PI / 2, 0, 0]),
      cyl(C.steelLight, [0.12, 0.27, side * (len / 2 + 0.09)], 0.11, 0.04, [Math.PI / 2, 0, 0]),
    ]),
    cyl(C.steel, [-0.42, 0.18, 0], 0.04, 0.36, undefined, 8),
  ];
  const loaves = Math.max(3, Math.floor((len - 0.2) / 0.3));
  for (let i = 0; i < loaves; i++) {
    const z = -((loaves - 1) * 0.3) / 2 + i * 0.3;
    parts.push(...loaf(-0.24, 1.57, z, 'x'));
  }
  for (let i = 0; i < people; i++) {
    const z = -((people - 1) * 0.46) / 2 + i * 0.46;
    parts.push(...move(person(i % 2 ? C.blueSoft : C.white), 0.82, 0, z));
  }
  return parts;
}

const balancer = (): Part[] => [
  cyl(C.white, [0, 0.12, 0], 0.62, 0.24),
  cyl(C.blue, [0, 0.27, 0], 0.5, 0.08),
  ...move(person(C.blue, false), 0, 0.3, 0),
  box(C.white, [0.32, 0.98, 0.16], [0.5, 0.11, 0.11], [0, -0.5, 0.25]),
  box(C.white, [0.32, 0.98, -0.16], [0.5, 0.11, 0.11], [0, 0.5, 0.25]),
  cyl(C.dark, [-0.36, 1.1, -0.62], 0.045, 2.2, undefined, 8),
  box(C.yellow, [-0.02, 2.02, -0.62], [0.95, 0.26, 0.07], [0, 0.35, 0]),
  box(C.yellow, [-0.02, 1.68, -0.62], [0.95, 0.26, 0.07], [0, 0, 0]),
  box(C.yellow, [-0.02, 1.34, -0.62], [0.95, 0.26, 0.07], [0, -0.35, 0]),
];

const cabinet = (): Part[] => [
  box(C.blue, [0, 0.36, 0], [0.95, 0.72, 1.9]),
  box(C.glass, [0, 1.22, 0], [0.8, 0.98, 1.74]),
  box(C.white, [0, 1.76, 0], [0.98, 0.12, 1.94]),
  box(C.white, [0, 0.76, 0], [0.98, 0.08, 1.94]),
  box(C.white, [-0.42, 1.24, 0], [0.04, 0.06, 1.74]),
  ...[-0.55, 0, 0.55].flatMap((z) => [...loaf(-0.44, 0.9, z), ...loaf(-0.44, 1.36, z)]),
  lit(box(C.glow, [-0.42, 1.66, 0], [0.04, 0.08, 1.5])),
];

const warehouse = (color: string): Part[] => [
  box(C.paper, [0, 0.95, 0], [2, 1.9, 2.1]),
  box(color, [0, 0.14, 0], [2.06, 0.28, 2.16]),
  box(color, [-0.52, 2.16, 0], [1.24, 0.1, 2.34], [0, 0, 0.42]),
  box(color, [0.52, 2.16, 0], [1.24, 0.1, 2.34], [0, 0, -0.42]),
  box(C.paper, [0, 2.04, 0], [1.1, 0.34, 2.08]),
  box(C.steel, [-1.01, 0.78, 0], [0.06, 1.3, 1.24]),
  ...[0.36, 0.62, 0.88, 1.14].map((y) => box(C.steelLight, [-1.05, y, 0], [0.04, 0.07, 1.16])),
  lit(box(C.glow, [-1.02, 1.64, 0], [0.04, 0.12, 0.7])),
  box(C.wood, [-0.8, 0.24, 1.34], [0.46, 0.46, 0.46]),
  box(C.wood, [-0.28, 0.2, 1.36], [0.4, 0.4, 0.4], [0, 0.3, 0]),
  box(C.bread, [-0.8, 0.6, 1.34], [0.32, 0.26, 0.32], [0, 0.4, 0]),
];

const annex = (color: string): Part[] => [
  box(C.paper, [0, 0.68, 0], [1.5, 1.36, 1.6]),
  box(color, [0, 1.42, 0], [1.68, 0.14, 1.78]),
  box(color, [0, 0.12, 0], [1.56, 0.24, 1.66]),
  box(C.steel, [-0.77, 0.6, 0], [0.05, 0.96, 0.8]),
  ...[0.34, 0.58, 0.82].map((y) => box(C.steelLight, [-0.8, y, 0], [0.03, 0.06, 0.74])),
  cyl(C.steelLight, [0.25, 1.66, 0], 0.2, 0.8, [Math.PI / 2, 0, 0]),
  lit(box(C.glow, [-0.77, 1.22, 0], [0.04, 0.08, 0.5])),
];

const rail = (): Part[] => [
  cyl(C.dark, [0, 0.95, -1.5], 0.06, 1.9, undefined, 10),
  cyl(C.dark, [0, 0.95, 1.5], 0.06, 1.9, undefined, 10),
  box(C.white, [0, 0.06, -1.5], [0.5, 0.12, 0.5]),
  box(C.white, [0, 0.06, 1.5], [0.5, 0.12, 0.5]),
  box(C.steel, [0, 1.84, 0], [0.05, 0.05, 3]),
  box(C.steel, [0, 1.36, 0], [0.05, 0.05, 3]),
  box(C.steel, [0, 0.88, 0], [0.05, 0.05, 3]),
  ball(C.blue, [0, 1.95, -1.5], 0.2),
  ball(C.blue, [0, 1.95, 1.5], 0.2),
];

const oven = (big: boolean): Part[] => {
  const w = big ? 2.6 : 1.25;
  const mouths = big ? [-0.8, 0, 0.8] : [0];
  return [
    box(C.steelLight, [0, 0.62, 0], [1.2, 1.24, w]),
    box(C.dark, [0, 0.08, 0], [1.24, 0.16, w + 0.04]),
    box(C.red, [0, 1.3, 0], [1.28, 0.14, w + 0.08]),
    ...mouths.flatMap((z) => [
      box(C.dark, [-0.6, 0.72, z], [0.06, 0.52, 0.68]),
      lit(box(C.fire, [-0.625, 0.62, z], [0.05, 0.24, 0.5])),
      box(C.white, [-0.63, 1.05, z], [0.06, 0.07, 0.5]),
    ]),
    cyl(C.steel, [0.3, 1.75, w / 2 - 0.36], 0.14, 0.9),
    cyl(C.dark, [0.3, 2.22, w / 2 - 0.36], 0.18, 0.08),
  ];
};

const kiosk = (): Part[] => [
  cyl(C.white, [0, 0.42, 0], 0.72, 0.84, undefined, 8),
  cyl(C.blue, [0, 0.12, 0], 0.76, 0.24, undefined, 8),
  cyl(C.steelLight, [0, 0.88, 0], 0.84, 0.08, undefined, 8),
  ...[45, 135, 225, 315].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return cyl(C.steel, [Math.cos(a) * 0.6, 1.3, Math.sin(a) * 0.6], 0.035, 0.85, undefined, 8);
  }),
  ...move(person(C.white), 0.12, 0.42, 0),
  cone(C.blue, [0, 2.0, 0], 1.04, 0.62, 8),
  ball(C.yellow, [0, 2.36, 0], 0.18),
  ...loaf(-0.62, 0.98, 0.1),
];

const supplier = (): Part[] => [
  box(C.yellow, [0.3, 1.08, 0], [1.9, 1.24, 1.3]),
  box(C.white, [0.3, 1.08, 0], [1.4, 0.4, 1.33]),
  box(C.white, [-1.06, 0.84, 0], [0.76, 0.86, 1.2]),
  box(C.glass, [-1.4, 1.02, 0], [0.12, 0.36, 1]),
  box(C.dark, [-0.1, 0.38, 0], [2.7, 0.14, 1.16]),
  ...[-0.95, 0.75].flatMap((x) =>
    [-1, 1].map((side) => cyl(C.dark, [x, 0.3, side * 0.62], 0.3, 0.16, [Math.PI / 2, 0, 0])),
  ),
  lit(ball(C.glow, [-1.46, 0.62, 0.42], 0.15)),
  lit(ball(C.glow, [-1.46, 0.62, -0.42], 0.15)),
];

const gate = (): Part[] => [
  box(C.white, [0.35, 0.78, -1.15], [0.95, 1.56, 0.95]),
  box(C.blue, [0.35, 1.62, -1.15], [1.15, 0.14, 1.15]),
  box(C.glass, [-0.14, 1, -1.15], [0.05, 0.5, 0.66]),
  cyl(C.dark, [0, 0.5, -0.52], 0.08, 1, undefined, 10),
  ...Array.from({ length: 6 }, (_, i) => box(i % 2 ? C.white : C.red, [0, 0.92, -0.35 + i * 0.32], [0.09, 0.13, 0.32])),
  cyl(C.dark, [0, 0.45, 1.5], 0.06, 0.9, undefined, 10),
  ...move(person(C.blue, false), -0.35, 0, -0.35),
];

const vault = (): Part[] => [
  box(C.steelLight, [0, 0.95, 0], [1.6, 1.9, 1.9]),
  box(C.steel, [0, 0.1, 0], [1.68, 0.2, 1.98]),
  box(C.steel, [0, 1.9, 0], [1.72, 0.14, 2.02]),
  cyl(C.dark, [-0.82, 0.95, 0], 0.62, 0.1, [0, 0, Math.PI / 2], 28),
  cyl(C.steel, [-0.88, 0.95, 0], 0.5, 0.1, [0, 0, Math.PI / 2], 28),
  box(C.yellow, [-0.97, 0.95, 0], [0.06, 0.09, 0.62]),
  box(C.yellow, [-0.97, 0.95, 0], [0.06, 0.62, 0.09]),
  cyl(C.yellow, [-0.98, 0.95, 0], 0.11, 0.1, [0, 0, Math.PI / 2]),
];

const bench = (people: number): Part[] => {
  const n = Math.min(4, Math.max(1, people));
  const len = 1.4 + (n - 1) * 0.34;
  return [
    box(C.white, [0, 0.72, 0], [0.9, 0.1, len]),
    ...[-1, 1].flatMap((side) => [
      box(C.steel, [-0.34, 0.34, side * (len / 2 - 0.1)], [0.08, 0.68, 0.08]),
      box(C.steel, [0.34, 0.34, side * (len / 2 - 0.1)], [0.08, 0.68, 0.08]),
    ]),
    box(C.blue, [-0.44, 0.58, 0], [0.04, 0.22, len]),
    box(C.paper, [-0.08, 0.8, 0.2], [0.36, 0.04, 0.44], [0, 0.2, 0]),
    ...loaf(0.12, 0.84, -0.3),
    ...Array.from({ length: n }, (_, i) =>
      move(person(i % 2 ? C.mint : C.white, false), 0.78, 0, -((n - 1) * 0.42) / 2 + i * 0.42),
    ).flat(),
  ];
};

const bell = (): Part[] => [
  cyl(C.dark, [0, 0.85, 0], 0.07, 1.7, undefined, 10),
  cyl(C.white, [0, 0.08, 0], 0.42, 0.16),
  box(C.dark, [0, 1.72, 0], [0.9, 0.1, 0.1]),
  dome(C.yellow, [-0.34, 1.2, 0], 0.32, 0.4),
  cyl(C.yellow, [-0.34, 1.18, 0], 0.37, 0.07),
  ball(C.dark, [-0.34, 1.1, 0], 0.14),
];

const tunnel = (): Part[] => [
  box(C.steel, [0, 0.5, -0.62], [3.2, 1, 0.16]),
  box(C.steel, [0, 0.5, 0.62], [3.2, 1, 0.16]),
  box(C.steelLight, [0, 1.08, 0], [3.3, 0.2, 1.5]),
  box(C.blue, [-1.62, 1.08, 0], [0.1, 0.3, 1.54]),
  box(C.blue, [1.62, 1.08, 0], [0.1, 0.3, 1.54]),
  lit(box(C.glow, [0, 1.2, 0], [2.4, 0.05, 0.14])),
];
const openRoad = (): Part[] => [
  ...[-1.2, 0, 1.2].map((x) => box(C.white, [x, 0.05, 0], [0.6, 0.02, 0.1])),
  ball(C.leaf, [-1.1, 0.3, -1.05], 0.75),
  ball(C.leafDark, [-0.5, 0.22, -1.15], 0.55),
  ball(C.leaf, [1.05, 0.28, 1.05], 0.7),
];

const BUILDERS: Record<ModelKind, (n: NodeDef) => [string, () => Part[]]> = {
  cart: (n) => {
    const size = Number.isFinite(n.slots) ? (n.slots ?? 1) : 1;
    const people = size > 4 ? 4 : size;
    const color = n.tone === 'green' ? C.green : C.blue;
    return [`cart-${people}-${color}`, () => cart(people, color)];
  },
  balancer: () => ['balancer', balancer],
  cabinet: () => ['cabinet', cabinet],
  warehouse: () => ['warehouse', () => warehouse(C.blue)],
  annex: () => ['annex', () => annex(C.green)],
  rail: () => ['rail', rail],
  oven: (n) => {
    const big = (n.slots ?? 1) > 1;
    return [`oven-${big}`, () => oven(big)];
  },
  kiosk: () => ['kiosk', kiosk],
  supplier: () => ['supplier', supplier],
  gate: () => ['gate', gate],
  vault: () => ['vault', vault],
  bench: (n) => [`bench-${Math.min(4, n.slots ?? 1)}`, () => bench(n.slots ?? 1)],
  bell: () => ['bell', bell],
  road: (n) => (n.tone === 'green' ? ['tunnel', tunnel] : ['open-road', openRoad]),
};

export const modelOf = (n: NodeDef): Baked => baked(...BUILDERS[n.model](n));

// ---- Where visitors come from ------------------------------------------------

const alley = (): Part[] => [
  box(C.white, [0, 0.95, -0.95], [0.3, 1.9, 0.3]),
  box(C.white, [0, 0.95, 0.95], [0.3, 1.9, 0.3]),
  box(C.blue, [0, 1.98, 0], [0.34, 0.42, 2.5]),
  box(C.white, [-0.18, 1.98, 0], [0.02, 0.12, 1.5]),
  box(C.blue, [0, 0.1, -0.95], [0.4, 0.2, 0.4]),
  box(C.blue, [0, 0.1, 0.95], [0.4, 0.2, 0.4]),
];
const bank = (): Part[] => [
  box(C.paper, [0, 0.12, 0], [1.8, 0.24, 2.2]),
  box(C.white, [-0.1, 0.9, 0], [1.3, 1.4, 1.8]),
  ...[-0.75, -0.25, 0.25, 0.75].map((z) => cyl(C.steelLight, [0.68, 0.9, z], 0.09, 1.4)),
  box(C.green, [0, 1.68, 0], [1.75, 0.2, 2.15]),
  box(C.white, [0, 1.86, 0], [1.2, 0.18, 1.5]),
];
const bush = (): Part[] => [
  ball(C.leafDark, [0, 0.42, 0], [1.3, 0.95, 1.1]),
  ball(C.leaf, [0.5, 0.32, 0.4], [0.9, 0.7, 0.8]),
  ball(C.leaf, [-0.5, 0.3, 0.3], [0.8, 0.66, 0.8]),
];

export const sourceModel = (kind: 'alley' | 'bank' | 'bush' = 'alley'): Baked =>
  baked(`src-${kind}`, kind === 'alley' ? alley : kind === 'bank' ? bank : bush);

// ---- Neighbourhood ------------------------------------------------------------

const FACADES = [C.white, C.sky, C.mint, C.coral, C.lemon, C.paper];

/** A tube house: narrow front, several floors, balcony, steel water tank on the roof. */
export function tubeHouse(variant: number): Baked {
  return baked(`house-${variant}`, () => {
    const floors = 2 + (variant % 3);
    const wall = FACADES[variant % FACADES.length]!;
    const trim = variant % 2 ? C.white : C.blueSoft;
    const h = floors * 1.15;
    const parts: Part[] = [
      box(wall, [0, h / 2, 0], [1.7, h, 2]),
      box(trim, [0, h + 0.06, 0], [1.82, 0.14, 2.12]),
      box(C.steel, [0, 0.45, 1.01], [1.2, 0.86, 0.05]),
      box(variant % 2 ? C.blue : C.red, [0, 1, 1.12], [1.5, 0.12, 0.42]),
    ];
    for (let f = 1; f < floors; f++) {
      const y = f * 1.15 + 0.55;
      for (const x of [-0.4, 0.4]) {
        const w = box((variant + f) % 3 ? C.glow : C.dark, [x, y, 1.01], [0.44, 0.6, 0.04]);
        parts.push((variant + f) % 3 ? lit({ ...w, color: C.glow }) : w);
      }
      parts.push(
        box(trim, [0, f * 1.15 + 0.08, 1.16], [1.5, 0.09, 0.36]),
        box(trim, [0, f * 1.15 + 0.28, 1.32], [1.5, 0.05, 0.05]),
      );
    }
    if (variant % 2)
      parts.push(
        cyl(C.steelLight, [0.2, h + 0.5, -0.3], 0.26, 0.9, [0, 0, Math.PI / 2]),
        box(C.steel, [0.2, h + 0.18, -0.3], [0.7, 0.14, 0.3]),
      );
    else parts.push(ball(C.leaf, [-0.4, h + 0.32, 0.4], 0.5), box(C.wood, [-0.4, h + 0.18, 0.4], [0.4, 0.14, 0.4]));
    return parts;
  });
}

export const tree = (variant: number): Baked =>
  baked(`tree-${variant}`, () =>
    variant % 2
      ? [
          cyl(C.wood, [0, 0.5, 0], 0.09, 1, undefined, 8),
          ball(C.leaf, [0, 1.35, 0], [1.15, 1.05, 1.15]),
          ball(C.leafDark, [0.3, 1.1, 0.25], 0.7),
        ]
      : [
          cyl(C.wood, [0, 0.4, 0], 0.08, 0.8, undefined, 8),
          cone(C.leafDark, [0, 1.1, 0], 0.55, 1, 10),
          cone(C.leaf, [0, 1.65, 0], 0.42, 0.8, 10),
        ],
  );

export const lamp = (): Baked =>
  baked('lamp', () => [
    cyl(C.dark, [0, 1.2, 0], 0.045, 2.4, undefined, 8),
    box(C.dark, [0.22, 2.4, 0], [0.5, 0.06, 0.08]),
    lit(box(C.glow, [0.4, 2.34, 0], [0.24, 0.07, 0.16])),
  ]);

export const motorbike = (variant: number): Baked =>
  baked(`moto-${variant}`, () => {
    const color = [C.red, C.blue, C.green, C.yellow][variant % 4]!;
    return [
      cyl(C.dark, [-0.42, 0.2, 0], 0.2, 0.09, [Math.PI / 2, 0, 0]),
      cyl(C.dark, [0.42, 0.2, 0], 0.2, 0.09, [Math.PI / 2, 0, 0]),
      box(color, [0.16, 0.4, 0], [0.62, 0.22, 0.2]),
      box(C.dark, [0.2, 0.55, 0], [0.52, 0.09, 0.2]),
      box(color, [-0.34, 0.5, 0], [0.12, 0.5, 0.18], [0, 0, -0.25]),
      cyl(C.dark, [-0.42, 0.78, 0], 0.025, 0.5, [Math.PI / 2, 0, 0], 6),
      lit(ball(C.glow, [-0.46, 0.64, 0], 0.11)),
    ];
  });
