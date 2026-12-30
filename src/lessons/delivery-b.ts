import type { Sim } from '../sim/engine.ts';
import { readCount, readError, readRate, readShare, readUtil } from './common.ts';
import type { Lesson } from './types.ts';

const BUG = 0.45;

export const kitchenSwitch: Lesson = {
  id: 'cong-tac-trong-bep',
  track: 'delivery',
  title: 'Công tắc trong bếp',
  topic: 'Feature flag, tách giao mã khỏi mở tính năng',
  minutes: 6,
  story: [
    'Có món mới: bánh mì phô mai kéo sợi. Trước giờ, đưa công thức mới vào bếp là **khách thấy ngay**. Hỏng thì phải chở công thức cũ về lại, mất cả buổi.',
    'Giờ bếp lắp một dãy **công tắc**. Công thức mới được đưa vào từ hôm trước nhưng công tắc đang tắt, không ai thấy gì. Sáng ra bật cho **một phần mười khách** thử.',
    'Có người kêu phô mai bị cháy. Cô Tư gạt công tắc xuống. **Một giây là xong**, không phải chở gì đi đâu.',
  ],
  question: 'Đưa hàng vào kho và bày hàng ra kệ có cần xảy ra cùng một lúc không?',
  world: (p) => ({
    sources: [
      {
        id: 'ngo',
        x: -9,
        z: 0,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: 4,
        spawn: () => ({ to: 'cong-tac' }),
      },
    ],
    nodes: [
      {
        id: 'cong-tac',
        model: 'gate',
        x: -3,
        z: 0,
        shop: 'Bảng công tắc',
        tech: 'Dịch vụ feature flag',
        about: 'Với mỗi khách, quyết định họ thấy món cũ hay món mới. Đổi công tắc là có hiệu lực ngay.',
        slots: Infinity,
        service: 0.05,
        run: (_e, s) => {
          const fresh = Boolean(s.p.giao) && s.chance(s.num('mo') / 100);
          s.mark(fresh ? 'thay-moi' : 'thay-cu');
          return { t: 'go', to: fresh ? 'moi' : 'cu' };
        },
      },
      {
        id: 'cu',
        model: 'cart',
        x: 4.5,
        z: -3,
        shop: 'Bánh mì thường',
        tech: 'Nhánh mã cũ',
        about: 'Vẫn chạy như mọi ngày. Còn giữ nó thì còn đường lui.',
        slots: 6,
        service: 0.6,
        tone: 'blue',
      },
      {
        id: 'moi',
        model: 'cart',
        x: 4.5,
        z: 3,
        shop: 'Bánh phô mai',
        tech: 'Nhánh mã mới',
        about: p.giao ? 'Đã nằm trong bếp. Ai thấy là do công tắc.' : 'Chưa giao tới bếp.',
        slots: 6,
        service: 0.7,
        tone: 'green',
        ghost: !p.giao,
        run: (_e, s) => {
          if (!s.mem.fixed && s.chance(BUG)) {
            s.mark('chay-pho-mai');
            return { t: 'fail', code: '500' };
          }
          return { t: 'ok' };
        },
      },
    ],
    links: [
      ['ngo', 'cong-tac'],
      ['cong-tac', 'cu'],
      ['cong-tac', 'moi'],
    ],
    tick: (s) => {
      if (s.mem.fixAt !== undefined && s.t >= s.mem.fixAt) {
        s.mem.fixAt = undefined;
        s.mem.fixed = true;
        s.note('Bản vá đã vào bếp', 'good');
      }
    },
  }),
  params: [
    { id: 'giao', type: 'toggle', shop: 'Đưa công thức mới vào bếp', tech: 'Deploy mã mới', def: false },
    {
      id: 'mo',
      type: 'range',
      shop: 'Bao nhiêu khách thấy món mới',
      tech: 'Tỉ lệ bật cờ (rollout)',
      min: 0,
      max: 100,
      step: 5,
      def: 100,
      format: (v) => `${v}%`,
    },
  ],
  actions: [
    {
      id: 'va',
      label: 'Gửi bản vá (6 giây mới tới)',
      run: (s) => {
        if (!s.mem.fixed) s.mem.fixAt = s.t + 6;
      },
    },
  ],
  readouts: [
    readError,
    readShare('moi', 'Đang thấy món mới', 'Tỉ lệ bật cờ thực tế', (s) => s.ratio('thay-moi', 'thay-cu')),
    readCount(
      'hong',
      'Khách gặp phô mai cháy',
      'Lỗi từ nhánh mới (10 giây)',
      (s) => s.recent('chay-pho-mai'),
      (v) => (v === 0 ? 'ok' : v < 4 ? 'warn' : 'bad'),
    ),
    readRate,
  ],
  missions: [
    {
      id: 'giao-ma-chua-mo',
      text: 'Đưa công thức mới vào bếp mà không khách nào thấy, liền 8 giây.',
      hint: 'Tắt công tắc trước, rồi mới giao. Thứ tự này quan trọng.',
      hold: 8,
      check: (s, snap) => Boolean(s.p.giao) && s.recent('thay-moi') === 0 && snap.err === 0 && s.recent('thay-cu') > 10,
      demo: [
        { set: { mo: 0 }, say: 'Tắt công tắc trước.' },
        { wait: 1 },
        { set: { giao: true }, say: 'Rồi giao. Bếp đã có công thức mới, khách chưa hay biết.' },
      ],
    },
    {
      id: 'thu-it-nguoi',
      text: 'Phát hiện lỗi của món mới (ít nhất 3 khách gặp) khi mở cho không quá 20% khách, tỉ lệ bỏ về dưới 12%.',
      hint: 'Mở cho 10% khách thôi. Mở hết thì gần một nửa khách gặp lỗi.',
      hold: 2,
      check: (s, snap) =>
        Boolean(s.p.giao) &&
        s.num('mo') > 0 &&
        s.recent('chay-pho-mai', 40) >= 3 &&
        snap.err < 0.12 &&
        s.num('mo') <= 20,
      demo: [
        { set: { mo: 0 } },
        { wait: 1 },
        { set: { giao: true, mo: 10 }, say: 'Một phần mười khách thử trước. Lỗi lộ ra, nhưng ít người gặp.' },
      ],
    },
    {
      id: 'mo-het',
      text: 'Vá lỗi rồi mở cho tất cả khách, lỗi dưới 2%, liền 8 giây.',
      hint: 'Gạt công tắc xuống trong lúc chờ bản vá, có vá rồi mới mở dần.',
      hold: 8,
      check: (s, snap) =>
        Boolean(s.p.giao) && s.num('mo') === 100 && s.ratio('thay-moi', 'thay-cu') > 0.98 && snap.err < 0.02,
      demo: [
        { set: { mo: 0 } },
        { wait: 1 },
        { set: { giao: true } },
        { act: 'va', say: 'Công tắc đang tắt, bản vá đang tới. Không ai phải vội.' },
        { wait: 7 },
        { set: { mo: 25 }, say: 'Mở một phần tư.' },
        { wait: 6 },
        { set: { mo: 100 }, say: 'Êm, mở hết.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Công tắc trong bếp',
      tech: 'Feature flag',
      text: 'Điều kiện trong mã, bật tắt được lúc đang chạy mà không cần giao lại.',
    },
    { shop: 'Đưa công thức vào bếp', tech: 'Deploy', text: 'Mã mới đã có trên máy chủ.' },
    {
      shop: 'Bày món ra cho khách',
      tech: 'Release',
      text: 'Người dùng bắt đầu thấy tính năng. Không nhất thiết cùng lúc với deploy.',
    },
    { shop: 'Gạt cầu dao tắt món', tech: 'Kill switch', text: 'Cờ dùng để tắt khẩn cấp một phần hệ thống.' },
    {
      shop: 'Công tắc cũ không ai gỡ',
      tech: 'Flag debt',
      text: 'Cờ đã mở 100% từ lâu mà vẫn còn trong mã, thêm nhánh rẽ để sai.',
    },
  ],
  tradeoffs: [
    'Tắt bằng công tắc nhanh hơn quay về bản cũ, nhưng mã phải nuôi cả hai nhánh.',
    'Mười công tắc là hơn một nghìn tổ hợp. Mở xong thì hẹn ngày gỡ.',
    'Dịch vụ quản lý cờ cũng có thể hỏng. Mã phải có giá trị mặc định an toàn.',
  ],
  myth: {
    wrong: 'Tính năng chưa xong thì phải để ở nhánh riêng cho tới khi hoàn thiện.',
    right:
      'Nhánh sống lâu càng khó gộp. Gộp sớm, giấu sau công tắc đang tắt, thì mã được kiểm thử cùng mọi người mỗi ngày.',
  },
  code: {
    lang: 'ts',
    title: 'Bật cho 10% khách, và luôn là đúng những người đó',
    text: `function moTinhNang(khachId: string, ten: string, phanTram: number) {
  // Băm ra số 0..99: cùng một khách luôn ra cùng một số
  return bam(\`\${ten}:\${khachId}\`) % 100 < phanTram;
}

if (moTinhNang(khach.id, 'pho-mai', co.get('pho-mai') ?? 0)) {   // không hỏi được thì coi như tắt
  return banhPhoMai(khach);
}
return banhThuong(khach);`,
  },
  explain: {
    prompt: 'Kể cho bà nghe: vì sao tiệm nhập đồ chơi mới từ hôm qua mà hôm nay chưa bày ra kệ?',
    ideas: [
      {
        label: 'Đưa vào kho và bày ra kệ là hai việc khác nhau',
        any: ['hai viec', 'kho', 'chua bay', 'bay ra', 'de san'],
        nudge: 'Có hàng trong kho rồi thì khách đã thấy chưa?',
      },
      {
        label: 'Cho ít người thử trước',
        any: ['it nguoi', 'vai nguoi', 'thu truoc', 'mot phan', 'vai dua'],
        nudge: 'Bày ra cho tất cả ngay, hay cho ai trước?',
      },
      {
        label: 'Có chuyện thì cất đi ngay',
        any: ['cat di', 'cat vao', 'tat', 'dep', 'thu lai', 'go xuong'],
        nudge: 'Đồ chơi bị lỗi thì làm gì nhanh nhất?',
      },
    ],
    sample:
      'Hàng về thì cứ để sẵn trong kho, còn bày ra kệ là việc khác, lúc nào sẵn sàng mới bày. Con cho vài đứa chơi thử trước đã. Thấy có đứa kêu bị hỏng thì cất đi ngay, mất một phút, chứ không phải chở trả lại nhà máy.',
  },
  quiz: [
    {
      q: 'Tính năng mới gây lỗi lúc 2 giờ sáng. Cách dừng thiệt hại nhanh nhất?',
      options: ['Viết bản vá rồi chạy lại pipeline', 'Tắt cờ của tính năng đó', 'Tắt hết máy chủ', 'Gửi email xin lỗi'],
      answer: 1,
      why: 'Tắt cờ có hiệu lực trong vài giây. Vá thì để sáng mai tỉnh táo hãy làm.',
    },
    {
      q: 'Vì sao nên băm mã khách để chia 10%, thay vì tung xúc xắc mỗi lần?',
      options: [
        'Để một khách không lúc thấy lúc không',
        'Để chạy nhanh hơn',
        'Để khỏi cần cơ sở dữ liệu',
        'Vì xúc xắc không chính xác',
      ],
      answer: 0,
      why: 'Tung xúc xắc mỗi lần thì cùng một người, tải lại trang là đổi giao diện.',
    },
    {
      q: 'Cờ đã mở 100% được ba tháng. Nên làm gì?',
      options: ['Để đó cho chắc', 'Gỡ cờ và xoá nhánh mã cũ', 'Tắt về 0%', 'Đổi tên cờ'],
      answer: 1,
      why: 'Nhánh cũ không còn ai chạy, không còn ai thử. Để lại là để dành một cái bẫy.',
    },
  ],
};

/** Share of the old records that the new shelf does not have. */
const gap = (s: Sim): number => s.mem.gap ?? 1;

export const newShelves: Lesson = {
  id: 'doi-ngan-ke',
  track: 'delivery',
  title: 'Đổi ngăn kệ lúc đang bán',
  topic: 'Đổi cấu trúc dữ liệu không dừng máy',
  minutes: 8,
  story: [
    'Kệ sổ đơn chia theo ngày, giờ muốn chia theo tên khách. Lần trước cô Tư **đóng cửa một buổi**, dọn hết sang kệ mới, mở cửa lại thì thiếu mất mấy đơn.',
    'Lần này làm khác. Dựng kệ mới **bên cạnh** kệ cũ. Đơn mới thì **ghi vào cả hai**. Rảnh tay thì chép dần đơn cũ sang. Khi hai kệ giống hệt nhau mới bắt đầu **đọc từ kệ mới**.',
    'Kệ cũ để yên thêm ít hôm. Chắc chắn không ai ngó tới nữa mới dỡ đi.',
  ],
  question: 'Thay bánh xe khi xe đang chạy thì phải làm theo thứ tự nào?',
  world: (p) => ({
    sources: [
      {
        id: 'ngo',
        x: -9,
        z: 0,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: 3.2,
        spawn: (s) => ({ to: 'xe', kind: s.chance(0.35) ? 'ghi' : 'doc' }),
      },
    ],
    nodes: [
      {
        id: 'xe',
        model: 'cart',
        x: -2.5,
        z: 0,
        shop: 'Quầy',
        tech: 'Máy chủ ứng dụng',
        about: 'Đọc và ghi ở kệ nào là do các công tắc bên trái.',
        slots: 10,
        service: 0.15,
        queueCap: 12,
        patience: 10,
        run: (e, s) => {
          const both = Boolean(s.p.hai) && Boolean(s.p.them);
          if (e.kind === 'ghi') {
            if (!s.p.bo) {
              // A record that only lands on the old shelf is one more the new shelf is missing.
              if (!both && s.p.them) s.mem.gap = Math.min(1, gap(s) + 0.012);
              return { t: 'call', to: both ? ['cu', 'moi'] : 'cu' };
            }
            return both ? { t: 'call', to: 'moi' } : { t: 'fail', code: '500' };
          }
          if (s.p.doc) {
            if (!s.p.them) return { t: 'fail', code: '500' };
            if (s.chance(gap(s))) {
              s.mark('khong-thay');
              return { t: 'fail', code: '404' };
            }
            return { t: 'call', to: 'moi' };
          }
          return s.p.bo ? { t: 'fail', code: '500' } : { t: 'call', to: 'cu' };
        },
      },
      ...(p.bo
        ? []
        : [
            {
              id: 'cu',
              model: 'warehouse' as const,
              x: 5.5,
              z: -3.2,
              shop: 'Kệ cũ',
              tech: 'Cột cũ',
              about: 'Chép ồ ạt một lần thì kệ này bị khoá, ai cũng phải chờ.',
              slots: 3,
              queueCap: 16,
              service: (_e: unknown, s: Sim) => 0.4 * (s.p.chep === 'mot-lan' && gap(s) > 0 && s.p.them ? 7 : 1),
            },
          ]),
      ...(p.them
        ? [
            {
              id: 'moi',
              model: 'warehouse' as const,
              x: 5.5,
              z: 3.2,
              shop: 'Kệ mới',
              tech: 'Cột mới',
              about: 'Chỉ đọc từ đây khi nó đã có đủ mọi đơn cũ.',
              slots: 3,
              queueCap: 16,
              service: 0.35,
              tone: 'green' as const,
            },
          ]
        : []),
    ],
    links: [
      ['ngo', 'xe'],
      ...(p.bo ? [] : [['xe', 'cu'] as [string, string]]),
      ...(p.them ? [['xe', 'moi'] as [string, string]] : []),
      ...(p.them && !p.bo ? [['cu', 'moi'] as [string, string]] : []),
    ],
    tick: (s, dt) => {
      if (s.p.chep === 'khong' || !s.p.them || s.p.bo || gap(s) === 0) return;
      s.mem.gap = Math.max(0, gap(s) - dt / (s.p.chep === 'mot-lan' ? 8 : 12));
      s.mem.batch = (s.mem.batch ?? 0) - dt;
      if (s.mem.batch <= 0 && s.nodes.has('cu')) {
        s.mem.batch = 0.35;
        s.spawn('cu', { to: 'moi', look: 'sync', kind: 'chep', job: true });
      }
    },
  }),
  params: [
    { id: 'them', type: 'toggle', shop: 'Dựng kệ mới bên cạnh', tech: 'Thêm cột mới (expand)', def: false },
    { id: 'hai', type: 'toggle', shop: 'Đơn mới ghi cả hai kệ', tech: 'Ghi kép (dual write)', def: false },
    {
      id: 'chep',
      type: 'choice',
      shop: 'Chép đơn cũ sang',
      tech: 'Backfill',
      def: 'khong',
      options: [
        { v: 'khong', label: 'Chưa' },
        { v: 'tung-mo', label: 'Từng mớ nhỏ' },
        { v: 'mot-lan', label: 'Một lần cho xong' },
      ],
    },
    { id: 'doc', type: 'toggle', shop: 'Đọc từ kệ mới', tech: 'Chuyển đọc sang cột mới', def: false },
    { id: 'bo', type: 'toggle', shop: 'Dỡ kệ cũ', tech: 'Xoá cột cũ (contract)', def: false },
  ],
  readouts: [
    readError,
    {
      id: 'du',
      shop: 'Kệ mới đã có',
      tech: 'Tiến độ backfill',
      value: (s) => (s.p.them ? `${Math.floor((1 - gap(s)) * 100)}% đơn` : 'chưa có'),
      tone: (s) => (!s.p.them ? undefined : gap(s) === 0 ? 'ok' : 'warn'),
      spark: (s) => 1 - gap(s),
    },
    readCount(
      'mat',
      'Khách không tìm thấy đơn',
      'Đọc trượt (10 giây)',
      (s) => s.recent('khong-thay'),
      (v) => (v ? 'bad' : 'ok'),
    ),
    readUtil('cu', 'Kệ cũ bận', 'Tải bảng cũ'),
  ],
  missions: [
    {
      id: 'chep-xong',
      text: 'Kệ mới có đủ 100% đơn cũ và giữ nguyên như vậy 6 giây, trong khi lỗi dưới 2%.',
      hint: 'Chép xong mà đơn mới vẫn chỉ vào kệ cũ thì kệ mới lại thiếu. Và chép một lần cho xong thì kệ cũ bị khoá.',
      hold: 6,
      check: (s, snap) => Boolean(s.p.them) && gap(s) === 0 && snap.err < 0.02 && snap.okRate > 1.5,
      demo: [
        { set: { them: true }, say: 'Dựng kệ mới. Chưa ai dùng, chưa ai bị gì.' },
        { wait: 2 },
        { set: { hai: true }, say: 'Đơn mới vào cả hai kệ.' },
        { wait: 2 },
        { set: { chep: 'tung-mo' }, say: 'Chép từng mớ nhỏ, khách vẫn mua bình thường.' },
      ],
    },
    {
      id: 'doc-ke-moi',
      text: 'Mọi khách đọc từ kệ mới, không ai bị mất đơn, liền 8 giây.',
      hint: 'Chỉ chuyển đọc khi kệ mới báo đủ 100%.',
      hold: 8,
      check: (s, snap) => Boolean(s.p.doc) && s.recent('khong-thay') === 0 && snap.err < 0.02 && snap.okRate > 1.5,
      demo: [
        { set: { them: true } },
        { wait: 1 },
        { set: { hai: true, chep: 'tung-mo' }, say: 'Ghi cả hai và chép dần.' },
        { wait: 15 },
        { set: { doc: true }, say: 'Đủ 100% rồi, giờ mới đọc từ kệ mới.' },
      ],
    },
    {
      id: 'do-ke-cu',
      text: 'Dỡ kệ cũ mà lỗi vẫn dưới 2%, liền 8 giây.',
      hint: 'Bước này không quay lại được. Kiểm cả đọc lẫn ghi đã sang kệ mới.',
      hold: 8,
      check: (s, snap) => Boolean(s.p.bo) && snap.err < 0.02 && snap.okRate > 1.5 && s.t - s.changedAt > 8,
      demo: [
        { set: { them: true } },
        { wait: 1 },
        { set: { hai: true, chep: 'tung-mo' }, say: 'Ghi cả hai và chép dần.' },
        { wait: 15 },
        { set: { doc: true }, say: 'Đọc từ kệ mới, kệ cũ vẫn để đó phòng khi phải lui.' },
        { wait: 8 },
        { set: { bo: true }, say: 'Không còn ai ngó tới kệ cũ, dỡ được rồi.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Dựng thêm trước, dỡ sau',
      tech: 'Expand and contract',
      text: 'Thêm cái mới, chuyển dần, rồi mới xoá cái cũ. Mỗi bước đều lui lại được, trừ bước cuối.',
    },
    { shop: 'Ghi vào cả hai kệ', tech: 'Dual write', text: 'Giữ hai nơi khớp nhau trong lúc chuyển.' },
    { shop: 'Chép dần đơn cũ', tech: 'Backfill', text: 'Điền dữ liệu cũ vào chỗ mới, từng lô nhỏ để không khoá bảng.' },
    {
      shop: 'Người cũ người mới cùng đứng quầy',
      tech: 'Backward compatible',
      text: 'Trong lúc giao, bản mã cũ và mới chạy cùng nhau, nên dữ liệu phải hợp với cả hai.',
    },
    {
      shop: 'Kệ bị khoá khi đang dọn',
      tech: 'Table lock',
      text: 'Một số lệnh đổi bảng chặn mọi truy vấn cho tới khi xong.',
    },
  ],
  tradeoffs: [
    'Năm bước nhỏ mất vài ngày, một bước to mất một đêm. Bước to hỏng thì không lui được.',
    'Chép chậm thì lâu xong nhưng khách không thấy gì. Chép nhanh thì khoá bảng.',
    'Ghi kép có thể lệch nhau nếu một bên lỗi. Cần đối chiếu trước khi chuyển đọc.',
  ],
  myth: {
    wrong: 'Đổi tên một cột chỉ là một câu lệnh, chạy vèo là xong.',
    right: 'Câu lệnh nhanh thật, nhưng ngay giây đó mọi máy đang chạy mã cũ đều hỏi một cột không còn tồn tại.',
  },
  code: {
    lang: 'sql',
    title: 'Năm lần giao, không lần nào dừng máy',
    text: `-- 1. Thêm, cho phép trống nên không khoá lâu
ALTER TABLE don ADD COLUMN ten_khach text;
-- 2. Giao mã: ghi cả ten lẫn ten_khach
-- 3. Chép từng lô, lặp tới khi không còn dòng nào
UPDATE don SET ten_khach = ten
WHERE id IN (SELECT id FROM don WHERE ten_khach IS NULL LIMIT 1000);
-- 4. Giao mã: đọc ten_khach
-- 5. Vài ngày sau, khi không còn ai đọc cột cũ
ALTER TABLE don DROP COLUMN ten;`,
  },
  explain: {
    prompt:
      'Lớp học đổi từ tủ sách cũ sang tủ mới trong khi các bạn vẫn mượn sách mỗi ngày. Bày cách làm cho lớp trưởng.',
    ideas: [
      {
        label: 'Dựng tủ mới bên cạnh, chưa bỏ tủ cũ',
        any: ['ben canh', 'chua bo', 'giu tu cu', 'de tu cu', 'them tu', 'dung tu moi'],
        nudge: 'Tủ cũ có dẹp ngay không?',
      },
      {
        label: 'Chép hoặc chuyển dần',
        any: ['dan dan', 'tung chong', 'tung it', 'chuyen dan', 'moi ngay mot it'],
        nudge: 'Chuyển hết một lần thì các bạn mượn sách kiểu gì?',
      },
      {
        label: 'Đủ rồi mới dùng tủ mới, sau cùng mới bỏ tủ cũ',
        any: ['du roi', 'day du', 'xong het', 'cuoi cung', 'sau cung', 'khi nao du'],
        nudge: 'Lúc nào thì được phép bỏ tủ cũ?',
      },
    ],
    sample:
      'Kê tủ mới bên cạnh, tủ cũ vẫn giữ nguyên cho các bạn mượn. Sách mới mua thì ghi tên ở cả hai tủ, còn sách cũ chuyển dần mỗi ngày một ít. Khi nào đủ hết sách rồi mới bảo cả lớp mượn ở tủ mới, và sau cùng, chắc chắn không ai tìm tủ cũ nữa thì mới dẹp.',
  },
  quiz: [
    {
      q: 'Vì sao không đổi tên cột và giao mã mới trong cùng một lần?',
      options: [
        'Vì SQL cấm',
        'Vì trong lúc giao, máy chạy mã cũ vẫn hỏi tên cột cũ',
        'Vì tên cột mới dài hơn',
        'Vì phải trả thêm tiền',
      ],
      answer: 1,
      why: 'Không có khoảnh khắc nào mọi máy cùng đổi. Sẽ luôn có lúc mã cũ chạy trên dữ liệu mới hoặc ngược lại.',
    },
    {
      q: 'Bắt đầu chép dữ liệu cũ trước khi ghi kép thì sao?',
      options: ['Nhanh hơn', 'Đơn ghi trong lúc chép có thể bị sót ở chỗ mới', 'Không khác gì', 'Tự động ghi kép'],
      answer: 1,
      why: 'Đơn mới tới sau khi lô của nó đã được chép qua thì chỉ nằm ở chỗ cũ. Ghi kép trước để bịt lỗ này.',
    },
    {
      q: 'Bước nào không thể lui lại?',
      options: ['Thêm cột', 'Ghi kép', 'Chuyển đọc', 'Xoá cột cũ'],
      answer: 3,
      why: 'Ba bước đầu chỉ cần đổi mã hoặc cờ là lui được. Xoá rồi thì chỉ còn bản sao lưu.',
    },
  ],
};

export const DELIVERY_B: Lesson[] = [kitchenSwitch, newShelves];
