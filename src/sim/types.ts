import type { Sim } from './engine.ts';

export interface Vec2 {
  x: number;
  z: number;
}

export type ParamValue = number | boolean | string;
export type Params = Record<string, ParamValue>;

/** What a station decides once it has dealt with a visitor. */
export type Step =
  /** Move on to another station and free the slot here. */
  | { t: 'go'; to: string }
  /** Keep the slot and wait for an answer from one or several other stations. */
  | { t: 'call'; to: string | string[]; timeout?: number }
  | { t: 'ok' }
  /** Turned away or broken. Counts as an error for ordinary visitors. */
  | { t: 'fail'; code: string }
  /** Correctly refused (a bad recipe caught by a test, a stranger stopped at the door). Never an error. */
  | { t: 'block'; code: string };

export type CallResult = 'ok' | 'fail' | 'timeout';

export type EntityState = 'walk' | 'queue' | 'serve' | 'wait' | 'leave';

export type Look = 'guest' | 'staff' | 'bad' | 'parcel' | 'ticket' | 'sync' | 'recipe';

export interface Entity {
  id: number;
  look: Look;
  /** Free-form tag used by lessons to branch and to count. */
  kind: string;
  // Lessons attach whatever they need to a visitor.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any>;
  born: number;
  source: string;
  /** Hostile visitors are left out of the customer metrics. */
  evil: boolean;
  /** Background work: not a customer, so not part of the customer metrics either. */
  job: boolean;
  parent?: number;
  /** How many answers this visitor is still waiting for. */
  pending: number;
  callId: number;
  worst: CallResult;
  deadline: number;
  returning: boolean;
  result: CallResult;
  state: EntityState;
  node: string;
  since: number;
  until: number;
  slot: number;
  x: number;
  y: number;
  z: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  t0: number;
  t1: number;
  outcome?: 'ok' | 'fail' | 'block';
  /** Where this visitor's time went. Parcels write into the trace of whoever sent them. */
  trace: Span[];
  depth: number;
  open: number;
}

/** One stretch of a journey: walking to, queueing at, being served at, or waiting on somebody else. */
export interface Span {
  node: string;
  kind: 'walk' | 'queue' | 'serve' | 'wait';
  t0: number;
  /** Infinity while it is still going on. */
  t1: number;
  depth: number;
}

export interface Trace {
  id: number;
  kind: string;
  evil: boolean;
  t0: number;
  t1: number;
  outcome: 'ok' | 'fail' | 'block';
  code: string;
  spans: Span[];
}

export interface SimEvent {
  t: number;
  tone: 'info' | 'good' | 'bad';
  text: string;
}

export type ModelKind =
  | 'cart'
  | 'balancer'
  | 'cabinet'
  | 'warehouse'
  | 'annex'
  | 'rail'
  | 'oven'
  | 'kiosk'
  | 'supplier'
  | 'gate'
  | 'vault'
  | 'bench'
  | 'bell'
  | 'road';

export interface NodeDef {
  id: string;
  model: ModelKind;
  x: number;
  z: number;
  /** Name inside the bread-shop story. */
  shop: string;
  /** Name an engineer would use. */
  tech: string;
  /** One or two sentences shown when the station is selected. */
  about: string;
  slots?: number;
  service?: number | ((e: Entity, s: Sim) => number);
  queueCap?: number;
  /** Seconds a visitor will stand in line here before giving up. */
  patience?: number;
  cost?: number;
  killable?: boolean;
  /** Colour group, e.g. the version a cart is running. */
  tone?: 'blue' | 'green' | 'plain';
  /** Drawn faded: warming up, or taken out of rotation. */
  ghost?: boolean;
  enter?: (e: Entity, s: Sim) => Step | undefined;
  run?: (e: Entity, s: Sim) => Step;
  resume?: (e: Entity, s: Sim, result: CallResult) => Step;
  /** What happens to work in progress when the station goes down. */
  onKill?: (e: Entity, s: Sim) => Step;
  /** Turns the station into a holding line: visitors wait until this names a free destination. */
  pull?: (e: Entity, s: Sim) => string | null;
}

export interface SourceDef {
  id: string;
  x: number;
  z: number;
  shop: string;
  tech: string;
  /** What stands where visitors come from. */
  model?: 'alley' | 'bank' | 'bush';
  rate: number | ((s: Sim) => number);
  spawn: (s: Sim) => SpawnSpec | SpawnSpec[];
}

export interface SpawnSpec {
  to: string;
  kind?: string;
  look?: Look;
  evil?: boolean;
  job?: boolean;
  data?: Record<string, unknown>;
}

export interface World {
  nodes: NodeDef[];
  sources: SourceDef[];
  /** Paths painted on the ground. */
  links: [string, string][];
  tick?: (s: Sim, dt: number) => void;
  /** Fixed seconds per trip. Without it the time follows the distance drawn on the map. */
  hop?: { walk: number; parcel: number };
}

/** Lesson scratch space that survives parameter changes but not a reset. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Memory = Record<string, any>;

export type WorldFactory = (p: Params, mem: Memory) => World;

export interface NodeRuntime {
  queue: number[];
  busy: number;
  slots: (number | null)[];
  inbound: number;
  down: boolean;
  downSince: number;
  /** Smoothed share of time the slots are occupied, 0..1. */
  util: number;
  handled: number;
  bornAt: number;
}
