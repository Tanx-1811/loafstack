import { describe, expect, it } from 'vitest';
import { lessonById } from '../../src/lessons/index.ts';
import { defaults } from '../../src/lessons/types.ts';
import { ACTIONS, CALM, isRight, isWell, NIGHTS, nightScene, starsOf, STEADY } from '../../src/oncall/nights.ts';
import { Sim } from '../../src/sim/engine.ts';

const SEEDS = [7, 21, 99];

function recovers(night: (typeof NIGHTS)[number], actionId: string | null, seed: number): boolean {
  const scene = nightScene(night);
  const s = new Sim(scene.world, defaults(scene), seed);
  s.advance(CALM + 18);
  const a = ACTIONS.find((x) => x.id === actionId);
  a?.run(s, a.on ? (night.target ?? 'app1') : undefined);
  let steady = 0;
  for (let t = 0; t < 45; t += 0.5) {
    s.advance(0.5);
    steady = isWell(night, s, s.snapshot()) ? steady + 0.5 : 0;
    if (steady >= STEADY) return true;
  }
  return false;
}

describe.each(NIGHTS.map((n) => [n.id, n] as const))('ca trực %s', (_id, night) => {
  it('trước sự cố thì tiệm khoẻ', () => {
    for (const seed of SEEDS) {
      const scene = nightScene(night);
      const s = new Sim(scene.world, defaults(scene), seed);
      s.advance(CALM - 0.1);
      expect(s.snapshot().err).toBe(0);
    }
  });

  it('cách chữa đúng thì khỏi, để mặc thì không', () => {
    for (const seed of SEEDS) {
      expect(recovers(night, night.fix, seed), `hạt giống ${seed}`).toBe(true);
      expect(recovers(night, null, seed), `hạt giống ${seed}, không làm gì`).toBe(false);
    }
  });

  it('mọi cách chữa khác đều không khỏi', () => {
    const lucky = ACTIONS.filter((a) => !isRight(night, a.id, night.target)).filter((a) => recovers(night, a.id, 7));
    expect(lucky.map((a) => a.id)).toEqual([]);
  });

  it('có bài học đi kèm và lời gọi không lộ nguyên nhân', () => {
    expect(lessonById(night.lesson)).toBeDefined();
    expect(night.call).not.toContain(night.title);
    expect(night.diary.length).toBeGreaterThanOrEqual(2);
  });
});

it('cho nhầm xe nghỉ thì không tính là đúng', () => {
  const slow = NIGHTS.find((n) => n.target)!;
  expect(isRight(slow, slow.fix, 'app1')).toBe(false);
  expect(isRight(slow, slow.fix, slow.target)).toBe(true);
});

it('sao giảm dần theo thời gian và số lần chữa nhầm', () => {
  expect([starsOf(30, 0), starsOf(30, 1), starsOf(100, 0), starsOf(30, 2), starsOf(300, 0)]).toEqual([3, 2, 2, 1, 1]);
});
