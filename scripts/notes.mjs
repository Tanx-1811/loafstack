// The text of a GitHub release: what CHANGELOG says about this version, then how to install.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './run.mjs';

const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const log = await readFile(join(root, 'CHANGELOG.md'), 'utf8');
const part = log.split(/^## /m).find((p) => p.startsWith(`${version} `));
if (!part) {
  console.error(`CHANGELOG.md chưa có mục ${version}.`);
  process.exit(1);
}
const guide = `https://github.com/Tanx-1811/loafstack/blob/v${version}/docs/cai-dat.md`;
console.log(`${part.slice(part.indexOf('\n')).trim()}

## Cài đặt

- **Mac** (macOS 13 trở lên, chip Apple và Intel): tải \`Loafstack-${version}-mac.dmg\`, mở ra, kéo Loafstack vào Applications.
- **Windows** (10 trở lên, 64-bit): tải \`Loafstack-${version}-windows-setup.exe\` rồi mở.

App chưa có chứng chỉ trả phí nên lần đầu mở máy sẽ cảnh báo. Cách cho phép và cách gỡ: [hướng dẫn cài đặt](${guide}).`);
