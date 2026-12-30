import { expect, test, type Page } from '@playwright/test';

/** Regenerates the pictures used by the README and the sharing banner. */
const DIR = 'docs/screenshots';

const open = async (page: Page, url: string, run?: string) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('loafstack:v1'))
      localStorage.setItem('loafstack:v1', JSON.stringify({ state: { tipSeen: true }, version: 1 }));
  });
  await page.goto(url);
  await expect(page.locator('.stage canvas')).toBeVisible();
  if (run) await page.evaluate(run);
  await page.waitForTimeout(2500);
};
const FULL = 'muc=7&xe=8&kiot=1&tu=1&day=1&phu=1&kho=2';

test('trang chủ', async ({ page }) => {
  await open(page, '/#/');
  await page.getByRole('slider').focus();
  await page.keyboard.press('End');
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `${DIR}/trang-chu.png` });
  await page.locator('.menu').scrollIntoViewIfNeeded();
  await page.locator('.menu').screenshot({ path: `${DIR}/thuc-don.png` });
});

test('bài học ban ngày', async ({ page }) => {
  await open(page, '/?debug#/bai/tu-giu-nong?x=1', '__loafstack.skip(16)');
  await page.screenshot({ path: `${DIR}/bai-hoc.png` });
});

test('phố ban đêm', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, `/?debug#/pho?${FULL}`, '__loafstack.skip(16)');
  await page.screenshot({ path: `${DIR}/pho-ban-dem.png` });
});

test('gọi tên', async ({ page }) => {
  await open(page, '/?debug#/bai/phieu-la', '__loafstack.skip(8)');
  await page.getByRole('tab', { name: 'Gọi tên' }).click();
  await page.getByRole('button', { name: 'Xem hết sổ' }).click();
  await page.locator('.lab').evaluate((el) => el.scrollIntoView());
  await page.screenshot({ path: `${DIR}/phong-thi-nghiem.png` });
});

test.describe('điện thoại', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  test('bài học', async ({ page }) => {
    await open(page, '/?debug#/bai/them-xe?so=4', '__loafstack.skip(14)');
    await page.screenshot({ path: `${DIR}/dien-thoai.png` });
  });
});

test('cảnh phố cho ảnh bìa', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 840 });
  await open(page, `/?debug#/pho?${FULL}`, '__loafstack.skip(16)');
  await page.addStyleTag({
    content:
      '.header,.panel,.readouts,.bar,.labels,.toast-area{display:none!important}.split{display:block!important;height:100vh!important}.stage{height:100vh!important}',
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DIR}/canh-pho.png` });
});
