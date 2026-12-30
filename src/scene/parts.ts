import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C } from './palette.ts';

type Shape = 'box' | 'cyl' | 'cone' | 'ball' | 'dome';

export interface Part {
  shape: Shape;
  color: string;
  /** Centre of the part. */
  at: [number, number, number];
  size: [number, number, number];
  turn?: [number, number, number];
  /** Lit from inside: drawn unshaded, and brighter at night. */
  glow?: boolean;
  /** Radial segments for round shapes. */
  sides?: number;
}

const base = (p: Part): THREE.BufferGeometry => {
  const n = p.sides ?? 18;
  switch (p.shape) {
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'cyl':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, n);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, n);
    case 'ball':
      return new THREE.SphereGeometry(0.5, n, Math.max(8, Math.round(n * 0.6)));
    case 'dome':
      return new THREE.SphereGeometry(0.5, n, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  }
};

/** Colours that stand for something the visitor can repaint; the shader swaps them while drawing. */
const ROLES: Record<string, number> = { [C.blue]: 1, [C.blueSoft]: 2, [C.green]: 3 };
const paint = {
  brand: { value: new THREE.Color(C.blue) },
  brandSoft: { value: new THREE.Color(C.blueSoft) },
  other: { value: new THREE.Color(C.green) },
};

/** Repaints everything at once, without building anything again. */
export function repaint(colors: Record<keyof typeof paint, string>): void {
  for (const key of Object.keys(paint) as (keyof typeof paint)[]) paint[key].value.set(colors[key]);
}

export function paintable<M extends THREE.Material>(material: M): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float role;\nuniform vec3 brand;\nuniform vec3 brandSoft;\nuniform vec3 other;',
      )
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        if (role > 2.5) vColor.rgb = other;
        else if (role > 1.5) vColor.rgb = brandSoft;
        else if (role > 0.5) vColor.rgb = brand;`,
      );
  };
  return material;
}

function bake(parts: Part[]): THREE.BufferGeometry | null {
  if (!parts.length) return null;
  const color = new THREE.Color();
  const pieces = parts.map((p) => {
    const g = base(p);
    g.deleteAttribute('uv');
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...p.at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.turn ?? [0, 0, 0]))),
      new THREE.Vector3(...p.size),
    );
    g.applyMatrix4(m);
    color.set(p.color);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('role', new THREE.BufferAttribute(new Float32Array(count).fill(ROLES[p.color] ?? 0), 1));
    return g;
  });
  const merged = mergeGeometries(pieces, false);
  for (const g of pieces) g.dispose();
  return merged;
}

export interface Baked {
  solid: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  height: number;
}

const cache = new Map<string, Baked>();

/** One draw call per building: every part is merged into a single coloured mesh. */
export function baked(key: string, make: () => Part[]): Baked {
  const hit = cache.get(key);
  if (hit) return hit;
  const parts = make();
  const solid = bake(parts.filter((p) => !p.glow));
  const glow = bake(parts.filter((p) => p.glow));
  solid?.computeBoundingBox();
  const out = { solid, glow, height: solid?.boundingBox?.max.y ?? 1 };
  cache.set(key, out);
  return out;
}

type V3 = [number, number, number];
export const box = (color: string, at: V3, size: V3, turn?: V3): Part => ({ shape: 'box', color, at, size, turn });
export const cyl = (color: string, at: V3, r: number, h: number, turn?: V3, sides?: number): Part => ({
  shape: 'cyl',
  color,
  at,
  size: [r * 2, h, r * 2],
  turn,
  sides,
});
export const cone = (color: string, at: V3, r: number, h: number, sides?: number): Part => ({
  shape: 'cone',
  color,
  at,
  size: [r * 2, h, r * 2],
  sides,
});
export const ball = (color: string, at: V3, size: V3 | number): Part => ({
  shape: 'ball',
  color,
  at,
  size: typeof size === 'number' ? [size, size, size] : size,
});
export const dome = (color: string, at: V3, r: number, h: number): Part => ({
  shape: 'dome',
  color,
  at,
  size: [r * 2, h * 2, r * 2],
});
export const lit = (p: Part): Part => ({ ...p, glow: true });
export const move = (parts: Part[], dx: number, dy: number, dz: number): Part[] =>
  parts.map((p) => ({ ...p, at: [p.at[0] + dx, p.at[1] + dy, p.at[2] + dz] }));
