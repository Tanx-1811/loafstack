import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { LESSONS } from '../lessons/index.ts';
import type { Lesson } from '../lessons/types.ts';
import { dayNumber, gradeCard, type Card, type Grade } from '../review/cards.ts';
import { storage } from '../lib/native.ts';
import { DEFAULT_LOOK, readLook, type Look } from './look.ts';

export type Names = 'shop' | 'tech';
export type Theme = 'light' | 'dark' | 'auto';
export type TextSize = 'small' | 'normal' | 'large' | 'huge';
/** How much work the 3D scene may ask of the computer. */
export type Quality = 'auto' | 'sharp' | 'light';

export interface Preferences {
  names: Names;
  theme: Theme;
  text: TextSize;
  quality: Quality;
  look: Look;
  /** Colour sets put together by hand. */
  looks: SavedLook[];
}

export interface SavedLook {
  id: string;
  name: string;
  look: Look;
}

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

interface Progress extends Preferences {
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
  tipSeen: boolean;
  set: (patch: Partial<Preferences>) => void;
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
  hideTip: () => void;
  wipe: () => void;
}

/** Everything worth carrying to another computer. */
export type Backup = Pick<
  Progress,
  'missions' | 'answers' | 'notes' | 'cards' | 'days' | 'drafts' | 'designs' | 'nights' | 'exams'
> &
  Partial<Pick<Progress, 'look' | 'looks'>>;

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

// These have to come before the store: it reads what was saved while it is being created.
const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const keep = <T>(v: unknown, ok: (x: unknown) => boolean): Record<string, T> =>
  isMap(v) ? (Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) as Record<string, T>) : {};
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const allNum = (v: unknown, ...keys: string[]) => isMap(v) && keys.every((k) => num(v[k]));
const list = <T>(v: unknown, ok: (x: unknown) => boolean): T[] => (Array.isArray(v) ? (v.filter(ok) as T[]) : []);

export const MAX_LOOKS = 6;
const readLooks = (v: unknown): SavedLook[] =>
  list<SavedLook>(v, (x) => isMap(x) && typeof x.id === 'string' && typeof x.name === 'string')
    .slice(0, MAX_LOOKS)
    .map(({ id, name, look }) => ({ id, name: name.slice(0, 60), look: readLook(look) }));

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
      text: 'normal',
      quality: 'auto',
      look: DEFAULT_LOOK,
      looks: [],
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
      set: (patch) => set(patch),
      hideTip: () => set({ tipSeen: true }),
      wipe: () => set({ ...EMPTY }),
    }),
    {
      name: 'loafstack:v1',
      version: 1,
      storage: createJSONStorage(() => storage),
      merge: (saved, now) => {
        const s = (saved ?? {}) as Partial<Progress>;
        return { ...now, ...s, look: readLook(s.look), looks: readLooks(s.looks) };
      },
    },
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

/** The last lesson left half done, else the first untouched one. */
export function nextLesson(saved: Saved): Lesson {
  const at = (status: string) => (l: Lesson) => lessonStatus(l, saved).status === status;
  return LESSONS.findLast(at('started')) ?? LESSONS.find(at('new')) ?? LESSONS[0]!;
}

/** Days in a row up to today, or up to yesterday when today has not started yet. */
export function streakOf(days: number[], day = dayNumber()): number {
  const set = new Set(days);
  let at = set.has(day) ? day : day - 1;
  let n = 0;
  while (set.has(at--)) n++;
  return n;
}

/** The longest run of days in a row so far. */
export function longestStreak(days: number[]): number {
  const set = new Set(days);
  let best = 0;
  for (const start of set) {
    if (set.has(start - 1)) continue;
    let n = 1;
    while (set.has(start + n)) n++;
    best = Math.max(best, n);
  }
  return best;
}

const FORMAT = 'loafstack-backup';

export function backupText(saved: Backup): string {
  const keys = [...Object.keys(EMPTY), 'look', 'looks'] as (keyof Backup)[];
  const data = Object.fromEntries(keys.map((k) => [k, saved[k]]));
  return JSON.stringify({ format: FORMAT, version: 1, data }, null, 2);
}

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
    // Older files have no colours in them; those leave the present ones alone.
    ...(isMap(d.look) && { look: readLook(d.look) }),
    ...(Array.isArray(d.looks) && { looks: readLooks(d.looks) }),
  };
}

/** Which of the last seven days had some learning in them, oldest first. */
export function weekOf(days: number[], day = dayNumber()): { day: number; done: boolean }[] {
  const set = new Set(days);
  return Array.from({ length: 7 }, (_, i) => ({ day: day - 6 + i, done: set.has(day - 6 + i) }));
}
