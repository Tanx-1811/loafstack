import { perSec, readCost, readError, readP95, readRate } from '../lessons/common.ts';
import type { Playable } from '../lessons/street.ts';
import type { ParamDef } from '../lessons/types.ts';
import { buildWorld } from './build.ts';
import type { Design } from './design.ts';

export const TRAFFIC: ParamDef[] = [
  {
    id: 'khach',
    type: 'range',
    shop: 'Khách tới',
    tech: 'Lưu lượng',
    min: 0.5,
    max: 16,
    step: 0.5,
    def: 3,
    format: perSec,
  },
  {
    id: 'tinh',
    type: 'range',
    shop: 'Chỉ xem thực đơn, hình ảnh',
    tech: 'Nội dung tĩnh',
    min: 0,
    max: 80,
    step: 5,
    def: 20,
    format: (v) => `${v}%`,
  },
  {
    id: 'dat',
    type: 'range',
    shop: 'Đặt mua (còn lại là hỏi đơn)',
    tech: 'Ghi (còn lại là đọc)',
    min: 0,
    max: 80,
    step: 5,
    def: 20,
    format: (v) => `${v}%`,
  },
  {
    id: 'bot',
    type: 'range',
    shop: 'Đầu cơ gọi dồn',
    tech: 'Bot',
    min: 0,
    max: 15,
    step: 1,
    def: 0,
    format: perSec,
  },
];

/** A scene whose map is whatever `design` points at right now. */
export function workshopScene(id: string, design: { current: Design }, budget?: number): Playable {
  return {
    id: `xuong-${id}`,
    title: 'Xưởng',
    world: (p, mem) => buildWorld(design.current, p, mem),
    params: TRAFFIC,
    readouts: [readError, readRate, readP95(5, 9), readCost(budget)],
    missions: [],
  };
}
