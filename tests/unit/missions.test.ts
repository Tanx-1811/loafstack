import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../src/lessons/index.ts';
import { applyStep, JUDGE_EVERY, MissionTracker } from '../../src/lessons/run.ts';
import { street, type Playable } from '../../src/lessons/street.ts';
import { defaults, type Mission } from '../../src/lessons/types.ts';
import { DT, Sim } from '../../src/sim/engine.ts';

const LIMIT = 75;

/** Plays a scene and returns the time the mission was completed, or null. */
function play(scene: Playable, mission: Mission, withDemo: boolean, seed: number): number | null {
  const s = new Sim(scene.world, defaults(scene), seed);
  const tracker = new MissionTracker([mission]);
  const steps = withDemo ? [...mission.demo] : [];
  let wait = 0;
  let sinceJudge = 0;
  while (s.t < LIMIT) {
    while (steps.length && wait <= 0) wait += applyStep(s, steps.shift()!, scene.actions);
    s.step();
    wait -= DT;
    sinceJudge += DT;
    if (sinceJudge >= JUDGE_EVERY) {
      if (tracker.update(s, s.snapshot(), sinceJudge).length) return s.t;
      sinceJudge = 0;
    }
  }
  return null;
}

const SEEDS = [7, 21, 99];

describe.each(LESSONS.map((l) => [l.id, l] as const))('%s', (_id, lesson) => {
  it.each(lesson.missions.map((m) => [m.id, m] as const))('lời giải mẫu hoàn thành nhiệm vụ "%s"', (_m, mission) => {
    const times = SEEDS.map((seed) => play(lesson, mission, true, seed));
    expect(
      times.every((t) => t !== null),
      `thời điểm xong: ${times}`,
    ).toBe(true);
  });

  it.each(lesson.missions.map((m) => [m.id, m] as const))('không tự xong "%s" khi chưa làm gì', (_m, mission) => {
    expect(play(lesson, mission, false, 7)).toBeNull();
  });
});

describe('phố của bạn', () => {
  it.each(street.missions.map((m) => [m.id, m] as const))('dàn dựng mẫu chịu được "%s"', (_m, mission) => {
    const times = SEEDS.map((seed) => play(street, mission, true, seed));
    expect(
      times.every((t) => t !== null),
      `thời điểm xong: ${times}`,
    ).toBe(true);
  });

  it('một xe không chịu nổi 100 triệu khách', () => {
    const s = new Sim(street.world, { ...defaults(street), muc: 7 });
    s.advance(40);
    expect(s.snapshot().err).toBeGreaterThan(0.4);
  });
});
