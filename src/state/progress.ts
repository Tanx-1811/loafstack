import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LESSONS } from '../lessons/index.ts';
import type { Lesson } from '../lessons/types.ts';
import { dayNumber, gradeCard, type Card, type Grade } from '../review/cards.ts';

export type Names = 'shop' | 'tech';
export type Theme = 'light' | 'dark' | 'auto';

export interface SavedDesign {
  id: string;
  name: string;
  /** See workshop/design.ts, encode(). */
  code: string;
  params: Record<string, number>;
}

export interface NightResult {
  seconds: number;
  lost: number;
  extra: number;
  stars: number;
}

export interface ExamResult {
  day: number;
  right: number;
  total: number;
}

interface Progress {
  /** Completed missions per scene. */
  missions: Record<string, string[]>;
  /** Chosen answer per question. */
  answers: Record<string, (number | null)[]>;
  /** The learner's own explanations. */
  notes: Record<string, string>;
  /** Flash cards by term. */
  cards: Record<string, Card>;
  /** Day numbers on which something was learnt, oldest first. */
  days: number[];
  /** Unfinished drawings per brief. */
  drafts: Record<string, string>;
  designs: SavedDesign[];
  /** Best result per night on call. */
  nights: Record<string, NightResult>;
  exams: ExamResult[];
  names: Names;
  theme: Theme;
  tipSeen: boolean;
  gradeCard: (id: string, grade: Grade) => void;
  draft: (id: string, code: string | null) => void;
  saveDesign: (design: Omit<SavedDesign, 'id'>) => void;
  dropDesign: (id: string) => void;
  finishNight: (id: string, result: NightResult) => void;
  finishExam: (right: number, total: number) => void;
  restore: (saved: Backup) => void;
  addMission: (scene: string, mission: string) => void;
  answer: (lesson: string, index: number, choice: number | null) => void;
  clearAnswers: (lesson: string) => void;
  note: (lesson: string, text: string) => void;
  setNames: (names: Names) => void;
  setTheme: (theme: Theme) => void;
  hideTip: () => void;
  wipe: () => void;
}

/** Everything worth carrying to another computer. */
export type Backup = Pick<
  Progress,
  'missions' | 'answers' | 'notes' | 'cards' | 'days' | 'drafts' | 'designs' | 'nights' | 'exams'
>;

const EMPTY: Backup = {
  missions: {},
  answers: {},
  notes: {},
  cards: {},
  days: [],
  drafts: {},
  designs: [],
  nights: {},
  exams: [],
};

/** Marks today as a day of learning. */
const today = (s: Progress): Pick<Progress, 'days'> => {
  const day = dayNumber();
  return { days: s.days.at(-1) === day ? s.days : [...s.days, day].slice(-400) };
};

export const useProgress = create<Progress>()(
  persist(
    (set) => ({
      ...EMPTY,
      names: 'shop',
      theme: 'auto',
      tipSeen: false,
      addMission: (scene, mission) =>
        set((s) => {
          const list = s.missions[scene] ?? [];
          if (list.includes(mission)) return s;
          return { ...today(s), missions: { ...s.missions, [scene]: [...list, mission] } };
        }),
      answer: (lesson, index, choice) =>
        set((s) => {
          const list = [...(s.answers[lesson] ?? [])];
          while (list.length <= index) list.push(null);
          list[index] = choice;
          return { ...today(s), answers: { ...s.answers, [lesson]: list } };
        }),
      clearAnswers: (lesson) => set((s) => ({ answers: { ...s.answers, [lesson]: [] } })),
      note: (lesson, text) => set((s) => ({ notes: { ...s.notes, [lesson]: text } })),
      gradeCard: (id, grade) =>
        set((s) => ({ ...today(s), cards: { ...s.cards, [id]: gradeCard(s.cards[id], grade, dayNumber()) } })),
      draft: (id, code) =>
        set((s) => {
          const drafts = { ...s.drafts };
          if (code === null) delete drafts[id];
          else drafts[id] = code;
          return { drafts };
        }),
      saveDesign: (design) =>
        set((s) => ({ designs: [...s.designs, { ...design, id: `${Date.now().toString(36)}` }].slice(-30) })),
      dropDesign: (id) => set((s) => ({ designs: s.designs.filter((d) => d.id !== id) })),
      finishNight: (id, result) =>
        set((s) => {
          const best = s.nights[id];
          const better =
            !best || result.stars > best.stars || (result.stars === best.stars && result.seconds < best.seconds);
          return { ...today(s), nights: better ? { ...s.nights, [id]: result } : s.nights };
        }),
      finishExam: (right, total) =>
        set((s) => ({ ...today(s), exams: [...s.exams, { day: dayNumber(), right, total }].slice(-50) })),
      restore: (saved) => set({ ...EMPTY, ...saved }),
      setNames: (names) => set({ names }),
      setTheme: (theme) => set({ theme }),
      hideTip: () => set({ tipSeen: true }),
      wipe: () => set({ ...EMPTY }),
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

/** Days in a row up to today, or up to yesterday when today has not started yet. */
export function streakOf(days: number[], day = dayNumber()): number {
  const set = new Set(days);
  let at = set.has(day) ? day : day - 1;
  let n = 0;
  while (set.has(at--)) n++;
  return n;
}

const FORMAT = 'loafstack-backup';

export function backupText(saved: Backup): string {
  const data = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, saved[k as keyof Backup]]));
  return JSON.stringify({ format: FORMAT, version: 1, data }, null, 2);
}

const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const keep = <T>(v: unknown, ok: (x: unknown) => boolean): Record<string, T> =>
  isMap(v) ? (Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) as Record<string, T>) : {};
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const allNum = (v: unknown, ...keys: string[]) => isMap(v) && keys.every((k) => num(v[k]));
const list = <T>(v: unknown, ok: (x: unknown) => boolean): T[] => (Array.isArray(v) ? (v.filter(ok) as T[]) : []);

/** Reads a backup file. Anything unexpected inside is dropped rather than trusted; null means not a backup at all. */
export function readBackup(text: string): Backup | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isMap(raw) || raw.format !== FORMAT || !isMap(raw.data)) return null;
  const d = raw.data;
  return {
    missions: keep(d.missions, (v) => Array.isArray(v) && v.every((x) => typeof x === 'string')),
    answers: keep(d.answers, (v) => Array.isArray(v) && v.every((x) => x === null || num(x))),
    notes: keep(d.notes, (v) => typeof v === 'string'),
    cards: keep(d.cards, (v) => allNum(v, 'box', 'due')),
    days: list<number>(d.days, num).sort((a, b) => a - b),
    drafts: keep(d.drafts, (v) => typeof v === 'string'),
    designs: list(
      d.designs,
      (v) =>
        isMap(v) &&
        ['id', 'name', 'code'].every((k) => typeof v[k] === 'string') &&
        isMap(v.params) &&
        Object.values(v.params).every(num),
    ),
    nights: keep(d.nights, (v) => allNum(v, 'seconds', 'lost', 'extra', 'stars')),
    exams: list(d.exams, (v) => allNum(v, 'day', 'right', 'total')),
  };
}
