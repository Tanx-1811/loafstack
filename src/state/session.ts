import { applyStep, JUDGE_EVERY, MissionTracker } from '../lessons/run.ts';
import type { Playable } from '../lessons/street.ts';
import { defaults, type DemoStep, type Mission } from '../lessons/types.ts';
import { DT, Sim, type Snapshot } from '../sim/engine.ts';
import type { Params } from '../sim/types.ts';

const PUBLISH_EVERY = 0.2;
/** Two minutes of half-second samples; the small sparklines show the last quarter. */
const HISTORY = 240;
const HISTORY_EVERY = 0.5;

/** One running scene: the simulation plus everything the screen shows about it. */
export class Session {
  sim: Sim;
  snap: Snapshot;
  tracker: MissionTracker;
  paused = false;
  speed = 1;
  demo: { mission: Mission; steps: DemoStep[]; wait: number; say: string } | null = null;
  history = new Map<string, number[]>();
  readonly scene: Playable;
  onMission?: (m: Mission) => void;

  private seed: number;
  private debt = 0;
  private sinceJudge = 0;
  private sinceHistory = 0;
  private sincePublish = 0;
  private version = 0;
  private listeners = new Set<() => void>();

  constructor(scene: Playable, options: { params?: Params; done?: string[]; seed?: number } = {}) {
    this.scene = scene;
    this.seed = options.seed ?? 7;
    this.sim = new Sim(scene.world, { ...defaults(scene), ...options.params }, this.seed);
    this.snap = this.sim.snapshot();
    this.tracker = new MissionTracker(scene.missions, options.done);
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getVersion = (): number => this.version;

  publish(): void {
    this.snap = this.sim.snapshot();
    this.version++;
    for (const fn of this.listeners) fn();
  }

  /** Called once per animation frame with real seconds. */
  frame(dt: number): void {
    if (this.paused) return;
    // A hidden tab or a slow machine must not cause a burst of catching up.
    this.debt = Math.min(this.debt + Math.min(dt, 0.1) * this.speed, 0.5);
    while (this.debt >= DT) {
      this.debt -= DT;
      this.tick();
    }
    this.sincePublish += dt;
    if (this.sincePublish >= PUBLISH_EVERY) {
      this.sincePublish = 0;
      this.publish();
    }
  }

  /** The station list changed from outside, e.g. in the workshop. */
  redraw(): void {
    this.sim.rebuild();
    this.publish();
  }

  /** Jumps ahead without drawing. */
  skip(seconds: number): void {
    for (let i = 0; i < Math.round(seconds / DT); i++) this.tick();
    this.publish();
  }

  private tick(): void {
    if (this.demo) {
      const d = this.demo;
      while (d.steps.length && d.wait <= 0) {
        const step = d.steps.shift()!;
        if ('say' in step && step.say) d.say = step.say;
        d.wait += applyStep(this.sim, step, this.scene.actions);
      }
      d.wait -= DT;
    }
    this.sim.step();
    this.sinceJudge += DT;
    if (this.sinceJudge >= JUDGE_EVERY) {
      const snap = this.sim.snapshot();
      for (const m of this.tracker.update(this.sim, snap, this.sinceJudge)) {
        if (this.demo?.mission.id === m.id) this.demo = null;
        this.onMission?.(m);
      }
      this.sinceJudge = 0;
    }
    this.sinceHistory += DT;
    if (this.sinceHistory >= HISTORY_EVERY) {
      this.sinceHistory = 0;
      const snap = this.sim.snapshot();
      for (const r of this.scene.readouts) {
        if (!r.spark) continue;
        const list = this.history.get(r.id) ?? [];
        list.push(r.spark(this.sim, snap));
        if (list.length > HISTORY) list.shift();
        this.history.set(r.id, list);
      }
    }
  }

  set(patch: Params): void {
    this.demo = null;
    this.sim.setParams(patch);
    this.publish();
  }

  act(id: string): void {
    this.scene.actions?.find((a) => a.id === id)?.run(this.sim);
    this.publish();
  }

  toggleDown(id: string): void {
    this.sim.toggleDown(id);
    this.publish();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.publish();
  }

  setSpeed(speed: number): void {
    this.speed = speed;
    this.publish();
  }

  /** Empties the street. Keeps the current settings unless asked otherwise. */
  reset(toDefaults = false): void {
    const params = toDefaults ? defaults(this.scene) : this.sim.p;
    this.sim = new Sim(this.scene.world, params, ++this.seed);
    this.tracker.forget();
    this.history.clear();
    this.demo = null;
    this.debt = 0;
    this.publish();
  }

  playDemo(mission: Mission): void {
    this.reset(true);
    this.paused = false;
    this.demo = { mission, steps: [...mission.demo], wait: 0, say: '' };
    this.publish();
  }

  stopDemo(): void {
    this.demo = null;
    this.publish();
  }
}
