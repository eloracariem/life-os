import { NextResponse } from 'next/server';
import { COOKIE, sessionToken, safeEqual } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const form = await req.formData().catch(() => null);
  const pw = form ? String(form.get('password') || '') : '';
  const expected = process.env.APP_PASSWORD;
  const url = new URL('/', req.url);
  if (!expected) {
    return NextResponse.redirect(new URL('/login?e=setup', req.url), 303);
  }
  if (!safeEqual(pw, expected)) {
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.redirect(new URL('/login?e=1', req.url), 303);
  }
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(COOKIE, await sessionToken(), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30
  });
  return res;
}
