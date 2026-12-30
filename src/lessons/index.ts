import { DELIVERY_B } from './delivery-b.ts';
import { DELIVERY } from './delivery.ts';
import { SECURITY_B } from './security-b.ts';
import { SECURITY } from './security.ts';
import { SYSTEM_A } from './system-a.ts';
import { SYSTEM_B } from './system-b.ts';
import { SYSTEM_C } from './system-c.ts';
import type { Lesson, Term, Track } from './types.ts';

export const TRACKS: Track[] = [
  {
    id: 'system',
    title: 'System Design',
    blurb: 'Từ một xe đầu ngõ tới ba miền. Học theo thứ tự, mỗi bài là một lần tiệm quá tải và phải đổi cách làm.',
  },
  {
    id: 'delivery',
    title: 'CI/CD',
    blurb: 'Đổi công thức mỗi ngày mà khách không hề hay biết.',
  },
  {
    id: 'security',
    title: 'Bảo mật API',
    blurb: 'Người xấu không phá khoá. Họ hỏi những câu mà bạn quên kiểm tra.',
  },
];

/** Extra chapters sit where they belong in the story, not at the end. */
const after = (list: Lesson[], id: string, extra: Lesson): Lesson[] =>
  list.flatMap((l) => (l.id === id ? [l, extra] : [l]));
const [bookIndex, breadReady] = SYSTEM_C as [Lesson, Lesson];

export const LESSONS: Lesson[] = [
  ...after(after([...SYSTEM_A, ...SYSTEM_B], 'tu-giu-nong', bookIndex), 'day-phieu', breadReady),
  ...DELIVERY,
  ...DELIVERY_B,
  ...SECURITY,
  ...SECURITY_B,
];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
export const lessonsOf = (track: string): Lesson[] => LESSONS.filter((l) => l.track === track);
export const neighbours = (id: string): { prev?: Lesson; next?: Lesson } => {
  const i = LESSONS.findIndex((l) => l.id === id);
  return { prev: LESSONS[i - 1], next: LESSONS[i + 1] };
};

export interface GlossaryEntry extends Term {
  lesson: Lesson;
}

/** Every term in the order it is taught. */
export const TERMS: GlossaryEntry[] = LESSONS.flatMap((lesson) => lesson.terms.map((t) => ({ ...t, lesson })));
export const GLOSSARY: GlossaryEntry[] = [...TERMS].sort((a, b) => a.tech.localeCompare(b.tech, 'vi'));
