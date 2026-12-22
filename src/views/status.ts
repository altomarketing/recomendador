import type { CampaignRow, ParticipantRow } from '../types';
import { escapeHtml, renderShareTemplate } from '../lib/utils';
import { renderLayout } from './layout';

export interface StatusViewProps {
  campaign: CampaignRow;
  participant: ParticipantRow;
  referredFriends: Array<{ name: string; created_at: string; referral_counted: number }>;
  origin: string;
  mailgunEnabled?: boolean;
  showPriorNotice?: boolean;
  showVerifiedNotice?: boolean;
}

export function renderStatusPage(props: StatusViewProps): string {
  const {
    campaign,
    participant,
    referredFriends,
    origin,
    mailgunEnabled = false,
    showPriorNotice,
    showVerifiedNotice,
  } = props;
  const shortUrl = `${origin}/r/${participant.short_code}`;
  const qrSvgUrl = `/r/${participant.short_code}/qr.svg`;
  const statusUrl = `${origin}/estado/${participant.status_token}`;
  const onlyNew = campaign.only_new_referrals !== 0;

  const defaultMessage = renderShareTemplate(campaign.share_message, {
    nombre: participant.name,
    link: shortUrl,
    titulo: campaign.title,
    meta: campaign.referral_goal,
  });

  const firstName = participant.name.split(/\s+/)[0] || participant.name;
  const shareVariants = [
    { id: 'default', label: '✨ Recomendado', text: defaultMessage },
    {
      id: 'casual',
      label: '💬 Cercano',
      text: `¡Hola! Me anoté recién en ${campaign.title} y está buenísimo. Si te sumás desde mi link me re ayudás y vos también participás 👉 ${shortUrl}`,
    },
    {
      id: 'short',
      label: '⚡ Corto',
      text: `Te paso esto de ${campaign.title} 👉 ${shortUrl}`,
    },
    {
      id: 'group',
      label: '👥 Para grupos',
      text: `¡Hola a todos! Les comparto esta oportunidad: ${campaign.title}. Si todavía no participaron, pueden anotarse en 10 segundos desde acá: ${shortUrl}`,
    },
  ];

  const defaultSubject = renderShareTemplate(
    campaign.share_subject || `{{nombre}} te recomienda: ${campaign.title}`,
    {
      nombre: participant.name,
      link: shortUrl,
      titulo: campaign.title,
      meta: campaign.referral_goal,
    }
  );

  const goal = Math.max(1, campaign.referral_goal);
  const count = participant.referrals_count;
  const pct = Math.min(100, Math.round((count / goal) * 100));
  const goalReached = count >= goal;
  const remaining = Math.max(0, goal - count);

  const unitLabel = onlyNew
    ? remaining === 1
      ? 'persona nueva registrada'
      : 'personas nuevas registradas'
    : remaining === 1
      ? 'persona registrada'
      : 'personas registradas';

  const needsEmailGate =
    campaign.require_email_verification !== 0 && mailgunEnabled && participant.email_verified === 0;
  const canSeePrize = goalReached && !needsEmailGate;

  // Seguridad: el HTML real del mensaje de éxito SOLO se renderiza en el servidor si alcanzó la meta Y validó su email (si se exige).
  const successCardHtml = canSeePrize
    ? (() => {
        const rawSuccess = (campaign.success_message || '').trim();
        const renderedSuccess = rawSuccess
          ? renderShareTemplate(rawSuccess, {
              nombre: escapeHtml(participant.name),
              link: escapeHtml(shortUrl),
              titulo: escapeHtml(campaign.title),
              meta: goal,
            })
          : `<p><strong>¡Felicitaciones, ${escapeHtml(participant.name)}!</strong> Ya alcanzaste la meta de ${goal} ${onlyNew ? 'personas nuevas confirmadas' : 'referidos confirmados'}.</p>`;

        return `<div class="mt-6 rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
              🔓 ¡Premio desbloqueado!
            </span>
            <span class="text-xs font-semibold text-emerald-700">Mensaje de éxito</span>
          </div>
          <div class="campaign-html text-sm text-slate-800">
            ${renderedSuccess}
          </div>
        </div>`;
      })()
    : goalReached && needsEmailGate
      ? `<div class="mt-6 rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-5 sm:p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white">
              🎉 ¡Meta alcanzada! · Falta 1 paso
            </span>
            <span class="text-xs font-semibold text-amber-800">Validación de email</span>
          </div>

          <div class="space-y-1.5">
            <h2 class="text-base sm:text-lg font-extrabold text-slate-900">
              Confirmá tu email para desbloquear tu premio
            </h2>
            <p class="text-xs sm:text-sm text-slate-700">
              ¡Lo lograste! Para revelar el enlace de retiro de tu premio, validá tu correo electrónico (<strong id="gate-current-email">${escapeHtml(participant.email)}</strong>). Te mandamos un enlace de confirmación en un clic.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="btn-send-verify"
              class="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 transition"
            >
              ✉️ Enviar enlace de confirmación a mi email
            </button>
            <button
              type="button"
              id="btn-toggle-edit-email"
              class="rounded-xl bg-white px-4 py-3 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 transition"
            >
              Corregir mi email
            </button>
          </div>

          <form id="edit-email-form" class="hidden flex-col gap-2 sm:flex-row pt-1">
            <input
              id="edit-email-input"
              type="email"
              required
              value="${escapeHtml(participant.email)}"
              placeholder="tu-email-real@ejemplo.com"
              class="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              id="btn-save-send-email"
              class="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition shrink-0"
            >
              Guardar y enviar correo
            </button>
          </form>

          <div id="verify-gate-feedback" class="hidden rounded-xl px-3.5 py-2.5 text-xs font-semibold"></div>
        </div>`
      : `<div class="relative mt-6 overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-200/80 px-3 py-1 text-xs font-bold text-slate-600">
            🔒 Mensaje de éxito bloqueado
          </span>
          <span class="text-xs font-semibold text-indigo-600">Se desbloquea con ${goal} ${onlyNew ? 'personas nuevas' : 'referidos'}</span>
        </div>

        <div class="pointer-events-none select-none space-y-2.5 opacity-40 blur-[6px]" aria-hidden="true">
          <div class="h-4 w-3/4 rounded-md bg-slate-400"></div>
          <div class="h-3 w-full rounded-md bg-slate-300"></div>
          <div class="h-3 w-5/6 rounded-md bg-slate-300"></div>
          <div class="flex gap-2 pt-2">
            <div class="h-9 w-44 rounded-xl bg-emerald-400"></div>
            <div class="h-9 w-36 rounded-xl bg-slate-300"></div>
          </div>
        </div>

        <div class="absolute inset-0 flex flex-col items-center justify-center bg-white/60 p-4 text-center backdrop-blur-[2px]">
          <div class="flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg shadow-sm ring-1 ring-slate-200">
            🔒
          </div>
          <p class="mt-2 text-sm font-bold text-slate-900">
            Acá vas a ver tu premio y el enlace para retirarlo
          </p>
          <p class="mt-0.5 text-xs text-slate-600">
            Te ${remaining === 1 ? 'falta solo' : 'faltan'} <strong>${remaining}</strong> ${unitLabel} para desbloquear este mensaje.
          </p>
        </div>
      </div>`;

  const verifiedBannerHtml = showVerifiedNotice
    ? `<div class="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs sm:text-sm text-emerald-900">
        <strong>✅ ¡Email confirmado!</strong> ${goalReached ? 'Tu premio ya está desbloqueado abajo.' : 'Tu correo quedó validado para cuando alcances la meta.'}
      </div>`
    : '';

  const priorBannerHtml = showPriorNotice
    ? `<div class="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900">
        <strong>¡Ya estás anotado en esta campaña!</strong> Como ya habías participado en una campaña anterior, tu registro no le sumó punto a quien te envió el link, pero ya podés usar tu enlace de abajo para recomendar a <strong>personas nuevas</strong> y ganar tu premio.
      </div>`
    : '';

  const friendsHtml =
    referredFriends.length > 0
      ? `<ul class="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-slate-50/60">
          ${referredFriends
            .map((f) => {
              const firstName = f.name.split(/\s+/)[0] || f.name;
              const dateStr = new Date(f.created_at).toLocaleDateString('es-AR', {
                day: '2-digit',
                month: 'short',
              });
              const counted = f.referral_counted !== 0;
              const icon = counted ? '✅' : '⚠️';
              const badge = counted
                ? ''
                : '<span class="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200">Ya participó en otra campaña · no suma</span>';
              return `<li class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-medium ${counted ? 'text-slate-800' : 'text-slate-600'}">${icon} ${escapeHtml(firstName)}</span>
                  ${badge}
                </div>
                <span class="text-xs text-slate-500">${escapeHtml(dateStr)}</span>
              </li>`;
            })
            .join('')}
        </ul>`
      : `<p class="mt-2 text-sm text-slate-500">Todavía nadie se anotó con tu link. ¡Compartilo ahora con personas nuevas para empezar a sumar!</p>`;

  const body = `
  <div class="mx-auto max-w-2xl px-4 py-8 sm:py-12">
    <div class="mb-4 flex items-center justify-between">
      <a href="/c/${escapeHtml(campaign.slug)}" class="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← Volver a la campaña
      </a>
      <span class="text-xs font-medium text-slate-400">Tu panel personal</span>
    </div>

    ${verifiedBannerHtml}
    ${priorBannerHtml}

    <div class="rounded-3xl bg-white p-6 sm:p-9 shadow-sm ring-1 ring-slate-200">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-600">${escapeHtml(campaign.title)}</p>
          <h1 class="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900">
            ¡Hola, ${escapeHtml(participant.name)}!
          </h1>
        </div>
        ${
          participant.prize_delivered
            ? `<span class="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                🏆 Premio entregado
              </span>`
            : goalReached
              ? `<span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                  🎉 ¡Meta alcanzada!
                </span>`
              : ''
        }
      </div>

      <!-- Progreso -->
      <div class="mt-6 rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200">
        <div class="flex items-end justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Referidos confirmados</p>
            <p class="mt-1 text-3xl font-extrabold text-slate-900">
              ${count} <span class="text-lg font-semibold text-slate-400">de ${goal}</span>
            </p>
          </div>
          <div class="text-right">
            <p class="text-xs font-medium text-slate-500">Clics únicos en tu link</p>
            <p class="text-lg font-bold text-slate-700">${participant.clicks_count}</p>
          </div>
        </div>

        <div class="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            class="h-full rounded-full ${goalReached ? 'bg-emerald-500' : 'bg-indigo-600'} transition-all duration-500"
            style="width: ${pct}%"
          ></div>
        </div>

        <p class="mt-3 text-sm font-medium ${goalReached ? 'text-emerald-700' : 'text-slate-600'}">
          ${
            goalReached
              ? '¡Objetivo cumplido! Ya desbloqueaste el mensaje con las instrucciones abajo.'
              : `Te ${remaining === 1 ? 'falta' : 'faltan'} <strong>${remaining}</strong> ${unitLabel} más para alcanzar la meta.`
          }
        </p>
      </div>

      <!-- Mensaje de éxito (desbloqueado o blureado) -->
      ${successCardHtml}

      ${
        onlyNew
          ? `<div class="mt-6 rounded-2xl bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900 ring-1 ring-indigo-100">
              <strong>💡 Importante:</strong> Para que sumen a tu meta, recomendá a <strong>muchas personas nuevas</strong> que todavía no hayan participado en campañas anteriores, para lograr que algunas se registren y así lograr tu premio.
            </div>`
          : ''
      }

      <!-- Link corto + QR -->
      <div class="mt-6">
        <label class="block text-sm font-bold text-slate-800">Tu link único para recomendar</label>
        <div class="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="short-link-input"
            type="text"
            readonly
            value="${escapeHtml(shortUrl)}"
            class="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-mono font-semibold text-indigo-700 select-all focus:outline-none"
          />
          <button
            type="button"
            id="copy-link-btn"
            class="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition shrink-0"
          >
            Copiar link
          </button>
          <button
            type="button"
            id="toggle-qr-btn"
            class="rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100 transition shrink-0"
          >
            📱 Código QR
          </button>
        </div>

        <!-- Panel colapsable de QR descargable -->
        <div id="qr-panel" class="mt-3 hidden rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
          <p class="text-xs font-semibold text-slate-600">Ideal para subir a Estados de WhatsApp, Instagram Stories o mostrar en persona</p>
          <div class="mx-auto mt-3 inline-block rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
            <img id="qr-img" src="${escapeHtml(qrSvgUrl)}" alt="Código QR de tu enlace personal" class="h-44 w-44" loading="lazy" />
          </div>
          <div class="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              id="download-qr-png"
              class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition"
            >
              ⬇ Descargar QR (PNG)
            </button>
            <a
              href="${escapeHtml(qrSvgUrl)}"
              download="qr-${escapeHtml(participant.short_code)}.svg"
              class="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 transition"
            >
              Descargar SVG
            </a>
          </div>
        </div>
      </div>

      <!-- Mensaje prearmado con variantes en un clic -->
      <div class="mt-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label for="share-message" class="block text-sm font-bold text-slate-800">Mensaje para enviar</label>
          <span class="text-xs text-slate-400">Elegí un estilo o editalo a tu gusto</span>
        </div>
        <div class="mt-2 flex flex-wrap gap-1.5" id="variant-pills">
          ${shareVariants
            .map(
              (v, i) => `<button
                type="button"
                data-variant-idx="${i}"
                class="variant-pill rounded-full px-3 py-1 text-xs font-semibold transition ${
                  i === 0
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }"
              >${escapeHtml(v.label)}</button>`
            )
            .join('')}
        </div>
        <textarea
          id="share-message"
          rows="3"
          class="mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >${escapeHtml(defaultMessage)}</textarea>
      </div>

      <!-- Botones de compartir -->
      <div class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          id="share-whatsapp"
          class="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition"
        >
          <span>💬</span> Enviar por WhatsApp
        </button>

        <button
          type="button"
          id="share-email"
          class="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 transition"
        >
          <span>✉️</span> Enviar por Email
        </button>

        <button
          type="button"
          id="share-native"
          class="hidden sm:col-span-2 items-center justify-center gap-2 rounded-xl bg-slate-800 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-slate-900 transition"
        >
          <span>📲</span> Compartir en otras apps
        </button>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button type="button" id="share-telegram" class="rounded-lg bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition">
          Telegram
        </button>
        <button type="button" id="share-x" class="rounded-lg bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition">
          X (Twitter)
        </button>
        <button type="button" id="share-fb" class="rounded-lg bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition">
          Facebook
        </button>
      </div>

      <!-- Lista de referidos -->
      <div class="mt-8 border-t border-slate-100 pt-6">
        <h2 class="text-sm font-bold uppercase tracking-wide text-slate-500">Personas que ya se anotaron con tu link</h2>
        ${friendsHtml}
      </div>

      <!-- Guardar link de estado -->
      <div class="mt-6 rounded-2xl bg-indigo-50/70 p-4 text-xs text-indigo-900 ring-1 ring-indigo-100">
        <strong>Tip:</strong> Guardá esta página en favoritos o copiá tu enlace privado de seguimiento para consultar tu progreso en cualquier momento:
        <button type="button" id="copy-status-btn" class="ml-1 underline font-semibold hover:text-indigo-700">
          Copiar enlace de mi estado
        </button>
      </div>
    </div>
  </div>

  <script>
    (function () {
      const shortUrl = ${JSON.stringify(shortUrl)};
      const qrSvgUrl = ${JSON.stringify(qrSvgUrl)};
      const shortCode = ${JSON.stringify(participant.short_code)};
      const statusUrl = ${JSON.stringify(statusUrl)};
      const emailSubject = ${JSON.stringify(defaultSubject)};
      const campaignTitle = ${JSON.stringify(campaign.title)};
      const variants = ${JSON.stringify(shareVariants.map((v) => v.text))};
      const msgEl = document.getElementById('share-message');

      function getMsg() {
        return (msgEl.value || '').trim() || shortUrl;
      }

      document.querySelectorAll('.variant-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
          const idx = Number(pill.dataset.variantIdx);
          if (variants[idx]) {
            msgEl.value = variants[idx];
          }
          document.querySelectorAll('.variant-pill').forEach((p) => {
            const active = p === pill;
            p.className = active
              ? 'variant-pill rounded-full px-3 py-1 text-xs font-semibold transition bg-indigo-600 text-white'
              : 'variant-pill rounded-full px-3 py-1 text-xs font-semibold transition bg-slate-100 text-slate-700 hover:bg-slate-200';
          });
        });
      });

      const toggleQrBtn = document.getElementById('toggle-qr-btn');
      const qrPanel = document.getElementById('qr-panel');
      if (toggleQrBtn && qrPanel) {
        toggleQrBtn.addEventListener('click', () => {
          qrPanel.classList.toggle('hidden');
        });
      }

      const downloadPngBtn = document.getElementById('download-qr-png');
      if (downloadPngBtn) {
        downloadPngBtn.addEventListener('click', async () => {
          downloadPngBtn.disabled = true;
          const prevText = downloadPngBtn.textContent;
          downloadPngBtn.textContent = 'Generando PNG...';
          try {
            const res = await fetch(qrSvgUrl);
            const svgText = await res.text();
            const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
            const blobUrl = URL.createObjectURL(svgBlob);
            const img = new Image();
            img.onload = () => {
              const size = 600;
              const canvas = document.createElement('canvas');
              canvas.width = size;
              canvas.height = size;
              const ctx = canvas.getContext('2d');
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, size, size);
              ctx.drawImage(img, 24, 24, size - 48, size - 48);
              URL.revokeObjectURL(blobUrl);
              const link = document.createElement('a');
              link.download = 'qr-' + shortCode + '.png';
              link.href = canvas.toDataURL('image/png');
              link.click();
              downloadPngBtn.disabled = false;
              downloadPngBtn.textContent = prevText;
            };
            img.onerror = () => {
              URL.revokeObjectURL(blobUrl);
              downloadPngBtn.disabled = false;
              downloadPngBtn.textContent = prevText;
            };
            img.src = blobUrl;
          } catch {
            downloadPngBtn.disabled = false;
            downloadPngBtn.textContent = prevText;
          }
        });
      }

      const statusToken = ${JSON.stringify(participant.status_token)};
      const sendVerifyBtn = document.getElementById('btn-send-verify');
      const toggleEditEmailBtn = document.getElementById('btn-toggle-edit-email');
      const editEmailForm = document.getElementById('edit-email-form');
      const editEmailInput = document.getElementById('edit-email-input');
      const saveSendEmailBtn = document.getElementById('btn-save-send-email');
      const gateFeedback = document.getElementById('verify-gate-feedback');
      const gateEmailEl = document.getElementById('gate-current-email');

      async function requestVerificationEmail(customEmail) {
        if (gateFeedback) gateFeedback.classList.add('hidden');
        if (sendVerifyBtn) sendVerifyBtn.disabled = true;
        if (saveSendEmailBtn) saveSendEmailBtn.disabled = true;
        try {
          const res = await fetch('/api/send-verification', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ statusToken, email: customEmail || '' }),
          });
          const data = await res.json();
          if (res.ok && data.alreadyVerified) {
            window.location.reload();
            return;
          }
          if (res.ok) {
            if (gateEmailEl && data.email) gateEmailEl.textContent = data.email;
            if (editEmailForm) editEmailForm.classList.add('hidden');
            if (gateFeedback) {
              gateFeedback.textContent =
                '📬 ¡Listo! Te enviamos el enlace de confirmación a ' +
                (data.email || 'tu correo') +
                '. Revisá tu bandeja de entrada (y Spam o Promociones) y hacé clic para desbloquear tu premio.';
              gateFeedback.className = 'rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200';
              gateFeedback.classList.remove('hidden');
            }
            if (sendVerifyBtn) sendVerifyBtn.textContent = 'Reenviar correo de confirmación';
          } else if (gateFeedback) {
            gateFeedback.textContent = data.error || 'No se pudo enviar el correo.';
            gateFeedback.className = 'rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200';
            gateFeedback.classList.remove('hidden');
          }
        } catch {
          if (gateFeedback) {
            gateFeedback.textContent = 'Error de conexión. Intentá nuevamente.';
            gateFeedback.className = 'rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200';
            gateFeedback.classList.remove('hidden');
          }
        }
        setTimeout(() => {
          if (sendVerifyBtn) sendVerifyBtn.disabled = false;
          if (saveSendEmailBtn) saveSendEmailBtn.disabled = false;
        }, 5000);
      }

      if (sendVerifyBtn) {
        sendVerifyBtn.addEventListener('click', () => requestVerificationEmail(''));
      }
      if (toggleEditEmailBtn && editEmailForm) {
        toggleEditEmailBtn.addEventListener('click', () => {
          editEmailForm.classList.toggle('hidden');
          editEmailForm.classList.toggle('flex');
          if (!editEmailForm.classList.contains('hidden') && editEmailInput) editEmailInput.focus();
        });
      }
      if (editEmailForm) {
        editEmailForm.addEventListener('submit', (e) => {
          e.preventDefault();
          requestVerificationEmail(editEmailInput ? editEmailInput.value.trim() : '');
        });
      }

      const copyBtn = document.getElementById('copy-link-btn');
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(shortUrl);
          copyBtn.textContent = '¡Copiado!';
          setTimeout(() => (copyBtn.textContent = 'Copiar link'), 2000);
        } catch {
          document.getElementById('short-link-input').select();
          document.execCommand('copy');
        }
      });

      const copyStatusBtn = document.getElementById('copy-status-btn');
      copyStatusBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(statusUrl);
          copyStatusBtn.textContent = '¡Enlace copiado!';
          setTimeout(() => (copyStatusBtn.textContent = 'Copiar enlace de mi estado'), 2000);
        } catch {}
      });

      document.getElementById('share-whatsapp').addEventListener('click', () => {
        const url = 'https://wa.me/?text=' + encodeURIComponent(getMsg());
        window.open(url, '_blank', 'noopener,noreferrer');
      });

      document.getElementById('share-email').addEventListener('click', () => {
        const url =
          'mailto:?subject=' +
          encodeURIComponent(emailSubject) +
          '&body=' +
          encodeURIComponent(getMsg());
        window.location.href = url;
      });

      document.getElementById('share-telegram').addEventListener('click', () => {
        const url =
          'https://t.me/share/url?url=' +
          encodeURIComponent(shortUrl) +
          '&text=' +
          encodeURIComponent(getMsg());
        window.open(url, '_blank', 'noopener,noreferrer');
      });

      document.getElementById('share-x').addEventListener('click', () => {
        const url = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(getMsg());
        window.open(url, '_blank', 'noopener,noreferrer');
      });

      document.getElementById('share-fb').addEventListener('click', () => {
        const url = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shortUrl);
        window.open(url, '_blank', 'noopener,noreferrer');
      });

      if (navigator.share) {
        const nativeBtn = document.getElementById('share-native');
        nativeBtn.classList.remove('hidden');
        nativeBtn.classList.add('flex');
        nativeBtn.addEventListener('click', async () => {
          try {
            await navigator.share({
              title: campaignTitle,
              text: getMsg(),
              url: shortUrl,
            });
          } catch {}
        });
      }
    })();
  </script>`;

  return renderLayout({
    title: `Tu progreso · ${campaign.title}`,
    description: `Llevás ${count} de ${goal} referidos confirmados.`,
    body,
  });
}
