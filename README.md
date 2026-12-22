# Recomendador

Aplicación liviana para crear campañas virales de recomendación con acortador propio, seguimiento de referidos confirmados, botones directos de WhatsApp / Email (`mailto:`) / redes sociales y panel de administrador, diseñada para desplegarse directamente desde GitHub en **Cloudflare Workers + D1 + R2**.

> 📖 **Documentación completa para usuarios y administradores:** [docs/COMO-FUNCIONA.md](docs/COMO-FUNCIONA.md)

## Características

- **Sin base de datos externa ni login de usuarios**: usa **Cloudflare D1** (SQLite serverless embebido en Cloudflare) para campañas, participantes, clics únicos y referidos, y **Cloudflare R2** para imágenes de portada.
- **Acortador propio con Open Graph dinámico (`/r/:codigo`)**: renderiza directamente la campaña con meta tags personalizados (`"Juan te recomienda: ..."` e imagen de portada) para que las vistas previas en WhatsApp, Facebook, X y Telegram se vean completas.
- **Flujo viral sin envíos desde el servidor**: al registrarse (nombre, email y WhatsApp), cada participante obtiene su enlace corto, **código QR descargable (PNG/SVG)** para Estados de WhatsApp / Stories, **4 variantes de mensaje en un clic** (*Recomendado*, *Cercano*, *Corto*, *Para grupos*) y botones para enviar desde su propio **WhatsApp**, **cliente de Email (`mailto:`)**, **Telegram**, **X**, **Facebook**, **Copiar link** o **Compartir nativo en celulares** (Web Share API).
- **Página personal de progreso (`/estado/:token`)**: cada participante puede consultar cuántos referidos confirmados lleva respecto a la meta (ej. `2 de 5`) o recuperar su enlace ingresando su email o WhatsApp.
- **FOMO y Prueba Social en la landing**: contador regresivo en vivo cuando la campaña tiene fecha límite, contador dinámico *"🔥 Ya participan X personas"* (con umbral mínimo configurable) y banner de doble incentivo personalizable para el invitado en `/r/:codigo`.
- **Mensaje de éxito con desbloqueo automático**: configurable por campaña (editor visual o HTML con enlaces para retirar el premio). Mientras el participante no alcance la meta, ve una tarjeta blureada y vacía (el servidor nunca envía los enlaces en el HTML antes de cumplir el objetivo); al alcanzar la meta, se desbloquea automáticamente.
- **Regla de "Solo personas nuevas" entre campañas**: configurable por campaña (activada por defecto). Si una persona ya participó en una campaña anterior, puede anotarse en la campaña nueva para participar y recomendar gente nueva, pero no vuelve a sumar punto al referente (y ambos ven un aviso transparente).
- **Confirmación de email con Mailgun al desbloquear el premio (opcional/recomendada)**: cero fricción al registrarse para que el usuario comparta por WhatsApp de inmediato; al alcanzar la meta, debe confirmar su correo vía Mailgun (`/confirmar/:token`, con opción de corregir email) para revelar el Mensaje de éxito y los enlaces de retiro.
- **Antifraude estricto**:
  - Solo cuentan como referidos los **registros confirmados** (no clics repetidos).
  - Email y WhatsApp únicos por campaña (y validación global de personas nuevas entre campañas).
  - Bloqueo de autorregistro desde el mismo navegador (cookie por campaña).
  - Control estricto por dirección IP hasheada por campaña (configurable por campaña en el admin).
  - Soporte integrado para **Cloudflare Turnstile** (CAPTCHA invisible gratuito).
- **Panel de administrador (`/admin`)**:
  - Acceso con usuario y contraseña configurados como variables/secrets en Cloudflare (`ADMIN_USER` y `ADMIN_PASS`).
  - Editor visual (WYSIWYG) + modo HTML puro para el contenido de la campaña y para el **Mensaje de éxito**, subida de portada a R2, plantilla de mensaje con variables (`{{nombre}}`, `{{link}}`, `{{titulo}}`, `{{meta}}`), fecha límite y estado activo/pausado.
  - Tabla de participantes ordenable por columnas (**Participante**, **Clics** y **Referidos**), con relación *quién invitó a quién*, indicador de referidos previos, botón para marcar premios entregados, link directo al WhatsApp del participante y **exportación a CSV**.

## Desarrollo local

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar las variables de ejemplo si aún no existe `.dev.vars`:
   ```bash
   cp .dev.vars.example .dev.vars
   ```
3. Aplicar la migración inicial de D1 en local:
   ```bash
   npm run db:migrate:local
   ```
4. Iniciar el servidor local con Wrangler:
   ```bash
   npm run dev
   ```
   - Sitio público: `http://localhost:8787`
   - Panel de administrador: `http://localhost:8787/admin` (por defecto `admin` / `admin123` en `.dev.vars`)

## Despliegue en Cloudflare desde GitHub

1. **Crear los recursos en Cloudflare** (una sola vez con Wrangler o desde el dashboard de Cloudflare):
   ```bash
   npx wrangler d1 create recomendador-db
   npx wrangler r2 bucket create recomendador-media
   ```
   Copiá el `database_id` que devuelve `d1 create` y reemplazá `REPLACE_WITH_YOUR_D1_DATABASE_ID` en `wrangler.jsonc`.

2. **Aplicar la migración en producción**:
   ```bash
   npm run db:migrate:remote
   ```

3. **Configurar los Secrets en Cloudflare** (desde el dashboard de Workers → Settings → Variables and Secrets, o con Wrangler):
   ```bash
   npx wrangler secret put ADMIN_USER
   npx wrangler secret put ADMIN_PASS
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put IP_HASH_SALT
   ```
   *(Opcional, recomendado para producción)* Para activar **Cloudflare Turnstile**:
   - Creá un widget en Cloudflare Dashboard → Turnstile.
   - Poné la `Site Key` en `TURNSTILE_SITE_KEY` dentro de `wrangler.jsonc` (o como variable en el dashboard).
   - Guardá la `Secret Key` con `npx wrangler secret put TURNSTILE_SECRET_KEY`.

4. **Conectar tu repositorio de GitHub en Cloudflare**:
   - Subí este proyecto a GitHub.
   - En Cloudflare Dashboard → **Workers & Pages** → **Create** → **Connect to Git**, seleccioná tu repo y usá el comando de deploy `npx wrangler deploy`.
   - Conectá tu dominio personalizado para que el acortador quede en `https://tudominio.com/r/codigo`.
