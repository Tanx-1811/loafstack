/** Turns loafstack://bai/them-xe?so=4 into the hash route the page understands, or null if it looks wrong. */
export function routeOf(link) {
  if (typeof link !== 'string' || link.length > 4000) return null;
  const m = /^loafstack:\/\/([a-z0-9/-]{0,120})(\?[\w=&.%~!+-]*)?$/i.exec(link);
  if (!m) return null;
  return `#/${m[1].replace(/\/+$/, '')}${m[2] ?? ''}`;
}

/** The link the system passed on the command line, if any (Windows starts the app this way). */
export const linkIn = (argv) => argv.find((a) => a.startsWith('loafstack://'));
