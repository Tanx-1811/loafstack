import { describe, expect, it } from 'vitest';
import { measure, sweep } from '../../src/sim/measure.ts';
import { BRIEFS, TEMPLATES } from '../../src/workshop/briefs.ts';
import { CATALOG, KINDS } from '../../src/workshop/catalog.ts';
import {
  add,
  canAdd,
  decode,
  encode,
  link,
  linkProblem,
  make,
  move,
  remove,
  tidy,
  unlink,
  type Design,
} from '../../src/workshop/design.ts';
import { blow, breakable, costOf, inspect, judge, worldOf } from '../../src/workshop/judge.ts';

const traffic = { khach: 3, tinh: 20, dat: 20, bot: 0 };

describe('đề trong xưởng', () => {
  it.each(BRIEFS.map((b) => [b.id, b] as const))('%s: lời giải mẫu đạt, bản đầu bài thì chưa', (_id, b) => {
    expect(judge(b.solution, b).filter((g) => !g.ok)).toEqual([]);
    expect(judge(b.start, b).every((g) => g.ok)).toBe(false);
    expect(inspect(b.solution).filter((f) => f.tone === 'bad')).toEqual([]);
  });
});

describe('bản vẽ', () => {
  const all: [string, Design][] = [
    ...TEMPLATES.map((t): [string, Design] => [t.id, t.design]),
    ...BRIEFS.map((b): [string, Design] => [b.id, b.solution]),
  ];

  it.each(all)('%s: chép ra chữ rồi đọc lại vẫn y nguyên', (_id, d) => {
    const back = decode(encode(d))!;
    expect(encode(back)).toBe(encode(d));
    expect(back.links).toHaveLength(d.links.length);
    expect(costOf(back)).toBe(costOf(d));
  });

  it.each(all)('%s: xếp ngay ngắn thì không món nào đè lên nhau', (_id, d) => {
    const t = tidy(d);
    for (const a of t.pieces)
      for (const b of t.pieces) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.3);
  });

  it('đọc chữ bậy bạ thì không vỡ', () => {
    for (const text of ['', '!!!', '99_1_1_1!0_0', 'a_b_c_d', '0_0_0_0!0_0~5_9~x_y', '0_1e999_0_0'])
      expect(() => decode(text)).not.toThrow();
    expect(decode('4_0_0_0')).toBeNull();
    const d = decode('0_0_0_0~4_999_-999_77!0_1')!;
    expect(d.pieces[1]).toMatchObject({ x: 15, z: -9, size: 2 });
  });

  it('không cho nối sai chiều, nối trùng, hoặc nối thành vòng', () => {
    const d = make({ app: 2, db: 1 }, 'nguoi>app1 app1>db1');
    expect(linkProblem(d, 'app1', 'db1')).toContain('đã nối');
    expect(linkProblem(d, 'db1', 'app1')).toContain('chiều ngược lại');
    expect(linkProblem(d, 'app1', 'app1')).not.toBeNull();
    const chain = link(d, 'app1', 'app2');
    expect(linkProblem(chain, 'app2', 'app1')).toContain('vòng tròn');
    expect(link(chain, 'app2', 'app1')).toBe(chain);
    expect(unlink(chain, 'app1', 'app2').links).toEqual(d.links);
  });

  it('bỏ một món thì đường tới nó cũng mất, và mã của nó dùng lại được', () => {
    const d = make({ app: 2, db: 1 }, 'nguoi>app* app*>db1');
    const less = remove(d, 'app1');
    expect(less.links.flat()).not.toContain('app1');
    expect(add(less, 'app').id).toBe('app1');
  });

  it('mỗi loại có giới hạn', () => {
    let d: Design = { pieces: [], links: [] };
    for (const k of KINDS) while (canAdd(d, k)) d = add(d, k).design;
    for (const k of KINDS) expect(d.pieces.filter((p) => p.kind === k).length).toBeLessThanOrEqual(CATALOG[k].max);
  });

  it('dời chỗ không đổi kết quả', () => {
    const d = TEMPLATES[1]!.design;
    let far = d;
    for (const [i, p] of d.pieces.entries()) far = move(far, p.id, i % 2 ? 14 : -14, (i % 5) * 4 - 8);
    expect(measure(worldOf(far), traffic)).toEqual(measure(worldOf(d), traffic));
  });
});

describe('soát và phá', () => {
  it('chỉ ra đúng chỗ hỏng một mình', () => {
    const d = make({ lb: 1, app: 3, db: 1 }, 'nguoi>lb1 lb1>app* app*>db1');
    const text = inspect(d)
      .map((f) => f.text)
      .join(' ');
    expect(text).toContain('Người điều phối');
    expect(text).toContain('Kho');
    expect(text).not.toMatch(/nghỉ:.*Xe/);
  });

  it('lời cảnh báo khớp với lúc phá thật', () => {
    for (const b of BRIEFS) {
      const warned = inspect(b.solution).find((f) => f.text.startsWith('Hỏng một mình'))?.text ?? '';
      for (const id of breakable(b.solution)) {
        const r = blow(b.solution, b.params, id);
        if (warned.includes(r.name)) expect(r.err, `${b.id}: ${r.name}`).toBeGreaterThan(0.1);
        else if (id !== 'worker1') expect(r.verdict, `${b.id}: ${r.name}`).not.toBe('dead');
      }
    }
  });

  it('kho phụ lên thay khi kho chính sập', () => {
    const one = make({ app: 2, db: 1 }, 'nguoi>app* app*>db1');
    const two = make({ app: 2, db: 1, replica: 1 }, 'nguoi>app* app*>db1 db1>replica1');
    expect(blow(one, traffic, 'db1').verdict).toBe('dead');
    expect(blow(two, { ...traffic, khach: 1.5 }, 'db1').err).toBeLessThan(0.05);
  });

  it('chưa nối tới đâu thì báo, không chạy bừa', () => {
    const d = make({ app: 1 }, 'app1>app1');
    expect(inspect(d)[0]).toMatchObject({ tone: 'bad', piece: 'nguoi' });
    expect(measure(worldOf(d), traffic).inRate).toBe(0);
  });
});

describe('thử tải', () => {
  it.each([...TEMPLATES.map((t) => [t.id, t.design] as const), ...BRIEFS.map((b) => [b.id, b.start] as const)])(
    '%s: càng đông thì lỗi không giảm, nên biểu đồ không đánh lừa người xem',
    async (_id, design) => {
      const points = await sweep(worldOf(design), traffic, 'khach', [2, 3, 4, 5, 6, 8, 10], () => {});
      for (const [i, p] of points.entries())
        if (i) expect(p.err, `${points[i - 1]!.x} rồi ${p.x} khách/giây`).toBeGreaterThan(points[i - 1]!.err - 0.03);
    },
  );
});
