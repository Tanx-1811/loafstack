import { CATALOG, KINDS, type PieceKind } from './catalog.ts';

export interface Piece {
  id: string;
  kind: PieceKind;
  x: number;
  z: number;
  size: number;
}

export type Link = [from: string, to: string];

export interface Design {
  pieces: Piece[];
  links: Link[];
}

const LIMIT = 28;
export const EDGE = { x: 15, z: 9 };

export const pieceOf = (d: Design, id: string): Piece | undefined => d.pieces.find((p) => p.id === id);
export const outOf = (d: Design, id: string): string[] => d.links.filter(([a]) => a === id).map(([, b]) => b);
export const intoOf = (d: Design, id: string): string[] => d.links.filter(([, b]) => b === id).map(([a]) => a);

/** "Xe 2" when there are several of a kind, plain "Tủ giữ nóng" when there is one. */
export function nameOf(d: Design, id: string, names: 'shop' | 'tech' = 'shop'): string {
  const p = pieceOf(d, id);
  if (!p) return id;
  const same = d.pieces.filter((x) => x.kind === p.kind);
  const base = CATALOG[p.kind][names];
  return same.length > 1 ? `${base} ${same.indexOf(p) + 1}` : base;
}

export function reachable(d: Design, from = 'nguoi', without?: string): Set<string> {
  const seen = new Set<string>();
  const todo = [from];
  while (todo.length) {
    const id = todo.pop()!;
    if (seen.has(id) || id === without || !pieceOf(d, id)) continue;
    seen.add(id);
    todo.push(...outOf(d, id));
  }
  return seen;
}

/** Why a road cannot be built, or null when it can. */
export function linkProblem(d: Design, from: string, to: string): string | null {
  const a = pieceOf(d, from);
  const b = pieceOf(d, to);
  if (!a || !b) return 'Không tìm thấy điểm nối.';
  if (from === to) return 'Không thể nối vào chính nó.';
  if (d.links.some(([x, y]) => x === from && y === to)) return 'Hai chỗ này đã nối rồi.';
  if (!CATALOG[a.kind].to.includes(b.kind)) {
    const back = CATALOG[b.kind].to.includes(a.kind);
    return `${nameOf(d, from)} không gọi thẳng ${nameOf(d, to)} được.${back ? ' Thử nối theo chiều ngược lại.' : ''}`;
  }
  if (reachable(d, to).has(from)) return 'Nối vậy sẽ thành vòng tròn, khách đi mãi không ra.';
  return null;
}

export const link = (d: Design, from: string, to: string): Design =>
  linkProblem(d, from, to) ? d : { ...d, links: [...d.links, [from, to]] };

export const unlink = (d: Design, from: string, to: string): Design => ({
  ...d,
  links: d.links.filter(([a, b]) => a !== from || b !== to),
});

export const canAdd = (d: Design, kind: PieceKind): boolean =>
  d.pieces.length < LIMIT && d.pieces.filter((p) => p.kind === kind).length < CATALOG[kind].max;

const clamp = (v: number, edge: number) => Math.max(-edge, Math.min(edge, Math.round(v * 2) / 2));

export const move = (d: Design, id: string, x: number, z: number): Design => ({
  ...d,
  pieces: d.pieces.map((p) => (p.id === id ? { ...p, x: clamp(x, EDGE.x), z: clamp(z, EDGE.z) } : p)),
});

export const resize = (d: Design, id: string, size: number): Design => ({
  ...d,
  pieces: d.pieces.map((p) => (p.id === id ? { ...p, size } : p)),
});

export const remove = (d: Design, id: string): Design => ({
  pieces: d.pieces.filter((p) => p.id !== id),
  links: d.links.filter(([a, b]) => a !== id && b !== id),
});

const columnX = (column: number) => -13 + column * 3.25;

/** Adds a piece in the first free spot of its column. */
export function add(d: Design, kind: PieceKind): { design: Design; id: string } {
  let n = 1;
  while (pieceOf(d, `${kind}${n}`)) n++;
  const id = kind === 'people' ? 'nguoi' : `${kind}${n}`;
  const x = clamp(columnX(CATALOG[kind].column), EDGE.x);
  const spots = [0, -3, 3, -6, 6, -9, 9];
  const free = (sx: number, sz: number) => d.pieces.every((p) => Math.hypot(p.x - sx, p.z - sz) > 2.4);
  let spot = { x, z: 0 };
  search: for (const dx of [0, 3, -3, 6])
    for (const z of spots)
      if (free(x + dx, z)) {
        spot = { x: x + dx, z };
        break search;
      }
  return { design: move({ ...d, pieces: [...d.pieces, { id, kind, ...spot, size: 0 }] }, id, spot.x, spot.z), id };
}

/** Lines everything up in columns, closing the gaps left by kinds that are not used. */
export function tidy(d: Design): Design {
  const columns = [...new Set(d.pieces.map((p) => CATALOG[p.kind].column))].sort((a, b) => a - b);
  const rows = new Map<number, Piece[]>();
  for (const p of d.pieces) {
    const c = columns.indexOf(CATALOG[p.kind].column);
    // Long columns of carts fold into two.
    rows.set(c, [...(rows.get(c) ?? []), p]);
  }
  const gap = Math.min(5, 25 / Math.max(1, columns.length - 1));
  const width = gap * (columns.length - 1);
  let out = d;
  for (const [c, list] of rows) {
    const fold = list.length > 5;
    const perColumn = fold ? Math.ceil(list.length / 2) : list.length;
    list.forEach((p, i) => {
      const col = fold ? Math.floor(i / perColumn) : 0;
      const row = fold ? i % perColumn : i;
      const height = fold && col === 1 ? list.length - perColumn : perColumn;
      const z = (row - (height - 1) / 2) * Math.min(4.2, 15 / Math.max(1, height - 1));
      out = move(out, p.id, -width / 2 + c * gap + (col ? 2.4 : 0), z);
    });
  }
  return out;
}

// ---- Sharing -------------------------------------------------------------------

/** Compact text for links and storage: kind, x, z, size per piece, then pairs of positions. */
export function encode(d: Design): string {
  const pieces = d.pieces.map((p) => [KINDS.indexOf(p.kind), p.x, p.z, p.size].join('_'));
  const at = new Map(d.pieces.map((p, i) => [p.id, i]));
  const links = d.links.map(([a, b]) => `${at.get(a)}_${at.get(b)}`);
  return `${pieces.join('~')}!${links.join('~')}`;
}

/** Reads a shared design, dropping anything that does not make sense. */
export function decode(text: string): Design | null {
  const [left = '', right = ''] = text.split('!');
  let d: Design = { pieces: [], links: [] };
  const ids: string[] = [];
  for (const part of left.split('~').slice(0, LIMIT)) {
    const [k, x, z, size] = part.split('_').map(Number);
    const kind = KINDS[k ?? -1];
    if (!kind || ![x, z, size].every(Number.isFinite) || !canAdd(d, kind)) {
      ids.push('');
      continue;
    }
    const made = add(d, kind);
    const max = CATALOG[kind].sizes.length - 1;
    d = resize(move(made.design, made.id, x!, z!), made.id, Math.max(0, Math.min(max, Math.round(size!))));
    ids.push(made.id);
  }
  for (const part of right.split('~').slice(0, 120)) {
    const [a, b] = part.split('_').map(Number);
    const from = ids[a ?? -1];
    const to = ids[b ?? -1];
    if (from && to) d = link(d, from, to);
  }
  return d.pieces.some((p) => p.kind === 'people') ? d : null;
}

/** Shorthand for templates: `make({ app: 3, db: 1 }, 'nguoi>lb1 lb1>app* app*>db1')`. */
export function make(counts: Partial<Record<PieceKind, number | number[]>>, roads: string): Design {
  let d: Design = add({ pieces: [], links: [] }, 'people').design;
  for (const kind of KINDS) {
    const wanted = counts[kind];
    if (wanted === undefined || kind === 'people') continue;
    const sizes = Array.isArray(wanted) ? wanted : Array.from({ length: wanted }, () => 0);
    for (const size of sizes) {
      const made = add(d, kind);
      d = resize(made.design, made.id, size);
    }
  }
  const match = (word: string) =>
    word.endsWith('*') ? d.pieces.filter((p) => p.kind === word.slice(0, -1)).map((p) => p.id) : [word];
  for (const road of roads.split(/\s+/)) {
    const [a = '', b = ''] = road.split('>');
    for (const from of match(a)) for (const to of match(b)) d = link(d, from, to);
  }
  return tidy(d);
}
