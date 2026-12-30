import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRng } from '../sim/rng.ts';
import type { NodeDef } from '../sim/types.ts';
import type { Session } from '../state/session.ts';
import { useSession } from '../ui/hooks.ts';
import { Crowd } from './Crowd.tsx';
import { boundsOf, type Bounds } from './layout.ts';
import { lamp, modelOf, motorbike, sourceModel, tree, tubeHouse } from './models.ts';
import { DAY, NIGHT, type ScenePalette } from './palette.ts';
import type { Baked } from './parts.ts';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface StageProps {
  session: Session;
  dark: boolean;
  /** Let the visitor turn and zoom the camera. */
  interactive?: boolean;
  /** Drawing stops while the stage is off screen. */
  active?: boolean;
  calm?: boolean;
  insets?: Insets;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  labels?: RefObject<Map<string, HTMLElement>>;
  /** Raise this number to bring the camera back to its starting point. */
  recentre?: number;
  onReady?: () => void;
}

const VIEW = new THREE.Vector3(-0.3, 0.8, 1).normalize();
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const ghostMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.38 });
const brokenMaterial = new THREE.MeshLambertMaterial({ color: '#6d7688' });
const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
const lampPool = new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.2, depthWrite: false });
const PUFFS = 6;
const brokenGlow = new THREE.MeshBasicMaterial({ color: '#3a4152' });

export function Stage(props: StageProps) {
  const p = props.dark ? NIGHT : DAY;
  return (
    <Canvas
      flat
      shadows={{ type: THREE.PCFShadowMap }}
      dpr={[1, 2]}
      frameloop={props.active === false ? 'never' : 'always'}
      camera={{ fov: 26, near: 1, far: 200, position: [-14, 26, 32] }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => props.onSelect?.(null)}
      onCreated={() => props.onReady?.()}
      aria-hidden
    >
      <color attach="background" args={[p.sky]} />
      <fog attach="fog" args={[p.sky, 62, 120]} />
      <hemisphereLight args={[p.night ? '#ccd9ff' : '#ffffff', p.ground, p.fill]} />
      <Sun palette={p} />
      <World {...props} palette={p} />
    </Canvas>
  );
}

function Sun({ palette }: { palette: ScenePalette }) {
  return (
    <directionalLight
      position={[-13, 24, 11]}
      intensity={palette.sun}
      color={palette.night ? '#d3dfff' : '#fff6e6'}
      castShadow
      shadow-mapSize={[2048, 2048]}
      shadow-bias={-0.0006}
      shadow-normalBias={0.03}
      shadow-camera-left={-24}
      shadow-camera-right={24}
      shadow-camera-top={22}
      shadow-camera-bottom={-22}
      shadow-camera-far={70}
    />
  );
}

function World({
  session,
  palette,
  calm = false,
  interactive = true,
  insets = NO_INSETS,
  selected,
  onSelect,
  labels,
  recentre,
}: StageProps & { palette: ScenePalette }) {
  useSession(session);
  const revision = session.sim.revision;
  const sim = session.sim;
  // The simulation mutates in place; its revision says when the map changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bounds = useMemo(() => boundsOf(sim), [sim, revision]);

  useFrame((_, dt) => session.frame(dt), -1);

  return (
    <>
      <Ground palette={palette} bounds={bounds} />
      <Paths session={session} palette={palette} />
      <Neighbourhood bounds={bounds} night={palette.night} />
      {sim.world.sources.map((src) => (
        <Building key={src.id} model={sourceModel(src.model)} x={src.x} z={src.z} calm={calm} />
      ))}
      {sim.world.nodes.map((n) => (
        <Station
          key={n.id}
          node={n}
          down={sim.isDown(n.id)}
          ringing={n.model === 'bell' ? () => Boolean(session.sim.mem.ringing) : undefined}
          selected={selected === n.id}
          onSelect={onSelect}
          calm={calm}
        />
      ))}
      {sim.world.nodes
        .filter((n) => n.model === 'oven')
        .map((n) => (
          <Fire key={n.id} x={n.x} z={n.z} on={() => Boolean(session.sim.mem.fire)} calm={calm} />
        ))}
      <Crowd session={session} calm={calm} />
      <Rig bounds={bounds} insets={insets} interactive={interactive} recentre={recentre ?? 0} calm={calm} />
      {labels && <LabelPins session={session} labels={labels} />}
    </>
  );
}

function Ground({ palette, bounds }: { palette: ScenePalette; bounds: Bounds }) {
  const pad = 1.1;
  const w = bounds.maxX - bounds.minX + pad * 2;
  const d = bounds.maxZ - bounds.minZ + pad * 2;
  const shape = useMemo(() => {
    const r = 1.6;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -d / 2);
    s.lineTo(w / 2 - r, -d / 2);
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    s.lineTo(w / 2, d / 2 - r);
    s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
    s.lineTo(-w / 2 + r, d / 2);
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    s.lineTo(-w / 2, -d / 2 + r);
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    return s;
  }, [w, d]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.14} receiveShadow raycast={() => null}>
        <circleGeometry args={[130, 48]} />
        <meshLambertMaterial color={palette.ground} />
      </mesh>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[(bounds.minX + bounds.maxX) / 2, -0.13, (bounds.minZ + bounds.maxZ) / 2]}
        receiveShadow
        raycast={() => null}
      >
        <extrudeGeometry args={[shape, { depth: 0.13, bevelEnabled: false, curveSegments: 10 }]} />
        <meshLambertMaterial color={palette.slab} />
      </mesh>
    </>
  );
}

function Paths({ session, palette }: { session: Session; palette: ScenePalette }) {
  const sim = session.sim;
  const at = new Map<string, { x: number; z: number }>();
  for (const s of sim.world.sources) at.set(s.id, s);
  for (const n of sim.world.nodes) at.set(n.id, n);
  return sim.world.links.map(([a, b], i) => {
    const from = at.get(a);
    const to = at.get(b);
    if (!from || !to) return null;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    return (
      <mesh
        key={`${a}-${b}`}
        position={[(from.x + to.x) / 2, 0.006 + i * 0.0006, (from.z + to.z) / 2]}
        rotation-y={-Math.atan2(dz, dx)}
        receiveShadow
        raycast={() => null}
      >
        <boxGeometry args={[Math.hypot(dx, dz), 0.012, 0.74]} />
        <meshLambertMaterial color={palette.path} />
      </mesh>
    );
  });
}

function Shape({ model, solid, glow }: { model: Baked; solid: THREE.Material; glow: THREE.Material }) {
  return (
    <>
      {model.solid && <mesh geometry={model.solid} material={solid} castShadow receiveShadow />}
      {model.glow && <mesh geometry={model.glow} material={glow} />}
    </>
  );
}

const easeOutBack = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

function usePop(calm: boolean) {
  const ref = useRef<THREE.Group>(null);
  const age = useRef(calm ? 1 : 0);
  useFrame((_, dt) => {
    if (!ref.current || age.current >= 1) return;
    age.current = Math.min(1, age.current + dt * 2.2);
    ref.current.scale.setScalar(Math.max(0.001, easeOutBack(age.current)));
  });
  return ref;
}

function Building({ model, x, z, calm }: { model: Baked; x: number; z: number; calm: boolean }) {
  const ref = usePop(calm);
  return (
    <group ref={ref} position={[x, 0, z]}>
      <Shape model={model} solid={solidMaterial} glow={glowMaterial} />
    </group>
  );
}

function Station({
  node,
  down,
  ringing,
  selected,
  onSelect,
  calm,
}: {
  node: NodeDef;
  down: boolean;
  ringing?: () => boolean;
  selected: boolean;
  onSelect?: (id: string | null) => void;
  calm: boolean;
}) {
  const ref = usePop(calm);
  const sway = useRef<THREE.Group>(null);
  const model = modelOf(node);
  useFrame(({ clock }) => {
    if (!sway.current) return;
    sway.current.rotation.z = ringing?.() && !calm ? Math.sin(clock.elapsedTime * 38) * 0.09 : 0;
  });
  const solid = down ? brokenMaterial : node.ghost ? ghostMaterial : solidMaterial;
  return (
    <group
      ref={ref}
      position={[node.x, 0, node.z]}
      onClick={
        onSelect &&
        ((ev: ThreeEvent<MouseEvent>) => {
          ev.stopPropagation();
          onSelect(selected ? null : node.id);
        })
      }
      onPointerOver={onSelect && (() => void (document.body.style.cursor = 'pointer'))}
      onPointerOut={onSelect && (() => void (document.body.style.cursor = ''))}
    >
      <group ref={sway} rotation-x={down ? 0.1 : 0} position-y={down ? -0.06 : 0}>
        <Shape model={model} solid={solid} glow={down ? brokenGlow : glowMaterial} />
      </group>
      {selected && (
        <mesh rotation-x={-Math.PI / 2} position-y={0.04}>
          <ringGeometry args={[1.55, 1.72, 48]} />
          <meshBasicMaterial color="#2457e6" />
        </mesh>
      )}
    </group>
  );
}

/** Tube houses behind the street, trees and lamps around it. Seeded, so it never jumps around. */
function Neighbourhood({ bounds, night }: { bounds: Bounds; night: boolean }) {
  const key = [bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ].map(Math.round).join();
  const things = useMemo(() => {
    const [minX, maxX, minZ, maxZ] = key.split(',').map(Number) as [number, number, number, number];
    const rng = createRng(11);
    const out: { id: string; model: Baked; x: number; z: number; turn: number }[] = [];
    let i = 0;
    for (let x = minX - 13; x < maxX + 17; x += 1.86) {
      i++;
      if (i % 7 === 0) {
        out.push({ id: `gap${i}`, model: tree(1), x, z: minZ - 3.6, turn: rng() * 6 });
        continue;
      }
      out.push({ id: `h${i}`, model: tubeHouse((i * 7) % 12), x, z: minZ - 4.4 - rng() * 0.3, turn: 0 });
    }
    for (let j = 0; j < 22; j++) {
      const side = j % 2 ? 1 : -1;
      out.push({
        id: `t${j}`,
        model: tree(j),
        x: side > 0 ? maxX + 2.8 + rng() * 11 : minX - 2.8 - rng() * 9,
        z: minZ - 1 + rng() * (maxZ - minZ + 5),
        turn: rng() * 6,
      });
    }
    const span = maxX - minX;
    for (let j = 0; j < 4; j++)
      out.push({ id: `l${j}`, model: lamp(), x: minX + (span * (j + 0.5)) / 4, z: minZ - 1.7, turn: -Math.PI / 2 });
    for (let j = 0; j < 7; j++)
      out.push({
        id: `m${j}`,
        model: motorbike(j),
        x: minX + 1.6 + j * 0.82 + (j > 3 ? span * 0.45 : 0),
        z: maxZ + 2.1,
        turn: Math.PI / 2 + 0.18,
      });
    return out;
  }, [key]);
  return (
    <group raycast={() => null}>
      {things.map((t) => (
        <group key={t.id} position={[t.x, -0.13, t.z]} rotation-y={t.turn}>
          <Shape model={t.model} solid={solidMaterial} glow={glowMaterial} />
          {night && t.id.startsWith('l') && (
            <mesh rotation-x={-Math.PI / 2} position={[0.9, 0.16, 0]} material={lampPool}>
              <circleGeometry args={[1.5, 40]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

const smokeMaterial = new THREE.MeshLambertMaterial({ color: '#7d8798' });
const flameMaterial = new THREE.MeshBasicMaterial({ color: '#ff7a3d' });

/** Smoke and flames over an oven that is burning its bread. */
function Fire({ x, z, on, calm }: { x: number; z: number; on: () => boolean; calm: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const age = useRef(0);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    g.visible = on();
    if (!g.visible) return;
    if (!calm) age.current += dt;
    g.children.forEach((puff, i) => {
      if (i >= PUFFS) return puff.scale.setScalar(0.85 + Math.sin(age.current * 9 + i * 2) * (calm ? 0 : 0.18));
      const k = (age.current * 0.45 + i / PUFFS) % 1;
      puff.position.set(0.5 + k * 0.7, 1.9 + k * 2.1, 0.2 * Math.sin(i * 3));
      puff.scale.setScalar(0.35 + k * 0.75 - (k > 0.8 ? (k - 0.8) * 4.5 : 0));
    });
  });
  return (
    <group ref={ref} position={[x, 0, z]} visible={false}>
      {Array.from({ length: PUFFS }, (_, i) => (
        <mesh key={i} material={smokeMaterial}>
          <icosahedronGeometry args={[0.42, 1]} />
        </mesh>
      ))}
      {[-0.45, 0, 0.45].map((dz) => (
        <mesh key={dz} material={flameMaterial} position={[-0.2, 1.75, dz]}>
          <coneGeometry args={[0.2, 0.7, 8]} />
        </mesh>
      ))}
    </group>
  );
}

/** Frames the whole street, whatever its size and whatever panels cover the canvas. */
function Rig({
  bounds,
  insets,
  interactive,
  recentre,
  calm,
}: {
  bounds: Bounds;
  insets: Insets;
  interactive: boolean;
  recentre: number;
  calm: boolean;
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const controls = useRef<OrbitControls | null>(null);
  const goal = useRef({ target: new THREE.Vector3(), distance: 40 });
  const mine = useRef(false);
  const settled = useRef(false);

  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.12;
    c.minDistance = 9;
    c.maxDistance = 90;
    c.maxPolarAngle = 1.32;
    c.enabled = interactive;
    const grab = () => {
      mine.current = true;
    };
    c.addEventListener('start', grab);
    controls.current = c;
    return () => {
      c.removeEventListener('start', grab);
      c.dispose();
      controls.current = null;
    };
  }, [camera, gl, interactive]);

  useEffect(() => {
    mine.current = false;
  }, [recentre]);

  useEffect(() => {
    if (!size.width || !size.height) return;
    const usable = {
      w: Math.max(120, size.width - insets.left - insets.right),
      h: Math.max(120, size.height - insets.top - insets.bottom),
    };
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), VIEW).normalize();
    const up = new THREE.Vector3().crossVectors(VIEW, right).normalize();
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    const tanH = (tanV * size.width) / size.height;
    // Share of the half view that is not covered by panels.
    const limH = tanH * (usable.w / size.width) * 0.95;
    const limV = tanV * (usable.h / size.height) * 0.94;
    const corners: THREE.Vector3[] = [];
    for (const [x, z] of bounds.points) corners.push(new THREE.Vector3(x, -0.4, z), new THREE.Vector3(x, 3, z));
    const target = new THREE.Vector3((bounds.minX + bounds.maxX) / 2, 0.8, (bounds.minZ + bounds.maxZ) / 2);
    let distance = 30;
    const v = new THREE.Vector3();
    for (let pass = 0; pass < 8; pass++) {
      distance = 12;
      for (const c of corners) {
        v.subVectors(c, target);
        const depth = v.dot(VIEW);
        distance = Math.max(distance, Math.abs(v.dot(right)) / limH + depth, Math.abs(v.dot(up)) / limV + depth);
      }
      // Recentre on what is actually visible.
      let l = Infinity;
      let r = -Infinity;
      let b = Infinity;
      let t = -Infinity;
      for (const c of corners) {
        v.subVectors(c, target);
        const d = distance - v.dot(VIEW);
        l = Math.min(l, v.dot(right) / d);
        r = Math.max(r, v.dot(right) / d);
        b = Math.min(b, v.dot(up) / d);
        t = Math.max(t, v.dot(up) / d);
      }
      target.addScaledVector(right, ((l + r) / 2) * distance).addScaledVector(up, ((b + t) / 2) * distance);
    }
    // Shift so the street sits in the middle of the uncovered area.
    target.addScaledVector(right, ((insets.right - insets.left) / size.width) * tanH * distance);
    target.addScaledVector(up, ((insets.top - insets.bottom) / size.height) * tanV * distance);
    goal.current = { target, distance };
  }, [bounds, size, insets.top, insets.right, insets.bottom, insets.left, camera]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    if (!mine.current) {
      const k = settled.current && !calm ? 1 - Math.exp(-dt * 4.5) : 1;
      settled.current = true;
      c.target.lerp(goal.current.target, k);
      const want = new THREE.Vector3().copy(VIEW).multiplyScalar(goal.current.distance).add(goal.current.target);
      camera.position.lerp(want, k);
    }
    c.update();
  });
  return null;
}

/** Moves the HTML name tags along with the buildings. */
function LabelPins({ session, labels }: { session: Session; labels: RefObject<Map<string, HTMLElement>> }) {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const pin = (id: string, x: number, y: number, z: number, shift = 50) => {
      const el = labels.current?.get(id);
      if (!el) return;
      v.set(x, y, z).project(camera);
      const px = (v.x * 0.5 + 0.5) * size.width;
      const py = (-v.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-${shift}%, -100%)`;
      el.style.zIndex = String(Math.round((1 - v.z) * 100000));
      el.style.visibility = v.z < 1 ? 'visible' : 'hidden';
    };
    // Signs of where people come from lean left, clear of the first shop.
    const leftward = size.width > 700 ? 82 : 50;
    for (const n of session.sim.world.nodes) pin(n.id, n.x, modelOf(n).height + 0.3, n.z);
    for (const src of session.sim.world.sources)
      pin(src.id, src.x, sourceModel(src.model).height + 0.25, src.z, leftward);
  });
  return null;
}
