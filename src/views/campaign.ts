import type { CampaignRow } from '../types';
import { escapeHtml, isCampaignExpired, isCampaignOpen, resolveAbsoluteUrl } from '../lib/utils';
import { renderLayout } from './layout';

export interface CampaignViewProps {
  campaign: CampaignRow;
  origin: string;
  pageUrl: string;
  refCode?: string;
  referrerName?: string;
  participantsCount?: number;
  turnstileSiteKey?: string;
  visitorCountry?: string;
}

const COUNTRY_DIAL_OPTIONS: ReadonlyArray<{
  iso: string;
  dial: string;
  label: string;
  placeholder: string;
}> = [
  { iso: 'AR', dial: '54', label: '🇦🇷 +54 Argentina', placeholder: '11 1234-5678' },
  { iso: 'BO', dial: '591', label: '🇧🇴 +591 Bolivia', placeholder: '7123 4567' },
  { iso: 'BR', dial: '55', label: '🇧🇷 +55 Brasil', placeholder: '11 91234-5678' },
  { iso: 'CL', dial: '56', label: '🇨🇱 +56 Chile', placeholder: '9 1234 5678' },
  { iso: 'CO', dial: '57', label: '🇨🇴 +57 Colombia', placeholder: '314 123 4567' },
  { iso: 'CR', dial: '506', label: '🇨🇷 +506 Costa Rica', placeholder: '8123 4567' },
  { iso: 'CU', dial: '53', label: '🇨🇺 +53 Cuba', placeholder: '5 123 4567' },
  { iso: 'EC', dial: '593', label: '🇪🇨 +593 Ecuador', placeholder: '99 123 4567' },
  { iso: 'SV', dial: '503', label: '🇸🇻 +503 El Salvador', placeholder: '7123 4567' },
  { iso: 'ES', dial: '34', label: '🇪🇸 +34 España', placeholder: '612 34 56 78' },
  { iso: 'US', dial: '1', label: '🇺🇸 +1 EE.UU. / Canadá', placeholder: '305 123 4567' },
  { iso: 'GT', dial: '502', label: '🇬🇹 +502 Guatemala', placeholder: '5123 4567' },
  { iso: 'HN', dial: '504', label: '🇭🇳 +504 Honduras', placeholder: '9123 4567' },
  { iso: 'MX', dial: '52', label: '🇲🇽 +52 México', placeholder: '55 1234 5678' },
  { iso: 'NI', dial: '505', label: '🇳🇮 +505 Nicaragua', placeholder: '8123 4567' },
  { iso: 'PA', dial: '507', label: '🇵🇦 +507 Panamá', placeholder: '6123 4567' },
  { iso: 'PY', dial: '595', label: '🇵🇾 +595 Paraguay', placeholder: '981 123 456' },
  { iso: 'PE', dial: '51', label: '🇵🇪 +51 Perú', placeholder: '984 123 456' },
  { iso: 'PR', dial: '1', label: '🇵🇷 +1 Puerto Rico', placeholder: '787 123 4567' },
  { iso: 'DO', dial: '1', label: '🇩🇴 +1 Rep. Dominicana', placeholder: '809 123 4567' },
  { iso: 'UY', dial: '598', label: '🇺🇾 +598 Uruguay', placeholder: '99 123 456' },
  { iso: 'VE', dial: '58', label: '🇻🇪 +58 Venezuela', placeholder: '424 123 4567' },
  { iso: 'OTHER', dial: '', label: '🌍 Otro (con +)', placeholder: '+Código y número' },
];

export function renderCampaignPage(props: CampaignViewProps): string {
  const {
    campaign,
    origin,
    pageUrl,
    refCode,
    referrerName,
    participantsCount = 0,
    turnstileSiteKey,
    visitorCountry,
  } = props;
  const detectedIso = (visitorCountry || 'AR').toUpperCase();
  const defaultCountry =
    COUNTRY_DIAL_OPTIONS.find((opt) => opt.iso === detectedIso) || COUNTRY_DIAL_OPTIONS[0];
  const countryOptionsHtml = COUNTRY_DIAL_OPTIONS.map(
    (opt) =>
      `<option value="${opt.dial}" data-iso="${opt.iso}" data-placeholder="${escapeHtml(opt.placeholder)}"${
        opt.iso === defaultCountry.iso ? ' selected' : ''
      }>${escapeHtml(opt.label)}</option>`
  ).join('');
  const open = isCampaignOpen(campaign);
  const expired = isCampaignExpired(campaign);
  const coverAbsolute = resolveAbsoluteUrl(origin, campaign.cover_image_url);
  const socialProofMin = campaign.social_proof_min ?? 10;
  const showSocialProof = socialProofMin > 0 && participantsCount >= socialProofMin;

  const onlyNew = campaign.only_new_referrals !== 0;
  const goalUnit = onlyNew
    ? campaign.referral_goal === 1
      ? 'persona nueva'
      : 'personas nuevas'
    : campaign.referral_goal === 1
      ? 'referido'
      : 'referidos';

  const ogTitle = referrerName
    ? `${referrerName} te recomienda: ${campaign.title}`
    : campaign.title;
  const ogDescription =
    campaign.subtitle || `Anotate y recomendá a ${campaign.referral_goal} ${goalUnit} para participar.`;

  const turnstileHead = turnstileSiteKey
    ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>'
    : '';

  const countdownBanner = campaign.expires_at
    ? expired
      ? `<div class="w-full bg-slate-800 px-5 py-4 sm:px-8 text-center text-white">
          <p class="text-sm sm:text-base font-extrabold tracking-wide uppercase">
            ⏱️ Esta campaña ya finalizó
          </p>
        </div>`
      : `<div id="countdown-banner" data-expires="${escapeHtml(campaign.expires_at)}" class="w-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 px-5 py-4 sm:px-8 sm:py-5 text-white">
          <div class="flex flex-col items-center justify-between gap-3.5 sm:flex-row">
            <div class="text-center sm:text-left">
              <div class="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-white/90">
                <span class="h-2 w-2 rounded-full bg-white animate-pulse"></span>
                Tiempo limitado
              </div>
              <p class="mt-0.5 text-base sm:text-lg font-extrabold leading-tight">
                ⏳ Esta campaña termina en:
              </p>
            </div>
            <div id="countdown-digits" class="grid grid-cols-4 gap-2 sm:gap-2.5 text-center tabular-nums">
              <div class="min-w-[62px] sm:min-w-[72px] rounded-xl bg-black/20 px-2.5 py-2 backdrop-blur-sm ring-1 ring-white/25">
                <div id="cd-days" class="text-2xl sm:text-3xl font-black leading-none">--</div>
                <div class="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/85">Días</div>
              </div>
              <div class="min-w-[62px] sm:min-w-[72px] rounded-xl bg-black/20 px-2.5 py-2 backdrop-blur-sm ring-1 ring-white/25">
                <div id="cd-hours" class="text-2xl sm:text-3xl font-black leading-none">--</div>
                <div class="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/85">Horas</div>
              </div>
              <div class="min-w-[62px] sm:min-w-[72px] rounded-xl bg-black/20 px-2.5 py-2 backdrop-blur-sm ring-1 ring-white/25">
                <div id="cd-mins" class="text-2xl sm:text-3xl font-black leading-none">--</div>
                <div class="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/85">Min</div>
              </div>
              <div class="min-w-[62px] sm:min-w-[72px] rounded-xl bg-black/20 px-2.5 py-2 backdrop-blur-sm ring-1 ring-white/25">
                <div id="cd-secs" class="text-2xl sm:text-3xl font-black leading-none">--</div>
                <div class="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/85">Seg</div>
              </div>
            </div>
          </div>
        </div>`
    : '';

  const displayedParticipantsCount = participantsCount * 10;
  const socialProofBadge = showSocialProof
    ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
        🔥 Ya participan ${displayedParticipantsCount} personas
      </span>`
    : '';

  const inviteeCopy =
    (campaign.invitee_benefit || '').trim() ||
    `¡Anotate gratis ahora y desbloqueá tu propio premio recomendando a ${campaign.referral_goal} ${goalUnit}!`;

  const body = `
  <div class="mx-auto max-w-3xl px-4 py-8 sm:py-12">
    ${
      referrerName
        ? `<div class="mb-5 flex items-center gap-3 rounded-2xl bg-indigo-600 px-5 py-3.5 text-white shadow-md shadow-indigo-200">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg">🎉</span>
            <p class="text-sm sm:text-base font-medium">
              <strong>${escapeHtml(referrerName)}</strong> te invitó a participar. ${escapeHtml(inviteeCopy)}
            </p>
          </div>`
        : ''
    }

    <article class="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      ${
        campaign.cover_image_url
          ? `<div class="aspect-[16/9] w-full overflow-hidden bg-slate-100">
              <img src="${escapeHtml(campaign.cover_image_url)}" alt="${escapeHtml(campaign.title)}" class="h-full w-full object-cover" />
            </div>`
          : ''
      }

      ${countdownBanner}

      <div class="p-6 sm:p-10">
        <div class="flex flex-wrap items-center gap-2 mb-4">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
            🎯 Meta: ${campaign.referral_goal} ${goalUnit}
          </span>
          ${socialProofBadge}
        </div>

        <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          ${escapeHtml(campaign.title)}
        </h1>

        ${
          campaign.subtitle
            ? `<p class="mt-3 text-base sm:text-lg text-slate-600">${escapeHtml(campaign.subtitle)}</p>`
            : ''
        }

        <div class="campaign-html mt-6 border-t border-slate-100 pt-6">
          ${campaign.html_content}
        </div>
      </div>
    </article>

    <section class="mt-8 rounded-3xl bg-white p-6 sm:p-10 shadow-sm ring-1 ring-slate-200">
      ${
        open
          ? `
          <div class="mb-6">
            <h2 class="text-xl sm:text-2xl font-bold text-slate-900">Anotate y recibí tu link para recomendar</h2>
            <p class="mt-1.5 text-sm text-slate-600">
              Completá tus datos para generar tu enlace personal y compartirlo por WhatsApp, correo o redes.
            </p>
          </div>

          <form id="register-form" class="space-y-4">
            <input type="hidden" name="campaignId" value="${escapeHtml(campaign.id)}" />
            <input type="hidden" name="refCode" value="${escapeHtml(refCode || '')}" />

            <div>
              <label for="name" class="block text-sm font-semibold text-slate-700">Nombre y apellido</label>
              <input
                id="name"
                name="name"
                type="text"
                required
                minlength="2"
                maxlength="100"
                placeholder="Ej. Juan Pérez"
                class="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="email" class="block text-sm font-semibold text-slate-700">Correo electrónico</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder="juan@ejemplo.com"
                  class="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label for="whatsapp" class="block text-sm font-semibold text-slate-700">WhatsApp</label>
                <div class="mt-1.5 flex gap-2">
                  <select
                    id="whatsapp-country"
                    name="whatsappCountry"
                    aria-label="Código de país para WhatsApp"
                    autocomplete="tel-country-code"
                    class="min-h-[48px] w-[132px] shrink-0 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    ${countryOptionsHtml}
                  </select>
                  <input
                    id="whatsapp"
                    name="whatsapp"
                    type="tel"
                    inputmode="tel"
                    autocomplete="tel-national"
                    enterkeyhint="done"
                    required
                    aria-describedby="whatsapp-help"
                    placeholder="${escapeHtml(defaultCountry.placeholder)}"
                    class="min-h-[48px] block min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <p id="whatsapp-help" class="mt-1 text-xs text-slate-500">Elegí tu país e ingresá tu número con código de área.</p>
              </div>
            </div>

            ${
              turnstileSiteKey
                ? `<div class="pt-1">
                    <div class="cf-turnstile" data-sitekey="${escapeHtml(turnstileSiteKey)}"></div>
                  </div>`
                : ''
            }

            <div id="form-error" role="alert" aria-live="polite" class="hidden whitespace-pre-line rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200"></div>

            <button
              type="submit"
              id="submit-btn"
              class="w-full rounded-xl bg-indigo-600 px-6 py-3.5 text-base font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 transition"
            >
              Registrarme y generar mi link
            </button>
          </form>

          <div id="verify-sent-card" class="hidden rounded-2xl border-2 border-indigo-200 bg-indigo-50/70 p-6 text-center space-y-3">
            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-2xl text-white">📬</div>
            <h3 class="text-lg font-extrabold text-slate-900">¡Revisá tu correo electrónico!</h3>
            <p class="text-sm text-slate-700">
              Te enviamos un enlace a <strong id="verify-sent-email"></strong> para confirmar tu email y abrir tu panel personal con tu link para recomendar.
            </p>
            <p class="text-xs text-slate-500">
              Si no lo ves en 1 minuto, revisá tu carpeta de <strong>Spam</strong> o <strong>Promociones</strong>.
            </p>
            <div class="pt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                id="resend-verify-btn"
                class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                Reenviar correo
              </button>
              <button
                type="button"
                id="edit-email-btn"
                class="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 transition"
              >
                Corregir mi email
              </button>
            </div>
            <div id="resend-feedback" class="hidden text-xs font-semibold text-emerald-700"></div>
          </div>
        `
          : `
          <div class="rounded-2xl bg-slate-100 p-6 text-center">
            <p class="text-lg font-bold text-slate-800">
              ${expired ? 'Esta campaña ya finalizó' : 'Esta campaña se encuentra pausada'}
            </p>
            <p class="mt-1 text-sm text-slate-600">
              Por el momento no se aceptan nuevos registros. Si ya te habías anotado, podés consultar tu progreso abajo.
            </p>
          </div>
        `
      }

      <div class="mt-6 border-t border-slate-100 pt-5">
        <button
          type="button"
          id="toggle-lookup"
          class="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          ¿Ya te registraste? Consultá tu progreso y tu link →
        </button>

        <form id="lookup-form" class="mt-4 hidden space-y-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <p class="text-xs text-slate-600">Ingresá el correo o WhatsApp con el que te anotaste:</p>
          <div class="flex flex-col gap-2 sm:flex-row">
            <input
              id="lookup-input"
              type="text"
              required
              placeholder="Tu email o número de WhatsApp"
              class="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <button
              type="submit"
              class="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
            >
              Ver mi estado
            </button>
          </div>
          <div id="lookup-error" class="hidden text-xs font-medium text-rose-600"></div>
        </form>
      </div>
    </section>

    <footer class="mt-8 text-center text-xs text-slate-400">
      Impulsado por Recomendador
    </footer>
  </div>

  <script>
    (function () {
      const countdownBannerEl = document.getElementById('countdown-banner');
      if (countdownBannerEl && countdownBannerEl.dataset.expires) {
        const targetMs = Date.parse(countdownBannerEl.dataset.expires);
        const elDays = document.getElementById('cd-days');
        const elHours = document.getElementById('cd-hours');
        const elMins = document.getElementById('cd-mins');
        const elSecs = document.getElementById('cd-secs');
        if (!Number.isNaN(targetMs) && elDays && elHours && elMins && elSecs) {
          const pad = (n) => String(n).padStart(2, '0');
          const tick = () => {
            const diff = targetMs - Date.now();
            if (diff <= 0) {
              countdownBannerEl.className = 'w-full bg-slate-800 px-5 py-4 sm:px-8 text-center text-white';
              countdownBannerEl.innerHTML = '<p class="text-sm sm:text-base font-extrabold tracking-wide uppercase">⏱️ Esta campaña ya finalizó</p>';
              return false;
            }
            const totalSec = Math.floor(diff / 1000);
            const days = Math.floor(totalSec / 86400);
            const hours = Math.floor((totalSec % 86400) / 3600);
            const mins = Math.floor((totalSec % 3600) / 60);
            const secs = totalSec % 60;
            elDays.textContent = pad(days);
            elHours.textContent = pad(hours);
            elMins.textContent = pad(mins);
            elSecs.textContent = pad(secs);
            return true;
          };
          if (tick()) {
            const timer = setInterval(() => {
              if (!tick()) clearInterval(timer);
            }, 1000);
          }
        }
      }

      const registerForm = document.getElementById('register-form');
      const errorBox = document.getElementById('form-error');
      const submitBtn = document.getElementById('submit-btn');
      const verifyCard = document.getElementById('verify-sent-card');
      const verifyEmailEl = document.getElementById('verify-sent-email');
      const resendBtn = document.getElementById('resend-verify-btn');
      const editEmailBtn = document.getElementById('edit-email-btn');
      const resendFeedback = document.getElementById('resend-feedback');
      let currentResendToken = '';

      function showVerificationCard(email, token) {
        currentResendToken = token || '';
        if (verifyEmailEl) verifyEmailEl.textContent = email || '';
        if (registerForm) registerForm.classList.add('hidden');
        if (verifyCard) {
          verifyCard.classList.remove('hidden');
          verifyCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        if (resendBtn) resendBtn.classList.toggle('hidden', !currentResendToken);
        if (resendFeedback) resendFeedback.classList.add('hidden');
      }

      if (editEmailBtn) {
        editEmailBtn.addEventListener('click', () => {
          if (verifyCard) verifyCard.classList.add('hidden');
          if (registerForm) registerForm.classList.remove('hidden');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Registrarme y generar mi link';
          }
          const emailInput = document.getElementById('email');
          if (emailInput) emailInput.focus();
        });
      }

      if (resendBtn) {
        resendBtn.addEventListener('click', async () => {
          if (!currentResendToken) return;
          resendBtn.disabled = true;
          resendBtn.textContent = 'Reenviando...';
          if (resendFeedback) resendFeedback.classList.add('hidden');
          try {
            const res = await fetch('/api/resend-verification', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: currentResendToken }),
            });
            const data = await res.json();
            if (resendFeedback) {
              resendFeedback.textContent = res.ok
                ? '✅ ¡Listo! Te reenviamos el correo de confirmación.'
                : data.error || 'No se pudo reenviar el correo.';
              resendFeedback.className = res.ok
                ? 'text-xs font-semibold text-emerald-700'
                : 'text-xs font-semibold text-rose-600';
              resendFeedback.classList.remove('hidden');
            }
          } catch {
            if (resendFeedback) {
              resendFeedback.textContent = 'Error de conexión al reenviar.';
              resendFeedback.className = 'text-xs font-semibold text-rose-600';
              resendFeedback.classList.remove('hidden');
            }
          }
          setTimeout(() => {
            resendBtn.disabled = false;
            resendBtn.textContent = 'Reenviar correo';
          }, 15000);
        });
      }

      const waCountrySelect = document.getElementById('whatsapp-country');
      const waInput = document.getElementById('whatsapp');
      if (waCountrySelect && waInput) {
        waCountrySelect.addEventListener('change', () => {
          const opt = waCountrySelect.options[waCountrySelect.selectedIndex];
          if (opt && opt.dataset.placeholder) {
            waInput.placeholder = opt.dataset.placeholder;
          }
        });
      }

      function buildFullWhatsapp(dialCode, rawNumber) {
        const trimmed = String(rawNumber || '').trim();
        if (!trimmed) return '';
        if (trimmed.startsWith('+')) {
          const digits = trimmed.replace(/\D+/g, '');
          return digits ? '+' + digits : trimmed;
        }
        const rawDigits = trimmed.replace(/\D+/g, '');
        if (!rawDigits) return '';
        const dial = String(dialCode || '').replace(/\D+/g, '');
        if (!dial) {
          return rawDigits.startsWith('00') ? '+' + rawDigits.slice(2) : '+' + rawDigits;
        }
        let local = rawDigits;
        if (local.startsWith('00')) {
          return '+' + local.slice(2);
        }
        if (local.startsWith(dial) && local.length >= dial.length + 8) {
          if (dial === '54' && !local.startsWith('549') && local.length === 12) {
            return '+549' + local.slice(2);
          }
          return '+' + local;
        }
        if (local.startsWith('0') && local.length >= 9) {
          local = local.slice(1);
        }
        if (dial === '54' && !local.startsWith('9') && local.length === 10) {
          return '+549' + local;
        }
        return '+' + dial + local;
      }

      if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          errorBox.classList.add('hidden');
          errorBox.textContent = '';
          submitBtn.disabled = true;
          submitBtn.textContent = 'Generando tu link...';

          const fd = new FormData(registerForm);
          const fullWhatsapp = buildFullWhatsapp(fd.get('whatsappCountry'), fd.get('whatsapp'));
          const payload = {
            campaignId: fd.get('campaignId'),
            refCode: fd.get('refCode'),
            name: fd.get('name'),
            email: fd.get('email'),
            whatsapp: fullWhatsapp,
            turnstileToken: fd.get('cf-turnstile-response') || '',
          };

          try {
            const res = await fetch('/api/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
              errorBox.textContent = data.error || 'Ocurrió un error al registrarte.';
              errorBox.classList.remove('hidden');
              if (window.turnstile) {
                try { window.turnstile.reset(); } catch {}
              }
              submitBtn.disabled = false;
              submitBtn.textContent = 'Registrarme y generar mi link';
              return;
            }
            if (data.requiresVerification) {
              showVerificationCard(data.email || payload.email, data.resendToken || '');
              return;
            }
            window.location.href = data.statusUrl;
          } catch {
            errorBox.textContent = 'Error de conexión. Intentá nuevamente.';
            errorBox.classList.remove('hidden');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Registrarme y generar mi link';
          }
        });
      }

      const toggleLookup = document.getElementById('toggle-lookup');
      const lookupForm = document.getElementById('lookup-form');
      const lookupError = document.getElementById('lookup-error');
      const lookupInput = document.getElementById('lookup-input');

      if (toggleLookup && lookupForm) {
        toggleLookup.addEventListener('click', () => {
          lookupForm.classList.toggle('hidden');
          if (!lookupForm.classList.contains('hidden')) lookupInput.focus();
        });

        lookupForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          lookupError.classList.add('hidden');
          const value = lookupInput.value.trim();
          const isEmail = value.includes('@');

          try {
            const res = await fetch('/api/lookup', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                campaignId: ${JSON.stringify(campaign.id)},
                email: isEmail ? value : '',
                whatsapp: isEmail ? '' : value,
              }),
            });
            const data = await res.json();
            if (!res.ok) {
              lookupError.textContent = data.error || 'No encontramos tu registro.';
              lookupError.classList.remove('hidden');
              return;
            }
            if (data.requiresVerification) {
              showVerificationCard(data.email || value, data.resendToken || '');
              return;
            }
            window.location.href = data.statusUrl;
          } catch {
            lookupError.textContent = 'Error de conexión.';
            lookupError.classList.remove('hidden');
          }
        });
      }
    })();
  </script>`;

  return renderLayout({
    title: campaign.title,
    description: ogDescription,
    ogTitle,
    ogDescription,
    ogImage: coverAbsolute,
    ogUrl: pageUrl,
    headExtra: turnstileHead,
    body,
  });
}
