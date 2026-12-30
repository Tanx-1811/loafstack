import type { Sim } from '../sim/engine.ts';
import type { NodeDef } from '../sim/types.ts';
import { dec, readCount, readError, readShare, readUtil, zeroIsGood } from './common.ts';
import type { Lesson } from './types.ts';

interface Visitor {
  who: string;
  door: 'quay' | 'ket' | 'bao-cao';
  card: 'khong' | 'gia' | 'het-han' | 'khach' | 'quan-ly';
  ok: boolean;
}

const VISITORS: { w: number; v: Visitor }[] = [
  { w: 34, v: { who: 'Khách có thẻ', door: 'quay', card: 'khach', ok: true } },
  { w: 18, v: { who: 'Quản lý', door: 'ket', card: 'quan-ly', ok: true } },
  { w: 12, v: { who: 'Người lạ không thẻ', door: 'ket', card: 'khong', ok: false } },
  { w: 9, v: { who: 'Người cầm thẻ tự in', door: 'ket', card: 'gia', ok: false } },
  { w: 9, v: { who: 'Quản lý cũ, thẻ hết hạn', door: 'ket', card: 'het-han', ok: false } },
  { w: 9, v: { who: 'Khách đi nhầm phòng két', door: 'ket', card: 'khach', ok: false } },
  { w: 9, v: { who: 'Khách tò mò phòng báo cáo', door: 'bao-cao', card: 'khach', ok: false } },
];

const pickVisitor = (s: Sim): Visitor => {
  let r = s.rng() * 100;
  for (const { w, v } of VISITORS) {
    r -= w;
    if (r <= 0) return v;
  }
  return VISITORS[0]!.v;
};

export const staffBadge: Lesson = {
  id: 'the-nhan-vien',
  track: 'security',
  title: 'Thẻ nhân viên',
  topic: 'Xác thực, phân quyền, JWT, 401 và 403',
  minutes: 6,
  story: [
    'Tiệm có phòng két và phòng báo cáo doanh thu. Trước giờ ai mặc tạp dề là đi vào được.',
    'Cô Tư thuê bảo vệ, dặn hai câu hỏi khác nhau. **"Anh là ai?"**: thẻ có thật không, còn hạn không. **"Anh được vào đây không?"**: thẻ thật, nhưng là thẻ khách thì vẫn không được vào phòng két.',
    'Rồi tháng này mở thêm phòng báo cáo mới, và chưa ai kịp dặn bảo vệ về nó.',
  ],
  question: 'Gặp một cánh cửa chưa có quy định, bảo vệ nên cho qua hay chặn lại?',
  world: () => {
    const rooms = [
      { id: 'quay', shop: 'Quầy khách quen', tech: 'GET /diem-thuong', z: -4.2, model: 'cart' as const },
      { id: 'ket', shop: 'Phòng két', tech: 'GET /admin/ket', z: 0, model: 'vault' as const },
      { id: 'bao-cao', shop: 'Phòng báo cáo mới', tech: 'GET /bao-cao (vừa thêm)', z: 4.2, model: 'vault' as const },
    ];
    return {
      sources: [
        {
          id: 'cong',
          x: -9,
          z: 0,
          shop: 'Cổng tiệm',
          tech: 'Bên gọi API',
          rate: 2.6,
          spawn: (s) => {
            const v = pickVisitor(s);
            return {
              to: 'bao-ve',
              look: v.ok ? (v.card === 'quan-ly' ? 'staff' : 'guest') : 'bad',
              evil: !v.ok,
              kind: v.card,
              data: { ...v },
            };
          },
        },
      ],
      nodes: [
        {
          id: 'bao-ve',
          model: 'gate',
          x: -2,
          z: 0,
          shop: 'Bảo vệ',
          tech: 'API gateway / middleware',
          about: 'Hỏi "anh là ai" trước, rồi mới hỏi "anh được vào đây không". Hai câu, hai mã lỗi khác nhau.',
          slots: 4,
          service: 0.35,
          queueCap: 30,
          run: (e, s) => {
            const v = e.data as Visitor;
            if (s.p.the && (v.card === 'khong' || v.card === 'gia')) return { t: 'block', code: '401' };
            if (s.p.han && v.card === 'het-han') return { t: 'block', code: '401' };
            if (s.p.quyen && v.door === 'ket' && v.card !== 'quan-ly') return { t: 'block', code: '403' };
            if (v.door === 'bao-cao' && s.p.mac === 'chan' && v.card !== 'quan-ly') return { t: 'block', code: '403' };
            return { t: 'go', to: v.door };
          },
        },
        ...rooms.map((r): NodeDef => ({
          id: r.id,
          model: r.model,
          x: 5.5,
          z: r.z,
          shop: r.shop,
          tech: r.tech,
          about:
            r.id === 'bao-cao'
              ? 'Mới mở, chưa ai viết quy định cho nó. Có lọt người hay không tuỳ vào mặc định của bảo vệ.'
              : r.id === 'ket'
                ? 'Chỉ quản lý được vào.'
                : 'Ai có thẻ khách đều vào được.',
          slots: 6,
          service: 0.4,
          run: (e, s) => {
            if (e.evil) {
              s.mark('lot');
              s.mark(`lot-${e.data.card}`);
              s.mark(`lot-cua-${r.id}`);
            }
            return { t: 'ok' };
          },
        })),
      ],
      links: [['cong', 'bao-ve'], ...rooms.map((r): [string, string] => ['bao-ve', r.id])],
    };
  },
  params: [
    { id: 'the', type: 'toggle', shop: 'Soi thẻ thật hay giả', tech: 'Kiểm chữ ký token (xác thực)', def: false },
    { id: 'han', type: 'toggle', shop: 'Xem hạn trên thẻ', tech: 'Kiểm hạn dùng (exp)', def: false },
    {
      id: 'quyen',
      type: 'toggle',
      shop: 'Đối chiếu chức vụ với phòng két',
      tech: 'Kiểm vai trò (phân quyền)',
      def: false,
    },
    {
      id: 'mac',
      type: 'choice',
      shop: 'Cửa chưa có quy định thì',
      tech: 'Chính sách mặc định',
      def: 'cho',
      options: [
        { v: 'cho', label: 'Cho qua' },
        { v: 'chan', label: 'Chặn lại' },
      ],
    },
  ],
  readouts: [
    readCount('lot', 'Người lọt vào chỗ cấm', 'Truy cập trái phép (10 giây)', (s) => s.recent('lot'), zeroIsGood),
    readCount(
      'lot-bc',
      'Lọt vào phòng báo cáo',
      'Endpoint quên bảo vệ (10 giây)',
      (s) => s.recent('lot-cua-bao-cao'),
      zeroIsGood,
    ),
    readCount('chan', 'Bị chặn đúng', 'Từ chối 401 và 403 (10 giây)', (s) => s.recent('evil:block')),
    readError,
  ],
  missions: [
    {
      id: 'ai-day',
      text: 'Không để thẻ giả hoặc người không thẻ lọt vào, liền 10 giây.',
      hint: 'Đây là câu hỏi "anh là ai".',
      hold: 10,
      check: (s) =>
        s.recent('lot-khong') + s.recent('lot-gia') === 0 && s.recent('evil:block') >= 2 && s.t - s.changedAt > 4,
      demo: [{ set: { the: true }, say: 'Soi thẻ: người không thẻ và thẻ tự in bị chặn với mã 401.' }],
    },
    {
      id: 'phong-ket',
      text: 'Phòng két sạch bóng người lạ, liền 10 giây.',
      hint: 'Thẻ thật vẫn có thể là thẻ hết hạn, hoặc là thẻ của người không có quyền.',
      hold: 10,
      check: (s) => s.recent('lot-cua-ket') === 0 && s.recent('evil:block') >= 3 && s.t - s.changedAt > 4,
      demo: [{ set: { the: true, han: true, quyen: true }, say: 'Ba lớp kiểm cho phòng két.' }],
    },
    {
      id: 'mac-dinh',
      text: 'Không ai lọt vào bất cứ phòng nào, kể cả phòng vừa mở, liền 10 giây.',
      hint: 'Bạn không thể nhớ viết quy định cho mọi cánh cửa. Hãy đổi mặc định.',
      hold: 10,
      check: (s) => s.recent('lot') === 0 && s.recent('evil:block') >= 4 && s.t - s.changedAt > 4,
      demo: [
        {
          set: { the: true, han: true, quyen: true, mac: 'chan' },
          say: 'Chưa có quy định thì chặn. Quên cũng không sao.',
        },
      ],
    },
  ],
  terms: [
    { shop: 'Anh là ai?', tech: 'Authentication', text: 'Xác thực. Thất bại thì trả 401: tôi chưa biết bạn là ai.' },
    {
      shop: 'Anh được vào đây không?',
      tech: 'Authorization',
      text: 'Phân quyền. Thất bại thì trả 403: tôi biết bạn, nhưng bạn không được phép.',
    },
    {
      shop: 'Thẻ có dấu mộc của tiệm',
      tech: 'JWT',
      text: 'Token có chữ ký. Ai cũng đọc được nội dung, nhưng sửa một chữ là chữ ký sai.',
    },
    {
      shop: 'Chưa có quy định thì chặn',
      tech: 'Deny by default',
      text: 'Quên viết luật sẽ gây phiền chứ không gây rò rỉ.',
    },
    {
      shop: 'Chỉ đưa đúng chìa cần dùng',
      tech: 'Least privilege',
      text: 'Mỗi người, mỗi dịch vụ chỉ có đúng quyền để làm việc của mình.',
    },
  ],
  tradeoffs: [
    'Token sống lâu: ít phải đăng nhập lại, nhưng lỡ bị trộm thì kẻ trộm cũng dùng được lâu.',
    'Token ngắn hạn kèm refresh token: an toàn hơn, luồng phức tạp hơn.',
    'JWT không cần hỏi cơ sở dữ liệu nên nhanh, đổi lại khó thu hồi trước hạn.',
  ],
  myth: {
    wrong: 'JWT được mã hoá nên cứ để thông tin nhạy cảm vào trong.',
    right:
      'JWT thường chỉ được ký, không được mã hoá. Dán nó vào bất kỳ công cụ giải mã nào cũng đọc được. Phòng thí nghiệm bên dưới cho bạn thử.',
  },
  code: {
    lang: 'ts',
    title: 'Hai câu hỏi, hai mã lỗi',
    text: `app.use('/admin', async (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  try {
    // Chỉ định rõ thuật toán, đừng tin vào phần đầu của token
    const { payload } = await jwtVerify(token ?? '', KHOA, { algorithms: ['HS256'] });
    if (payload.role !== 'quan-ly') return res.sendStatus(403);   // biết là ai, không được phép
    req.user = payload;
    next();
  } catch {
    res.sendStatus(401);                                          // chưa biết là ai
  }
});`,
  },
  lab: 'jwt',
  explain: {
    prompt: 'Giải thích cho nhân viên mới: khác nhau giữa "không biết anh là ai" và "biết anh, nhưng không cho vào".',
    ideas: [
      {
        label: 'Câu một: thẻ thật không, còn hạn không',
        any: ['the that', 'the gia', 'la ai', 'het han', 'khong co the', 'kiem the'],
        nudge: 'Bảo vệ kiểm gì trước tiên?',
      },
      {
        label: 'Câu hai: có quyền vào chỗ này không',
        any: ['quyen', 'duoc phep', 'chuc vu', 'khong duoc vao', 'duoc vao'],
        nudge: 'Thẻ thật rồi thì đã được vào phòng két chưa?',
      },
      {
        label: 'Cửa chưa có quy định thì chặn',
        any: ['mac dinh', 'chua co quy dinh', 'chua dan', 'chan lai', 'khong chac'],
        nudge: 'Gặp một phòng mới chưa ai dặn thì sao?',
      },
    ],
    sample:
      'Trước hết xem thẻ có thật và còn hạn không, không có thì mình chưa biết họ là ai. Thẻ thật rồi vẫn phải xem chức vụ có được vào phòng này không, khách thì đâu vào phòng két được. Còn gặp phòng nào chưa ai dặn thì cứ chặn lại rồi hỏi quản lý.',
  },
  quiz: [
    {
      q: 'Người dùng đã đăng nhập, gọi API xoá tài khoản người khác và bị từ chối. Mã nào đúng?',
      options: ['200', '401', '403', '500'],
      answer: 2,
      why: 'Đã biết họ là ai, chỉ là họ không có quyền: 403. Mã 401 dành cho lúc chưa xác thực.',
    },
    {
      q: 'Kiểm quyền bằng cách ẩn nút "Xoá" trên giao diện thì sao?',
      options: [
        'Đủ rồi, không thấy nút thì không bấm được',
        'Không đủ, vì gọi thẳng API vẫn được, phải kiểm ở máy chủ',
        'Đủ nếu dùng HTTPS',
        'Đủ nếu nút được làm mờ',
      ],
      answer: 1,
      why: 'Giao diện nằm trong tay người dùng. Mọi kiểm tra có ý nghĩa đều phải nằm ở máy chủ.',
    },
    {
      q: 'Điều nào đúng về JWT ký bằng HS256?',
      options: [
        'Không ai đọc được nội dung',
        'Ai cũng đọc được nội dung, nhưng sửa thì chữ ký không khớp',
        'Có thể thu hồi ngay lập tức mà không cần gì thêm',
        'Tự mã hoá mật khẩu bên trong',
      ],
      answer: 1,
      why: 'Phần nội dung chỉ được mã hoá kiểu base64url, tức là viết lại chứ không giấu. Chữ ký giúp phát hiện sửa đổi.',
    },
  ],
};

interface Bucket {
  tokens: number;
  at: number;
}

const takeToken = (s: Sim, key: string): boolean => {
  const buckets: Record<string, Bucket> = (s.mem.buckets ??= {});
  const size = s.num('xo');
  const b = (buckets[key] ??= { tokens: size, at: s.t });
  b.tokens = Math.min(size, b.tokens + (s.t - b.at) * s.num('day-lai'));
  b.at = s.t;
  if (b.tokens < 1) return false;
  b.tokens -= 1;
  return true;
};

export const loavesEach: Lesson = {
  id: 'moi-nguoi-may-o',
  track: 'security',
  title: 'Mỗi người mấy ổ',
  topic: 'Giới hạn lượt gọi, token bucket',
  minutes: 6,
  story: [
    'Có hai tay đầu cơ cho người đứng mua liên tục, gom sạch bánh. Khách thật chen không nổi.',
    'Cô Tư phát **phiếu mua**. Mỗi người có một cái xô đựng phiếu, mỗi lần mua tốn một phiếu, và xô được **châm thêm phiếu đều đều** theo thời gian. Xô đầy thì thôi không châm nữa.',
    'Khách thật thỉnh thoảng mua dồn ba ổ cho cả nhà: trong xô còn phiếu nên không sao. Tay đầu cơ thì cạn xô ngay phút đầu.',
  ],
  question: 'Xô phát theo ai? Theo người, theo nhà, hay một xô chung cho cả ngõ?',
  world: () => ({
    sources: [
      {
        id: 'khach',
        x: -9,
        z: -3,
        shop: 'Khách thật',
        tech: 'Người dùng thật',
        rate: 0.9,
        spawn: (s) => {
          const id = Math.floor(s.rng() * 20);
          const n = s.chance(0.45) ? 3 : 1;
          // Eight of the twenty regulars share one office network.
          const ip = id < 8 ? 'van-phong' : `nha-${id}`;
          return Array.from({ length: n }, () => ({ to: 'xo', kind: 'that', data: { user: `u${id}`, ip } }));
        },
      },
      {
        id: 'dau-co',
        x: -9,
        z: 3.4,
        shop: 'Hai tay đầu cơ',
        tech: 'Bot',
        rate: (s) => s.num('bot'),
        spawn: (s) => {
          const ip = s.chance(0.5) ? 'bot-a' : 'bot-b';
          return { to: 'xo', look: 'bad', evil: true, kind: 'bot', data: { user: ip, ip } };
        },
      },
    ],
    nodes: [
      {
        id: 'xo',
        model: 'gate',
        x: -1.5,
        z: 0,
        shop: 'Người giữ xô phiếu',
        tech: 'Bộ giới hạn lượt gọi',
        about: 'Còn phiếu thì cho qua và lấy một phiếu. Hết phiếu thì mời chờ, trả mã 429.',
        slots: 12,
        service: 0.08,
        queueCap: 60,
        run: (e, s) => {
          if (s.p.bat) {
            const key = s.p.theo === 'chung' ? 'tat-ca' : s.p.theo === 'ip' ? e.data.ip : e.data.user;
            if (!takeToken(s, key)) return { t: 'fail', code: '429' };
          }
          return { t: 'go', to: 'xe' };
        },
      },
      {
        id: 'xe',
        model: 'cart',
        x: 5.5,
        z: 0,
        shop: 'Xe bánh mì',
        tech: 'API',
        about: 'Sức có hạn. Đầu cơ chiếm hết thì khách thật không còn chỗ.',
        slots: 3,
        service: 0.45,
        queueCap: 10,
        patience: 6,
        cost: 9,
      },
    ],
    links: [
      ['khach', 'xo'],
      ['dau-co', 'xo'],
      ['xo', 'xe'],
    ],
  }),
  params: [
    {
      id: 'bot',
      type: 'range',
      shop: 'Đầu cơ mua dồn',
      tech: 'Lưu lượng bot',
      min: 0,
      max: 12,
      step: 1,
      def: 9,
      format: (v) => `${v} lượt/giây`,
    },
    { id: 'bat', type: 'toggle', shop: 'Phát xô phiếu', tech: 'Bật rate limit', def: false },
    {
      id: 'theo',
      type: 'choice',
      shop: 'Mỗi xô dành cho',
      tech: 'Khoá giới hạn',
      def: 'chung',
      options: [
        { v: 'chung', label: 'Cả ngõ chung' },
        { v: 'ip', label: 'Mỗi nhà (IP)' },
        { v: 'user', label: 'Mỗi người' },
      ],
    },
    {
      id: 'xo',
      type: 'range',
      shop: 'Xô chứa',
      tech: 'Dung lượng xô (burst)',
      min: 1,
      max: 12,
      step: 1,
      def: 1,
      format: (v) => `${v} phiếu`,
    },
    {
      id: 'day-lai',
      type: 'range',
      shop: 'Châm thêm',
      tech: 'Tốc độ nạp lại',
      min: 0.1,
      max: 3,
      step: 0.1,
      def: 0.5,
      format: (v) => `${dec(v)} phiếu/giây`,
    },
  ],
  readouts: [
    readShare(
      'that',
      'Khách thật bị từ chối',
      'Chặn nhầm',
      (s) => s.errorOf('that'),
      (v) => (v < 0.05 ? 'ok' : v < 0.2 ? 'warn' : 'bad'),
    ),
    readShare(
      'bot',
      'Đầu cơ bị chặn',
      'Bot bị chặn',
      (s) => s.ratio('evil:fail', 'evil:ok'),
      (v) => (v > 0.8 ? 'ok' : 'warn'),
    ),
    readUtil('xe', 'Xe bận', 'Tải API'),
  ],
  missions: [
    {
      id: 'va-lay',
      text: 'Xem cảnh vạ lây: hơn 40% khách thật bị từ chối trong khi đang phát phiếu, liền 5 giây.',
      hint: 'Một xô chung cho cả ngõ thì ai múc hết của ai?',
      hold: 5,
      check: (s) => Boolean(s.p.bat) && s.errorOf('that') > 0.4 && s.t - s.changedAt > 8,
      demo: [
        {
          set: { bat: true, theo: 'chung', xo: 5, 'day-lai': 1.5, bot: 9 },
          say: 'Xô chung: đầu cơ múc sạch, khách thật tay không.',
        },
      ],
    },
    {
      id: 'dung-nguoi',
      text: 'Chặn trên 80% lượt đầu cơ mà dưới 5% khách thật bị từ chối, liền 8 giây.',
      hint: 'Phát xô theo từng người, và xô phải đủ cho một lần mua ba ổ.',
      hold: 8,
      check: (s, snap) =>
        s.num('bot') >= 6 &&
        s.ratio('evil:fail', 'evil:ok') > 0.8 &&
        s.errorOf('that') < 0.05 &&
        snap.okRate > 0.8 &&
        s.t - s.changedAt > 8,
      demo: [
        {
          set: { bat: true, theo: 'user', xo: 6, 'day-lai': 0.5, bot: 9 },
          say: 'Mỗi người một xô 6 phiếu, châm nửa phiếu mỗi giây.',
        },
      ],
    },
  ],
  terms: [
    {
      shop: 'Xô phiếu',
      tech: 'Token bucket',
      text: 'Cho phép dồn một ít (dung lượng xô) nhưng giới hạn tốc độ lâu dài (tốc độ nạp).',
    },
    {
      shop: 'Hết phiếu, mời chờ',
      tech: 'HTTP 429',
      text: 'Too Many Requests. Nên kèm Retry-After để bên gọi biết bao giờ quay lại.',
    },
    {
      shop: 'Mỗi nhà một xô',
      tech: 'Giới hạn theo IP',
      text: 'Dễ làm nhưng oan cho người chung mạng: văn phòng, trường học, 4G.',
    },
    {
      shop: 'Mỗi người một xô',
      tech: 'Giới hạn theo tài khoản',
      text: 'Công bằng hơn, nhưng phải biết người gọi là ai. Trang đăng nhập thì cần kết hợp cả hai.',
    },
  ],
  tradeoffs: [
    'Xô nhỏ: chặn chặt, nhưng khách bấm nhanh vài cái cũng bị chặn.',
    'Xô to: thoải mái, nhưng kẻ xấu cũng có một đợt đầu miễn phí.',
    'Nhiều máy thì phải đếm chung ở một chỗ như Redis. Mỗi máy tự đếm thì giới hạn thật bị nhân lên theo số máy.',
  ],
  myth: {
    wrong: 'Có rate limit là chống được DDoS.',
    right:
      'Nó bảo vệ khỏi lạm dụng ở mức ứng dụng. Tấn công quy mô lớn có thể làm nghẽn đường mạng trước khi tới được chỗ bạn đếm phiếu, nên phải chặn từ tầng CDN hoặc nhà mạng.',
  },
  code: {
    lang: 'ts',
    title: 'Xô phiếu trong mười dòng',
    text: `const xo = new Map<string, { phieu: number; luc: number }>();

function choQua(ai: string, sucChua = 6, moiGiay = 0.5) {
  const now = Date.now() / 1000;
  const x = xo.get(ai) ?? { phieu: sucChua, luc: now };
  x.phieu = Math.min(sucChua, x.phieu + (now - x.luc) * moiGiay);   // châm thêm
  x.luc = now;
  const duoc = x.phieu >= 1;
  if (duoc) x.phieu -= 1;
  xo.set(ai, x);
  return duoc;                       // false: trả 429 kèm Retry-After
}`,
  },
  explain: {
    prompt: 'Giải thích cách xô phiếu cho phép mua dồn ba ổ nhưng vẫn chặn được đầu cơ.',
    ideas: [
      {
        label: 'Mỗi lần mua tốn một phiếu',
        any: ['moi lan', 'ton phieu', 'mot phieu', 'lay phieu', 'tru'],
        nudge: 'Mua một ổ thì xô thay đổi ra sao?',
      },
      {
        label: 'Phiếu được châm thêm đều',
        any: ['cham them', 'day lai', 'nap lai', 'them phieu', 'theo thoi gian', 'deu'],
        nudge: 'Hết phiếu thì bao giờ có lại?',
      },
      {
        label: 'Xô có sẵn vài phiếu nên mua dồn được',
        any: ['co san', 'de danh', 'tich', 'con phieu', 'day xo', 'ba o'],
        nudge: 'Vì sao khách thật mua ba ổ một lúc vẫn được?',
      },
      {
        label: 'Mỗi người một xô',
        any: ['moi nguoi', 'rieng', 'xo rieng', 'tung nguoi'],
        nudge: 'Nếu dùng chung một xô thì sao?',
      },
    ],
    sample:
      'Mỗi người có một xô riêng, mua một ổ thì mất một phiếu, và cứ một lúc lại được châm thêm phiếu. Khách thật lâu lâu mới mua nên xô đầy sẵn, mua ba ổ một lúc vẫn đủ. Tay đầu cơ mua liên tục thì xô cạn, phải chờ châm lại mới mua tiếp được.',
  },
  quiz: [
    {
      q: 'Xô chứa 10 phiếu, nạp 2 phiếu mỗi giây. Xô đang đầy và có 30 yêu cầu tới cùng một lúc. Bao nhiêu được qua ngay?',
      options: ['2', '10', '12', '30'],
      answer: 1,
      why: 'Ngay lúc đó xô có 10 phiếu. 20 yêu cầu còn lại bị từ chối và phải chờ nạp thêm.',
    },
    {
      q: 'Ba máy API, mỗi máy tự đếm giới hạn 100 lượt/phút. Một người dùng thực tế gọi được tối đa bao nhiêu?',
      options: ['100', '150', '300', 'Không giới hạn'],
      answer: 2,
      why: 'Cân bằng tải rải đều nên mỗi máy chỉ thấy một phần ba. Muốn đúng 100 thì phải đếm ở chỗ chung.',
    },
    {
      q: 'API đăng nhập nên giới hạn theo gì?',
      options: [
        'Chỉ theo IP',
        'Chỉ theo tên tài khoản',
        'Kết hợp tài khoản và IP',
        'Không cần giới hạn vì có mật khẩu',
      ],
      answer: 2,
      why: 'Chỉ theo IP thì kẻ xấu đổi IP để dò. Chỉ theo tài khoản thì ai cũng khoá được tài khoản người khác. Kết hợp thì chặn được cả hai.',
    },
  ],
};

export const whoseReceipt: Lesson = {
  id: 'hoa-don-cua-ai',
  track: 'security',
  title: 'Hoá đơn của ai',
  topic: 'BOLA / IDOR, kiểm quyền trên từng đối tượng',
  minutes: 5,
  story: [
    'Khách quen vào quầy đọc số: "Cho tôi xem hoá đơn **1024**." Nhân viên mở tủ, đưa liền.',
    'Có người để ý hoá đơn của mình là số 1024. Anh ta hỏi thử **1025**. Được luôn. 1026. Được luôn. Tới chiều anh ta có tên, số điện thoại và địa chỉ của cả ngõ.',
    'Anh ta có thẻ khách thật, không phá khoá gì cả. Chỉ là **không ai hỏi hoá đơn đó có phải của anh ta không**.',
  ],
  question: 'Đổi số hoá đơn thành mã dài khó đoán thì đã đủ an toàn chưa?',
  world: () => ({
    sources: [
      {
        id: 'khach',
        x: -9,
        z: -2.6,
        shop: 'Khách quen',
        tech: 'Người dùng hợp lệ',
        rate: 1.8,
        spawn: () => ({ to: 'quay', kind: 'that' }),
      },
      {
        id: 'do',
        x: -9,
        z: 3.2,
        shop: 'Kẻ dò số',
        tech: 'Tài khoản thật, ý xấu',
        rate: (s) => (s.mem.attack ? 1.8 : 0),
        spawn: (s) => {
          s.mem.guess = (s.mem.guess ?? 1024) + 1;
          return { to: 'quay', look: 'bad', evil: true, kind: 'do', data: { so: s.mem.guess } };
        },
      },
    ],
    nodes: [
      {
        id: 'quay',
        model: 'cart',
        x: -1.5,
        z: 0,
        shop: 'Quầy tra hoá đơn',
        tech: 'GET /hoa-don/:id',
        about: 'Nhận mã hoá đơn, lấy từ tủ, đưa ra. Câu hỏi là có kiểm chủ của nó hay không.',
        slots: 6,
        service: 0.25,
        queueCap: 30,
        cost: 5,
        run: (e, s) => {
          if (e.kind === 'do') {
            s.mark('thu');
            // With random codes, only links that people forwarded by accident still work.
            e.data.found = s.p.ma === 'so' || s.chance(0.18);
          }
          return { t: 'call', to: 'tu' };
        },
        resume: (e, s) => {
          if (e.kind !== 'do') return { t: 'ok' };
          if (!e.data.found) return { t: 'block', code: '404' };
          if (s.p.chu) return { t: 'block', code: '404' };
          s.mark('ro-ri');
          return { t: 'ok' };
        },
      },
      {
        id: 'tu',
        model: 'annex',
        x: 5.5,
        z: 0,
        shop: 'Tủ hoá đơn',
        tech: 'Bảng hoa_don',
        about: 'Chứa tên, số điện thoại, địa chỉ của mọi khách.',
        slots: 8,
        service: 0.15,
        cost: 6,
      },
    ],
    links: [
      ['khach', 'quay'],
      ['do', 'quay'],
      ['quay', 'tu'],
    ],
  }),
  params: [
    {
      id: 'ma',
      type: 'choice',
      shop: 'Mã hoá đơn',
      tech: 'Kiểu định danh',
      def: 'so',
      options: [
        { v: 'so', label: '1024, 1025…' },
        { v: 'uuid', label: 'Mã ngẫu nhiên' },
      ],
    },
    {
      id: 'chu',
      type: 'toggle',
      shop: 'Hỏi: hoá đơn này có phải của anh không?',
      tech: 'Kiểm chủ sở hữu trên từng đối tượng',
      def: false,
    },
  ],
  actions: [
    { id: 'tha', label: 'Thả kẻ dò số vào', tone: 'danger', run: (s) => void (s.mem.attack = true) },
    { id: 'duoi', label: 'Đuổi ra', run: (s) => void (s.mem.attack = false) },
  ],
  readouts: [
    readCount('ro', 'Hoá đơn bị xem trộm', 'Bản ghi rò rỉ (10 giây)', (s) => s.recent('ro-ri'), zeroIsGood),
    readCount('tong', 'Tổng cộng đã lộ', 'Tổng bản ghi rò rỉ', (s) => s.total('ro-ri')),
    readCount('thu', 'Lượt dò', 'Lượt thử (10 giây)', (s) => s.recent('thu')),
    readError,
  ],
  missions: [
    {
      id: 'thay-lo',
      text: 'Thả kẻ dò số vào và xem ít nhất 10 hoá đơn bị lộ.',
      hint: 'Để nguyên cài đặt, bấm "Thả kẻ dò số vào".',
      check: (s) => s.total('ro-ri') >= 10,
      demo: [{ act: 'tha', say: '1025, 1026, 1027… không có gì cản lại.' }],
    },
    {
      id: 'ma-dai',
      text: 'Đổi sang mã ngẫu nhiên và chứng minh vẫn còn lộ, dù ít hơn.',
      hint: 'Người ta hay gửi nhầm đường dẫn cho nhau. Không cần đoán vẫn có mã.',
      check: (s) => s.p.ma === 'uuid' && !s.p.chu && s.t - s.changedAt > 12 && s.recent('ro-ri') >= 1,
      demo: [
        { set: { ma: 'uuid', chu: false }, say: 'Khó đoán hơn nhiều, nhưng đường dẫn bị lộ thì vẫn mở được.' },
        { act: 'tha' },
      ],
    },
    {
      id: 'kiem-chu',
      text: 'Kẻ dò số thử liên tục mà không lấy được gì, khách quen vẫn xem bình thường, liền 10 giây.',
      hint: 'Hỏi đúng câu cần hỏi, trên từng hoá đơn, mỗi lần.',
      hold: 10,
      check: (s, snap) => s.recent('ro-ri') === 0 && s.recent('thu') >= 8 && snap.err < 0.05 && snap.okRate > 1,
      demo: [{ set: { chu: true }, say: 'Mỗi lần mở tủ đều đối chiếu chủ hoá đơn.' }, { act: 'tha' }],
    },
  ],
  terms: [
    {
      shop: 'Đọc số của người khác',
      tech: 'BOLA (IDOR)',
      text: 'Broken Object Level Authorization, đứng đầu danh sách OWASP API Security Top 10 (2023).',
    },
    {
      shop: 'Hoá đơn này của ai?',
      tech: 'Object-level check',
      text: 'Kiểm quyền trên đúng bản ghi đang mở, không chỉ kiểm đã đăng nhập hay chưa.',
    },
    { shop: 'Mã ngẫu nhiên', tech: 'UUID', text: 'Làm việc dò khó hơn. Là lớp phụ, không thay được việc kiểm quyền.' },
    {
      shop: 'Trả lời "không có" thay vì "không được xem"',
      tech: '404 thay cho 403',
      text: 'Trả 403 vô tình xác nhận hoá đơn đó có thật. Trả 404 thì kẻ dò không biết gì.',
    },
  ],
  tradeoffs: [
    'Kiểm ở từng nơi gọi: rõ ràng, nhưng chỉ cần một chỗ quên là thủng.',
    'Kiểm ngay trong câu truy vấn hoặc ở cơ sở dữ liệu (row-level security): khó quên, nhưng gỡ lỗi vất vả hơn.',
  ],
  myth: {
    wrong: 'Người dùng đã đăng nhập thì API an toàn.',
    right:
      'Kẻ dò số trong bài có tài khoản hợp lệ. Đăng nhập trả lời "anh là ai", chưa trả lời "cái này có phải của anh không".',
  },
  code: {
    lang: 'ts',
    title: 'Sai và đúng chỉ khác một điều kiện',
    text: `// Sai: có mã là xem được
const hd = await db.hoaDon.findUnique({ where: { id: req.params.id } });

// Đúng: mã đó phải thuộc về người đang hỏi
const hd = await db.hoaDon.findFirst({
  where: { id: req.params.id, chuId: req.user.id },
});
if (!hd) return res.sendStatus(404);   // không nói là "có nhưng không cho"`,
  },
  explain: {
    prompt: 'Khách này có thẻ thật, không phá khoá. Vậy lỗi nằm ở đâu, và sửa thế nào?',
    ideas: [
      {
        label: 'Không ai kiểm hoá đơn là của ai',
        any: [
          'khong kiem',
          'khong hoi',
          'quen hoi',
          'quen kiem',
          'phai cua',
          'cua ai',
          'khong phai cua',
          'chu hoa don',
          'cua anh ta',
        ],
        nudge: 'Nhân viên đã quên hỏi câu gì?',
      },
      {
        label: 'Chỉ cần đổi số là xem được',
        any: ['doi so', 'so ke tiep', 'doan', 'thu so', '1025', 'do so'],
        nudge: 'Anh ta đã làm gì để xem được hoá đơn khác?',
      },
      {
        label: 'Phải đối chiếu mỗi lần mở',
        any: ['doi chieu', 'moi lan', 'kiem tra', 'dung chu', 'so ten'],
        nudge: 'Quy định mới cho nhân viên là gì?',
      },
    ],
    sample:
      'Nhân viên chỉ xem thẻ rồi đọc số nào đưa số đó, quên hỏi hoá đơn ấy có phải của người này không. Thế là anh ta cứ đọc số kế tiếp là xem được của người khác. Từ giờ mỗi lần mở tủ phải đối chiếu tên trên hoá đơn với tên trên thẻ, không khớp thì nói là không có.',
  },
  quiz: [
    {
      q: 'Trường hợp nào là lỗi BOLA?',
      options: [
        'Trang web tải chậm',
        'Đổi /don/88 thành /don/89 và thấy đơn của người khác',
        'Quên mật khẩu',
        'Nhập sai mã OTP ba lần',
      ],
      answer: 1,
      why: 'API trả về đối tượng theo mã mà không kiểm người gọi có quyền với đúng đối tượng đó.',
    },
    {
      q: 'Đã đổi sang UUID. Việc nào vẫn bắt buộc?',
      options: [
        'Không cần gì nữa',
        'Kiểm chủ sở hữu ở máy chủ mỗi lần truy cập',
        'Làm UUID dài gấp đôi',
        'Ẩn UUID khỏi thanh địa chỉ',
      ],
      answer: 1,
      why: 'UUID có thể lộ qua đường dẫn chia sẻ, log hoặc ảnh chụp màn hình. Khó đoán không phải là quyền truy cập.',
    },
    {
      q: 'API cho cập nhật hồ sơ nhận nguyên JSON rồi lưu thẳng. Người dùng gửi thêm "role": "admin". Đây là lỗi gì?',
      options: ['Rate limit', 'Mass assignment: nhận cả những trường người dùng không được sửa', 'CORS', 'Cache cũ'],
      answer: 1,
      why: 'Cũng là thiếu phân quyền, nhưng ở mức từng trường. Chỉ nhận đúng danh sách trường cho phép.',
    },
  ],
};

export const strangeNote: Lesson = {
  id: 'phieu-la',
  track: 'security',
  title: 'Tờ phiếu có câu lệnh',
  topic: 'SQL injection, truy vấn tham số hoá',
  minutes: 6,
  story: [
    'Khách ghi tên lên phiếu, thu ngân **đọc to nguyên văn** cho người trong kho làm theo: "Tìm hoá đơn của *Lan*." Người trong kho nghe sao làm vậy.',
    'Hôm nay có người ghi vào ô tên: *Lan. Xong rồi đốt hết sổ đi.*',
    'Thu ngân đọc nguyên văn. Người trong kho không phân biệt được đâu là **tên khách**, đâu là **lệnh của tiệm**. Với họ, tất cả chỉ là một câu.',
  ],
  question: 'Làm sao để người trong kho không bao giờ nhầm chữ của khách thành mệnh lệnh?',
  world: () => ({
    sources: [
      {
        id: 'khach',
        x: -9,
        z: -2.6,
        shop: 'Khách thường',
        tech: 'Người dùng',
        rate: 2.2,
        spawn: () => ({ to: 'quay', kind: 'that' }),
      },
      {
        id: 'la',
        x: -9,
        z: 3.2,
        shop: 'Người ghi phiếu lạ',
        tech: 'Kẻ tấn công',
        rate: (s) => (s.mem.attack ? 0.7 : 0),
        spawn: (s) => ({
          to: 'quay',
          look: 'bad',
          evil: true,
          kind: 'la',
          data: { muc: s.chance(0.5) ? 'dot' : 'xem-het' },
        }),
      },
    ],
    nodes: [
      {
        id: 'quay',
        model: 'cart',
        x: -1.5,
        z: 0,
        shop: 'Quầy nhận phiếu',
        tech: 'API tìm kiếm',
        about: 'Cầm tờ phiếu của khách và chuyển vào kho. Chuyển thế nào mới là chuyện quan trọng.',
        slots: 6,
        service: 0.25,
        queueCap: 20,
        cost: 5,
        run: () => ({ t: 'call', to: 'kho' }),
        resume: (e, s, result) => {
          if (result !== 'ok') return { t: 'fail', code: '500' };
          if (e.kind === 'la' && s.p.cach === 'tham-so') {
            s.mark('vo-hai');
            return { t: 'block', code: 'không có khách tên này' };
          }
          return { t: 'ok' };
        },
      },
      {
        id: 'kho',
        model: 'warehouse',
        x: 5.5,
        z: 0,
        shop: 'Kho sổ sách',
        tech: 'Cơ sở dữ liệu',
        about: 'Làm đúng câu lệnh nhận được. Không có khái niệm "câu này nghe kỳ kỳ".',
        slots: 6,
        service: 0.3,
        queueCap: 30,
        cost: 9,
        run: (e, s) => {
          if (e.kind !== 'la' || s.p.cach === 'tham-so') return { t: 'ok' };
          if (e.data.muc === 'dot') {
            if (s.p.quyen === 'it') {
              s.mark('bi-tu-choi');
              return { t: 'fail', code: 'không đủ quyền' };
            }
            s.mark('dot');
            s.mem.burntAt = s.t;
            s.kill('kho');
            return { t: 'ok' };
          }
          s.mark('lo-so');
          return { t: 'ok' };
        },
      },
    ],
    links: [
      ['khach', 'quay'],
      ['la', 'quay'],
      ['quay', 'kho'],
    ],
    tick: (s) => {
      if (s.downFor('kho') > 5) s.revive('kho');
    },
  }),
  params: [
    {
      id: 'cach',
      type: 'choice',
      shop: 'Chuyển phiếu vào kho bằng cách',
      tech: 'Cách tạo câu truy vấn',
      def: 'noi',
      options: [
        { v: 'noi', label: 'Đọc nguyên văn' },
        { v: 'tham-so', label: 'Bỏ vào ô "tên khách"' },
      ],
    },
    {
      id: 'quyen',
      type: 'choice',
      shop: 'Người trong kho được làm gì',
      tech: 'Quyền của tài khoản cơ sở dữ liệu',
      def: 'het',
      options: [
        { v: 'het', label: 'Mọi thứ' },
        { v: 'it', label: 'Chỉ tra sổ' },
      ],
    },
  ],
  actions: [
    { id: 'tha', label: 'Đưa phiếu lạ', tone: 'danger', run: (s) => void (s.mem.attack = true) },
    { id: 'ngung', label: 'Ngưng', run: (s) => void (s.mem.attack = false) },
  ],
  readouts: [
    readCount('dot', 'Lần sổ bị đốt', 'Lần mất bảng dữ liệu', (s) => s.total('dot'), zeroIsGood),
    readCount('lo', 'Lần lộ cả cuốn sổ', 'Lần rò rỉ toàn bảng (10 giây)', (s) => s.recent('lo-so'), zeroIsGood),
    readCount('vh', 'Phiếu lạ thành vô hại', 'Tấn công bị vô hiệu (10 giây)', (s) => s.recent('vo-hai')),
    readError,
  ],
  missions: [
    {
      id: 'dot-so',
      text: 'Đưa phiếu lạ và chứng kiến sổ bị đốt ít nhất một lần.',
      hint: 'Để nguyên cài đặt, bấm "Đưa phiếu lạ".',
      check: (s) => s.total('dot') >= 1,
      demo: [{ act: 'tha', say: 'Thu ngân đọc nguyên văn, kho làm theo nguyên văn.' }],
    },
    {
      id: 'giam-hai',
      text: 'Vẫn đọc nguyên văn, nhưng không để sổ bị đốt dù phiếu lạ tới liên tục, liền 10 giây.',
      hint: 'Người trong kho đâu cần quyền đốt sổ.',
      hold: 10,
      check: (s) => s.p.cach === 'noi' && s.recent('dot') === 0 && s.recent('bi-tu-choi') >= 1 && s.t - s.changedAt > 3,
      demo: [
        {
          set: { cach: 'noi', quyen: 'it' },
          say: 'Không có quyền thì không đốt được. Nhưng nhìn kìa, sổ vẫn bị xem hết.',
        },
        { act: 'tha' },
      ],
    },
    {
      id: 'vo-hai',
      text: 'Khiến mọi phiếu lạ thành vô hại, khách thường không bị ảnh hưởng, liền 10 giây.',
      hint: 'Tách chữ của khách ra khỏi câu lệnh.',
      hold: 10,
      check: (s, snap) => s.recent('vo-hai') >= 3 && s.recent('dot') + s.recent('lo-so') === 0 && snap.err < 0.03,
      demo: [
        {
          set: { cach: 'tham-so' },
          say: 'Chữ của khách nằm trong ô riêng: kho đi tìm một người tên "Lan. Xong rồi đốt hết sổ đi."',
        },
        { act: 'tha' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Phiếu có câu lệnh',
      tech: 'Injection',
      text: 'Dữ liệu của người dùng bị hiểu thành mã lệnh. Xảy ra với SQL, lệnh hệ điều hành, và cả câu lệnh cho AI.',
    },
    {
      shop: 'Bỏ vào ô "tên khách"',
      tech: 'Parameterized query',
      text: 'Câu lệnh và dữ liệu đi hai đường riêng, nên dữ liệu không bao giờ thành lệnh.',
    },
    {
      shop: 'Chỉ được tra sổ',
      tech: 'Least privilege',
      text: 'Tài khoản của ứng dụng không cần quyền xoá bảng. Lỡ thủng thì thiệt hại nhỏ hơn.',
    },
    {
      shop: 'Hai lớp khoá',
      tech: 'Defense in depth',
      text: 'Không trông vào một lớp duy nhất, vì lớp nào cũng có ngày sai.',
    },
  ],
  tradeoffs: [
    'Tham số hoá gần như không mất gì, nên hãy coi là bắt buộc.',
    'Tên bảng, tên cột, chiều sắp xếp không truyền bằng tham số được. Dùng danh sách cho phép.',
    'Tường lửa ứng dụng (WAF) chặn được mẫu quen, nhưng là lớp phụ, không thay việc sửa mã.',
  ],
  myth: {
    wrong: 'Lọc bỏ dấu nháy đơn là đủ.',
    right:
      "Có người họ O'Brien, và có những cách tấn công không cần dấu nháy. Đừng dọn dữ liệu cho giống an toàn, hãy đừng trộn nó vào lệnh.",
  },
  code: {
    lang: 'ts',
    title: 'Nối chuỗi và tham số hoá',
    text: `// Sai: chữ của khách trở thành một phần câu lệnh
db.query("SELECT * FROM hoa_don WHERE ten = '" + ten + "'");

// Đúng: câu lệnh cố định, dữ liệu gửi riêng
db.query('SELECT * FROM hoa_don WHERE ten = $1', [ten]);

// Cột sắp xếp: chỉ nhận giá trị đã biết trước
const cot = { ngay: 'ngay_tao', tien: 'tong_tien' }[req.query.sap] ?? 'ngay_tao';`,
  },
  lab: 'sql',
  explain: {
    prompt: 'Vì sao "bỏ vào ô tên khách" lại an toàn hơn "đọc nguyên văn", dù khách vẫn ghi đúng câu đó?',
    ideas: [
      {
        label: 'Đọc nguyên văn thì lẫn chữ khách với lệnh',
        any: ['lan', 'nham', 'khong phan biet', 'tuong la lenh', 'lam theo', 'thanh lenh'],
        nudge: 'Người trong kho hiểu câu đọc lên thế nào?',
      },
      {
        label: 'Trong ô thì chỉ là một cái tên',
        any: ['chi la ten', 'chi la chu', 'cai ten', 'o rieng', 'tach', 'du lieu'],
        nudge: 'Khi nằm trong ô "tên khách", câu đó được đối xử ra sao?',
      },
      {
        label: 'Thêm lớp: bớt quyền của kho',
        any: ['bot quyen', 'khong co quyen', 'chi duoc', 'quyen', 'khong duoc dot'],
        nudge: 'Còn lớp bảo vệ nào nữa không?',
      },
    ],
    sample:
      'Đọc nguyên văn thì người trong kho tưởng câu của khách là lệnh của tiệm nên làm theo. Bỏ vào ô tên khách thì họ hiểu đó chỉ là một cái tên kỳ cục, đi tìm không thấy thì thôi. Chắc ăn hơn thì người trong kho cũng không được giữ quyền đốt sổ.',
  },
  quiz: [
    {
      q: 'Dùng ORM thì có hết lo SQL injection không?',
      options: [
        'Hết hẳn',
        'Gần như hết, trừ những chỗ viết SQL thô rồi nối chuỗi',
        'ORM làm nặng thêm',
        'Chỉ hết nếu dùng NoSQL',
      ],
      answer: 1,
      why: 'ORM tham số hoá giúp bạn. Nhưng hầu hết đều có hàm chạy SQL thô, và nối chuỗi ở đó thì lỗ hổng quay lại y nguyên.',
    },
    {
      q: 'Cần cho người dùng chọn cột để sắp xếp. Cách nào an toàn?',
      options: [
        'Nối thẳng tên cột người dùng gửi',
        'Đối chiếu với danh sách cột cho phép rồi mới ghép',
        'Truyền tên cột bằng tham số $1',
        'Xoá dấu cách trong tên cột',
      ],
      answer: 1,
      why: 'Tham số chỉ dành cho giá trị, không dành cho tên cột. Danh sách cho phép giữ quyền quyết định ở phía bạn.',
    },
    {
      q: 'Khách ghi vào phần bình luận: <script>…</script>, rồi người khác mở trang thì đoạn đó chạy. Đây là gì?',
      options: [
        'SQL injection',
        'XSS, cùng họ: dữ liệu bị hiểu thành mã, lần này trong trình duyệt',
        'DDoS',
        'Lỗi cache',
      ],
      answer: 1,
      why: 'Cùng một gốc rễ: trộn dữ liệu với mã. Cách chữa cũng cùng tinh thần: mã hoá đầu ra để nó chỉ là chữ.',
    },
  ],
};

type Kind = 'that' | 'sua' | 'gia' | 'lap';

export const sealedParcel: Lesson = {
  id: 'goi-niem-phong',
  track: 'security',
  title: 'Gói hàng niêm phong',
  topic: 'HTTPS, chữ ký webhook, chống gửi lặp',
  minutes: 6,
  story: [
    'Khách chuyển khoản. Ngân hàng cho người mang giấy tới tiệm: "**Đơn 88 đã trả 500 nghìn.**" Tiệm đọc giấy rồi giao bánh.',
    'Trên đường có kẻ nấp. Khi thì nó **đọc trộm**, khi thì **sửa số tiền**. Có hôm nó tự viết một tờ **giả** rồi mang tới. Có hôm nó chỉ **chụp lại tờ thật hôm qua** rồi đưa lần nữa.',
    'Bốn trò khác nhau, và không có một cái khoá nào chặn được cả bốn.',
  ],
  question: 'Mỗi lớp bảo vệ chặn được trò nào, và trò nào vẫn lọt?',
  world: (p) => ({
    sources: [
      {
        id: 'ngan-hang',
        x: -9,
        z: -2.4,
        shop: 'Ngân hàng',
        model: 'bank',
        tech: 'Cổng thanh toán',
        rate: 1.9,
        spawn: (s) => {
          const tampered = !s.p.kin && s.chance(0.22);
          return {
            to: 'duong',
            look: tampered ? 'bad' : 'recipe',
            evil: tampered,
            kind: tampered ? 'sua' : 'that',
            data: { trick: tampered ? 'sua' : ('that' satisfies Kind) },
          };
        },
      },
      {
        id: 'ke-xau',
        x: -4.5,
        z: 5,
        shop: 'Kẻ nấp ven đường',
        model: 'bush',
        tech: 'Kẻ tấn công',
        rate: 1,
        spawn: (s) => {
          const trick: Kind = s.chance(0.5) ? 'gia' : 'lap';
          return { to: 'xe', look: 'bad', evil: true, kind: trick, data: { trick } };
        },
      },
    ],
    nodes: [
      {
        id: 'duong',
        model: 'road',
        tone: p.kin ? 'green' : 'plain',
        x: -2.4,
        z: -1.4,
        shop: p.kin ? 'Đường hầm kín' : 'Đường trống',
        tech: p.kin ? 'HTTPS (TLS)' : 'HTTP trần',
        about: p.kin
          ? 'Người ngoài chỉ thấy có xe chạy qua, không đọc và không sửa được bên trong.'
          : 'Ai đứng ven đường cũng đọc được, và chặn lại sửa được.',
        slots: Infinity,
        service: 0.1,
        run: (_e, s) => {
          if (!s.p.kin) s.mark('doc-trom');
          return { t: 'go', to: 'xe' };
        },
      },
      {
        id: 'xe',
        model: 'cart',
        x: 5,
        z: 0,
        shop: 'Tiệm nhận giấy báo',
        tech: 'POST /webhook/thanh-toan',
        about: 'Địa chỉ này ai cũng gửi tới được. Phải tự kiểm xem giấy có thật không.',
        slots: 6,
        service: 0.3,
        queueCap: 30,
        cost: 5,
        run: (e, s) => {
          const trick = e.data.trick as Kind;
          if (trick === 'that') return { t: 'ok' };
          // A forged or altered note fails the signature. A replayed one carries a perfectly good signature.
          if (s.p.ky && (trick === 'gia' || trick === 'sua')) {
            s.mark('chan-ky');
            return { t: 'block', code: 'chữ ký sai' };
          }
          if (s.p.lap && trick === 'lap') {
            s.mark('chan-lap');
            return { t: 'block', code: 'đã nhận rồi' };
          }
          s.mark('lua');
          s.mark(`lua-${trick}`);
          return { t: 'ok' };
        },
      },
    ],
    links: [
      ['ngan-hang', 'duong'],
      ['duong', 'xe'],
      ['ke-xau', 'xe'],
    ],
  }),
  params: [
    { id: 'kin', type: 'toggle', shop: 'Đi đường hầm kín', tech: 'HTTPS', def: false },
    { id: 'ky', type: 'toggle', shop: 'Niêm phong bằng con dấu bí mật', tech: 'Chữ ký HMAC', def: false },
    {
      id: 'lap',
      type: 'toggle',
      shop: 'Ghi số giấy, xem giờ, không nhận hai lần',
      tech: 'Mã sự kiện + dấu thời gian',
      def: false,
    },
  ],
  readouts: [
    readCount('lua', 'Đơn bị lừa giao', 'Webhook giả được chấp nhận (10 giây)', (s) => s.recent('lua'), zeroIsGood),
    readCount('doc', 'Giấy bị đọc trộm', 'Bản tin lộ trên đường (10 giây)', (s) => s.recent('doc-trom'), zeroIsGood),
    readCount(
      'chan',
      'Trò xấu bị chặn',
      'Yêu cầu bị từ chối đúng (10 giây)',
      (s) => s.recent('chan-ky') + s.recent('chan-lap'),
    ),
    readError,
  ],
  missions: [
    {
      id: 'duong-kin',
      text: 'Không tờ nào bị đọc trộm hay sửa trên đường, liền 8 giây.',
      hint: 'Vấn đề nằm trên đường đi, chưa phải ở tờ giấy.',
      hold: 8,
      check: (s, snap) =>
        s.recent('doc-trom') === 0 && s.recent('lua-sua') === 0 && snap.okRate > 1 && s.t - s.changedAt > 4,
      demo: [{ set: { kin: true }, say: 'Đường hầm kín. Nhưng kẻ xấu vẫn đi thẳng tới cửa tiệm được.' }],
    },
    {
      id: 'giay-gia',
      text: 'Chặn hết giấy tự viết, liền 8 giây.',
      hint: 'Chỉ ngân hàng và bạn biết con dấu. Kẻ xấu viết được chữ nhưng không đóng được dấu.',
      hold: 8,
      check: (s) => Boolean(s.p.ky) && s.recent('lua-gia') === 0 && s.recent('chan-ky') >= 2 && s.t - s.changedAt > 4,
      demo: [{ set: { kin: true, ky: true }, say: 'Giấy giả bị lộ vì sai dấu. Còn tờ chụp lại thì dấu vẫn đúng.' }],
    },
    {
      id: 'chan-het',
      text: 'Không bị lừa lần nào, không bị đọc trộm, liền 10 giây.',
      hint: 'Tờ thật của hôm qua vẫn có dấu thật. Cần nhớ tờ nào đã nhận rồi.',
      hold: 10,
      check: (s, snap) =>
        s.recent('lua') === 0 && s.recent('doc-trom') === 0 && s.recent('chan-lap') >= 2 && snap.okRate > 1,
      demo: [{ set: { kin: true, ky: true, lap: true }, say: 'Ba lớp cho ba kiểu lừa.' }],
    },
  ],
  terms: [
    {
      shop: 'Giấy báo của ngân hàng',
      tech: 'Webhook',
      text: 'Hệ thống khác chủ động gọi vào API của bạn khi có chuyện xảy ra.',
    },
    {
      shop: 'Đường hầm kín',
      tech: 'HTTPS / TLS',
      text: 'Mã hoá đường truyền và xác nhận bạn đang nói chuyện đúng máy chủ. Không cho biết ai đang gọi bạn.',
    },
    {
      shop: 'Con dấu bí mật',
      tech: 'HMAC',
      text: 'Trộn nội dung với khoá bí mật ra một chuỗi. Sửa một dấu phẩy là chuỗi khác hẳn.',
    },
    {
      shop: 'Đưa lại tờ cũ',
      tech: 'Replay attack',
      text: 'Gửi lại nguyên xi một bản tin thật. Chữ ký vẫn đúng nên phải nhìn thời gian và mã sự kiện.',
    },
    {
      shop: 'Nhận hai lần cũng chỉ giao một',
      tech: 'Idempotency',
      text: 'Cổng thanh toán thật cũng gửi lặp khi không thấy bạn trả lời, nên lớp này cần cả khi không có kẻ xấu.',
    },
  ],
  tradeoffs: [
    'Cửa sổ thời gian ngắn (5 phút) chặn được phát lại, nhưng đồng hồ hai bên lệch thì giấy thật cũng bị từ chối.',
    'Chữ ký dùng chung một khoá thì đơn giản, nhưng khoá lộ ở một bên là cả hai cùng hỏng. Phải có cách đổi khoá.',
  ],
  myth: {
    wrong: 'Địa chỉ webhook dài và bí mật, không ai biết nên khỏi kiểm chữ ký.',
    right:
      'Địa chỉ sẽ lọt ra qua log, ảnh chụp màn hình hay một nhân viên cũ. Khi đó ai cũng báo được "đã thanh toán".',
  },
  code: {
    lang: 'ts',
    title: 'Kiểm một webhook cho đủ',
    text: `app.post('/webhook/thanh-toan', express.raw({ type: '*/*' }), async (req, res) => {
  const luc = Number(req.header('x-timestamp'));
  if (!luc || Math.abs(Date.now() / 1000 - luc) > 300) return res.sendStatus(400);  // quá cũ

  // Ký trên đúng chuỗi byte nhận được, không phải JSON đã phân tích lại
  const mong = createHmac('sha256', KHOA).update(\`\${luc}.\`).update(req.body).digest();
  const nhan = Buffer.from(req.header('x-signature') ?? '', 'hex');
  if (nhan.length !== mong.length || !timingSafeEqual(nhan, mong)) return res.sendStatus(401);

  const suKien = JSON.parse(req.body.toString());
  await db.giaoDich(async (gd) => {               // cùng thành công hoặc cùng huỷ
    const moi = await gd.ghiNeuChuaCo(suKien.id); // khoá duy nhất theo mã sự kiện
    if (moi) await gd.xepViecGiaoBanh(suKien);
  });
  res.sendStatus(200);                            // lặp lại cũng trả 200
});`,
  },
  lab: 'hmac',
  explain: {
    prompt: 'Giấy có con dấu thật vẫn có thể là một trò lừa. Giải thích vì sao, và chặn bằng cách nào.',
    ideas: [
      {
        label: 'Con dấu chứng minh ai viết, nội dung không bị sửa',
        any: ['con dau', 'ai viet', 'khong bi sua', 'dung ngan hang', 'chu ky', 'that'],
        nudge: 'Con dấu chứng minh được điều gì?',
      },
      {
        label: 'Tờ thật có thể bị đưa lại',
        any: ['dua lai', 'hom qua', 'lan nua', 'chup lai', 'hai lan', 'gui lai', 'lap'],
        nudge: 'Kẻ xấu làm gì với một tờ thật?',
      },
      {
        label: 'Ghi số tờ đã nhận và xem giờ',
        any: ['ghi so', 'da nhan', 'xem gio', 'thoi gian', 'nho', 'so giay', 'danh dau'],
        nudge: 'Làm sao biết tờ này đã dùng rồi?',
      },
    ],
    sample:
      'Con dấu chỉ nói tờ giấy đúng là do ngân hàng viết và không ai sửa. Nhưng kẻ xấu có thể chụp lại tờ thật hôm qua rồi đưa lần nữa, dấu vẫn đúng. Nên mỗi tờ phải có số và giờ, tiệm ghi lại số đã nhận, thấy trùng hoặc quá cũ thì thôi.',
  },
  quiz: [
    {
      q: 'Đã dùng HTTPS cho webhook. Vì sao vẫn cần chữ ký?',
      options: [
        'Không cần nữa',
        'HTTPS bảo vệ đường truyền, nhưng ai cũng có thể mở kết nối HTTPS tới bạn và gửi nội dung giả',
        'Vì chữ ký làm nhanh hơn',
        'Vì HTTPS chỉ dùng cho trình duyệt',
      ],
      answer: 1,
      why: 'HTTPS giúp bên gọi biết họ đang nói với đúng bạn. Chiều ngược lại, bạn cần chữ ký để biết ai đang gọi.',
    },
    {
      q: 'Vì sao nên so sánh chữ ký bằng timingSafeEqual thay vì ===?',
      options: [
        'Để chạy nhanh hơn',
        'Vì === dừng ở ký tự sai đầu tiên, thời gian chạy có thể tiết lộ đã đoán đúng bao nhiêu ký tự',
        'Vì === không so được chuỗi',
        'Vì quy ước đặt tên',
      ],
      answer: 1,
      why: 'So sánh trong thời gian không đổi thì không để lộ manh mối qua đồng hồ.',
    },
    {
      q: 'Cổng thanh toán gửi cùng một sự kiện hai lần vì lần đầu bạn trả lời chậm. Hệ thống tốt sẽ làm gì?',
      options: [
        'Giao bánh hai lần',
        'Báo lỗi 500 cho lần hai',
        'Nhận ra mã sự kiện đã xử lý, trả 200 và không làm gì thêm',
        'Chặn địa chỉ của cổng thanh toán',
      ],
      answer: 2,
      why: 'Trả 200 để họ thôi gửi, và không lặp lại tác dụng. Trả lỗi thì họ sẽ gửi tiếp.',
    },
  ],
};

export const SECURITY: Lesson[] = [staffBadge, loavesEach, whoseReceipt, strangeNote, sealedParcel];
