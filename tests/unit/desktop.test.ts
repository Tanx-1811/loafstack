import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { serve } from '../../desktop/files.mjs';
import { linkIn, routeOf } from '../../desktop/link.mjs';

describe('liên kết loafstack://', () => {
  it('đổi thành đường dẫn trong trang', () => {
    expect(routeOf('loafstack://bai/them-xe?so=4')).toBe('#/bai/them-xe?so=4');
    expect(routeOf('loafstack://xuong?d=0_-12.5_0_0~4_0_0_1!0_1&khach=3')).toBe(
      '#/xuong?d=0_-12.5_0_0~4_0_0_1!0_1&khach=3',
    );
    expect(routeOf('loafstack://')).toBe('#/');
    expect(routeOf('loafstack://pho/')).toBe('#/pho');
  });
  it('từ chối mọi thứ lạ', () => {
    for (const bad of [
      undefined,
      '',
      'https://example.com',
      'loafstack://../../etc',
      'loafstack://bai/<script>',
      'loafstack://bai#x',
      'loafstack://bai?a="b"',
      `loafstack://${'a'.repeat(5000)}`,
    ])
      expect(routeOf(bad)).toBeNull();
  });
  it('tìm liên kết trong dòng lệnh của Windows', () => {
    expect(linkIn(['Loafstack.exe', '--flag', 'loafstack://pho'])).toBe('loafstack://pho');
    expect(linkIn(['Loafstack.exe'])).toBeUndefined();
  });
});

describe('phục vụ trang trong app', () => {
  let get: (url: string) => Promise<Response>;
  beforeAll(async () => {
    const dir = await mkdtemp(join(tmpdir(), 'loafstack-'));
    await mkdir(join(dir, 'dist/assets'), { recursive: true });
    await writeFile(join(dir, 'secret.txt'), 'bí mật');
    await writeFile(join(dir, 'dist/index.html'), '<html><script>var a = 1;</script></html>');
    await writeFile(join(dir, 'dist/lf.html'), '<script>\nvar a;\n</script>');
    await writeFile(join(dir, 'dist/crlf.html'), '<script>\r\nvar a;\r\n</script>');
    await writeFile(join(dir, 'dist/assets/a.js'), '1');
    const answer = serve(join(dir, 'dist'));
    get = (url) => answer({ url } as Request);
  });

  it('trả trang chủ kèm chính sách chỉ cho chạy mã của mình', async () => {
    const r = await get('app://loafstack/');
    expect(r.status).toBe(200);
    const csp = r.headers.get('content-security-policy')!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toMatch(/script-src 'self' 'sha256-[\w+/=]+';/);
    expect(csp).not.toContain('http');
    expect((await get('app://loafstack/assets/a.js')).headers.get('content-type')).toContain('javascript');
  });

  it('trang đóng gói trên Windows (xuống dòng CRLF) vẫn ra cùng một mã băm', async () => {
    const script = (r: Response) => /'sha256-[^']+'/.exec(r.headers.get('content-security-policy')!)![0];
    expect(script(await get('app://loafstack/crlf.html'))).toBe(script(await get('app://loafstack/lf.html')));
  });

  it('không lấy được gì ngoài thư mục của trang', async () => {
    for (const url of [
      'app://loafstack/%2e%2e/secret.txt',
      'app://loafstack/..%2fsecret.txt',
      'app://loafstack/assets/..%2f..%2fsecret.txt',
      'app://khac/index.html',
    ])
      expect([403, 404], url).toContain((await get(url)).status);
    expect((await get('app://loafstack/khong-co')).status).toBe(404);
    expect((await get('app://loafstack/%E0%A4%A')).status).toBe(400);
  });
});
