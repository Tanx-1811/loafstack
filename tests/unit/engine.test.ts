import { describe, expect, it } from 'vitest';
import { Sim } from '../../src/sim/engine.ts';
import type { NodeDef, WorldFactory } from '../../src/sim/types.ts';

const shop =
  (rate: number, node: Partial<NodeDef>, extra: NodeDef[] = []): WorldFactory =>
  () => ({
    sources: [{ id: 'src', x: -6, z: 0, shop: '', tech: '', rate, spawn: () => ({ to: 'a' }) }],
    nodes: [{ id: 'a', model: 'cart', x: 0, z: 0, shop: '', tech: '', about: '', ...node }, ...extra],
    links: [],
  });

describe('engine', () => {
  it('không vượt quá công suất: slots / thời gian phục vụ', () => {
    const s = new Sim(shop(10, { slots: 2, service: 0.5, queueCap: 5 }), {});
    s.advance(60);
    expect(s.snapshot().okRate).toBeGreaterThan(3.6);
    expect(s.snapshot().okRate).toBeLessThanOrEqual(4.1);
    expect(s.util('a')).toBeGreaterThan(0.95);
  });

  it('theo định luật Little: số khách ≈ thông lượng × thời gian ở lại', () => {
    const s = new Sim(shop(2, { slots: 4, service: 1 }), {}, 3);
    let sum = 0;
    let n = 0;
    s.advance(30);
    for (let i = 0; i < 400; i++) {
      s.advance(0.5);
      sum += s.snapshot().inflight;
      n++;
    }
    const lambda = s.totals.ok / s.t;
    const snap = s.snapshot();
    expect(sum / n / (lambda * snap.p50)).toBeGreaterThan(0.8);
    expect(sum / n / (lambda * snap.p50)).toBeLessThan(1.25);
  });

  it('chạy lại cùng hạt giống cho cùng kết quả', () => {
    const run = () => {
      const s = new Sim(shop(3, { slots: 2, service: 0.6 }), {}, 42);
      s.advance(40);
      return [s.totals.ok, s.totals.failed, s.snapshot().p95];
    };
    expect(run()).toEqual(run());
  });

  it('không làm rơi khách nào: vào = xong + hỏng + còn trong tiệm', () => {
    const s = new Sim(shop(6, { slots: 2, service: 0.6, queueCap: 6, patience: 3 }), {}, 5);
    for (let i = 0; i < 40; i++) {
      s.advance(1);
      if (i === 20) s.kill('a');
      if (i === 26) s.revive('a');
      expect(s.totals.spawned).toBe(s.totals.ok + s.totals.failed + s.snapshot().inflight);
    }
  });

  it('hết giờ chờ thì bên gọi được thả ra, việc bên kia thành công cốc', () => {
    const slow: NodeDef = { id: 'b', model: 'annex', x: 4, z: 0, shop: '', tech: '', about: '', slots: 9, service: 20 };
    const s = new Sim(shop(1, { slots: 3, service: 0.1, run: () => ({ t: 'call', to: 'b', timeout: 1 }) }, [slow]), {});
    s.advance(40);
    expect(s.codes().get('504')).toBeGreaterThan(5);
    expect(s.total('wasted')).toBeGreaterThan(5);
    expect(s.rt('a').busy).toBeLessThanOrEqual(3);
  });

  it('gọi nhiều nơi thì chỉ xong khi mọi nơi trả lời', () => {
    const far = (id: string, service: number): NodeDef => ({
      id,
      model: 'annex',
      x: 4,
      z: 0,
      shop: '',
      tech: '',
      about: '',
      slots: 9,
      service,
    });
    const s = new Sim(
      shop(0.5, { slots: 5, service: 0, run: () => ({ t: 'call', to: ['b', 'c'] }) }, [far('b', 0.1), far('c', 3)]),
      {},
    );
    s.advance(40);
    expect(s.snapshot().p50).toBeGreaterThan(3);
  });

  it('dẹp một trạm thì khách ở đó không bị tính là lỗi', () => {
    const factory: WorldFactory = (p) => {
      const w = shop(4, { slots: 1, service: 5 })(p, {});
      return p.dep ? { ...w, nodes: [], sources: [] } : w;
    };
    const s = new Sim(factory, { dep: false });
    s.advance(10);
    s.setParams({ dep: true });
    s.advance(5);
    expect(s.totals.failed).toBe(0);
    expect(s.entities.size).toBe(0);
  });
});

describe('hành trình và nhật ký', () => {
  const world: WorldFactory = () => ({
    sources: [{ id: 'src', x: -6, z: 0, shop: '', tech: '', rate: 1, spawn: () => ({ to: 'a' }) }],
    nodes: [
      {
        id: 'a',
        model: 'cart',
        x: 0,
        z: 0,
        shop: 'Xe',
        tech: '',
        about: '',
        slots: 4,
        service: 0.2,
        run: () => ({ t: 'call', to: 'b' }),
      },
      { id: 'b', model: 'warehouse', x: 6, z: 0, shop: 'Kho', tech: '', about: '', slots: 4, service: 0.5 },
    ],
    links: [],
  });

  it('các chặng của một khách nối liền nhau và cộng lại đúng thời gian chờ', () => {
    const s = new Sim(world, {}, 4);
    s.advance(30);
    expect(s.traces.length).toBeGreaterThan(15);
    for (const t of s.traces) {
      const own = t.spans.filter((x) => x.depth === 0);
      expect(own.reduce((sum, x) => sum + x.t1 - x.t0, 0)).toBeCloseTo(t.t1 - t.t0, 5);
      for (let i = 1; i < own.length; i++) expect(own[i]!.t0).toBeCloseTo(own[i - 1]!.t1, 5);
      expect(t.spans.every((x) => Number.isFinite(x.t1))).toBe(true);
      expect(t.spans.some((x) => x.depth === 1 && x.node === 'b' && x.kind === 'serve')).toBe(true);
    }
  });

  it('ghi lại lúc sập, lúc sống lại, và lỗi đầu tiên thay vì mọi lỗi', () => {
    const s = new Sim(world, {}, 4);
    s.advance(5);
    s.kill('b');
    s.advance(8);
    s.revive('b');
    const text = s.events.map((e) => e.text);
    expect(text[0]).toBe('Kho sập');
    expect(text.at(-1)).toBe('Kho chạy lại');
    expect(text.filter((x) => x.includes('502'))).toHaveLength(1);
  });
});
