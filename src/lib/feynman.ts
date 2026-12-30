import type { Lesson } from '../lessons/types.ts';
import { mentions, plain } from './text.ts';

export interface Review {
  words: number;
  covered: string[];
  missing: { label: string; nudge: string }[];
  /** Engineering words used without explaining them. */
  jargon: string[];
  longest: number;
  verdict: 'short' | 'gaps' | 'jargon' | 'clear';
}

const MIN_WORDS = 25;

/** Words a ten-year-old would not know, on top of the lesson's own terms. */
const COMMON_JARGON = [
  'server',
  'request',
  'cache',
  'database',
  'throughput',
  'latency',
  'load balancer',
  'scale',
  'queue',
  'worker',
  'deploy',
  'rollback',
  'token',
  'timeout',
  'retry',
  'api',
  'backend',
  'cpu',
  'ram',
  'replica',
  'shard',
];

/**
 * A keyword check, not a judge: it tells which key ideas the text touches and which
 * technical words slipped in. It cannot tell whether the explanation is right.
 */
export function review(text: string, lesson: Pick<Lesson, 'explain' | 'terms'>): Review {
  const flat = plain(text);
  const words = flat ? flat.split(' ').length : 0;
  const covered: string[] = [];
  const missing: Review['missing'] = [];
  for (const idea of lesson.explain.ideas) {
    if (idea.any.some((k) => mentions(flat, k))) covered.push(idea.label);
    else missing.push({ label: idea.label, nudge: idea.nudge });
  }
  const terms = lesson.terms.flatMap((t) => t.tech.split(/[/,()]| hay /).map((x) => x.trim()));
  const jargon = [
    ...new Set(
      [...terms, ...COMMON_JARGON].filter((t) => t.length > 1 && mentions(flat, t)).map((t) => t.toLowerCase()),
    ),
  ];
  const longest = Math.max(0, ...text.split(/[.!?\n]+/).map((x) => (plain(x) ? plain(x).split(' ').length : 0)));
  const verdict = words < MIN_WORDS ? 'short' : missing.length ? 'gaps' : jargon.length ? 'jargon' : 'clear';
  return { words, covered, missing, jargon, longest, verdict };
}
