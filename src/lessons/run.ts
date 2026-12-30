import { DT, Sim, type Snapshot } from '../sim/engine.ts';
import type { ActionDef, DemoStep, Mission } from './types.ts';

/** Tracks how long each mission's condition has been true. */
export class MissionTracker {
  held = new Map<string, number>();
  done = new Set<string>();
  private missions: Mission[];

  constructor(missions: Mission[], already: Iterable<string> = []) {
    this.missions = missions;
    for (const id of already) this.done.add(id);
  }

  /** Returns the missions completed by this update. */
  update(s: Sim, snap: Snapshot, dt: number): Mission[] {
    const fresh: Mission[] = [];
    for (const m of this.missions) {
      if (this.done.has(m.id)) continue;
      const held = m.check(s, snap) ? (this.held.get(m.id) ?? 0) + dt : 0;
      this.held.set(m.id, held);
      if (held > 0 && held >= (m.hold ?? 0)) {
        this.done.add(m.id);
        fresh.push(m);
      }
    }
    return fresh;
  }

  progress(m: Mission): number {
    if (this.done.has(m.id)) return 1;
    return m.hold ? Math.min(1, (this.held.get(m.id) ?? 0) / m.hold) : 0;
  }

  forget(): void {
    this.held.clear();
  }
}

export function applyStep(s: Sim, step: DemoStep, actions: ActionDef[] = []): number {
  if ('wait' in step) return step.wait;
  if ('set' in step) s.setParams(step.set);
  else if ('act' in step) actions.find((a) => a.id === step.act)?.run(s);
  else if ('kill' in step) s.kill(step.kill);
  else s.revive(step.revive);
  return 0;
}

/** How often missions are judged, in simulated seconds. */
export const JUDGE_EVERY = DT * 6;
