// Renders every brand picture from public/favicon.svg and docs/screenshots/canh-pho.png.
// Run `npm run screenshots` first if the street has changed.
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { root, run } from './run.mjs';

const data = async (path, type) => `data:${type};base64,${(await readFile(join(root, path))).toString('base64')}`;

const svg = await readFile(join(root, 'public/favicon.svg'), 'utf8');
const white = svg.replaceAll('#fff', '@').replaceAll('#1f49cc', '#fff').replaceAll('@', '#1f49cc');
const street = await data('docs/screenshots/canh-pho.png', 'image/png');
const fonts = 'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque';
const face = async (subset, range) =>
  `@font-face{font-family:B;font-weight:200 800;src:url(${await data(`${fonts}-${subset}-wght-normal.woff2`, 'font/woff2')});unicode-range:${range}}`;
const css = [
  await face('latin', 'U+0000-00FF'),
  await face('latin-ext', 'U+0100-024F'),
  await face('vietnamese', 'U+0102-0103,U+0110-0111,U+01A0-01B0,U+0300-0309,U+0323,U+1EA0-1EF9,U+20AB'),
].join('');

const icon = (size, pad, bg, mark) =>
  `<body style="margin:0;width:${size}px;height:${size}px;background:${bg};display:grid;place-items:center"><div style="width:${size - pad * 2}px">${mark}</div>`;
const banner = (w, h) => `<style>${css}
  body{margin:0;width:${w}px;height:${h}px;display:grid;grid-template-columns:42% 58%;font-family:B;background:#faf5e9;color:#1c1b19}
  div.text{display:flex;flex-direction:column;justify-content:center;gap:${h * 0.045}px;padding:0 ${w * 0.035}px 0 ${w * 0.05}px}
  .logo{display:flex;align-items:center;gap:${w * 0.012}px;font:700 ${w * 0.03}px/1 B}.logo svg{width:${w * 0.045}px}
  h1{margin:0;font:800 ${w * 0.0465}px/1.12 B;text-wrap:balance}p{margin:0;font:500 ${w * 0.0195}px/1.45 B;color:#575349}
  .pic{background:url(${street}) 52% 50%/cover}</style>
  <div class="text"><div class="logo">${svg}<span>Loafstack</span></div><h1>Từ 10 tới 100 triệu khách, bằng một xe bánh mì</h1>
  <p>Học System Design, CI/CD và bảo mật API bằng cách tự tay vận hành.</p></div><div class="pic"></div>`;

// App icons: a plate on Apple's icon grid for macOS, filling the square for Windows.
const plate = (size, inset, radius) =>
  `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center"><div style="width:${size - inset * 2}px;height:${size - inset * 2}px;border-radius:${radius}px;background:#1f49cc;display:grid;place-items:center"><div style="width:62%;line-height:0">${white}</div></div>`;
const dmg = `<style>${css}
  body{margin:0;width:600px;height:440px;background:#faf5e9;color:#1c1b19;font-family:B;position:relative}
  svg.arrow{position:absolute;left:252px;top:172px}
  div{position:absolute;left:48px;right:48px;top:300px;text-align:center;font:500 13px/1.5 B;color:#575349}
  b{display:block;font:700 16px/1.4 B;color:#1c1b19;margin-bottom:6px}</style>
  <svg class="arrow" width="96" height="36" viewBox="0 0 96 36" fill="none" stroke="#1f49cc" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h84M74 5l14 13-14 13"/></svg>
  <div><b>Kéo Loafstack vào Applications</b>Lần đầu mở, nếu macOS chặn: vào Cài đặt hệ thống,<br>Quyền riêng tư và bảo mật, kéo xuống, bấm "Vẫn mở".</div>`;

const jobs = [
  ['public/icon-180.png', 180, 180, icon(180, 30, '#fff', svg)],
  ['docs/brand/icon-512.png', 512, 512, icon(512, 84, '#1f49cc', white)],
  ['public/og.png', 1200, 630, banner(1200, 630)],
  ['docs/brand/banner.png', 1600, 640, banner(1600, 640)],
  ['src-tauri/icons/mac.png', 1024, 1024, plate(1024, 100, 185)],
  ['src-tauri/icons/icon.png', 512, 512, plate(512, 8, 96)],
  ['src-tauri/dmg/dmg.png', 600, 440, dmg],
  ['src-tauri/dmg/dmg@2x.png', 600, 440, dmg, 2],
];
/** Small pictures on the home page. */
const cards = ['pho', 'pho-toi', 'xuong', 'xuong-toi', 'ca-truc'];

for (const dir of ['docs/brand', 'src-tauri/icons', 'src-tauri/dmg', 'public/cards'])
  await mkdir(join(root, dir), { recursive: true });
const browser = await chromium.launch();
await Promise.all([
  ...jobs.map(async ([file, width, height, html, deviceScaleFactor = 1]) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await writeFile(join(root, file), await page.screenshot({ omitBackground: true }));
    console.log(file);
  }),
  ...cards.map(async (name) => {
    const page = await browser.newPage();
    const url = await page.evaluate(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 600;
        canvas.getContext('2d').drawImage(img, 0, 0, 960, 600);
        return canvas.toDataURL('image/webp', 0.86);
      },
      await data(`docs/screenshots/the-${name}.png`, 'image/png'),
    );
    await writeFile(join(root, `public/cards/${name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(`public/cards/${name}.webp`);
  }),
]);
await browser.close();

// macOS wants room around the icon, Windows does not, so each gets its own.
const icons = await mkdtemp(join(tmpdir(), 'loafstack-icons-'));
for (const [from, to] of [
  ['mac.png', 'icon.icns'],
  ['icon.png', 'icon.ico'],
]) {
  run('npx', 'tauri', 'icon', join(root, 'src-tauri/icons', from), '-o', icons);
  await copyFile(join(icons, to), join(root, 'src-tauri/icons', to));
}
await rm(icons, { recursive: true });
