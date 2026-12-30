const encoder = new TextEncoder();

export const canSign = (): boolean => typeof crypto !== 'undefined' && Boolean(crypto.subtle);

async function hmac(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret || ' '),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

export const hmacHex = async (secret: string, message: string): Promise<string> =>
  [...(await hmac(secret, message))].map((b) => b.toString(16).padStart(2, '0')).join('');

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const encodePart = (value: string): string => base64url(encoder.encode(value));

export function decodePart(part: string): string {
  const raw = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
}

export const jwtSignature = async (secret: string, header: string, payload: string): Promise<string> =>
  base64url(await hmac(secret, `${header}.${payload}`));
