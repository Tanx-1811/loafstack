import type { Params } from '../sim/types.ts';
import { make } from './design.ts';
import type { Brief } from './judge.ts';

const traffic = (khach: number, tinh: number, dat: number, bot = 0): Params => ({ khach, tinh, dat, bot });

const TINY = make({ app: 1, db: 1 }, 'nguoi>app1 app1>db1');

export const TEMPLATES = [
  { id: 'nho', name: 'Một xe, một kho', design: TINY },
  {
    id: 'ba-tang',
    name: 'Ba tầng kinh điển',
    design: make({ lb: 1, app: 3, cache: 1, db: 1 }, 'nguoi>lb1 lb1>app* app*>cache1 app*>db1'),
  },
  {
    id: 'bat-dong-bo',
    name: 'Có hàng đợi và lò',
    design: make(
      { lb: 1, app: 3, cache: 1, db: 1, queue: 1, worker: 1 },
      'nguoi>lb1 lb1>app* app*>cache1 app*>db1 app*>queue1 queue1>worker1',
    ),
  },
  {
    id: 'lon',
    name: 'Đủ món cho 100 triệu khách',
    design: make(
      { cdn: 1, gate: 1, lb: 1, app: 6, cache: [1], db: 2, replica: 2, queue: 1, worker: [1] },
      'nguoi>cdn1 cdn1>gate1 gate1>lb1 lb1>app* app*>cache1 app*>db* app*>replica* db1>replica1 db2>replica2 app*>queue1 queue1>worker1',
    ),
  },
];

export const BRIEFS: Brief[] = [
  {
    id: 'khai-truong',
    title: 'Ngày khai trương',
    story: 'Một xe, một kho, khách tới 3 người mỗi giây. Mới nửa tiếng đã có người bỏ về. Chủ tiệm chỉ còn 20 triệu.',
    params: traffic(3, 20, 20),
    budget: 20,
    maxErr: 0.02,
    maxP95: 6,
    hint: 'Kho nhận cả lượt xem lẫn lượt đặt nên nghẽn trước. Phần lớn khách hỏi đi hỏi lại vài thứ quen.',
    start: TINY,
    solution: make({ lb: 1, app: 2, cache: [0], db: 1 }, 'nguoi>lb1 lb1>app* app*>cache1 app*>db1'),
  },
  {
    id: 'bao-tuong',
    title: 'Tờ báo tường',
    story: 'Cả phố đứng đọc thực đơn, gần như không ai mua. 9 khách mỗi giây, một nửa chỉ xem hình.',
    params: traffic(9, 50, 3),
    budget: 34,
    maxErr: 0.02,
    maxP95: 5,
    hint: 'Hai loại xem khác nhau: thứ ai xem cũng giống nhau, và thứ phải hỏi sổ. Mỗi loại có một chỗ đỡ riêng.',
    start: TINY,
    solution: make({ cdn: 1, lb: 1, app: 4, cache: [1], db: 1 }, 'nguoi>cdn1 cdn1>lb1 lb1>app* app*>cache1 app*>db1'),
  },
  {
    id: 'mo-ban-ve',
    title: 'Mười phút mở bán',
    story: 'Bán bánh trung thu số lượng lớn. 5 khách mỗi giây, tám phần mười là đặt mua, và mỗi hộp phải nướng.',
    params: traffic(5, 5, 80),
    budget: 72,
    maxErr: 0.02,
    maxP95: 5,
    hint: 'Tủ giữ nóng không giúp được việc ghi. Đừng bắt người bán đứng chờ lò, và một cuốn sổ ghi không kịp.',
    start: make({ lb: 1, app: 3, db: 1, worker: 1 }, 'nguoi>lb1 lb1>app* app*>db1 app*>worker1'),
    solution: make(
      { lb: 1, app: 4, db: 3, queue: 1, worker: [2] },
      'nguoi>lb1 lb1>app* app*>db* app*>queue1 queue1>worker1',
    ),
  },
  {
    id: 'ngu-gat',
    title: 'Nhà cung cấp ngủ gật',
    story: 'Mỗi đơn phải gọi nhà cung cấp chả. Hôm nay họ nhấc máy rồi im luôn. Khách của bạn thì vẫn tới.',
    params: traffic(4, 20, 40),
    budget: 36,
    maxErr: 0.06,
    maxP95: 6,
    supplierOut: true,
    hint: 'Bấm vào nhà cung cấp và xem mình đang chờ họ kiểu gì.',
    start: make(
      { lb: 1, app: 3, cache: 1, db: 1, supplier: 1 },
      'nguoi>lb1 lb1>app* app*>cache1 app*>db1 app*>supplier1',
    ),
    solution: make(
      { lb: 1, app: 4, cache: 1, db: 1, supplier: [2] },
      'nguoi>lb1 lb1>app* app*>cache1 app*>db1 app*>supplier1',
    ),
  },
  {
    id: 'dau-co',
    title: 'Hai tay đầu cơ',
    story: 'Khách thường chỉ 2 người mỗi giây, nhưng có hai tay đầu cơ gọi 12 lượt mỗi giây. Không ai mua được gì.',
    params: traffic(2, 10, 40, 12),
    budget: 26,
    maxErr: 0.03,
    maxP95: 5,
    hint: 'Thêm xe là nuôi béo đầu cơ. Chặn trước khi họ tới được quầy.',
    start: make({ lb: 1, app: 3, db: 1 }, 'nguoi>lb1 lb1>app* app*>db1'),
    solution: make({ gate: 1, lb: 1, app: 3, db: 1 }, 'nguoi>gate1 gate1>lb1 lb1>app* app*>db1'),
  },
  {
    id: 'khong-nghi',
    title: 'Không được nghỉ buổi nào',
    story: 'Tiệm phục vụ bệnh viện. Bất kỳ một chỗ nào hỏng, khách cũng không được nhận ra.',
    params: traffic(4, 20, 25),
    budget: 52,
    maxErr: 0.02,
    maxP95: 5,
    survive: 'any',
    hint: 'Bấm "Thử phá từng chỗ" để xem chỗ nào hỏng là cả phố nghỉ. Người điều phối cũng có thể ngã bệnh.',
    start: make({ lb: 1, app: 2, cache: 1, db: 1 }, 'nguoi>lb1 lb1>app* app*>cache1 app*>db1'),
    solution: make(
      { lb: 2, app: 5, cache: 1, db: 1, replica: [0, 0] },
      'nguoi>lb* lb*>app* app*>cache1 app*>db1 app*>replica* db1>replica*',
    ),
  },
  {
    id: 'tram-trieu',
    title: 'Một trăm triệu khách',
    story: 'Khách đông nhất từ trước tới nay: 13 người mỗi giây, một phần tư đặt mua, và xe thì thỉnh thoảng vẫn hỏng.',
    params: traffic(13, 30, 25),
    budget: 105,
    maxErr: 0.02,
    maxP95: 5,
    survive: 'app',
    hint: 'Ghép tất cả những gì đã học: ki-ốt, tủ, chia kho, dây kẹp phiếu. Rồi chừa dư một chiếc xe.',
    start: make({ lb: 1, app: 4, cache: 1, db: 1 }, 'nguoi>lb1 lb1>app* app*>cache1 app*>db1'),
    solution: make(
      { cdn: 1, lb: 1, app: 9, cache: [2], db: 3, queue: 1, worker: [1] },
      'nguoi>cdn1 cdn1>lb1 lb1>app* app*>cache1 app*>db* app*>queue1 queue1>worker1',
    ),
  },
];

export const briefById = (id: string): Brief | undefined => BRIEFS.find((b) => b.id === id);
