import type { Sim } from '../sim/engine.ts';
import type { Entity, NodeDef } from '../sim/types.ts';

export interface Spot {
  x: number;
  y: number;
  z: number;
  /** 0 hides the figure, 1 is full size. */
  scale: number;
}

export const isParcel = (e: Entity): boolean => e.look === 'parcel' || e.look === 'ticket' || e.look === 'sync';

const PER_ROW = 9;

function queueSpot(node: NodeDef, index: number, parcel: boolean, out: Spot): Spot {
  if (node.model === 'rail') {
    // Tickets hang on the three wires, then double up behind them.
    const i = index % 42;
    out.x = node.x - 0.1 + Math.floor(i / 21) * 0.22;
    out.y = 1.62 - (Math.floor(i / 7) % 3) * 0.48;
    out.z = node.z - 1.2 + (i % 7) * 0.4;
    out.scale = index < 42 ? 1 : 0;
    return out;
  }
  if (parcel) {
    const i = index % 18;
    out.x = node.x - 1.35 - (i % 3) * 0.34;
    out.y = 0.17 + Math.floor(i / 9) * 0.32;
    out.z = node.z - 0.34 + (Math.floor(i / 3) % 3) * 0.34;
    out.scale = index < 18 ? 1 : 0;
    return out;
  }
  const row = Math.floor(index / PER_ROW);
  const col = index % PER_ROW;
  out.x = node.x - 2.1 - (row % 2 ? PER_ROW - 1 - col : col) * 0.48;
  out.y = 0;
  out.z = node.z + (row === 0 ? 0 : row % 2 ? Math.ceil(row / 2) : -row / 2) * 0.55;
  out.scale = row < 5 ? 1 : 0;
  return out;
}

function counterSpot(node: NodeDef, slot: number, out: Spot): Spot {
  const slots = Number.isFinite(node.slots) ? (node.slots ?? 1) : 4;
  const perRow = Math.min(4, slots);
  const i = slot % perRow;
  const row = Math.floor(slot / perRow) % 4;
  out.x = node.x - 1.05 - row * 0.44;
  out.y = 0;
  out.z = node.z + (i - (perRow - 1) / 2) * 0.46;
  out.scale = 1;
  return out;
}

/** Where a figure should be standing right now, given what the simulation says it is doing. */
export function spotOf(e: Entity, s: Sim, out: Spot): Spot {
  const node = s.nodes.get(e.node);
  const parcel = isParcel(e);
  out.scale = 1;
  switch (e.state) {
    case 'queue': {
      if (!node) break;
      return queueSpot(node, Math.max(0, s.rt(e.node).queue.indexOf(e.id)), parcel, out);
    }
    case 'serve':
    case 'wait':
      if (!node) break;
      if (parcel) {
        out.x = node.x - 0.5;
        out.y = 0.5;
        out.z = node.z;
        out.scale = 0;
        return out;
      }
      return counterSpot(node, Math.max(0, e.slot), out);
    case 'leave': {
      const k = Math.min(1, (s.t - e.t0) / Math.max(0.01, 1.1));
      out.x = e.x;
      out.y = 0;
      out.z = e.z;
      out.scale = parcel ? 0 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      return out;
    }
  }
  out.x = e.x;
  out.y = parcel ? 0.55 : 0;
  out.z = e.z;
  return out;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Ground corners of every building, for framing the camera tightly. */
  points: [number, number][];
}

export function boundsOf(s: Sim): Bounds {
  const b: Bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, points: [] };
  const grow = (x: number, z: number, rx: number, rz: number) => {
    b.minX = Math.min(b.minX, x - rx);
    b.maxX = Math.max(b.maxX, x + rx);
    b.minZ = Math.min(b.minZ, z - rz);
    b.maxZ = Math.max(b.maxZ, z + rz);
    b.points.push([x - rx, z - rz], [x + rx, z - rz], [x - rx, z + rz], [x + rx, z + rz]);
  };
  for (const n of s.world.nodes) grow(n.x, n.z, 1.7, 1.6);
  for (const src of s.world.sources) grow(src.x, src.z, 1.3, 1.4);
  return b;
}

/** A sign on screen, in pixels; `bottom` grows downwards. */
export interface Label {
  left: number;
  bottom: number;
  w: number;
  h: number;
}

const GAP = 3;
const MAX_LIFT = 72;

/** How far to raise each sign so that it clears those in front of it. The nearest keep their place. */
export function liftLabels(list: readonly Label[]): number[] {
  const lifts = list.map(() => 0);
  const order = list.map((_, i) => i).sort((a, b) => list[b]!.bottom - list[a]!.bottom);
  const placed: { left: number; right: number; top: number; bottom: number }[] = [];
  for (const i of order) {
    const l = list[i]!;
    const right = l.left + l.w;
    let bottom = l.bottom;
    // Clearing one sign can run into the next, so look again after each move.
    for (let again = true; again && l.bottom - bottom <= MAX_LIFT;) {
      again = false;
      for (const p of placed) {
        if (l.left >= p.right + GAP || right + GAP <= p.left || bottom - l.h >= p.bottom + GAP || bottom + GAP <= p.top)
          continue;
        bottom = p.top - GAP;
        again = true;
      }
    }
    // With nowhere to go nearby, better to overlap than to float away from its building.
    const lift = l.bottom - bottom <= MAX_LIFT ? l.bottom - bottom : 0;
    lifts[i] = lift;
    placed.push({ left: l.left, right, top: l.bottom - lift - l.h, bottom: l.bottom - lift });
  }
  return lifts;
}
