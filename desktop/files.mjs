import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

/**
 * Nothing is ever fetched from the internet, and only our own scripts run.
 * Browsers turn CRLF into LF before hashing, so a page built on Windows has to be hashed that way too.
 */
function policy(html) {
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`,
  );
  return [
    "default-src 'none'",
    `script-src 'self' ${inline.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** Answers app://loafstack/... from the built page, and nothing outside it. */
export function serve(root) {
  const base = normalize(root + sep);
  return async (request) => {
    const { host, pathname } = new URL(request.url);
    let path;
    try {
      path = normalize(join(base, decodeURIComponent(pathname === '/' ? '/index.html' : pathname)));
    } catch {
      return new Response('', { status: 400 });
    }
    if (host !== 'loafstack' || !path.startsWith(base) || path.includes('\0')) return new Response('', { status: 403 });
    try {
      const body = await readFile(path);
      const headers = {
        'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
        'x-content-type-options': 'nosniff',
      };
      if (extname(path) === '.html') headers['content-security-policy'] = policy(body.toString('utf8'));
      return new Response(body, { headers });
    } catch {
      return new Response('', { status: 404 });
    }
  };
}
