import { readCount, readError, readP95, readRate } from '../lessons/common.ts';
import type { Playable } from '../lessons/street.ts';
import type { Sim, Snapshot } from '../sim/engine.ts';
import { buildWorld, troubleOf } from '../workshop/build.ts';
import { add, link, make, outOf, type Design, move } from '../workshop/design.ts';

/** The street everybody keeps watch over: an ordinary shop with a few spare parts. */
const PLAN = make(
  { lb: 1, app: 5, cache: [2], db: 1, queue: 1, worker: [1], supplier: [0] },
  'nguoi>lb1 lb1>app* app*>cache1 app*>db1 app*>supplier1 app*>queue1 queue1>worker1',
);
/** Spread out so that no sign hides another. */
export const POST: Design = (
  [
    ['cache1', 2.5, -6.5],
    ['db1', 7.5, -4.5],
    ['supplier1', 12.5, 0],
    ['queue1', 3.5, 5],
    ['worker1', 8.5, 4.5],
  ] as const
).reduce<Design>((d, [id, x, z]) => move(d, id, x, z), PLAN);
const TRAFFIC = { khach: 4.5, tinh: 10, dat: 20, bot: 0 };
const EXTRA = 4;

/** Seconds of peace before things go wrong. */
export const CALM = 8;
/** The street has to look healthy for this long before the night counts as saved. */
export const STEADY = 10;

export type ActionId =
  | 'lui-ban'
  | 'nghi-xe'
  | 'them-xe'
  | 'ham-tu'
  | 'don-kho'
  | 'muc-luc'
  | 'cau-dao'
  | 'phat-phieu'
  | 'sua-lo'
  | 'khoi-dong-xe';

export interface Action {
  id: ActionId;
  shop: string;
  tech: string;
  /** What it does, so that choosing is reasoning and not guessing. */
  about: string;
  /** Needs a station to act on. */
  on?: 'app';
  run: (s: Sim, target?: string) => void;
}

const apps = (s: Sim) => [...s.nodes.keys()].filter((id) => id.startsWith('app'));
const later = (s: Sim, seconds: number, run: (s: Sim) => void) => {
  ((s.mem.later ??= []) as { at: number; run: (s: Sim) => void }[]).push({ at: s.t + seconds, run });
};

export const ACTIONS: Action[] = [
  {
    id: 'lui-ban',
    shop: 'Quay về công thức hôm qua',
    tech: 'Rollback bản vừa phát hành',
    about: 'Bỏ bản mới nhất, mọi xe dùng lại bản trước.',
    run: (s) => void (troubleOf(s).bug = 0),
  },
  {
    id: 'nghi-xe',
    shop: 'Cho một xe nghỉ',
    tech: 'Rút một máy khỏi cân bằng tải',
    about: 'Người điều phối thôi chỉ khách tới xe đó.',
    on: 'app',
    run: (s, target) => {
      if (target) (troubleOf(s).resting ??= []).push(target);
    },
  },
  {
    id: 'them-xe',
    shop: 'Gọi thêm bốn xe',
    tech: 'Scale out: thêm 4 máy chủ',
    about: 'Thêm người bán. Phía sau họ vẫn là một kho.',
    run: (s) => {
      s.mem.extra = Math.min(EXTRA, (s.mem.extra ?? 0) + 4);
      s.rebuild();
    },
  },
  {
    id: 'ham-tu',
    shop: 'Hâm sẵn tủ giữ nóng',
    tech: 'Nạp lại cache (warm-up)',
    about: 'Bỏ sẵn các món quen vào tủ. Mất vài giây.',
    run: (s) => later(s, 3, (x) => void (troubleOf(x).cold = false)),
  },
  {
    id: 'don-kho',
    shop: 'Dọn giấy cũ trong kho',
    tech: 'Giải phóng ổ đĩa của database',
    about: 'Bỏ sổ nháp và nhật ký cũ để có chỗ ghi.',
    run: (s) => void (troubleOf(s).full = false),
  },
  {
    id: 'muc-luc',
    shop: 'Làm mục lục cho sổ',
    tech: 'Thêm index còn thiếu',
    about: 'Tra đơn khỏi phải lật cả cuốn. Mất vài giây để làm.',
    run: (s) => later(s, 3, (x) => void (troubleOf(x).scan = 1)),
  },
  {
    id: 'cau-dao',
    shop: 'Ngắt nhà cung cấp, bán món thay thế',
    tech: 'Bật circuit breaker và phương án dự phòng',
    about: 'Hết 2 giây không ai trả lời thì thôi, lấy đồ dự phòng.',
    run: (s) => void (troubleOf(s).breaker = true),
  },
  {
    id: 'phat-phieu',
    shop: 'Phát phiếu, mỗi người một xô',
    tech: 'Bật rate limit theo người dùng',
    about: 'Mỗi người chỉ được một lượt mỗi hai giây.',
    run: (s) => void (troubleOf(s).limiter = true),
  },
  {
    id: 'sua-lo',
    shop: 'Nhóm lại lò',
    tech: 'Khởi động lại worker',
    about: 'Dựng dậy những lò đang tắt.',
    run: (s) => [...s.nodes.keys()].filter((id) => id.startsWith('worker')).forEach((id) => s.revive(id)),
  },
  {
    id: 'khoi-dong-xe',
    shop: 'Đóng rồi mở lại mọi xe',
    tech: 'Khởi động lại toàn bộ máy chủ',
    about: 'Tất cả nghỉ 3 giây, khách đang đứng ở quầy phải về.',
    run: (s) => {
      for (const id of apps(s)) s.kill(id);
      later(s, 3, (x) => apps(x).forEach((id) => x.revive(id)));
    },
  },
];

export const actionById = (id: ActionId): Action => ACTIONS.find((a) => a.id === id)!;

export interface Night {
  id: string;
  /** Shown only after the night is over. */
  title: string;
  /** What the phone says when it wakes you up. */
  call: string;
  /** Changes people made earlier that day. One of them may matter. */
  diary: string[];
  start: (s: Sim) => void;
  fix: ActionId;
  /** The station to act on, when the fix needs one. */
  target?: string;
  /** For troubles customers have not felt yet. */
  well?: (s: Sim, snap: Snapshot) => boolean;
  root: string;
  clue: string;
  prevent: string;
  term: string;
  lesson: string;
}

export const NIGHTS: Night[] = [
  {
    id: 'cong-thuc-moi',
    title: 'Công thức mới bị lỗi',
    call: 'Khách la: cứ ba người thì một người bị trả lại tiền. Hỏi gì cũng bị, không riêng món nào.',
    diary: [
      'Chiều nay phát hành công thức nước sốt bản 42.',
      'Quét sơn lại bảng hiệu.',
      'Nhà cung cấp báo đổi số tài khoản.',
    ],
    start: (s) => void (troubleOf(s).bug = 0.34),
    fix: 'lui-ban',
    root: 'Bản 42 xử sai khoảng một phần ba số khách.',
    clue: 'Mã 500 đến từ chính các xe, xe nào cũng như nhau, mà không xe nào bận. Và hôm nay vừa có bản mới.',
    prevent: 'Nếm thử tự động trước khi bán, rồi đổi từng xe một và tự quay về khi lỗi tăng.',
    term: 'Rollback, canary release',
    lesson: 'chuong-bao-khoi',
  },
  {
    id: 'xe-e',
    title: 'Một xe bị ì',
    call: 'Phần lớn khách thấy bình thường, nhưng cứ vài người lại có một người chờ rất lâu rồi bỏ.',
    diary: ['Xe 3 vừa thay lò, thợ bảo "chạy tạm được".', 'Kiểm tra định kỳ: mọi xe đều trả lời "còn sống".'],
    start: (s) => void (troubleOf(s).slow = { app3: 26 }),
    fix: 'nghi-xe',
    target: 'app3',
    root: 'Lò mới của Xe 3 chạy chậm hơn hai mươi lăm lần. Nó chưa chết nên người điều phối vẫn gửi khách tới.',
    clue: 'Chỉ một xe bận 100%, các xe khác rảnh. Theo chân khách chậm nhất thì ai cũng kẹt ở đúng xe đó.',
    prevent: 'Kiểm tra sức khoẻ bằng thời gian trả lời, không chỉ hỏi còn sống hay chết.',
    term: 'Gray failure, outlier detection',
    lesson: 'them-xe',
  },
  {
    id: 'len-bao',
    title: 'Lên báo lúc nửa đêm',
    call: 'Người ta kéo tới đông chưa từng thấy. Ai vào được quầy thì mua bình thường, còn lại đứng ngoài rồi về.',
    diary: ['Một trang ẩm thực nổi tiếng vừa đăng bài khen tiệm.', 'Hoá đơn tiền điện tháng này tăng nhẹ.'],
    start: (s) => void (troubleOf(s).surge = 2.5),
    fix: 'them-xe',
    root: 'Khách tăng hơn gấp đôi, năm xe không đủ người bán.',
    clue: 'Lượng khách tới tăng vọt, tất cả các xe đều kín, còn kho và lò vẫn thở được.',
    prevent: 'Tự thêm xe khi mức bận vượt ngưỡng, và chừa sẵn công suất cho lúc chờ xe mới tới.',
    term: 'Autoscaling, headroom',
    lesson: 'them-xe',
  },
  {
    id: 'tu-nguoi',
    title: 'Tủ giữ nóng nguội ngắt',
    call: 'Hỏi đơn cũ thì quay mãi. Kho báo tay chân không kịp thở, dù khách không đông hơn mọi hôm.',
    diary: [
      'Mất điện chớp nhoáng lúc 1 giờ, tủ giữ nóng khởi động lại.',
      'Phát hành bản 43: sửa lỗi chính tả trên hoá đơn.',
    ],
    start: (s) => void (troubleOf(s).cold = true),
    fix: 'ham-tu',
    root: 'Tủ khởi động lại nên trống trơn. Mọi câu hỏi dồn thẳng vào kho.',
    clue: 'Kho bận kín trong khi lượng khách không đổi. Theo chân một khách hỏi đơn: hỏi tủ xong vẫn phải ra kho.',
    prevent: 'Hâm tủ trước khi đón khách, và chừa sức cho kho chịu được lúc tủ trống.',
    term: 'Cold cache, cache stampede',
    lesson: 'tu-giu-nong',
  },
  {
    id: 'het-giay',
    title: 'Kho hết giấy',
    call: 'Xem thì được, hỏi đơn cũng được, nhưng đặt mua thì ai cũng bị báo lỗi.',
    diary: ['Nhật ký chi tiết được bật từ tuần trước để tìm lỗi, chưa ai tắt.', 'Thêm hai người bán thời vụ.'],
    start: (s) => void (troubleOf(s).full = true),
    fix: 'don-kho',
    root: 'Ổ đĩa của kho đầy vì nhật ký, nên không ghi thêm được chữ nào. Đọc thì vẫn được.',
    clue: 'Chỉ khách đặt mua bị lỗi, mã 507 đến từ kho, và kho hoàn toàn không bận.',
    prevent: 'Báo động khi đĩa còn 20%, và tự xoá nhật ký cũ.',
    term: 'Disk full, log rotation',
    lesson: 'chuong-bao-khoi',
  },
  {
    id: 'lat-ca-cuon',
    title: 'Lật cả cuốn sổ',
    call: 'Từ lúc có mục "tìm đơn theo số điện thoại", mọi thứ chậm dần rồi nghẽn. Đặt mua cũng chậm lây.',
    diary: [
      'Phát hành bản 44 tuần trước: thêm ô tìm đơn theo số điện thoại. Hôm nay sổ vừa qua một triệu dòng.',
      'Tủ giữ nóng hoạt động tốt.',
    ],
    start: (s) => void (troubleOf(s).scan = 24),
    fix: 'muc-luc',
    root: 'Tìm theo số điện thoại mà không có mục lục thì phải lật từng trang. Sổ càng dày càng lâu.',
    clue: 'Kho kín việc, theo chân một khách thì mỗi lần kho phục vụ mất nhiều giây thay vì nửa giây. Tủ vẫn đỡ được phần lớn.',
    prevent: 'Xem kế hoạch truy vấn trước khi phát hành, và báo động khi có câu hỏi chạy quá lâu.',
    term: 'Full table scan, database index',
    lesson: 'muc-luc-so',
  },
  {
    id: 'may-ban',
    title: 'Nhà cung cấp nhấc máy rồi im',
    call: 'Khách đặt mua đứng chết trân ở quầy. Một lúc sau thì cả người chỉ hỏi giá cũng không vào được.',
    diary: ['Nhà cung cấp chả thông báo bảo trì "vài phút".', 'Phát hành bản 45: đổi màu nút bấm.'],
    start: (s) => void (troubleOf(s).supplierOut = true),
    fix: 'cau-dao',
    root: 'Nhà cung cấp đứng máy. Xe nào gọi họ cũng cầm máy chờ, hết người bán cho cả khách khác.',
    clue: 'Xe kín người nhưng kho rảnh. Theo chân một khách đặt mua: gần hết thời gian là đứng chờ nhà cung cấp.',
    prevent: 'Mọi cuộc gọi ra ngoài phải có giờ hẹn dập máy, cầu dao, và món thay thế.',
    term: 'Circuit breaker, timeout, cascading failure',
    lesson: 'nha-cung-cap',
  },
  {
    id: 'gom-hang',
    title: 'Hai người gom hàng',
    call: 'Khách quen gọi: đứng xếp hàng mãi mà quầy lúc nào cũng có người. Doanh thu thì không tăng.',
    diary: ['Mở bán bánh số lượng có hạn từ 0 giờ.', 'Báo cáo: số tài khoản hoạt động hôm nay không đổi.'],
    start: (s) => {
      troubleOf(s).bots = 13;
      s.rebuild();
    },
    fix: 'phat-phieu',
    root: 'Hai tài khoản gửi 13 lượt mỗi giây để gom bánh.',
    clue: 'Xe kín mà số khách thật không tăng. Trong cảnh có những người áo khác màu đi ra từ bụi cây.',
    prevent: 'Giới hạn số lượt theo từng tài khoản ngay ở cửa, trả lời 429 cho người vượt mức.',
    term: 'Rate limiting, bot traffic',
    lesson: 'moi-nguoi-may-o',
  },
  {
    id: 'lo-tat',
    title: 'Lò tắt mà không ai kêu',
    call: 'Chưa ai phàn nàn. Chỉ có máy theo dõi báo: dây phiếu dài bất thường.',
    diary: ['Đổi loại than cho lò từ chiều.', 'Phát hành bản 46: thêm lời chào trên hoá đơn.'],
    start: (s) => s.kill('worker1'),
    fix: 'sua-lo',
    well: (s) => !s.isDown('worker1') && s.queue('queue1') < 6,
    root: 'Dãy lò tắt. Quầy vẫn nhận đơn và kẹp phiếu nên khách tưởng mọi thứ ổn.',
    clue: 'Lỗi 0%, chờ nhanh, nhưng số phiếu trên dây chỉ tăng mà không giảm.',
    prevent: 'Báo động theo tuổi của phiếu cũ nhất trên dây, không chỉ theo lỗi ở quầy.',
    term: 'Queue lag, consumer down',
    lesson: 'day-phieu',
  },
];

export const nightById = (id: string): Night | undefined => NIGHTS.find((n) => n.id === id);

/** Somebody has been stuck in the shop for ages, even if the averages look fine. */
const stuck = (s: Sim): boolean =>
  [...s.entities.values()].some((e) => !e.job && !e.evil && e.state !== 'leave' && s.t - e.born > 9);

/** Has the street recovered, whichever way it was done? */
export const isWell = (night: Night, s: Sim, snap: Snapshot): boolean =>
  night.well ? night.well(s, snap) : snap.err < 0.03 && snap.okRate > 1 && snap.p95 < 7 && !stuck(s);

function withExtra(extra: number): Design {
  let d = POST;
  for (let i = 0; i < extra; i++) {
    const made = add(d, 'app');
    d = link(made.design, 'lb1', made.id);
    for (const to of outOf(POST, 'app1')) d = link(d, made.id, to);
  }
  return d;
}
const SIZES = Array.from({ length: EXTRA + 1 }, (_, i) => withExtra(i));

export function nightScene(night: Night): Playable {
  return {
    id: `ca-truc-${night.id}`,
    title: 'Ca trực',
    world: (p, mem) => {
      const world = buildWorld(SIZES[mem.extra ?? 0]!, { ...TRAFFIC, ...p }, mem);
      return {
        ...world,
        // Pulling the plug yourself is not one of the options tonight.
        nodes: world.nodes.map((n) => ({ ...n, killable: false })),
        tick: (s) => {
          if (!s.mem.began && s.t >= CALM) {
            s.mem.began = s.t;
            // Whatever happens from here on is counted against the night.
            s.mem.lostBefore = s.totals.failed;
            night.start(s);
          }
          const jobs = (s.mem.later ?? []) as { at: number; run: (s: Sim) => void }[];
          for (const job of jobs.filter((j) => j.at <= s.t)) job.run(s);
          s.mem.later = jobs.filter((j) => j.at > s.t);
        },
      };
    },
    params: Object.entries(TRAFFIC).map(([id, def]) => ({
      id,
      type: 'range' as const,
      shop: id,
      tech: id,
      min: 0,
      max: 80,
      step: 1,
      def,
    })),
    readouts: [
      readError,
      readRate,
      readP95(5, 9),
      readCount(
        'phieu',
        'Phiếu trên dây',
        'Hàng đợi',
        (s) => s.queue('queue1'),
        (v) => (v < 8 ? 'ok' : v < 20 ? 'warn' : 'bad'),
      ),
    ],
    missions: [],
  };
}

export interface Move {
  at: number;
  action: ActionId;
  target?: string;
  right: boolean;
}

export const isRight = (night: Night, action: ActionId, target?: string): boolean =>
  action === night.fix && (!night.target || target === night.target);

/** Three stars: found it at once. Two: one detour or a bit slow. One: saved in the end. */
export function starsOf(seconds: number, extra: number): number {
  if (extra === 0 && seconds <= 60) return 3;
  if (extra <= 1 && seconds <= 120) return 2;
  return 1;
}
