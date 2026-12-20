# Cómo funciona Recomendador

**Recomendador** es una aplicación open source para crear campañas virales de recomendación desplegada en **Cloudflare Workers + D1 + R2**, sin servidores externos ni envíos masivos de correos.

---

## 1. El flujo completo del usuario

1. **Acceso a la campaña (`/c/:slug` o `/r/:codigo`):**
   - Si el visitante llega directo (`/c/:slug`), ve la portada, la descripción de la campaña, la meta (ej. *"Meta: 5 personas nuevas"*), un **contador regresivo en vivo** (si la campaña tiene fecha límite), un indicador de **prueba social** (*"🔥 Ya participan X personas"*, visible al superar el umbral configurado) y el formulario de registro.
   - Si llega desde el enlace corto de un amigo (`/r/:codigo`), el sistema registra un **clic único por IP** (ignorando bots de vista previa) y muestra el banner personalizado de **doble incentivo** con el nombre de quien invitó y el beneficio para el invitado.
2. **Registro en 10 segundos:**
   - El participante ingresa su nombre, correo electrónico y WhatsApp.
   - El sistema genera automáticamente su **enlace corto personal** (`/r/:codigo`) y su **panel privado de progreso** (`/estado/:token`).
3. **Compartir desde sus propios canales:**
   - Desde `/estado/:token`, el participante tiene su enlace listo para copiar, un **código QR descargable en PNG o SVG** (`/r/:codigo/qr.svg`) ideal para Estados de WhatsApp o Instagram Stories, **4 variantes de mensaje en un clic** (*Recomendado*, *Cercano*, *Corto*, *Para grupos*) y botones directos para compartir desde su propio **WhatsApp**, **Email (`mailto:`)**, **Telegram**, **X**, **Facebook** o **Compartir nativo en celular**.
   - Cuando pega su link en WhatsApp o redes sociales, se genera automáticamente una **vista previa Open Graph** con la imagen de portada y el título personalizado (*"María te recomienda: ..."*).
4. **Desbloqueo automático del premio (Mensaje de éxito):**
   - Mientras el participante todavía no alcanzó la meta, ve una tarjeta **blureada y bloqueada** con candado indicando cuántas personas le faltan. Por seguridad, el servidor **no envía** el contenido real ni los enlaces de retiro en el HTML hasta que el objetivo esté cumplido.
   - Apenas se confirma el último referido necesario, la tarjeta se **desbloquea automáticamente** mostrando el **Mensaje de éxito** configurado por el administrador (por ejemplo, links directos para retirar el premio o descargar una credencial).

---

## 2. Regla de "Solo personas nuevas" entre campañas

Para evitar que en campañas mensuales sucesivas siempre se recomienden las mismas personas entre sí, cada campaña incluye la opción **Solo personas nuevas** (activada por defecto):

- **¿Quién suma punto?** Solo las personas cuyo email y WhatsApp **nunca estuvieron registrados** en campañas anteriores.
- **¿Qué pasa si un participante anterior entra por el link de un amigo?**
  - **Sí puede anotarse** en la nueva campaña y recibir su propio enlace para recomendar a personas nuevas.
  - **No le suma punto** a quien le compartió el enlace.
  - El invitado ve un aviso amigable explicándole la regla, y el referente ve en su lista el registro marcado como **`⚠️ Ya participó en otra campaña · no suma`** para total transparencia.

---

## 3. Reglas antifraude integradas

- **Solo cuentan registros confirmados:** abrir un link muchas veces no suma referidos (los clics se cuentan aparte como clics únicos por IP).
- **Email y WhatsApp únicos por campaña:** una misma persona no puede anotarse dos veces en la misma campaña.
- **Bloqueo de autorregistro:** cookie por campaña + comparación de IP/email/WhatsApp contra el referente.
- **Control estricto por IP (configurable por campaña):** impide múltiples registros desde la misma conexión.
- **Cloudflare Turnstile (opcional):** soporte integrado para verificación anti-bot invisible.

---

## 4. Panel de Administrador (`/admin`)

- **Gestión de campañas:** crear, editar, pausar o fijar fecha límite; subir portadas a Cloudflare R2; redactar el contenido HTML y el **Mensaje de éxito** con editor visual (WYSIWYG) o HTML puro.
- **Tabla de participantes:**
  - Buscador por nombre, email, WhatsApp o referente.
  - Filtros rápidos: *Todos*, *Alcanzaron meta*, *Premio pendiente*, *Premio entregado*.
  - **Ordenamiento por columnas** haciendo clic en *Participante*, *Clics* o *Referidos*.
  - Relación *quién invitó a quién* (incluyendo indicador cuando un referido ya existía de una campaña anterior).
  - Link directo al WhatsApp del participante, control de entrega de premios y **exportación completa a CSV**.
