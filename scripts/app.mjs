// The desktop app: `dev` opens it, `mac` and `win` leave an installer in release/, `rust` checks the shell.
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { needRust, retry, root, run, windows } from './run.mjs';

const what = process.argv[2];
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const release = join(root, 'release');
const built = (target) => join(root, 'src-tauri/target', target, 'release/bundle');
needRust();

if (what === 'dev') run('npx', 'tauri', 'dev');

if (what === 'rust') {
  const at = ['--manifest-path', 'src-tauri/Cargo.toml'];
  run('cargo', 'fmt', ...at, '--check');
  run('cargo', 'clippy', ...at, '--all-targets', '--', '-D', 'warnings');
  run('cargo', 'test', ...at);
}

if (what === 'mac') {
  const target = 'universal-apple-darwin';
  run('rustup', 'target', 'add', 'aarch64-apple-darwin', 'x86_64-apple-darwin');
  run('npx', 'tauri', 'build', '--bundles', 'app', '--target', target);
  // Put together by hand: the usual way drives Finder, which asks for permission and fails on build machines.
  const dir = await mkdtemp(join(tmpdir(), 'loafstack-dmg-'));
  await cp(join(built(target), 'macos/Loafstack.app'), join(dir, 'Loafstack.app'), {
    recursive: true,
    verbatimSymlinks: true,
  });
  await symlink('/Applications', join(dir, 'Applications'));
  await cp(join(root, 'src-tauri/dmg/window.DS_Store'), join(dir, '.DS_Store'));
  const pictures = ['dmg.png', 'dmg@2x.png'].map((f) => join(root, 'src-tauri/dmg', f));
  run('tiffutil', '-cathidpicheck', ...pictures, '-out', join(dir, '.background.tiff'));
  await mkdir(release, { recursive: true });
  const file = join(release, `Loafstack-${version}-mac.dmg`);
  const image = ['-volname', 'Loafstack', '-srcfolder', dir, '-fs', 'HFS+', '-format', 'ULFO'];
  // Now and then a build machine says the disk is busy.
  retry(3, 'hdiutil', 'create', '-ov', '-quiet', ...image, file);
  await rm(dir, { recursive: true });
  console.log(file);
}

if (what === 'win') {
  // From a Mac this needs `brew install mingw-w64 makensis`; the published file is built on Windows.
  const target = windows ? 'x86_64-pc-windows-msvc' : 'x86_64-pc-windows-gnu';
  run('rustup', 'target', 'add', target);
  run('npx', 'tauri', 'build', '--bundles', 'nsis', '--target', target);
  const dir = join(built(target), 'nsis');
  const made = (await readdir(dir)).find((f) => f.includes(`_${version}_`) && f.endsWith('.exe'));
  await mkdir(release, { recursive: true });
  const file = join(release, `Loafstack-${version}-windows-setup.exe`);
  await cp(join(dir, made), file);
  console.log(file);
}
