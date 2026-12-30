import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../src/lessons/index.ts';
import { liftLabels, type Label } from '../../src/scene/layout.ts';
import { nextLesson, weekOf } from '../../src/state/progress.ts';

const at = (left: number, bottom: number, w = 60, h = 30): Label => ({ left, bottom, w, h });
const clash = (list: Label[], lifts: number[]) =>
  list.some((a, i) =>
    list.some((b, j) => {
      if (i >= j) return false;
      const [p, q] = [a.bottom - lifts[i]!, b.bottom - lifts[j]!];
      return a.left < b.left + b.w && b.left < a.left + a.w && p - a.h < q && q - b.h < p;
    }),
  );

describe('nhãn trong cảnh', () => {
  it('để yên khi không chạm nhau', () => {
    expect(liftLabels([at(0, 100), at(80, 100), at(0, 60)])).toEqual([0, 0, 0]);
  });

  it('cái đứng trước giữ chỗ, cái phía sau nhích lên', () => {
    const list = [at(0, 90), at(10, 100)];
    const lifts = liftLabels(list);
    expect(lifts[1]).toBe(0);
    expect(lifts[0]).toBeGreaterThan(0);
    expect(clash(list, lifts)).toBe(false);
  });

  it('nhích xong không đè lên cái thứ ba', () => {
    const list = [at(0, 100), at(5, 95), at(10, 68)];
    expect(clash(list, liftLabels(list))).toBe(false);
  });

  it('không bay xa khỏi toà nhà của nó', () => {
    const pile = Array.from({ length: 9 }, (_, i) => at(i, 100 - i));
    for (const lift of liftLabels(pile)) expect(lift).toBeLessThanOrEqual(72);
  });
});

describe('trang chủ cho người đang học', () => {
  const saved = { missions: {}, answers: {}, notes: {} };
  it('bài dở được đưa lên trước bài chưa học', () => {
    expect(nextLesson(saved).id).toBe(LESSONS[0]!.id);
    const third = LESSONS[2]!;
    expect(nextLesson({ ...saved, missions: { [third.id]: [third.missions[0]!.id] } }).id).toBe(third.id);
  });

  it('bảy ngày gần nhất, hôm nay ở cuối', () => {
    const week = weekOf([100, 98, 90], 100);
    expect(week.map((d) => d.day)).toEqual([94, 95, 96, 97, 98, 99, 100]);
    expect(week.filter((d) => d.done).map((d) => d.day)).toEqual([98, 100]);
  });
});
