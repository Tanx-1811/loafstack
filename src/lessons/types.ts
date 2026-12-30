import type { Sim, Snapshot } from '../sim/engine.ts';
import type { ParamValue, Params, WorldFactory } from '../sim/types.ts';

export type TrackId = 'system' | 'delivery' | 'security';

export interface Track {
  id: TrackId;
  title: string;
  blurb: string;
}

interface ParamBase {
  id: string;
  /** Label in the bread-shop story. */
  shop: string;
  /** Label an engineer would use. */
  tech: string;
  help?: string;
}

export type ParamDef = ParamBase &
  (
    | { type: 'range'; min: number; max: number; step: number; def: number; format?: (v: number) => string }
    | { type: 'toggle'; def: boolean }
    | { type: 'choice'; def: string; options: { v: string; label: string }[] }
  );

export interface ActionDef {
  id: string;
  label: string;
  tone?: 'plain' | 'danger';
  run: (s: Sim) => void;
}

export type Tone = 'ok' | 'warn' | 'bad';

export interface Readout {
  id: string;
  shop: string;
  tech: string;
  value: (s: Sim, snap: Snapshot) => string;
  tone?: (s: Sim, snap: Snapshot) => Tone | undefined;
  spark?: (s: Sim, snap: Snapshot) => number;
}

export type DemoStep =
  | { set: Params; say?: string }
  | { act: string; say?: string }
  | { kill: string; say?: string }
  | { revive: string; say?: string }
  | { wait: number };

export interface Mission {
  id: string;
  text: string;
  hint: string;
  /** Seconds the condition has to stay true. */
  hold?: number;
  check: (s: Sim, snap: Snapshot) => boolean;
  /** Steps that solve the mission; used by "Làm mẫu" and by the tests. */
  demo: DemoStep[];
}

export interface Term {
  shop: string;
  tech: string;
  text: string;
}

export interface Question {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface Idea {
  label: string;
  /** Any of these (accents ignored) counts as having mentioned the idea. */
  any: string[];
  nudge: string;
}

export type LabId = 'capacity' | 'nines' | 'jwt' | 'sql' | 'hmac';

export interface Lesson {
  id: string;
  track: TrackId;
  title: string;
  /** The engineering topic, shown next to the story title. */
  topic: string;
  /** Customers per day this chapter is about; only the System Design track has one. */
  scale?: string;
  minutes: number;
  story: string[];
  question: string;
  world: WorldFactory;
  params: ParamDef[];
  actions?: ActionDef[];
  readouts: Readout[];
  missions: Mission[];
  terms: Term[];
  tradeoffs: string[];
  myth: { wrong: string; right: string };
  code?: { lang: string; title: string; text: string };
  lab?: LabId;
  explain: { prompt: string; ideas: Idea[]; sample: string };
  quiz: Question[];
}

export const defaults = (lesson: Pick<Lesson, 'params'>): Params =>
  Object.fromEntries(lesson.params.map((p) => [p.id, p.def as ParamValue]));
