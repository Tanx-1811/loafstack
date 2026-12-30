import { TERMS, type GlossaryEntry } from '../lessons/index.ts';

export interface Card {
  /** How many times in a row it was remembered, up to the last interval. */
  box: number;
  /** Day number it comes back on. */
  due: number;
}

export type Grade = 'again' | 'hard' | 'good';

/** Days until a card returns, per box. */
export const INTERVALS = [0, 1, 3, 7, 16, 35];
export const NEW_PER_DAY = 12;

export const cardId = (g: GlossaryEntry): string => `${g.lesson.id}:${g.tech}`;

/** Local calendar day as a number, so a card due "tomorrow" is due after midnight. */
export const dayNumber = (d = new Date()): number =>
  Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

export function gradeCard(card: Card | undefined, grade: Grade, today: number): Card {
  const box = card?.box ?? 0;
  if (grade === 'again') return { box: 0, due: today };
  const next = grade === 'hard' ? Math.max(1, box) : Math.min(INTERVALS.length - 1, box + 1);
  return { box: next, due: today + INTERVALS[next]! };
}

export interface Deck {
  due: GlossaryEntry[];
  fresh: GlossaryEntry[];
}

/** Cards to go through today: those that came back first, then a few new ones. */
export function deckOf(
  cards: Record<string, Card>,
  today: number,
  pool: GlossaryEntry[] = TERMS,
  room = NEW_PER_DAY,
): Deck {
  const due = pool
    .filter((g) => (cards[cardId(g)]?.due ?? Infinity) <= today)
    .sort((a, b) => cards[cardId(a)]!.due - cards[cardId(b)]!.due);
  const fresh = pool.filter((g) => !cards[cardId(g)]).slice(0, Math.max(0, room));
  return { due, fresh };
}

/** Terms of the lessons this person has touched; the ones worth asking about first. */
export function metTerms(s: { missions: Record<string, string[]>; answers: Record<string, (number | null)[]> }) {
  return TERMS.filter((g) => s.missions[g.lesson.id]?.length || s.answers[g.lesson.id]?.some((a) => a !== null));
}
