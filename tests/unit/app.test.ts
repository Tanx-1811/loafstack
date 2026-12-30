import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('app cài đặt', () => {
  it('trang không ra mạng', () => {
    const csp: string = JSON.parse(read('src-tauri/tauri.conf.json')).app.security.csp;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("script-src 'self';");
    // The one address left is how the page talks to its own app on Windows.
    expect(csp.match(/https?:\S+/g)).toEqual(['http://ipc.localhost;']);
  });

  it('trang chỉ được lưu tiến độ và mở hộp thoại lưu tệp', () => {
    const { permissions } = JSON.parse(read('src-tauri/capabilities/main.json'));
    expect(permissions).toEqual(['allow-save-progress', 'allow-save-file']);
  });
});

describe('quy trình phát hành', () => {
  it('chỉ chạy khi có người đẩy tag phiên bản hoặc tự bấm', () => {
    const on = /^on:\n([\s\S]*?)\n\n/m.exec(read('.github/workflows/release.yml'))![1];
    expect(on).toBe("  push:\n    tags: ['v*.*.*']\n  workflow_dispatch:");
  });

  it('nhật ký thay đổi có mục cho phiên bản này', () => {
    const { version } = JSON.parse(read('package.json'));
    expect(read('CHANGELOG.md')).toMatch(new RegExp(`^## ${version.replaceAll('.', '\\.')} \\(`, 'm'));
  });
});
