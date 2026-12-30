import type { Sim } from '../sim/engine.ts';
import type { Entity, Memory, NodeDef, Params, Step, World } from '../sim/types.ts';
import { CATALOG } from './catalog.ts';
import { nameOf, outOf, pieceOf, type Design, type Piece } from './design.ts';

/** Every trip takes the same time, so moving a piece around never changes the result. */
const HOP = { walk: 0.7, parcel: 0.22 };
/** Seconds a main store has to be gone before its copy takes over. */
const FAILOVER = 3;
const BREAKER_LOOKS = 8;

/**
 * Trouble that incidents and buttons can switch on. It lives in the simulation's memory,
 * so it survives edits to the street and disappears on a reset.
 */
export interface Trouble {
  /** Times slower than normal, per station. */
  slow?: Record<string, number>;
  /** Share of orders a broken release gets wrong. */
  bug?: number;
  /** The store ran out of pages: reading works, writing does not. */
  full?: boolean;
  /** Reads have to leaf through the whole book. */
  scan?: number;
  /** The warmer is empty and stays empty. */
  cold?: boolean;
  supplierOut?: boolean;
  /** Fail over to a substitute instead of waiting for the supplier. */
  breaker?: boolean;
  /** Only two seconds of patience on the phone. */
  hangUp?: boolean;
  limiter?: boolean;
  surge?: number;
  bots?: number;
  /** Stations taken out of rotation on purpose. */
  resting?: string[];
}

export const troubleOf = (s: Sim): Trouble => (s.mem.trouble ??= {}) as Trouble;

interface Plan {
  steps: string[];
  at: string;
}

const plans = (e: Entity): Record<number, Plan> => (e.data.plans ??= {});

export function buildWorld(d: Design, params: Params, mem: Memory): World {
  const kind = (id: string) => pieceOf(d, id)?.kind;
  const next = (id: string, ...kinds: string[]) => outOf(d, id).filter((x) => kinds.includes(kind(x) ?? ''));
  const slowed = (id: string, s: Sim, seconds: number) => seconds * (troubleOf(s).slow?.[id] ?? 1);
  const resting = (id: string, s: Sim) => troubleOf(s).resting?.includes(id) ?? false;

  /** Hands a visitor to one of the next stops, avoiding those known to be down. */
  const forward = (id: string, s: Sim): Step => {
    const options = next(id, 'cdn', 'gate', 'lb', 'app').filter((x) => s.looksHealthy(x) && !resting(x, s));
    if (!options.length) return { t: 'fail', code: '503' };
    const to = pieceOf(d, id)?.kind === 'lb' ? s.leastLoaded(options)! : s.pick(options);
    return { t: 'go', to };
  };

  const copiesOf = (store: string, s: Sim) => next(store, 'replica').filter((x) => !s.isDown(x));

  /** The store holding this order, or the copy that replaced it. */
  const storeFor = (id: string, e: Entity, s: Sim, reading: boolean): string | null => {
    const stores = next(id, 'db');
    if (reading) {
      const copies = next(id, 'replica').filter((x) => s.looksHealthy(x));
      if (copies.length) return s.leastLoaded(copies);
    }
    if (!stores.length) return null;
    const home = stores[Number(e.data.ma ?? 0) % stores.length]!;
    if (s.downFor(home) > FAILOVER) return copiesOf(home, s)[0] ?? home;
    return home;
  };

  /** Everything an order needs from other stations, in order. */
  const planFor = (p: Piece, e: Entity): string[] => {
    const out: string[] = [];
    if (e.kind === 'tinh') return out;
    const stores = next(p.id, 'db', 'replica').length > 0;
    if (e.kind === 'xem') {
      if (next(p.id, 'cache').length) out.push('cache');
      if (stores) out.push('read');
    } else {
      if (stores) out.push('write');
      if (next(p.id, 'supplier').length) out.push('supplier');
      if (next(p.id, 'queue').length) out.push('ticket');
      else if (next(p.id, 'worker').length) out.push('worker');
    }
    if (next(p.id, 'app', 'lb').length) out.push('service');
    return out;
  };

  const breakerOpen = (s: Sim): boolean => {
    const recent = s.recent('ncc:hong', BREAKER_LOOKS);
    const good = s.recent('ncc:duoc', BREAKER_LOOKS);
    return recent >= 3 && recent > good;
  };

  const advance = (p: Piece, e: Entity, s: Sim): Step => {
    const plan = plans(e)[e.id];
    while (plan?.steps.length) {
      const step = (plan.at = plan.steps.shift()!);
      switch (step) {
        case 'cache': {
          const to = s.leastLoaded(next(p.id, 'cache').filter((x) => s.looksHealthy(x)));
          e.data.hit = false;
          if (to) return { t: 'call', to, timeout: 2 };
          break;
        }
        case 'read':
        case 'write': {
          const to = storeFor(p.id, e, s, step === 'read');
          if (!to) return { t: 'fail', code: '500' };
          e.data.op = step;
          return { t: 'call', to };
        }
        case 'supplier': {
          const to = next(p.id, 'supplier')[0]!;
          const care = pieceOf(d, to)!.size;
          const guarded = care === 2 || troubleOf(s).breaker;
          // An occasional call still goes out, to notice when they are back.
          if (guarded && breakerOpen(s) && !s.chance(0.08)) {
            s.mark('thay-the');
            break;
          }
          return { t: 'call', to, timeout: guarded || care === 1 || troubleOf(s).hangUp ? 2 : undefined };
        }
        case 'ticket': {
          const to = next(p.id, 'queue').find((x) => !s.isDown(x));
          if (!to) return { t: 'fail', code: '502' };
          s.spawn(p.id, { to, look: 'ticket', kind: 'phieu', job: true, data: { ma: e.data.ma } });
          break;
        }
        case 'worker': {
          const to = s.leastLoaded(next(p.id, 'worker').filter((x) => s.looksHealthy(x)));
          if (!to) return { t: 'fail', code: '502' };
          return { t: 'call', to };
        }
        case 'service': {
          const to = s.leastLoaded(next(p.id, 'app', 'lb').filter((x) => s.looksHealthy(x) && !resting(x, s)));
          if (!to) return { t: 'fail', code: '502' };
          return { t: 'call', to };
        }
      }
    }
    return { t: 'ok' };
  };

  const answered = (p: Piece, e: Entity, s: Sim, good: boolean, late: boolean): Step => {
    const plan = plans(e)[e.id];
    if (plan?.at === 'cache') {
      if (good && e.data.hit) plan.steps = plan.steps.filter((x) => x !== 'read');
      return advance(p, e, s);
    }
    if (plan?.at === 'supplier') {
      s.mark(good ? 'ncc:duoc' : 'ncc:hong');
      const care = pieceOf(d, next(p.id, 'supplier')[0] ?? '')?.size;
      if (!good && (care === 2 || troubleOf(s).breaker)) {
        s.mark('thay-the');
        return advance(p, e, s);
      }
    }
    if (!good) return { t: 'fail', code: late ? '504' : '502' };
    return advance(p, e, s);
  };

  const nodes: NodeDef[] = [];
  for (const p of d.pieces) {
    if (p.kind === 'people') continue;
    const info = CATALOG[p.kind];
    const size = info.sizes[p.size] ?? info.sizes[0]!;
    const base: NodeDef = {
      id: p.id,
      model: info.model,
      x: p.x,
      z: p.z,
      shop: nameOf(d, p.id),
      tech: nameOf(d, p.id, 'tech'),
      about: info.about,
      cost: size.cost,
      killable: p.kind !== 'supplier',
      slots: size.power,
    };
    switch (p.kind) {
      case 'cdn':
        nodes.push({ ...base, service: 0.08, run: (e, s) => (e.kind === 'tinh' ? { t: 'ok' } : forward(p.id, s)) });
        break;
      case 'gate':
        nodes.push({
          ...base,
          slots: Infinity,
          service: 0.05,
          run: (e, s) => {
            if (!takeTicket(e, s, size.power)) return { t: e.evil ? 'block' : 'fail', code: '429' };
            return forward(p.id, s);
          },
        });
        break;
      case 'lb':
        nodes.push({
          ...base,
          service: 0.05,
          run: (e, s) => {
            if (troubleOf(s).limiter && !takeTicket(e, s, 0.5)) return { t: e.evil ? 'block' : 'fail', code: '429' };
            return forward(p.id, s);
          },
        });
        break;
      case 'app':
        nodes.push({
          ...base,
          service: (_e, s) => slowed(p.id, s, 0.3),
          queueCap: 3 * size.power,
          patience: 9,
          run: (e, s) => {
            if (s.chance(troubleOf(s).bug ?? 0)) return { t: 'fail', code: '500' };
            plans(e)[e.id] = { steps: planFor(p, e), at: '' };
            return advance(p, e, s);
          },
          resume: (e, s, result) => answered(p, e, s, result === 'ok', result === 'timeout'),
        });
        break;
      case 'cache':
        nodes.push({
          ...base,
          slots: Infinity,
          service: 0.04,
          run: (e, s) => {
            e.data.hit = !troubleOf(s).cold && s.chance(size.power);
            return { t: 'ok' };
          },
        });
        break;
      case 'db':
      case 'replica':
        nodes.push({
          ...base,
          queueCap: 6 * size.power,
          service: (e, s) => {
            if (e.look === 'sync') return 0.12;
            const reading = e.data.op === 'read';
            // With an empty warmer everybody asks for the same dishes at once, and each answer has to be put back.
            const rush = troubleOf(s).cold ? 2.4 : 1;
            return slowed(p.id, s, reading ? 0.45 * (troubleOf(s).scan ?? 1) * rush : 0.5);
          },
          run: (e, s) => {
            if (e.look === 'sync' || e.data.op === 'read') return { t: 'ok' };
            if (troubleOf(s).full) return { t: 'fail', code: '507' };
            for (const copy of copiesOf(p.id, s)) s.spawn(p.id, { to: copy, look: 'sync', kind: 'chep', job: true });
            return { t: 'ok' };
          },
        });
        break;
      case 'queue':
        nodes.push({
          ...base,
          slots: 1,
          queueCap: 300,
          killable: false,
          pull: (_e, s) => {
            const free = next(p.id, 'worker').filter((x) => s.hasRoom(x));
            return free.length ? s.leastLoaded(free) : null;
          },
        });
        break;
      case 'worker':
        nodes.push({
          ...base,
          service: (_e, s) => slowed(p.id, s, 1.1),
          queueCap: 12,
          run: (e, s) => {
            plans(e)[e.id] = {
              steps: [
                ...(next(p.id, 'db').length ? ['write'] : []),
                ...(next(p.id, 'supplier').length ? ['supplier'] : []),
              ],
              at: '',
            };
            return advance(p, e, s);
          },
          resume: (e, s, result) => answered(p, e, s, result === 'ok', result === 'timeout'),
          onKill: (e) => {
            const back = d.links.find(([a, b]) => b === p.id && kind(a) === 'queue')?.[0];
            return e.look === 'ticket' && back ? { t: 'go', to: back } : { t: 'fail', code: '502' };
          },
        });
        break;
      case 'supplier':
        nodes.push({ ...base, slots: 12, service: (_e, s) => (troubleOf(s).supplierOut ? 14 : 0.8), queueCap: 40 });
        break;
    }
  }

  const door = pieceOf(d, 'nguoi');
  return {
    nodes,
    sources: door
      ? [
          {
            id: 'nguoi',
            x: door.x,
            z: door.z,
            shop: CATALOG.people.shop,
            tech: CATALOG.people.tech,
            rate: (s) => (outOf(d, 'nguoi').length ? s.num('khach') * (troubleOf(s).surge ?? 1) : 0),
            spawn: (s) => {
              const r = s.rng() * 100;
              const kind = r < s.num('tinh') ? 'tinh' : r < s.num('tinh') + s.num('dat') ? 'dat' : 'xem';
              const step = forward('nguoi', s);
              // With every door shut people still turn up, and leave from the first one.
              const to = step.t === 'go' ? step.to : outOf(d, 'nguoi')[0]!;
              return { to, kind, data: { ma: Math.floor(s.rng() * 1e6) } };
            },
          },
          ...(Number(params.bot) > 0 || (mem.trouble as Trouble | undefined)?.bots
            ? [
                {
                  id: 'dau-co',
                  x: door.x - 0.4,
                  z: door.z + 3.2,
                  shop: 'Hai tay đầu cơ',
                  tech: 'Bot',
                  model: 'bush' as const,
                  rate: (s: Sim) => (outOf(d, 'nguoi').length ? s.num('bot') + (troubleOf(s).bots ?? 0) : 0),
                  spawn: (s: Sim) => {
                    const step = forward('nguoi', s);
                    return {
                      to: step.t === 'go' ? step.to : outOf(d, 'nguoi')[0]!,
                      kind: 'dat',
                      look: 'bad' as const,
                      evil: true,
                      data: { ma: Math.floor(s.rng() * 1e6), ai: `bot${s.rng() < 0.5 ? 1 : 2}` },
                    };
                  },
                },
              ]
            : []),
        ]
      : [],
    links: d.links,
    hop: HOP,
  };
}

/** Token bucket per visitor. Ordinary guests come once, so their bucket is always full. */
function takeTicket(e: Entity, s: Sim, perSecond: number): boolean {
  const who = e.data.ai as string | undefined;
  if (!who) return true;
  const buckets: Record<string, { left: number; at: number }> = (s.mem.buckets ??= {});
  const b = (buckets[who] ??= { left: 3, at: s.t });
  b.left = Math.min(3, b.left + (s.t - b.at) * perSecond);
  b.at = s.t;
  if (b.left < 1) return false;
  b.left -= 1;
  return true;
}
