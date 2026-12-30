import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Entity } from '../sim/types.ts';
import type { Session } from '../state/session.ts';
import { isParcel, spotOf, type Spot } from './layout.ts';
import { C, SHIRTS } from './palette.ts';

const MAX = 720;

const geo = {
  body: new THREE.CylinderGeometry(0.13, 0.19, 0.56, 12).translate(0, 0.36, 0),
  head: new THREE.SphereGeometry(0.155, 14, 10).translate(0, 0.79, 0),
  hat: new THREE.ConeGeometry(0.3, 0.19, 14).translate(0, 0.97, 0),
  loaf: new THREE.SphereGeometry(0.5, 10, 8).scale(0.44, 0.16, 0.18).translate(0.18, 0.5, 0.2),
  parcel: new THREE.BoxGeometry(0.28, 0.24, 0.28),
  ticket: new THREE.BoxGeometry(0.04, 0.36, 0.28),
  recipe: new THREE.BoxGeometry(0.07, 0.62, 0.48).translate(0, 0.45, 0),
};

const lambert = () => new THREE.MeshLambertMaterial({ color: '#ffffff' });

const LOAF_COLOR = new THREE.Color(C.bread);
const SHIRT_COLORS = SHIRTS.map((c) => new THREE.Color(c));
const COL = {
  skin: new THREE.Color(C.skin),
  angry: new THREE.Color(C.red),
  hat: new THREE.Color(C.lemon),
  staff: new THREE.Color(C.blue),
  bad: new THREE.Color('#2b3142'),
  badHat: new THREE.Color(C.red),
  parcel: new THREE.Color(C.wood),
  back: new THREE.Color(C.bread),
  sync: new THREE.Color(C.green),
  ticket: new THREE.Color(C.yellow),
  recipe: new THREE.Color('#ffffff'),
  recipeBad: new THREE.Color('#ff9d94'),
  failed: new THREE.Color('#b9444a'),
};

/** Staff wear the colour of the shop. */
export const dress = (color: string) => void COL.staff.set(color);

interface Seen {
  x: number;
  y: number;
  z: number;
  turn: number;
  tick: number;
}

type LayerName = keyof typeof geo;
const LAYERS = Object.keys(geo) as LayerName[];

/** Everyone and everything that moves, drawn in seven instanced batches. */
export function Crowd({ session, calm }: { session: Session; calm: boolean }) {
  const refs = useRef<Partial<Record<LayerName, THREE.InstancedMesh>>>({});
  const seen = useRef(new Map<number, Seen>());
  const tick = useRef(0);
  const tools = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      up: new THREE.Vector3(0, 1, 0),
      p: new THREE.Vector3(),
      s: new THREE.Vector3(),
      c: new THREE.Color(),
      spot: { x: 0, y: 0, z: 0, scale: 1 } as Spot,
    }),
    [],
  );
  const materials = useMemo(
    () => Object.fromEntries(LAYERS.map((l) => [l, lambert()])) as unknown as Record<LayerName, THREE.Material>,
    [],
  );
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = session.sim;
    const stamp = ++tick.current;
    const count = Object.fromEntries(LAYERS.map((l) => [l, 0])) as Record<LayerName, number>;
    const { m, q, up, p, s: size, c, spot } = tools;

    const put = (layer: LayerName, color: THREE.Color) => {
      const mesh = refs.current[layer];
      const i = count[layer];
      if (!mesh || i >= MAX) return;
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color);
      count[layer]++;
    };

    for (const e of s.entities.values()) {
      spotOf(e, s, spot);
      let v = seen.current.get(e.id);
      if (!v) {
        v = { x: e.fromX, y: spot.y, z: e.fromZ, turn: 0, tick: stamp };
        if (isParcel(e)) v.y = 0.5;
        seen.current.set(e.id, v);
      }
      v.tick = stamp;
      const pull = 1 - Math.exp(-dt * session.speed * (e.state === 'walk' ? 16 : 9));
      const dx = spot.x - v.x;
      const dz = spot.z - v.z;
      v.x += dx * pull;
      v.y += (spot.y - v.y) * pull;
      v.z += dz * pull;
      const moving = Math.hypot(dx, dz) > 0.05;
      if (moving) {
        const want = Math.atan2(-dz, dx);
        const diff = Math.atan2(Math.sin(want - v.turn), Math.cos(want - v.turn));
        v.turn += diff * Math.min(1, dt * 12);
      }
      if (spot.scale <= 0.01) continue;
      const hop = moving && !calm && !isParcel(e) ? Math.abs(Math.sin(s.t * 11 + e.id)) * 0.09 : 0;
      p.set(v.x, v.y + hop, v.z);
      q.setFromAxisAngle(up, e.look === 'ticket' || isParcel(e) ? 0 : v.turn);
      size.setScalar(spot.scale);
      m.compose(p, q, size);
      draw(e, put, c, s.t, s.nodes.get(e.node)?.patience);
    }

    for (const [id, v] of seen.current) if (v.tick !== stamp) seen.current.delete(id);
    for (const l of LAYERS) {
      const mesh = refs.current[l];
      if (!mesh) continue;
      mesh.count = count[l];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return LAYERS.map((l) => (
    <instancedMesh
      key={l}
      ref={(mesh) => {
        if (mesh) refs.current[l] = mesh;
      }}
      args={[geo[l], materials[l], MAX]}
      castShadow
      frustumCulled={false}
      raycast={() => null}
    />
  ));
}

function draw(
  e: Entity,
  put: (layer: LayerName, color: THREE.Color) => void,
  c: THREE.Color,
  t: number,
  patience: number | undefined,
): void {
  switch (e.look) {
    case 'parcel':
      return put('parcel', e.returning ? (e.result === 'ok' ? COL.back : COL.failed) : COL.parcel);
    case 'sync':
      return put('parcel', COL.sync);
    case 'ticket':
      return put('ticket', COL.ticket);
    case 'recipe':
      return put('recipe', e.outcome === 'fail' ? COL.failed : e.data.loi ? COL.recipeBad : COL.recipe);
  }
  const lost = e.state === 'leave' && e.outcome !== 'ok';
  const shirt = e.look === 'bad' ? COL.bad : e.look === 'staff' ? COL.staff : SHIRT_COLORS[e.id % SHIRT_COLORS.length]!;
  put('body', lost && e.look !== 'bad' ? COL.failed : shirt);
  // Faces redden while people wait.
  const wait = e.state === 'queue' ? Math.min(1, (t - e.since) / (patience ?? 12)) : lost ? 0.7 : 0;
  put('head', c.copy(COL.skin).lerp(COL.angry, wait * 0.8));
  if (e.look === 'bad') put('hat', COL.badHat);
  else if (e.id % 5 < 2) put('hat', COL.hat);
  if (e.state === 'leave' && e.outcome === 'ok') put('loaf', LOAF_COLOR);
}
