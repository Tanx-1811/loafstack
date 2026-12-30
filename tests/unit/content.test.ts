import { describe, expect, it } from 'vitest';
import { lessonById, LESSONS, TRACKS } from '../../src/lessons/index.ts';
import { GROWTH, LEVELS, street } from '../../src/lessons/street.ts';
import { defaults } from '../../src/lessons/types.ts';
import { review } from '../../src/lib/feynman.ts';
import { mentions, plain } from '../../src/lib/text.ts';
import { Sim } from '../../src/sim/engine.ts';

describe('nội dung bài học', () => {
  it('mã bài không trùng, đủ ba lộ trình', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const t of TRACKS) expect(LESSONS.some((l) => l.track === t.id)).toBe(true);
  });

  it.each(LESSONS.map((l) => [l.id, l] as const))('%s: câu hỏi, tham số và bản đồ hợp lệ', (_id, l) => {
    for (const q of l.quiz) {
      expect(q.options[q.answer]).toBeDefined();
      expect(new Set(q.options).size).toBe(q.options.length);
    }
    expect(l.quiz.length).toBeGreaterThanOrEqual(3);
    const known = new Set(l.params.map((p) => p.id));
    for (const m of l.missions)
      for (const step of m.demo) {
        if ('set' in step) for (const k of Object.keys(step.set)) expect(known.has(k), `${m.id}: ${k}`).toBe(true);
        if ('act' in step) expect(l.actions?.some((a) => a.id === step.act)).toBe(true);
      }
    const s = new Sim(l.world, defaults(l));
    const places = new Set([...s.nodes.keys(), ...s.world.sources.map((x) => x.id)]);
    for (const [a, b] of s.world.links) expect(places.has(a) && places.has(b), `${a} → ${b}`).toBe(true);
  });

  it.each(LESSONS.map((l) => [l.id, l] as const))('%s: bài giảng mẫu qua được chính phần kiểm của mình', (_id, l) => {
    const r = review(l.explain.sample, l);
    expect(r.missing.map((m) => m.label)).toEqual([]);
    expect(r.jargon).toEqual([]);
    expect(r.verdict).toBe('clear');
  });

  it('mỗi mốc tăng trưởng trỏ tới một bài có thật và dựng được phố', () => {
    expect(GROWTH.length).toBe(LEVELS.length);
    for (const g of GROWTH) {
      expect(LESSONS.some((l) => l.id === g.lesson)).toBe(true);
      const s = new Sim(street.world, { ...defaults(street), ...g.params });
      const places = new Set([...s.nodes.keys(), ...s.world.sources.map((x) => x.id)]);
      for (const [a, b] of s.world.links) expect(places.has(a) && places.has(b), `${a} → ${b}`).toBe(true);
    }
  });
});

describe('kiểm phần giảng lại', () => {
  it('bỏ dấu và so theo nguyên từ', () => {
    expect(plain('Hàng đợi, Đà Nẵng!')).toBe('hang doi da nang');
    expect(mentions(plain('khách bỏ về'), 'bo ve')).toBe(true);
    expect(mentions(plain('khách bỏ vềnh'), 'bo ve')).toBe(false);
  });

  it('nhắc khi viết quá ngắn, thiếu ý, hoặc dùng từ chuyên môn', () => {
    const l = LESSONS[0]!;
    expect(review('ngắn quá', l).verdict).toBe('short');
    const long =
      'Hôm nay trời đẹp và tôi đi dạo quanh hồ cùng với mấy người bạn cũ rồi ghé quán uống nước mía rất ngon trước khi trở về nhà ngủ một giấc thật dài';
    expect(review(long, l).verdict).toBe('gaps');
    expect(review(`${l.explain.sample} Đó là throughput của server.`, l).jargon).toEqual(
      expect.arrayContaining(['throughput', 'server']),
    );
  });
});

describe('con số trên màn hình', () => {
  const shown = (text: string) => Number(/[\d.,]+/.exec(text)![0].replace(',', '.'));

  it('khách/giây × thời gian làm một ổ = mức bận, đúng như công thức trong bài', () => {
    const l = lessonById('mot-xe')!;
    const p = { ...defaults(l), khach: 0.6, lam: 1.1 };
    const text = (id: string) => {
      const def = l.params.find((d) => d.id === id)!;
      return def.type === 'range' ? def.format!(p[id as 'khach' | 'lam']) : '';
    };
    const s = new Sim(l.world, p, 5);
    let busy = 0;
    s.advance(20);
    for (let i = 0; i < 600; i++) {
      s.advance(1);
      busy += s.util(s.world.nodes[0]!.id);
    }
    expect(busy / 600).toBeCloseTo(shown(text('khach')) * shown(text('lam')), 1);
  });

  it('không nơi nào trong cảnh còn hiện mili giây', () => {
    for (const l of [...LESSONS, street]) {
      const s = new Sim(l.world, defaults(l), 1);
      s.advance(12);
      const snap = s.snapshot();
      const all = [
        ...l.readouts.map((r) => r.value(s, snap)),
        ...l.params.map((d) => (d.type === 'range' && d.format ? d.format(d.def) : '')),
        ...l.missions.flatMap((m) => [m.text, m.hint]),
        ...s.world.nodes.map((n) => n.about),
      ];
      expect(
        all.filter((t) => /\bms\b/.test(t)),
        l.id,
      ).toEqual([]);
    }
  });
});
