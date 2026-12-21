import { Hono } from 'hono';
import type { CampaignRow, Env } from '../types';
import {
  clearAdminSession,
  createAdminSession,
  isAdminAuthenticated,
  requireAdminApi,
  verifyAdminCredentials,
} from '../lib/auth';
import { slugify, toCsvCell } from '../lib/utils';
import { sendTelegramAlert } from '../lib/webhook';
import { sendMailgunEmail } from '../lib/mailgun';

export const apiAdmin = new Hono<{ Bindings: Env }>();

apiAdmin.post('/login', async (c) => {
  let body: { username?: string; password?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const username = (body.username || '').trim();
  const password = body.password || '';

  if (!verifyAdminCredentials(c.env, username, password)) {
    return c.json({ error: 'Usuario o contraseña incorrectos.' }, 401);
  }

  await createAdminSession(c, username);
  return c.json({ ok: true, username });
});

apiAdmin.post('/logout', (c) => {
  clearAdminSession(c);
  return c.json({ ok: true });
});

apiAdmin.get('/me', async (c) => {
  const authed = await isAdminAuthenticated(c);
  return c.json({ authenticated: authed });
});

// Todas las rutas siguientes requieren sesión de administrador
apiAdmin.use('/*', requireAdminApi);

apiAdmin.post('/test-telegram', async (c) => {
  const now = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
  const result = await sendTelegramAlert(
    c.env,
    `✅ Prueba de alerta desde Recomendador.\n\nSi recibiste este mensaje, las alertas de error del webhook N8N están funcionando correctamente.\nFecha: ${now}`
  );
  if (!result.ok) {
    return c.json({ ok: false, error: result.error || 'No se pudo enviar el mensaje a Telegram.' }, 502);
  }
  return c.json({ ok: true });
});

apiAdmin.get('/campaigns', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT
      c.*,
      (SELECT COUNT(*) FROM participants p WHERE p.campaign_id = c.id) AS participants_count,
      (SELECT COALESCE(SUM(p.clicks_count), 0) FROM participants p WHERE p.campaign_id = c.id) AS total_clicks,
      (SELECT COUNT(*) FROM participants p WHERE p.campaign_id = c.id AND p.referred_by_id IS NULL) AS direct_participants,
      (SELECT COUNT(*) FROM participants p WHERE p.campaign_id = c.id AND p.referred_by_id IS NOT NULL) AS referred_registrations,
      (SELECT COUNT(*) FROM participants p WHERE p.campaign_id = c.id AND p.referred_by_id IS NOT NULL AND p.referral_counted != 0) AS valid_referred_registrations,
      (SELECT COUNT(*) FROM participants p JOIN participants r ON p.referred_by_id = r.id WHERE p.campaign_id = c.id AND r.referred_by_id IS NOT NULL) AS level2_plus_registrations,
      (SELECT COUNT(*) FROM participants p WHERE p.campaign_id = c.id AND p.referrals_count >= c.referral_goal) AS winners_count,
      (SELECT COUNT(*) FROM participants p WHERE p.campaign_id = c.id AND p.prize_delivered = 1) AS delivered_count
    FROM campaigns c
    ORDER BY c.created_at DESC`
  ).all();

  return c.json({ campaigns: results || [] });
});

apiAdmin.post('/campaigns', async (c) => {
  let body: Partial<CampaignRow>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const title = (body.title || '').trim();
  if (!title) return c.json({ error: 'El título de la campaña es obligatorio.' }, 400);

  const rawSlug = (body.slug || '').trim() || title;
  const slug = slugify(rawSlug);
  if (!slug) return c.json({ error: 'El slug de la campaña es inválido.' }, 400);

  const existing = await c.env.DB.prepare('SELECT id FROM campaigns WHERE slug = ?').bind(slug).first();
  if (existing) {
    return c.json({ error: `Ya existe una campaña con la URL /c/${slug}. Elegí otro slug.` }, 409);
  }

  const htmlContent = (body.html_content || '').trim();
  if (!htmlContent) return c.json({ error: 'El contenido HTML de la campaña es obligatorio.' }, 400);

  const subtitle = (body.subtitle || '').trim();
  const coverImageUrl = (body.cover_image_url || '').trim();
  const shareSubject = (body.share_subject || '').trim() || `{{nombre}} te recomienda: ${title}`;
  const shareMessage =
    (body.share_message || '').trim() ||
    `¡Hola! Soy {{nombre}} y te recomiendo sumarte a: ${title}. Si todavía no participaste antes, anotate desde mi link: {{link}}`;
  const successMessage = (body.success_message || '').trim();
  const referralGoal = Math.max(1, Math.min(1000, Number(body.referral_goal) || 3));
  const status = body.status === 'paused' ? 'paused' : 'active';
  const expiresAt = body.expires_at && String(body.expires_at).trim() ? String(body.expires_at).trim() : null;
  const strictIp = body.strict_ip === 0 ? 0 : 1;
  const onlyNewReferrals = body.only_new_referrals === 0 ? 0 : 1;
  const socialProofMin =
    body.social_proof_min === undefined
      ? 10
      : Math.max(0, Math.min(100000, Number(body.social_proof_min) || 0));
  const inviteeBenefit = (body.invitee_benefit || '').trim().slice(0, 240);
  const requireEmailVerification = body.require_email_verification === 0 ? 0 : 1;

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO campaigns (
      id, slug, title, subtitle, html_content, cover_image_url,
      share_subject, share_message, success_message, referral_goal, status, expires_at,
      strict_ip, only_new_referrals, social_proof_min, invitee_benefit, require_email_verification,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      slug,
      title,
      subtitle,
      htmlContent,
      coverImageUrl,
      shareSubject,
      shareMessage,
      successMessage,
      referralGoal,
      status,
      expiresAt,
      strictIp,
      onlyNewReferrals,
      socialProofMin,
      inviteeBenefit,
      requireEmailVerification,
      now,
      now
    )
    .run();

  const created = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?').bind(id).first<CampaignRow>();
  return c.json({ campaign: created }, 201);
});

apiAdmin.put('/campaigns/:id', async (c) => {
  const id = c.req.param('id');
  const current = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?').bind(id).first<CampaignRow>();
  if (!current) return c.json({ error: 'Campaña no encontrada.' }, 404);

  let body: Partial<CampaignRow>;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const title = (body.title ?? current.title).trim();
  if (!title) return c.json({ error: 'El título es obligatorio.' }, 400);

  const slug = slugify((body.slug ?? current.slug).trim());
  if (!slug) return c.json({ error: 'El slug es inválido.' }, 400);

  if (slug !== current.slug) {
    const clash = await c.env.DB.prepare('SELECT id FROM campaigns WHERE slug = ? AND id != ?')
      .bind(slug, id)
      .first();
    if (clash) {
      return c.json({ error: `Ya existe otra campaña con la URL /c/${slug}.` }, 409);
    }
  }

  const subtitle = (body.subtitle ?? current.subtitle).trim();
  const htmlContent = (body.html_content ?? current.html_content).trim();
  const coverImageUrl = (body.cover_image_url ?? current.cover_image_url).trim();
  const shareSubject = (body.share_subject ?? current.share_subject).trim();
  const shareMessage = (body.share_message ?? current.share_message).trim();
  const successMessage = (body.success_message ?? current.success_message ?? '').trim();
  const referralGoal = Math.max(1, Math.min(1000, Number(body.referral_goal ?? current.referral_goal) || 3));
  const status = body.status === 'paused' ? 'paused' : 'active';
  const expiresAt =
    body.expires_at === undefined
      ? current.expires_at
      : body.expires_at && String(body.expires_at).trim()
        ? String(body.expires_at).trim()
        : null;
  const strictIp = body.strict_ip === undefined ? current.strict_ip : body.strict_ip ? 1 : 0;
  const onlyNewReferrals =
    body.only_new_referrals === undefined ? current.only_new_referrals : body.only_new_referrals ? 1 : 0;
  const socialProofMin =
    body.social_proof_min === undefined
      ? current.social_proof_min ?? 10
      : Math.max(0, Math.min(100000, Number(body.social_proof_min) || 0));
  const inviteeBenefit = (body.invitee_benefit ?? current.invitee_benefit ?? '').trim().slice(0, 240);
  const requireEmailVerification =
    body.require_email_verification === undefined
      ? current.require_email_verification ?? 1
      : body.require_email_verification
        ? 1
        : 0;
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `UPDATE campaigns SET
      slug = ?, title = ?, subtitle = ?, html_content = ?, cover_image_url = ?,
      share_subject = ?, share_message = ?, success_message = ?, referral_goal = ?, status = ?,
      expires_at = ?, strict_ip = ?, only_new_referrals = ?, social_proof_min = ?, invitee_benefit = ?,
      require_email_verification = ?, updated_at = ?
    WHERE id = ?`
  )
    .bind(
      slug,
      title,
      subtitle,
      htmlContent,
      coverImageUrl,
      shareSubject,
      shareMessage,
      successMessage,
      referralGoal,
      status,
      expiresAt,
      strictIp,
      onlyNewReferrals,
      socialProofMin,
      inviteeBenefit,
      requireEmailVerification,
      now,
      id
    )
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?').bind(id).first<CampaignRow>();
  return c.json({ campaign: updated });
});

apiAdmin.delete('/campaigns/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM campaigns WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

apiAdmin.get('/campaigns/:id/participants', async (c) => {
  const id = c.req.param('id');
  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?').bind(id).first<CampaignRow>();
  if (!campaign) return c.json({ error: 'Campaña no encontrada.' }, 404);

  const { results } = await c.env.DB.prepare(
    `SELECT
      p.id, p.name, p.email, p.whatsapp, p.short_code, p.status_token,
      p.referred_by_id, p.referral_counted, p.email_verified, p.clicks_count, p.referrals_count,
      p.prize_delivered, p.prize_delivered_at, p.created_at,
      r.name AS referrer_name, r.short_code AS referrer_short_code,
      r.referred_by_id AS referrer_parent_id
    FROM participants p
    LEFT JOIN participants r ON p.referred_by_id = r.id
    WHERE p.campaign_id = ?
    ORDER BY p.referrals_count DESC, p.clicks_count DESC, p.created_at DESC`
  )
    .bind(id)
    .all();

  const rows = (results || []) as Array<Record<string, unknown>>;
  const totalClicks = rows.reduce((sum, r) => sum + Number(r.clicks_count || 0), 0);
  const directParticipants = rows.filter((r) => !r.referred_by_id).length;
  const validReferred = rows.filter((r) => Boolean(r.referred_by_id) && Number(r.referral_counted) !== 0).length;
  const level1Count = rows.filter((r) => Boolean(r.referred_by_id) && !r.referrer_parent_id).length;
  const level2PlusCount = rows.filter((r) => Boolean(r.referred_by_id) && Boolean(r.referrer_parent_id)).length;
  const conversionRate = totalClicks > 0 ? Math.round((validReferred / totalClicks) * 1000) / 10 : 0;
  const viralK = directParticipants > 0 ? Math.round((validReferred / directParticipants) * 100) / 100 : 0;

  return c.json({
    campaign,
    participants: rows,
    metrics: {
      total_clicks: totalClicks,
      direct_participants: directParticipants,
      valid_referred: validReferred,
      level1_count: level1Count,
      level2_plus_count: level2PlusCount,
      conversion_rate: conversionRate,
      viral_k: viralK,
    },
  });
});

apiAdmin.patch('/participants/:id/prize', async (c) => {
  const id = c.req.param('id');
  let body: { delivered?: boolean };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const delivered = body.delivered ? 1 : 0;
  const deliveredAt = delivered ? new Date().toISOString() : null;

  await c.env.DB.prepare('UPDATE participants SET prize_delivered = ?, prize_delivered_at = ? WHERE id = ?')
    .bind(delivered, deliveredAt, id)
    .run();

  return c.json({ ok: true, prize_delivered: delivered, prize_delivered_at: deliveredAt });
});

apiAdmin.delete('/participants/:id', async (c) => {
  const id = c.req.param('id');
  const participant = await c.env.DB.prepare(
    'SELECT id, referred_by_id, referral_counted, email_verified FROM participants WHERE id = ?'
  )
    .bind(id)
    .first<{ id: string; referred_by_id: string | null; referral_counted: number; email_verified: number }>();

  if (!participant) return c.json({ error: 'Participante no encontrado.' }, 404);

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare('DELETE FROM participants WHERE id = ?').bind(id),
  ];

  if (participant.referred_by_id && participant.referral_counted !== 0 && participant.email_verified !== 0) {
    stmts.push(
      c.env.DB.prepare(
        'UPDATE participants SET referrals_count = MAX(0, referrals_count - 1) WHERE id = ?'
      ).bind(participant.referred_by_id)
    );
  }

  await c.env.DB.batch(stmts);
  return c.json({ ok: true });
});

apiAdmin.get('/campaigns/:id/export.csv', async (c) => {
  const id = c.req.param('id');
  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?').bind(id).first<CampaignRow>();
  if (!campaign) return c.json({ error: 'Campaña no encontrada.' }, 404);

  const { results } = await c.env.DB.prepare(
    `SELECT
      p.name, p.email, p.whatsapp, p.short_code, p.email_verified,
      p.clicks_count, p.referrals_count, p.referral_counted, p.prize_delivered, p.prize_delivered_at, p.created_at,
      r.name AS referrer_name, r.email AS referrer_email
    FROM participants p
    LEFT JOIN participants r ON p.referred_by_id = r.id
    WHERE p.campaign_id = ?
    ORDER BY p.referrals_count DESC, p.created_at DESC`
  )
    .bind(id)
    .all<Record<string, string | number | null>>();

  const headers = [
    'Nombre',
    'Email',
    'EmailVerificado',
    'WhatsApp',
    'CodigoCorto',
    'ClicsUnicos',
    'ReferidosConfirmados',
    'AlcanzoMeta',
    'PremioEntregado',
    'FechaEntregaPremio',
    'InvitadoPorNombre',
    'InvitadoPorEmail',
    'ReferidoContadoComoNuevo',
    'FechaRegistro',
  ];

  const rows = (results || []).map((row) => [
    toCsvCell(row.name),
    toCsvCell(row.email),
    toCsvCell(Number(row.email_verified) === 0 ? 'PENDIENTE' : 'SI'),
    toCsvCell(row.whatsapp),
    toCsvCell(row.short_code),
    toCsvCell(row.clicks_count),
    toCsvCell(row.referrals_count),
    toCsvCell(Number(row.referrals_count) >= campaign.referral_goal ? 'SI' : 'NO'),
    toCsvCell(Number(row.prize_delivered) === 1 ? 'SI' : 'NO'),
    toCsvCell(row.prize_delivered_at || ''),
    toCsvCell(row.referrer_name || ''),
    toCsvCell(row.referrer_email || ''),
    toCsvCell(row.referrer_name ? (Number(row.referral_counted) === 0 ? 'NO (Ya participo antes)' : 'SI') : '-'),
    toCsvCell(row.created_at),
  ]);

  const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="recomendador-${campaign.slug}.csv"`,
    },
  });
});

apiAdmin.post('/upload', async (c) => {
  const body = await c.req.parseBody();
  const rawFile = body['file'];
  if (!rawFile || typeof rawFile === 'string') {
    return c.json({ error: 'No se recibió ninguna imagen.' }, 400);
  }
  const file = rawFile as unknown as { type: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> };

  const allowedTypes: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };

  const ext = allowedTypes[file.type];
  if (!ext) {
    return c.json({ error: 'Formato no permitido. Usá JPG, PNG, WebP o GIF.' }, 400);
  }

  if (file.size > 5 * 1024 * 1024) {
    return c.json({ error: 'La imagen no puede superar los 5 MB.' }, 400);
  }

  const key = `covers/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const bytes = await file.arrayBuffer();

  await c.env.MEDIA.put(key, bytes, {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  return c.json({ ok: true, url: `/media/${key}` }, 201);
});

apiAdmin.post('/test-mailgun', async (c) => {
  let body: { to?: string };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Solicitud inválida.' }, 400);
  }

  const to = (body.to || '').trim();
  if (!to || !to.includes('@')) {
    return c.json({ error: 'Ingresá un correo de destino válido.' }, 400);
  }

  const res = await sendMailgunEmail(c.env, {
    to,
    subject: '✅ Prueba de Mailgun · Recomendador',
    text: '¡Mailgun funciona correctamente desde Cloudflare Workers (Recomendador)!',
    html: '<p><strong>¡Mailgun funciona correctamente!</strong></p><p>Este correo de prueba fue enviado desde tu aplicación <em>Recomendador</em> en Cloudflare Workers.</p>',
  });

  if (!res.ok) {
    return c.json({ ok: false, error: res.error }, 502);
  }
  return c.json({ ok: true, id: res.id });
});
