import type { Context, Next } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import type { Env } from '../types';

const COOKIE_NAME = 'rec_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 horas

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signPayload(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return toHex(sig);
}

function getSessionSecret(env: Env): string {
  return env.SESSION_SECRET || `${env.ADMIN_USER || 'admin'}:${env.ADMIN_PASS || 'dev'}:fallback`;
}

export function verifyAdminCredentials(env: Env, user: string, pass: string): boolean {
  const expectedUser = env.ADMIN_USER || '';
  const expectedPass = env.ADMIN_PASS || '';
  if (!expectedUser || !expectedPass) return false;
  return timingSafeEqual(user, expectedUser) && timingSafeEqual(pass, expectedPass);
}

export async function createAdminSession(c: Context<{ Bindings: Env }>, username: string): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${username}|${exp}`;
  const sig = await signPayload(getSessionSecret(c.env), payload);
  const token = `${btoa(payload)}.${sig}`;
  const isHttps = new URL(c.req.url).protocol === 'https:';

  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearAdminSession(c: Context<{ Bindings: Env }>): void {
  deleteCookie(c, COOKIE_NAME, { path: '/' });
}

export async function isAdminAuthenticated(c: Context<{ Bindings: Env }>): Promise<boolean> {
  const token = getCookie(c, COOKIE_NAME);
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;

  try {
    const payload = atob(parts[0]);
    const expectedSig = await signPayload(getSessionSecret(c.env), payload);
    if (!timingSafeEqual(parts[1], expectedSig)) return false;

    const [, expStr] = payload.split('|');
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return false;
    return true;
  } catch {
    return false;
  }
}

export async function requireAdminApi(c: Context<{ Bindings: Env }>, next: Next) {
  const authed = await isAdminAuthenticated(c);
  if (!authed) {
    return c.json({ error: 'No autorizado. Iniciá sesión como administrador.' }, 401);
  }
  await next();
}
