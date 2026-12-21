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
    if (existingByEmail.email_verified === 0 && isMailgunConfigured(c.env)) {
      const origin = getOrigin(c.req.raw);
      const token = existingByEmail.verify_token || generateToken(16);
      if (!existingByEmail.verify_token) {
        await c.env.DB.prepare('UPDATE participants SET verify_token = ? WHERE id = ?')
          .bind(token, existingByEmail.id)
          .run();
      }
      await sendVerificationEmail(c.env, {
        to: existingByEmail.email,
        name: existingByEmail.name,
        campaignTitle: campaign.title,
        confirmUrl: `${origin}/confirmar/${token}`,
      });
      return c.json({
        ok: true,
        existing: true,
        requiresVerification: true,
        email: existingByEmail.email,
        resendToken: token,
        message: 'Te reenviamos el correo de confirmación. Revisá tu casilla (y Spam) para activar tu link.',
      });
    }

    return c.json({
      ok: true,
      existing: true,
      requiresVerification: false,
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

  // 5. Generar short_code único y guardar atómicamente
  const participantId = crypto.randomUUID();
  const statusToken = generateToken(16);
  const now = new Date().toISOString();
  const needsVerification = campaign.require_email_verification !== 0 && isMailgunConfigured(c.env);
  const verifyToken = needsVerification ? generateToken(16) : null;
  const emailVerified = needsVerification ? 0 : 1;
  const emailVerifiedAt = needsVerification ? null : now;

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

  // Si NO requiere confirmación por email, sumar el referido ahora mismo.
  // Si requiere confirmación, el referido se sumará al hacer clic en /confirmar/:token.
  if (!needsVerification && referrerId && referralCounted === 1) {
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

  if (needsVerification && verifyToken) {
    const confirmUrl = `${origin}/confirmar/${verifyToken}`;
    const mailResult = await sendVerificationEmail(c.env, {
      to: email,
      name,
      campaignTitle: campaign.title,
      confirmUrl,
    });

    if (!mailResult.ok) {
      // Revertir el registro pendiente para que el usuario pueda reintentar sin quedar bloqueado
      await c.env.DB.prepare('DELETE FROM participants WHERE id = ?').bind(participantId).run();
      const alertText = [
        '⚠️ Error al enviar correo de confirmación (Mailgun)',
        '',
        `Campaña: ${campaign.title} (/c/${campaign.slug})`,
        `Destinatario: ${email}`,
        `Detalle: ${mailResult.error || 'Error desconocido'}`,
      ].join('\n');
      try {
        c.executionCtx.waitUntil(sendTelegramAlert(c.env, alertText));
      } catch {
        sendTelegramAlert(c.env, alertText).catch(() => {});
      }
      return c.json(
        {
          error:
            'No pudimos enviar el correo de confirmación en este momento. Verificá que tu email esté bien escrito e intentá de nuevo.',
        },
        502
      );
    }

    return c.json(
      {
        ok: true,
        existing: false,
        requiresVerification: true,
        email,
        resendToken: verifyToken,
      },
      201
    );
  }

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
      requiresVerification: false,
      priorParticipant: isPriorParticipant,
      statusUrl: isPriorParticipant ? `/estado/${statusToken}?prev=1` : `/estado/${statusToken}`,
      shortUrl: `${origin}/r/${shortCode}`,
    },
    201
  );
});

apiPublic.post('/resend-verification', async (c) => {
  let body: { token?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const token = (body.token || '').trim();
  if (!token) return c.json({ error: 'Token inválido.' }, 400);

  const participant = await c.env.DB.prepare(
    'SELECT * FROM participants WHERE verify_token = ? AND email_verified = 0'
  )
    .bind(token)
    .first<ParticipantRow>();

  if (!participant) {
    return c.json({ error: 'Este correo ya fue confirmado o el enlace venció.' }, 404);
  }

  const campaign = await c.env.DB.prepare('SELECT title FROM campaigns WHERE id = ?')
    .bind(participant.campaign_id)
    .first<{ title: string }>();

  if (!campaign) {
    return c.json({ error: 'Campaña no encontrada.' }, 404);
  }

  const origin = getOrigin(c.req.raw);
  const mailResult = await sendVerificationEmail(c.env, {
    to: participant.email,
    name: participant.name,
    campaignTitle: campaign.title,
    confirmUrl: `${origin}/confirmar/${token}`,
  });

  if (!mailResult.ok) {
    return c.json({ error: 'No pudimos reenviar el correo. Intentá nuevamente en unos segundos.' }, 502);
  }

  return c.json({ ok: true });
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

  if (participant.email_verified === 0) {
    return c.json({
      ok: true,
      requiresVerification: true,
      email: participant.email,
      resendToken: participant.verify_token,
    });
  }

  return c.json({
    ok: true,
    requiresVerification: false,
    statusUrl: `/estado/${participant.status_token}`,
  });
});
