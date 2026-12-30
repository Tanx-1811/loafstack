import { isApp, native } from '../lib/native.ts';

/** Address other people can open: a web link, or a link that opens the installed app. */
export function shareUrl(route: string): string {
  if (isApp()) return `loafstack://${route}`;
  return `${window.location.origin}${window.location.pathname}#/${route}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyOldWay(text);
  }
}

/** Some web views refuse the modern call. */
function copyOldWay(text: string): boolean {
  const box = document.createElement('textarea');
  box.value = text;
  box.style.cssText = 'position:fixed;opacity:0';
  document.body.append(box);
  const back = document.activeElement as HTMLElement | null;
  box.select();
  const done = document.execCommand('copy');
  box.remove();
  back?.focus();
  return done;
}

/** False when the person closed the dialog without saving. */
export async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  if (isApp()) return native<boolean>('save_file', { name, text }).catch(() => false);
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}
