import { createRng } from './rng.ts';
import type {
  CallResult,
  Entity,
  Memory,
  NodeDef,
  NodeRuntime,
  Params,
  SimEvent,
  Span,
  SpawnSpec,
  Step,
  Trace,
  World,
  WorldFactory,
} from './types.ts';

/** Fixed step: results do not depend on the frame rate. */
export const DT = 1 / 30;
/** Rolling window used by every "right now" number. */
export const WINDOW = 10;

const WALK_SPEED = 5;
const PARCEL_SPEED = 9;
const LEAVE_TIME = 1.1;
/** A balancer needs a moment to notice that a station is gone. */
export const HEALTH_CHECK_DELAY = 2;
const MAX_ENTITIES = 700;
const KEEP_TRACES = 60;
const KEEP_EVENTS = 120;
/** The same kind of trouble at the same station is only reported once in this many seconds. */
const REPORT_EVERY = 12;

interface Done {
  t: number;
  ok: boolean;
  latency: number;
  code: string;
  kind: string;
}

interface Mark {
  t: number;
  name: string;
  value: number;
}

export interface Snapshot {
  t: number;
  inRate: number;
  okRate: number;
  err: number;
  p50: number;
  p95: number;
  inflight: number;
  ok: number;
  failed: number;
  cost: number;
}

const freshRuntime = (t: number): NodeRuntime => ({
  queue: [],
  busy: 0,
  slots: [],
  inbound: 0,
  down: false,
  downSince: 0,
  util: 0,
  handled: 0,
  bornAt: t,
});

export class Sim {
  t = 0;
  p: Params;
  mem: Memory = {};
  world!: World;
  entities = new Map<number, Entity>();
  nodes = new Map<string, NodeDef>();
  runtime = new Map<string, NodeRuntime>();
  /** Time of the last parameter change; lessons use it to judge only what happened since. */
  changedAt = 0;
  totals = { ok: 0, failed: 0, spawned: 0 };
  /** Bumped whenever stations appear, disappear or change, so the scene knows to redraw. */
  revision = 0;
  /** Finished journeys, oldest first. */
  traces: Trace[] = [];
  events: SimEvent[] = [];
  rng: () => number;

  private factory: WorldFactory;
  private nextId = 1;
  private hazard = new Map<string, { acc: number; next: number }>();
  private done: Done[] = [];
  private arrivals: number[] = [];
  private marks: Mark[] = [];
  private reported = new Map<string, number>();

  constructor(factory: WorldFactory, params: Params, seed = 7) {
    this.factory = factory;
    this.p = { ...params };
    this.rng = createRng(seed);
    this.rebuild();
  }

  // ---- Lesson-facing helpers -------------------------------------------------

  setParams(patch: Params): void {
    let changed = false;
    for (const key of Object.keys(patch)) if (this.p[key] !== patch[key]) changed = true;
    if (!changed) return;
    this.p = { ...this.p, ...patch };
    this.changedAt = this.t;
    this.rebuild();
  }

  num(key: string): number {
    return Number(this.p[key]);
  }

  /** Re-reads the lesson's map, keeping queues and work in progress of stations that stay. */
  rebuild(): void {
    this.world = this.factory(this.p, this.mem);
    const next = new Map(this.world.nodes.map((n) => [n.id, n]));
    const orphans: Entity[] = [];
    for (const id of this.nodes.keys()) {
      if (next.has(id)) continue;
      for (const e of this.entities.values()) if (e.node === id && e.state !== 'leave') orphans.push(e);
    }
    this.nodes = next;
    for (const id of next.keys()) if (!this.runtime.has(id)) this.runtime.set(id, freshRuntime(this.t));
    for (const id of [...this.runtime.keys()]) if (!next.has(id)) this.runtime.delete(id);
    // A station that was tidied away hands its visitors over instead of failing them.
    for (const e of orphans) this.dismiss(e);
    this.revision++;
  }

  rt(id: string): NodeRuntime {
    return this.runtime.get(id) ?? freshRuntime(this.t);
  }

  queue(id: string): number {
    return this.rt(id).queue.length;
  }

  util(id: string): number {
    return this.rt(id).util;
  }

  load(id: string): number {
    const r = this.rt(id);
    return r.queue.length + r.busy + r.inbound;
  }

  isDown(id: string): boolean {
    return this.rt(id).down;
  }

  downFor(id: string): number {
    const r = this.rt(id);
    return r.down ? this.t - r.downSince : 0;
  }

  /** What a balancer believes: a fresh crash goes unnoticed until the next health check. */
  looksHealthy(id: string): boolean {
    const r = this.runtime.get(id);
    if (!r) return false;
    return !r.down || this.t - r.downSince < HEALTH_CHECK_DELAY;
  }

  leastLoaded(ids: string[]): string | null {
    let best: string | null = null;
    let bestLoad = Infinity;
    for (const id of ids) {
      const slots = this.nodes.get(id)?.slots ?? 1;
      const load = this.load(id) / slots;
      if (load < bestLoad) {
        best = id;
        bestLoad = load;
      }
    }
    return best;
  }

  hasRoom(id: string): boolean {
    const r = this.runtime.get(id);
    if (!r || r.down) return false;
    return this.load(id) < (this.nodes.get(id)?.slots ?? 1);
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.rng() * items.length)]!;
  }

  chance(p: number): boolean {
    return this.rng() < p;
  }

  mark(name: string, value = 1): void {
    this.marks.push({ t: this.t, name, value });
    const key = `n:${name}`;
    this.mem[key] = (this.mem[key] ?? 0) + value;
  }

  /** Sum of a mark inside the rolling window. */
  recent(name: string, window = WINDOW): number {
    let sum = 0;
    for (const m of this.marks) if (m.name === name && m.t > this.t - window) sum += m.value;
    return sum;
  }

  /** Sum of a mark since the lesson was reset. */
  total(name: string): number {
    return this.mem[`n:${name}`] ?? 0;
  }

  average(name: string, window = WINDOW): number {
    let sum = 0;
    let n = 0;
    for (const m of this.marks)
      if (m.name === name && m.t > this.t - window) {
        sum += m.value;
        n++;
      }
    return n ? sum / n : 0;
  }

  /** hits / (hits + misses) in the window; 0 when nothing happened yet. */
  ratio(a: string, b: string, window = WINDOW): number {
    const x = this.recent(a, window);
    const total = x + this.recent(b, window);
    return total ? x / total : 0;
  }

  /** Error share for one kind of customer. */
  errorOf(kind: string): number {
    const list = this.done.filter((d) => d.kind === kind);
    return list.length ? list.filter((d) => !d.ok).length / list.length : 0;
  }

  codes(): Map<string, number> {
    const out = new Map<string, number>();
    for (const d of this.done) if (!d.ok) out.set(d.code, (out.get(d.code) ?? 0) + 1);
    return out;
  }

  note(text: string, tone: SimEvent['tone'] = 'info'): void {
    this.events.push({ t: this.t, tone, text });
    if (this.events.length > KEEP_EVENTS) this.events.shift();
  }

  kill(id: string): void {
    const r = this.runtime.get(id);
    const def = this.nodes.get(id);
    if (!r || !def || r.down) return;
    this.note(`${def.shop} sập`, 'bad');
    r.down = true;
    r.downSince = this.t;
    r.util = 0;
    for (const e of [...this.entities.values()]) {
      if (e.node !== id || e.returning || (e.state !== 'queue' && e.state !== 'serve' && e.state !== 'wait')) continue;
      this.apply(e, def.onKill?.(e, this) ?? { t: 'fail', code: '503' });
    }
    this.revision++;
  }

  revive(id: string): void {
    const r = this.runtime.get(id);
    if (!r?.down) return;
    r.down = false;
    this.note(`${this.nodes.get(id)?.shop ?? id} chạy lại`, 'good');
    this.revision++;
  }

  toggleDown(id: string): void {
    if (this.isDown(id)) this.revive(id);
    else this.kill(id);
  }

  /** Puts a new visitor or parcel on the map, starting at a source or a station. */
  spawn(from: string, spec: SpawnSpec): Entity | null {
    if (this.entities.size >= MAX_ENTITIES) return null;
    const origin = this.place(from);
    const e: Entity = {
      id: this.nextId++,
      look: spec.look ?? 'guest',
      kind: spec.kind ?? 'guest',
      data: { ...spec.data },
      born: this.t,
      source: from,
      evil: spec.evil ?? false,
      job: spec.job ?? false,
      pending: 0,
      callId: 0,
      worst: 'ok',
      deadline: Infinity,
      returning: false,
      result: 'ok',
      state: 'walk',
      node: spec.to,
      since: this.t,
      until: 0,
      slot: -1,
      x: origin.x,
      y: 0,
      z: origin.z,
      fromX: origin.x,
      fromZ: origin.z,
      toX: origin.x,
      toZ: origin.z,
      t0: this.t,
      t1: this.t,
      trace: [],
      depth: 0,
      open: -1,
    };
    this.entities.set(e.id, e);
    if (!e.job && !e.evil) {
      this.arrivals.push(this.t);
      this.totals.spawned++;
    }
    this.walk(e, spec.to);
    return e;
  }

  snapshot(): Snapshot {
    const lat = this.done
      .filter((d) => d.ok)
      .map((d) => d.latency)
      .sort((a, b) => a - b);
    const at = (q: number) => (lat.length ? lat[Math.min(lat.length - 1, Math.floor(q * lat.length))]! : 0);
    const ok = lat.length;
    const span = Math.max(1, Math.min(WINDOW, this.t));
    let inflight = 0;
    for (const e of this.entities.values()) if (e.state !== 'leave' && !e.parent && !e.job && !e.evil) inflight++;
    let cost = 0;
    for (const n of this.nodes.values()) cost += n.cost ?? 0;
    return {
      t: this.t,
      inRate: this.arrivals.length / span,
      okRate: ok / span,
      err: this.done.length ? (this.done.length - ok) / this.done.length : 0,
      p50: at(0.5),
      p95: at(0.95),
      inflight,
      ok: this.totals.ok,
      failed: this.totals.failed,
      cost,
    };
  }

  // ---- Clock -----------------------------------------------------------------

  /** Runs the clock forward by whole fixed steps. */
  advance(seconds: number): void {
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) this.step();
  }

  step(): void {
    this.t += DT;
    this.spawnArrivals();
    this.world.tick?.(this, DT);
    for (const e of [...this.entities.values()]) if (this.entities.has(e.id)) this.update(e);
    for (const def of this.nodes.values()) this.pump(def);
    this.settle();
  }

  private spawnArrivals(): void {
    for (const src of this.world.sources) {
      const rate = typeof src.rate === 'function' ? src.rate(this) : src.rate;
      let h = this.hazard.get(src.id);
      if (!h) {
        h = { acc: 0, next: this.exp() * 0.4 };
        this.hazard.set(src.id, h);
      }
      h.acc += Math.max(0, rate) * DT;
      while (h.acc >= h.next) {
        h.acc -= h.next;
        h.next = this.exp();
        const specs = src.spawn(this);
        for (const spec of Array.isArray(specs) ? specs : [specs]) this.spawn(src.id, spec);
      }
    }
  }

  private exp(): number {
    return -Math.log(1 - this.rng());
  }

  private update(e: Entity): void {
    switch (e.state) {
      case 'walk': {
        const k = e.t1 > e.t0 ? Math.min(1, (this.t - e.t0) / (e.t1 - e.t0)) : 1;
        e.x = e.fromX + (e.toX - e.fromX) * k;
        e.z = e.fromZ + (e.toZ - e.fromZ) * k;
        if (k >= 1) this.arrive(e);
        break;
      }
      case 'queue': {
        const patience = this.nodes.get(e.node)?.patience;
        if (patience && this.t - e.since > patience) this.apply(e, { t: 'fail', code: 'timeout' });
        break;
      }
      case 'serve':
        if (this.t >= e.until) {
          const def = this.nodes.get(e.node);
          this.runtime.get(e.node)!.handled++;
          this.apply(e, def?.run?.(e, this) ?? { t: 'ok' });
        }
        break;
      case 'wait':
        if (this.t >= e.deadline) this.resume(e, 'timeout');
        break;
      case 'leave': {
        const k = Math.min(1, (this.t - e.t0) / LEAVE_TIME);
        e.x = e.fromX + (e.toX - e.fromX) * k;
        e.z = e.fromZ + (e.toZ - e.fromZ) * k;
        if (k >= 1) this.entities.delete(e.id);
        break;
      }
    }
  }

  private arrive(e: Entity): void {
    if (e.returning) {
      this.span(e, null);
      this.entities.delete(e.id);
      this.answer(e);
      return;
    }
    const r = this.runtime.get(e.node);
    const def = this.nodes.get(e.node);
    if (!r || !def) return this.dismiss(e);
    r.inbound = Math.max(0, r.inbound - 1);
    if (r.down) return this.apply(e, { t: 'fail', code: '503' });
    const early = def.enter?.(e, this);
    if (early) return this.apply(e, early);
    const full = !def.pull && r.busy >= (def.slots ?? 1);
    if (full && r.queue.length >= (def.queueCap ?? 60)) return this.apply(e, { t: 'fail', code: '503' });
    if (def.pull && r.queue.length >= (def.queueCap ?? 400)) return this.apply(e, { t: 'fail', code: '503' });
    e.state = 'queue';
    e.since = this.t;
    this.span(e, 'queue');
    r.queue.push(e.id);
  }

  private pump(def: NodeDef): void {
    const r = this.runtime.get(def.id)!;
    if (r.down) return;
    if (def.pull) {
      while (r.queue.length) {
        const e = this.entities.get(r.queue[0]!);
        if (!e) {
          r.queue.shift();
          continue;
        }
        const to = def.pull(e, this);
        if (!to) break;
        r.handled++;
        this.apply(e, { t: 'go', to });
      }
      return;
    }
    const slots = def.slots ?? 1;
    while (r.queue.length && r.busy < slots) {
      const e = this.entities.get(r.queue.shift()!);
      if (!e) continue;
      let slot = r.slots.findIndex((s) => s === null || s === undefined);
      if (slot < 0) slot = r.slots.length;
      r.slots[slot] = e.id;
      r.busy++;
      e.slot = slot;
      e.state = 'serve';
      e.since = this.t;
      this.span(e, 'serve');
      const service = typeof def.service === 'function' ? def.service(e, this) : (def.service ?? 0);
      // Half a step early, so rounding to whole steps averages out instead of eating capacity.
      e.until = this.t + service - DT / 2;
    }
    if (Number.isFinite(slots)) r.util += (Math.min(1, r.busy / slots) - r.util) * (DT / 2.5);
  }

  // ---- Moving visitors around --------------------------------------------------

  private place(id: string): Vec2Like {
    return this.nodes.get(id) ?? this.world.sources.find((s) => s.id === id) ?? { x: 0, z: 0 };
  }

  /** Closes the current stretch of the journey and opens the next one. */
  private span(e: Entity, kind: Span['kind'] | null): void {
    const last = e.trace[e.open];
    if (last) last.t1 = this.t;
    if (!kind) return void (e.open = -1);
    e.open = e.trace.push({ node: e.node, kind, t0: this.t, t1: Infinity, depth: e.depth }) - 1;
  }

  private walk(e: Entity, to: string): void {
    const target = this.place(to);
    const side = e.look === 'parcel' || e.look === 'ticket' || e.look === 'sync' ? 0 : 1;
    // People stop in front of a counter; parcels go straight in.
    const reach = this.nodes.has(to) && side ? 1.5 : 0.7;
    const dx = target.x - e.x;
    const dz = target.z - e.z;
    const dist = Math.hypot(dx, dz) || 1;
    const go = Math.max(0, dist - reach) / dist;
    e.state = 'walk';
    e.node = to;
    e.since = this.t;
    e.fromX = e.x;
    e.fromZ = e.z;
    e.toX = e.x + dx * go;
    e.toZ = e.z + dz * go;
    e.t0 = this.t;
    const hop = this.world.hop;
    const trip = hop ? (side ? hop.walk : hop.parcel) : (dist * go) / (side ? WALK_SPEED : PARCEL_SPEED);
    e.t1 = this.t + trip;
    this.span(e, 'walk');
    if (!e.returning) {
      const r = this.runtime.get(to);
      if (r) r.inbound++;
    }
  }

  private release(e: Entity): void {
    const r = this.runtime.get(e.node);
    if (!r) return;
    if (e.state === 'queue') {
      const i = r.queue.indexOf(e.id);
      if (i >= 0) r.queue.splice(i, 1);
    } else if ((e.state === 'serve' || e.state === 'wait') && e.slot >= 0) {
      if (r.slots[e.slot] === e.id) {
        r.slots[e.slot] = null;
        r.busy = Math.max(0, r.busy - 1);
      }
      e.slot = -1;
    }
  }

  private apply(e: Entity, step: Step): void {
    if (step.t === 'call') {
      const targets = Array.isArray(step.to) ? step.to : [step.to];
      e.state = 'wait';
      e.since = this.t;
      this.span(e, 'wait');
      e.pending = targets.length;
      e.worst = 'ok';
      e.callId++;
      e.deadline = step.timeout === undefined ? Infinity : this.t + step.timeout;
      const here = this.place(e.node);
      for (const to of targets) {
        const child = this.spawn(e.node, { to, look: 'parcel', kind: e.kind, job: true });
        if (!child) {
          e.pending--;
          e.worst = 'fail';
          continue;
        }
        child.trace = e.trace;
        child.depth = e.depth + 1;
        child.open = -1;
        this.span(child, 'walk');
        child.parent = e.id;
        child.callId = e.callId;
        child.data = e.data;
        child.x = child.fromX = here.x;
        child.z = child.fromZ = here.z;
      }
      if (e.pending === 0) this.resume(e, 'fail');
      return;
    }
    this.release(e);
    if (step.t === 'go') return this.walk(e, step.to);
    this.finish(e, step.t, step.t === 'ok' ? '200' : step.code);
  }

  private finish(e: Entity, outcome: 'ok' | 'fail' | 'block', code: string): void {
    if (e.parent !== undefined) {
      const parent = this.entities.get(e.parent);
      if (!parent || parent.state !== 'wait' || parent.callId !== e.callId) {
        // Nobody is waiting any more: the work was wasted.
        this.span(e, null);
        this.entities.delete(e.id);
        this.mark('wasted');
        return;
      }
      e.result = outcome === 'ok' ? 'ok' : 'fail';
      e.outcome = outcome;
      e.returning = true;
      this.walk(e, parent.node);
      return;
    }
    e.outcome = outcome;
    this.span(e, null);
    if (!e.job) this.keep(e, outcome, code);
    if (e.job) {
      this.mark(`${e.kind}:${outcome}`);
      this.mark(`${e.kind}:time`, this.t - e.born);
    } else if (e.evil) {
      this.mark(`evil:${outcome}`);
    } else if (outcome !== 'block') {
      const ok = outcome === 'ok';
      this.done.push({ t: this.t, ok, latency: this.t - e.born, code, kind: e.kind });
      if (ok) this.totals.ok++;
      else this.totals.failed++;
      this.mark(`code:${code}`);
    }
    e.data.code = code;
    this.leave(e);
  }

  private keep(e: Entity, outcome: Trace['outcome'], code: string): void {
    this.traces.push({
      id: e.id,
      kind: e.kind,
      evil: e.evil,
      t0: e.born,
      t1: this.t,
      outcome,
      code,
      spans: e.trace,
    });
    if (this.traces.length > KEEP_TRACES) this.traces.shift();
    if (outcome !== 'fail' || e.evil) return;
    const key = `${e.node}:${code}`;
    const before = this.reported.get(key);
    this.reported.set(key, this.t);
    if (before === undefined || this.t - before > REPORT_EVERY)
      this.note(`${this.nodes.get(e.node)?.shop ?? 'Đầu ngõ'}: khách bắt đầu bỏ về, mã ${code}`, 'bad');
  }

  private leave(e: Entity): void {
    e.state = 'leave';
    e.since = e.t0 = this.t;
    e.fromX = e.x;
    e.fromZ = e.z;
    // Happy visitors walk off towards the viewer, the others drift back the way they came.
    e.toX = e.x + (e.outcome === 'ok' ? 0.6 : -1.6);
    e.toZ = e.z + 2.4;
  }

  /** Removes a visitor whose station no longer exists without blaming anyone. */
  private dismiss(e: Entity): void {
    if (e.parent !== undefined) {
      e.result = 'fail';
      this.entities.delete(e.id);
      this.answer(e);
      return;
    }
    e.slot = -1;
    e.outcome = 'block';
    this.leave(e);
  }

  private answer(child: Entity): void {
    const parent = this.entities.get(child.parent!);
    if (!parent || parent.state !== 'wait' || parent.callId !== child.callId) return;
    if (child.result !== 'ok') parent.worst = child.result;
    parent.pending--;
    if (parent.pending <= 0) this.resume(parent, parent.worst);
  }

  private resume(e: Entity, result: CallResult): void {
    e.callId++;
    e.deadline = Infinity;
    const def = this.nodes.get(e.node);
    if (!def) return this.dismiss(e);
    const step = def.resume?.(e, this, result);
    this.apply(e, step ?? (result === 'ok' ? { t: 'ok' } : { t: 'fail', code: result === 'timeout' ? '504' : '502' }));
  }

  /** Drops samples that left the window. */
  private settle(): void {
    const old = this.t - WINDOW;
    while (this.done.length && this.done[0]!.t <= old) this.done.shift();
    while (this.arrivals.length && this.arrivals[0]! <= old) this.arrivals.shift();
    // Marks are also used with longer windows (up to a minute).
    while (this.marks.length && this.marks[0]!.t <= this.t - 60) this.marks.shift();
  }

  /** Clears the rolling window, e.g. before judging a fresh attempt. */
  forget(): void {
    this.done = [];
    this.marks = [];
  }
}

interface Vec2Like {
  x: number;
  z: number;
}
