import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LESSONS } from '../lessons/index.ts';
import type { Lesson } from '../lessons/types.ts';

export type Names = 'shop' | 'tech';
export type Theme = 'light' | 'dark' | 'auto';

interface Progress {
  /** Completed missions per scene. */
  missions: Record<string, string[]>;
  /** Chosen answer per question. */
  answers: Record<string, (number | null)[]>;
  /** The learner's own explanations. */
  notes: Record<string, string>;
  names: Names;
  theme: Theme;
  tipSeen: boolean;
  addMission: (scene: string, mission: string) => void;
  answer: (lesson: string, index: number, choice: number | null) => void;
  clearAnswers: (lesson: string) => void;
  note: (lesson: string, text: string) => void;
  setNames: (names: Names) => void;
  setTheme: (theme: Theme) => void;
  hideTip: () => void;
  wipe: () => void;
}

export const useProgress = create<Progress>()(
  persist(
    (set) => ({
      missions: {},
      answers: {},
      notes: {},
      names: 'shop',
      theme: 'auto',
      tipSeen: false,
      addMission: (scene, mission) =>
        set((s) => {
          const list = s.missions[scene] ?? [];
          return list.includes(mission) ? s : { missions: { ...s.missions, [scene]: [...list, mission] } };
        }),
      answer: (lesson, index, choice) =>
        set((s) => {
          const list = [...(s.answers[lesson] ?? [])];
          while (list.length <= index) list.push(null);
          list[index] = choice;
          return { answers: { ...s.answers, [lesson]: list } };
        }),
      clearAnswers: (lesson) => set((s) => ({ answers: { ...s.answers, [lesson]: [] } })),
      note: (lesson, text) => set((s) => ({ notes: { ...s.notes, [lesson]: text } })),
      setNames: (names) => set({ names }),
      setTheme: (theme) => set({ theme }),
      hideTip: () => set({ tipSeen: true }),
      wipe: () => set({ missions: {}, answers: {}, notes: {} }),
    }),
    { name: 'loafstack:v1', version: 1 },
  ),
);

export type Status = 'new' | 'started' | 'done';

type Saved = Pick<Progress, 'missions' | 'answers' | 'notes'>;

export function lessonStatus(lesson: Lesson, saved: Saved): { status: Status; missions: number; right: number } {
  const missions = (saved.missions[lesson.id] ?? []).filter((id) => lesson.missions.some((m) => m.id === id)).length;
  const answers = saved.answers[lesson.id] ?? [];
  const right = lesson.quiz.filter((q, i) => answers[i] === q.answer).length;
  const done = missions === lesson.missions.length && right === lesson.quiz.length;
  const started = missions > 0 || answers.some((a) => a !== null && a !== undefined) || Boolean(saved.notes[lesson.id]);
  return { status: done ? 'done' : started ? 'started' : 'new', missions, right };
}

/** The lesson to suggest next: the first one not finished yet. */
export const nextLesson = (saved: Saved): Lesson =>
  LESSONS.find((l) => lessonStatus(l, saved).status !== 'done') ?? LESSONS[0]!;
