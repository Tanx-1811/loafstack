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
const tree = `https://github.com/Tanx-1811/loafstack/blob/v${version}`;
const guide = `${tree}/docs/cai-dat.md`;
console.log(`Học System Design, CI/CD và bảo mật API bằng cách vận hành một xe bánh mì 3D. Miễn phí, mã nguồn mở, chạy không cần mạng.

## Có gì mới

${part.slice(part.indexOf('\n')).trim()}

Các bản trước: [nhật ký thay đổi](${tree}/CHANGELOG.md).

## Cài đặt

- **Mac** (macOS 13 trở lên, chip Apple và Intel): tải \`Loafstack-${version}-mac.dmg\`, mở ra, kéo Loafstack vào Applications.
- **Windows** (10 trở lên, 64-bit): tải \`Loafstack-${version}-windows-setup.exe\` rồi mở.

App chưa có chứng chỉ trả phí nên lần đầu mở máy sẽ cảnh báo. Cách cho phép và cách gỡ: [hướng dẫn cài đặt](${guide}).

Mã kiểm tra của từng tệp nằm trong \`SHA256SUMS.txt\`. Hai bộ cài do GitHub dựng thẳng từ mã nguồn của repo này; tự kiểm bằng \`gh attestation verify <tệp> --repo Tanx-1811/loafstack\`.`);
