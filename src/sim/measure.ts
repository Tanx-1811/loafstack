import { Sim, WINDOW } from './engine.ts';
import type { Params, WorldFactory } from './types.ts';

export interface Measured {
  inRate: number;
  okRate: number;
  err: number;
  p50: number;
  p95: number;
  cost: number;
  /** The busiest station while counting. */
  hot: { id: string; name: string; busy: number } | null;
}

export interface MeasureOptions {
  /** Seconds to let queues settle before counting. */
  warm?: number;
  /** Seconds to count, in whole windows. */
  seconds?: number;
  seed?: number;
  /** Runs right after the warm-up, e.g. to knock something over. */
  before?: (s: Sim) => void;
  /** Extra seconds between `before` and counting. */
  settle?: number;
}

const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

/** Runs a scene without drawing it and averages what customers went through. */
export function measure(world: WorldFactory, params: Params, options: MeasureOptions = {}): Measured {
  const { warm = 14, seconds = 40, seed = 7, before, settle = 0 } = options;
  const s = new Sim(world, params, seed);
  s.advance(warm);
  if (before) {
    before(s);
    s.advance(settle);
  }
  const ok0 = s.totals.ok;
  const bad0 = s.totals.failed;
  const in0 = s.totals.spawned;
  const p50: number[] = [];
  const p95: number[] = [];
  const busy = new Map<string, number>();
  const rounds = Math.max(1, Math.round(seconds / WINDOW));
  for (let i = 0; i < rounds; i++) {
    s.advance(WINDOW);
    const snap = s.snapshot();
    for (const n of s.world.nodes)
      if (Number.isFinite(n.slots ?? 1) && !n.pull) busy.set(n.id, (busy.get(n.id) ?? 0) + s.util(n.id) / rounds);
    if (snap.okRate > 0) {
      p50.push(snap.p50);
      p95.push(snap.p95);
    }
  }
  const [hotId, hotBusy = 0] = [...busy].reduce<[string, number] | []>(
    (a, b) => (!a.length || b[1] > a[1]! ? b : a),
    [],
  );
  const span = rounds * WINDOW;
  const ok = s.totals.ok - ok0;
  const bad = s.totals.failed - bad0;
  const arrived = s.totals.spawned - in0;
  return {
    inRate: arrived / span,
    okRate: ok / span,
    // Nobody finished at all, though people came: that is an outage, not a clean sheet.
    err: ok + bad ? bad / (ok + bad) : arrived ? 1 : 0,
    p50: mean(p50),
    p95: mean(p95),
    cost: s.snapshot().cost,
    hot: hotId ? { id: hotId, name: s.nodes.get(hotId)?.shop ?? hotId, busy: hotBusy } : null,
  };
}

/** One run is a roll of the dice near the breaking point, so several are averaged. */
export function measureOften(
  world: WorldFactory,
  params: Params,
  seeds: readonly number[],
  options: Omit<MeasureOptions, 'seed'> = {},
): Measured {
  const runs = seeds.map((seed) => measure(world, params, { ...options, seed }));
  const avg = (pick: (m: Measured) => number) => mean(runs.map(pick));
  const hot = new Map<string, { id: string; name: string; busy: number; runs: number }>();
  for (const { hot: h } of runs) {
    if (!h) continue;
    const seen = hot.get(h.id);
    hot.set(h.id, { ...h, busy: (seen?.busy ?? 0) + h.busy, runs: (seen?.runs ?? 0) + 1 });
  }
  const top = [...hot.values()].sort((a, b) => b.busy - a.busy)[0];
  return {
    inRate: avg((m) => m.inRate),
    okRate: avg((m) => m.okRate),
    err: avg((m) => m.err),
    p50: avg((m) => m.p50),
    p95: avg((m) => m.p95),
    cost: avg((m) => m.cost),
    hot: top ? { id: top.id, name: top.name, busy: top.busy / top.runs } : null,
  };
}

export const SWEEP_SEEDS = [7, 21, 99, 5, 42, 64, 13, 88] as const;

export interface LoadPoint extends Measured {
  x: number;
}

/** Lets the page breathe between runs so the scene keeps moving. */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

/** The same scene under rising load, one point per value. */
export async function sweep(
  world: WorldFactory,
  params: Params,
  key: string,
  values: number[],
  onPoint: (p: LoadPoint) => void,
  stopped: () => boolean = () => false,
): Promise<LoadPoint[]> {
  const out: LoadPoint[] = [];
  for (const x of values) {
    if (stopped()) break;
    const point = { x, ...measureOften(world, { ...params, [key]: x }, SWEEP_SEEDS, { seconds: 40 }) };
    out.push(point);
    onPoint(point);
    await breathe();
  }
  return out;
}

/** The last value before errors or waiting get out of hand; null when even the first one is too much. */
export function comfortable(points: LoadPoint[], maxErr = 0.02): LoadPoint | null {
  let best: LoadPoint | null = null;
  const calm = points[0]?.p95 ?? 0;
  for (const p of points) {
    if (p.err >= maxErr || p.p95 > Math.max(calm * 2.5, calm + 3)) break;
    best = p;
  }
  return best;
}
