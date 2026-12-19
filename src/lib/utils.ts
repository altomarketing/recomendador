import type { CampaignRow, Env } from '../types';

const SHORT_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function generateShortCode(length = 7): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHORT_ALPHABET[bytes[i] % SHORT_ALPHABET.length];
  }
  return out;
}

export function generateToken(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeWhatsapp(phone: string): string {
  return phone.replace(/\D+/g, '');
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidWhatsapp(phone: string): boolean {
  const digits = normalizeWhatsapp(phone);
  return digits.length >= 8 && digits.length <= 16;
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const xff = request.headers.get('X-Forwarded-For');
  if (xff && xff.trim()) return xff.split(',')[0].trim();
  return '127.0.0.1';
}

export async function hashIp(env: Env, ip: string): Promise<string> {
  const salt = env.IP_HASH_SALT || env.SESSION_SECRET || 'recomendador-default-salt';
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function isCampaignExpired(campaign: CampaignRow): boolean {
  if (!campaign.expires_at) return false;
  const exp = Date.parse(campaign.expires_at);
  if (Number.isNaN(exp)) return false;
  return Date.now() > exp;
}

export function isCampaignOpen(campaign: CampaignRow): boolean {
  return campaign.status === 'active' && !isCampaignExpired(campaign);
}

export function renderShareTemplate(
  template: string,
  vars: { nombre: string; link: string; titulo: string; meta: number }
): string {
  return template
    .replace(/\{\{\s*nombre\s*\}\}/gi, vars.nombre)
    .replace(/\{\{\s*link\s*\}\}/gi, vars.link)
    .replace(/\{\{\s*titulo\s*\}\}/gi, vars.titulo)
    .replace(/\{\{\s*meta\s*\}\}/gi, String(vars.meta));
}

export function toCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getOrigin(request: Request): string {
  const url = new URL(request.url);
  return url.origin;
}

export function resolveAbsoluteUrl(origin: string, maybeRelative: string): string {
  if (!maybeRelative) return '';
  if (/^https?:\/\//i.test(maybeRelative)) return maybeRelative;
  return `${origin}${maybeRelative.startsWith('/') ? '' : '/'}${maybeRelative}`;
}
