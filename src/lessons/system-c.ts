import type { Sim } from '../sim/engine.ts';
import { dec, perSec, readError, readP95, readShare, readUtil } from './common.ts';
import type { Lesson } from './types.ts';

const LIST = 6;

export const bookIndex: Lesson = {
  id: 'muc-luc-so',
  track: 'system',
  title: 'Mục lục cuốn sổ',
  topic: 'Index, truy vấn N+1',
  scale: '100.000',
  minutes: 7,
  story: [
    'Kho giữ sổ đơn hàng. Khách hỏi: "Đơn của số điện thoại này đâu?". Thủ kho **lật từng trang** từ đầu tới khi thấy. Sổ mỏng thì nhanh, sổ càng dày càng lâu.',
    'Cô Tư làm một **mục lục** theo số điện thoại dán ở cuối sổ. Giờ tra một phát là biết trang nào.',
    'Lại có chuyện khác: màn hình "sáu đơn gần nhất" gọi thủ kho **bảy lần**, một lần lấy danh sách rồi mỗi đơn hỏi thêm một lần tên người mua. Mỗi lần đi lại là một lần chờ.',
    'Thấy mục lục hay quá, có người làm luôn **bốn cái mục lục nữa** "để phòng khi cần". Từ đó mỗi lần ghi một đơn phải sửa cả năm chỗ.',
  ],
  question: 'Kho chậm vì ít người, hay vì mình hỏi sai cách?',
  world: () => ({
    sources: [
      {
        id: 'ngo',
        x: -9,
        z: 0,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: (s) => s.num('khach'),
        spawn: (s) => {
          const r = s.rng();
          return { to: 'xe', kind: r < 0.45 ? 'tim' : r < 0.7 ? 'danh' : 'ghi' };
        },
      },
    ],
    nodes: [
      {
        id: 'xe',
        model: 'cart',
        x: -1.5,
        z: 0,
        shop: 'Quầy',
        tech: 'Máy chủ ứng dụng',
        about: 'Muốn trả lời khách thì phải hỏi kho. Hỏi một lần hay bảy lần là do cách viết ở quầy.',
        slots: 14,
        service: 0.1,
        queueCap: 14,
        patience: 12,
        cost: 6,
        run: (e, s) => {
          e.data.left = e.kind === 'danh' && !s.p.gop ? LIST : 0;
          e.data.op = e.kind;
          s.mark('khach-hoi');
          s.mark('hoi-kho');
          return { t: 'call', to: 'kho' };
        },
        resume: (e, s, result) => {
          if (result !== 'ok') return { t: 'fail', code: '502' };
          if (e.data.left > 0) {
            e.data.left--;
            e.data.op = 'ten';
            s.mark('hoi-kho');
            return { t: 'call', to: 'kho' };
          }
          return { t: 'ok' };
        },
      },
      {
        id: 'kho',
        model: 'warehouse',
        x: 6,
        z: 0,
        shop: 'Kho sổ',
        tech: 'Cơ sở dữ liệu',
        about: 'Hai thủ kho. Tra có mục lục thì gần như tức thì, không có thì phải lật từng trang.',
        slots: 2,
        queueCap: 30,
        cost: 9,
        service: (e, s) => {
          if (e.data.op === 'tim') return s.p.muc ? 0.1 : 0.06 * s.num('day');
          if (e.data.op === 'danh') return s.p.gop ? 0.16 : 0.1;
          if (e.data.op === 'ten') return 0.08;
          return 0.14 + 0.05 * (s.p.muc ? 1 : 0) + 0.3 * s.num('thua');
        },
      },
    ],
    links: [
      ['ngo', 'xe'],
      ['xe', 'kho'],
    ],
  }),
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách tới',
      tech: 'Lưu lượng',
      min: 0.5,
      max: 5,
      step: 0.5,
      def: 2,
      format: perSec,
    },
    {
      id: 'day',
      type: 'range',
      shop: 'Độ dày cuốn sổ',
      tech: 'Số dòng trong bảng',
      min: 1,
      max: 50,
      step: 1,
      def: 30,
      format: (v) => `${v} nghìn dòng`,
    },
    { id: 'muc', type: 'toggle', shop: 'Mục lục theo số điện thoại', tech: 'Index trên cột đang tìm', def: false },
    { id: 'gop', type: 'toggle', shop: 'Hỏi gộp một lần', tech: 'Gộp truy vấn (JOIN / IN)', def: false },
    {
      id: 'thua',
      type: 'range',
      shop: 'Mục lục làm sẵn "để phòng"',
      tech: 'Index không ai dùng',
      min: 0,
      max: 6,
      step: 1,
      def: 4,
    },
  ],
  readouts: [
    readError,
    readP95(4, 8),
    readUtil('kho', 'Kho bận', 'Tải cơ sở dữ liệu'),
    {
      id: 'moi',
      shop: 'Số lần hỏi kho mỗi khách',
      tech: 'Truy vấn mỗi request',
      value: (s) => dec(perGuest(s)),
      tone: (s) => (perGuest(s) < 1.3 ? 'ok' : perGuest(s) < 2 ? 'warn' : 'bad'),
      spark: perGuest,
    },
  ],
  missions: [
    {
      id: 'tra-nhanh',
      text: 'Với sổ từ 30 nghìn dòng và 2 khách/giây, kho bận dưới 70%, lỗi dưới 2%, liền 8 giây.',
      hint: 'Kho đang lật từng trang cho mỗi lần tìm. Cho nó một cái mục lục.',
      hold: 8,
      check: (s, snap) =>
        s.num('day') >= 30 &&
        s.num('khach') >= 2 &&
        s.util('kho') < 0.7 &&
        snap.err < 0.02 &&
        snap.okRate > 1 &&
        s.t - s.changedAt > 10,
      demo: [{ set: { muc: true, thua: 1 }, say: 'Có mục lục: tra một phát là ra trang.' }],
    },
    {
      id: 'hoi-mot-lan',
      text: 'Mỗi khách chỉ làm quầy hỏi kho đúng một lần, liền 8 giây.',
      hint: 'Màn hình danh sách đang hỏi tên từng người một.',
      hold: 8,
      check: (s) => s.recent('khach-hoi') > 8 && perGuest(s) < 1.05 && s.t - s.changedAt > 10,
      demo: [{ set: { gop: true, muc: true }, say: 'Lấy danh sách kèm luôn tên, một lần đi là đủ.' }],
    },
    {
      id: 'so-day-khach-dong',
      text: 'Sổ 50 nghìn dòng, từ 4 khách/giây, lỗi dưới 2%, 95% chờ dưới 5 giây, liền 8 giây.',
      hint: 'Mục lục giúp lúc đọc nhưng làm chậm lúc ghi. Cái nào không ai dùng thì bỏ.',
      hold: 8,
      check: (s, snap) =>
        s.num('day') === 50 &&
        s.num('khach') >= 4 &&
        snap.err < 0.02 &&
        snap.p95 < 5 &&
        snap.okRate > 2 &&
        s.t - s.changedAt > 10,
      demo: [
        {
          set: { day: 50, khach: 4, muc: true, gop: true, thua: 0 },
          say: 'Một mục lục đúng chỗ, hỏi gộp, không mục lục thừa.',
        },
      ],
    },
  ],
  terms: [
    { shop: 'Mục lục', tech: 'Index', text: 'Cấu trúc phụ giúp tìm dòng cần mà không đọc cả bảng.' },
    { shop: 'Lật từng trang', tech: 'Full table scan', text: 'Đọc hết bảng. Bảng gấp đôi thì lâu gấp đôi.' },
    {
      shop: 'Mỗi đơn hỏi thêm một lần',
      tech: 'N+1 query',
      text: 'Một truy vấn lấy danh sách rồi N truy vấn lấy chi tiết. Thường do ORM âm thầm làm.',
    },
    {
      shop: 'Hỏi trước cách thủ kho sẽ tra',
      tech: 'EXPLAIN',
      text: 'Lệnh cho xem kế hoạch chạy truy vấn, có dùng index hay không.',
    },
    {
      shop: 'Sửa cả năm mục lục mỗi lần ghi',
      tech: 'Write amplification',
      text: 'Một lần ghi kéo theo nhiều lần ghi khác.',
    },
  ],
  tradeoffs: [
    'Mỗi index làm đọc nhanh hơn nhưng ghi chậm hơn, và chiếm thêm chỗ.',
    'Gộp truy vấn bớt đi lại, nhưng gộp quá tay thì kéo về cả đống dữ liệu không dùng.',
    'Index trên cột chỉ có vài giá trị (ví dụ nam/nữ) hầu như vô ích.',
  ],
  myth: {
    wrong: 'Truy vấn chậm thì nâng cấp máy chủ cơ sở dữ liệu.',
    right:
      'Máy mạnh gấp đôi chỉ nhanh gấp đôi. Thêm đúng một index có thể nhanh gấp hàng nghìn lần. Xem kế hoạch truy vấn trước khi rút ví.',
  },
  code: {
    lang: 'sql',
    title: 'Hỏi trước, rồi làm mục lục',
    text: `-- Lật cả cuốn: "Seq Scan on don_hang"
EXPLAIN ANALYZE SELECT * FROM don_hang WHERE sdt = '0901234567';

-- CONCURRENTLY: làm mục lục mà không khoá sổ
CREATE INDEX CONCURRENTLY idx_don_sdt ON don_hang (sdt);

-- Thay vì hỏi tên từng người, hỏi một lần
SELECT d.*, k.ten
FROM don_hang d JOIN khach k ON k.id = d.khach_id
ORDER BY d.tao_luc DESC LIMIT 6;`,
  },
  explain: {
    prompt: 'Bạn của bạn có cuốn sổ địa chỉ dày cộp và than tìm tên lâu quá. Giải thích vì sao và nên làm gì.',
    ideas: [
      {
        label: 'Không có mục lục thì phải lật từng trang',
        any: ['lat tung trang', 'tung trang', 'lat ca cuon', 'tu dau', 'lat het'],
        nudge: 'Không có gì chỉ đường thì người ta tìm ra sao?',
      },
      {
        label: 'Mục lục chỉ thẳng tới trang',
        any: ['muc luc', 'chi thang', 'danh sach ten'],
        nudge: 'Thêm cái gì vào cuối sổ?',
      },
      {
        label: 'Càng nhiều mục lục thì ghi càng lâu',
        any: ['ghi', 'viet them', 'sua', 'cap nhat', 'them ten moi'],
        nudge: 'Mỗi lần thêm một người mới thì phải làm gì với các mục lục?',
      },
    ],
    sample:
      'Sổ không có mục lục thì muốn tìm một người phải lật từng trang, sổ càng dày càng lâu. Làm một cái mục lục theo tên ở cuối sổ thì nhìn vào là biết trang nào. Nhưng đừng làm nhiều loại quá, vì mỗi lần viết thêm một người lại phải sửa hết các mục lục đó.',
  },
  quiz: [
    {
      q: 'Trang danh sách 50 đơn chạy 51 truy vấn. Cách sửa nào đúng gốc nhất?',
      options: [
        'Thêm máy chủ ứng dụng',
        'Lấy đơn kèm thông tin khách trong một truy vấn',
        'Tăng timeout',
        'Thêm index cho mọi cột',
      ],
      answer: 1,
      why: 'Mỗi truy vấn đều nhanh, cái chậm là 51 lần đi lại. Gộp lại thì còn một hoặc hai.',
    },
    {
      q: 'Bảng nhật ký chỉ ghi, gần như không ai đọc. Nên có bao nhiêu index?',
      options: ['Càng nhiều càng tốt', 'Mỗi cột một cái', 'Càng ít càng tốt', 'Đúng năm cái'],
      answer: 2,
      why: 'Mỗi index là thêm việc cho mỗi lần ghi. Không ai đọc thì không có gì để đổi lại.',
    },
    {
      q: 'Truy vấn chạy nhanh trên máy bạn nhưng chậm trên thật. Nghi ngờ gì trước?',
      options: [
        'Bàn phím',
        'Bảng ở máy bạn có 100 dòng, bảng thật có 10 triệu dòng và thiếu index',
        'Phiên bản trình duyệt',
        'Tên bảng quá dài',
      ],
      answer: 1,
      why: 'Quét cả bảng 100 dòng thì tức thì. Lỗi thiếu index chỉ lộ ra khi dữ liệu đủ lớn.',
    },
  ],
};

function perGuest(s: Sim): number {
  const guests = s.recent('khach-hoi');
  return guests ? s.recent('hoi-kho') / guests : 0;
}

interface Waiting {
  who: number;
  at: number;
}

const waiting = (s: Sim): Waiting[] => (s.mem.waiting ??= []) as Waiting[];
const told = (s: Sim, w: Waiting) => {
  s.mark('bao');
  s.mark('tre', s.t - w.at);
};
/** The average, but news nobody has heard yet counts too, or a dead server would look quick. */
const delay = (s: Sim): number => {
  const late = waiting(s).map((w) => s.t - w.at);
  const heard = s.average('tre');
  const n = s.recent('bao');
  return n + late.length ? (heard * n + late.reduce((a, b) => a + b, 0)) / (n + late.length) : 0;
};

export const breadReady: Lesson = {
  id: 'banh-chin-thi-goi',
  track: 'system',
  title: 'Bánh chín thì gọi',
  topic: 'Polling, WebSocket, dữ liệu tức thời',
  scale: '1 triệu',
  minutes: 7,
  story: [
    'Khách đặt bánh xong ngồi chờ. Cứ vài giây lại có người chạy tới quầy: **"Của tôi xong chưa?"**. Mười lần hỏi thì chín lần câu trả lời là "chưa".',
    'Hỏi thưa thì bánh nguội mới biết. Hỏi dày thì người bán chỉ toàn trả lời "chưa", không còn tay đâu mà bán.',
    'Cô Tư phát cho mỗi khách một **cái còi rung**. Bánh chín thì còi kêu, không ai phải hỏi nữa. Nhưng tối hôm mất điện, mọi còi mất sóng cùng lúc, và có điện lại thì **cả trăm người ùa tới xin nối còi trong cùng một giây**.',
  ],
  question: 'Nên để khách hỏi, hay để tiệm gọi?',
  world: (p) => ({
    sources: [
      {
        id: 'ban',
        x: -8,
        z: 0,
        shop: 'Khách ngồi chờ',
        tech: 'Ứng dụng của khách',
        rate: (s) => (s.p.cach === 'hoi' ? s.num('nguoi') / s.num('nhip') : 0),
        spawn: (s) => ({ to: 'quay', kind: 'hoi', data: { who: Math.floor(s.rng() * s.num('nguoi')) } }),
      },
    ],
    nodes: [
      {
        id: 'quay',
        model: 'cart',
        x: 0,
        z: 0,
        shop: 'Quầy trả lời',
        tech: 'Máy chủ',
        about:
          p.cach === 'hoi'
            ? 'Mỗi lượt hỏi đều tốn công trả lời, kể cả khi câu trả lời là "chưa".'
            : 'Giữ sẵn đường dây tới từng khách. Có tin là báo ngay, không có tin thì không tốn gì.',
        slots: 4,
        service: (e) => (e.kind === 'noi' ? 0.3 : 0.2),
        queueCap: 14,
        patience: 6,
        killable: true,
        cost: 5,
        run: (e, s) => {
          if (e.kind === 'noi') return { t: 'ok' };
          const list = waiting(s);
          const mine = list.filter((w) => w.who === e.data.who);
          s.mark(mine.length ? 'co-tin' : 'vo-ich');
          for (const w of mine) told(s, w);
          s.mem.waiting = list.filter((w) => w.who !== e.data.who);
          return { t: 'ok' };
        },
      },
      {
        id: 'coi',
        model: 'bell',
        x: -4,
        z: 4.6,
        shop: 'Dàn còi rung',
        tech: 'Kết nối WebSocket đang mở',
        about: 'Nơi tin báo tới tay khách. Chỉ dùng khi tiệm chủ động gọi.',
        slots: Infinity,
        service: 0.02,
        ghost: p.cach === 'hoi',
        run: (e, s) => {
          told(s, e.data as Waiting);
          return { t: 'ok' };
        },
      },
      {
        id: 'lo',
        model: 'oven',
        x: 6.5,
        z: 0,
        shop: 'Lò nướng',
        tech: 'Nơi phát sinh sự kiện',
        about: 'Cứ mỗi giây có hơn một ổ chín, của một khách bất kỳ.',
        slots: Infinity,
        service: 0,
      },
    ],
    links: [
      ['ban', 'quay'],
      ['lo', 'quay'],
      ['quay', 'coi'],
    ],
    tick: (s, dt) => {
      s.mem.next = (s.mem.next ?? 1) - dt;
      if (s.mem.next <= 0) {
        s.mem.next = 0.75;
        waiting(s).push({ who: Math.floor(s.rng() * s.num('nguoi')), at: s.t });
      }
      if (s.p.cach === 'day' && !s.isDown('quay') && !(s.mem.offline > 0)) {
        for (const w of waiting(s))
          s.spawn('quay', { to: 'coi', look: 'ticket', kind: 'bao', job: true, data: { ...w } });
        s.mem.waiting = [];
      }
      const back = (s.mem.back ??= []) as number[];
      if (s.mem.reviveAt !== undefined && s.t >= s.mem.reviveAt) {
        s.mem.reviveAt = undefined;
        s.revive('quay');
        if (s.p.cach === 'day') {
          s.mem.offline = s.num('nguoi');
          for (let i = 0; i < s.num('nguoi'); i++) back.push(s.t + s.rng() * (s.p.gian ? 9 : 0.4));
        }
      }
      for (const at of back.filter((x) => x <= s.t)) {
        s.mem.offline = Math.max(0, s.mem.offline - 1);
        s.spawn('ban', { to: 'quay', kind: 'noi', data: { at } });
        s.mark('noi-lai');
      }
      s.mem.back = back.filter((x) => x > s.t);
    },
  }),
  params: [
    {
      id: 'cach',
      type: 'choice',
      shop: 'Ai hỏi ai',
      tech: 'Cách nhận tin',
      def: 'hoi',
      options: [
        { v: 'hoi', label: 'Khách tự hỏi' },
        { v: 'day', label: 'Tiệm gọi khách' },
      ],
    },
    {
      id: 'nguoi',
      type: 'range',
      shop: 'Khách đang chờ',
      tech: 'Số máy khách đang mở',
      min: 10,
      max: 80,
      step: 10,
      def: 40,
    },
    {
      id: 'nhip',
      type: 'range',
      shop: 'Bao lâu hỏi một lần',
      tech: 'Chu kỳ polling',
      min: 2,
      max: 20,
      step: 1,
      def: 10,
      format: (v) => `${v} giây`,
    },
    {
      id: 'gian',
      type: 'toggle',
      shop: 'Mất sóng thì mỗi người chờ một lúc khác nhau rồi nối lại',
      tech: 'Reconnect có jitter',
      def: false,
    },
  ],
  actions: [
    {
      id: 'mat-dien',
      label: 'Mất điện 2 giây',
      tone: 'danger',
      run: (s) => {
        s.kill('quay');
        s.mem.reviveAt = s.t + 2;
        s.mem.cutAt = s.t;
      },
    },
  ],
  readouts: [
    {
      id: 'tre',
      shop: 'Bánh chín bao lâu thì khách biết',
      tech: 'Độ trễ của tin',
      value: (s) => `${dec(delay(s))} giây`,
      tone: (s) => (delay(s) < 2 ? 'ok' : delay(s) < 5 ? 'warn' : 'bad'),
      spark: delay,
    },
    readShare(
      'vo-ich',
      'Lượt hỏi vô ích',
      'Request không có tin mới',
      (s) => s.ratio('vo-ich', 'co-tin'),
      (v) => (v < 0.2 ? 'ok' : v < 0.6 ? 'warn' : 'bad'),
    ),
    readUtil('quay', 'Quầy bận', 'Tải máy chủ'),
    readError,
  ],
  missions: [
    {
      id: 'hoi-day',
      text: 'Vẫn để khách tự hỏi, từ 40 người, nhưng ai cũng biết tin trong vòng 4 giây. Nhìn quầy bận tới đâu.',
      hint: 'Kéo "bao lâu hỏi một lần" xuống. Để ý bao nhiêu phần trăm lượt hỏi là vô ích.',
      hold: 6,
      check: (s, snap) =>
        s.p.cach === 'hoi' &&
        s.num('nguoi') >= 40 &&
        s.recent('bao') > 4 &&
        delay(s) < 4 &&
        snap.err < 0.05 &&
        s.t - s.changedAt > 12,
      demo: [{ set: { nhip: 4 }, say: 'Mỗi 4 giây hỏi một lần: tin nhanh hơn, quầy bận gấp mấy lần.' }],
    },
    {
      id: 'goi-khach',
      text: 'Tin tới trong 2 giây mà quầy bận dưới 20%, với từ 60 khách, liền 8 giây.',
      hint: 'Hỏi dày thì quầy bận, hỏi thưa thì tin chậm. Đổi người chủ động.',
      hold: 8,
      check: (s) =>
        s.num('nguoi') >= 60 && s.recent('bao') > 4 && delay(s) < 2 && s.util('quay') < 0.2 && s.t - s.changedAt > 10,
      demo: [{ set: { cach: 'day', nguoi: 60 }, say: 'Giữ sẵn đường dây, có tin mới gọi.' }],
    },
    {
      id: 'co-dien-lai',
      text: 'Tiệm gọi khách, từ 60 người: mất điện 2 giây rồi nối lại hết mà lỗi dưới 5%.',
      hint: 'Có điện lại, mọi người ùa tới cùng lúc. Bảo mỗi người chờ một khoảng ngẫu nhiên trước khi nối.',
      hold: 3,
      check: (s, snap) =>
        s.p.cach === 'day' &&
        s.num('nguoi') >= 60 &&
        s.mem.cutAt !== undefined &&
        s.t - s.mem.cutAt > 11 &&
        s.t - s.mem.cutAt < 40 &&
        s.recent('noi-lai', 40) >= s.num('nguoi') * 0.9 &&
        s.mem.offline === 0 &&
        snap.err < 0.05,
      demo: [
        { set: { cach: 'day', nguoi: 60, gian: true }, say: 'Mỗi máy sẽ chờ một khoảng khác nhau trước khi nối lại.' },
        { wait: 6 },
        { act: 'mat-dien', say: 'Mất điện. Có lại thì khách nối dần chứ không ùa vào.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Cứ vài giây hỏi một lần',
      tech: 'Polling',
      text: 'Đơn giản, chạy ở đâu cũng được, nhưng phần lớn lượt hỏi không có gì mới.',
    },
    {
      shop: 'Đứng chờ ở quầy tới khi có tin',
      tech: 'Long polling',
      text: 'Máy chủ giữ request lại tới khi có dữ liệu rồi mới trả lời.',
    },
    {
      shop: 'Còi rung hai chiều',
      tech: 'WebSocket',
      text: 'Một kết nối mở sẵn, hai bên gửi cho nhau lúc nào cũng được.',
    },
    {
      shop: 'Loa phát một chiều',
      tech: 'Server-Sent Events',
      text: 'Máy chủ đẩy tin xuống qua HTTP thường. Đủ dùng cho thông báo, bảng giá.',
    },
    {
      shop: 'Cả trăm người ùa tới cùng lúc',
      tech: 'Thundering herd',
      text: 'Nhiều máy cùng làm một việc trong cùng một khoảnh khắc.',
    },
    {
      shop: 'Mỗi người chờ một khoảng khác nhau',
      tech: 'Jitter',
      text: 'Cộng thêm một khoảng ngẫu nhiên để rải đều các lượt.',
    },
  ],
  tradeoffs: [
    'Polling dễ làm và dễ sửa. Dữ liệu vài phút mới đổi một lần thì cứ polling.',
    'WebSocket nhanh và nhẹ, nhưng máy chủ phải nhớ ai đang nối ở đâu, nên thêm máy hay khởi động lại đều phức tạp hơn.',
    'Đẩy tin không bảo đảm khách nhận được. Tin quan trọng vẫn phải cho khách hỏi lại khi nối lại.',
  ],
  myth: {
    wrong: 'Muốn tức thời thì luôn phải dùng WebSocket.',
    right:
      'Nếu chỉ máy chủ gửi xuống, Server-Sent Events đơn giản hơn nhiều. Nếu trễ mười giây vẫn được, polling là đủ.',
  },
  code: {
    lang: 'ts',
    title: 'Nối lại mà không giẫm lên nhau',
    text: `let lan = 0;
function noi() {
  const ws = new WebSocket('wss://tiem.example/bao-tin');
  ws.onopen = () => { lan = 0; hoiLaiTinDaLo(); };   // đẩy có thể rớt, nên hỏi bù
  ws.onmessage = (e) => hien(JSON.parse(e.data));
  ws.onclose = () => {
    const toiDa = Math.min(30_000, 1000 * 2 ** lan++);
    setTimeout(noi, Math.random() * toiDa);          // chờ ngẫu nhiên, càng hỏng càng thưa
  };
}`,
  },
  explain: {
    prompt: 'Giải thích cho em nhỏ: vì sao quán trà sữa đưa cái thẻ rung thay vì để khách hỏi "xong chưa" liên tục?',
    ideas: [
      {
        label: 'Hỏi hoài thì đa số câu trả lời là "chưa"',
        any: ['chua', 'hoi hoai', 'hoi lien tuc', 'vo ich', 'phi cong', 'met'],
        nudge: 'Mười lần hỏi thì mấy lần có tin?',
      },
      { label: 'Có tin thì tiệm gọi', any: ['rung', 'goi', 'bao', 'keu'], nudge: 'Cái thẻ làm gì khi đồ uống xong?' },
      {
        label: 'Mất sóng thì đừng ùa tới cùng lúc',
        any: ['cung luc', 'ua toi', 'un un', 'lan luot', 'tu tu', 'cho mot chut'],
        nudge: 'Nếu mọi thẻ cùng hỏng rồi cùng được sửa thì sao?',
      },
    ],
    sample:
      'Nếu ai cũng chạy ra hỏi hoài thì mười lần có chín lần nghe chưa xong, cô bán hàng mệt mà chẳng làm được gì. Đưa cái thẻ, nước xong thì thẻ rung, khỏi ai phải hỏi. Lỡ mọi thẻ cùng tắt thì đừng ùa tới cùng lúc, mỗi người chờ một chút rồi lần lượt ra đổi thẻ.',
  },
  quiz: [
    {
      q: 'Bảng điều khiển nội bộ, dữ liệu đổi 5 phút một lần, 10 người xem. Chọn gì?',
      options: ['WebSocket', 'Hỏi lại mỗi phút', 'Hàng đợi riêng cho từng người', 'Gọi điện cho từng người'],
      answer: 1,
      why: 'Mười người, mỗi phút một lần: gần như không tốn gì, và không phải lo giữ kết nối.',
    },
    {
      q: 'Vừa khởi động lại máy chủ WebSocket thì nó sập tiếp vì quá tải. Thiếu gì?',
      options: ['Chờ ngẫu nhiên trước khi nối lại', 'Màn hình lớn hơn', 'Polling nhanh hơn', 'Nhiều index hơn'],
      answer: 0,
      why: 'Mọi máy khách cùng mất kết nối nên cùng nối lại. Khoảng chờ ngẫu nhiên rải chúng ra.',
    },
    {
      q: 'Chat chạy trên 3 máy chủ WebSocket. A nối máy 1, B nối máy 3. A nhắn cho B thì cần gì?',
      options: [
        'Không cần gì',
        'Một kênh chung để máy 1 chuyển tin sang máy 3',
        'B phải nối lại vào máy 1',
        'Mỗi người một máy chủ riêng',
      ],
      answer: 1,
      why: 'Máy 1 không giữ đường dây của B. Các máy thường chuyển tin cho nhau qua một kênh pub/sub.',
    },
  ],
};

export const SYSTEM_C: Lesson[] = [bookIndex, breadReady];
