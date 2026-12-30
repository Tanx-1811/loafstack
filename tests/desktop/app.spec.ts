import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import type {} from '../../src/ui/clipboard.ts';

/** Runs the app from source against the built page in dist. */
const start = async (data: string, ...args: string[]) => {
  // Build machines have no graphics card.
  const drawing = process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [];
  const app = await _electron.launch({ args: ['.', `--user-data-dir=${data}`, ...drawing, ...args] });
  const page = await app.firstWindow();
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  return { app, page, problems };
};
const fresh = () => mkdtemp(join(tmpdir(), 'loafstack-app-'));
const canvasDrawn = (page: Page) => expect(page.locator('.stage canvas')).toBeVisible();
const openLink = (app: ElectronApplication, link: string) =>
  app.evaluate(({ app: a }, url) => void a.emit('open-url', { preventDefault() {} }, url), link);

test('mở app, học, đóng rồi mở lại vẫn còn tiến độ', async () => {
  const data = await fresh();
  const first = await start(data, 'loafstack://bai/tu-giu-nong');
  await expect(first.page.getByRole('heading', { level: 1 })).toHaveText('Tủ giữ nóng');
  await canvasDrawn(first.page);
  expect(await first.page.evaluate(() => window.loafstackApp?.version)).toMatch(/^\d+\.\d+\.\d+$/);
  await first.page.getByRole('tab', { name: 'Giảng lại' }).click();
  await first.page.locator('#giang-lai').fill('Ghi chép trong app.');
  await first.page.waitForTimeout(600);
  expect(first.problems).toEqual([]);
  await first.app.close();

  const again = await start(data, 'loafstack://so-tay');
  await expect(again.page.locator('.notes')).toContainText('Ghi chép trong app.');
  await again.app.close();
});

test('trang không chạm được vào máy, không ra được mạng', async () => {
  const { app, page } = await start(await fresh());
  const seen = await page.evaluate(async () => ({
    node: typeof (globalThis as { require?: unknown }).require,
    keys: Object.keys(window.loafstackApp ?? {}).sort(),
    net: await fetch('https://example.com').then(
      () => 'được',
      () => 'chặn',
    ),
  }));
  expect(seen).toEqual({ node: 'undefined', keys: ['platform', 'version'], net: 'chặn' });
  await page.evaluate(() => void window.open('app://khac/'));
  expect(app.windows()).toHaveLength(1);
  await app.close();
});

test('liên kết loafstack:// mở đúng trang, sao chép liên kết và lưu tệp chạy được', async () => {
  const { app, page, problems } = await start(await fresh());
  await openLink(app, 'loafstack://bai/them-xe?so=4');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Xe to hơn hay nhiều xe hơn');
  await openLink(app, 'loafstack://bai/<script>');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Xe to hơn hay nhiều xe hơn');
  await page.getByRole('tab', { name: 'Nghịch' }).click();
  // The clipboard belongs to whoever runs the tests: put back what was there.
  const mine = await app.evaluate(({ clipboard }) => clipboard.readText());
  await page.getByRole('button', { name: 'Sao chép liên kết' }).click();
  await expect
    .poll(() => app.evaluate(({ clipboard }) => clipboard.readText()))
    .toContain('loafstack://bai/them-xe?so=4');
  await app.evaluate(({ clipboard }, text) => clipboard.writeText(text), mine);
  await page.getByRole('tab', { name: 'Giảng lại' }).click();
  await page.locator('#giang-lai').fill('Ghi chép.');

  const file = join(await fresh(), 'tien-do.json');
  await app.evaluate(({ session }, path) => {
    session.defaultSession.on('will-download', (_e, item) => item.setSavePath(path));
  }, file);
  await openLink(app, 'loafstack://so-tay');
  await page.getByRole('button', { name: 'Lưu tiến độ ra tệp' }).click();
  await expect.poll(() => readFile(file, 'utf8').catch(() => '')).toContain('loafstack-backup');
  expect(problems).toEqual([]);
  await app.close();
});

test('trình đơn đi tới từng trang và nhớ cỡ cửa sổ', async () => {
  const data = await fresh();
  const { app, page } = await start(data);
  const fits = await app.evaluate(({ BrowserWindow, screen }) => {
    const [w, h] = BrowserWindow.getAllWindows()[0]!.getSize() as [number, number];
    const area = screen.getPrimaryDisplay().workAreaSize;
    return w <= area.width && h <= area.height;
  });
  expect(fits).toBe(true);
  const click = (label: string) =>
    app.evaluate(({ Menu }, name) => {
      const all = Menu.getApplicationMenu()!.items.flatMap((i) => i.submenu?.items ?? []);
      all.find((i) => i.label === name)!.click();
    }, label);
  await click('Ca trực đêm');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ca trực đêm');
  await click('Tìm nhanh…');
  await expect(page.getByRole('combobox')).toBeVisible();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(900, 640));
  await app.close();
  const again = await start(data);
  const size = await again.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getSize());
  expect(size).toEqual([900, 640]);
  await again.app.close();
});
