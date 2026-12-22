import { Hono } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { CampaignRow, Env, ParticipantRow } from '../types';
import {
  generateShortCode,
  generateToken,
  getClientIp,
  getOrigin,
  hashIp,
  isCampaignOpen,
  isValidEmail,
  isValidWhatsapp,
  normalizeEmail,
  normalizeWhatsapp,
} from '../lib/utils';
import { verifyTurnstile } from '../lib/turnstile';
import { notifyN8nRegistration, sendTelegramAlert } from '../lib/webhook';
import { isMailgunConfigured, sendVerificationEmail } from '../lib/mailgun';

export const apiPublic = new Hono<{ Bindings: Env }>();

apiPublic.post('/register', async (c) => {
  let body: {
    campaignId?: string;
    name?: string;
    email?: string;
    whatsapp?: string;
    refCode?: string;
    turnstileToken?: string;
  };

  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const campaignId = (body.campaignId || '').trim();
  const name = (body.name || '').trim();
  const email = (body.email || '').trim();
  const whatsapp = (body.whatsapp || '').trim();
  const refCode = (body.refCode || '').trim().toLowerCase();

  if (!campaignId) return c.json({ error: 'Campaña inválida.' }, 400);
  if (name.length < 2 || name.length > 100) {
    return c.json({ error: 'Ingresá tu nombre (entre 2 y 100 caracteres).' }, 400);
  }
  if (!isValidEmail(email)) {
    return c.json({ error: 'Ingresá un correo electrónico válido.' }, 400);
  }
  if (!isValidWhatsapp(whatsapp)) {
    return c.json({ error: 'Ingresá un número de WhatsApp válido (con código de área).' }, 400);
  }

  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?')
    .bind(campaignId)
    .first<CampaignRow>();

  if (!campaign) {
    return c.json({ error: 'La campaña no existe.' }, 404);
  }

  const emailNorm = normalizeEmail(email);
  const waNorm = normalizeWhatsapp(whatsapp);

  // Verificar si ya existe un participante con este email o WhatsApp en la campaña
  const existingByEmail = await c.env.DB.prepare(
    'SELECT * FROM participants WHERE campaign_id = ? AND email_normalized = ?'
  )
    .bind(campaign.id, emailNorm)
    .first<ParticipantRow>();

  const existingByWa = await c.env.DB.prepare(
    'SELECT * FROM participants WHERE campaign_id = ? AND whatsapp_normalized = ?'
  )
    .bind(campaign.id, waNorm)
    .first<ParticipantRow>();

  if (existingByEmail && existingByWa && existingByEmail.id === existingByWa.id) {
    return c.json({
      ok: true,
      existing: true,
      message: 'Ya estabas registrado en esta campaña. Te llevamos a tu link personal.',
      statusUrl: `/estado/${existingByEmail.status_token}`,
      shortUrl: `${getOrigin(c.req.raw)}/r/${existingByEmail.short_code}`,
    });
  }

  if (existingByEmail) {
    return c.json(
      {
        error:
          'Ese correo electrónico ya está registrado en esta campaña. Si sos vos, usá "Ya me registré" para ver tu progreso.',
      },
      409
    );
  }

  if (existingByWa) {
    return c.json(
      {
        error:
          'Ese número de WhatsApp ya está registrado en esta campaña. Si fuiste tú, usá el botón de abajo "Ya me registré" para ver tu progreso.',
      },
      409
    );
  }

  // Solo permitir nuevos registros si la campaña está abierta
  if (!isCampaignOpen(campaign)) {
    return c.json({ error: 'Esta campaña está pausada o ya finalizó.' }, 403);
  }

  const clientIp = getClientIp(c.req.raw);

  // 1. Validar Cloudflare Turnstile (si está configurado)
  const turnstile = await verifyTurnstile(c.env, body.turnstileToken, clientIp);
  if (!turnstile.ok) {
    return c.json({ error: turnstile.error }, 400);
  }

  // 2. Bloqueo de autorregistro desde el mismo navegador (cookie por campaña)
  const ownCookieName = `rec_own_${campaign.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
  const ownCode = getCookie(c, ownCookieName);
  if (ownCode) {
    return c.json(
      {
        error:
          'Ya se registró una participación desde este navegador para esta campaña. Si querés ver tu progreso, usá "Ya me registré".',
      },
      409
    );
  }

  const ipHash = await hashIp(c.env, clientIp);

  // 3. Control estricto por IP en la campaña
  if (campaign.strict_ip === 1) {
    const existingIp = await c.env.DB.prepare(
      'SELECT id FROM participants WHERE campaign_id = ? AND ip_hash = ? LIMIT 1'
    )
      .bind(campaign.id, ipHash)
      .first<{ id: string }>();

    if (existingIp) {
      return c.json(
        {
          error:
            'Ya se registró una participación desde esta dirección IP (internet) para esta campaña.\nNo se permiten múltiples registros desde la misma conexión a internet, recuerda que la idea es que sean diferentes personas las que se registren, cada uno con sus propios datos.',
        },
        409
      );
    }
  }

  // 4. Resolver referente (si vino por un link corto /r/:code)
  let referrerId: string | null = null;
  let referralCounted = 1;
  let isPriorParticipant = false;

  if (refCode) {
    const referrer = await c.env.DB.prepare(
      'SELECT id, ip_hash, email_normalized, whatsapp_normalized FROM participants WHERE campaign_id = ? AND short_code = ?'
    )
      .bind(campaign.id, refCode)
      .first<Pick<ParticipantRow, 'id' | 'ip_hash' | 'email_normalized' | 'whatsapp_normalized'>>();

    if (
      referrer &&
      referrer.ip_hash !== ipHash &&
      referrer.email_normalized !== emailNorm &&
      referrer.whatsapp_normalized !== waNorm
    ) {
      referrerId = referrer.id;

      // Si la campaña exige solo personas nuevas, verificar si ya participó en alguna campaña anterior
      if (campaign.only_new_referrals !== 0) {
        const prior = await c.env.DB.prepare(
          `SELECT id FROM participants
           WHERE campaign_id != ? AND (email_normalized = ? OR whatsapp_normalized = ?)
           LIMIT 1`
        )
          .bind(campaign.id, emailNorm, waNorm)
          .first<{ id: string }>();

        if (prior) {
          referralCounted = 0;
          isPriorParticipant = true;
        }
      }
    }
  }

  // 5. Generar short_code único y guardar atómicamente (sin fricción al inicio)
  // Si la campaña exige confirmación de email, el participante accede igual a su link al instante,
  // pero deberá confirmar su email al alcanzar la meta para desbloquear el premio.
  const participantId = crypto.randomUUID();
  const statusToken = generateToken(16);
  const now = new Date().toISOString();
  const requiresEmailGate = campaign.require_email_verification !== 0 && isMailgunConfigured(c.env);
  const verifyToken = requiresEmailGate ? generateToken(16) : null;
  const emailVerified = requiresEmailGate ? 0 : 1;
  const emailVerifiedAt = requiresEmailGate ? null : now;

  let shortCode = generateShortCode(7);
  for (let attempt = 0; attempt < 5; attempt++) {
    const clash = await c.env.DB.prepare('SELECT id FROM participants WHERE short_code = ?')
      .bind(shortCode)
      .first();
    if (!clash) break;
    shortCode = generateShortCode(8);
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO participants (
        id, campaign_id, name, email, email_normalized, whatsapp, whatsapp_normalized,
        short_code, status_token, referred_by_id, referral_counted, ip_hash,
        email_verified, verify_token, email_verified_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      participantId,
      campaign.id,
      name,
      email,
      emailNorm,
      whatsapp,
      waNorm,
      shortCode,
      statusToken,
      referrerId,
      referrerId ? referralCounted : 1,
      ipHash,
      emailVerified,
      verifyToken,
      emailVerifiedAt,
      now
    ),
  ];

  if (referrerId && referralCounted === 1) {
    statements.push(
      c.env.DB.prepare('UPDATE participants SET referrals_count = referrals_count + 1 WHERE id = ?').bind(
        referrerId
      )
    );
  }

  try {
    await c.env.DB.batch(statements);
  } catch (err) {
    console.error('Error al registrar participante:', err);
    return c.json(
      { error: 'No se pudo completar el registro. Verificá si tu mail o WhatsApp ya estaban anotados.' },
      409
    );
  }

  const origin = getOrigin(c.req.raw);
  const isHttps = new URL(c.req.url).protocol === 'https:';
  setCookie(c, ownCookieName, shortCode, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  });

  // 6. Enviar lead a N8N en segundo plano (sin demorar ni afectar el registro)
  const webhookPromise = notifyN8nRegistration(c.env, {
    name,
    email,
    whatsapp,
    campaignTitle: campaign.title,
    campaignSlug: campaign.slug,
  });
  try {
    c.executionCtx.waitUntil(webhookPromise);
  } catch {
    webhookPromise.catch((err) => console.error('Error en webhook N8N:', err));
  }

  return c.json(
    {
      ok: true,
      existing: false,
      priorParticipant: isPriorParticipant,
      statusUrl: isPriorParticipant ? `/estado/${statusToken}?prev=1` : `/estado/${statusToken}`,
      shortUrl: `${origin}/r/${shortCode}`,
    },
    201
  );
});

// Enviar (o reenviar) el correo de confirmación desde /estado/:token (opcionalmente corrigiendo el email antes de validar)
apiPublic.post('/send-verification', async (c) => {
  let body: { statusToken?: string; email?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const statusToken = (body.statusToken || '').trim();
  const newEmailRaw = (body.email || '').trim();
  if (!statusToken) return c.json({ error: 'Sesión inválida.' }, 400);

  if (!isMailgunConfigured(c.env)) {
    return c.json({ error: 'El servicio de correo no está configurado en este servidor.' }, 503);
  }

  const participant = await c.env.DB.prepare('SELECT * FROM participants WHERE status_token = ?')
    .bind(statusToken)
    .first<ParticipantRow>();

  if (!participant) {
    return c.json({ error: 'Participante no encontrado.' }, 404);
  }

  if (participant.email_verified !== 0) {
    return c.json({ ok: true, alreadyVerified: true });
  }

  const campaign = await c.env.DB.prepare('SELECT id, title, slug FROM campaigns WHERE id = ?')
    .bind(participant.campaign_id)
    .first<{ id: string; title: string; slug: string }>();

  if (!campaign) {
    return c.json({ error: 'Campaña no encontrada.' }, 404);
  }

  let targetEmail = participant.email;
  let verifyToken = participant.verify_token || generateToken(16);

  // Si el participante corrigió su correo antes de validarlo, actualizarlo en D1
  if (newEmailRaw && normalizeEmail(newEmailRaw) !== participant.email_normalized) {
    if (!isValidEmail(newEmailRaw)) {
      return c.json({ error: 'Ingresá un correo electrónico válido.' }, 400);
    }
    const nextNorm = normalizeEmail(newEmailRaw);
    const clash = await c.env.DB.prepare(
      'SELECT id FROM participants WHERE campaign_id = ? AND email_normalized = ? AND id != ?'
    )
      .bind(campaign.id, nextNorm, participant.id)
      .first<{ id: string }>();

    if (clash) {
      return c.json({ error: 'Ese correo ya está registrado por otro participante en esta campaña.' }, 409);
    }

    targetEmail = newEmailRaw;
    verifyToken = generateToken(16);
    await c.env.DB.prepare(
      'UPDATE participants SET email = ?, email_normalized = ?, verify_token = ? WHERE id = ?'
    )
      .bind(targetEmail, nextNorm, verifyToken, participant.id)
      .run();
  } else if (!participant.verify_token) {
    await c.env.DB.prepare('UPDATE participants SET verify_token = ? WHERE id = ?')
      .bind(verifyToken, participant.id)
      .run();
  }

  const origin = getOrigin(c.req.raw);
  const mailResult = await sendVerificationEmail(c.env, {
    to: targetEmail,
    name: participant.name,
    campaignTitle: campaign.title,
    confirmUrl: `${origin}/confirmar/${verifyToken}`,
  });

  if (!mailResult.ok) {
    const alertText = [
      '⚠️ Error al enviar correo de confirmación de premio (Mailgun)',
      '',
      `Campaña: ${campaign.title} (/c/${campaign.slug})`,
      `Destinatario: ${targetEmail}`,
      `Detalle: ${mailResult.error || 'Error desconocido'}`,
    ].join('\n');
    try {
      c.executionCtx.waitUntil(sendTelegramAlert(c.env, alertText));
    } catch {
      sendTelegramAlert(c.env, alertText).catch(() => {});
    }
    return c.json(
      { error: 'No pudimos enviar el correo en este momento. Verificá tu dirección e intentá de nuevo.' },
      502
    );
  }

  return c.json({ ok: true, email: targetEmail });
});

apiPublic.post('/lookup', async (c) => {
  let body: { campaignId?: string; email?: string; whatsapp?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const campaignId = (body.campaignId || '').trim();
  const email = (body.email || '').trim();
  const whatsapp = (body.whatsapp || '').trim();

  if (!campaignId || (!email && !whatsapp)) {
    return c.json({ error: 'Ingresá tu email o número de WhatsApp.' }, 400);
  }

  let participant: ParticipantRow | null = null;
  if (email) {
    participant = await c.env.DB.prepare(
      'SELECT * FROM participants WHERE campaign_id = ? AND email_normalized = ?'
    )
      .bind(campaignId, normalizeEmail(email))
      .first<ParticipantRow>();
  }

  if (!participant && whatsapp) {
    participant = await c.env.DB.prepare(
      'SELECT * FROM participants WHERE campaign_id = ? AND whatsapp_normalized = ?'
    )
      .bind(campaignId, normalizeWhatsapp(whatsapp))
      .first<ParticipantRow>();
  }

  if (!participant) {
    return c.json({ error: 'No encontramos un registro con esos datos en esta campaña.' }, 404);
  }

  return c.json({
    ok: true,
    statusUrl: `/estado/${participant.status_token}`,
  });
});
