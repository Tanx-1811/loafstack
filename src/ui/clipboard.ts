/** Set by the installed app; see desktop/preload.cjs. */
declare global {
  interface Window {
    loafstackApp?: { platform: string; version: string };
  }
}

export const isApp = (): boolean => typeof window !== 'undefined' && Boolean(window.loafstackApp);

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
    return false;
  }
}

export function saveFile(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
