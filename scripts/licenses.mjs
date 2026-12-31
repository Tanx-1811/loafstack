// Collects the licences of everything that ends up in the page or in the app, because most of them
// ask to be handed on with it. Writes public/giay-phep.txt and src/lib/libraries.json; run it again
// after changing a dependency (tests/unit/licenses.test.ts notices when somebody forgot).
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { env, needRust, root } from './run.mjs';

const read = (path) => readFileSync(path, 'utf8');
const IS_LICENCE = /^(licen[sc]e|copying|notice|unlicense|copyright)/i;

/** The licence files of a package; only the MIT one where the package lets us choose it. */
function texts(dir, licence) {
  const files = readdirSync(dir).filter((f) => IS_LICENCE.test(f) && !/\.(rs|js|ts|json|spdx)$/i.test(f));
  const choice = /\bMIT\b/.test(licence) && !/\bAND\b/.test(licence);
  const mit = files.filter((f) => /mit/i.test(f));
  const out = [];
  for (const f of choice && mit.length ? mit : files) {
    const path = join(dir, f);
    // A few packages keep their licences in a folder.
    const inside = statSync(path).isDirectory() ? readdirSync(path).map((x) => join(path, x)) : [path];
    for (const p of inside) out.push(read(p).replace(/\r/g, '').trim());
  }
  return out;
}

/** Authors by name; their addresses do not need another copy. */
const named = (author) => author?.replace(/\s*[<(][^>)]*[>)]/g, '');

/** Packages from npm that are part of the built page. Types never leave the editor. */
function web() {
  const { packages } = JSON.parse(read(join(root, 'package-lock.json')));
  return Object.entries(packages)
    .filter(([path, p]) => path && !p.dev && !p.devOptional && !p.optional)
    .map(([path, p]) => ({ path, name: path.split('node_modules/').at(-1), version: p.version, licence: p.license }))
    .filter((p) => !p.name.startsWith('@types/') && p.name !== 'csstype')
    .map(({ path, ...p }) => {
      const dir = join(root, path);
      const about = JSON.parse(read(join(dir, 'package.json')));
      const author = typeof about.author === 'string' ? about.author : about.author?.name;
      return {
        ...p,
        url: `https://www.npmjs.com/package/${p.name}`,
        author: named(author),
        texts: texts(dir, p.licence),
      };
    });
}

/** Rust libraries linked into the Mac or the Windows app, without those that only help to build it. */
function app() {
  const found = new Map();
  for (const target of ['aarch64-apple-darwin', 'x86_64-apple-darwin', 'x86_64-pc-windows-msvc']) {
    const args = ['metadata', '--manifest-path', 'src-tauri/Cargo.toml', '--format-version', '1', '--locked'];
    const done = spawnSync('cargo', [...args, '--filter-platform', target], {
      cwd: root,
      env,
      encoding: 'utf8',
      maxBuffer: 1 << 28,
    });
    if (done.status) throw new Error(done.stderr);
    const { packages, resolve } = JSON.parse(done.stdout);
    const about = new Map(packages.map((p) => [p.id, p]));
    const nodes = new Map(resolve.nodes.map((n) => [n.id, n]));
    const seen = new Set();
    const next = [resolve.root];
    while (next.length) {
      const id = next.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      if (about.get(id).targets.some((t) => t.kind.includes('proc-macro'))) continue;
      if (id !== resolve.root) found.set(id, about.get(id));
      for (const d of nodes.get(id).deps) if (d.dep_kinds.some((k) => k.kind === null)) next.push(d.pkg);
    }
  }
  return [...found.values()].map((p) => ({
    name: p.name,
    version: p.version,
    licence: p.license,
    url: `https://crates.io/crates/${p.name}/${p.version}`,
    home: p.repository,
    author: named(p.authors.join(', ')),
    texts: texts(dirname(p.manifest_path), p.license),
  }));
}

/** Some packages name their licence but leave the text out; a sibling from the same place may have it. */
function fill(list, mit) {
  for (const p of list) {
    if (p.texts.length) continue;
    const same = list.find((o) => o !== p && o.texts.length && o.licence === p.licence && o.home && o.home === p.home);
    if (same) p.texts = same.texts;
    else if (/\bMIT\b/.test(p.licence)) p.texts = [mit];
    else {
      const other = list.find((o) => o.texts.length && o.licence === p.licence);
      if (!other) throw new Error(`${p.name} ${p.version} (${p.licence}): không tìm thấy văn bản giấy phép`);
      p.texts = other.texts;
    }
    p.borrowed = true;
  }
}

const RULE = '='.repeat(78);
/** Packages with the very same words share one copy of them. */
function chapter(title, list) {
  const groups = new Map();
  for (const p of list) {
    const text = p.texts.join('\n\n');
    const key = text.replace(/\s+/g, ' ').toLowerCase();
    if (!groups.has(key)) groups.set(key, { text, all: [] });
    groups.get(key).all.push(p);
  }
  const parts = [...groups.values()].map(({ text, all }) => {
    const names = all.map(
      (p) =>
        `${p.name} ${p.version} (${p.licence})\n  ${p.url}` +
        (p.borrowed && p.author ? `\n  Tác giả ghi trong gói: ${p.author}` : ''),
    );
    return `${RULE}\n${names.join('\n')}\n${'-'.repeat(78)}\n${text}\n`;
  });
  return `${title}\n\n${parts.join('\n')}`;
}

needRust();
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : 1);
const page = web().sort(byName);
const shell = app().sort(byName);
const mit = `The MIT License (MIT)\n\n${read(join(root, 'LICENSE')).split('\n\n').slice(2).join('\n\n').trim()}`;
fill(page, mit);
fill(shell, mit);
const more = [
  {
    name: 'Rust standard library',
    version: '',
    licence: 'MIT OR Apache-2.0',
    url: 'https://github.com/rust-lang/rust',
    texts: [read(join(root, 'scripts/licenses/rust.txt')).trim()],
  },
  {
    name: 'Microsoft Edge WebView2 Loader',
    version: '',
    licence: 'BSD-3-Clause',
    url: 'https://www.nuget.org/packages/Microsoft.Web.WebView2',
    texts: [read(join(root, 'scripts/licenses/webview2.txt')).trim()],
  },
];

const head = `Loafstack theo giấy phép MIT:

${read(join(root, 'LICENSE')).trim()}

Loafstack dùng lại các phông chữ và thư viện dưới đây. Mỗi thứ giữ nguyên giấy phép
của tác giả. Mã nguồn của từng gói lấy được ở địa chỉ ghi ngay dưới tên gói; các gói
theo giấy phép MPL-2.0 được dùng nguyên bản, không sửa.
`;
const text = [
  head,
  chapter('PHẦN 1. PHÔNG CHỮ VÀ THƯ VIỆN CỦA TRANG', page),
  chapter('PHẦN 2. THƯ VIỆN CỦA VỎ APP TRÊN MAC VÀ WINDOWS', [...shell, ...more]),
].join('\n\n');
writeFileSync(join(root, 'public/giay-phep.txt'), text.replace(/[ \t]+$/gm, ''));

const list = page.map(({ name, version, licence }) => ({ name, version, licence }));
const json = { web: list, app: shell.map((p) => `${p.name} ${p.version}`) };
writeFileSync(join(root, 'src/lib/libraries.json'), `${JSON.stringify(json, null, 2)}\n`);
console.log(`${page.length} gói của trang, ${shell.length} thư viện của vỏ app, ${Math.round(text.length / 1024)} KB`);
