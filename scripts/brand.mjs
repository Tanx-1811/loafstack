// Renders every brand picture from public/favicon.svg and docs/screenshots/canh-pho.png.
// Run `npm run screenshots` first if the street has changed.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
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
  body{margin:0;width:${w}px;height:${h}px;display:grid;grid-template-columns:42% 58%;font-family:B;background:#1f49cc;color:#fff}
  div.text{display:flex;flex-direction:column;justify-content:center;gap:${h * 0.045}px;padding:0 ${w * 0.035}px 0 ${w * 0.05}px}
  .logo{display:flex;align-items:center;gap:${w * 0.012}px;font:700 ${w * 0.03}px/1 B}.logo svg{width:${w * 0.045}px}
  h1{margin:0;font:800 ${w * 0.0465}px/1.12 B;text-wrap:balance}p{margin:0;font:500 ${w * 0.0195}px/1.45 B;color:#d3deff}
  .pic{background:url(${street}) 52% 50%/cover}</style>
  <div class="text"><div class="logo">${white}<span>Loafstack</span></div><h1>Từ 10 tới 100 triệu khách, bằng một xe bánh mì</h1>
  <p>Học System Design, CI/CD và bảo mật API bằng cách tự tay vận hành.</p></div><div class="pic"></div>`;

const jobs = [
  ['public/icon-180.png', 180, 180, icon(180, 30, '#fff', svg)],
  ['docs/brand/icon-512.png', 512, 512, icon(512, 84, '#1f49cc', white)],
  ['public/og.png', 1200, 630, banner(1200, 630)],
  ['docs/brand/banner.png', 1600, 640, banner(1600, 640)],
];

await mkdir(join(root, 'docs/brand'), { recursive: true });
const browser = await chromium.launch();
await Promise.all(
  jobs.map(async ([file, width, height, html]) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await writeFile(join(root, file), await page.screenshot());
    console.log(file);
  }),
);
await browser.close();
