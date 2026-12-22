# Changelog

Todos los cambios relevantes de **Recomendador** se documentan en este archivo siguiendo [Semantic Versioning](https://semver.org/).

## [1.5.1] - 2026-12-22

### Cambiado
- **Formato del contador de prueba social en la landing (`/c/:slug` y `/r/:codigo`):** muestra el valor multiplicado por 10 (agregando un `0` al final).

## [1.5.0] - 2026-12-22

### Cambiado
- **Verificación de email sin fricción inicial (al momento de desbloquear el premio):**
  - Al registrarse, el participante accede **al instante** a su `/estado/:token` con su link corto, QR y botones de WhatsApp para empezar a recomendar de inmediato.
  - Al alcanzar la meta de referidos, si la campaña tiene activa la validación por email (`Mailgun`) y el correo aún no fue confirmado, el **Mensaje de éxito** sigue protegido en el servidor y se muestra una tarjeta para validar el email en un clic (`POST /api/send-verification`), con opción de **corregir el correo** antes de enviar el enlace `/confirmar/:token`.
  - Al hacer clic en `/confirmar/:token`, el email queda verificado y el premio se desbloquea automáticamente en `/estado/:token`.

## [1.4.2] - 2026-12-22

### Mejorado
- **Selector de código de país en WhatsApp (`/c/:slug` y `/r/:codigo`):**
  - Desplegable con los países de Latinoamérica, España, EE.UU. y opción *Otro (con +)*, preseleccionado automáticamente según el país del visitante detectado por Cloudflare (`request.cf.country`).
  - Combinación inteligente al enviar (quita ceros iniciales, evita duplicar el código de país si el usuario ya lo escribió y agrega el `9` móvil solo cuando el país elegido es Argentina `+54`).
  - Ajuste en `formatPhoneForWebhook` para no anteponer `+549` automáticamente sobre teléfonos de otros países.

## [1.4.1] - 2026-12-21

### Cambiado
- **Home pública más limpia (`/`):** se quitó el botón visible de **Admin** del encabezado y del estado vacío (el panel sigue accesible directamente en `/admin`).

## [1.4.0] - 2026-12-21

### Agregado
- **Confirmación de email vía Mailgun (`src/lib/mailgun.ts`, `0004_email_verification.sql`):**
  - Checkbox configurable por campaña (*Exigir confirmación de email*, activado por defecto).
  - Al registrarse, el participante recibe un correo transaccional con botón directo para confirmar su email (`/confirmar/:token`) y acceder a su `/estado/:token` (con botones de **Reenviar correo** y **Corregir email** en pantalla).
  - Los referidos solo suman `+1` y el webhook a N8N solo se dispara **después de confirmar el correo**, eliminando registros con emails ficticios.
  - Estado visual en `/estado/:token` (*⏳ Pendiente de confirmar email*) y en `/admin` (*⏳ Mail pendiente* + columna `EmailVerificado` en CSV).
  - Botón **Probar Mailgun** (`POST /api/admin/test-mailgun`) en el panel de administrador y alertas automáticas a Telegram si falla un envío.

## [1.3.3] - 2026-12-21

### Mejorado
- **Aviso de recomendación en `/estado/:token`:** texto ajustado para incentivar a compartir con muchas personas nuevas y así alcanzar el premio.

## [1.3.2] - 2026-12-21

### Mejorado
- **Mensajes de validación más claros al registrarse (`POST /api/register`):** textos mejorados para dirección IP duplicada (explicando la conexión a internet y el registro con datos propios) y WhatsApp ya registrado (indicando el botón inferior *"Ya me registré"*).

## [1.3.1] - 2026-12-21

### Mejorado
- **Contador regresivo protagonista de punta a punta:** rediseño del contador de vencimiento en `/c/:slug` y `/r/:codigo` como una barra llamativa a todo lo ancho justo debajo del banner de portada, con 4 bloques digitales grandes (`Días`, `Horas`, `Min`, `Seg`) en vivo.

## [1.3.0] - 2026-12-21

### Agregado
- **Webhook automático a N8N en segundo plano (`src/lib/webhook.ts`):** cada registro nuevo (`POST /api/register`) envía un `POST` asíncrono con `executionCtx.waitUntil` a `https://n8n.altomarketing.com.ar/webhook/precalificador` (`name`, `phone`, `email`, `utm_source: "Web-recomendador"`, `utm_campaign: "Recomendador"`, omitiendo `etapaBot`).
- **Normalización de teléfono para N8N:** limpia símbolos y normaliza números locales argentinos a formato `+549...` respetando códigos de país explícitos.
- **Alertas de error por Telegram:** ante timeout (25s), caída de red o respuesta HTTP no-2xx del webhook, envía notificación automática mediante `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` configurados en Cloudflare Secrets, con botón **Probar Telegram** en `/admin` (`POST /api/admin/test-telegram`).

## [1.2.0] - 2026-12-20

### Agregado
- **Métricas virales en `/admin`:** tasa de conversión clic → registro (%), Factor viral (`K`) y profundidad de cadena (**Nivel 1** vs. **Nivel 2+**) visibles en cada tarjeta de campaña y en la vista de Participantes.
- **Código QR descargable (`/r/:codigo/qr.svg`):** generación de QR del enlace corto directamente en Cloudflare Workers (`uqr`, sin APIs externas), con descarga en **PNG (600×600)** y **SVG** desde `/estado/:token` para Estados de WhatsApp o Stories.
- **4 variantes de mensaje en un clic** en `/estado/:token`: *Recomendado*, *Cercano*, *Corto* y *Para grupos*.
- **FOMO y Prueba Social en la landing (`/c/:slug` y `/r/:codigo`):**
  - Contador regresivo en vivo (`⏳ Termina en Xd XXh XXm XXs`) cuando la campaña tiene fecha límite.
  - Badge dinámico *"🔥 Ya participan X personas"* con umbral mínimo configurable en el Admin (`Prueba social desde`, por defecto `10`, `0` para ocultar).
  - Banner de doble incentivo personalizable en `/r/:codigo` (*Beneficio para el invitado*).
- **Automatización de Releases en GitHub:** workflow `.github/workflows/release.yml` que publica cada tag `v*` con sus notas de versión.

## [1.1.0] - 2026-12-19

### Agregado
- **Mensaje de éxito desbloqueable por campaña:** editor visual/HTML en `/admin` para agregar enlaces de retiro de premio. En `/estado/:token` se muestra blureado y vacío hasta alcanzar la meta (el servidor nunca envía el contenido real antes de cumplir `referrals_count >= referral_goal`).
- **Regla "Solo personas nuevas" entre campañas:** configurable por campaña (activada por defecto). Si alguien ya participó en una campaña anterior, puede anotarse igual en la nueva para participar, pero no suma punto al referente y ambos ven avisos transparentes.
- **Tabla de participantes ordenable en `/admin`:** clic en *Participante*, *Clics* o *Referidos* (`↓` / `↑`), indicador `Previo · no sumó` y columna `ReferidoContadoComoNuevo` en CSV.
- **Documentación pública:** guía completa en `docs/COMO-FUNCIONA.md`.

## [1.0.0] - 2026-12-19

### Agregado
- Versión inicial de **Recomendador** sobre Cloudflare Workers + D1 + R2 + Hono.
- Acortador propio `/r/:codigo` con Open Graph dinámico y conteo de clics únicos por IP.
- Panel personal `/estado/:token` con botones de WhatsApp, Email (`mailto:`), Telegram, X, Facebook y Web Share API.
- Panel de administrador `/admin` con sesión firmada HMAC-SHA256, editor WYSIWYG/HTML, subida de portadas a R2 y exportación CSV.
- Reglas antifraude: email/WhatsApp únicos por campaña, bloqueo de autorregistro por cookie, control estricto por IP hasheada y soporte para Cloudflare Turnstile.
