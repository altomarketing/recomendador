import { Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import { renderSVG } from 'uqr';
import type { CampaignRow, Env, ParticipantRow } from '../types';
import { escapeHtml, getClientIp, getOrigin, hashIp } from '../lib/utils';
import { notifyN8nRegistration } from '../lib/webhook';
import { renderLayout } from '../views/layout';
import { renderCampaignPage } from '../views/campaign';
import { renderStatusPage } from '../views/status';

export const publicRoutes = new Hono<{ Bindings: Env }>();

const BOT_UA_REGEX =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|bot|crawler|spider/i;

publicRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, slug, title, subtitle, cover_image_url, referral_goal, only_new_referrals, expires_at
     FROM campaigns
     WHERE status = 'active'
     ORDER BY created_at DESC
     LIMIT 20`
  ).all<
    Pick<
      CampaignRow,
      'id' | 'slug' | 'title' | 'subtitle' | 'cover_image_url' | 'referral_goal' | 'only_new_referrals' | 'expires_at'
    >
  >();

  const campaigns = results || [];
  const cards = campaigns.length
    ? campaigns
        .map(
          (camp) => `
          <a href="/c/${escapeHtml(camp.slug)}" class="group block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 hover:ring-indigo-400 transition">
            ${
              camp.cover_image_url
                ? `<div class="aspect-[16/9] overflow-hidden bg-slate-100">
                    <img src="${escapeHtml(camp.cover_image_url)}" alt="${escapeHtml(camp.title)}" class="h-full w-full object-cover group-hover:scale-[1.02] transition" />
                  </div>`
                : ''
            }
            <div class="p-5">
              <span class="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                Meta: ${camp.referral_goal} ${
                  camp.only_new_referrals !== 0
                    ? camp.referral_goal === 1
                      ? 'persona nueva'
                      : 'personas nuevas'
                    : camp.referral_goal === 1
                      ? 'referido'
                      : 'referidos'
                }
              </span>
              <h2 class="mt-2 text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition">
                ${escapeHtml(camp.title)}
              </h2>
              ${camp.subtitle ? `<p class="mt-1 text-sm text-slate-600 line-clamp-2">${escapeHtml(camp.subtitle)}</p>` : ''}
            </div>
          </a>`
        )
        .join('')
    : `<div class="rounded-2xl bg-white p-10 text-center ring-1 ring-slate-200">
        <p class="text-base font-semibold text-slate-700">Todavía no hay campañas activas.</p>
        <p class="mt-1 text-sm text-slate-500">Ingresá al panel de administrador para crear tu primera campaña.</p>
        <a href="/admin" class="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          Ir al Admin
        </a>
      </div>`;

  const html = renderLayout({
    title: c.env.APP_NAME || 'Recomendador',
    description: 'Campañas activas de recomendación.',
    body: `
      <div class="mx-auto max-w-4xl px-4 py-10">
        <header class="mb-8 flex items-center justify-between">
          <div>
            <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">🚀 ${escapeHtml(c.env.APP_NAME || 'Recomendador')}</h1>
            <p class="text-sm text-slate-500">Campañas activas para recomendar y ganar</p>
          </div>
          <a href="/admin" class="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">
            Admin
          </a>
        </header>
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-2">
          ${cards}
        </div>
      </div>
    `,
  });

  return c.html(html);
});

publicRoutes.get('/c/:slug', async (c) => {
  const slug = c.req.param('slug').trim().toLowerCase();
  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE slug = ?')
    .bind(slug)
    .first<CampaignRow>();

  if (!campaign) {
    return c.html(
      renderLayout({
        title: 'Campaña no encontrada',
        body: `<div class="mx-auto max-w-md px-4 py-20 text-center">
          <h1 class="text-2xl font-bold text-slate-900">Campaña no encontrada</h1>
          <p class="mt-2 text-sm text-slate-600">El enlace que abriste no existe o fue eliminado.</p>
          <a href="/" class="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">Ir al inicio</a>
        </div>`,
      }),
      404
    );
  }

  const countRow = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM participants WHERE campaign_id = ?')
    .bind(campaign.id)
    .first<{ total: number }>();

  const origin = getOrigin(c.req.raw);
  return c.html(
    renderCampaignPage({
      campaign,
      origin,
      pageUrl: `${origin}/c/${campaign.slug}`,
      participantsCount: Number(countRow?.total || 0),
      turnstileSiteKey: c.env.TURNSTILE_SITE_KEY,
    })
  );
});

// Acortador propio: /r/:code
// Renderiza directamente la campaña con Open Graph personalizado (sin redirect)
// para que WhatsApp, Facebook, X y Telegram muestren la vista previa correcta.
publicRoutes.get('/r/:code', async (c) => {
  const code = c.req.param('code').trim().toLowerCase();
  const participant = await c.env.DB.prepare('SELECT * FROM participants WHERE short_code = ?')
    .bind(code)
    .first<ParticipantRow>();

  if (!participant) {
    return c.html(
      renderLayout({
        title: 'Enlace no encontrado',
        body: `<div class="mx-auto max-w-md px-4 py-20 text-center">
          <h1 class="text-2xl font-bold text-slate-900">Enlace inválido</h1>
          <p class="mt-2 text-sm text-slate-600">Este link de recomendación no existe o ya venció.</p>
          <a href="/" class="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">Ver campañas</a>
        </div>`,
      }),
      404
    );
  }

  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?')
    .bind(participant.campaign_id)
    .first<CampaignRow>();

  if (!campaign) {
    return c.notFound();
  }

  // Registrar clic único por IP (ignorando crawlers de vista previa y al propio referente)
  const ua = c.req.header('User-Agent') || '';
  if (!BOT_UA_REGEX.test(ua)) {
    const clientIp = getClientIp(c.req.raw);
    const ipHash = await hashIp(c.env, clientIp);

    if (ipHash !== participant.ip_hash) {
      try {
        const res = await c.env.DB.prepare(
          'INSERT OR IGNORE INTO link_clicks (participant_id, campaign_id, ip_hash, user_agent, created_at) VALUES (?, ?, ?, ?, ?)'
        )
          .bind(participant.id, campaign.id, ipHash, ua.slice(0, 200), new Date().toISOString())
          .run();

        if ((res.meta?.changes || 0) > 0) {
          await c.env.DB.prepare('UPDATE participants SET clicks_count = clicks_count + 1 WHERE id = ?')
            .bind(participant.id)
            .run();
        }
      } catch (err) {
        console.error('Error registrando clic:', err);
      }
    }
  }

  const countRow = await c.env.DB.prepare('SELECT COUNT(*) AS total FROM participants WHERE campaign_id = ?')
    .bind(campaign.id)
    .first<{ total: number }>();

  const origin = getOrigin(c.req.raw);
  const firstName = participant.name.split(/\s+/)[0] || participant.name;

  return c.html(
    renderCampaignPage({
      campaign,
      origin,
      pageUrl: `${origin}/r/${participant.short_code}`,
      refCode: participant.short_code,
      referrerName: firstName,
      participantsCount: Number(countRow?.total || 0),
      turnstileSiteKey: c.env.TURNSTILE_SITE_KEY,
    })
  );
});

// Código QR en SVG para el link corto /r/:code (sin dependencias de APIs externas)
publicRoutes.get('/r/:code/qr.svg', async (c) => {
  const code = c.req.param('code').trim().toLowerCase();
  const participant = await c.env.DB.prepare('SELECT short_code FROM participants WHERE short_code = ?')
    .bind(code)
    .first<{ short_code: string }>();

  if (!participant) {
    return c.notFound();
  }

  const origin = getOrigin(c.req.raw);
  const svg = renderSVG(`${origin}/r/${participant.short_code}`, { border: 2, ecc: 'M' });

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
});

// Confirmar email desde el enlace enviado por Mailgun
publicRoutes.get('/confirmar/:token', async (c) => {
  const token = c.req.param('token').trim();
  const participant = await c.env.DB.prepare('SELECT * FROM participants WHERE verify_token = ?')
    .bind(token)
    .first<ParticipantRow>();

  if (!participant) {
    return c.html(
      renderLayout({
        title: 'Enlace de confirmación inválido',
        body: `<div class="mx-auto max-w-md px-4 py-20 text-center">
          <h1 class="text-2xl font-bold text-slate-900">Enlace inválido o vencido</h1>
          <p class="mt-2 text-sm text-slate-600">No encontramos un registro pendiente con este enlace. Si ya confirmaste tu correo, podés consultar tu progreso desde la página de la campaña.</p>
          <a href="/" class="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">Ir al inicio</a>
        </div>`,
      }),
      404
    );
  }

  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?')
    .bind(participant.campaign_id)
    .first<CampaignRow>();

  if (!campaign) return c.notFound();

  const wasUnverified = participant.email_verified === 0;
  if (wasUnverified) {
    const now = new Date().toISOString();
    const stmts: D1PreparedStatement[] = [
      c.env.DB.prepare(
        'UPDATE participants SET email_verified = 1, email_verified_at = ? WHERE id = ? AND email_verified = 0'
      ).bind(now, participant.id),
    ];

    if (participant.referred_by_id && participant.referral_counted !== 0) {
      stmts.push(
        c.env.DB.prepare('UPDATE participants SET referrals_count = referrals_count + 1 WHERE id = ?').bind(
          participant.referred_by_id
        )
      );
    }

    await c.env.DB.batch(stmts);

    // Guardar cookie anti-autorregistro recién cuando confirma el email
    const ownCookieName = `rec_own_${campaign.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
    const isHttps = new URL(c.req.url).protocol === 'https:';
    setCookie(c, ownCookieName, participant.short_code, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'Lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 90,
    });

    // Disparar webhook a N8N recién cuando el email fue confirmado
    const webhookPromise = notifyN8nRegistration(c.env, {
      name: participant.name,
      email: participant.email,
      whatsapp: participant.whatsapp,
      campaignTitle: campaign.title,
      campaignSlug: campaign.slug,
    });
    try {
      c.executionCtx.waitUntil(webhookPromise);
    } catch {
      webhookPromise.catch((err) => console.error('Error en webhook N8N:', err));
    }
  }

  const params = new URLSearchParams();
  if (wasUnverified) params.set('verified', '1');
  if (participant.referred_by_id && participant.referral_counted === 0) params.set('prev', '1');
  const qs = params.toString();
  return c.redirect(`/estado/${participant.status_token}${qs ? `?${qs}` : ''}`, 302);
});

publicRoutes.get('/estado/:token', async (c) => {
  const token = c.req.param('token').trim();
  const participant = await c.env.DB.prepare('SELECT * FROM participants WHERE status_token = ?')
    .bind(token)
    .first<ParticipantRow>();

  if (!participant) {
    return c.html(
      renderLayout({
        title: 'Estado no encontrado',
        body: `<div class="mx-auto max-w-md px-4 py-20 text-center">
          <h1 class="text-2xl font-bold text-slate-900">Enlace de estado no encontrado</h1>
          <p class="mt-2 text-sm text-slate-600">Verificá el link o consultá tu estado desde la página de la campaña.</p>
          <a href="/" class="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white">Ir al inicio</a>
        </div>`,
      }),
      404
    );
  }

  const campaign = await c.env.DB.prepare('SELECT * FROM campaigns WHERE id = ?')
    .bind(participant.campaign_id)
    .first<CampaignRow>();

  if (!campaign) return c.notFound();

  if (participant.email_verified === 0) {
    return c.html(
      renderLayout({
        title: `Confirmá tu email · ${campaign.title}`,
        body: `<div class="mx-auto max-w-md px-4 py-16 text-center">
          <div class="rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
            <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-2xl">📬</div>
            <h1 class="text-xl font-extrabold text-slate-900">Confirmá tu correo electrónico</h1>
            <p class="mt-2 text-sm text-slate-600">
              Te enviamos un enlace a <strong>${escapeHtml(participant.email)}</strong> para activar tu participación y ver tu link personal.
            </p>
            <p class="mt-2 text-xs text-slate-500">Revisá también tu carpeta de Spam o Promociones.</p>
            <a href="/c/${escapeHtml(campaign.slug)}" class="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
              Volver a la campaña
            </a>
          </div>
        </div>`,
      })
    );
  }

  const { results } = await c.env.DB.prepare(
    'SELECT name, created_at, referral_counted, email_verified FROM participants WHERE referred_by_id = ? ORDER BY created_at DESC LIMIT 100'
  )
    .bind(participant.id)
    .all<{ name: string; created_at: string; referral_counted: number; email_verified: number }>();

  return c.html(
    renderStatusPage({
      campaign,
      participant,
      referredFriends: results || [],
      origin: getOrigin(c.req.raw),
      showPriorNotice: c.req.query('prev') === '1',
      showVerifiedNotice: c.req.query('verified') === '1',
    })
  );
});

// Servir imágenes subidas a Cloudflare R2
publicRoutes.get('/media/*', async (c) => {
  const key = c.req.path.replace(/^\/media\//, '');
  if (!key || key.includes('..')) {
    return c.notFound();
  }

  const obj = await c.env.MEDIA.get(key);
  if (!obj) {
    return c.notFound();
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  if (!headers.has('cache-control')) {
    headers.set('cache-control', 'public, max-age=31536000, immutable');
  }

  return new Response(obj.body, { headers });
});
