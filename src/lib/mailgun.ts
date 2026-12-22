import type { Env } from '../types';
import { escapeHtml } from './utils';

const MAILGUN_TIMEOUT_MS = 12_000;

export function isMailgunConfigured(env: Env): boolean {
  return Boolean(env.MAILGUN_API_KEY?.trim() && env.MAILGUN_DOMAIN?.trim() && env.MAILGUN_FROM?.trim());
}

function getMailgunBaseUrl(env: Env): string {
  const region = (env.MAILGUN_REGION || 'us').trim().toLowerCase();
  return region === 'eu' ? 'https://api.eu.mailgun.net' : 'https://api.mailgun.net';
}

export async function sendMailgunEmail(
  env: Env,
  params: { to: string; subject: string; text: string; html: string }
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const apiKey = env.MAILGUN_API_KEY?.trim();
  const domain = env.MAILGUN_DOMAIN?.trim();
  const from = env.MAILGUN_FROM?.trim();

  if (!apiKey || !domain || !from) {
    return {
      ok: false,
      error: 'Mailgun no está configurado (faltan MAILGUN_API_KEY, MAILGUN_DOMAIN o MAILGUN_FROM).',
    };
  }

  const endpoint = `${getMailgunBaseUrl(env)}/v3/${encodeURIComponent(domain)}/messages`;
  const form = new FormData();
  form.append('from', from);
  form.append('to', params.to);
  form.append('subject', params.subject);
  form.append('text', params.text);
  form.append('html', params.html);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${btoa(`api:${apiKey}`)}`,
      },
      body: form,
      signal: AbortSignal.timeout(MAILGUN_TIMEOUT_MS),
    });

    const rawText = await res.text().catch(() => '');
    if (!res.ok) {
      return {
        ok: false,
        error: `Mailgun HTTP ${res.status}${rawText ? ` — ${rawText.slice(0, 240)}` : ''}`,
      };
    }

    let id: string | undefined;
    try {
      const parsed = JSON.parse(rawText) as { id?: string };
      id = parsed.id;
    } catch {
      // respuesta no JSON
    }

    return { ok: true, id };
  } catch (err) {
    const error = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    return { ok: false, error };
  }
}

export async function sendVerificationEmail(
  env: Env,
  opts: { to: string; name: string; campaignTitle: string; confirmUrl: string }
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const firstName = opts.name.trim().split(/\s+/)[0] || opts.name.trim();
  const subject = `🎁 Confirmá tu email para desbloquear tu premio · ${opts.campaignTitle}`;

  const text = [
    `¡Hola ${firstName}!`,
    '',
    `Ya estás a un clic de desbloquear tu premio en "${opts.campaignTitle}".`,
    'Confirmá tu correo electrónico haciendo clic en el siguiente enlace para ver las instrucciones y el link de retiro:',
    '',
    opts.confirmUrl,
    '',
    'Guardá este correo para volver a consultar tu progreso cuando quieras.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;padding:32px;">
          <tr>
            <td>
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#4f46e5;">
                ${escapeHtml(opts.campaignTitle)}
              </p>
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0f172a;">
                ¡Hola, ${escapeHtml(firstName)}! Confirmá tu email para retirar tu premio
              </h1>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#334155;">
                Hacé clic en el botón de abajo para validar tu correo electrónico y <strong>desbloquear al instante tu premio</strong> en tu panel personal:
              </p>
              <p style="margin:0 0 24px;text-align:center;">
                <a href="${escapeHtml(opts.confirmUrl)}" style="display:inline-block;background-color:#059669;color:#ffffff;font-weight:700;font-size:15px;text-decoration:none;padding:14px 28px;border-radius:12px;">
                  Confirmar email y desbloquear mi premio →
                </a>
              </p>
              <p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#64748b;">
                Si el botón no funciona, copiá y pegá este enlace en tu navegador:<br />
                <a href="${escapeHtml(opts.confirmUrl)}" style="color:#4f46e5;word-break:break-all;">${escapeHtml(opts.confirmUrl)}</a>
              </p>
              <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0 16px;" />
              <p style="margin:0;font-size:12px;color:#94a3b8;">
                Tip: guardá este correo para volver a consultar tus referidos confirmados cuando quieras.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return sendMailgunEmail(env, { to: opts.to, subject, text, html });
}
