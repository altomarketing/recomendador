# Notas del Proyecto — Recomendador

## Dominio principal (Producción)
- **URL principal:** https://en-radionube.com
- **Panel de administrador:** https://en-radionube.com/admin
- **Acortador de referidos:** `https://en-radionube.com/r/:codigo`
- **Campañas públicas:** `https://en-radionube.com/c/:slug`
- **Estado de participante:** `https://en-radionube.com/estado/:token`
- **URL auxiliar de Cloudflare Workers:** https://recomendador.altomarketing.workers.dev

> Verificado con HTTPS activo, HTTP `200` en `/` y `/admin`, sin errores de consola ni de red.

## Infraestructura en Cloudflare
- **Worker:** `recomendador`
- **Base de datos D1:** `recomendador-db` (binding `DB`)
- **Bucket R2:** `recomendador-media` (binding `MEDIA`)
- **Repositorio GitHub:** https://github.com/altomarketing/recomendador (rama `main`)

## Funcionalidades implementadas
- **Mensaje de éxito desbloqueable (`campaigns.success_message`)**: editable en el Admin con links para retirar el premio. En `/estado/:token` se muestra blureado/vacío hasta alcanzar la meta (el servidor no envía el contenido real hasta cumplir `referrals_count >= referral_goal`).
- **Solo personas nuevas entre campañas (`campaigns.only_new_referrals`)**: activado por defecto. Si alguien ya participó en una campaña anterior, puede anotarse en la nueva para participar, pero `referral_counted = 0` (no suma punto al referente) y aparece claramente indicado tanto al invitado como en la lista del referente.
- **FOMO y Prueba Social (`0003_fomo_social_proof.sql`)**: contador regresivo en vivo en `/c/:slug` y `/r/:codigo`, badge dinámico *"🔥 Ya participan X personas"* configurable (`social_proof_min`, por defecto `10`, `0` = oculto) y texto personalizable de beneficio para el invitado (`invitee_benefit`).
- **Confirmación de email vía Mailgun al desbloquear el premio (`0004_email_verification.sql`, `v1.5.0`)**: configurable por campaña (`require_email_verification`). El usuario entra al instante a recomendar sin fricción; al alcanzar la meta debe validar su email vía `POST /api/send-verification` → `/confirmar/:token` (con opción de corregir email) para revelar el Mensaje de éxito. Secrets solo en Cloudflare (`MAILGUN_API_KEY`, `MAILGUN_DOMAIN`, `MAILGUN_FROM`). Incluye botón **Probar Mailgun** en `/admin`.
- **Métricas virales en `/admin`**: tasa de conversión clic → registro (%), Factor viral (`K`) y profundidad de cadena (**Nivel 1** vs. **Nivel 2+**), tanto en cada tarjeta de campaña como en el encabezado de Participantes.
- **Compartir sin fricción en `/estado/:token`**: 4 variantes de mensaje elegibles en un clic (*Recomendado*, *Cercano*, *Corto*, *Para grupos*) + **Código QR descargable** en PNG y SVG (`/r/:codigo/qr.svg`, generado en Cloudflare Workers con `uqr` sin APIs externas).
- **Tabla de participantes ordenable en `/admin`**: clic en **Participante**, **Clics** o **Referidos** para ordenar ascendente/descendente (`↓` / `↑`).
- **Envío automático de leads a N8N (`src/lib/webhook.ts`)**: cada registro nuevo en `POST /api/register` dispara en segundo plano (`executionCtx.waitUntil`) un `POST` a `https://n8n.altomarketing.com.ar/webhook/precalificador` (timeout 25s, sin bloquear ni afectar la UI).
  - Payload: `{ name, phone, email, utm_source: "Web-recomendador", utm_campaign: "Recomendador" }` (omite `etapaBot` para solo validar WISECP, crear/enriquecer LEAD en Twenty CRM y suscribir a Lista 2 de Listmonk sin disparar WhatsApp ni oportunidad).
  - Normalización de `phone`: el formulario de registro incluye un selector de código de país (preseleccionado automáticamente vía `request.cf.country` de Cloudflare) que envía el número completo en formato `+<código><número>` (agregando `9` móvil solo para Argentina `+54`); `formatPhoneForWebhook` respeta cualquier prefijo internacional sin forzar `+549`.
  - **Alertas de error por Telegram**: si el webhook falla (timeout, error de red o HTTP no-2xx), envía un aviso por Telegram con campaña, datos del contacto y detalle del error usando `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID`. Incluye botón **Probar Telegram** en `/admin` (`POST /api/admin/test-telegram`) para verificar la conexión en 1 clic.

## Flujo de despliegue
- **Local:** `npm run dev` (`http://localhost:8787`), credenciales de prueba en `.dev.vars` (ignorado por Git).
- **Verificación de tipos:** `npm run typecheck`
- **Migraciones D1 remotas:** `npm run db:migrate:remote`
- **Despliegue a producción:** `git push origin main` (Cloudflare Worker Builds) o `npm run deploy` (Wrangler CLI usando `.cloudflare.env`, ignorado por Git).
- **Secrets de producción:** configurados únicamente en Cloudflare Secrets (`ADMIN_USER`, `ADMIN_PASS`, `SESSION_SECRET`, `IP_HASH_SALT`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`), nunca en el repositorio.
  - Para configurar las alertas de Telegram en producción:
    ```bash
    npx wrangler secret put TELEGRAM_BOT_TOKEN
    npx wrangler secret put TELEGRAM_CHAT_ID
    ```
