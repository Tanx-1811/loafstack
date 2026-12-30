import type { NodeDef } from '../sim/types.ts';
import { zipf } from '../sim/rng.ts';
import { dec, readCost, readError, readP95, readQueue, readRate, readShare, readUtil, sec, spread } from './common.ts';
import type { Lesson } from './types.ts';

const perSecond = (v: number) => `${dec(v)} khách/giây`;

export const oneCart: Lesson = {
  id: 'mot-xe',
  track: 'system',
  title: 'Một xe, một người bán',
  topic: 'Máy chủ, thông lượng, độ trễ',
  scale: '10',
  minutes: 4,
  story: [
    'Cô Tư có **một xe bánh mì** đầu ngõ. Mỗi lần cô chỉ làm được một ổ: rạch bánh, phết pa-tê, kẹp chả, gói giấy. Xong ổ này mới tới ổ kế.',
    'Sáng nay ngõ vắng, ai tới cũng có bánh ngay. Hôm sau trường học gần đó khai giảng, và lần đầu tiên có người đứng chờ.',
    'Lạ ở chỗ: cô vẫn làm nhanh như cũ, vậy mà khách **chờ lâu hơn hẳn**. Thời gian chờ không nằm ở tay cô, nó nằm ở hàng người.',
  ],
  question: 'Khách tới nhanh cỡ nào thì hàng bắt đầu dài mãi không dứt?',
  world: (p) => ({
    sources: [
      {
        id: 'ngo',
        x: -8,
        z: 0,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: Number(p.khach),
        spawn: () => ({ to: 'xe' }),
      },
    ],
    nodes: [
      {
        id: 'xe',
        model: 'cart',
        x: 3,
        z: 0,
        shop: 'Xe bánh mì',
        tech: 'Máy chủ',
        about: 'Nơi duy nhất xử lý mọi yêu cầu. Mỗi lúc chỉ phục vụ được một khách, ai tới sau phải xếp hàng.',
        slots: 1,
        service: Number(p.lam),
        queueCap: 40,
        patience: 25,
        cost: 3,
        killable: true,
      },
    ],
    links: [['ngo', 'xe']],
  }),
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách tới',
      tech: 'Lưu lượng (request/giây)',
      min: 0.2,
      max: 4,
      step: 0.1,
      def: 0.5,
      format: perSecond,
    },
    {
      id: 'lam',
      type: 'range',
      shop: 'Thời gian làm một ổ',
      tech: 'Thời gian xử lý (service time)',
      min: 0.3,
      max: 2,
      step: 0.1,
      def: 1,
      format: sec,
    },
  ],
  readouts: [
    readRate,
    readP95(),
    readQueue('xe'),
    readUtil('xe', 'Cô Tư bận tay', 'Mức sử dụng (utilization)'),
    {
      id: 'little',
      shop: 'Khách đang ở tiệm',
      tech: 'Định luật Little: L = λ × W',
      value: (_s, snap) => String(snap.inflight),
      spark: (_s, snap) => snap.inflight,
    },
  ],
  missions: [
    {
      id: 'dai',
      text: 'Làm hàng dài quá 8 người.',
      hint: 'Cô Tư làm một ổ mất 1 giây, nên mỗi giây chỉ xong được một ổ. Cho khách tới nhanh hơn mức đó.',
      check: (s) => s.queue('xe') >= 8,
      demo: [{ set: { khach: 2 }, say: 'Khách tới gấp đôi sức làm: hàng chỉ có dài thêm.' }],
    },
    {
      id: 'nhanh-tay',
      text: 'Giữ từ 1,5 khách/giây trở lên mà hàng không quá 3 người, liền 8 giây.',
      hint: 'Không được giảm khách, vậy chỉ còn cách làm mỗi ổ nhanh hơn.',
      hold: 8,
      check: (s, snap) => s.num('khach') >= 1.5 && s.queue('xe') <= 3 && snap.okRate > 1.1,
      demo: [
        { set: { lam: 0.3, khach: 1.6 }, say: 'Rút thời gian làm còn 0,3 giây: cùng một người mà bán được gấp ba.' },
      ],
    },
    {
      id: 'vung-an-toan',
      text: 'Đưa cô Tư vào vùng bận vừa phải, 55% đến 85%, liền 8 giây.',
      hint: 'Mức bận ≈ khách/giây × thời gian làm một ổ. Thử tích của hai số quanh 0,7.',
      hold: 8,
      check: (s, snap) => {
        const busy = s.num('khach') * s.num('lam');
        return busy >= 0.55 && busy <= 0.85 && snap.okRate > s.num('khach') * 0.6 && s.t - s.changedAt > 4;
      },
      demo: [{ set: { khach: 2.3, lam: 0.3 }, say: '2,3 × 0,3 ≈ 0,7: bận mà vẫn còn chỗ thở.' }],
    },
  ],
  terms: [
    { shop: 'Khách', tech: 'Request', text: 'Một yêu cầu gửi tới hệ thống, như mở một trang hay bấm đặt hàng.' },
    { shop: 'Xe bánh mì', tech: 'Server', text: 'Máy nhận yêu cầu, xử lý rồi trả kết quả.' },
    {
      shop: 'Số ổ bán được mỗi giây',
      tech: 'Throughput',
      text: 'Thông lượng: hệ thống hoàn thành bao nhiêu việc trong một giây.',
    },
    {
      shop: 'Từ lúc tới đến lúc cầm bánh',
      tech: 'Latency',
      text: 'Độ trễ: gồm thời gian đi đường, đứng chờ và được phục vụ.',
    },
    {
      shop: 'Cứ 100 khách thì 95 người chờ ít hơn mức này',
      tech: 'p95',
      text: 'Số trung bình giấu mất người xui. p95 cho biết nhóm chờ lâu đang khổ cỡ nào.',
    },
  ],
  tradeoffs: [
    'Chạy sát 100% thì đỡ phí tiền máy, nhưng chỉ cần đông hơn một chút là hàng dài ra rất nhanh.',
    'Chừa 20–40% công suất trông như lãng phí. Đó là phần để đỡ những lúc khách dồn tới.',
  ],
  myth: {
    wrong: 'Máy mới dùng 95% công suất, vậy là còn dư 5%, ổn.',
    right: 'Khách không tới đều tăm tắp. Gần 100%, mỗi lần dồn khách nhỏ cũng để lại một hàng dài mà máy không kịp gỡ.',
  },
  code: {
    lang: 'text',
    title: 'Tính nhẩm công suất',
    text: `thông lượng tối đa = số người bán / thời gian làm 1 ổ
                   = 1 / 1 giây = 1 ổ mỗi giây

mức bận            = khách mỗi giây × thời gian làm 1 ổ
                   = 0,7 × 1 = 70%

máy chủ thật nhanh hơn, công thức vẫn vậy:
16 luồng / 0,08 giây = 200 yêu cầu mỗi giây`,
  },
  lab: 'capacity',
  explain: {
    prompt: 'Giải thích cho một em lớp 5: vì sao cô Tư làm vẫn nhanh như cũ mà khách lại chờ lâu hơn?',
    ideas: [
      {
        label: 'Mỗi lúc chỉ phục vụ được có hạn',
        any: ['mot nguoi', 'mot o', 'tung nguoi', 'lan luot', 'toi da', 'gioi han', 'chi lam duoc'],
        nudge: 'Cô Tư làm được bao nhiêu ổ một lúc?',
      },
      {
        label: 'Khách tới nhanh hơn tốc độ làm',
        any: ['nhanh hon', 'dong hon', 'nhieu hon', 'khong kip', 'don toi', 'vuot'],
        nudge: 'So sánh tốc độ khách tới với tốc độ làm bánh.',
      },
      {
        label: 'Thời gian chờ nằm ở hàng người',
        any: ['xep hang', 'hang dai', 'hang cho', 'dung cho', 'cho nguoi', 'hang nguoi'],
        nudge: 'Phần thời gian tăng thêm là của việc gì?',
      },
    ],
    sample:
      'Cô Tư mỗi lần chỉ làm được một ổ bánh. Nếu bạn bè tới nhanh hơn tốc độ cô làm thì người tới sau phải đứng xếp hàng. Cô không chậm đi, chỉ là em phải đợi những người đứng trước mua xong đã.',
  },
  quiz: [
    {
      q: 'Một máy chủ xử lý mỗi request mất 50 ms, mỗi lúc một request. Thông lượng tối đa là bao nhiêu?',
      options: ['5 request/giây', '20 request/giây', '50 request/giây', '200 request/giây'],
      answer: 1,
      why: '1 giây có 1000 ms, chia cho 50 ms được 20.',
    },
    {
      q: 'Độ trễ trung bình 80 ms nhưng p95 là 2 giây. Điều này nói lên gì?',
      options: [
        'Hệ thống nhanh, không cần làm gì',
        'Khoảng 1 trong 20 request phải chờ từ 2 giây trở lên',
        'Có 95% request bị lỗi',
        'Máy chủ đang rảnh 95%',
      ],
      answer: 1,
      why: 'p95 là mốc mà 95% request nhanh hơn. 5% còn lại chậm bằng hoặc hơn 2 giây, và số trung bình không cho bạn thấy họ.',
    },
    {
      q: 'Vì sao nên chừa công suất thay vì chạy sát 100%?',
      options: [
        'Để máy đỡ nóng',
        'Vì hệ điều hành cấm dùng hết',
        'Vì khách tới không đều, mỗi đợt dồn sẽ tạo hàng đợi khó gỡ',
        'Vì chạy 100% tốn tiền điện',
      ],
      answer: 2,
      why: 'Hàng đợi sinh ra từ sự không đều. Càng gần 100% càng ít thời gian rảnh để gỡ hàng.',
    },
  ],
};

const MAX_CARTS = 6;

export const moreCarts: Lesson = {
  id: 'them-xe',
  track: 'system',
  title: 'Xe to hơn hay nhiều xe hơn',
  topic: 'Mở rộng dọc, mở rộng ngang, cân bằng tải',
  scale: '1.000',
  minutes: 5,
  story: [
    'Tiếng lành đồn xa, một người bán không xuể. Cô Tư có hai cách.',
    'Cách một: đổi sang **xe to**, thuê thêm người đứng chung. Gọn, nhưng xe càng to càng đắt vô lý, và nếu nó hỏng thì cả tiệm nghỉ.',
    'Cách hai: mở **nhiều xe nhỏ**. Rẻ, hỏng một chiếc còn chiếc khác. Đổi lại phải có người đứng đầu ngõ **chỉ khách sang xe nào**, không thì ai cũng đổ dồn vào xe quen.',
  ],
  question: 'Cùng số tiền, cách nào phục vụ nhiều khách hơn và chịu được một chiếc xe hỏng?',
  world: (p) => {
    const n = Number(p.so);
    const size = Number(p.co);
    const price = { 1: 3, 2: 8, 4: 22 }[size] ?? 3;
    const ids = Array.from({ length: n }, (_, i) => `xe${i + 1}`);
    const carts: NodeDef[] = ids.map((id, i) => ({
      id,
      model: 'cart',
      x: 6 + (n > 3 && i % 2 ? 2.6 : 0),
      z: spread(i, n, n > 3 ? 2 : 3),
      shop: `Xe ${i + 1}`,
      tech: `Máy chủ ${i + 1}`,
      about:
        size === 1
          ? 'Một xe nhỏ, một người bán. Bấm "Cho sập" để xem người điều phối né nó ra sao.'
          : `Xe cỡ ${size} người bán. Mạnh hơn, nhưng đắt hơn nhiều so với ${size} xe nhỏ gộp lại.`,
      slots: size,
      service: p.cham && i === 0 ? 3 : 1.2,
      queueCap: 6,
      patience: 14,
      cost: price,
      killable: true,
    }));
    return {
      sources: [
        {
          id: 'ngo',
          x: -9,
          z: 0,
          shop: 'Đầu ngõ',
          tech: 'Người dùng',
          rate: Number(p.khach),
          spawn: () => ({ to: 'dp' }),
        },
      ],
      nodes: [
        {
          id: 'dp',
          model: 'balancer',
          x: -2,
          z: 0,
          shop: 'Người điều phối',
          tech: 'Bộ cân bằng tải',
          about:
            'Không làm bánh, chỉ chỉ đường. Cứ vài giây lại ngó xem xe nào còn sống để thôi gửi khách tới xe hỏng.',
          slots: Infinity,
          service: 0.08,
          cost: 1,
          run: (e, s) => {
            const alive = ids.filter((id) => s.looksHealthy(id));
            if (!alive.length) return { t: 'fail', code: '503' };
            let to: string;
            if (s.p.cach === 'it-nguoi') to = s.leastLoaded(alive)!;
            else if (s.p.cach === 'ngau-nhien') to = s.pick(alive);
            else {
              s.mem.rr = (s.mem.rr ?? 0) + 1;
              to = alive[s.mem.rr % alive.length]!;
            }
            e.data.cart = to;
            return { t: 'go', to };
          },
        },
        ...carts,
      ],
      links: [['ngo', 'dp'], ...ids.map((id): [string, string] => ['dp', id])],
    };
  },
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách tới',
      tech: 'Lưu lượng',
      min: 0.5,
      max: 6,
      step: 0.1,
      def: 3,
      format: perSecond,
    },
    { id: 'so', type: 'range', shop: 'Số xe', tech: 'Số máy (mở rộng ngang)', min: 1, max: MAX_CARTS, step: 1, def: 1 },
    {
      id: 'co',
      type: 'choice',
      shop: 'Cỡ xe',
      tech: 'Cỡ máy (mở rộng dọc)',
      def: '1',
      options: [
        { v: '1', label: 'Nhỏ, 3 tr' },
        { v: '2', label: 'Vừa, 8 tr' },
        { v: '4', label: 'To, 22 tr' },
      ],
    },
    {
      id: 'cach',
      type: 'choice',
      shop: 'Cách chỉ khách',
      tech: 'Thuật toán cân bằng tải',
      def: 'xoay-vong',
      options: [
        { v: 'xoay-vong', label: 'Xoay vòng' },
        { v: 'it-nguoi', label: 'Xe ít người' },
        { v: 'ngau-nhien', label: 'Ngẫu nhiên' },
      ],
    },
    {
      id: 'cham',
      type: 'toggle',
      shop: 'Xe 1 dùng lò cũ, chậm gấp 2,5 lần',
      tech: 'Một máy bị chậm (noisy node)',
      def: false,
    },
  ],
  readouts: [readRate, readError, readP95(4, 9), readCost(18)],
  missions: [
    {
      id: 'du-suc',
      text: 'Phục vụ 3 khách/giây với lỗi dưới 2%, liền 8 giây.',
      hint: 'Mỗi người bán làm được khoảng 0,83 ổ/giây. Cần ít nhất 4 người bán, cộng thêm phần dự phòng.',
      hold: 8,
      check: (s, snap) => s.num('khach') >= 3 && snap.err < 0.02 && snap.okRate > 2.2 && s.t - s.changedAt > 8,
      demo: [{ set: { khach: 3, so: 2, co: '4' }, say: 'Hai xe to: chạy êm, nhưng nhìn tiền thuê kìa.' }],
    },
    {
      id: 'tiet-kiem',
      text: 'Làm được như trên với tiền thuê không quá 18 triệu.',
      hint: 'Xe to gấp 4 mà giá gấp hơn 7. Thử nhiều xe nhỏ.',
      hold: 8,
      check: (s, snap) =>
        s.num('khach') >= 3 && snap.err < 0.02 && snap.cost <= 18 && snap.okRate > 2.2 && s.t - s.changedAt > 8,
      demo: [{ set: { khach: 3, so: 5, co: '1', cach: 'it-nguoi' }, say: 'Năm xe nhỏ, 16 triệu, cùng lượng khách.' }],
    },
    {
      id: 'chiu-hong',
      text: 'Đánh sập một xe mà lỗi vẫn dưới 5%, liền 8 giây.',
      hint: 'Bấm vào một xe rồi chọn "Cho sập". Những xe còn lại phải đủ sức gánh phần của nó.',
      hold: 8,
      check: (s, snap) =>
        [...s.nodes.keys()].some((id) => id.startsWith('xe') && s.downFor(id) > 6) &&
        snap.err < 0.05 &&
        snap.okRate > 1.5,
      demo: [
        { set: { khach: 3, so: 6, co: '1', cach: 'it-nguoi' }, say: 'Sáu xe: dư một chiếc để phòng.' },
        { wait: 6 },
        { kill: 'xe2', say: 'Xe 2 sập. Vài khách xui trong lúc chưa ai kịp nhận ra, rồi êm lại.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Đổi xe to hơn',
      tech: 'Vertical scaling',
      text: 'Nâng CPU, RAM cho một máy. Dễ làm nhất, nhưng có trần và vẫn là một điểm hỏng duy nhất.',
    },
    {
      shop: 'Mở thêm xe',
      tech: 'Horizontal scaling',
      text: 'Thêm máy giống nhau. Các máy không được giữ riêng dữ liệu khách, nếu không khách đổi xe là mất đơn.',
    },
    { shop: 'Người điều phối', tech: 'Load balancer', text: 'Nhận mọi yêu cầu rồi chia cho các máy phía sau.' },
    {
      shop: 'Ngó xem xe còn bán không',
      tech: 'Health check',
      text: 'Hỏi thăm định kỳ; máy không trả lời sẽ bị gạch khỏi danh sách.',
    },
  ],
  tradeoffs: [
    'Một máy to: đơn giản, không phải lo đồng bộ. Hỏng là nghỉ hết.',
    'Nhiều máy nhỏ: rẻ và bền hơn, nhưng phải có người chia khách và máy phải "không nhớ khách" (stateless).',
    'Chia xoay vòng rất dễ hiểu, nhưng sẽ đẩy khách đều vào cả chiếc xe đang chậm.',
  ],
  myth: {
    wrong: 'Có bộ cân bằng tải rồi thì không còn điểm hỏng duy nhất.',
    right:
      'Bản thân nó cũng có thể hỏng. Ngoài đời người ta chạy ít nhất hai bộ, hoặc dùng dịch vụ đã lo sẵn chuyện đó.',
  },
  code: {
    lang: 'nginx',
    title: 'Người điều phối bằng Nginx',
    text: `upstream xe_banh_mi {
  least_conn;                 # gửi tới xe đang ít người
  server 10.0.0.1 max_fails=2 fail_timeout=5s;
  server 10.0.0.2 max_fails=2 fail_timeout=5s;
}
server {
  location / { proxy_pass http://xe_banh_mi; }
}`,
  },
  explain: {
    prompt: 'Bạn thân đang mở quán. Hãy khuyên họ nên mua một xe thật to hay nhiều xe nhỏ, và vì sao.',
    ideas: [
      {
        label: 'Xe to đắt và có giới hạn',
        any: ['dat', 'ton tien', 'gia', 'gioi han', 'tran'],
        nudge: 'Giá của xe to gấp 4 so với bốn xe nhỏ thế nào?',
      },
      {
        label: 'Hỏng một xe vẫn còn xe khác',
        any: ['hong', 'sap', 'chet', 'con xe khac', 'van ban', 'du phong'],
        nudge: 'Chuyện gì xảy ra khi một chiếc hỏng?',
      },
      {
        label: 'Cần người chia khách',
        any: ['chia', 'dieu phoi', 'chi duong', 'phan', 'huong dan'],
        nudge: 'Ai quyết định khách sang xe nào?',
      },
    ],
    sample:
      'Xe to gấp bốn có khi giá gấp bảy, mà nó hỏng là cả quán nghỉ. Mua nhiều xe nhỏ rẻ hơn, một chiếc hỏng thì mấy chiếc kia vẫn bán. Chỉ cần thêm một người đứng đầu ngõ chia khách cho đều, và người đó phải để ý xe nào hỏng để đừng chỉ khách sang.',
  },
  quiz: [
    {
      q: 'Một máy trong nhóm bị chậm nhưng chưa chết. Thuật toán nào né nó tốt nhất?',
      options: ['Xoay vòng', 'Gửi tới máy đang ít kết nối nhất', 'Ngẫu nhiên', 'Luôn gửi máy đầu tiên'],
      answer: 1,
      why: 'Máy chậm giữ khách lâu hơn nên số kết nối cao, và cách chia "ít nhất" sẽ tự nhiên gửi ít khách hơn tới nó.',
    },
    {
      q: 'Điều kiện nào giúp mở rộng ngang dễ dàng?',
      options: [
        'Mỗi máy lưu phiên đăng nhập riêng trong RAM',
        'Máy chủ không giữ trạng thái riêng của khách',
        'Mọi máy phải cùng một nhà sản xuất',
        'Chỉ dùng một cơ sở dữ liệu trên mỗi máy',
      ],
      answer: 1,
      why: 'Nếu phiên nằm trong RAM của một máy thì khách bị chuyển sang máy khác sẽ bị đăng xuất. Để trạng thái ở nơi chung thì máy nào cũng phục vụ được.',
    },
    {
      q: 'Ngay sau khi một máy sập vẫn có vài yêu cầu bị lỗi, dù đã có cân bằng tải. Vì sao?',
      options: [
        'Vì cân bằng tải bị hỏng theo',
        'Vì phải chờ tới lần kiểm tra sức khoẻ kế tiếp mới biết máy đã chết',
        'Vì khách bấm nhầm',
        'Vì thiếu bộ nhớ đệm',
      ],
      answer: 1,
      why: 'Khoảng giữa hai lần kiểm tra là lúc bộ cân bằng tải còn tin máy đó sống. Kiểm tra dày hơn thì khoảng này ngắn lại.',
    },
  ],
};

const MENU = 30;

interface CacheItem {
  version: number;
  at: number;
}

export const warmer: Lesson = {
  id: 'tu-giu-nong',
  track: 'system',
  title: 'Tủ giữ nóng',
  topic: 'Cache, TTL, dữ liệu cũ',
  scale: '10.000',
  minutes: 6,
  story: [
    'Giờ có nhiều xe, nhưng xe nào cũng chạy về **một căn bếp** để lấy nhân. Bếp chậm, cả phố chờ theo.',
    'Cô Tư để ý: trong 30 món, cả ngày người ta gọi đi gọi lại **vài món quen**. Vậy sao không làm sẵn vài phần, để trong tủ giữ nóng ngay cạnh xe?',
    'Khách gọi món có trong tủ là lấy liền. Món lạ mới phải chạy vào bếp. Nhưng tủ có hai cái khó: **chỗ có hạn**, và bếp vừa đổi công thức thì đồ trong tủ thành **đồ cũ**.',
  ],
  question: 'Để đồ trong tủ bao lâu thì vừa nhanh vừa không bán nhầm đồ cũ?',
  world: (p) => ({
    sources: [
      {
        id: 'ngo',
        x: -9,
        z: 0,
        shop: 'Đầu ngõ',
        tech: 'Người dùng',
        rate: Number(p.khach),
        spawn: (s) => ({ to: 'xe', data: { mon: zipf(s.rng, MENU) } }),
      },
    ],
    nodes: [
      {
        id: 'xe',
        model: 'cart',
        x: -1.5,
        z: 0,
        shop: 'Xe bánh mì',
        tech: 'Máy chủ ứng dụng',
        about: 'Hỏi tủ giữ nóng trước. Tủ không có mới chạy vào bếp, rồi cất một phần vào tủ cho người sau.',
        slots: 8,
        service: 0.15,
        queueCap: 14,
        patience: 14,
        cost: 6,
        run: (e, s) => {
          e.data.phase = s.p.tu ? 'tu' : 'bep';
          return { t: 'call', to: s.p.tu ? 'tu' : 'bep' };
        },
        resume: (e, s, result) => {
          if (result !== 'ok' && e.data.phase === 'bep') return { t: 'fail', code: '502' };
          if (e.data.phase === 'tu' && !e.data.hit) {
            e.data.phase = 'bep';
            return { t: 'call', to: 'bep' };
          }
          if (e.data.phase === 'bep' && s.p.tu && s.num('cho') > 0) {
            const cache: Map<number, CacheItem> = (s.mem.cache ??= new Map());
            cache.delete(e.data.mon);
            cache.set(e.data.mon, { version: e.data.version, at: s.t });
            while (cache.size > s.num('cho')) cache.delete(cache.keys().next().value!);
          }
          return { t: 'ok' };
        },
      },
      ...(p.tu
        ? [
            {
              id: 'tu',
              model: 'cabinet' as const,
              x: 3.6,
              z: -3.4,
              shop: 'Tủ giữ nóng',
              tech: 'Cache (Redis)',
              about: 'Giữ sẵn các món hay gọi. Đầy thì bỏ món lâu nhất chưa ai đụng tới (LRU).',
              slots: Infinity,
              service: 0.05,
              cost: 2,
              run: (e, s) => {
                const cache: Map<number, CacheItem> = (s.mem.cache ??= new Map());
                while (cache.size > s.num('cho')) cache.delete(cache.keys().next().value!);
                const item = cache.get(e.data.mon);
                const fresh = item && s.t - item.at < s.num('han');
                e.data.hit = Boolean(fresh);
                if (item && !fresh) cache.delete(e.data.mon);
                if (item && fresh) {
                  cache.delete(e.data.mon);
                  cache.set(e.data.mon, item);
                  const now = (s.mem.versions ??= {})[e.data.mon] ?? 0;
                  s.mark(item.version === now ? 'tuoi' : 'cu');
                }
                s.mark(fresh ? 'trung' : 'truot');
                return { t: 'ok' };
              },
            } satisfies NodeDef,
          ]
        : []),
      {
        id: 'bep',
        model: 'warehouse',
        x: 6.5,
        z: 1.2,
        shop: 'Bếp chính',
        tech: 'Cơ sở dữ liệu',
        about: 'Có đủ mọi món và luôn đúng nhất, nhưng chậm. Đây là chỗ nghẽn khi không có tủ.',
        slots: 2,
        service: 0.9,
        queueCap: 14,
        cost: 9,
        run: (e, s) => {
          e.data.version = (s.mem.versions ??= {})[e.data.mon] ?? 0;
          return { t: 'ok' };
        },
      },
    ],
    links: [['ngo', 'xe'], ...(p.tu ? [['xe', 'tu'] as [string, string]] : []), ['xe', 'bep']],
    tick: (s, dt) => {
      s.mem.nextChange = (s.mem.nextChange ?? 3) - dt;
      if (s.mem.nextChange <= 0) {
        s.mem.nextChange = 2.4;
        const mon = Math.floor(s.rng() * 12);
        const versions = (s.mem.versions ??= {});
        versions[mon] = (versions[mon] ?? 0) + 1;
        if (s.p.xoa) (s.mem.cache as Map<number, CacheItem> | undefined)?.delete(mon);
      }
    },
  }),
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách tới',
      tech: 'Lưu lượng đọc',
      min: 1,
      max: 6,
      step: 0.5,
      def: 4,
      format: perSecond,
    },
    { id: 'tu', type: 'toggle', shop: 'Đặt tủ giữ nóng', tech: 'Bật cache', def: false },
    {
      id: 'cho',
      type: 'range',
      shop: 'Số món tủ chứa được',
      tech: 'Dung lượng cache',
      min: 1,
      max: 24,
      step: 1,
      def: 4,
      format: (v) => `${v}/${MENU} món`,
    },
    {
      id: 'han',
      type: 'range',
      shop: 'Để tối đa bao lâu',
      tech: 'TTL',
      min: 2,
      max: 40,
      step: 1,
      def: 6,
      format: (v) => `${v} giây`,
    },
    {
      id: 'xoa',
      type: 'toggle',
      shop: 'Bếp đổi món thì bỏ phần cũ trong tủ',
      tech: 'Xoá cache khi dữ liệu đổi (invalidation)',
      def: false,
    },
  ],
  readouts: [
    readP95(3.5, 9),
    readError,
    readShare(
      'hit',
      'Có sẵn trong tủ',
      'Tỉ lệ trúng cache',
      (s) => s.ratio('trung', 'truot'),
      (v) => (v > 0.6 ? 'ok' : 'warn'),
    ),
    readUtil('bep', 'Bếp bận', 'Tải cơ sở dữ liệu'),
    readShare(
      'cu',
      'Bán nhầm đồ cũ',
      'Dữ liệu cũ (stale)',
      (s) => s.ratio('cu', 'tuoi', 30),
      (v) => (v < 0.03 ? 'ok' : v < 0.1 ? 'warn' : 'bad'),
    ),
  ],
  missions: [
    {
      id: 'trung-60',
      text: 'Đưa tỉ lệ có sẵn trong tủ lên trên 60%, liền 6 giây.',
      hint: 'Bật tủ, rồi tăng số món chứa được. Khách gọi 30 món nhưng phần lớn dồn vào khoảng một chục món đầu.',
      hold: 6,
      check: (s) => Boolean(s.p.tu) && s.ratio('trung', 'truot') > 0.6 && s.recent('trung') > 12,
      demo: [{ set: { tu: true, cho: 16, han: 30 }, say: 'Tủ chứa 16 món, để tới 30 giây.' }],
    },
    {
      id: 'cuu-bep',
      text: 'Có ít nhất 4 khách/giây mà bếp chỉ bận dưới 60%, liền 8 giây.',
      hint: 'Mỗi lần trượt tủ là một lần chạy vào bếp. Giảm trượt bằng tủ lớn hơn và để lâu hơn.',
      hold: 8,
      check: (s, snap) => s.num('khach') >= 4 && s.util('bep') < 0.6 && snap.okRate > 3 && s.t - s.changedAt > 6,
      demo: [
        {
          set: { tu: true, cho: 24, han: 40, khach: 4 },
          say: 'Bếp thảnh thơi hẳn, vì đa số khách không còn chạm tới nó.',
        },
      ],
    },
    {
      id: 'khong-cu',
      text: 'Trúng tủ trên 60% mà đồ cũ dưới 3%, liền 10 giây.',
      hint: 'Để ít thời gian thì ít đồ cũ nhưng trượt nhiều. Có một công tắc giúp bạn khỏi phải chọn.',
      hold: 10,
      check: (s) =>
        Boolean(s.p.tu) &&
        s.ratio('trung', 'truot') > 0.6 &&
        s.ratio('cu', 'tuoi', 10) < 0.03 &&
        s.recent('trung') > 12 &&
        s.t - s.changedAt > 10,
      demo: [
        { set: { tu: true, cho: 24, han: 40, xoa: true, khach: 4 }, say: 'Bếp đổi món là báo tủ bỏ phần cũ ngay.' },
      ],
    },
  ],
  terms: [
    { shop: 'Tủ giữ nóng', tech: 'Cache', text: 'Bản sao đặt gần, lấy nhanh. Mất cũng không sao vì bản gốc vẫn còn.' },
    {
      shop: 'Món có sẵn / phải vào bếp',
      tech: 'Cache hit / miss',
      text: 'Trúng hay trượt. Tỉ lệ trúng quyết định cache có đáng tiền hay không.',
    },
    { shop: 'Hạn để trong tủ', tech: 'TTL', text: 'Time to live: sau bao lâu thì bản sao bị coi là hết hạn.' },
    { shop: 'Bỏ món lâu không ai gọi', tech: 'LRU', text: 'Hết chỗ thì bỏ thứ lâu nhất chưa được dùng.' },
    {
      shop: 'Bếp báo tủ bỏ đồ cũ',
      tech: 'Cache invalidation',
      text: 'Xoá bản sao ngay khi bản gốc đổi. Nghe dễ, làm đúng ở mọi chỗ mới khó.',
    },
  ],
  tradeoffs: [
    'TTL dài: nhanh và nhẹ bếp, nhưng khách có thể nhận dữ liệu cũ lâu hơn.',
    'TTL ngắn: luôn mới, nhưng bếp lại phải làm nhiều.',
    'Xoá cache khi dữ liệu đổi giải quyết cả hai, đổi lại mọi chỗ ghi dữ liệu đều phải nhớ báo cho cache.',
  ],
  myth: {
    wrong: 'Cứ thêm cache là hệ thống nhanh lên.',
    right:
      'Cache chỉ có ích khi người ta hỏi đi hỏi lại cùng một thứ. Dữ liệu ai cũng khác ai thì tỉ lệ trúng gần 0, còn thêm một chỗ để sai.',
  },
  code: {
    lang: 'ts',
    title: 'Kiểu cache-aside: hỏi tủ trước, trượt mới vào bếp',
    text: `async function layMon(id: string) {
  const coSan = await redis.get(\`mon:\${id}\`);
  if (coSan) return JSON.parse(coSan);          // trúng

  const mon = await db.mon.findUnique({ where: { id } });
  await redis.set(\`mon:\${id}\`, JSON.stringify(mon), 'EX', 30);
  return mon;                                    // trượt, cất cho người sau
}

async function doiGia(id: string, gia: number) {
  await db.mon.update({ where: { id }, data: { gia } });
  await redis.del(\`mon:\${id}\`);                  // bỏ phần cũ
}`,
  },
  explain: {
    prompt: 'Giải thích tủ giữ nóng cho bà ngoại: nó giúp gì, và khi nào nó gây rắc rối?',
    ideas: [
      {
        label: 'Để sẵn món hay gọi',
        any: ['lam san', 'de san', 'co san', 'hay goi', 'mon quen', 'pho bien'],
        nudge: 'Trong tủ có gì, và vì sao lại là những món đó?',
      },
      {
        label: 'Khỏi chạy vào bếp',
        any: ['khoi', 'khong can', 'bep', 'do phai', 'nhanh'],
        nudge: 'Có tủ thì ai đỡ việc?',
      },
      {
        label: 'Có thể bán nhầm đồ cũ',
        any: ['cu', 'nguoi', 'het han', 'thiu', 'doi cong thuc', 'doi gia', 'lau qua'],
        nudge: 'Điều gì xảy ra khi bếp đổi món mà tủ chưa biết?',
      },
      {
        label: 'Tủ có hạn chỗ',
        any: ['cho', 'day', 'nho', 'chua duoc', 'gioi han'],
        nudge: 'Vì sao không cất hết mọi món vào tủ?',
      },
    ],
    sample:
      'Món nào khách hay gọi thì cô làm sẵn vài phần để trong tủ cho nóng, khách hỏi là đưa liền, khỏi chạy vào bếp. Tủ nhỏ nên chỉ chứa được món quen. Mà để lâu quá, trong bếp đổi công thức rồi thì phần trong tủ thành đồ cũ, nên phải có hạn để hoặc bếp phải báo bỏ đi.',
  },
  quiz: [
    {
      q: 'Dữ liệu nào hợp để cache nhất?',
      options: [
        'Số dư tài khoản ngay trước khi trừ tiền',
        'Danh sách món bán chạy, ai cũng xem, vài phút mới đổi',
        'Mã OTP dùng một lần',
        'Kết quả tìm kiếm mà mỗi người gõ một kiểu khác nhau',
      ],
      answer: 1,
      why: 'Được đọc lại nhiều, ít đổi, và cũ vài giây cũng không hại ai: đủ ba điều kiện tốt cho cache.',
    },
    {
      q: 'Đúng lúc đông nhất, một món rất hot hết hạn trong cache và hàng nghìn yêu cầu cùng đổ vào cơ sở dữ liệu. Cách xử lý hợp lý?',
      options: [
        'Tắt cache đi',
        'Chỉ cho một yêu cầu đi lấy dữ liệu mới, số còn lại chờ hoặc dùng tạm bản cũ',
        'Giảm TTL xuống 1 giây',
        'Khởi động lại cơ sở dữ liệu',
      ],
      answer: 1,
      why: 'Hiện tượng này gọi là cache stampede. Khoá để một người đi lấy, hoặc làm mới trước hạn, giúp cơ sở dữ liệu không bị dồn.',
    },
    {
      q: 'Đổi giá trong cơ sở dữ liệu rồi mà khách vẫn thấy giá cũ thêm 10 phút. Khả năng cao nhất là gì?',
      options: ['Bộ cân bằng tải sai', 'Cache còn giữ bản cũ tới khi hết TTL', 'Mạng khách yếu', 'Máy chủ hết RAM'],
      answer: 1,
      why: 'Bản sao chưa hết hạn nên vẫn được dùng. Muốn đổi ngay thì xoá cache lúc cập nhật.',
    },
  ],
};

export const spareStores: Lesson = {
  id: 'kho-phu',
  track: 'system',
  title: 'Kho chính, kho phụ',
  topic: 'Bản sao đọc, độ trễ sao chép, chuyển đổi dự phòng',
  scale: '100.000',
  minutes: 6,
  story: [
    'Sổ đơn hàng nằm hết trong **kho chính**. Người ghi thì ít, người vào **xem** thì đông: "đơn tôi tới đâu rồi?", "hôm qua tôi mua gì?".',
    'Cô Tư cho chép sổ sang vài **kho phụ**. Ghi thì vẫn chỉ ghi ở kho chính, còn xem thì xem ở kho nào cũng được.',
    'Nhưng chép sổ mất một lúc. Có người vừa đặt xong, quay sang kho phụ hỏi, được trả lời: **"Tôi không thấy đơn nào của anh cả."**',
  ],
  question: 'Làm sao để khách không bị hụt hẫng, và nếu kho chính cháy thì sao?',
  world: (p) => {
    const n = Number(p.phu);
    const ids = Array.from({ length: n }, (_, i) => `phu${i + 1}`);
    const all = ['chinh', ...ids];
    const about = 'Bản chép của kho chính, chỉ để đọc. Luôn chậm hơn kho chính một chút.';
    return {
      sources: [
        {
          id: 'ngo',
          x: -9,
          z: 0,
          shop: 'Đầu ngõ',
          tech: 'Người dùng',
          rate: Number(p.khach),
          spawn: (s) => {
            const write = s.chance(s.num('ghi') / 100);
            return { to: 'xe', kind: write ? 'ghi' : 'doc', data: { key: Math.floor(s.rng() * 14) } };
          },
        },
      ],
      nodes: [
        {
          id: 'xe',
          model: 'cart',
          x: -2,
          z: 0,
          shop: 'Quầy đơn hàng',
          tech: 'Máy chủ ứng dụng',
          about: 'Đơn mới thì gửi kho chính. Người hỏi thăm đơn thì gửi kho phụ nào đang rảnh.',
          slots: 24,
          service: 0.12,
          queueCap: 16,
          patience: 12,
          cost: 6,
          run: (e, s) => {
            const leader = s.mem.leader ?? 'chinh';
            const ready = s.world.nodes.map((d) => d.id).filter((id) => id !== 'xe');
            const replicas = ready.filter((id) => id !== leader && s.looksHealthy(id));
            const wroteAt = (s.mem.writes ??= {})[e.data.key] ?? -99;
            const recentWriter = s.p.minh && s.t - wroteAt < s.num('tre') + 0.5;
            const target =
              e.kind === 'ghi' || !replicas.length || recentWriter ? leader : (s.leastLoaded(replicas) ?? leader);
            e.data.askedAt = s.t;
            return { t: 'call', to: target };
          },
        },
        ...all.map((id, i): NodeDef => ({
          id,
          model: i === 0 ? 'warehouse' : 'annex',
          x: i === 0 ? 5 : 7.5,
          z: i === 0 ? -3 : spread(i - 1, n, 2.7, 1.6),
          shop: i === 0 ? 'Kho chính' : `Kho phụ ${i}`,
          tech: i === 0 ? 'Primary' : `Replica ${i}`,
          about: i === 0 ? 'Nơi duy nhất được ghi. Ghi xong sẽ gửi bản chép sang các kho phụ.' : about,
          slots: 2,
          service: 0.5,
          queueCap: 10,
          cost: i === 0 ? 10 : 7,
          killable: true,
          run: (e, s) => {
            const writes = (s.mem.writes ??= {});
            const leader = s.mem.leader ?? 'chinh';
            if (e.kind === 'ghi') {
              if (id !== leader) return { t: 'fail', code: '500' };
              writes[e.data.key] = s.t;
              for (const other of all)
                if (other !== id && !s.isDown(other)) s.spawn(id, { to: other, look: 'sync', kind: 'chep', job: true });
            } else {
              const wroteAt = writes[e.data.key] ?? -99;
              // An order placed after the question was asked is not a stale answer.
              const missed = id !== leader && wroteAt <= e.data.askedAt && s.t - wroteAt < s.num('tre');
              s.mark(missed ? 'hut' : 'dung');
            }
            return { t: 'ok' };
          },
          enter: (e) => (e.kind === 'chep' ? { t: 'ok' } : undefined),
        })),
      ],
      links: [
        ['ngo', 'xe'],
        ...all.map((id): [string, string] => ['xe', id]),
        ...ids.map((id): [string, string] => ['chinh', id]),
      ],
      tick: (s) => {
        const leader = s.mem.leader ?? 'chinh';
        if (!s.runtime.has(leader)) s.mem.leader = 'chinh';
        if (s.p.len && s.downFor(leader) > 3) {
          const heir = all.find((id) => id !== leader && !s.isDown(id));
          if (heir) s.mem.leader = heir;
        }
      },
    };
  },
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Khách tới',
      tech: 'Lưu lượng',
      min: 1,
      max: 8,
      step: 0.5,
      def: 6,
      format: perSecond,
    },
    {
      id: 'ghi',
      type: 'range',
      shop: 'Phần khách đặt đơn mới',
      tech: 'Tỉ lệ ghi',
      min: 0,
      max: 60,
      step: 5,
      def: 15,
      format: (v) => `${v}%`,
    },
    { id: 'phu', type: 'range', shop: 'Số kho phụ', tech: 'Số bản sao đọc', min: 0, max: 4, step: 1, def: 0 },
    {
      id: 'tre',
      type: 'range',
      shop: 'Chép sổ mất',
      tech: 'Độ trễ sao chép (lag)',
      min: 0,
      max: 6,
      step: 0.5,
      def: 3,
      format: (v) => `${dec(v)} giây`,
    },
    {
      id: 'minh',
      type: 'toggle',
      shop: 'Ai vừa đặt thì cho xem ở kho chính',
      tech: 'Đọc lại được điều mình vừa ghi (read-your-writes)',
      def: false,
    },
    {
      id: 'len',
      type: 'toggle',
      shop: 'Kho chính cháy thì đưa kho phụ lên thay',
      tech: 'Tự chuyển đổi dự phòng (failover)',
      def: false,
    },
  ],
  readouts: [
    readError,
    readP95(3.5, 9),
    readUtil('chinh', 'Kho chính bận', 'Tải primary'),
    readShare(
      'hut',
      'Khách hỏi không thấy đơn',
      'Đọc phải dữ liệu cũ',
      (s) => s.ratio('hut', 'dung', 20),
      (v) => (v < 0.02 ? 'ok' : 'warn'),
    ),
  ],
  missions: [
    {
      id: 'chia-doc',
      text: 'Phục vụ 6 khách/giây với lỗi dưới 2%, liền 8 giây.',
      hint: 'Một kho làm được 4 việc mỗi giây. Phần lớn khách chỉ xem, hãy đưa họ sang kho phụ.',
      hold: 8,
      check: (s, snap) => s.num('khach') >= 6 && snap.err < 0.02 && snap.okRate > 4.5 && s.t - s.changedAt > 8,
      demo: [{ set: { khach: 6, phu: 2 }, say: 'Hai kho phụ gánh hết phần xem.' }],
    },
    {
      id: 'khong-hut',
      text: 'Chép sổ vẫn mất từ 2 giây trở lên mà không ai bị hụt đơn, liền 10 giây.',
      hint: 'Không cần chép nhanh hơn. Chỉ cần nhớ ai vừa mới đặt.',
      hold: 10,
      check: (s, snap) =>
        s.num('phu') >= 1 &&
        s.num('tre') >= 2 &&
        s.num('ghi') >= 10 &&
        snap.okRate > 3 &&
        s.recent('hut') === 0 &&
        s.t - s.changedAt > 10,
      demo: [{ set: { khach: 6, phu: 3, tre: 3, minh: true }, say: 'Người vừa đặt được xem thẳng ở kho chính.' }],
    },
    {
      id: 'chay-kho',
      text: 'Cho kho chính sập mà lỗi vẫn dưới 5%, liền 8 giây.',
      hint: 'Bật công tắc đưa kho phụ lên thay, và chắc là các kho còn lại đủ sức.',
      hold: 8,
      check: (s, snap) => s.downFor('chinh') > 8 && snap.err < 0.05 && snap.okRate > 4 && s.num('ghi') >= 10,
      demo: [
        { set: { khach: 6, phu: 4, len: true }, say: 'Bốn kho phụ, có người trực thay.' },
        { wait: 5 },
        { kill: 'chinh', say: 'Kho chính sập. Ba giây sau, kho phụ 1 lên thay.' },
      ],
    },
  ],
  terms: [
    {
      shop: 'Kho chính',
      tech: 'Primary / Leader',
      text: 'Nơi duy nhất nhận ghi, nên mọi người thống nhất được thứ tự.',
    },
    {
      shop: 'Kho phụ',
      tech: 'Read replica',
      text: 'Bản sao chỉ để đọc. Thêm bao nhiêu cũng không làm việc ghi nhanh lên.',
    },
    { shop: 'Thời gian chép sổ', tech: 'Replication lag', text: 'Khoảng bản sao tụt lại so với bản chính.' },
    {
      shop: 'Rồi sổ nào cũng giống nhau',
      tech: 'Eventual consistency',
      text: 'Tạm thời có thể lệch, nhưng nếu ngừng ghi thì cuối cùng mọi bản sẽ khớp.',
    },
    { shop: 'Đưa kho phụ lên thay', tech: 'Failover', text: 'Chọn một bản sao làm kho chính mới khi kho chính chết.' },
  ],
  tradeoffs: [
    'Chép không đồng bộ: ghi nhanh, nhưng kho chính cháy đúng lúc chưa chép kịp thì mất vài đơn cuối.',
    'Chép đồng bộ: không mất đơn, nhưng mỗi lần ghi phải chờ kho phụ gật đầu.',
    'Kho phụ chỉ giúp việc đọc. Ghi mà quá tải thì phải chia kho (bài sau).',
  ],
  myth: {
    wrong: 'Có bản sao rồi thì không cần sao lưu (backup).',
    right:
      'Xoá nhầm một bảng ở kho chính thì bản sao cũng xoá theo trong tích tắc. Sao lưu là ảnh chụp quá khứ, bản sao thì không.',
  },
  code: {
    lang: 'ts',
    title: 'Chọn kho theo loại việc',
    text: `const vuaGhi = new Map<string, number>();   // userId -> thời điểm

function chonKho(userId: string, viec: 'doc' | 'ghi') {
  if (viec === 'ghi') {
    vuaGhi.set(userId, Date.now());
    return khoChinh;
  }
  // vừa ghi trong 5 giây: đọc ở kho chính cho chắc
  const moi = Date.now() - (vuaGhi.get(userId) ?? 0) < 5_000;
  return moi ? khoChinh : khoPhuRanhNhat();
}`,
  },
  explain: {
    prompt: 'Một khách vừa đặt bánh, hỏi lại thì được bảo "không có đơn". Giải thích cho họ chuyện gì đã xảy ra.',
    ideas: [
      {
        label: 'Có một sổ chính và nhiều bản chép',
        any: ['ban chep', 'kho phu', 'chep', 'ban sao', 'so chinh', 'kho chinh'],
        nudge: 'Có mấy cuốn sổ?',
      },
      {
        label: 'Chép mất thời gian',
        any: ['chua kip', 'mat thoi gian', 'cham', 'tre', 'mot luc', 'doi mot chut'],
        nudge: 'Vì sao bản chép lại thiếu đơn?',
      },
      {
        label: 'Cách tránh: xem sổ chính khi vừa đặt',
        any: ['xem so chinh', 'kho chinh', 'vua dat', 'hoi kho chinh', 'doc o'],
        nudge: 'Làm sao để người vừa đặt không gặp cảnh này?',
      },
    ],
    sample:
      'Đơn của anh nằm trong sổ chính rồi. Người vừa trả lời anh lại đang cầm bản chép, mà bản chép chưa kịp cập nhật. Lần sau ai vừa đặt xong thì em sẽ mở sổ chính ra xem, còn người khác xem bản chép cho nhanh.',
  },
  quiz: [
    {
      q: 'Hệ thống đang quá tải vì ghi. Thêm bản sao đọc có giúp không?',
      options: [
        'Có, càng nhiều bản sao ghi càng nhanh',
        'Không nhiều, vì mọi lần ghi vẫn phải qua kho chính',
        'Có, nếu bản sao đặt ở nước ngoài',
        'Không, vì bản sao làm mất dữ liệu',
      ],
      answer: 1,
      why: 'Bản sao chỉ chia được phần đọc. Mỗi bản sao thậm chí còn phải áp dụng lại toàn bộ các lần ghi.',
    },
    {
      q: '"Read-your-writes" bảo đảm điều gì?',
      options: [
        'Mọi người thấy cùng dữ liệu ở mọi thời điểm',
        'Bạn luôn thấy được thay đổi do chính bạn vừa tạo',
        'Dữ liệu không bao giờ bị mất',
        'Đọc nhanh hơn ghi',
      ],
      answer: 1,
      why: 'Nó yếu hơn nhất quán mạnh nhưng đủ để người dùng không thấy đơn của mình "biến mất".',
    },
    {
      q: 'Vì sao không đưa kho phụ lên thay ngay khi kho chính im lặng 100 ms?',
      options: [
        'Vì luật không cho',
        'Vì có thể kho chính chỉ chậm mạng, và ta sẽ có hai kho chính cùng nhận ghi',
        'Vì kho phụ không có dữ liệu',
        'Vì đổi kho tốn tiền',
      ],
      answer: 1,
      why: 'Hai nơi cùng tưởng mình là chính gọi là split-brain, dữ liệu rẽ hai nhánh và rất khó gộp lại.',
    },
  ],
};

const DISTRICTS = 12;
const HOT_SHARE = 0.38;

export const districtStores: Lesson = {
  id: 'chia-kho',
  track: 'system',
  title: 'Chia kho theo quận',
  topic: 'Sharding, khoá phân mảnh, điểm nóng',
  scale: '1 triệu',
  minutes: 6,
  story: [
    'Bây giờ người **đặt** cũng đông, mà mọi đơn đều ghi vào một cuốn sổ. Kho phụ không giúp được gì, vì ghi thì chỉ có một chỗ.',
    'Cô Tư xé sổ thành nhiều phần, mỗi kho giữ một phần. Ý đầu tiên nghe rất hợp lý: **chia theo quận**.',
    'Tuần đầu êm đẹp. Rồi Quận 1 mở phố đi bộ, và kho giữ Quận 1 ngập đơn trong khi mấy kho kia ngồi chơi.',
  ],
  question: 'Chia theo cái gì để kho nào cũng bận như nhau?',
  world: (p) => {
    const n = Number(p.kho);
    const ids = Array.from({ length: n }, (_, i) => `kho${i + 1}`);
    return {
      sources: [
        {
          id: 'ngo',
          x: -9,
          z: 0,
          shop: 'Đầu ngõ',
          tech: 'Người dùng',
          rate: Number(p.khach),
          spawn: (s) => {
            const quan = s.chance(HOT_SHARE) ? 0 : 1 + Math.floor(s.rng() * (DISTRICTS - 1));
            const report = s.chance(0.1);
            return { to: 'xe', kind: report ? 'bao-cao' : 'don', data: { quan, ma: Math.floor(s.rng() * 1e6) } };
          },
        },
      ],
      nodes: [
        {
          id: 'xe',
          model: 'cart',
          x: -2,
          z: 0,
          shop: 'Quầy ghi đơn',
          tech: 'Máy chủ ứng dụng',
          about: 'Nhìn khoá của đơn (quận hoặc mã đơn) để biết phải ghi vào kho nào.',
          slots: 24,
          service: 0.1,
          queueCap: 20,
          patience: 12,
          cost: 6,
          run: (e, s) => {
            const byDistrict = Math.floor((e.data.quan * n) / DISTRICTS);
            if (e.kind === 'bao-cao') {
              const to = s.p.khoa === 'quan' ? ids[byDistrict]! : ids;
              s.mark('hoi-kho', Array.isArray(to) ? to.length : 1);
              return { t: 'call', to };
            }
            // Multiplying by a large odd number scatters neighbouring order codes.
            const byHash = Math.floor((Math.imul(e.data.ma, 2654435761) >>> 0) % n);
            return { t: 'call', to: ids[s.p.khoa === 'quan' ? byDistrict : byHash]! };
          },
        },
        ...ids.map((id, i): NodeDef => {
          const from = Math.ceil((i * DISTRICTS) / n) + 1;
          const to = Math.ceil(((i + 1) * DISTRICTS) / n);
          const range = from >= to ? `Quận ${from}` : `Quận ${from}–${to}`;
          return {
            id,
            model: 'warehouse',
            x: 6 + (n > 3 && i % 2 ? 2.8 : 0),
            z: spread(i, n, n > 3 ? 2.5 : 3.6),
            shop: p.khoa === 'quan' ? `Kho ${i + 1}: ${range}` : `Kho ${i + 1}: trộn đều`,
            tech: `Shard ${i + 1}`,
            about:
              p.khoa === 'quan'
                ? `Chỉ giữ đơn của ${range}. Quận nào đông thì kho đó khổ một mình.`
                : 'Giữ một phần đơn được trộn đều theo mã. Tải cân, nhưng muốn gom đơn của một quận thì phải hỏi mọi kho.',
            slots: 1,
            service: 0.35,
            queueCap: 9,
            cost: 9,
            killable: true,
          };
        }),
      ],
      links: [['ngo', 'xe'], ...ids.map((id): [string, string] => ['xe', id])],
    };
  },
  params: [
    {
      id: 'khach',
      type: 'range',
      shop: 'Đơn mới',
      tech: 'Lưu lượng ghi',
      min: 1,
      max: 9,
      step: 0.5,
      def: 7,
      format: (v) => `${dec(v)} đơn/giây`,
    },
    { id: 'kho', type: 'range', shop: 'Số kho', tech: 'Số shard', min: 1, max: 6, step: 1, def: 1 },
    {
      id: 'khoa',
      type: 'choice',
      shop: 'Chia sổ theo',
      tech: 'Khoá phân mảnh (shard key)',
      def: 'quan',
      options: [
        { v: 'quan', label: 'Quận của khách' },
        { v: 'bam', label: 'Mã đơn trộn đều' },
      ],
    },
  ],
  readouts: [
    readError,
    readP95(3.5, 9),
    readShare(
      'nong',
      'Kho bận nhất',
      'Shard nóng nhất',
      (s) => Math.max(0, ...[...s.nodes.keys()].filter((k) => k.startsWith('kho')).map((k) => s.util(k))),
      (v) => (v < 0.8 ? 'ok' : v < 0.95 ? 'warn' : 'bad'),
    ),
    readShare('nguoi', 'Kho rảnh nhất', 'Shard nguội nhất', (s) =>
      Math.min(1, ...[...s.nodes.keys()].filter((k) => k.startsWith('kho')).map((k) => s.util(k))),
    ),
    {
      id: 'fan',
      shop: 'Một báo cáo quận phải hỏi',
      tech: 'Scatter-gather',
      value: (s) => `${s.p.khoa === 'quan' ? 1 : s.num('kho')} kho`,
    },
  ],
  missions: [
    {
      id: 'kho-nong',
      text: 'Tạo ra một kho nóng: có kho bận trên 90% trong khi kho khác dưới 45%, liền 5 giây.',
      hint: 'Chia theo quận với nhiều kho. Quận 1 chiếm gần 40% số đơn.',
      hold: 5,
      check: (s) => {
        const u = [...s.nodes.keys()].filter((k) => k.startsWith('kho')).map((k) => s.util(k));
        return u.length >= 3 && Math.max(...u) > 0.9 && Math.min(...u) < 0.45 && s.t - s.changedAt > 5;
      },
      demo: [
        {
          set: { khach: 8, kho: 5, khoa: 'quan' },
          say: 'Năm kho mà kho 1 vẫn ngập: thêm kho không cứu được khoá chia sai.',
        },
      ],
    },
    {
      id: 'can-bang',
      text: 'Nhận 7 đơn/giây với lỗi dưới 2%, liền 8 giây.',
      hint: 'Mỗi kho ghi được gần 3 đơn/giây. Đổi khoá để đơn rải đều.',
      hold: 8,
      check: (s, snap) => s.num('khach') >= 7 && snap.err < 0.02 && snap.okRate > 5.5 && s.t - s.changedAt > 8,
      demo: [{ set: { khach: 7, kho: 5, khoa: 'bam' }, say: 'Trộn theo mã đơn: năm kho bận gần như nhau.' }],
    },
    {
      id: 'vua-du',
      text: 'Lỗi dưới 2% mà tiền thuê không quá 45 triệu, vẫn 7 đơn/giây, liền 8 giây.',
      hint: 'Quầy 6 triệu, mỗi kho 9 triệu. Tính xem bốn kho có kham nổi không.',
      hold: 8,
      check: (s, snap) =>
        s.num('khach') >= 7 && snap.err < 0.02 && snap.cost <= 45 && snap.okRate > 5.5 && s.t - s.changedAt > 8,
      demo: [{ set: { khach: 7, kho: 4, khoa: 'bam' }, say: 'Bốn kho chia đều là vừa đủ.' }],
    },
  ],
  terms: [
    {
      shop: 'Xé sổ ra nhiều kho',
      tech: 'Sharding',
      text: 'Mỗi máy giữ một phần dữ liệu, nên cả ghi lẫn dung lượng đều mở rộng được.',
    },
    {
      shop: 'Chia theo quận hay mã đơn',
      tech: 'Shard key',
      text: 'Trường dùng để quyết định dữ liệu nằm ở đâu. Chọn sai thì sửa rất đau.',
    },
    {
      shop: 'Kho Quận 1 ngập đơn',
      tech: 'Hot shard',
      text: 'Một mảnh nhận quá nhiều việc, thêm mảnh khác cũng không giúp.',
    },
    {
      shop: 'Hỏi mọi kho rồi gộp lại',
      tech: 'Scatter-gather',
      text: 'Câu hỏi không đi theo khoá chia thì phải hỏi tất cả, chậm bằng kho chậm nhất.',
    },
    {
      shop: 'Thêm kho mà ít phải dọn sổ',
      tech: 'Consistent hashing',
      text: 'Cách băm giúp thêm một kho chỉ phải dời một phần nhỏ dữ liệu, thay vì xáo lại gần hết.',
    },
  ],
  tradeoffs: [
    'Chia theo quận: gom số liệu một quận rất nhanh, nhưng dễ có kho nóng.',
    'Trộn theo mã: tải đều, nhưng câu hỏi theo quận phải chạy qua mọi kho.',
    'Sharding làm giao dịch xuyên kho và thống kê khó hẳn lên. Hãy thử chỉ mục, cache và bản sao trước.',
  ],
  myth: {
    wrong: 'Kho nóng thì cứ thêm kho.',
    right:
      'Nếu mọi đơn Quận 1 đều có cùng khoá thì chúng vẫn dồn vào một kho, dù bạn có một trăm kho. Phải đổi khoá, hoặc chẻ nhỏ khoá nóng.',
  },
  code: {
    lang: 'ts',
    title: 'Tìm kho cho một đơn',
    text: `// Chia theo khoảng: dễ đọc, dễ nóng
const khoTheoQuan = (quan: number) => khos[Math.floor((quan * khos.length) / 12)];

// Chia theo băm: đều, nhưng thêm kho là phải dời gần hết dữ liệu
const khoTheoMa = (maDon: string) => khos[bam(maDon) % khos.length];

// Khoá ghép cho quận quá đông: rải Quận 1 ra 8 ngăn
const khoaGhep = \`\${quan}#\${bam(maDon) % 8}\`;`,
  },
  explain: {
    prompt: 'Giải thích vì sao năm kho chia theo quận vẫn nghẽn, còn năm kho chia đều thì không.',
    ideas: [
      {
        label: 'Có quận đông hơn hẳn',
        any: ['quan 1', 'dong hon', 'khong deu', 'lech', 'nhieu don'],
        nudge: 'Đơn hàng có rải đều giữa các quận không?',
      },
      {
        label: 'Kho đó phải làm một mình',
        any: ['mot minh', 'mot kho', 'don vao', 'ngap', 'qua tai', 'kho khac ranh', 'ngoi choi'],
        nudge: 'Những kho khác có giúp được kho Quận 1 không?',
      },
      {
        label: 'Trộn theo mã thì rải đều',
        any: ['tron', 'deu', 'ngau nhien', 'ma don', 'rai'],
        nudge: 'Chia cách nào để kho nào cũng nhận gần bằng nhau?',
      },
      {
        label: 'Cái giá: hỏi theo quận phải hỏi mọi kho',
        any: ['moi kho', 'tat ca', 'hoi het', 'gop lai', 'bao cao'],
        nudge: 'Chia đều rồi thì việc gì trở nên khó hơn?',
      },
    ],
    sample:
      'Quận 1 đông gấp mấy lần quận khác, nên kho giữ Quận 1 phải làm một mình còn mấy kho kia ngồi chơi. Nếu bốc thăm theo mã đơn thì đơn Quận 1 rải ra khắp các kho, ai cũng bận vừa phải. Đổi lại, muốn đếm đơn của riêng Quận 1 thì phải hỏi tất cả các kho rồi cộng lại.',
  },
  quiz: [
    {
      q: 'Ứng dụng chat muốn chia kho tin nhắn. Người dùng hầu như chỉ mở từng cuộc trò chuyện. Khoá nào hợp lý?',
      options: ['Ngày gửi', 'Mã cuộc trò chuyện', 'Độ dài tin nhắn', 'Quốc gia người gửi'],
      answer: 1,
      why: 'Mở một cuộc trò chuyện chỉ cần hỏi một kho, và có rất nhiều cuộc trò chuyện nên tải rải đều. Chia theo ngày thì kho của hôm nay luôn nóng.',
    },
    {
      q: 'Dùng "băm chia lấy dư" với 4 kho, nay thêm thành 5 kho. Chuyện gì xảy ra?',
      options: [
        'Không dữ liệu nào phải dời',
        'Khoảng 1/5 dữ liệu phải dời',
        'Khoảng 4/5 dữ liệu phải dời',
        'Mất hết dữ liệu',
      ],
      answer: 2,
      why: 'Số dư khi chia 4 và chia 5 chỉ trùng nhau với khoảng 1/5 số khoá, nên chừng 80% phải đổi chỗ. Consistent hashing sinh ra để tránh việc này.',
    },
    {
      q: 'Nên cân nhắc sharding khi nào?',
      options: [
        'Ngay từ ngày đầu cho chắc',
        'Khi đọc nhiều hơn ghi',
        'Khi ghi hoặc dung lượng vượt sức một máy, sau khi đã tối ưu truy vấn, cache và bản sao',
        'Khi muốn có thêm bản sao lưu',
      ],
      answer: 2,
      why: 'Sharding làm mọi thứ phía sau phức tạp hơn, nên để dành cho lúc thực sự cần.',
    },
  ],
};

export const SYSTEM_A: Lesson[] = [oneCart, moreCarts, warmer, spareStores, districtStores];
