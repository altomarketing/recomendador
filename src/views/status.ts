import type { CampaignRow, ParticipantRow } from '../types';
import { escapeHtml, renderShareTemplate } from '../lib/utils';
import { renderLayout } from './layout';

export interface StatusViewProps {
  campaign: CampaignRow;
  participant: ParticipantRow;
  referredFriends: Array<{ name: string; created_at: string }>;
  origin: string;
}

export function renderStatusPage(props: StatusViewProps): string {
  const { campaign, participant, referredFriends, origin } = props;
  const shortUrl = `${origin}/r/${participant.short_code}`;
  const statusUrl = `${origin}/estado/${participant.status_token}`;

  const defaultMessage = renderShareTemplate(campaign.share_message, {
    nombre: participant.name,
    link: shortUrl,
    titulo: campaign.title,
    meta: campaign.referral_goal,
  });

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
              return `<li class="flex items-center justify-between px-4 py-2.5 text-sm">
                <span class="font-medium text-slate-800">✅ ${escapeHtml(firstName)}</span>
                <span class="text-xs text-slate-500">${escapeHtml(dateStr)}</span>
              </li>`;
            })
            .join('')}
        </ul>`
      : `<p class="mt-2 text-sm text-slate-500">Todavía nadie se anotó con tu link. ¡Compartilo ahora para empezar a sumar!</p>`;

  const body = `
  <div class="mx-auto max-w-2xl px-4 py-8 sm:py-12">
    <div class="mb-4 flex items-center justify-between">
      <a href="/c/${escapeHtml(campaign.slug)}" class="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        ← Volver a la campaña
      </a>
      <span class="text-xs font-medium text-slate-400">Tu panel personal</span>
    </div>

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
              ? '¡Felicitaciones! Ya cumpliste el objetivo de referidos confirmados. Podés seguir compartiendo si querés.'
              : `Te ${remaining === 1 ? 'falta' : 'faltan'} <strong>${remaining}</strong> ${remaining === 1 ? 'persona registrada' : 'personas registradas'} más para alcanzar la meta.`
          }
        </p>
      </div>

      <!-- Link corto -->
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
        </div>
      </div>

      <!-- Mensaje prearmado -->
      <div class="mt-6">
        <div class="flex items-center justify-between">
          <label for="share-message" class="block text-sm font-bold text-slate-800">Mensaje para enviar</label>
          <span class="text-xs text-slate-400">Podés editarlo antes de enviar</span>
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
      const statusUrl = ${JSON.stringify(statusUrl)};
      const emailSubject = ${JSON.stringify(defaultSubject)};
      const campaignTitle = ${JSON.stringify(campaign.title)};
      const msgEl = document.getElementById('share-message');

      function getMsg() {
        return (msgEl.value || '').trim() || shortUrl;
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
