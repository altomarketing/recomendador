import type { Env } from '../types';

export const N8N_WEBHOOK_URL = 'https://n8n.altomarketing.com.ar/webhook/precalificador';
const N8N_TIMEOUT_MS = 10_000;
const TELEGRAM_TIMEOUT_MS = 8_000;

export interface RegistrationWebhookInput {
  name: string;
  email: string;
  whatsapp: string;
  campaignTitle: string;
  campaignSlug: string;
}

export interface N8nLeadPayload {
  name: string;
  phone: string;
  email: string;
  utm_source: string;
  utm_campaign: string;
}

/**
 * Formatea un número de WhatsApp para N8N (idealmente con código de país +549...).
 * - Respeta códigos de país explícitos con "+".
 * - Normaliza números locales argentinos de 10 dígitos (o 11 empezando con "0") a "+549...".
 * - Normaliza "54" + 10 dígitos sin el "9" a "+549...".
 */
export function formatPhoneForWebhook(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/\D+/g, '');
  if (!digits) return '';

  if (trimmed.startsWith('+')) {
    if (digits.startsWith('54') && !digits.startsWith('549') && digits.length === 12) {
      return `+549${digits.slice(2)}`;
    }
    return `+${digits}`;
  }

  if (digits.startsWith('00') && digits.length > 10) {
    return `+${digits.slice(2)}`;
  }

  if (digits.startsWith('549') && digits.length === 13) {
    return `+${digits}`;
  }

  if (digits.startsWith('54') && digits.length === 12) {
    return `+549${digits.slice(2)}`;
  }

  if (digits.startsWith('0') && digits.length === 11) {
    return `+549${digits.slice(1)}`;
  }

  if (digits.length === 10) {
    return `+549${digits}`;
  }

  return `+${digits}`;
}

export async function sendTelegramAlert(
  env: Env,
  text: string
): Promise<{ ok: boolean; error?: string }> {
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();

  if (!botToken || !chatId) {
    const error = 'TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID no están configurados.';
    console.warn('Alerta Telegram omitida:', error);
    return { ok: false, error };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      const error = `HTTP ${res.status}${body ? ` — ${body.slice(0, 300)}` : ''}`;
      console.error('Error al enviar alerta a Telegram:', error);
      return { ok: false, error };
    }

    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    console.error('Excepción al enviar alerta a Telegram:', error);
    return { ok: false, error };
  }
}

function buildErrorAlertMessage(
  input: RegistrationWebhookInput,
  payload: N8nLeadPayload,
  reason: string
): string {
  return [
    '⚠️ Error al enviar registro a N8N (Recomendador)',
    '',
    `Campaña: ${input.campaignTitle} (/c/${input.campaignSlug})`,
    `Nombre: ${payload.name}`,
    `Email: ${payload.email}`,
    `Teléfono: ${payload.phone}`,
    '',
    `Detalle: ${reason}`,
    `Endpoint: ${N8N_WEBHOOK_URL}`,
  ].join('\n');
}

/**
 * Envía el registro en segundo plano al webhook de N8N (sin etapaBot).
 * Si falla (timeout, error de red o HTTP no-2xx), envía una alerta por Telegram.
 * Nunca lanza excepciones para no interferir con el flujo de registro.
 */
export async function notifyN8nRegistration(
  env: Env,
  input: RegistrationWebhookInput
): Promise<void> {
  const payload: N8nLeadPayload = {
    name: input.name.trim(),
    phone: formatPhoneForWebhook(input.whatsapp),
    email: input.email.trim(),
    utm_source: 'Web-recomendador',
    utm_campaign: 'Recomendador',
  };

  try {
    const res = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(N8N_TIMEOUT_MS),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      const snippet = bodyText.trim().slice(0, 300);
      const reason = snippet ? `HTTP ${res.status} — ${snippet}` : `HTTP ${res.status}`;
      console.error('Webhook N8N respondió con error:', reason);
      await sendTelegramAlert(env, buildErrorAlertMessage(input, payload, reason));
    }
  } catch (err) {
    const reason =
      err instanceof Error ? `${err.name}: ${err.message}` : String(err || 'Error desconocido');
    console.error('Error de red/timeout al llamar webhook N8N:', reason);
    await sendTelegramAlert(env, buildErrorAlertMessage(input, payload, reason));
  }
}
