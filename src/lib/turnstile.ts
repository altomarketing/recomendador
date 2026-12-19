import type { Env } from '../types';

export async function verifyTurnstile(
  env: Env,
  token: string | undefined,
  remoteIp: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  // Si no hay clave configurada (ej. desarrollo local), omitir validación
  if (!secret) {
    return { ok: true };
  }

  if (!token || !token.trim()) {
    return { ok: false, error: 'Completá la verificación de seguridad antes de continuar.' };
  }

  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', token.trim());
  formData.append('remoteip', remoteIp);

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data.success) {
      return { ok: true };
    }
    return { ok: false, error: 'La verificación de seguridad falló. Recargá la página e intentá de nuevo.' };
  } catch {
    return { ok: false, error: 'No se pudo validar la verificación de seguridad. Intentá de nuevo.' };
  }
}
