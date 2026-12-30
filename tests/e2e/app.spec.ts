import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Any console error or uncaught exception fails the test that caused it. */
test.beforeEach(({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  (page as unknown as { problems: string[] }).problems = problems;
});
test.afterEach(({ page }) => {
  expect((page as unknown as { problems: string[] }).problems).toEqual([]);
});

interface Handle {
  skip: (s: number) => void;
  sim: { p: Record<string, unknown>; isDown: (id: string) => boolean; t: number };
  demo: unknown;
}
const skip = (page: Page, seconds: number) =>
  page.evaluate((s) => (window as unknown as { __loafstack: Handle }).__loafstack.skip(s), seconds);
const params = (page: Page) =>
  page.evaluate(() => ({ ...(window as unknown as { __loafstack: Handle }).__loafstack.sim.p }));

test('trang chủ: kéo thanh khách làm phố lớn lên và đổi bài gợi ý', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('100 triệu khách');
  const slider = page.getByRole('slider', { name: 'Khách mỗi ngày' });
  await slider.focus();
  await page.keyboard.press('End');
  await expect(page.locator('.grow output')).toHaveText('100 triệu');
  await expect(page.locator('.tag', { hasText: 'Kho 2' })).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.locator('.grow output')).toHaveText('10');
  await expect(page.locator('.tag', { hasText: 'Kho 2' })).toHaveCount(0);
});

test('học trọn một bài: chuyện, nhiệm vụ làm mẫu, giảng lại, trả lời, rồi sổ tay', async ({ page }) => {
  await page.goto('/?debug#/');
  await page.getByRole('link', { name: 'Học bài đầu tiên' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Một xe, một người bán');
  await page.getByRole('button', { name: 'Nghịch thử' }).click();

  const first = page.locator('.mission').first();
  await first.getByRole('button', { name: 'Làm mẫu' }).click();
  await expect(page.locator('.demo-note')).toBeVisible();
  await skip(page, 60);
  await expect(first).toHaveClass(/is-done/);

  await page.getByRole('tab', { name: 'Giảng lại' }).click();
  await page.locator('#giang-lai').fill('Ngắn.');
  await page.getByRole('button', { name: 'Soát bài giảng' }).click();
  await expect(page.locator('.review')).toContainText('Hơi ngắn');
  for (const box of await page.locator('.ask-box').all()) await box.locator('.option').first().click();
  await expect(page.locator('.quiz-end')).toContainText('/3');

  await page.reload();
  await page.getByRole('link', { name: 'Sổ tay' }).click();
  await expect(page.locator('.notes')).toContainText('Ngắn.');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải sổ tay' }).click();
  expect((await download).suggestedFilename()).toBe('so-tay-loafstack.md');
});

test('chỉnh nút, đánh sập một xe, rồi mở lại đúng cấu hình từ liên kết', async ({ page }) => {
  await page.goto('/?debug#/bai/them-xe?so=4');
  await expect(page.locator('.stage canvas')).toBeVisible();
  expect((await params(page)).so).toBe(4);
  await page.locator('.tag', { hasText: 'Xe 2' }).click();
  await page.getByRole('button', { name: 'Cho sập' }).click();
  await expect(page.locator('.tag.is-down')).toHaveCount(1);
  await page.getByRole('button', { name: 'Sửa lại' }).click();
  await expect(page.locator('.tag.is-down')).toHaveCount(0);

  await page.getByRole('slider', { name: 'Khách tới' }).fill('5');
  await page.getByRole('button', { name: 'Sao chép liên kết' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toContain('so=4');
  const other = await page.context().newPage();
  await other.goto(link.replace('/#', '/?debug#'));
  await expect(other.locator('.stage canvas')).toBeVisible();
  expect(await params(other)).toEqual(await params(page));
});

test('gọi tên theo tiệm hay theo kỹ thuật', async ({ page }) => {
  await page.goto('/#/bai/tu-giu-nong?tu=1');
  await expect(page.locator('.tag', { hasText: 'Tủ giữ nóng' })).toBeVisible();
  await page.locator('.segments-small label', { hasText: 'Kỹ thuật' }).click();
  await expect(page.locator('.tag', { hasText: 'Tủ giữ nóng' })).toHaveCount(0);
  await expect(page.locator('.readouts')).toContainText('p95');
});

test('phím tắt: cách để dừng, R để chạy lại', async ({ page }) => {
  await page.goto('/?debug#/bai/mot-xe');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await page.locator('main').focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Chạy tiếp' })).toBeVisible();
  await skip(page, 10);
  await page.keyboard.press('r');
  const t = await page.evaluate(() => (window as unknown as { __loafstack: Handle }).__loafstack.sim.t);
  expect(t).toBeLessThan(1);
});

test('phòng thí nghiệm SQL và JWT chạy đúng', async ({ page }) => {
  await page.goto('/#/bai/phieu-la');
  await page.getByRole('tab', { name: 'Gọi tên' }).click();
  await page.getByRole('button', { name: 'Đốt sổ' }).click();
  await expect(page.locator('.lab .verdict').first()).toContainText('xoá cả bảng');
  await expect(page.locator('.lab .verdict').last()).toContainText('Không có ai tên như vậy');

  await page.goto('/#/bai/the-nhan-vien');
  await page.getByRole('tab', { name: 'Gọi tên' }).click();
  await expect(page.locator('.lab .verdict')).toContainText('200');
  await page.getByRole('button', { name: 'Đổi thành quản lý' }).click();
  await expect(page.locator('.lab .verdict')).toContainText('401');
  await page.getByLabel('Tự ký lại').check();
  await expect(page.locator('.lab .verdict')).toContainText('401');
});

test('từ điển tìm được không dấu', async ({ page }) => {
  await page.goto('/#/tu-dien');
  await page.getByRole('searchbox').fill('hang doi');
  await expect(page.locator('.terms-wide > div').first()).toBeVisible();
  await page.getByRole('searchbox').fill('zzzz');
  await expect(page.locator('.empty')).toBeVisible();
});

test('đường dẫn sai có trang báo riêng', async ({ page }) => {
  await page.goto('/#/bai/khong-co');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không có bài này');
});

test('không có WebGL thì vẫn học được bằng danh sách', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof real;
  });
  await page.goto('/#/bai/mot-xe?x=1');
  await expect(page.locator('.flat-map')).toContainText('Xe bánh mì');
  await expect(page.locator('.readout').first()).not.toContainText('0,0/s', { timeout: 15_000 });
});

const PAGES = [
  ['trang chủ', '/#/'],
  ['bài học', '/#/bai/them-xe?so=4'],
  ['bước gọi tên', '/#/bai/the-nhan-vien', 'Gọi tên'],
  ['bước giảng lại', '/#/bai/tu-giu-nong', 'Giảng lại'],
  ['phố', '/#/pho?muc=7&xe=10&kiot=1&tu=1&day=1'],
  ['từ điển', '/#/tu-dien'],
  ['sổ tay', '/#/so-tay'],
] as const;

for (const theme of ['light', 'dark'] as const)
  for (const width of [390, 1440])
    test(`khả năng tiếp cận và không tràn ngang, ${theme}, ${width}px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 860 });
      for (const [name, url, tab] of PAGES) {
        await page.goto('about:blank');
        await page.goto(url);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        if (tab) await page.getByRole('tab', { name: tab }).click();
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(extra, `${name} tràn ngang`).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        expect(
          violations.map(
            (v) =>
              `${name}: ${v.id} ${v.nodes
                .slice(0, 4)
                .map((n) => n.target.join(' ') + ' ' + (n.any[0]?.message ?? ''))
                .join(' | ')}`,
          ),
        ).toEqual([]);
      }
    });
