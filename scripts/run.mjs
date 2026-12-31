// Shared by the scripts that need Rust.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const windows = process.platform === 'win32';

// rustup puts its tools here, and not every shell knows about it.
const cargo = join(homedir(), '.cargo/bin');
export const env = { ...process.env };
const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
if (existsSync(cargo)) env[key] = `${cargo}${delimiter}${env[key]}`;

// Rust writes the paths of its sources into the app; keep the builder's user name out of them.
env.CARGO_ENCODED_RUSTFLAGS = [
  `--remap-path-prefix=${root}=loafstack`,
  `--remap-path-prefix=${process.env.CARGO_HOME ?? join(homedir(), '.cargo')}=cargo`,
  `--remap-path-prefix=${homedir()}=home`,
].join('\x1f');

const start = (command, args) => spawnSync(command, args, { cwd: root, stdio: 'inherit', shell: windows, env });

/** Runs a command, and again after a pause for as long as `tries` allows. */
export function retry(tries, command, ...args) {
  for (; tries > 1; tries--) {
    if (start(command, args).status === 0) return;
    console.error(`${command} chưa được, thử lại sau 5 giây.`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
  }
  run(command, ...args);
}

export function run(command, ...args) {
  const done = start(command, args);
  if (done.error || done.status) {
    if (done.error) console.error(done.error.message);
    process.exit(done.status || 1);
  }
}

export function needRust() {
  if (spawnSync('cargo', ['--version'], { shell: windows, env }).status === 0) return;
  console.error('Chưa có Rust. Cài theo hướng dẫn ở https://rustup.rs rồi chạy lại.');
  process.exit(1);
}
