import type { Sim, Snapshot } from '../sim/engine.ts';
import type { Readout, Tone } from './types.ts';

export const pct = (v: number): string => `${Math.round(v * 100)}%`;
export const ms = (v: number): string => (v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} s` : `${Math.round(v)} ms`);
export const dec = (v: number, digits = 1): string => v.toFixed(digits).replace('.', ',');
export const perSec = (v: number): string => `${dec(v)}/s`;
export const money = (v: number): string => `${Math.round(v)} triệu`;

const errTone = (v: number): Tone => (v < 0.02 ? 'ok' : v < 0.1 ? 'warn' : 'bad');

export const readError: Readout = {
  id: 'err',
  shop: 'Khách bỏ về',
  tech: 'Tỉ lệ lỗi',
  value: (_s, snap) => pct(snap.err),
  tone: (_s, snap) => errTone(snap.err),
  spark: (_s, snap) => snap.err,
};

export const readRate: Readout = {
  id: 'ok',
  shop: 'Khách có bánh',
  tech: 'Thông lượng',
  value: (_s, snap) => perSec(snap.okRate),
  spark: (_s, snap) => snap.okRate,
};

export const readP95 = (warn = 400, bad = 900): Readout => ({
  id: 'p95',
  shop: 'Chờ lâu nhất (95% khách)',
  tech: 'Độ trễ p95',
  value: (_s, snap) => ms(snap.p95),
  tone: (_s, snap) => (snap.p95 < warn ? 'ok' : snap.p95 < bad ? 'warn' : 'bad'),
  spark: (_s, snap) => snap.p95,
});

export const readP50 = (warn = 250, bad = 600): Readout => ({
  id: 'p50',
  shop: 'Khách thường chờ',
  tech: 'Độ trễ p50',
  value: (_s, snap) => ms(snap.p50),
  tone: (_s, snap) => (snap.p50 < warn ? 'ok' : snap.p50 < bad ? 'warn' : 'bad'),
  spark: (_s, snap) => snap.p50,
});

export const readCost = (budget?: number): Readout => ({
  id: 'cost',
  shop: 'Tiền thuê mỗi tháng',
  tech: 'Chi phí hạ tầng',
  value: (_s, snap) => money(snap.cost),
  tone: budget ? (_s, snap) => (snap.cost <= budget ? 'ok' : 'warn') : undefined,
  spark: (_s, snap) => snap.cost,
});

export const readQueue = (node: string, shop = 'Người đang xếp hàng', tech = 'Độ dài hàng đợi'): Readout => ({
  id: `queue-${node}`,
  shop,
  tech,
  value: (s) => String(s.queue(node)),
  tone: (s) => (s.queue(node) < 4 ? 'ok' : s.queue(node) < 9 ? 'warn' : 'bad'),
  spark: (s) => s.queue(node),
});

export const readUtil = (node: string, shop: string, tech: string): Readout => ({
  id: `util-${node}`,
  shop,
  tech,
  value: (s) => pct(s.util(node)),
  tone: (s) => (s.util(node) < 0.75 ? 'ok' : s.util(node) < 0.92 ? 'warn' : 'bad'),
  spark: (s) => s.util(node),
});

export const readCount = (
  id: string,
  shop: string,
  tech: string,
  get: (s: Sim) => number,
  tone?: (v: number) => Tone | undefined,
): Readout => ({
  id,
  shop,
  tech,
  value: (s) => String(Math.round(get(s))),
  tone: tone ? (s) => tone(get(s)) : undefined,
  spark: get,
});

export const readShare = (
  id: string,
  shop: string,
  tech: string,
  get: (s: Sim, snap: Snapshot) => number,
  tone?: (v: number) => Tone | undefined,
): Readout => ({
  id,
  shop,
  tech,
  value: (s, snap) => pct(get(s, snap)),
  tone: tone ? (s, snap) => tone(get(s, snap)) : undefined,
  spark: get,
});

export const zeroIsGood = (v: number): Tone => (v === 0 ? 'ok' : 'bad');

/** Evenly spread n things around a centre line. */
export const spread = (i: number, n: number, gap: number, centre = 0): number => centre + (i - (n - 1) / 2) * gap;
