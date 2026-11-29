// Single-password login. The cookie holds an HMAC of the password, so changing
// APP_PASSWORD on Vercel logs every device out. Works in Edge (middleware) and Node.
export const COOKIE = 'lo_session';

function b64url(buf) {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function secret() {
  return process.env.SESSION_SECRET || ('derived:' + (process.env.NOTION_TOKEN || ''));
}

export async function sessionToken() {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('lifeos-v1:' + pw));
  return b64url(sig);
}

export function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export async function isAuthed(cookieValue) {
  const t = await sessionToken();
  return !!t && safeEqual(cookieValue, t);
}
