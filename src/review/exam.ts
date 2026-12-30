import { LESSONS } from '../lessons/index.ts';
import type { Lesson, Question, TrackId } from '../lessons/types.ts';

export interface ExamItem {
  lesson: Lesson;
  q: Question;
  /** Option indexes in the order they are shown. */
  order: number[];
}

export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Random questions, spread over as many lessons as possible before any lesson repeats. */
export function buildExam(track: TrackId | 'all', size: number, rng: () => number): ExamItem[] {
  const lessons = LESSONS.filter((l) => track === 'all' || l.track === track);
  const piles = shuffle(lessons, rng).map((lesson) => ({ lesson, left: shuffle(lesson.quiz, rng) }));
  const out: ExamItem[] = [];
  while (out.length < size && piles.some((p) => p.left.length))
    for (const p of piles) {
      const q = p.left.pop();
      if (q && out.length < size)
        out.push({
          lesson: p.lesson,
          q,
          order: shuffle(
            q.options.map((_, i) => i),
            rng,
          ),
        });
    }
  return shuffle(out, rng);
}
