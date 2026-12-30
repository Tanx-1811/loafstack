import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apart, contrast, lchOf, mix, oklch, readable } from '../../src/lib/color.ts';
import { C, paletteOf } from '../../src/scene/palette.ts';
import {
  ACCENTS,
  DEFAULT_LOOK,
  NIGHTS,
  PRESETS,
  readLook,
  STREETS,
  TINTS,
  tokens,
  type Look,
} from '../../src/state/look.ts';
import { backupText, readBackup } from '../../src/state/progress.ts';

const channels = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
/** Awkward choices someone could make with a colour picker. */
const OWN = ['#ffff00', '#00ff00', '#ff0000', '#0000ff', '#ffffff', '#000000', '#808080', '#00ffff', '#ffc0cb'];

describe('tính màu', () => {
  it('đổi sang OKLCH rồi đổi lại ra đúng màu cũ', () => {
    for (const { color } of [...ACCENTS, ...TINTS, ...STREETS]) {
      const { l, c, h } = lchOf(color);
      const back = channels(oklch(l, c, h));
      channels(color).forEach((v, i) => expect(Math.abs(v - back[i]!), color).toBeLessThanOrEqual(3));
    }
  });

  it('độ tương phản theo WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });

  it('làm đậm cho đọc được mà không đổi sắc', () => {
    for (const hex of ['#d99a0b', '#dd6212', '#0f7ac6', '#1d8040']) {
      const dark = readable(hex, ['#ffffff'], 7, 'darker');
      expect(contrast(dark, '#ffffff')).toBeGreaterThanOrEqual(7);
      expect(apart(lchOf(dark).h, lchOf(hex).h), hex).toBeLessThan(6);
    }
  });

  it('trộn hai màu', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#123456', '#ffffff', 1)).toBe('#ffffff');
  });
});

describe('bộ màu', () => {
  const looks: Look[] = [];
  for (const contrastMode of ['normal', 'high'] as const)
    for (const signals of ['green', 'blue'] as const)
      for (const tint of [...TINTS.map((t) => t.id), ...OWN])
        for (const accent of [...ACCENTS.map((a) => a.id), ...OWN])
          looks.push({ ...DEFAULT_LOOK, tint, accent, signals, contrast: contrastMode });

  const check = (look: Look, dark: boolean) => {
    const t = tokens(look, dark);
    const need = look.contrast === 'high' ? 7 : 4.5;
    const pairs: [string, string, number][] = [
      ['--ink', '--paper', 7],
      ['--ink', '--wash', 7],
      ['--ink', '--accent-wash', 7],
      ['--ink', '--ok-wash', 7],
      ['--ink', '--bad-wash', 7],
      ['--ink-2', '--paper', need],
      ['--ink-2', '--wash', need],
      ['--ink-2', '--accent-wash', need],
      ['--accent', '--paper', need],
      ['--accent', '--wash', need],
      ['--accent', '--accent-wash', need],
      ['--on-accent', '--accent', 4.5],
      ['--on-accent', '--accent-hover', 4.5],
      ['--ok', '--paper', need],
      ['--ok', '--wash', need],
      ['--ok', '--ok-wash', need],
      ['--bad', '--paper', need],
      ['--bad', '--wash', need],
      ['--bad', '--bad-wash', need],
      ['--warn', '--paper', need],
      ['--warn', '--wash', need],
      ['--line-strong', '--paper', 3],
      ['--line-strong', '--wash', 3],
    ];
    const poor = pairs.filter(([a, b, min]) => contrast(t[a]!, t[b]!) < min);
    expect(
      poor.map(([a, b]) => `${a} trên ${b}: ${contrast(t[a]!, t[b]!).toFixed(2)}`),
      JSON.stringify({ look, dark }),
    ).toEqual([]);
  };

  it('chọn nền và màu nhấn nào thì chữ sáng cũng đọc được', () => {
    for (const look of looks) check(look, false);
  });

  it('khi tối cũng vậy, với cả ba nền tối', () => {
    const dark = looks.filter((l) => l.tint === 'kem');
    for (const { id: night } of NIGHTS) for (const look of dark) check({ ...look, night }, true);
  });

  it('màu viết sẵn trong styles.css đúng là bộ mặc định', () => {
    const css = readFileSync(new URL('../../src/styles.css', import.meta.url), 'utf8');
    const block = (start: string) => css.slice(css.indexOf(start), css.indexOf('}', css.indexOf(start)));
    for (const [where, dark] of [
      [':root {', false],
      [":root[data-theme='dark'] {", true],
    ] as const)
      for (const [name, value] of Object.entries(tokens(DEFAULT_LOOK, dark)))
        expect(block(where), `${name} trong ${where}`).toContain(`${name}: ${value};`);
  });

  it('bộ màu sẵn chỉ dùng màu có trong danh sách', () => {
    for (const p of PRESETS) expect(readLook({ ...DEFAULT_LOOK, ...p.look })).toEqual({ ...DEFAULT_LOOK, ...p.look });
    expect(new Set(PRESETS.map((p) => JSON.stringify(p.look))).size).toBe(PRESETS.length);
  });

  it('dữ liệu lạ rơi về mặc định, màu tự chọn thì giữ', () => {
    expect(readLook(null)).toEqual(DEFAULT_LOOK);
    expect(readLook({ tint: 'url(x)', accent: '#12', street: 7, night: 'x', hour: '' })).toEqual(DEFAULT_LOOK);
    expect(readLook({ accent: '#12ab34' }).accent).toBe('#12ab34');
  });
});

describe('màu trong phố', () => {
  it('xe bản mới không bao giờ trùng màu với xe bản cũ', () => {
    for (const awning of [...ACCENTS.map((a) => a.id), '#00ff00', '#12a06a', '#f08a24', '#ffff00', '#00ffaa']) {
      const p = paletteOf({ ...DEFAULT_LOOK, awning }, false);
      const [a, b] = [lchOf(p.brand), lchOf(p.other)];
      const gap = Math.hypot(
        a.l - b.l,
        a.c * Math.cos((a.h * Math.PI) / 180) - b.c * Math.cos((b.h * Math.PI) / 180),
        a.c * Math.sin((a.h * Math.PI) / 180) - b.c * Math.sin((b.h * Math.PI) / 180),
      );
      expect(gap, awning).toBeGreaterThan(0.12);
    }
  });

  it('giờ trong phố theo giao diện, trừ khi được chọn riêng', () => {
    expect(paletteOf(DEFAULT_LOOK, true).lamps).toBe(true);
    expect(paletteOf(DEFAULT_LOOK, false).lamps).toBe(false);
    expect(paletteOf({ ...DEFAULT_LOOK, hour: 'day' }, true).lamps).toBe(false);
    expect(paletteOf({ ...DEFAULT_LOOK, hour: 'night' }, false).lamps).toBe(true);
    expect(C.green).toMatch(/^#/);
  });
});

describe('mang bộ màu sang máy khác', () => {
  const empty = readBackup(JSON.stringify({ format: 'loafstack-backup', version: 1, data: {} }))!;
  it('có trong bản sao lưu, và bản sao lưu cũ không có thì không đụng tới', () => {
    expect(empty.look).toBeUndefined();
    const look = { ...DEFAULT_LOOK, accent: 'sen', street: '#abcdef' };
    const back = readBackup(backupText({ ...empty, look, looks: [{ id: 'a', name: 'Của tôi', look }] }))!;
    expect(back.look).toEqual(look);
    expect(back.looks).toEqual([{ id: 'a', name: 'Của tôi', look }]);
  });
});

describe('mở lại trang', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const reopen = async (state: object) => {
    const kept = new Map([['loafstack:v1', JSON.stringify({ state, version: 1 })]]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    });
    vi.resetModules();
    return (await import('../../src/state/progress.ts')).useProgress.getState();
  };

  it('tiến độ lưu từ bản cũ, chưa có bộ màu, vẫn còn nguyên', async () => {
    const s = await reopen({ missions: { 'mot-xe': ['dai'] }, days: [5, 6], theme: 'dark', text: 'large' });
    expect(s.missions).toEqual({ 'mot-xe': ['dai'] });
    expect(s.days).toEqual([5, 6]);
    expect([s.theme, s.text]).toEqual(['dark', 'large']);
    expect(s.look).toEqual(DEFAULT_LOOK);
  });

  it('bộ màu đã chọn được nhớ, phần hỏng rơi về mặc định', async () => {
    const s = await reopen({ look: { accent: '#ab12cd', street: 'khong-co' }, looks: 'hỏng' });
    expect(s.look).toEqual({ ...DEFAULT_LOOK, accent: '#ab12cd' });
    expect(s.looks).toEqual([]);
  });
});
