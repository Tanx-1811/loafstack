import type { Sim } from '../sim/engine.ts';
import type { NodeDef, Params } from '../sim/types.ts';
import { readCost, readError, readP95, readRate, spread } from './common.ts';
import type { Lesson, Mission } from './types.ts';

/** What the play screen needs; lessons have it plus the reading material. */
export type Playable = Pick<Lesson, 'id' | 'title' | 'world' | 'params' | 'actions' | 'readouts' | 'missions'>;

export const LEVELS = [
  { label: '10', people: 10, rate: 0.4 },
  { label: '100', people: 100, rate: 0.8 },
  { label: '1.000', people: 1_000, rate: 1.4 },
  { label: '10.000', people: 10_000, rate: 2.4 },
  { label: '100.000', people: 100_000, rate: 3.8 },
  { label: '1 triệu', people: 1_000_000, rate: 5.5 },
  { label: '10 triệu', people: 10_000_000, rate: 7.5 },
  { label: '100 triệu', people: 100_000_000, rate: 10 },
] as const;

const levelRate = (s: Sim): number => {
  const base = LEVELS[s.num('muc')]!.rate;
  const surge = s.mem.surgeUntil !== undefined && s.t < s.mem.surgeUntil ? 1.7 : 1;
  return base * surge;
};

const TINY: Params = { muc: 0, xe: 1, kiot: false, tu: false, phu: 0, kho: 1, day: false };

/** A sensible build for every size; drives the home page and the tests. */
export const GROWTH: { params: Params; what: string; why: string; lesson: string }[] = [
  {
    params: { ...TINY },
    what: 'Một xe, một kho, một lò.',
    why: 'Mười khách thì đừng làm gì phức tạp hơn. Một máy chủ là đủ.',
    lesson: 'mot-xe',
  },
  {
    params: { ...TINY, muc: 1, xe: 2 },
    what: 'Thêm xe thứ hai và một người điều phối.',
    why: 'Để một xe hỏng thì vẫn còn chỗ bán.',
    lesson: 'them-xe',
  },
  {
    params: { ...TINY, muc: 2, xe: 3 },
    what: 'Ba xe chia khách cho nhau.',
    why: 'Người bán vẫn phải đứng chờ lò, nên thêm người là cách nhanh nhất.',
    lesson: 'them-xe',
  },
  {
    params: { ...TINY, muc: 3, xe: 4, tu: true },
    what: 'Tủ giữ nóng xuất hiện.',
    why: 'Khách hỏi đi hỏi lại vài thứ quen. Trả lời từ tủ thì kho đỡ bị quấy.',
    lesson: 'tu-giu-nong',
  },
  {
    params: { ...TINY, muc: 4, xe: 5, tu: true, day: true },
    what: 'Căng dây kẹp phiếu.',
    why: 'Quầy thôi đứng chờ lò. Khách dồn tới thì dây dài ra rồi ngắn lại.',
    lesson: 'day-phieu',
  },
  {
    params: { ...TINY, muc: 5, xe: 5, tu: true, day: true, kiot: true },
    what: 'Ki-ốt mọc lên gần nhà khách.',
    why: 'Thực đơn và hình ảnh không cần chạy về bếp nữa.',
    lesson: 'kiot-dau-ngo',
  },
  {
    params: { ...TINY, muc: 6, xe: 7, tu: true, day: true, kiot: true, phu: 1 },
    what: 'Kho phụ lo phần xem.',
    why: 'Kho chính chỉ còn phải lo việc ghi đơn mới.',
    lesson: 'kho-phu',
  },
  {
    params: { ...TINY, muc: 7, xe: 9, tu: true, day: true, kiot: true, phu: 1, kho: 2 },
    what: 'Xé sổ ra hai kho.',
    why: 'Ngay cả việc ghi cũng quá sức một kho. Từ đây mỗi thứ đều phải có cái dự phòng.',
    lesson: 'chia-kho',
  },
];

/** Monthly budget (million) per size: enough for a sensible build, not for buying everything. */
const BUDGETS = [20, 24, 28, 36, 42, 44, 60, 78];

const HINTS = [
  'Để nguyên cài đặt ban đầu là được. Đừng xây thứ chưa cần.',
  'Một xe vẫn có thể đủ, nhưng thêm chiếc thứ hai thì hỏng một chiếc vẫn bán.',
  'Nhìn xem xe nào bận trên 90%.',
  'Kho bắt đầu bận vì người ta hỏi đi hỏi lại. Thứ gì trả lời thay kho được?',
  'Người bán mất nhiều thời gian nhất vào việc đứng chờ lò.',
  'Một phần ba khách chỉ xem thực đơn. Đừng để họ đi tới tận xe.',
  'Tách phần xem ra khỏi phần ghi, và thêm vài xe.',
  'Tới đây một kho ghi không kịp nữa.',
];

const levelMissions = (): Mission[] =>
  LEVELS.map((level, i) => ({
    id: `muc-${i}`,
    text:
      i === 0
        ? 'Phục vụ êm 10 khách mỗi ngày: lỗi dưới 2%, liền 8 giây.'
        : `${level.label} khách mỗi ngày: lỗi dưới 2%, tiền thuê không quá ${BUDGETS[i]} triệu.`,
    hint: HINTS[i]!,
    hold: 8,
    check: (s, snap) =>
      s.num('muc') === i &&
      snap.err < 0.02 &&
      snap.cost <= BUDGETS[i]! &&
      snap.okRate > level.rate * 0.55 &&
      s.t - s.changedAt > 8,
    demo: [{ set: GROWTH[i]!.params, say: GROWTH[i]!.what }],
  }));

export const street: Playable = {
  id: 'pho',
  title: 'Phố của bạn',
  world: (p) => {
    const n = Number(p.xe);
    const shards = Number(p.kho);
    const replicas = Number(p.phu);
    const carts = Array.from({ length: n }, (_, i) => `xe${i + 1}`);
    const stores = Array.from({ length: shards }, (_, i) => `kho${i + 1}`);
    const spares = Array.from({ length: replicas }, (_, i) => `phu${i + 1}`);
    const first = p.kiot ? 'kiot' : n > 1 ? 'dp' : 'xe1';
    const behindEdge = n > 1 ? 'dp' : 'xe1';

    const nodes: NodeDef[] = [];
    const links: [string, string][] = [['ngo', first]];

    if (p.kiot) {
      nodes.push({
        id: 'kiot',
        model: 'kiosk',
        x: -7,
        z: 0,
        shop: 'Ki-ốt gần nhà',
        tech: 'CDN',
        about: 'Lo hết phần xem thực đơn và hình ảnh, khoảng một phần ba lượt khách.',
        slots: 12,
        service: 0.08,
        cost: 4,
        run: (e) => (e.kind === 'tinh' ? { t: 'ok' } : { t: 'go', to: behindEdge }),
      });
      links.push(['kiot', behindEdge]);
    }
    if (n > 1) {
      nodes.push({
        id: 'dp',
        model: 'balancer',
        x: -3.4,
        z: 0,
        shop: 'Người điều phối',
        tech: 'Cân bằng tải',
        about: 'Chỉ khách sang xe đang ít người nhất, né những xe hỏng.',
        slots: Infinity,
        service: 0.05,
        cost: 1,
        run: (_e, s) => {
          const to = s.leastLoaded(carts.filter((id) => s.looksHealthy(id)));
          return to ? { t: 'go', to } : { t: 'fail', code: '503' };
        },
      });
      for (const id of carts) links.push(['dp', id]);
    }
    const twoRows = n > 4;
    carts.forEach((id, i) => {
      const rows = twoRows ? Math.ceil(n / 2) : n;
      nodes.push({
        id,
        model: 'cart',
        x: n === 1 ? 0 : twoRows && i % 2 ? 3 : 0.6,
        z: n === 1 ? 0 : twoRows ? spread(Math.floor(i / 2), rows, 2.3) : spread(i, n, 2.6),
        shop: n === 1 ? 'Xe bánh mì' : `Xe ${i + 1}`,
        tech: n === 1 ? 'Máy chủ' : `Máy chủ ${i + 1}`,
        about: 'Hai người bán. Xem thực đơn thì trả lời ngay, còn đơn hàng thì phải ghi sổ và nướng bánh.',
        slots: 2,
        service: 0.3,
        queueCap: 6,
        patience: 9,
        cost: 3,
        killable: true,
        run: (e, s) => {
          if (e.kind === 'tinh') return { t: 'ok' };
          if (e.kind === 'xem' && s.p.tu) {
            e.data.phase = 'tu';
            return { t: 'call', to: 'tu' };
          }
          e.data.phase = 'kho';
          return { t: 'call', to: storeFor(e.kind, e.data.ma, s) };
        },
        resume: (e, s, result) => {
          if (result !== 'ok') return { t: 'fail', code: '502' };
          if (e.data.phase === 'tu' && !e.data.hit) {
            e.data.phase = 'kho';
            return { t: 'call', to: storeFor('xem', e.data.ma, s) };
          }
          if (e.kind === 'dat' && e.data.phase === 'kho') {
            if (s.p.day) {
              s.spawn(id, { to: 'day', look: 'ticket', kind: 'phieu', job: true });
              return { t: 'ok' };
            }
            e.data.phase = 'lo';
            return { t: 'call', to: 'lo' };
          }
          return { t: 'ok' };
        },
      });
    });

    if (p.tu) {
      nodes.push({
        id: 'tu',
        model: 'cabinet',
        x: 6.2,
        z: -4.6,
        shop: 'Tủ giữ nóng',
        tech: 'Cache',
        about: 'Trả lời khoảng ba phần tư số lượt xem đơn mà không cần tới kho.',
        slots: Infinity,
        service: 0.04,
        cost: 4,
        run: (e, s) => {
          e.data.hit = s.chance(0.76);
          return { t: 'ok' };
        },
      });
    }
    stores.forEach((id, i) => {
      nodes.push({
        id,
        model: 'warehouse',
        x: 8,
        z: spread(i, shards, 2.8, -0.6),
        shop: shards > 1 ? `Kho ${i + 1}` : 'Kho chính',
        tech: shards > 1 ? `Shard ${i + 1}` : 'Cơ sở dữ liệu',
        about: 'Giữ sổ đơn hàng. Mọi lần đặt bánh đều phải ghi vào đây.',
        slots: 2,
        service: 0.5,
        queueCap: 10,
        cost: 9,
        killable: true,
      });
    });
    spares.forEach((id, i) => {
      nodes.push({
        id,
        model: 'annex',
        x: 11.2,
        z: spread(i, replicas, 2.6, -0.6),
        shop: `Kho phụ ${i + 1}`,
        tech: `Replica ${i + 1}`,
        about: 'Bản chép của kho, chỉ để xem.',
        slots: 2,
        service: 0.45,
        queueCap: 10,
        cost: 7,
        killable: true,
      });
      links.push(['kho1', id]);
    });
    nodes.push({
      id: 'lo',
      model: 'oven',
      x: 8.6,
      z: 5.4,
      shop: 'Dãy lò nướng',
      tech: 'Worker',
      about: 'Nướng mỗi ổ mất một lúc. Không có dây phiếu thì người bán phải đứng chờ lò.',
      slots: 5,
      service: 1.1,
      queueCap: 12,
      cost: 5,
    });
    if (p.day) {
      nodes.push({
        id: 'day',
        model: 'rail',
        x: 4.6,
        z: 5.4,
        shop: 'Dây kẹp phiếu',
        tech: 'Message queue',
        about: 'Người bán kẹp phiếu rồi tiếp khách sau. Lò rảnh thì gỡ phiếu.',
        queueCap: 300,
        cost: 3,
        pull: (_e, s) => (s.hasRoom('lo') ? 'lo' : null),
      });
      links.push(['day', 'lo']);
    }
    for (const id of carts) {
      if (p.tu) links.push([id, 'tu']);
      if (carts.indexOf(id) % 2 === 0)
        links.push([id, stores[Math.min(stores.length - 1, carts.indexOf(id) % stores.length)]!]);
      if (n < 5) links.push([id, p.day ? 'day' : 'lo']);
    }

    return {
      sources: [
        {
          id: 'ngo',
          x: -11.5,
          z: 0,
          shop: 'Đầu ngõ',
          tech: 'Người dùng',
          rate: levelRate,
          spawn: (s) => {
            const r = s.rng();
            return {
              to: first,
              kind: r < 0.35 ? 'tinh' : r < 0.75 ? 'xem' : 'dat',
              data: { ma: Math.floor(s.rng() * 1e6) },
            };
          },
        },
      ],
      nodes,
      links,
    };
  },
  params: [
    {
      id: 'muc',
      type: 'range',
      shop: 'Khách mỗi ngày',
      tech: 'Quy mô',
      min: 0,
      max: LEVELS.length - 1,
      step: 1,
      def: 0,
      format: (v) => LEVELS[v]!.label,
    },
    {
      id: 'xe',
      type: 'range',
      shop: 'Số xe',
      tech: 'Số máy chủ',
      help: '3 triệu mỗi xe',
      min: 1,
      max: 10,
      step: 1,
      def: 1,
    },
    { id: 'kiot', type: 'toggle', shop: 'Ki-ốt gần nhà', tech: 'CDN', help: '4 triệu', def: false },
    { id: 'tu', type: 'toggle', shop: 'Tủ giữ nóng', tech: 'Cache', help: '4 triệu', def: false },
    { id: 'day', type: 'toggle', shop: 'Dây kẹp phiếu', tech: 'Message queue', help: '3 triệu', def: false },
    {
      id: 'phu',
      type: 'range',
      shop: 'Kho phụ',
      tech: 'Bản sao đọc',
      help: '7 triệu mỗi kho',
      min: 0,
      max: 3,
      step: 1,
      def: 0,
    },
    {
      id: 'kho',
      type: 'range',
      shop: 'Chia kho',
      tech: 'Số shard',
      help: '9 triệu mỗi kho',
      min: 1,
      max: 3,
      step: 1,
      def: 1,
    },
  ],
  actions: [
    { id: 'viral', label: 'Lên báo, khách tăng vọt', run: (s) => void (s.mem.surgeUntil = s.t + 8) },
    {
      id: 'hong-xe',
      label: 'Một xe hỏng',
      tone: 'danger',
      run: (s) => {
        const alive = [...s.nodes.keys()].filter((id) => id.startsWith('xe') && !s.isDown(id));
        if (alive.length) s.kill(s.pick(alive));
      },
    },
    { id: 'sua-xe', label: 'Sửa hết xe', run: (s) => [...s.nodes.keys()].forEach((id) => s.revive(id)) },
  ],
  readouts: [readError, readRate, readP95(4.5, 9), readCost()],
  missions: levelMissions(),
};

function storeFor(kind: string, code: number, s: Sim): string {
  const spares = [...s.nodes.keys()].filter((id) => id.startsWith('phu') && s.looksHealthy(id));
  const stores = [...s.nodes.keys()].filter((id) => id.startsWith('kho'));
  const home = stores[code % stores.length]!;
  if (kind === 'xem' && spares.length) return s.leastLoaded(spares) ?? home;
  return home;
}
