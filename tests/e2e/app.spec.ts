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
  await expect(page.locator('.mission.is-open')).toHaveCount(1);
  await expect(page.locator('.mission').nth(1)).toHaveClass(/is-open/);

  await page.getByRole('tab', { name: 'Giảng lại' }).click();
  await page.locator('#giang-lai').fill('Ngắn.');
  await page.getByRole('button', { name: 'Soát bài giảng' }).click();
  await expect(page.locator('.review')).toContainText('Hơi ngắn');
  for (const box of await page.locator('.ask-box').all()) await box.locator('.option').first().click();
  await expect(page.locator('.quiz-end')).toContainText('/3');

  await page.goto('/#/');
  await expect(page.locator('.today h1')).toHaveText('Một xe, một người bán');
  await expect(page.locator('.today-lesson')).toContainText('1/3 nhiệm vụ');
  await page.reload();
  await page.getByRole('link', { name: 'Sổ tay' }).click();
  await expect(page.locator('.notes')).toContainText('Ngắn.');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải sổ tay' }).click();
  expect((await download).suggestedFilename()).toBe('so-tay-loafstack.md');
});

test('chỉnh nút, đánh sập một xe, rồi mở lại đúng cấu hình từ liên kết', async ({ page, browserName }) => {
  // WebKit lets nobody read the clipboard back, so catch the text on its way there.
  if (browserName === 'webkit')
    await page.addInitScript(() => {
      navigator.clipboard.writeText = (text) => {
        (window as unknown as { copied: string }).copied = text;
        return Promise.resolve();
      };
    });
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
  const link = await page.evaluate(
    () => (window as unknown as { copied?: string }).copied ?? navigator.clipboard.readText(),
  );
  expect(link).toContain('so=4');
  const other = await page.context().newPage();
  await other.goto(link.replace('/#', '/?debug#'));
  await expect(other.locator('.stage canvas')).toBeVisible();
  expect(await params(other)).toEqual(await params(page));
});

test('gọi tên theo tiệm hay theo kỹ thuật', async ({ page }) => {
  await page.goto('/#/bai/tu-giu-nong?tu=1');
  await expect(page.locator('.tag', { hasText: 'Tủ giữ nóng' })).toBeVisible();
  await page.locator('.bar label', { hasText: 'Kỹ thuật' }).click();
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

test('xưởng: tự thêm món, nối đường tới khi đề đạt, hoàn tác được, tải lại vẫn còn', async ({ page }) => {
  await page.goto('/?debug#/xuong/khai-truong');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Chấm bài' }).click();
  await expect(page.locator('.goals .bad').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Dựng' }).click();
  const pieces = page.locator('.pieces > li');
  const put = (name: string) => page.locator('.chips').getByRole('button', { name, exact: true }).click();
  const from = (name: string) => page.getByLabel('Nhận từ').selectOption({ label: name });
  const to = (name: string) => page.getByLabel('Nối tới').selectOption({ label: name });
  await put('Người điều phối');
  await from('Đầu ngõ');
  await to('Xe');
  await put('Xe');
  await from('Người điều phối');
  await to('Kho');
  await put('Tủ giữ nóng');
  await from('Xe 1');
  await from('Xe 2');
  await pieces.filter({ hasText: 'Đầu ngõ' }).getByRole('button').first().click();
  await page.locator('.roads li', { hasText: 'Xe 1' }).getByRole('button').click();
  await expect(pieces).toHaveCount(6);
  await expect(page.locator('.findings .bad')).toHaveCount(0);

  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(pieces).toHaveCount(5);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Làm lại' }).click();
  await expect(pieces).toHaveCount(6);

  await page.reload();
  await page.getByRole('button', { name: 'Chấm bài' }).click();
  await expect(page.getByText('Đạt hết.')).toBeVisible();
  await page.goto('/#/xuong');
  await expect(page.locator('.panel')).toContainText('1/7 đã giải');
});

test('xưởng: thử tải vẽ được hai biểu đồ và nói chỗ nghẽn', async ({ page }) => {
  await page.goto('/?debug#/xuong/tram-trieu');
  await page.getByRole('tab', { name: 'Thử sức' }).click();
  await page.getByRole('button', { name: 'Chạy thử tải' }).click();
  await expect(page.locator('.panel .chart')).toHaveCount(2, { timeout: 20_000 });
  await expect(page.locator('.headline').first()).toContainText('khách');
});

test('ca trực: chữa sai thì chưa khỏi, chữa đúng thì có biên bản và sao', async ({ page }) => {
  await page.goto('/?debug#/ca-truc/cong-thuc-moi');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await skip(page, 14);
  await expect(page.locator('.call.is-ringing')).toBeVisible();
  const act = (name: string) =>
    page.locator('.fixes > li', { hasText: name }).getByRole('button', { name: 'Làm' }).click();
  await act('Gọi thêm bốn xe');
  for (let i = 0; i < 10; i++) await skip(page, 2);
  await expect(page.locator('.debrief')).toHaveCount(0);
  await act('Quay về công thức hôm qua');
  for (let i = 0; i < 20; i++) await skip(page, 2);
  await expect(page.locator('.debrief')).toBeVisible();
  await page.goto('/#/ca-truc');
  await expect(page.locator('.roster a').first().locator('.stars')).toBeVisible();
});

test('soi: theo chân một khách, đọc nhật ký, xem biểu đồ', async ({ page }) => {
  await page.goto('/?debug#/bai/them-xe?so=2');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await skip(page, 20);
  await page.locator('main').focus();
  await page.keyboard.press('i');
  await expect(page.locator('.waterfall li').first()).toBeVisible();
  await page.getByRole('radio', { name: 'Biểu đồ' }).check({ force: true });
  await expect(page.locator('.charts .chart').first()).toBeVisible();
  await page.getByRole('button', { name: 'Đóng ngăn soi' }).click();
  await expect(page.locator('.inspector')).toHaveCount(0);
});

test('thẻ nhớ chấm bằng bàn phím và nhớ sau khi tải lại', async ({ page }) => {
  await page.goto('/#/on-tap');
  await page.getByRole('button', { name: 'Bắt đầu lật thẻ' }).click();
  await expect(page.getByText('Còn 12 thẻ')).toBeVisible();
  await page.getByRole('button', { name: 'Lật thẻ' }).click();
  await page.keyboard.press('3');
  await expect(page.getByText('Còn 11 thẻ')).toBeVisible();
  const second = await page.locator('.flash h2').textContent();
  await page.reload();
  await page.getByRole('button', { name: 'Bắt đầu lật thẻ' }).click();
  await expect(page.locator('.flash h2')).toHaveText(second!);
});

test('bài thi chấm một lượt và lưu kết quả', async ({ page }) => {
  await page.goto('/#/on-tap/thi');
  await page.getByRole('button', { name: 'Bắt đầu thi' }).click();
  for (let i = 0; i < 9; i++) {
    await page.locator('.option').first().click();
    await page.getByRole('button', { name: 'Câu sau' }).click();
  }
  await page.getByRole('button', { name: 'Nộp bài (còn trống 1)' }).click();
  await expect(page.locator('.headline')).toContainText('trên 10 câu');
  await page.getByRole('button', { name: 'Thi lượt khác' }).click();
  await expect(page.locator('.rows li')).toHaveCount(1);
});

test('tìm nhanh bằng Ctrl K và bảng phím tắt bằng dấu hỏi', async ({ page }) => {
  await page.goto('/#/so-tay');
  await page.locator('main').focus();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('muc luc');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mục lục cuốn sổ');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.locator('main').focus();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Phím tắt' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('lưu tiến độ ra tệp rồi nạp lại trên máy trống', async ({ page, browser }) => {
  await page.goto('/#/on-tap');
  await page.getByRole('button', { name: 'Bắt đầu lật thẻ' }).click();
  await page.getByRole('button', { name: 'Lật thẻ' }).click();
  await page.keyboard.press('3');
  await page.goto('/#/so-tay');
  const wait = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Lưu tiến độ ra tệp' }).click();
  const path = await (await wait).path();
  const other = await (await browser.newContext()).newPage();
  await other.goto(new URL('/#/so-tay', page.url()).href);
  await expect(other.locator('.week')).toContainText('Học một chút để nối chuỗi');
  await other.locator('input[type=file]').setInputFiles(path);
  await expect(other.getByText('Đã nạp lại tiến độ')).toBeVisible();
  await expect(other.locator('.week')).toContainText('Ngày đầu của chuỗi mới');
});

test('tuỳ chọn: cỡ chữ, giao diện và độ nét được nhớ, đặt trước khi vẽ', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Tuỳ chọn' }).click();
  const box = page.getByRole('dialog', { name: 'Tuỳ chọn' });
  const pick = (group: string, name: string) =>
    box.getByRole('radiogroup', { name: group }).getByText(name, { exact: true }).click();
  await pick('Sáng và tối', 'Tối');
  await box.getByRole('tab', { name: 'Hiển thị' }).click();
  await pick('Cỡ chữ', 'Rất lớn');
  await pick('Cảnh 3D', 'Nhẹ');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveCSS('font-size', '20px');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.stage canvas')).toBeVisible();
});

const token = (page: Page, name: string) =>
  page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

test('màu: chọn bộ có sẵn, màu tự chọn, cất bộ, về mặc định; mở lại vẫn còn', async ({ page }) => {
  await page.goto('/#/bai/them-xe');
  await expect(page.locator('.stage canvas')).toBeVisible();
  const first = await token(page, '--accent');
  await page.getByRole('button', { name: 'Tuỳ chọn' }).click();
  const box = page.getByRole('dialog', { name: 'Tuỳ chọn' });

  await box.getByRole('radiogroup', { name: 'Bộ màu' }).getByText('Cà chua').click();
  const red = await token(page, '--accent');
  expect(red).not.toBe(first);

  // Too pale to read white text on: the button is darkened until it can be.
  await box.getByLabel('Màu nhấn: màu của bạn').fill('#ffd400');
  await expect.poll(() => token(page, '--accent')).not.toBe(red);
  const own = await token(page, '--accent');
  expect(own).not.toBe('#ffd400');

  await box.getByRole('button', { name: 'Cất bộ này' }).click();
  await expect(box.getByRole('button', { name: /^Bỏ bộ/ })).toHaveCount(1);
  await box.getByRole('button', { name: 'Về màu ban đầu' }).click();
  expect(await token(page, '--accent')).toBe(first);
  await box.locator('input[name="bo-cua-ban"]').check({ force: true });
  expect(await token(page, '--accent')).toBe(own);

  // The colours are on the page before the app itself has run.
  await page.route('**/*.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect(await token(page, '--accent')).toBe(own);
});

for (const theme of ['light', 'dark'] as const)
  test(`mọi bộ màu đều đọc được, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('/#/bai/them-xe');
    await page.getByRole('tab', { name: 'Nghịch' }).click();
    await page.getByRole('button', { name: 'Tuỳ chọn' }).click();
    const box = page.getByRole('dialog', { name: 'Tuỳ chọn' });
    const sets = box.getByRole('radiogroup', { name: 'Bộ màu' }).getByRole('radio');
    const check = async (name: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${name}: ${v.id} ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    };
    const n = await sets.count();
    expect(n).toBeGreaterThan(5);
    for (let i = 0; i < n; i++) {
      await sets.nth(i).check({ force: true });
      await check(`bộ ${i + 1}`);
    }
    await box.getByRole('tab', { name: 'Hiển thị' }).click();
    await check('hiển thị');
  });

test('ca trực ban đêm trên trang sáng: chữ trong cảnh vẫn đọc được', async ({ page }) => {
  await page.goto('/?debug#/ca-truc/may-ban');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __loafstack: { skip(s: number): void } }).__loafstack.skip(26));
  await page.getByRole('button', { name: 'Soi' }).click();
  await expect(page.locator('.inspector')).toBeVisible();
  await expect(page.locator('.reasons')).toBeVisible();
  const same = await page.evaluate(() =>
    ['.inspector', '.reasons'].filter((s) => {
      const css = getComputedStyle(document.querySelector(s)!);
      return css.color !== getComputedStyle(document.body).color;
    }),
  );
  expect(same).toEqual([]);
});

test('đổi màu bằng ô tìm nhanh', async ({ page }) => {
  await page.goto('/#/tu-dien');
  const first = await token(page, '--accent');
  await page.locator('main').focus();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('bo mau rau thom');
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await token(page, '--accent')).not.toBe(first);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Từ điển');
});

test('chỉ xem cảnh phố rồi trở lại, kể cả bằng phím F', async ({ page }) => {
  await page.goto('/#/pho');
  await expect(page.locator('.stage canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Chỉ xem cảnh phố' }).click();
  await expect(page.locator('.panel')).toBeHidden();
  await page.locator('main').focus();
  await page.keyboard.press('f');
  await expect(page.locator('.panel')).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.locator('.panel')).toBeHidden();
  await page.goto('/#/bai/mot-xe');
  await expect(page.locator('.panel')).toBeVisible();
});

test('thực hành: từ trang chung tới từng chỗ và quay lại', async ({ page }) => {
  for (const [name, title] of [
    ['Phố của bạn', 'Phố của bạn'],
    ['Xưởng', 'Xưởng'],
    ['Ca trực đêm', 'Ca trực đêm'],
  ] as const) {
    await page.goto('/#/thuc-hanh');
    await page.locator('.practice').getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page.getByRole('navigation', { name: 'Chính' }).locator('[aria-current]')).toHaveText('Thực hành');
    await page.locator('.crumb').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thực hành');
  }
});

test.describe('điện thoại nhỏ', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });
  test('thanh điều khiển nằm trọn trong màn hình, nút đủ to để chạm', async ({ page }) => {
    await page.goto('/#/bai/them-xe');
    await expect(page.locator('.bar')).toBeVisible();
    // Neither browser says "coarse pointer" here, so ask for the touch sizes by hand.
    await page.addStyleTag({ content: '.icon-button,.speed button{min-width:44px!important;height:44px!important}' });
    const bar = (await page.locator('.bar').boundingBox())!;
    expect(bar.x + bar.width).toBeLessThanOrEqual(360);
    const nav = page.getByRole('navigation', { name: 'Chính' }).getByRole('link');
    await expect(nav).toHaveCount(4);
    for (const link of await nav.all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
});

test('nhãn trong cảnh đông không đè nhau', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?debug#/xuong/tram-trieu');
  await expect(page.locator('.tag').first()).toBeVisible();
  await page.waitForTimeout(1500);
  const clashes = await page.locator('.tag').evaluateAll((els) => {
    const boxes = els.map((e) => [e.textContent, e.getBoundingClientRect()] as const);
    return boxes.flatMap(([a, p], i) =>
      boxes
        .slice(i + 1)
        .filter(([, q]) => p.left + 1 < q.right && q.left + 1 < p.right && p.top + 1 < q.bottom && q.top + 1 < p.bottom)
        .map(([b]) => `${a} / ${b}`),
    );
  });
  expect(clashes).toEqual([]);
});

test('giới thiệu: mở từ tuỳ chọn, xem được giấy phép đi kèm, báo lỗi có sẵn phiên bản', async ({ page }) => {
  await page.goto('/#/so-tay');
  await page.getByRole('button', { name: 'Tuỳ chọn' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Giới thiệu' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Giới thiệu');
  await page.getByRole('button', { name: 'Xem toàn văn' }).click();
  await expect(page.locator('.licences')).toContainText('SIL OPEN FONT LICENSE');
  await expect(page.locator('.licences')).toContainText('tauri');
  const report = new URL((await page.getByRole('link', { name: 'Báo lỗi' }).getAttribute('href'))!);
  expect(report.searchParams.get('template')).toBe('loi.yml');
  expect(report.searchParams.get('phien-ban')).toMatch(/^\d+\.\d+\.\d+, trình duyệt$/);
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
  ['thực hành', '/#/thuc-hanh'],
  ['phố', '/#/pho?muc=7&xe=10&kiot=1&tu=1&day=1'],
  ['từ điển', '/#/tu-dien'],
  ['sổ tay', '/#/so-tay'],
  ['giới thiệu', '/#/gioi-thieu'],
  ['xưởng', '/#/xuong'],
  ['xưởng, dựng', '/#/xuong/khai-truong', 'Dựng'],
  ['xưởng, thử sức', '/#/xuong/tram-trieu', 'Thử sức'],
  ['danh sách ca trực', '/#/ca-truc'],
  ['ca trực', '/#/ca-truc/may-ban'],
  ['thẻ nhớ', '/#/on-tap'],
  ['bài thi', '/#/on-tap/thi'],
  ['phỏng vấn thử', '/#/on-tap/phong-van/ban-ve'],
] as const;

for (const theme of ['light', 'dark'] as const)
  for (const width of [390, 1440])
    test(`khả năng tiếp cận và không tràn ngang, ${theme}, ${width}px`, async ({ page }) => {
      test.setTimeout(120_000);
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
