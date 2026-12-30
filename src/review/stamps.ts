import { LESSONS, lessonsOf, TRACKS } from '../lessons/index.ts';
import { street } from '../lessons/street.ts';
import { NIGHTS } from '../oncall/nights.ts';
import { lessonStatus, streakOf, type Backup } from '../state/progress.ts';
import { BRIEFS } from '../workshop/briefs.ts';

export interface Stamp {
  id: string;
  name: string;
  how: string;
  /** Progress so far and what it takes. */
  at: (s: Backup) => [number, number];
}

const finished = (s: Backup, list = LESSONS) => list.filter((l) => lessonStatus(l, s).status === 'done').length;

export const STAMPS: Stamp[] = [
  { id: 'mo-hang', name: 'Mở hàng', how: 'Học xong bài đầu tiên', at: (s) => [Math.min(1, finished(s)), 1] },
  ...TRACKS.map((t): Stamp => {
    const list = lessonsOf(t.id);
    return {
      id: t.id,
      name: `Trọn bộ ${t.title}`,
      how: `Học xong ${list.length} bài`,
      at: (s) => [finished(s, list), list.length],
    };
  }),
  {
    id: 'thay-do',
    name: 'Ông đồ',
    how: 'Tự viết 10 bài giảng lại',
    at: (s) => [Math.min(10, Object.values(s.notes).filter((n) => n.trim().length > 80).length), 10],
  },
  {
    id: 'pho',
    name: 'Trăm triệu khách',
    how: 'Qua đủ các mốc ở Phố của bạn',
    at: (s) => [s.missions[street.id]?.length ?? 0, street.missions.length],
  },
  {
    id: 'tho-ca',
    name: 'Thợ cả',
    how: 'Giải hết đề trong xưởng',
    at: (s) => [s.missions.xuong?.length ?? 0, BRIEFS.length],
  },
  {
    id: 'canh-dem',
    name: 'Người canh đêm',
    how: 'Qua hết các ca trực',
    at: (s) => [Object.keys(s.nights).length, NIGHTS.length],
  },
  {
    id: 'mat-tinh',
    name: 'Mắt tinh',
    how: 'Ba sao ở 5 ca trực',
    at: (s) => [Math.min(5, Object.values(s.nights).filter((n) => n.stars === 3).length), 5],
  },
  {
    id: 'nho-lau',
    name: 'Nhớ lâu',
    how: 'Có 30 thẻ nhớ được từ 7 ngày trở lên',
    at: (s) => [Math.min(30, Object.values(s.cards).filter((c) => c.box >= 3).length), 30],
  },
  {
    id: 'thi-gioi',
    name: 'Thi giỏi',
    how: 'Một bài thi đúng từ 90%',
    at: (s) => [s.exams.some((e) => e.total >= 10 && e.right / e.total >= 0.9) ? 1 : 0, 1],
  },
  {
    id: 'bay-ngay',
    name: 'Bảy ngày liền',
    how: 'Học bảy ngày không nghỉ',
    at: (s) => [Math.min(7, longest(s.days)), 7],
  },
];

/** Best run of days ever, so a broken streak does not take the stamp away. */
function longest(days: number[]): number {
  return days.reduce((best, d) => Math.max(best, streakOf(days, d)), 0);
}
