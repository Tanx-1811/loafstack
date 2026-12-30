import type { Sim } from '../sim/engine.ts';
import { readCount, readError, readRate, zeroIsGood } from './common.ts';
import type { Lesson } from './types.ts';

const LEAK_WAIT = 14;
const HELPERS = [
  { id: 'giao', shop: 'Đội giao hàng', tech: 'Ứng dụng giao hàng', z: -4.6 },
  { id: 'diem', shop: 'App tích điểm', tech: 'Ứng dụng tích điểm', z: 0 },
];

/** Can the stolen pass still be used? */
function stolenWorks(s: Sim): boolean {
  if (s.mem.leakAt === undefined || s.mem.revoked) return false;
  return s.p.cach === 'mat-khau' || s.t - s.mem.leakAt < s.num('han');
}

export const lentKey: Lesson = {
  id: 'giay-uy-quyen',
  track: 'security',
  title: 'Giấy uỷ quyền',
  topic: 'OAuth 2.0, phạm vi quyền, thu hồi',
  minutes: 7,
  story: [
    'Đội giao hàng cần xem đơn của bạn, app tích điểm cũng cần. Cách dễ nhất: **đưa luôn chìa khoá nhà** cho cả hai.',
    'Một hôm app tích điểm bị trộm. Kẻ trộm có chìa, vào nhà lấy gì cũng được. Muốn chặn thì phải **thay ổ khoá**, và thế là đội giao hàng cũng đứng ngoài đường.',
    'Cách khác: ra phường làm **giấy uỷ quyền**. Trên giấy ghi rõ: cho ai, được làm gì, tới ngày nào. Mất tờ nào thì huỷ đúng tờ đó.',
  ],
  question: 'Muốn người khác làm hộ mình một việc thì phải đưa họ cái gì, và nhiều tới đâu?',
  world: (p) => ({
    sources: [
      ...HELPERS.map((h) => ({
        id: h.id,
        x: -8.5,
        z: h.z,
        shop: h.shop,
        tech: h.tech,
        rate: 1.3,
        spawn: () => ({ to: 'cong', kind: 'xem', look: 'staff' as const, data: { app: h.id } }),
      })),
      {
        id: 'trom',
        x: -8.5,
        z: 4.8,
        shop: 'Kẻ trộm',
        tech: 'Kẻ lấy được token',
        model: 'bush' as const,
        rate: (s: Sim) => (s.mem.leakAt === undefined ? 0 : 1.6),
        spawn: (s: Sim) => ({
          to: 'cong',
          kind: s.chance(0.6) ? 'rut' : 'xem',
          look: 'bad' as const,
          evil: true,
          data: { app: 'diem' },
        }),
      },
    ],
    nodes: [
      {
        id: 'cong',
        model: 'gate',
        x: -1.5,
        z: 0,
        shop: 'Người soát giấy',
        tech: 'Resource server',
        about:
          p.cach === 'mat-khau'
            ? 'Ai có chìa khoá nhà là vào, làm gì cũng được. Không phân biệt được chủ nhà với kẻ trộm.'
            : 'Đọc tờ giấy: của ai, được làm gì, còn hạn không, đã bị huỷ chưa.',
        slots: 6,
        service: 0.2,
        queueCap: 30,
        run: (e, s) => {
          if (e.evil) {
            if (!stolenWorks(s)) return { t: 'block', code: '401' };
            if (e.kind === 'rut' && s.p.cach === 'uy-quyen' && s.p.pham === 'xem') return { t: 'block', code: '403' };
            return { t: 'go', to: e.kind === 'rut' ? 'vi' : 'so' };
          }
          // A new lock on the door shuts everybody out until they get the new key.
          if (s.mem.lockedUntil !== undefined && s.t < s.mem.lockedUntil) return { t: 'fail', code: '401' };
          if (s.mem.revoked && s.p.cach === 'uy-quyen' && e.data.app === 'diem') return { t: 'block', code: '401' };
          return { t: 'go', to: 'so' };
        },
      },
      {
        id: 'so',
        model: 'warehouse',
        x: 5.5,
        z: -2.8,
        shop: 'Sổ đơn hàng',
        tech: 'GET /don-hang',
        about: 'Thứ mà hai ứng dụng thật sự cần xem.',
        slots: 6,
        service: 0.4,
        run: (e, s) => {
          if (e.evil) s.mark('trom-xem');
          return { t: 'ok' };
        },
      },
      {
        id: 'vi',
        model: 'vault',
        x: 5.5,
        z: 3,
        shop: 'Ví điểm thưởng',
        tech: 'POST /rut-diem',
        about: 'Không ứng dụng nào ở đây cần rút điểm. Vậy sao giấy của họ lại cho phép?',
        slots: 6,
        service: 0.4,
        run: (e, s) => {
          if (e.evil) s.mark('trom-rut');
          return { t: 'ok' };
        },
      },
    ],
    links: [
      ['giao', 'cong'],
      ['diem', 'cong'],
      ['trom', 'cong'],
      ['cong', 'so'],
      ['cong', 'vi'],
    ],
  }),
  params: [
    {
      id: 'cach',
      type: 'choice',
      shop: 'Đưa cho ứng dụng',
      tech: 'Cách uỷ quyền',
      def: 'mat-khau',
      options: [
        { v: 'mat-khau', label: 'Chìa khoá nhà' },
        { v: 'uy-quyen', label: 'Giấy uỷ quyền' },
      ],
    },
    {
      id: 'pham',
      type: 'choice',
      shop: 'Giấy cho phép',
      tech: 'Phạm vi (scope)',
      def: 'het',
      options: [
        { v: 'het', label: 'Làm mọi thứ' },
        { v: 'xem', label: 'Chỉ xem đơn' },
      ],
    },
    {
      id: 'han',
      type: 'range',
      shop: 'Giấy có hạn',
      tech: 'Hạn của access token',
      min: 5,
      max: 60,
      step: 5,
      def: 60,
      format: (v) => `${v} giây`,
    },
  ],
  actions: [
    {
      id: 'lo',
      label: 'App tích điểm bị trộm',
      tone: 'danger',
      run: (s) => {
        s.mem.leakAt = s.t;
        s.mem.revoked = false;
        s.note('App tích điểm bị lộ thứ bạn đã đưa cho nó', 'bad');
      },
    },
    {
      id: 'thu-hoi',
      label: 'Thu hồi',
      run: (s) => {
        s.mem.revoked = true;
        s.mem.revokedAt = s.t;
        // Changing the password is the only way to take back a password.
        if (s.p.cach === 'mat-khau') s.mem.lockedUntil = s.t + 12;
        s.note(
          s.p.cach === 'mat-khau'
            ? 'Thay ổ khoá: mọi ứng dụng phải xin chìa mới'
            : 'Huỷ đúng tờ giấy của app tích điểm',
        );
      },
    },
  ],
  readouts: [
    readCount('rut', 'Kẻ trộm rút điểm', 'Thao tác ghi trái phép (10 giây)', (s) => s.recent('trom-rut'), zeroIsGood),
    readCount('xem', 'Kẻ trộm xem đơn', 'Đọc trái phép (10 giây)', (s) => s.recent('trom-xem'), zeroIsGood),
    readError,
    readRate,
  ],
  missions: [
    {
      id: 'dung-pham-vi',
      text: 'App tích điểm bị trộm mà kẻ trộm không rút được điểm nào, liền 8 giây.',
      hint: 'Không ứng dụng nào cần quyền rút điểm. Đừng cho.',
      hold: 8,
      check: (s) =>
        s.mem.leakAt !== undefined &&
        s.t - s.mem.leakAt > 10 &&
        !s.mem.revoked &&
        stolenWorks(s) &&
        s.recent('trom-rut') === 0,
      demo: [
        { set: { cach: 'uy-quyen', pham: 'xem' }, say: 'Giấy chỉ cho xem đơn.' },
        { wait: 4 },
        { act: 'lo', say: 'Bị trộm. Kẻ trộm xem được đơn, nhưng rút điểm thì bị chặn.' },
      ],
    },
    {
      id: 'huy-mot-to',
      text: 'Thu hồi để kẻ trộm bị chặn hẳn, mà đội giao hàng không bị ảnh hưởng, liền 6 giây.',
      hint: 'Thay ổ khoá thì ai cũng bị nhốt ở ngoài. Có giấy riêng cho từng bên thì huỷ đúng một tờ.',
      hold: 6,
      check: (s, snap) =>
        s.mem.revokedAt !== undefined &&
        s.mem.leakAt !== undefined &&
        s.t - s.mem.revokedAt > 3 &&
        s.t - s.mem.revokedAt < 14 &&
        s.recent('trom-xem', 2) + s.recent('trom-rut', 2) === 0 &&
        snap.err < 0.02 &&
        snap.okRate > 0.6,
      demo: [
        { set: { cach: 'uy-quyen', pham: 'xem' } },
        { wait: 3 },
        { act: 'lo' },
        { wait: 5 },
        { act: 'thu-hoi', say: 'Huỷ tờ giấy của app tích điểm. Đội giao hàng vẫn đi giao.' },
      ],
    },
    {
      id: 'tu-het-han',
      text: 'Bị trộm mà không ai kịp thu hồi: kẻ trộm vẫn bị chặn hẳn trong vòng 15 giây.',
      hint: 'Giấy ngắn hạn thì tự hết giá trị. Ứng dụng thật chỉ việc xin tờ mới.',
      hold: 3,
      check: (s, snap) =>
        s.mem.leakAt !== undefined &&
        !s.mem.revoked &&
        s.p.cach === 'uy-quyen' &&
        s.t - s.mem.leakAt > LEAK_WAIT - 3 &&
        s.recent('trom-xem', 2) + s.recent('trom-rut', 2) === 0 &&
        s.t - s.mem.leakAt < 25 &&
        snap.err < 0.02,
      demo: [
        { set: { cach: 'uy-quyen', pham: 'xem', han: 5 }, say: 'Giấy chỉ sống 5 giây, ứng dụng thật tự xin tờ mới.' },
        { wait: 3 },
        { act: 'lo', say: 'Bị trộm, không ai hay biết. Chờ xem.' },
      ],
    },
  ],
  terms: [
    { shop: 'Giấy uỷ quyền', tech: 'OAuth 2.0', text: 'Cách cho ứng dụng khác làm hộ mà không đưa mật khẩu.' },
    { shop: 'Được làm gì', tech: 'Scope', text: 'Danh sách quyền ghi trên token. Xin đúng thứ cần.' },
    { shop: 'Tờ giấy ngắn hạn', tech: 'Access token', text: 'Đưa ra mỗi lần gọi API. Sống vài phút tới một giờ.' },
    {
      shop: 'Phiếu để xin tờ mới',
      tech: 'Refresh token',
      text: 'Sống lâu hơn, cất kỹ, chỉ dùng để lấy access token mới.',
    },
    {
      shop: 'Biết ai đang cầm giấy',
      tech: 'OpenID Connect',
      text: 'Lớp thêm trên OAuth để đăng nhập: "Đăng nhập bằng Google" là nó.',
    },
    { shop: 'Huỷ một tờ', tech: 'Revocation', text: 'Làm token hết giá trị trước hạn.' },
  ],
  tradeoffs: [
    'Token càng ngắn hạn, thiệt hại khi lộ càng nhỏ, nhưng phải xin lại càng thường xuyên.',
    'Chia quyền nhỏ quá thì màn hình xin phép dài dằng dặc, người dùng bấm "Đồng ý" không đọc.',
    'Tự viết máy chủ cấp quyền rất dễ sai. Phần lớn nên dùng thư viện hoặc dịch vụ có sẵn.',
  ],
  myth: {
    wrong: 'OAuth là để đăng nhập.',
    right:
      'OAuth nói "người này được làm gì", không nói "người này là ai". Đăng nhập là việc của OpenID Connect xây trên nó.',
  },
  code: {
    lang: 'http',
    title: 'Xin giấy, đúng thứ cần, đúng nơi trả về',
    text: `# 1. Đưa người dùng tới trang xin phép
GET https://tiem.example/authorize
  ?response_type=code
  &client_id=app-giao-hang
  &redirect_uri=https://giaohang.example/xong   # phải khớp y hệt lúc đăng ký
  &scope=don-hang:xem                           # không xin thừa
  &state=chuoi-ngau-nhien                       # chống bị lừa bấm hộ
  &code_challenge=...&code_challenge_method=S256

# 2. Đổi mã một lần lấy access token ngắn hạn
POST https://tiem.example/token
  grant_type=authorization_code&code=...&code_verifier=...`,
  },
  explain: {
    prompt: 'Bà nhờ cô hàng xóm vào nhà tưới cây một tuần. Vì sao không nên đưa luôn chùm chìa khoá, và nên làm gì?',
    ideas: [
      {
        label: 'Chìa khoá mở được mọi thứ',
        any: ['mo duoc het', 'moi thu', 'moi phong', 'vao dau cung duoc', 'lay gi cung duoc'],
        nudge: 'Cầm chùm chìa thì làm được những gì ngoài tưới cây?',
      },
      {
        label: 'Chỉ cho đúng việc, có hạn',
        any: ['mot tuan', 'chi tuoi', 'dung viec', 'chi cho', 'het han', 'co han'],
        nudge: 'Cô ấy cần làm gì, trong bao lâu?',
      },
      {
        label: 'Mất thì huỷ đúng cái đó',
        any: ['huy', 'lay lai', 'thu lai', 'khong phai thay o', 'thay o khoa'],
        nudge: 'Lỡ bị mất thì phải làm gì, có phiền người khác không?',
      },
    ],
    sample:
      'Đưa cả chùm chìa thì ai cầm được cũng vào mọi phòng, lấy gì cũng được. Chỉ nên đưa một thẻ mở cổng sân, đủ để tưới cây, và dùng được đúng một tuần. Lỡ cô ấy làm mất thì mình huỷ cái thẻ đó thôi, khỏi phải thay ổ khoá làm phiền cả nhà.',
  },
  quiz: [
    {
      q: 'Ứng dụng in ảnh xin quyền "đọc, sửa, xoá toàn bộ ảnh". Vấn đề là gì?',
      options: ['Không sao, nó cần ảnh', 'Xin thừa, nó chỉ cần đọc', 'Xin thiếu', 'Phải dùng mật khẩu mới đúng'],
      answer: 1,
      why: 'In ảnh chỉ cần đọc. Quyền thừa không giúp gì cho bạn, chỉ giúp kẻ trộm khi ứng dụng đó bị lộ.',
    },
    {
      q: 'Vì sao redirect_uri phải khớp y hệt địa chỉ đã đăng ký?',
      options: [
        'Để trang trông đẹp',
        'Để kẻ xấu không đổi thành địa chỉ của họ rồi hứng mã',
        'Để chạy nhanh hơn',
        'Vì trình duyệt bắt buộc',
      ],
      answer: 1,
      why: 'Mã cấp quyền được gửi về địa chỉ đó. Cho phép địa chỉ tuỳ ý là gửi mã cho bất kỳ ai.',
    },
    {
      q: 'Người dùng đổi mật khẩu. Các ứng dụng đã được cấp quyền qua OAuth thì sao?',
      options: [
        'Chắc chắn hỏng hết',
        'Vẫn có thể chạy, vì chúng không dùng mật khẩu; muốn chặn thì phải thu hồi token',
        'Tự nhận mật khẩu mới',
        'Bị xoá khỏi máy',
      ],
      answer: 1,
      why: 'Token không phụ thuộc mật khẩu. Nhiều dịch vụ chủ động thu hồi khi đổi mật khẩu, nhưng đó là việc họ phải làm thêm.',
    },
  ],
};

const SPREAD = 4;

/** Which key versions the warehouse accepts right now. */
function accepts(s: Sim, version: number): boolean {
  const now = s.mem.key ?? 1;
  if (version === now) return true;
  return version === now - 1 && Boolean(s.p.hai) && s.t < (s.mem.rotatedAt ?? 0) + SPREAD + 1.5;
}
/** Shops pick up a new key only once it has been handed around. */
const held = (s: Sim): number => {
  const now = s.mem.key ?? 1;
  return s.mem.rotatedAt !== undefined && s.t < s.mem.rotatedAt + SPREAD ? now - 1 : now;
};
function rotate(s: Sim): void {
  s.mem.key = (s.mem.key ?? 1) + 1;
  s.mem.rotatedAt = s.t;
}

export const keyInTheBin: Lesson = {
  id: 'chia-khoa-lo',
  track: 'security',
  title: 'Chìa khoá dán trên công thức',
  topic: 'Quản lý bí mật, xoay khoá',
  minutes: 7,
  story: [
    'Để tiện, ai đó viết luôn **mã két** vào góc tờ công thức. Tờ công thức được chép ra cho mọi chi nhánh, rồi có người chụp đăng lên mạng khoe.',
    'Cô Tư gỡ bài, xoá mã khỏi tờ giấy. Nhưng ảnh đã có người lưu. **Xoá chữ không làm cái mã hết đúng.** Chỉ có đổi mã két mới xong.',
    'Đổi mã thì lại dính chuyện khác: đổi cái rụp là mọi chi nhánh **đứng ngoài** tới khi nhận được mã mới.',
  ],
  question: 'Mã đã lộ rồi thì xoá đi có còn kịp không?',
  world: (p) => ({
    sources: [
      {
        id: 'ngo',
        x: -9,
        z: -3,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: 3,
        spawn: () => ({ to: 'xe' }),
      },
      {
        id: 'trom',
        x: -5,
        z: 5,
        shop: 'Kẻ nhặt được mã',
        tech: 'Bot quét mã nguồn',
        model: 'bush',
        rate: (s) => (s.mem.stolen === undefined ? 0 : 1.8),
        spawn: () => ({ to: 'ket', look: 'bad', evil: true, kind: 'trom' }),
      },
    ],
    nodes: [
      {
        id: 'xe',
        model: 'cart',
        x: -2.5,
        z: -3,
        shop: 'Chi nhánh',
        tech: 'Máy chủ ứng dụng',
        about:
          p.noi === 'trong-ma'
            ? 'Mã két viết ngay trong công thức. Ai đọc được công thức là có mã.'
            : 'Lấy mã từ két giữ chìa lúc mở cửa. Công thức có lộ cũng không lộ mã.',
        slots: 8,
        service: 0.2,
        queueCap: 20,
        run: (e, s) => {
          e.data.key = held(s);
          return { t: 'call', to: 'ket' };
        },
        resume: (_e, _s, result) => (result === 'ok' ? { t: 'ok' } : { t: 'fail', code: '401' }),
      },
      {
        id: 'ket',
        model: 'vault',
        x: 5,
        z: 0,
        shop: 'Két tiền',
        tech: 'Cơ sở dữ liệu, API trả phí',
        about: 'Ai đưa đúng mã thì mở. Nó không biết người cầm mã là ai.',
        slots: 8,
        service: 0.35,
        queueCap: 30,
        run: (e, s) => {
          const key = e.evil ? (s.mem.stolen as number) : (e.data.key as number);
          if (!accepts(s, key)) return e.evil ? { t: 'block', code: '401' } : { t: 'fail', code: '401' };
          if (e.evil) s.mark('mat-tien');
          return { t: 'ok' };
        },
      },
      ...(p.noi === 'ket-chia'
        ? [
            {
              id: 'giu',
              model: 'cabinet' as const,
              x: 0.5,
              z: -7,
              shop: 'Tủ giữ chìa',
              tech: 'Secret manager',
              about: 'Nơi duy nhất có mã. Ghi lại ai lấy, lúc nào, và phát mã mới cho mọi chi nhánh.',
              slots: Infinity,
              service: 0,
            },
          ]
        : []),
    ],
    links: [
      ['ngo', 'xe'],
      ['xe', 'ket'],
      ['trom', 'ket'],
      ...(p.noi === 'ket-chia' ? [['giu', 'xe'] as [string, string]] : []),
    ],
    tick: (s) => {
      if (s.p.noi === 'ket-chia' && s.num('tu') > 0) {
        s.mem.next ??= s.t + s.num('tu');
        if (s.t >= Math.min(s.mem.next, (s.mem.rotatedAt ?? s.t) + s.num('tu'))) {
          s.mem.next = s.t + s.num('tu');
          rotate(s);
        }
      }
    },
  }),
  params: [
    {
      id: 'noi',
      type: 'choice',
      shop: 'Mã két để ở đâu',
      tech: 'Nơi giữ bí mật',
      def: 'trong-ma',
      options: [
        { v: 'trong-ma', label: 'Viết trong công thức' },
        { v: 'ket-chia', label: 'Tủ giữ chìa' },
      ],
    },
    {
      id: 'hai',
      type: 'toggle',
      shop: 'Lúc đổi, mã cũ còn dùng được vài giây',
      tech: 'Chấp nhận hai khoá khi xoay',
      def: false,
    },
    {
      id: 'tu',
      type: 'range',
      shop: 'Tủ tự đổi mã mỗi',
      tech: 'Chu kỳ xoay khoá tự động',
      min: 0,
      max: 60,
      step: 10,
      def: 0,
      format: (v) => (v ? `${v} giây` : 'không tự đổi'),
    },
  ],
  actions: [
    {
      id: 'dang',
      label: 'Ai đó đăng công thức lên mạng',
      tone: 'danger',
      run: (s) => {
        s.mem.postedAt = s.t;
        if (s.p.noi === 'trong-ma') {
          s.mem.stolen = s.mem.key ?? 1;
          s.mem.stolenAt = s.t;
          s.note('Công thức bị đăng lên mạng, trong đó có mã két', 'bad');
        } else s.note('Công thức bị đăng lên mạng, nhưng trong đó không có mã');
      },
    },
    {
      id: 'lo-ma',
      label: 'Lộ mã đang dùng',
      tone: 'danger',
      run: (s) => {
        s.mem.stolen = s.mem.key ?? 1;
        s.mem.stolenAt = s.t;
        s.note('Một nhân viên làm lộ mã đang dùng', 'bad');
      },
    },
    {
      id: 'doi',
      label: 'Đổi mã két',
      run: (s) => {
        rotate(s);
        s.mem.manualAt = s.t;
        s.note('Đã đổi mã két');
      },
    },
  ],
  readouts: [
    readCount(
      'mat',
      'Lần kẻ trộm mở két',
      'Truy cập bằng khoá bị lộ (10 giây)',
      (s) => s.recent('mat-tien'),
      zeroIsGood,
    ),
    {
      id: 'song',
      shop: 'Mã bị lộ',
      tech: 'Khoá bị lộ',
      value: (s) => (s.mem.stolen === undefined ? 'chưa lộ' : accepts(s, s.mem.stolen) ? 'vẫn mở được' : 'hết giá trị'),
      tone: (s) => (s.mem.stolen === undefined || !accepts(s, s.mem.stolen) ? 'ok' : 'bad'),
    },
    readError,
    readRate,
  ],
  missions: [
    {
      id: 'da-lo',
      text: 'Công thức có mã két đã bị đăng lên mạng. Làm cho kẻ trộm không mở được két nữa, liền 6 giây.',
      hint: 'Bấm "Ai đó đăng công thức lên mạng" rồi thử chuyển mã vào tủ. Vẫn mất tiền? Mã cũ vẫn đúng mà.',
      hold: 6,
      check: (s) =>
        s.mem.stolen !== undefined &&
        s.t - s.mem.stolenAt > 6 &&
        !accepts(s, s.mem.stolen) &&
        s.recent('mat-tien', 3) === 0,
      demo: [
        { act: 'dang', say: 'Mã nằm trong công thức nên lộ theo.' },
        { wait: 6 },
        { set: { noi: 'ket-chia' }, say: 'Cất mã vào tủ. Kẻ trộm vẫn mở được, vì mã chưa đổi.' },
        { wait: 6 },
        { act: 'doi', say: 'Đổi mã. Giờ mới thật sự xong.' },
      ],
    },
    {
      id: 'doi-em',
      text: 'Đổi mã két mà không khách nào bị ảnh hưởng.',
      hint: 'Mã mới cần vài giây để tới mọi chi nhánh. Trong lúc đó mã cũ phải còn dùng được.',
      hold: 2,
      check: (s, snap) =>
        s.mem.manualAt !== undefined &&
        s.t - s.mem.manualAt > 9 &&
        s.t - s.mem.manualAt < 14 &&
        snap.err === 0 &&
        snap.okRate > 1.5,
      demo: [
        { set: { noi: 'ket-chia', hai: true }, say: 'Cho phép hai mã cùng dùng được một lúc ngắn.' },
        { wait: 4 },
        { act: 'doi', say: 'Đổi. Chi nhánh nào chưa có mã mới vẫn dùng mã cũ.' },
      ],
    },
    {
      id: 'tu-doi',
      text: 'Lộ mã mà không ai phát hiện: trong vòng 30 giây kẻ trộm tự hết cửa, khách không bị ảnh hưởng.',
      hint: 'Để tủ tự đổi mã theo chu kỳ, và nhớ cho hai mã gối nhau.',
      hold: 3,
      check: (s, snap) =>
        s.mem.stolen !== undefined &&
        s.mem.manualAt === undefined &&
        s.t - s.mem.stolenAt > 5 &&
        s.t - s.mem.stolenAt < 32 &&
        !accepts(s, s.mem.stolen) &&
        s.recent('mat-tien', 3) === 0 &&
        snap.err < 0.02,
      demo: [
        { set: { noi: 'ket-chia', hai: true, tu: 10 }, say: 'Tủ tự đổi mã mỗi 10 giây.' },
        { wait: 5 },
        { act: 'lo-ma', say: 'Mã đang dùng bị lộ. Không ai làm gì cả, chờ xem.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Mã viết trong công thức',
      tech: 'Hard-coded secret',
      text: 'Khoá nằm trong mã nguồn. Còn trong lịch sử git kể cả khi đã xoá ở bản mới.',
    },
    { shop: 'Tủ giữ chìa', tech: 'Secret manager', text: 'Nơi cất bí mật có phân quyền và ghi lại ai đã lấy.' },
    { shop: 'Đổi mã két', tech: 'Key rotation', text: 'Tạo khoá mới, chuyển mọi nơi sang, rồi vô hiệu khoá cũ.' },
    {
      shop: 'Hai mã gối nhau',
      tech: 'Overlap window',
      text: 'Khoảng thời gian cả hai khoá đều hợp lệ để đổi mà không gián đoạn.',
    },
    {
      shop: 'Người soát giấy trước khi chép',
      tech: 'Secret scanning',
      text: 'Quét mã nguồn tìm khoá trước khi cho đẩy lên.',
    },
  ],
  tradeoffs: [
    'Đổi khoá càng thường xuyên, khoá lộ càng nhanh vô dụng, nhưng chỗ nào chưa tự động hoá sẽ gãy.',
    'Khoảng gối nhau dài thì đổi êm hơn, và kẻ trộm cũng có thêm ngần ấy thời gian.',
    'Tủ giữ chìa là thêm một thứ phải sống. Ứng dụng nên giữ tạm khoá trong bộ nhớ phòng khi tủ hỏng.',
  ],
  myth: {
    wrong: 'Lỡ đẩy khoá lên GitHub thì xoá commit đó là xong.',
    right:
      'Bot quét được khoá công khai chỉ sau vài phút, có khi vài giây. Coi như đã lộ: thu hồi khoá ngay, rồi mới dọn lịch sử.',
  },
  code: {
    lang: 'bash',
    title: 'Lỡ lộ khoá thì làm theo thứ tự này',
    text: `# 1. Thu hồi hoặc xoay khoá NGAY, trước mọi việc khác
# 2. Xem nhật ký: từ lúc lộ, khoá đó đã được dùng để làm gì
# 3. Chuyển khoá ra khỏi mã
export KET_KEY="$(doc-bi-mat ket/production)"     # đọc lúc chạy, không ghi vào tệp
# 4. Chặn từ gốc: quét trước mỗi lần commit
gitleaks git --staged
# 5. Cuối cùng mới dọn lịch sử git (không thay được bước 1)`,
  },
  explain: {
    prompt:
      'Em bạn lỡ chụp ảnh khoe phòng, trong ảnh thấy mật khẩu wifi dán trên tường. Nó bảo "em xoá ảnh rồi, yên tâm". Giải thích cho nó.',
    ideas: [
      {
        label: 'Xoá ảnh không làm mật khẩu hết đúng',
        any: ['van dung duoc', 'van con dung', 'xoa anh', 'da luu', 'co nguoi luu', 'van vao duoc'],
        nudge: 'Người đã lưu ảnh thì sao?',
      },
      {
        label: 'Phải đổi mật khẩu',
        any: ['doi mat khau', 'doi cai moi', 'doi ngay', 'mat khau moi'],
        nudge: 'Việc gì làm cho thứ đã lộ trở nên vô dụng?',
      },
      {
        label: 'Đừng dán ở chỗ ai cũng thấy',
        any: ['dung dan', 'cat di', 'cho khac', 'khong dan', 'cat rieng'],
        nudge: 'Làm sao để lần sau không lộ nữa?',
      },
    ],
    sample:
      'Em xoá ảnh nhưng ai đã lưu về thì vẫn dùng được mật khẩu đó như thường. Phải đổi mật khẩu ngay, lúc đó tấm ảnh kia mới vô dụng. Nhớ báo cả nhà mật khẩu mới để khỏi ai bị rớt mạng. Lần sau đừng dán lên tường nữa, cất vào một chỗ riêng.',
  },
  quiz: [
    {
      q: 'Vừa phát hiện khoá API nằm trong repo công khai. Việc đầu tiên?',
      options: [
        'Xoá tệp rồi commit',
        'Chuyển repo sang riêng tư',
        'Thu hồi khoá đó và cấp khoá mới',
        'Viết lại lịch sử git',
      ],
      answer: 2,
      why: 'Mọi cách còn lại đều để khoá cũ tiếp tục có hiệu lực trong tay người đã lấy.',
    },
    {
      q: 'Khoá nào được phép nằm trong mã chạy trên trình duyệt?',
      options: [
        'Khoá quản trị cơ sở dữ liệu',
        'Khoá bí mật của cổng thanh toán',
        'Khoá công khai, được thiết kế để ai cũng thấy',
        'Không khoá nào bị lộ nếu đã nén mã',
      ],
      answer: 2,
      why: 'Mọi thứ gửi tới trình duyệt đều đọc được. Chỉ khoá loại công khai, có giới hạn quyền ở phía máy chủ, mới để đó được.',
    },
    {
      q: 'Xoay khoá xong thì một dịch vụ bị lỗi 401 trong 2 phút. Lần sau nên làm gì?',
      options: ['Đừng xoay khoá nữa', 'Cho hai khoá cùng hợp lệ trong lúc chuyển', 'Xoay lúc nửa đêm', 'Tăng timeout'],
      answer: 1,
      why: 'Gối hai khoá thì nơi nào chuyển sau vẫn chạy bằng khoá cũ cho tới khi nhận khoá mới.',
    },
  ],
};

export const SECURITY_B: Lesson[] = [lentKey, keyInTheBin];
