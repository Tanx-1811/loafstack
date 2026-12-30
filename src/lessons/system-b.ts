import type { Sim } from '../sim/engine.ts';
import type { NodeDef } from '../sim/types.ts';
import { zipf } from '../sim/rng.ts';
import {
  dec,
  money,
  sec,
  pct,
  readCost,
  readCount,
  readError,
  readP50,
  readP95,
  readRate,
  readShare,
  spread,
  zeroIsGood,
} from './common.ts';
import type { Lesson } from './types.ts';

const perSecond = (v: number) => `${dec(v)} khách/giây`;
const seconds = (v: number) => `${dec(v)} giây`;

/** Sends a group over a few seconds, on top of the normal flow. */
const burst = (s: Sim, size: number, span: number) => {
  s.mem.burstAt = s.t;
  s.mem.burstLeft = size;
  s.mem.burstRate = size / span;
  s.mem.failedAtBurst = s.totals.failed;
  s.mem.peak = 0;
};
const burstRate = (s: Sim, base: number): number => {
  if (!s.mem.burstLeft) return base;
  const since = s.t - s.mem.burstAt;
  if (since > s.mem.burstLeft / s.mem.burstRate) {
    s.mem.burstLeft = 0;
    return base;
  }
  return base + s.mem.burstRate;
};

export const ticketRail: Lesson = {
  id: 'day-phieu',
  track: 'system',
  title: 'Dây kẹp phiếu',
  topic: 'Hàng đợi tin nhắn, xử lý bất đồng bộ',
  scale: '3 triệu',
  minutes: 6,
  story: [
    'Có món phải nướng lại, mất cả phút. Người thu ngân đứng **chờ lò** rồi mới tính tiền cho người kế, nên quầy tắc dù chẳng ai làm gì.',
    'Cô Tư căng một **sợi dây kẹp phiếu** giữa quầy và lò. Thu ngân ghi phiếu, kẹp lên dây, đưa khách số thứ tự rồi tiếp người sau. Thợ lò rảnh lúc nào thì gỡ phiếu lúc đó.',
    'Xe du lịch thả 30 khách xuống cùng lúc. Trước kia là thảm hoạ. Giờ chỉ là một sợi dây dài thêm một chút, rồi ngắn lại.',
  ],
  question: 'Nếu một cái lò hỏng giữa chừng, tờ phiếu đang cầm trên tay sẽ đi đâu?',
  world: (p) => {
    const n = Number(p.lo);
    const ovens = Array.from({ length: n }, (_, i) => `lo${i + 1}`);
    const async = Boolean(p.day);
    return {
      sources: [
        {
          id: 'ngo',
          x: -9,
          z: 0,
          shop: 'Đầu ngõ',
          tech: 'Người dùng',
          rate: (s) => burstRate(s, s.num('khach')),
          spawn: () => ({ to: 'quay' }),
        },
      ],
      nodes: [
        {
          id: 'quay',
          model: 'cart',
          x: -2.5,
          z: 0,
          shop: 'Quầy thu ngân',
          tech: 'API nhận đơn',
          about: async
            ? 'Ghi phiếu, kẹp lên dây rồi tiếp người sau ngay.'
            : 'Phải đứng chờ lò nướng xong mới tiếp người sau.',
          slots: 3,
          service: 0.25,
          queueCap: 10,
          patience: 9,
          cost: 5,
          run: (_e, s) => {
            if (s.p.day) {
              s.spawn('quay', { to: 'day', look: 'ticket', kind: 'phieu', job: true });
              return { t: 'ok' };
            }
            const alive = ovens.filter((id) => s.looksHealthy(id));
            const to = s.leastLoaded(alive);
            return to ? { t: 'call', to } : { t: 'fail', code: '503' };
          },
        },
        ...(async
          ? [
              {
                id: 'day',
                model: 'rail' as const,
                x: 2.6,
                z: 0,
                shop: 'Dây kẹp phiếu',
                tech: 'Message queue',
                about: 'Giữ phiếu theo thứ tự cho tới khi có lò rảnh. Quầy và lò không cần biết nhau.',
                queueCap: 300,
                cost: 2,
                pull: (_e, s) => ovens.find((id) => s.hasRoom(id)) ?? null,
              } satisfies NodeDef,
            ]
          : []),
        ...ovens.map((id, i): NodeDef => ({
          id,
          model: 'oven',
          x: 7 + (n > 3 && i % 2 ? 2.4 : 0),
          z: spread(i, n, n > 3 ? 2 : 2.8),
          shop: `Lò ${i + 1}`,
          tech: `Worker ${i + 1}`,
          about: 'Gỡ một phiếu, nướng xong mới gỡ phiếu kế. Cho lò sập để xem tờ phiếu đang làm dở đi đâu.',
          slots: 1,
          service: 1.2,
          queueCap: 3,
          cost: 4,
          killable: true,
          onKill: (e, s) => {
            if (!e.job || e.parent !== undefined) return { t: 'fail', code: '503' };
            if (s.p.xac) {
              s.mark('tra-lai');
              return { t: 'go', to: 'day' };
            }
            s.mark('mat');
            return { t: 'fail', code: 'mất' };
          },
        })),
      ],
      links: async
        ? [['ngo', 'quay'], ['quay', 'day'], ...ovens.map((id): [string, string] => ['day', id])]
        : [['ngo', 'quay'], ...ovens.map((id): [string, string] => ['quay', id])],
      tick: (s) => {
        s.mem.peak = Math.max(s.mem.peak ?? 0, s.queue('day'));
        if (
          s.mem.burstAt !== undefined &&
          s.mem.drainedAt === undefined &&
          s.t - s.mem.burstAt > 7 &&
          s.queue('day') === 0
        )
          s.mem.drainedAt = s.t;
      },
    };
  },
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách tới',
      tech: 'Lưu lượng nền',
      min: 0.5,
      max: 3,
      step: 0.1,
      def: 1.5,
      format: perSecond,
    },
    { id: 'day', type: 'toggle', shop: 'Căng dây kẹp phiếu', tech: 'Xử lý bất đồng bộ qua hàng đợi', def: false },
    { id: 'lo', type: 'range', shop: 'Số lò', tech: 'Số worker', min: 1, max: 6, step: 1, def: 3 },
    {
      id: 'xac',
      type: 'toggle',
      shop: 'Nướng xong mới gỡ hẳn phiếu',
      tech: 'Xác nhận sau khi xử lý (ack)',
      help: 'Tắt: phiếu biến mất khỏi dây ngay lúc thợ cầm lên.',
      def: false,
    },
  ],
  actions: [
    {
      id: 'doan-khach',
      label: 'Thả 30 khách xuống',
      run: (s) => {
        s.mem.drainedAt = undefined;
        burst(s, 30, 5);
      },
    },
  ],
  readouts: [
    readError,
    readP95(3, 8),
    readCount(
      'day',
      'Phiếu đang treo',
      'Độ dài hàng đợi',
      (s) => s.queue('day'),
      (v) => (v < 12 ? 'ok' : 'warn'),
    ),
    {
      id: 'xong',
      shop: 'Từ kẹp phiếu đến ra lò',
      tech: 'Thời gian hoàn tất việc nền',
      value: (s) => (s.p.day ? sec(s.average('phieu:time')) : 'chờ tại quầy'),
    },
    readCount('mat', 'Phiếu bị mất', 'Tin nhắn mất', (s) => s.total('mat'), zeroIsGood),
  ],
  missions: [
    {
      id: 'don-doan',
      text: 'Thả 30 khách xuống mà không một ai bỏ về.',
      hint: 'Lò không nhanh lên được. Hãy để quầy thôi đứng chờ lò, rồi mới bấm nút.',
      check: (s) =>
        s.mem.burstAt !== undefined &&
        s.t - s.mem.burstAt > 9 &&
        s.totals.failed === s.mem.failedAtBurst &&
        s.totals.ok > 25,
      demo: [
        { set: { day: true, lo: 3, khach: 1.5 }, say: 'Quầy chỉ ghi phiếu rồi thả khách đi.' },
        { wait: 2 },
        { act: 'doan-khach', say: '30 khách tới cùng lúc: dây dài ra, quầy vẫn thông.' },
      ],
    },
    {
      id: 'go-het',
      text: 'Sau đợt 30 khách (dây treo trên 10 phiếu), gỡ sạch dây trong vòng 25 giây.',
      hint: 'Dây chỉ giúp hoãn việc. Muốn hết việc nhanh thì phải thêm lò.',
      check: (s) =>
        Boolean(s.p.day) && s.mem.drainedAt !== undefined && s.mem.peak > 10 && s.mem.drainedAt - s.mem.burstAt < 25,
      demo: [
        { set: { day: true, lo: 6, khach: 1.5 }, say: 'Sáu lò: tốc độ gỡ phiếu nhanh gấp ba lúc bình thường.' },
        { wait: 2 },
        { act: 'doan-khach' },
      ],
    },
    {
      id: 'lo-hong',
      text: 'Cho một lò đang làm dở bị sập mà không mất phiếu nào.',
      hint: 'Nếu gỡ phiếu ngay lúc cầm lên, lò hỏng là phiếu mất theo. Bật "Nướng xong mới gỡ hẳn phiếu".',
      check: (s) => Boolean(s.p.day) && s.recent('tra-lai', 30) >= 1 && s.recent('mat', 30) === 0,
      demo: [
        { set: { day: true, xac: true, lo: 3, khach: 2.6 }, say: 'Phiếu chỉ biến mất khi bánh đã ra lò.' },
        { wait: 8 },
        { kill: 'lo1', say: 'Lò 1 hỏng. Tờ phiếu quay lại dây cho lò khác.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Dây kẹp phiếu',
      tech: 'Message queue',
      text: 'Nơi giữ việc cần làm, tách người giao việc khỏi người làm việc. Ví dụ: RabbitMQ, SQS, BullMQ.',
    },
    {
      shop: 'Thợ lò',
      tech: 'Consumer / Worker',
      text: 'Tiến trình lấy từng việc ra xử lý, thêm bớt tuỳ độ dài hàng đợi.',
    },
    {
      shop: 'Nướng xong mới gỡ phiếu',
      tech: 'Acknowledgement',
      text: 'Báo "đã xong" thì tin mới bị xoá. Chết giữa chừng thì tin quay lại hàng.',
    },
    {
      shop: 'Hai lò cùng làm một phiếu',
      tech: 'At-least-once',
      text: 'Tin có thể được giao hơn một lần, nên việc phải làm lại được mà không sao (idempotent).',
    },
    {
      shop: 'Phiếu làm mãi không xong',
      tech: 'Dead letter queue',
      text: 'Thử vài lần vẫn hỏng thì cất sang chỗ riêng để người thật xem.',
    },
  ],
  tradeoffs: [
    'Quầy trả lời nhanh và chịu được dồn khách, nhưng khách phải quay lại hỏi "bánh tôi xong chưa".',
    'Ack sau khi xong thì không mất việc, đổi lại có việc bị làm hai lần.',
    'Hàng đợi chỉ san phẳng lúc cao điểm. Nếu cả ngày lò làm không kịp thì dây dài mãi.',
  ],
  myth: {
    wrong: 'Hàng đợi làm hệ thống xử lý nhanh hơn.',
    right: 'Nó làm hệ thống trả lời nhanh hơn. Tổng công việc vẫn y nguyên, chỉ dời sang lúc rảnh.',
  },
  code: {
    lang: 'ts',
    title: 'Kẹp phiếu và gỡ phiếu với BullMQ',
    text: `// Quầy: ghi phiếu rồi trả lời ngay
app.post('/don', async (req, res) => {
  const don = await luuDon(req.body);
  await hangDoi.add('nuong', { donId: don.id }, { jobId: don.id, attempts: 5 });
  res.status(202).json({ soThuTu: don.id });
});

// Lò: xong mới tính là xong; lỗi thì tự quay lại hàng
new Worker('nuong', async (viec) => {
  if (await daNuong(viec.data.donId)) return;   // làm lại cũng không sao
  await nuongBanh(viec.data.donId);
});`,
  },
  explain: {
    prompt: 'Vì sao căng một sợi dây lại giúp quầy đỡ tắc, dù số lò vẫn vậy?',
    ideas: [
      {
        label: 'Quầy không phải chờ lò',
        any: [
          'khong phai cho',
          'khoi cho',
          'khong cho',
          'tiep nguoi',
          'khong dung cho',
          'khong bi ket',
          'phai dung nhin',
        ],
        nudge: 'Trước đây người thu ngân mất thời gian vào việc gì?',
      },
      {
        label: 'Phiếu nằm chờ trên dây',
        any: ['treo', 'kep', 'nam cho', 'xep hang', 'tren day', 'de do'],
        nudge: 'Lúc đông, công việc dồn vào đâu?',
      },
      {
        label: 'Lò làm dần khi rảnh',
        any: ['lam dan', 'khi ranh', 'tu tu', 'lan luot', 'ranh'],
        nudge: 'Thợ lò lấy việc lúc nào?',
      },
      {
        label: 'Tổng việc không giảm',
        any: ['khong giam', 'van vay', 'van phai', 'khong nhanh hon', 'them lo', 'dai mai'],
        nudge: 'Dây có làm bánh chín nhanh hơn không?',
      },
    ],
    sample:
      'Trước kia cô thu ngân phải đứng nhìn lò nướng xong mới tính tiền cho người sau. Giờ cô ghi phiếu kẹp lên dây rồi tiếp người kế luôn, thợ lò rảnh thì gỡ xuống làm dần. Bánh không chín nhanh hơn, tổng việc vẫn vậy, chỉ là khách không bị kẹt ở quầy.',
  },
  quiz: [
    {
      q: 'Việc nào nên đưa vào hàng đợi?',
      options: [
        'Kiểm tra mật khẩu khi đăng nhập',
        'Gửi email xác nhận sau khi đặt hàng',
        'Đọc giá để hiển thị trên trang',
        'Kiểm tra còn hàng trước khi cho đặt',
      ],
      answer: 1,
      why: 'Khách không cần chờ email gửi xong. Ba việc còn lại đều cần kết quả ngay để đi tiếp.',
    },
    {
      q: 'Hàng đợi giao việc "ít nhất một lần". Worker trừ tiền khách cần làm gì?',
      options: [
        'Không cần làm gì',
        'Ghi nhớ mã việc đã xử lý để lần giao lại không trừ tiền nữa',
        'Tắt xác nhận',
        'Chạy đúng một worker',
      ],
      answer: 1,
      why: 'Cùng một việc có thể tới hai lần. Kiểm tra mã đã xử lý khiến lần thứ hai trở thành vô hại.',
    },
    {
      q: 'Độ dài hàng đợi tăng đều suốt ba ngày. Điều này nghĩa là gì?',
      options: [
        'Bình thường, hàng đợi sinh ra để làm vậy',
        'Worker xử lý chậm hơn tốc độ việc tới, cần thêm worker hoặc làm nhẹ việc',
        'Cần thêm cache',
        'Mạng bị chậm',
      ],
      answer: 1,
      why: 'Hàng đợi chỉ đỡ được đợt dồn ngắn. Tăng đều nghĩa là tốc độ xử lý trung bình không đủ.',
    },
  ],
};

const REGIONS = [
  { id: 'hn', name: 'Hà Nội', x: -8.5, z: -7 },
  { id: 'dn', name: 'Đà Nẵng', x: -3, z: -1.2 },
  { id: 'sg', name: 'Sài Gòn', x: 1.5, z: 6 },
] as const;

export const cornerKiosks: Lesson = {
  id: 'kiot-dau-ngo',
  track: 'system',
  title: 'Ki-ốt gần nhà',
  topic: 'CDN, nội dung tĩnh, khoảng cách mạng',
  scale: '10 triệu',
  minutes: 5,
  story: [
    'Tiệm nổi tiếng cả nước. Có người ở Hà Nội cũng muốn xem thực đơn, mà bếp thì ở Sài Gòn.',
    'Bếp có nhanh tới đâu thì **đường vẫn xa**. Ánh sáng trong cáp quang cũng cần thời gian, và không ai nâng cấp được vận tốc ánh sáng.',
    'Cô Tư đặt **ki-ốt nhỏ ở mỗi vùng**. Thực đơn, hình ảnh, tờ rơi, những thứ ai xem cũng giống nhau, thì để sẵn ở ki-ốt. Chỉ khi đặt bánh thật mới cần chạy về bếp chính.',
  ],
  question: 'Thứ gì để được ở ki-ốt, thứ gì bắt buộc phải về bếp?',
  world: (p) => ({
    sources: REGIONS.map((r) => ({
      id: r.id,
      x: r.x,
      z: r.z,
      shop: `Khách ${r.name}`,
      tech: `Người dùng ${r.name}`,
      rate: Number(p.khach) / 3,
      spawn: (s: Sim) => {
        const still = s.chance(s.num('tinh') / 100);
        return {
          to: s.p[r.id] ? `kiot-${r.id}` : 'bep',
          kind: r.id,
          data: { tinh: still, mon: zipf(s.rng, 8), vung: r.id },
        };
      },
    })),
    nodes: [
      ...REGIONS.filter((r) => p[r.id]).map((r): NodeDef => ({
        id: `kiot-${r.id}`,
        model: 'kiosk',
        x: r.x + 2.6,
        z: r.z + (r.id === 'sg' ? 0.8 : 0.2),
        shop: `Ki-ốt ${r.name}`,
        tech: `Điểm biên CDN ${r.name}`,
        about: 'Giữ bản sao của những thứ ai xem cũng giống nhau. Chưa có thì về bếp lấy một lần rồi giữ lại.',
        slots: 8,
        service: 0.08,
        cost: 2,
        killable: true,
        run: (e, s) => {
          const store: Record<string, number> = ((s.mem.edge ??= {})[r.id] ??= {});
          if (e.data.tinh && s.t - (store[e.data.mon] ?? -999) < 120) {
            s.mark('bien');
            return { t: 'ok' };
          }
          s.mark('goc');
          return { t: 'call', to: 'bep' };
        },
        resume: (e, s, result) => {
          if (result !== 'ok') return { t: 'fail', code: '502' };
          if (e.data.tinh) ((s.mem.edge ??= {})[r.id] ??= {})[e.data.mon] = s.t;
          return { t: 'ok' };
        },
      })),
      {
        id: 'bep',
        model: 'warehouse',
        x: 8,
        z: 3.4,
        shop: 'Bếp chính',
        tech: 'Máy chủ gốc (origin)',
        about: 'Ở Sài Gòn. Nhanh như nhau với mọi người, nhưng đường tới đây thì không.',
        slots: 5,
        service: 0.3,
        queueCap: 20,
        patience: 12,
        cost: 12,
        run: (e, s) => {
          if (e.parent === undefined) s.mark('goc');
          return { t: 'ok' };
        },
      },
    ],
    links: REGIONS.flatMap((r): [string, string][] =>
      p[r.id]
        ? [
            [r.id, `kiot-${r.id}`],
            [`kiot-${r.id}`, 'bep'],
          ]
        : [[r.id, 'bep']],
    ),
  }),
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách cả nước',
      tech: 'Lưu lượng',
      min: 1,
      max: 8,
      step: 0.5,
      def: 5,
      format: perSecond,
    },
    { id: 'hn', type: 'toggle', shop: 'Ki-ốt Hà Nội', tech: 'Điểm biên Hà Nội', def: false },
    { id: 'dn', type: 'toggle', shop: 'Ki-ốt Đà Nẵng', tech: 'Điểm biên Đà Nẵng', def: false },
    { id: 'sg', type: 'toggle', shop: 'Ki-ốt Sài Gòn', tech: 'Điểm biên Sài Gòn', def: false },
    {
      id: 'tinh',
      type: 'range',
      shop: 'Phần ai xem cũng giống nhau',
      tech: 'Tỉ lệ nội dung tĩnh',
      min: 0,
      max: 100,
      step: 5,
      def: 75,
      format: (v) => `${v}%`,
    },
  ],
  readouts: [
    readP50(1.5, 2.6),
    readP95(2.6, 4.2),
    readShare(
      'bien',
      'Ki-ốt tự lo được',
      'Tỉ lệ phục vụ ở biên',
      (s) => s.ratio('bien', 'goc'),
      (v) => (v > 0.5 ? 'ok' : 'warn'),
    ),
    readCost(),
  ],
  missions: [
    {
      id: 'p50',
      text: 'Đưa thời gian chờ thường gặp (p50) xuống dưới 1,3 giây, liền 6 giây.',
      hint: 'Người ở xa nhất chịu thiệt nhất. Đặt ki-ốt gần họ.',
      hold: 6,
      check: (s, snap) => snap.p50 > 0 && snap.p50 < 1.3 && snap.okRate > 2 && s.num('tinh') <= 80,
      demo: [{ set: { hn: true, dn: true, sg: true, tinh: 80 }, say: 'Ba ki-ốt: đa số khách không phải đi xa nữa.' }],
    },
    {
      id: 'giam-goc',
      text: 'Để ki-ốt tự lo được hơn 60% lượt khách, liền 6 giây.',
      hint: 'Ki-ốt chỉ giữ được thứ ai xem cũng giống nhau. Cần cả ba vùng và đủ nội dung tĩnh.',
      hold: 6,
      check: (s) => s.ratio('bien', 'goc') > 0.6 && s.recent('bien') > 15,
      demo: [
        {
          set: { hn: true, dn: true, sg: true, tinh: 90 },
          say: 'Ki-ốt càng dùng càng ấm: món nào hỏi rồi thì có sẵn.',
        },
      ],
    },
    {
      id: 'p95',
      text: 'Kéo cả nhóm chờ lâu nhất (p95) xuống dưới 2 giây, liền 6 giây.',
      hint: 'p95 là những người vẫn phải về bếp. Muốn họ nhanh thì phải biến thêm nội dung thành thứ để sẵn được.',
      hold: 6,
      check: (_s, snap) => snap.p95 > 0 && snap.p95 < 2 && snap.okRate > 2,
      demo: [
        {
          set: { hn: true, dn: true, sg: true, tinh: 100 },
          say: 'Mọi thứ đều để sẵn được: chỉ lần hỏi đầu tiên mới về bếp.',
        },
      ],
    },
  ],
  terms: [
    {
      shop: 'Ki-ốt vùng',
      tech: 'CDN edge',
      text: 'Máy đặt gần người dùng, giữ bản sao nội dung. Ví dụ: Cloudflare, CloudFront.',
    },
    { shop: 'Bếp chính', tech: 'Origin', text: 'Máy chủ gốc, nơi có bản đúng nhất.' },
    { shop: 'Thực đơn, hình ảnh', tech: 'Static content', text: 'Ai xem cũng giống nhau, để sẵn được lâu.' },
    {
      shop: 'Giỏ hàng của riêng bạn',
      tech: 'Dynamic content',
      text: 'Mỗi người một khác, thường phải hỏi máy chủ gốc.',
    },
  ],
  tradeoffs: [
    'Ki-ốt giúp nhanh cho nội dung tĩnh. Phần động vẫn phải đi đường xa.',
    'Đổi hình trên bếp thì ki-ốt chưa biết. Cách gọn nhất: đổi luôn tên tệp (app.3f9a.js) thay vì xoá từng ki-ốt.',
    'Lỡ để dữ liệu riêng của một người lên ki-ốt thì người khác cũng xem được. Đây là lỗi có thật và rất nặng.',
  ],
  myth: {
    wrong: 'Máy chủ mạnh hơn sẽ giúp khách ở xa thấy nhanh hơn.',
    right: 'Phần chậm của họ là quãng đường. Bếp nhanh gấp đôi mà đường vẫn vậy thì họ gần như không nhận ra.',
  },
  code: {
    lang: 'http',
    title: 'Dặn ki-ốt được giữ gì, bao lâu',
    text: `# Tệp có mã trong tên: giữ một năm
GET /assets/app.3f9a.js
Cache-Control: public, max-age=31536000, immutable

# Thực đơn: ki-ốt giữ 60 giây, hết hạn vẫn dùng tạm trong lúc lấy bản mới
GET /thuc-don
Cache-Control: public, s-maxage=60, stale-while-revalidate=300

# Giỏ hàng: của riêng một người, không ai được giữ
GET /gio-hang
Cache-Control: private, no-store`,
  },
  explain: {
    prompt: 'Vì sao đặt ki-ốt ở Hà Nội lại nhanh hơn là mua cho bếp Sài Gòn một cái lò xịn hơn?',
    ideas: [
      {
        label: 'Chậm là do đường xa',
        any: ['xa', 'duong', 'khoang cach', 'di lai', 'quang duong'],
        nudge: 'Khách Hà Nội mất thời gian ở đâu nhiều nhất?',
      },
      {
        label: 'Ki-ốt để sẵn bản sao ở gần',
        any: ['gan', 'de san', 'ban sao', 'co san', 'giu san'],
        nudge: 'Ở ki-ốt có gì?',
      },
      {
        label: 'Chỉ hợp với thứ ai xem cũng giống nhau',
        any: ['giong nhau', 'thuc don', 'hinh', 'chung', 'rieng', 'gio hang'],
        nudge: 'Có thứ gì không thể để ở ki-ốt?',
      },
    ],
    sample:
      'Lò nhanh mấy thì từ Hà Nội vào Sài Gòn vẫn xa từng ấy đường. Đặt ki-ốt ngay Hà Nội, để sẵn thực đơn và hình ảnh thì khách xem liền. Nhưng chỉ để được thứ ai xem cũng giống nhau, còn giỏ hàng riêng của từng người thì vẫn phải hỏi bếp.',
  },
  quiz: [
    {
      q: 'Phản hồi nào tuyệt đối không nên để CDN giữ chung?',
      options: ['Logo', 'Tệp CSS', 'Trang "Đơn hàng của tôi"', 'Trang giới thiệu'],
      answer: 2,
      why: 'Nội dung phụ thuộc người đăng nhập. Nếu lưu chung, người kế tiếp có thể thấy đơn hàng của người khác.',
    },
    {
      q: 'Sau khi phát hành, vài người vẫn thấy giao diện cũ. Cách phòng gọn nhất?',
      options: [
        'Bảo khách xoá cache trình duyệt',
        'Đặt mã băm vào tên tệp, đổi nội dung là đổi tên',
        'Tắt CDN',
        'Đặt max-age rất dài cho trang HTML',
      ],
      answer: 1,
      why: 'Tên mới nghĩa là địa chỉ mới, không bản sao cũ nào trùng. Trang HTML thì để hạn ngắn để nó trỏ tới tên mới.',
    },
    {
      q: 'Bật CDN xong, p50 giảm mạnh mà p95 gần như giữ nguyên. Giải thích hợp lý nhất?',
      options: [
        'CDN bị lỗi',
        'Đa số xem nội dung tĩnh nên nhanh hơn, còn nhóm chậm là các yêu cầu động vẫn về máy gốc',
        'p95 không bao giờ thay đổi',
        'Đo sai',
      ],
      answer: 1,
      why: 'p50 đại diện người thường gặp, p95 đại diện nhóm chậm. CDN chỉ giúp được phần nội dung để sẵn được.',
    },
  ],
};

export const lostSupplier: Lesson = {
  id: 'nha-cung-cap',
  track: 'system',
  title: 'Nhà cung cấp mất tích',
  topic: 'Timeout, thử lại, cầu dao, phương án dự phòng',
  scale: '30 triệu',
  minutes: 7,
  story: [
    'Chả lụa lấy từ một nhà cung cấp bên ngoài. Gọi là có người mang tới liền, bao năm nay vẫn vậy.',
    'Hôm nay họ **nhấc máy rồi im lặng**. Không từ chối, cũng không giao. Người bán cầm điện thoại chờ, tay không làm gì khác được.',
    'Chỉ một nửa khách gọi bánh có chả. Vậy mà vài phút sau, người gọi **bánh mì trứng cũng không mua được**, vì mọi nhân viên đều đang cầm điện thoại.',
  ],
  question: 'Làm sao để sự cố của người khác không thành sự cố của mình?',
  world: () => ({
    sources: [
      {
        id: 'ngo',
        x: -9,
        z: 0,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: 4,
        spawn: (s) => ({ to: 'xe', kind: s.chance(0.5) ? 'cha' : 'trung' }),
      },
    ],
    nodes: [
      {
        id: 'xe',
        model: 'cart',
        x: -1.5,
        z: 0,
        shop: 'Tiệm bánh mì',
        tech: 'Dịch vụ của bạn',
        about: 'Tám nhân viên. Bánh trứng tự làm được, bánh chả thì phải gọi nhà cung cấp.',
        slots: 8,
        service: 0.2,
        queueCap: 10,
        patience: 10,
        cost: 10,
        run: (e, s) => {
          if (e.kind === 'trung') return { t: 'ok' };
          e.data.tries = 0;
          return callSupplier(s);
        },
        resume: (e, s, result) => {
          noteResult(s, result === 'ok');
          if (result === 'ok') return { t: 'ok' };
          if (e.data.tries < s.num('thu') && breakerAllows(s, false)) {
            e.data.tries++;
            return callSupplier(s);
          }
          return withoutSupplier(s);
        },
      },
      {
        id: 'ncc',
        model: 'supplier',
        x: 6.5,
        z: 0,
        shop: 'Nhà cung cấp chả',
        tech: 'API bên thứ ba',
        about:
          'Bạn không sửa được họ. Bình thường một cuộc gọi mất khoảng 1,9 giây. Khi gặp sự cố, họ nhấc máy rồi để bạn chờ dài cổ.',
        slots: 10,
        service: (_e, s) => (s.mem.suCo ? 12 : 0.3),
        queueCap: 200,
        cost: 0,
      },
    ],
    links: [
      ['ngo', 'xe'],
      ['xe', 'ncc'],
    ],
    tick: (s) => {
      if (s.mem.br === 'mo' && s.t - s.mem.openedAt > 5) {
        s.mem.br = 'nua';
        s.mem.probing = false;
      }
    },
  }),
  params: [
    {
      id: 'cho',
      type: 'range',
      shop: 'Chờ điện thoại tối đa',
      tech: 'Timeout',
      min: 1,
      max: 15,
      step: 0.5,
      def: 15,
      format: sec,
    },
    {
      id: 'thu',
      type: 'range',
      shop: 'Gọi lại mấy lần',
      tech: 'Số lần thử lại (retry)',
      min: 0,
      max: 4,
      step: 1,
      def: 3,
    },
    {
      id: 'cau-dao',
      type: 'toggle',
      shop: 'Gọi hụt nhiều thì ngưng gọi một lúc',
      tech: 'Cầu dao (circuit breaker)',
      def: false,
    },
    {
      id: 'thay',
      type: 'toggle',
      shop: 'Hết chả thì mời bánh trứng',
      tech: 'Phương án dự phòng (fallback)',
      def: false,
    },
  ],
  actions: [
    {
      id: 'su-co',
      label: 'Nhà cung cấp gặp sự cố',
      tone: 'danger',
      run: (s) => {
        s.mem.suCo = true;
        s.mem.suCoLuc = s.t;
      },
    },
    {
      id: 'het-su-co',
      label: 'Nhà cung cấp khoẻ lại',
      run: (s) => {
        if (s.mem.suCo) s.mem.khoeLuc = s.t;
        s.mem.suCo = false;
      },
    },
  ],
  readouts: [
    readError,
    readShare(
      'trung',
      'Khách bánh trứng bỏ về',
      'Lỗi ở phần không liên quan',
      (s) => s.errorOf('trung'),
      (v) => (v < 0.02 ? 'ok' : 'bad'),
    ),
    readP95(4, 9),
    readCount('goi', 'Cuộc gọi tới nhà cung cấp', 'Request sang bên thứ ba (10 giây)', (s) => s.recent('goi')),
    {
      id: 'br',
      shop: 'Cầu dao',
      tech: 'Trạng thái breaker',
      value: (s) =>
        !s.p['cau-dao']
          ? 'chưa lắp'
          : s.mem.br === 'mo'
            ? 'đang ngắt'
            : s.mem.br === 'nua'
              ? 'thử lại một cuộc'
              : 'đang nối',
      tone: (s) => (!s.p['cau-dao'] ? undefined : s.mem.br === 'mo' ? 'warn' : 'ok'),
    },
  ],
  missions: [
    {
      id: 'co-lap',
      text: 'Trong lúc nhà cung cấp gặp sự cố, giữ khách bánh trứng gần như không ai bỏ về (dưới 3%), liền 8 giây.',
      hint: 'Nhân viên bị giam bởi điện thoại. Đừng chờ lâu, đừng gọi lại mãi. Nhưng chờ dưới 2 giây thì ngày thường cũng hụt.',
      hold: 8,
      check: (s, snap) =>
        Boolean(s.mem.suCo) && s.t - s.mem.suCoLuc > 12 && s.errorOf('trung') < 0.03 && snap.okRate > 1.3,
      demo: [
        { set: { cho: 2.5, thu: 0 }, say: 'Chờ tối đa 2,5 giây, không gọi lại.' },
        { wait: 3 },
        { act: 'su-co', say: 'Bánh chả vẫn lỗi, nhưng bánh trứng không bị kéo theo.' },
      ],
    },
    {
      id: 'van-ban',
      text: 'Vẫn trong sự cố, đưa tổng số khách bỏ về xuống dưới 5% và p95 dưới 3 giây, liền 8 giây.',
      hint: 'Có phương án thay thế thì khách không bỏ về. Có cầu dao thì khỏi mất công chờ mỗi lần.',
      hold: 8,
      check: (s, snap) =>
        Boolean(s.mem.suCo) && s.t - s.mem.suCoLuc > 12 && snap.err < 0.05 && snap.p95 < 3 && snap.okRate > 3,
      demo: [
        { set: { cho: 2.5, thu: 0, 'cau-dao': true, thay: true }, say: 'Lắp cầu dao và có món thay thế.' },
        { wait: 3 },
        { act: 'su-co', say: 'Sau vài cuộc hụt, cầu dao ngắt: khách được mời bánh trứng ngay.' },
      ],
    },
    {
      id: 'tu-noi',
      text: 'Để cầu dao tự nối lại sau khi nhà cung cấp khoẻ.',
      hint: 'Gây sự cố, chờ cầu dao ngắt, rồi bấm "Nhà cung cấp khoẻ lại" và quan sát.',
      check: (s) => s.mem.khoeLuc !== undefined && s.mem.closedAt !== undefined && s.mem.closedAt > s.mem.khoeLuc,
      demo: [
        { set: { cho: 2.5, thu: 0, 'cau-dao': true, thay: true } },
        { act: 'su-co', say: 'Gây sự cố để cầu dao ngắt.' },
        { wait: 12 },
        { act: 'het-su-co', say: 'Họ khoẻ lại. Cầu dao cho thử một cuộc, được thì nối.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Chờ điện thoại tối đa',
      tech: 'Timeout',
      text: 'Giới hạn thời gian chờ. Gọi ra ngoài mà không có timeout là một quả bom hẹn giờ.',
    },
    {
      shop: 'Gọi lại',
      tech: 'Retry',
      text: 'Hữu ích với lỗi thoáng qua. Phải giãn cách tăng dần và thêm chút ngẫu nhiên để không ai cùng gọi một lúc.',
    },
    {
      shop: 'Ngưng gọi một lúc',
      tech: 'Circuit breaker',
      text: 'Lỗi quá nhiều thì ngắt, trả lời ngay. Lâu lâu thử một cuộc, được thì nối lại.',
    },
    { shop: 'Mời món thay thế', tech: 'Fallback', text: 'Trả kết quả kém hơn một chút thay vì báo lỗi.' },
    {
      shop: 'Nhân viên kẹt hết vì điện thoại',
      tech: 'Cascading failure',
      text: 'Một phần chậm giữ hết tài nguyên và kéo sập cả những phần không liên quan.',
    },
  ],
  tradeoffs: [
    'Timeout ngắn: thoát nhanh, nhưng dễ bỏ cuộc oan khi họ chỉ hơi chậm.',
    'Thử lại nhiều: qua được lỗi vặt, nhưng khi họ đang ngộp thì bạn đổ thêm dầu vào lửa.',
    'Fallback phải là thứ bạn chấp nhận được. Tạm hiện giá cũ thì ổn, tạm coi như đã trả tiền thì không.',
  ],
  myth: {
    wrong: 'Dịch vụ kia chậm thì cùng lắm phần liên quan tới nó chậm theo.',
    right:
      'Người bán, luồng xử lý và kết nối là của chung. Một chỗ chờ lâu sẽ giữ hết chúng, và mọi phần khác đứng theo.',
  },
  code: {
    lang: 'ts',
    title: 'Gọi ra ngoài cho tử tế',
    text: `async function goiNhaCungCap(don: Don) {
  if (cauDao.dangNgat()) return banhTrung(don);          // trả lời ngay

  for (let lan = 0; lan < 3; lan++) {
    try {
      const res = await fetch(URL, { signal: AbortSignal.timeout(800) });
      if (res.ok) { cauDao.ghiThanhCong(); return await res.json(); }
    } catch { /* hết giờ hoặc rớt mạng */ }
    cauDao.ghiThatBai();
    // giãn cách tăng dần + ngẫu nhiên
    await nghi(2 ** lan * 100 + Math.random() * 100);
  }
  return banhTrung(don);
}`,
  },
  explain: {
    prompt: 'Vì sao khách mua bánh trứng cũng không mua được, dù người mất tích là nhà cung cấp chả?',
    ideas: [
      {
        label: 'Nhân viên bị kẹt vì chờ',
        any: ['cam dien thoai', 'cho dien thoai', 'ket', 'dung cho', 'cho mai', 'ban het'],
        nudge: 'Trong lúc chờ, nhân viên làm được việc khác không?',
      },
      {
        label: 'Nhân viên là của chung',
        any: ['chung', 'het nguoi', 'khong con ai', 'nhan vien', 'nguoi ban'],
        nudge: 'Ai làm bánh trứng, ai làm bánh chả?',
      },
      {
        label: 'Phải đặt giới hạn chờ',
        any: ['gioi han', 'cup may', 'chi cho', 'toi da', 'het gio', 'khong cho lau'],
        nudge: 'Quy định đơn giản nào giải thoát được nhân viên?',
      },
      {
        label: 'Ngưng gọi hoặc có món thay thế',
        any: ['ngung goi', 'thoi goi', 'thay the', 'mon khac', 'banh trung', 'cau dao'],
        nudge: 'Đã biết họ không trả lời rồi thì nên làm gì?',
      },
    ],
    sample:
      'Mấy nhân viên đều đang cầm điện thoại chờ nhà cung cấp chả, nên không còn ai đứng làm bánh trứng. Phải quy định chỉ chờ một lát rồi cúp máy. Gọi hụt nhiều lần thì thôi khỏi gọi nữa một lúc, mời khách ăn món khác, lâu lâu mới gọi thử xem họ làm việc lại chưa.',
  },
  quiz: [
    {
      q: 'Dịch vụ A gọi B, B gọi C. Mỗi tầng thử lại 3 lần khi lỗi (tổng 4 lượt gọi). C chết thì mỗi yêu cầu của khách tạo ra tối đa bao nhiêu lượt gọi tới C?',
      options: ['4', '7', '16', '64'],
      answer: 2,
      why: 'A gọi B 4 lần, mỗi lần B gọi C 4 lần: 4 × 4 = 16. Đây là "bão thử lại", nên thường chỉ cho một tầng được thử lại.',
    },
    {
      q: 'Thao tác nào thử lại tự động an toàn nhất?',
      options: [
        'Trừ tiền thẻ, không có mã giao dịch',
        'Lấy danh sách món',
        'Gửi tin nhắn SMS',
        'Tạo đơn hàng mới, không có khoá chống trùng',
      ],
      answer: 1,
      why: 'Đọc bao nhiêu lần cũng không đổi gì. Ba việc kia làm hai lần là có hậu quả, trừ khi có khoá chống trùng (idempotency key).',
    },
    {
      q: 'Cầu dao ở trạng thái "nửa mở" làm gì?',
      options: [
        'Cho mọi cuộc gọi đi qua',
        'Chặn mọi cuộc gọi',
        'Cho một vài cuộc đi thử để biết bên kia đã khoẻ chưa',
        'Tự sửa dịch vụ bên kia',
      ],
      answer: 2,
      why: 'Thử ít thôi: được thì nối lại, hỏng thì ngắt tiếp, tránh cả đám đông ùa vào lúc họ vừa đứng dậy.',
    },
  ],
};

const breakerAllows = (s: Sim, isProbe: boolean): boolean => {
  if (!s.p['cau-dao']) return true;
  if (s.mem.br === 'mo') return false;
  if (s.mem.br === 'nua') return isProbe && !s.mem.probing;
  return true;
};
const callSupplier = (s: Sim) => {
  if (!breakerAllows(s, true)) return withoutSupplier(s);
  if (s.mem.br === 'nua') s.mem.probing = true;
  s.mark('goi');
  return { t: 'call' as const, to: 'ncc', timeout: s.num('cho') };
};
const withoutSupplier = (s: Sim) => {
  if (s.p.thay) {
    s.mark('thay');
    return { t: 'ok' as const };
  }
  return { t: 'fail' as const, code: '502' };
};
const noteResult = (s: Sim, ok: boolean) => {
  if (!s.p['cau-dao']) {
    s.mem.br = undefined;
    return;
  }
  if (s.mem.br === 'nua') {
    s.mem.br = ok ? 'noi' : 'mo';
    if (ok) s.mem.closedAt = s.t;
    else s.mem.openedAt = s.t;
    s.mem.streak = 0;
    return;
  }
  s.mem.streak = ok ? 0 : (s.mem.streak ?? 0) + 1;
  if (s.mem.streak >= 4 && s.mem.br !== 'mo') {
    s.mem.br = 'mo';
    s.mem.openedAt = s.t;
  }
};

const CYCLE = 24;
const FLEET = 8;

export const rushHour: Lesson = {
  id: 'gio-tan-tam',
  track: 'system',
  title: 'Giờ tan tầm',
  topic: 'Tự động co giãn, thời gian khởi động',
  scale: '60 triệu',
  minutes: 6,
  story: [
    'Ba giờ chiều vắng hoe. Năm giờ tan tầm thì chen không lọt. Chín giờ tối lại vắng.',
    'Thuê đủ xe cho lúc đông nhất thì cả ngày trả tiền cho xe đứng không. Thuê vừa cho lúc vắng thì năm giờ khách bỏ đi hết.',
    'Nên cô Tư giao một quy tắc: **xe nào cũng bận quá mức này thì gọi thêm xe, rảnh thì cho về bớt**. Nghe gọn, cho tới khi cô nhận ra gọi xe ra tới nơi **mất vài phút**, còn khách thì tới trong vài giây.',
  ],
  question: 'Nên gọi thêm xe từ lúc nào để xe kịp tới trước khách?',
  world: (p, mem) => {
    const n = p.tu ? Number(mem.n ?? p['toi-thieu']) : Number(p.so);
    const ids = Array.from({ length: n }, (_, i) => `xe${i + 1}`);
    return {
      sources: [
        {
          id: 'ngo',
          x: -9,
          z: 0,
          shop: 'Cổng cơ quan',
          tech: 'Người dùng',
          rate: (s) => demand(s.t),
          spawn: () => ({ to: 'dp' }),
        },
      ],
      nodes: [
        {
          id: 'dp',
          model: 'balancer',
          x: -3,
          z: 0,
          shop: 'Người điều phối',
          tech: 'Cân bằng tải + bộ co giãn',
          about: 'Vừa chia khách vừa đếm xem các xe bận cỡ nào để gọi thêm hoặc cho về.',
          slots: Infinity,
          service: 0.06,
          cost: 2,
          run: (_e, s) => {
            const ready = ids.filter((id) => s.looksHealthy(id) && isWarm(s, id));
            const to = s.leastLoaded(ready);
            return to ? { t: 'go', to } : { t: 'fail', code: '503' };
          },
        },
        ...ids.map((id, i): NodeDef => ({
          id,
          model: 'cart',
          x: i < 4 ? 3.4 : 7.4,
          z: spread(i % 4, 4, 2.9),
          shop: `Xe ${i + 1}`,
          tech: `Máy ${i + 1}`,
          about: 'Xe mờ là xe đang dọn hàng ra, chưa bán được.',
          slots: 1,
          service: 0.8,
          queueCap: 3,
          patience: 6,
          cost: 3,
          killable: true,
          ghost: Boolean(p.tu) && (mem.warm?.[id] ?? 0) > (mem.now ?? 0),
        })),
      ],
      links: [['ngo', 'dp'], ...ids.map((id): [string, string] => ['dp', id])],
      tick: (s, dt) => autoscale(s, dt),
    };
  },
  params: [
    { id: 'tu', type: 'toggle', shop: 'Tự gọi thêm, tự cho về', tech: 'Autoscaling', def: false },
    {
      id: 'so',
      type: 'range',
      shop: 'Số xe thuê cố định',
      tech: 'Số máy cố định',
      help: 'Chỉ dùng khi tắt tự động.',
      min: 1,
      max: FLEET,
      step: 1,
      def: 3,
    },
    {
      id: 'muc',
      type: 'range',
      shop: 'Bận tới mức này thì gọi thêm',
      tech: 'Mức sử dụng mục tiêu',
      min: 30,
      max: 95,
      step: 5,
      def: 95,
      format: (v) => `${v}%`,
    },
    {
      id: 'toi-thieu',
      type: 'range',
      shop: 'Luôn giữ ít nhất',
      tech: 'Số máy tối thiểu',
      min: 1,
      max: 4,
      step: 1,
      def: 1,
      format: (v) => `${v} xe`,
    },
    {
      id: 'don',
      type: 'range',
      shop: 'Dọn xe ra mất',
      tech: 'Thời gian khởi động',
      min: 0,
      max: 8,
      step: 0.5,
      def: 6,
      format: seconds,
    },
  ],
  readouts: [
    readError,
    {
      id: 'demand',
      shop: 'Khách đang tới',
      tech: 'Lưu lượng hiện tại',
      value: (s) => `${dec(demand(s.t))}/s`,
      spark: (s) => demand(s.t),
    },
    readCount('n', 'Xe đang có', 'Số máy', (s) => s.nodes.size - 1),
    {
      id: 'last',
      shop: 'Chu kỳ vừa rồi',
      tech: 'Lỗi và số máy trung bình của chu kỳ trước',
      value: (s) => (s.mem.last ? `${pct(s.mem.last.err)} lỗi, ${dec(s.mem.last.carts)} xe` : 'đang đo'),
      tone: (s) => (!s.mem.last ? undefined : s.mem.last.err < 0.03 ? 'ok' : s.mem.last.err < 0.1 ? 'warn' : 'bad'),
    },
  ],
  missions: [
    {
      id: 'du-xe',
      text: 'Tắt tự động, qua trọn một chu kỳ với lỗi dưới 2%.',
      hint: 'Một chu kỳ dài 24 giây. Thuê đủ cho lúc đông nhất, rồi nhìn xem lúc vắng có bao nhiêu xe ngồi không.',
      check: (s) => !s.p.tu && Boolean(s.mem.last) && s.mem.last.err < 0.02,
      demo: [{ set: { tu: false, so: 8 }, say: 'Tám xe đứng cả ngày: không ai bỏ về, nhưng tốn.' }],
    },
    {
      id: 'co-gian',
      text: 'Bật tự động, qua trọn một chu kỳ với lỗi dưới 3% mà trung bình không quá 6 xe.',
      hint: 'Gọi xe sớm hơn (mức mục tiêu thấp hơn), giữ sẵn vài xe, và làm xe dọn ra nhanh hơn.',
      check: (s) => Boolean(s.p.tu) && Boolean(s.mem.last) && s.mem.last.err < 0.03 && s.mem.last.carts <= 6,
      demo: [
        { set: { tu: true, muc: 60, 'toi-thieu': 3, don: 1 }, say: 'Gọi thêm từ mức 60%, xe dọn ra trong 1 giây.' },
      ],
    },
    {
      id: 'qua-tre',
      text: 'Xem tự động mà vẫn hỏng: lỗi trên 10% trong một chu kỳ dù đang bật.',
      hint: 'Để xe dọn ra thật chậm và chỉ gọi thêm khi đã rất bận.',
      check: (s) => Boolean(s.p.tu) && Boolean(s.mem.last) && s.mem.last.err > 0.1,
      demo: [{ set: { tu: true, muc: 95, 'toi-thieu': 1, don: 8 }, say: 'Xe tới nơi thì khách đã đi mất.' }],
    },
  ],
  terms: [
    {
      shop: 'Tự gọi thêm xe',
      tech: 'Autoscaling',
      text: 'Thêm bớt máy theo một chỉ số: mức sử dụng CPU, độ dài hàng đợi, số yêu cầu.',
    },
    {
      shop: 'Dọn xe ra',
      tech: 'Cold start',
      text: 'Khoảng từ lúc xin máy tới lúc máy phục vụ được: bật máy, tải ứng dụng, làm nóng cache.',
    },
    {
      shop: 'Đừng gọi rồi cho về liên tục',
      tech: 'Cooldown',
      text: 'Khoảng nghỉ giữa hai lần co giãn để hệ thống khỏi giật cục.',
    },
    {
      shop: 'Biết năm giờ sẽ đông',
      tech: 'Scheduled scaling',
      text: 'Lịch đã biết trước thì tăng máy trước giờ, khỏi đợi chỉ số báo.',
    },
  ],
  tradeoffs: [
    'Mức mục tiêu thấp: an toàn hơn, trả tiền nhiều hơn.',
    'Mức mục tiêu cao: rẻ, nhưng khi báo động thì đã muộn.',
    'Khởi động nhanh có giá trị hơn quy tắc khéo. Giảm từ 6 giây xuống 1 giây là bớt được cả một đống xe chờ sẵn.',
  ],
  myth: {
    wrong: 'Bật autoscaling là khỏi lo quá tải.',
    right:
      'Nó phản ứng với chuyện đã xảy ra. Lưu lượng tăng nhanh hơn thời gian khởi động thì vẫn phải có phần dư sẵn, hàng đợi hoặc giới hạn lượt.',
  },
  code: {
    lang: 'yaml',
    title: 'Quy tắc co giãn trong Kubernetes',
    text: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: xe-banh-mi }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: xe-banh-mi }
  minReplicas: 3
  maxReplicas: 20
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
  behavior:
    scaleDown: { stabilizationWindowSeconds: 300 }   # cho về từ từ`,
  },
  explain: {
    prompt: 'Vì sao có hệ thống tự gọi thêm xe rồi mà lúc năm giờ khách vẫn bỏ về?',
    ideas: [
      {
        label: 'Xe cần thời gian để ra tới nơi',
        any: ['mat thoi gian', 'mat mot luc', 'don xe', 'bay hang', 'chua kip', 'cham', 'tre', 'moi toi', 'toi noi'],
        nudge: 'Từ lúc gọi tới lúc bán được bánh thì sao?',
      },
      {
        label: 'Khách tới nhanh hơn',
        any: ['nhanh hon', 'don toi', 'cung luc', 'cung mot luc', 'ua ra', 'un un', 'dot ngot', 'vai giay'],
        nudge: 'Khách tới nhanh cỡ nào so với xe?',
      },
      {
        label: 'Phải gọi sớm hoặc giữ sẵn vài xe',
        any: ['goi som', 'giu san', 'du phong', 'truoc', 'du san'],
        nudge: 'Bạn sẽ đổi quy tắc ra sao?',
      },
    ],
    sample:
      'Từ lúc gọi tới lúc xe bày hàng xong mất một lúc, mà năm giờ thì người ta ùa ra cùng một lúc. Xe tới nơi thì khách đã bỏ đi. Nên phải gọi thêm từ lúc mới hơi đông, và lúc nào cũng giữ sẵn vài xe.',
  },
  quiz: [
    {
      q: 'Máy mất 4 phút để sẵn sàng, còn lưu lượng gấp đôi trong 1 phút vào đúng 9 giờ mỗi sáng. Cách nào hợp lý nhất?',
      options: ['Tăng mức mục tiêu lên 95%', 'Đặt lịch tăng máy từ 8 giờ 50', 'Giảm số máy tối thiểu', 'Tắt co giãn'],
      answer: 1,
      why: 'Đã biết giờ thì đừng chờ chỉ số báo. Tăng trước 10 phút là kịp khởi động.',
    },
    {
      q: 'Máy cứ được thêm rồi bớt liên tục mỗi phút. Nên chỉnh gì?',
      options: [
        'Thêm khoảng nghỉ trước khi giảm máy',
        'Xoá số máy tối đa',
        'Đo bằng số đăng ký mới',
        'Giảm thời gian đo xuống 1 giây',
      ],
      answer: 0,
      why: 'Dao động (flapping) thường do giảm máy quá nhanh. Cho về từ từ sẽ êm.',
    },
    {
      q: 'Worker xử lý hàng đợi nên co giãn theo chỉ số nào?',
      options: [
        'Số người đang xem trang chủ',
        'Độ dài hàng đợi hoặc tuổi của việc cũ nhất',
        'Dung lượng ổ cứng',
        'Số dòng mã',
      ],
      answer: 1,
      why: 'Worker có thể đang chờ mạng nên CPU thấp dù việc tồn đọng nhiều. Hàng đợi mới phản ánh đúng việc chưa làm.',
    },
  ],
};

function demand(t: number): number {
  const phase = (t % CYCLE) / CYCLE;
  const wave = Math.max(0, Math.sin(phase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5);
  return 0.8 + 6.4 * wave ** 1.6;
}
const isWarm = (s: Sim, id: string) => !s.p.tu || (s.mem.warm?.[id] ?? 0) <= s.t;

function autoscale(s: Sim, dt: number): void {
  s.mem.now = s.t;
  const carts = [...s.nodes.keys()].filter((id) => id.startsWith('xe'));

  // One full cycle, measured only if the settings did not change halfway through.
  const cycle = Math.floor(s.t / CYCLE);
  if (s.mem.cycle !== cycle) {
    const start = s.mem.cycleStart ?? 0;
    const seen = s.totals.ok + s.totals.failed - (s.mem.seen0 ?? 0);
    if (s.mem.cycle !== undefined && start >= s.changedAt - 0.1 && seen > 20)
      s.mem.last = { err: (s.totals.failed - (s.mem.failed0 ?? 0)) / seen, carts: s.mem.cartTime / CYCLE };
    s.mem.cycle = cycle;
    s.mem.cycleStart = s.t;
    s.mem.seen0 = s.totals.ok + s.totals.failed;
    s.mem.failed0 = s.totals.failed;
    s.mem.cartTime = 0;
  }
  if (s.mem.judged !== s.changedAt) {
    s.mem.judged = s.changedAt;
    s.mem.last = undefined;
  }
  s.mem.cartTime = (s.mem.cartTime ?? 0) + carts.length * dt;

  if (!s.p.tu) {
    s.mem.n = undefined;
    s.mem.warm = {};
    return;
  }
  const warm: Record<string, number> = (s.mem.warm ??= {});
  const n: number = s.mem.n ?? s.num('toi-thieu');
  s.mem.scaleIn = (s.mem.scaleIn ?? 0) - dt;
  // Redraw once a cart finishes warming up.
  if (carts.some((id) => warm[id] !== undefined && warm[id]! <= s.t && s.nodes.get(id)?.ghost)) s.rebuild();
  if (s.mem.scaleIn > 0) return;
  s.mem.scaleIn = 0.5;

  const ready = carts.filter((id) => isWarm(s, id));
  const pressure = ready.reduce((sum, id) => sum + s.util(id) + s.queue(id) * 0.35, 0) / Math.max(1, ready.length);
  const goal = s.num('muc') / 100;
  const floor = s.num('toi-thieu');
  const want = Math.max(floor, Math.min(FLEET, Math.ceil((ready.length * pressure) / goal)));
  if (want > n || n < floor) {
    const next = Math.max(want, floor);
    for (let i = n; i < next; i++) warm[`xe${i + 1}`] = s.t + s.num('don');
    s.mem.n = next;
    s.mem.quietSince = undefined;
    s.rebuild();
  } else if (want < n && ready.length === carts.length) {
    s.mem.quietSince ??= s.t;
    if (s.t - s.mem.quietSince > 2) {
      s.mem.n = n - 1;
      s.mem.quietSince = s.t - 1;
      s.rebuild();
    }
  } else s.mem.quietSince = undefined;
}

const LAND = [
  { id: 'bac', name: 'Bắc', z: -5.4 },
  { id: 'trung', name: 'Trung', z: 0 },
  { id: 'nam', name: 'Nam', z: 5.4 },
] as const;
const NEXT_BEST: Record<string, string[]> = {
  bac: ['trung', 'nam'],
  trung: ['nam', 'bac'],
  nam: ['trung', 'bac'],
};

export const hundredMillion: Lesson = {
  id: 'tram-trieu',
  track: 'system',
  title: 'Một trăm triệu ổ bánh mì',
  topic: 'Nhiều vùng, chuyển vùng, định lý CAP',
  scale: '100 triệu',
  minutes: 8,
  story: [
    'Ba miền, mỗi miền một tổng kho với đủ xe, đủ sổ. Khách ở đâu được phục vụ ở đó, và các miền **chép sổ cho nhau** qua một sợi cáp dài.',
    'Ở cỡ này, chuyện "một trên một triệu" xảy ra **một trăm lần mỗi ngày**. Cả một miền mất điện không còn là chuyện hiếm, mà là chuyện phải tập trước.',
    'Khó nhất là khi cáp đứt: miền Nam vẫn sống, nhưng không hỏi được hai miền kia. Có người muốn đặt ổ bánh **cuối cùng**. Bán, và có thể miền Bắc cũng vừa bán nó? Hay từ chối, và mất khách?',
  ],
  question: 'Khi không liên lạc được với nhau, bạn chọn đúng hay chọn luôn phục vụ?',
  world: (p) => ({
    sources: LAND.map((r) => ({
      id: `khach-${r.id}`,
      x: -8,
      z: r.z,
      shop: `Khách miền ${r.name}`,
      tech: `Người dùng ${r.name}`,
      rate: Number(p.khach),
      spawn: (s: Sim) => {
        let to: string = r.id;
        // DNS answers are remembered for a while, so visitors keep walking to a dead region.
        if (s.p.chuyen && s.downFor(r.id) > s.num('dns')) to = NEXT_BEST[r.id]!.find((id) => !s.isDown(id)) ?? r.id;
        return { to, kind: s.chance(0.35) ? 'ghi' : 'doc' };
      },
    })),
    nodes: LAND.flatMap((r): NodeDef[] => [
      {
        id: r.id,
        model: 'cart',
        x: 0.5,
        z: r.z,
        shop: `Tổng kho miền ${r.name}`,
        tech: `Vùng ${r.name}`,
        about: `Phục vụ khách miền ${r.name}. Cho sập để xem hai miền kia có gánh nổi không.`,
        slots: 2 * Number(p.xe),
        service: 0.6,
        queueCap: 10,
        patience: 9,
        cost: 4 * Number(p.xe),
        killable: true,
        tone: r.id === 'nam' ? 'green' : undefined,
        run: (e, s) => {
          if (e.kind === 'ghi' && s.mem.cut && r.id === 'nam') {
            if (s.p.cap === 'cp') {
              s.mark('tu-choi');
              return { t: 'fail', code: '503' };
            }
            if (s.chance(0.3)) s.mark('xung-dot');
          }
          return { t: 'call', to: `so-${r.id}` };
        },
      },
      {
        id: `so-${r.id}`,
        model: 'annex',
        x: 5.4,
        z: r.z,
        shop: `Sổ miền ${r.name}`,
        tech: `CSDL ${r.name}`,
        about: 'Mỗi miền giữ một bản sổ và chép cho hai miền kia.',
        slots: 6,
        service: 0.2,
        cost: 8,
        run: (e, s) => {
          if (e.kind === 'ghi')
            for (const o of LAND)
              if (o.id !== r.id && !(s.mem.cut && (o.id === 'nam' || r.id === 'nam')))
                s.spawn(`so-${r.id}`, { to: `so-${o.id}`, look: 'sync', kind: 'chep', job: true });
          return { t: 'ok' };
        },
        enter: (e) => (e.kind === 'chep' ? { t: 'ok' } : undefined),
      },
    ]),
    links: [
      ...LAND.flatMap((r): [string, string][] => [
        [`khach-${r.id}`, r.id],
        [r.id, `so-${r.id}`],
      ]),
      ['so-bac', 'so-trung'],
      ['so-trung', 'so-nam'],
    ],
  }),
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách mỗi miền',
      tech: 'Lưu lượng mỗi vùng',
      min: 1,
      max: 4,
      step: 0.5,
      def: 2.5,
      format: perSecond,
    },
    {
      id: 'xe',
      type: 'range',
      shop: 'Số xe mỗi miền',
      tech: 'Công suất mỗi vùng',
      help: 'Mỗi xe hai người bán.',
      min: 1,
      max: 6,
      step: 1,
      def: 3,
    },
    {
      id: 'chuyen',
      type: 'toggle',
      shop: 'Miền nào sập thì đưa khách sang miền gần nhất',
      tech: 'Chuyển vùng qua DNS',
      def: false,
    },
    {
      id: 'dns',
      type: 'range',
      shop: 'Bao lâu khách mới biết địa chỉ mới',
      tech: 'TTL của DNS',
      min: 1,
      max: 12,
      step: 1,
      def: 8,
      format: seconds,
    },
    {
      id: 'cap',
      type: 'choice',
      shop: 'Khi đứt cáp thì',
      tech: 'Lựa chọn CAP',
      def: 'cp',
      options: [
        { v: 'cp', label: 'Thà từ chối (CP)' },
        { v: 'ap', label: 'Cứ bán (AP)' },
      ],
    },
  ],
  actions: [
    {
      id: 'dut-cap',
      label: 'Cắt cáp miền Nam',
      tone: 'danger',
      run: (s) => {
        s.mem.cut = true;
        s.mem.cutAt = s.t;
      },
    },
    { id: 'noi-cap', label: 'Nối lại cáp', run: (s) => void (s.mem.cut = false) },
  ],
  readouts: [
    readError,
    readRate,
    readP95(3.5, 7),
    readCount('tu-choi', 'Đơn bị từ chối vì đứt cáp', 'Lỗi do chọn CP', (s) => s.recent('tu-choi')),
    readCount(
      'xung-dot',
      'Đơn bán trùng',
      'Xung đột do chọn AP',
      (s) => s.recent('xung-dot'),
      (v) => (v ? 'warn' : 'ok'),
    ),
    {
      id: 'cost',
      shop: 'Tiền thuê mỗi tháng',
      tech: 'Chi phí hạ tầng',
      value: (_s, snap) => money(snap.cost),
      spark: (_s, snap) => snap.cost,
    },
  ],
  missions: [
    {
      id: 'mat-mien',
      text: 'Cho cả một miền sập mà lỗi vẫn dưới 4%, liền 8 giây.',
      hint: 'Cần ba thứ: bật chuyển vùng, địa chỉ mới lan nhanh, và miền bên cạnh dư sức gánh trọn khách của miền đã sập.',
      hold: 8,
      check: (s, snap) => LAND.some((r) => s.downFor(r.id) > 10) && snap.err < 0.04 && snap.okRate > 5,
      demo: [
        { set: { khach: 2.5, xe: 6, chuyen: true, dns: 1 }, say: 'Mỗi miền sáu xe, gấp đôi mức cần lúc thường.' },
        { wait: 6 },
        { kill: 'bac', say: 'Miền Bắc mất điện. Khách được đưa sang miền Trung.' },
      ],
    },
    {
      id: 'chon-ban',
      text: 'Cắt cáp miền Nam và giữ lỗi dưới 3%, liền 8 giây.',
      hint: 'Muốn ai cũng được phục vụ thì phải chấp nhận có đơn bán trùng.',
      hold: 8,
      check: (s, snap) =>
        Boolean(s.mem.cut) && s.t - s.mem.cutAt > 10 && s.p.cap === 'ap' && snap.err < 0.03 && snap.okRate > 4,
      demo: [
        { set: { cap: 'ap', xe: 4, khach: 2.5 }, say: 'Chọn AP: cứ bán, gỡ rối sau.' },
        { wait: 3 },
        { act: 'dut-cap', say: 'Không ai bị từ chối, nhưng số đơn trùng bắt đầu nhảy.' },
      ],
    },
    {
      id: 'chon-dung',
      text: 'Cắt cáp miền Nam và không để đơn nào bán trùng, liền 8 giây.',
      hint: 'Chọn CP rồi nhìn tỉ lệ lỗi: đó là cái giá.',
      hold: 8,
      check: (s, snap) =>
        Boolean(s.mem.cut) &&
        s.t - s.mem.cutAt > 10 &&
        s.p.cap === 'cp' &&
        s.recent('xung-dot') === 0 &&
        s.recent('tu-choi') >= 3 &&
        snap.okRate > 4,
      demo: [
        { set: { cap: 'cp', xe: 4, khach: 2.5 }, say: 'Chọn CP: không chắc thì không bán.' },
        { wait: 3 },
        { act: 'dut-cap', say: 'Sổ luôn đúng, đổi lại một phần khách miền Nam bị từ chối.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Mỗi miền một tổng kho',
      tech: 'Multi-region',
      text: 'Chạy hệ thống ở nhiều vùng địa lý để gần khách và để không chết cùng lúc.',
    },
    { shop: 'Dư sức gánh miền khác', tech: 'N+1 capacity', text: 'Mất một phần mà phần còn lại vẫn đủ.' },
    {
      shop: 'Cáp đứt, hai bên vẫn sống',
      tech: 'Network partition',
      text: 'Chữ P trong CAP. Với hệ thống phân tán thì đây là chuyện sẽ xảy ra, không phải thứ được chọn.',
    },
    {
      shop: 'Thà từ chối / cứ bán',
      tech: 'CP / AP',
      text: 'Khi mạng bị chia cắt, hoặc giữ nhất quán và từ chối một số yêu cầu, hoặc luôn trả lời và chấp nhận lệch tạm thời.',
    },
  ],
  tradeoffs: [
    'Dư công suất ở mỗi vùng nghĩa là lúc bình thường phần lớn máy ngồi chơi. Đó là phí bảo hiểm.',
    'TTL DNS ngắn thì chuyển vùng nhanh, nhưng tên miền bị hỏi nhiều hơn.',
    'CP hợp với tiền và tồn kho. AP hợp với lượt thích, giỏ hàng, bài đăng. Một công ty thường dùng cả hai cho các phần khác nhau.',
  ],
  myth: {
    wrong: 'CAP nghĩa là chọn 2 trong 3, nên cứ chọn C và A.',
    right:
      'Mạng đứt là việc ngoài ý muốn, bạn không "không chọn P" được. CAP chỉ hỏi: khi mạng đứt, bạn bỏ C hay bỏ A? Lúc mạng bình thường bạn có cả hai.',
  },
  code: {
    lang: 'text',
    title: 'Tính nhẩm cho 100 triệu khách mỗi ngày',
    text: `100.000.000 khách × 5 yêu cầu = 500 triệu yêu cầu/ngày
500.000.000 / 86.400 giây     ≈ 5.800 yêu cầu/giây (trung bình)
giờ cao điểm × 3              ≈ 17.400 yêu cầu/giây
cache đỡ 90%                  ≈ 1.740 yêu cầu/giây tới cơ sở dữ liệu
mỗi đơn 1 KB × 20 triệu đơn   ≈ 20 GB/ngày ≈ 7 TB/năm`,
  },
  lab: 'nines',
  explain: {
    prompt: 'Cáp đứt, miền Nam còn đúng một ổ cuối. Giải thích hai lựa chọn và cái giá của mỗi bên.',
    ideas: [
      {
        label: 'Không hỏi được miền khác',
        any: ['khong hoi duoc', 'dut', 'khong lien lac', 'khong biet', 'mat lien lac'],
        nudge: 'Vì sao miền Nam không chắc chắn ổ bánh còn hay hết?',
      },
      {
        label: 'Cứ bán: có thể bán trùng',
        any: ['ban trung', 'hai nguoi', 'xin loi', 'trung', 'ban hai lan'],
        nudge: 'Cứ bán thì rủi ro là gì?',
      },
      {
        label: 'Từ chối: đúng nhưng mất khách',
        any: ['tu choi', 'mat khach', 'khong ban', 'bo ve', 'doi'],
        nudge: 'Từ chối thì mất gì?',
      },
      {
        label: 'Tuỳ món mà chọn',
        any: ['tuy', 'tien', 'quan trong', 'phu thuoc', 'luot thich', 'truong hop'],
        nudge: 'Có phải lúc nào cũng chọn giống nhau không?',
      },
    ],
    sample:
      'Cáp đứt nên miền Nam không hỏi được miền Bắc đã bán ổ cuối chưa. Cứ bán thì khách vui, nhưng lỡ bán trùng thì phải xin lỗi và hoàn tiền một người. Từ chối thì sổ sách luôn đúng, nhưng mất khách. Tuỳ món mà chọn: chuyện tiền bạc thì thà từ chối, chuyện bấm thích thì cứ cho qua.',
  },
  quiz: [
    {
      q: 'Hai vùng, mỗi vùng chạy 70% công suất. Một vùng sập và toàn bộ khách dồn sang vùng kia. Điều gì xảy ra?',
      options: [
        'Ổn, vì 70% còn dưới 100%',
        'Vùng còn lại phải gánh 140% và sập theo',
        'Độ trễ giảm một nửa',
        'Dữ liệu tự nhân đôi',
      ],
      answer: 1,
      why: '70% + 70% = 140%. Với hai vùng, mỗi vùng chỉ nên chạy dưới 50% nếu muốn gánh được cho nhau.',
    },
    {
      q: 'Chức năng nào hợp với lựa chọn AP nhất?',
      options: ['Chuyển tiền', 'Đếm lượt thích', 'Bán vé ghế ngồi có số', 'Cấp số hoá đơn liên tục'],
      answer: 1,
      why: 'Lệch vài lượt thích trong vài giây không hại ai. Ba việc còn lại sai một lần là có người mất tiền hoặc mất ghế.',
    },
    {
      q: 'Cam kết hoạt động 99,9% cho phép ngừng tối đa khoảng bao lâu mỗi tháng?',
      options: ['4 phút', '43 phút', '7 giờ', '1 ngày'],
      answer: 1,
      why: '30 ngày có 43.200 phút, 0,1% của nó là khoảng 43 phút.',
    },
  ],
};

export const SYSTEM_B: Lesson[] = [ticketRail, cornerKiosks, lostSupplier, rushHour, hundredMillion];
