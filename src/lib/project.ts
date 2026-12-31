import { version } from '../../package.json';
import { isApp } from './native.ts';

export const VERSION = version;
export const SOURCE = 'https://github.com/Tanx-1811/loafstack';
export const RELEASES = `${SOURCE}/releases`;

/** The form for a problem, with the parts filled in that people rarely know by heart. */
export function reportUrl(): string {
  const about = { template: 'loi.yml', 'phien-ban': `${VERSION}, ${isApp() ? 'app' : 'trình duyệt'}` };
  return `${SOURCE}/issues/new?${new URLSearchParams(about)}`;
}
