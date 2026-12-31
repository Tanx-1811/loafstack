// Builds the desktop app with a self-check inside, opens its real window, and judges the report.
// Works the same on macOS and Windows, where the system web views cannot be driven from outside.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { needRust, root, run, windows } from './run.mjs';

const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
needRust();
if (!process.argv.includes('--no-web')) run('npm', 'run', 'build');
const config = ['--config', 'src-tauri/selftest/tauri.conf.json'];
run('npx', 'tauri', 'build', '--debug', '--no-bundle', '--features', 'selftest', ...config);

const dir = await mkdtemp(join(tmpdir(), 'loafstack-'));
const report = join(dir, 'report.json');
const data = join(dir, 'data');
await mkdir(data);
const before = { state: { text: 'large', tipSeen: true, report: { 'them-xe': 'có' } }, version: 1 };
await writeFile(join(data, 'progress.json'), JSON.stringify(before));

// macOS hands links only to packaged apps, so this part is seen on Windows alone.
const link = 'loafstack://bai/tu-giu-nong?tu=1';
const app = spawn(
  join(root, 'src-tauri/target/debug', windows ? 'loafstack.exe' : 'loafstack'),
  windows ? [link] : [],
  {
    env: { ...process.env, LOAFSTACK_SELFTEST: report, LOAFSTACK_DATA: data },
    stdio: 'inherit',
  },
);
const late = setTimeout(() => app.kill(), 90_000);
await new Promise((done) => app.on('exit', done));
clearTimeout(late);

const seen = JSON.parse(await readFile(report, 'utf8').catch(() => '{"error":"app không báo lại trong 90 giây"}'));
const saved = JSON.parse(await readFile(join(data, 'progress.json'), 'utf8'));
// On Windows the web view can hold on to its files for a moment after the app is gone.
await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
console.log(JSON.stringify(seen, null, 2));

const checks = {
  'không có lỗi': !seen.error,
  'biết mình là app, đúng phiên bản': seen.app?.version === version,
  'nạp lại tiến độ từ tệp trước khi vẽ': seen.restored === 'có' && seen.textSize === '115%',
  // Build machines may have no graphics card; the page then shows its plain list.
  'vẽ được cảnh 3D': process.env.CI ? seen.fps > 0 : seen.scene && seen.webgl && seen.fps >= 30,
  'ghi tiến độ ra tệp': Object.keys(saved.state.cards ?? {}).length === 1,
  'mở được giấy phép của các thư viện đi kèm': seen.licences === true,
  'trang không vướng chính sách bảo mật của mình': seen.ownPagesClean === true,
  // Windows hands the page an empty stand-in even when no window was opened.
  'không ra mạng, không sang trang khác': seen.offline && (seen.newWindow || seen.refusedWindows > 0) && seen.stayed,
  'không gọi được lệnh ngoài danh sách': seen.noOpenDialog && seen.noWindowControl && seen.noUnknown,
  'từ chối ghi tệp hỏng': seen.badProgressRefused,
};
for (const [name, ok] of Object.entries(checks)) console.log(ok ? '✓' : '✗', name);
if (windows) console.log(seen.opened === '#/bai/tu-giu-nong?tu=1' ? '✓' : '△', 'mở đúng liên kết loafstack://');
process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
