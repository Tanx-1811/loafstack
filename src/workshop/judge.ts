import { measure, type Measured } from '../sim/measure.ts';
import type { Params, WorldFactory } from '../sim/types.ts';
import { buildWorld, troubleOf } from './build.ts';
import { CATALOG } from './catalog.ts';
import { intoOf, nameOf, outOf, pieceOf, reachable, type Design } from './design.ts';

export interface Finding {
  tone: 'bad' | 'warn' | 'ok';
  text: string;
  piece?: string;
}

/** Can somebody still get an order written down when `without` is gone? */
function canOrder(d: Design, without?: string): boolean {
  const seen = reachable(d, 'nguoi', without);
  return d.pieces.some(
    (p) =>
      p.kind === 'app' &&
      seen.has(p.id) &&
      outOf(d, p.id).some((x) => {
        const kind = pieceOf(d, x)?.kind;
        if (kind !== 'db') return false;
        return x !== without || outOf(d, x).some((y) => pieceOf(d, y)?.kind === 'replica');
      }),
  );
}

/** Reads the drawing without running it. */
export function inspect(d: Design): Finding[] {
  const out: Finding[] = [];
  const name = (id: string) => nameOf(d, id);
  const of = (kind: string) => d.pieces.filter((p) => p.kind === kind);
  const seen = reachable(d);
  const say = (tone: Finding['tone'], text: string, piece?: string) => out.push({ tone, text, piece });

  if (!outOf(d, 'nguoi').length) {
    say('bad', 'Đầu ngõ chưa nối tới đâu, khách không có chỗ vào.', 'nguoi');
    return out;
  }
  const lost = d.pieces.filter((p) => !seen.has(p.id));
  for (const p of lost) say('warn', `${name(p.id)} chưa có đường tới, đang ngồi không mà vẫn tốn tiền.`, p.id);
  if (!of('app').some((p) => seen.has(p.id))) {
    say('bad', 'Khách chưa gặp được xe nào. Hãy nối đường tới ít nhất một xe.');
    return out;
  }

  for (const p of of('app')) {
    if (!seen.has(p.id)) continue;
    const kinds = outOf(d, p.id).map((x) => pieceOf(d, x)?.kind);
    const helper = kinds.includes('app') || kinds.includes('lb');
    if (kinds.includes('cache') && !kinds.includes('db') && !kinds.includes('replica'))
      say('bad', `${name(p.id)} có tủ mà không có kho. Tủ không có món thì hết đường.`, p.id);
    else if (kinds.includes('replica') && !kinds.includes('db'))
      say('bad', `${name(p.id)} chỉ nối kho phụ nên không ghi được đơn mới.`, p.id);
    else if (!kinds.includes('db') && !helper && of('db').length)
      say('warn', `${name(p.id)} không ghi đơn vào kho nào.`, p.id);
  }
  for (const p of of('replica'))
    if (!intoOf(d, p.id).some((x) => pieceOf(d, x)?.kind === 'db'))
      say('bad', `${name(p.id)} không được kho nào chép sổ cho.`, p.id);
  for (const p of of('queue'))
    if (!outOf(d, p.id).length) say('bad', `${name(p.id)} chưa nối tới lò, phiếu sẽ treo mãi.`, p.id);
  for (const p of of('lb'))
    if (seen.has(p.id) && outOf(d, p.id).length === 1)
      say('warn', `${name(p.id)} chỉ có một xe để chỉ. Thêm xe hoặc bỏ người điều phối.`, p.id);
  if (!of('db').length) say('warn', 'Chưa có kho nào, đơn hàng không được ghi lại.');

  if (canOrder(d)) {
    const single = d.pieces.filter(
      (p) => p.kind !== 'people' && p.kind !== 'supplier' && seen.has(p.id) && !canOrder(d, p.id),
    );
    if (single.length)
      say('warn', `Hỏng một mình là cả phố nghỉ: ${single.map((p) => name(p.id)).join(', ')}.`, single[0]!.id);
    else say('ok', 'Không chỗ nào hỏng một mình mà kéo sập cả phố.');
  }
  const supplier = of('supplier')[0];
  if (supplier && seen.has(supplier.id) && supplier.size === 0)
    say('warn', 'Gọi nhà cung cấp mà chờ vô hạn: họ đứng thì bạn đứng theo.', supplier.id);
  if (!out.some((f) => f.tone !== 'ok')) say('ok', 'Bản vẽ không có lỗi nào dễ thấy.');
  return out;
}

export const costOf = (d: Design): number =>
  d.pieces.reduce((sum, p) => sum + (CATALOG[p.kind].sizes[p.size]?.cost ?? 0), 0);

export const worldOf =
  (d: Design): WorldFactory =>
  (p, mem) =>
    buildWorld(d, p, mem);

export interface Blow extends Measured {
  id: string;
  name: string;
  verdict: 'calm' | 'hurt' | 'dead';
}

export const verdictOf = (err: number): Blow['verdict'] => (err < 0.05 ? 'calm' : err < 0.5 ? 'hurt' : 'dead');

/** Knocks one station over and sees how customers fare once the dust has settled. */
export function blow(d: Design, params: Params, id: string, seed = 7): Blow {
  const m = measure(worldOf(d), params, { warm: 12, before: (s) => s.kill(id), settle: 13, seconds: 20, seed });
  return { id, name: nameOf(d, id), verdict: verdictOf(m.err), ...m };
}

export const breakable = (d: Design): string[] => {
  const seen = reachable(d);
  return d.pieces.filter((p) => !['people', 'supplier', 'queue'].includes(p.kind) && seen.has(p.id)).map((p) => p.id);
};

export interface Goal {
  id: string;
  text: string;
  ok: boolean;
  /** What was measured, for the learner to compare with. */
  got: string;
}

export interface Brief {
  id: string;
  title: string;
  story: string;
  params: Params;
  budget: number;
  maxErr: number;
  maxP95: number;
  /** Which single failures the street has to shrug off. */
  survive?: 'app' | 'any';
  /** The supplier stops answering for the whole run. */
  supplierOut?: boolean;
  hint: string;
  start: Design;
  solution: Design;
}

const one = (v: number) => v.toFixed(1).replace('.', ',');

/** Marks a design against a brief. Three seeds, and the worst one counts. */
export function judge(d: Design, brief: Brief): Goal[] {
  const world = worldOf(d);
  const before = brief.supplierOut
    ? (s: Parameters<typeof troubleOf>[0]) => void (troubleOf(s).supplierOut = true)
    : undefined;
  const runs = [7, 21, 99].map((seed) =>
    measure(world, brief.params, { seed, before, settle: before ? 16 : 0, seconds: 30 }),
  );
  const err = Math.max(...runs.map((r) => r.err));
  const p95 = Math.max(...runs.map((r) => r.p95));
  const cost = costOf(d);
  const goals: Goal[] = [
    {
      id: 'loi',
      text: `Khách bỏ về dưới ${Math.round(brief.maxErr * 100)}%`,
      ok: err < brief.maxErr,
      got: `${one(err * 100)}%`,
    },
    {
      id: 'cho',
      text: `95% khách chờ dưới ${one(brief.maxP95)} giây`,
      ok: err < 0.9 && p95 < brief.maxP95,
      got: `${one(p95)} giây`,
    },
    { id: 'tien', text: `Tiền thuê không quá ${brief.budget} triệu`, ok: cost <= brief.budget, got: `${cost} triệu` },
  ];
  if (brief.survive) {
    const targets = breakable(d).filter((id) => brief.survive === 'any' || pieceOf(d, id)?.kind === 'app');
    const blows = targets.map((id) => blow(d, brief.params, id));
    const worst = blows.reduce<Blow | null>((a, b) => (!a || b.err > a.err ? b : a), null);
    goals.push({
      id: 'song',
      text: brief.survive === 'any' ? 'Sập bất kỳ một chỗ nào cũng lỗi dưới 5%' : 'Sập một xe bất kỳ vẫn lỗi dưới 5%',
      ok: Boolean(worst) && worst!.err < 0.05,
      got: worst ? `tệ nhất: ${worst.name}, ${one(worst.err * 100)}%` : 'chưa có gì để thử',
    });
  }
  return goals;
}
