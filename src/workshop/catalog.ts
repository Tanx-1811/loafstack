import type { ModelKind } from '../sim/types.ts';

export type PieceKind =
  'people' | 'cdn' | 'gate' | 'lb' | 'app' | 'cache' | 'db' | 'replica' | 'queue' | 'worker' | 'supplier';

export interface PieceSize {
  label: string;
  /** People serving at once; what it means otherwise is up to the kind. */
  power: number;
  cost: number;
}

export interface KindInfo {
  model: ModelKind;
  shop: string;
  tech: string;
  about: string;
  sizes: PieceSize[];
  /** Kinds a road from here may lead to. */
  to: PieceKind[];
  /** Column it lands in when the street is tidied up. */
  column: number;
  max: number;
}

export const CATALOG: Record<PieceKind, KindInfo> = {
  people: {
    model: 'gate',
    shop: 'Đầu ngõ',
    tech: 'Người dùng',
    about: 'Nơi khách đi vào. Nối tới hai chỗ thì khách chia đôi, và né chỗ đang sập (như DNS có kiểm tra sức khoẻ).',
    sizes: [{ label: '', power: 0, cost: 0 }],
    to: ['cdn', 'gate', 'lb', 'app'],
    column: 0,
    max: 1,
  },
  cdn: {
    model: 'kiosk',
    shop: 'Ki-ốt gần nhà',
    tech: 'CDN',
    about: 'Trả lời ngay khách chỉ xem thực đơn và hình ảnh. Người còn lại đi tiếp.',
    sizes: [{ label: 'Một cỡ', power: 14, cost: 4 }],
    to: ['gate', 'lb', 'app'],
    column: 1,
    max: 2,
  },
  gate: {
    model: 'gate',
    shop: 'Người phát phiếu',
    tech: 'Rate limiter',
    about: 'Mỗi người một xô phiếu. Khách thường không để ý, kẻ mua dồn thì hết phiếu ngay.',
    sizes: [
      { label: 'Chặt: 1 lượt mỗi 2 giây', power: 0.5, cost: 1 },
      { label: 'Vừa: 1 lượt mỗi giây', power: 1, cost: 1 },
      { label: 'Rộng: 3 lượt mỗi giây', power: 3, cost: 1 },
    ],
    to: ['lb', 'app'],
    column: 2,
    max: 2,
  },
  lb: {
    model: 'balancer',
    shop: 'Người điều phối',
    tech: 'Load balancer',
    about: 'Chỉ khách sang xe đang ít người nhất và né xe đã sập.',
    sizes: [{ label: 'Một cỡ', power: Infinity, cost: 1 }],
    to: ['app'],
    column: 3,
    max: 3,
  },
  app: {
    model: 'cart',
    shop: 'Xe',
    tech: 'Máy chủ',
    about: 'Tiếp khách. Nó làm gì với một đơn hàng là tuỳ bạn nối nó tới đâu.',
    sizes: [
      { label: 'Nhỏ, 2 người bán', power: 2, cost: 3 },
      { label: 'Vừa, 4 người bán', power: 4, cost: 8 },
      { label: 'To, 8 người bán', power: 8, cost: 20 },
    ],
    to: ['cache', 'db', 'replica', 'queue', 'worker', 'supplier', 'app', 'lb'],
    column: 4,
    max: 12,
  },
  cache: {
    model: 'cabinet',
    shop: 'Tủ giữ nóng',
    tech: 'Cache',
    about: 'Đỡ phần lớn lượt xem đơn. Sập thì xe vẫn chạy, nhưng kho lãnh đủ.',
    sizes: [
      { label: 'Nhỏ, trúng khoảng 55%', power: 0.55, cost: 2 },
      { label: 'Vừa, trúng khoảng 76%', power: 0.76, cost: 4 },
      { label: 'To, trúng khoảng 90%', power: 0.9, cost: 9 },
    ],
    to: [],
    column: 6,
    max: 2,
  },
  db: {
    model: 'warehouse',
    shop: 'Kho',
    tech: 'Cơ sở dữ liệu',
    about: 'Giữ sổ đơn hàng. Xe nối tới nhiều kho thì đơn được chia đều theo mã (sharding).',
    sizes: [
      { label: 'Nhỏ, 2 việc một lúc', power: 2, cost: 9 },
      { label: 'Vừa, 4 việc một lúc', power: 4, cost: 21 },
      { label: 'To, 8 việc một lúc', power: 8, cost: 48 },
    ],
    to: ['replica'],
    column: 7,
    max: 4,
  },
  replica: {
    model: 'annex',
    shop: 'Kho phụ',
    tech: 'Bản sao đọc',
    about: 'Chép sổ từ kho nối tới nó và lo phần xem. Kho chính sập quá 3 giây thì nó lên thay.',
    sizes: [
      { label: 'Nhỏ, 2 việc một lúc', power: 2, cost: 7 },
      { label: 'Vừa, 4 việc một lúc', power: 4, cost: 16 },
    ],
    to: [],
    column: 8,
    max: 4,
  },
  queue: {
    model: 'rail',
    shop: 'Dây kẹp phiếu',
    tech: 'Message queue',
    about: 'Xe kẹp phiếu rồi tiếp khách sau, khỏi đứng chờ lò.',
    sizes: [{ label: 'Một cỡ', power: 0, cost: 3 }],
    to: ['worker'],
    column: 6,
    max: 2,
  },
  worker: {
    model: 'oven',
    shop: 'Dãy lò',
    tech: 'Worker',
    about: 'Nướng bánh, mỗi ổ hơn một giây. Lò sập thì phiếu quay lại dây.',
    sizes: [
      { label: 'Nhỏ, 3 lò', power: 3, cost: 3 },
      { label: 'Vừa, 6 lò', power: 6, cost: 6 },
      { label: 'To, 12 lò', power: 12, cost: 12 },
    ],
    to: ['db', 'supplier'],
    column: 7,
    max: 4,
  },
  supplier: {
    model: 'supplier',
    shop: 'Nhà cung cấp',
    tech: 'Dịch vụ bên ngoài',
    about: 'Của người khác, bạn không sửa được. Chỉ chọn được cách mình cư xử khi họ chậm.',
    sizes: [
      { label: 'Gọi và chờ tới khi xong', power: 0, cost: 0 },
      { label: 'Chờ tối đa 2 giây rồi báo lỗi', power: 1, cost: 0 },
      { label: 'Có cầu dao và món thay thế', power: 2, cost: 0 },
    ],
    to: [],
    column: 8,
    max: 1,
  },
};

export const KINDS = Object.keys(CATALOG) as PieceKind[];
