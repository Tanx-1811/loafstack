import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import libraries from '../../src/lib/libraries.json';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const notices = read('public/giay-phep.txt');

/** When one of these fails: `npm run licenses`. */
describe('giấy phép của những thứ đi kèm', () => {
  it('đủ mọi gói của trang, đúng phiên bản đang dùng', () => {
    const { packages } = JSON.parse(read('package-lock.json')) as {
      packages: Record<string, { version: string; dev?: boolean; devOptional?: boolean; optional?: boolean }>;
    };
    const used = Object.entries(packages)
      .filter(([path, p]) => path && !p.dev && !p.devOptional && !p.optional)
      .map(([path, p]) => `${path.split('node_modules/').at(-1)} ${p.version}`)
      .filter((p) => !p.startsWith('@types/') && !p.startsWith('csstype '));
    expect(libraries.web.map((l) => `${l.name} ${l.version}`).sort()).toEqual(used.sort());
  });

  it('thư viện của vỏ app khớp với Cargo.lock', () => {
    const locked = new Set(
      [...read('src-tauri/Cargo.lock').matchAll(/^name = "(.+)"\nversion = "(.+)"/gm)].map((m) => `${m[1]} ${m[2]}`),
    );
    expect(libraries.app.filter((l) => !locked.has(l))).toEqual([]);
    const direct = read('src-tauri/Cargo.toml').split('[dependencies]')[1]!.split('\n[')[0]!;
    for (const [, name] of direct.matchAll(/^([\w-]+) = /gm))
      expect(libraries.app.some((l) => l.startsWith(`${name} `))).toBe(true);
  });

  it('gói nào cũng có tên và văn bản trong tệp đi kèm', () => {
    for (const l of libraries.web) expect(notices).toContain(`\n${l.name} ${l.version} (`);
    for (const l of libraries.app) expect(notices).toContain(`\n${l} (`);
    for (const words of [
      'SIL OPEN FONT LICENSE',
      'Mozilla Public License',
      'Microsoft Corporation',
      'The Rust Project',
    ])
      expect(notices).toContain(words);
  });

  it('không lọt đường dẫn trên máy người đóng gói', () => {
    expect(notices).not.toMatch(/\/Users\/|\/home\/\w|C:\\Users/);
  });
});
