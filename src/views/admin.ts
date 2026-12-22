import { renderLayout } from './layout';

export function renderAdminPage(authenticated: boolean): string {
  const body = `
  <div id="admin-root" class="min-h-screen">
    <!-- LOGIN -->
    <div id="login-view" class="${authenticated ? 'hidden' : ''} flex min-h-screen items-center justify-center px-4">
      <div class="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        <div class="mb-6 text-center">
          <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-xl text-white">🚀</div>
          <h1 class="text-2xl font-extrabold text-slate-900">Panel de Administrador</h1>
          <p class="mt-1 text-sm text-slate-500">Ingresá tus credenciales de Cloudflare</p>
        </div>

        <form id="login-form" class="space-y-4">
          <div>
            <label class="block text-sm font-semibold text-slate-700">Usuario</label>
            <input id="login-user" type="text" required autocomplete="username" class="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
          </div>
          <div>
            <label class="block text-sm font-semibold text-slate-700">Contraseña</label>
            <input id="login-pass" type="password" required autocomplete="current-password" class="mt-1 block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
          </div>
          <div id="login-error" class="hidden rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200"></div>
          <button type="submit" class="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700 transition">
            Ingresar
          </button>
        </form>
      </div>
    </div>

    <!-- DASHBOARD -->
    <div id="app-view" class="${authenticated ? '' : 'hidden'}">
      <header class="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div class="flex items-center gap-3">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-base text-white">🚀</span>
            <div>
              <h1 class="text-base font-extrabold text-slate-900">Recomendador · Admin</h1>
              <p class="text-xs text-slate-500">Gestión de campañas, referidos y premios</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <a href="/" target="_blank" class="rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">Ver sitio ↗</a>
            <button id="btn-test-telegram" type="button" class="rounded-xl bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 ring-1 ring-inset ring-sky-200 hover:bg-sky-100 transition">
              Probar Telegram
            </button>
            <button id="btn-test-mailgun" type="button" class="rounded-xl bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-100 transition">
              Probar Mailgun
            </button>
            <button id="btn-new-campaign" class="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition">
              + Nueva campaña
            </button>
            <button id="btn-logout" class="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition">
              Salir
            </button>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-6xl px-4 py-8">
        <!-- VISTA LISTA DE CAMPAÑAS -->
        <section id="campaigns-section">
          <div id="kpi-grid" class="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4"></div>
          <div id="campaigns-list" class="space-y-4"></div>
        </section>

        <!-- VISTA PARTICIPANTES DE UNA CAMPAÑA -->
        <section id="participants-section" class="hidden">
          <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <button id="btn-back-campaigns" class="text-xs font-semibold text-indigo-600 hover:text-indigo-700">← Volver a campañas</button>
              <h2 id="part-campaign-title" class="mt-1 text-2xl font-extrabold text-slate-900"></h2>
              <p id="part-campaign-meta" class="text-xs text-slate-500"></p>
            </div>
            <div class="flex items-center gap-2">
              <a id="btn-export-csv" href="#" class="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition">
                ⬇ Exportar CSV
              </a>
              <button id="btn-refresh-participants" class="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
                Actualizar
              </button>
            </div>
          </div>

          <div id="part-viral-kpis" class="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4"></div>

          <div class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <input
              id="part-search"
              type="text"
              placeholder="Buscar por nombre, email, WhatsApp o referente..."
              class="w-full sm:w-80 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <div class="flex flex-wrap gap-1.5" id="part-filters">
              <button data-filter="all" class="filter-btn rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">Todos</button>
              <button data-filter="winners" class="filter-btn rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">Alcanzaron meta</button>
              <button data-filter="pending" class="filter-btn rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">Premio pendiente</button>
              <button data-filter="delivered" class="filter-btn rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">Premio entregado</button>
            </div>
          </div>

          <div class="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th class="px-4 py-3">
                    <button type="button" data-sort="name" class="sort-col inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Participante <span class="sort-ind">↕</span>
                    </button>
                  </th>
                  <th class="px-4 py-3">Invitado por</th>
                  <th class="px-4 py-3 text-center">
                    <button type="button" data-sort="clicks" class="sort-col inline-flex items-center gap-1 uppercase hover:text-slate-900">
                      Clics <span class="sort-ind">↕</span>
                    </button>
                  </th>
                  <th class="px-4 py-3 text-center">
                    <button type="button" data-sort="referrals_count" class="sort-col inline-flex items-center gap-1 uppercase text-indigo-600 hover:text-indigo-700">
                      Referidos <span class="sort-ind">↓</span>
                    </button>
                  </th>
                  <th class="px-4 py-3 text-center">Premio</th>
                  <th class="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody id="participants-tbody" class="divide-y divide-slate-100"></tbody>
            </table>
          </div>
        </section>

        <!-- VISTA EDITOR DE CAMPAÑA -->
        <section id="editor-section" class="hidden">
          <div class="mb-5 flex items-center justify-between">
            <div>
              <button id="btn-cancel-editor" class="text-xs font-semibold text-indigo-600 hover:text-indigo-700">← Volver a campañas</button>
              <h2 id="editor-heading" class="mt-1 text-2xl font-extrabold text-slate-900">Nueva campaña</h2>
            </div>
          </div>

          <form id="campaign-form" class="space-y-6 rounded-3xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200">
            <input type="hidden" id="camp-id" />

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label class="block text-sm font-semibold text-slate-700">Título de la campaña *</label>
                <input id="camp-title" type="text" required placeholder="Ej. Fiesta de Verano - Entrada Gratis" class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-sm font-semibold text-slate-700">URL (slug) *</label>
                <div class="mt-1 flex rounded-xl border border-slate-300 overflow-hidden focus-within:border-indigo-500">
                  <span class="bg-slate-50 px-3 py-2.5 text-xs font-mono text-slate-500 border-r border-slate-200">/c/</span>
                  <input id="camp-slug" type="text" required placeholder="fiesta-verano" class="flex-1 px-3 py-2.5 text-sm font-mono focus:outline-none" />
                </div>
              </div>
            </div>

            <div>
              <label class="block text-sm font-semibold text-slate-700">Subtítulo / Descripción corta (para vista previa de WhatsApp y redes)</label>
              <input id="camp-subtitle" type="text" placeholder="Recomendá a 3 amigos y ganá tu entrada gratis para la fiesta." class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none" />
            </div>

            <!-- Imagen de portada (R2 o URL) -->
            <div class="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <label class="block text-sm font-semibold text-slate-700">Imagen de portada (Open Graph + banner)</label>
              <div class="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
                <input id="camp-cover-url" type="text" placeholder="https://... o subí una imagen a R2" class="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
                <label class="cursor-pointer rounded-xl bg-slate-900 px-4 py-2 text-center text-xs font-bold text-white hover:bg-slate-800 transition shrink-0">
                  Subir imagen (R2)
                  <input id="camp-cover-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" />
                </label>
              </div>
              <div id="cover-preview-wrap" class="mt-3 hidden">
                <img id="cover-preview" src="" alt="Vista previa" class="h-36 rounded-xl object-cover ring-1 ring-slate-200" />
              </div>
            </div>

            <!-- Editor Visual + HTML Puro -->
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label class="block text-sm font-semibold text-slate-700">Contenido de la campaña (HTML) *</label>
                <div class="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                  <button type="button" id="mode-visual" class="rounded-md bg-white px-3 py-1 text-indigo-700 shadow-sm">Editor visual</button>
                  <button type="button" id="mode-html" class="rounded-md px-3 py-1 text-slate-600">HTML puro</button>
                </div>
              </div>

              <div id="visual-wrap" class="overflow-hidden rounded-2xl border border-slate-300 bg-white">
                <div class="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-2">
                  <button type="button" data-cmd="bold" class="rte-btn rounded px-2.5 py-1 text-xs font-bold hover:bg-slate-200">B</button>
                  <button type="button" data-cmd="italic" class="rte-btn rounded px-2.5 py-1 text-xs italic hover:bg-slate-200">I</button>
                  <button type="button" data-block="H2" class="rte-block rounded px-2.5 py-1 text-xs font-bold hover:bg-slate-200">H2</button>
                  <button type="button" data-block="H3" class="rte-block rounded px-2.5 py-1 text-xs font-semibold hover:bg-slate-200">H3</button>
                  <button type="button" data-cmd="insertUnorderedList" class="rte-btn rounded px-2.5 py-1 text-xs hover:bg-slate-200">• Lista</button>
                  <button type="button" id="rte-link" class="rounded px-2.5 py-1 text-xs hover:bg-slate-200">🔗 Link</button>
                </div>
                <div
                  id="wysiwyg"
                  contenteditable="true"
                  data-placeholder="Escribí acá la descripción de tu campaña..."
                  class="wysiwyg-editor campaign-html p-4 text-sm"
                ></div>
              </div>

              <textarea
                id="raw-html"
                rows="10"
                class="hidden mt-1 block w-full rounded-2xl border border-slate-300 bg-slate-900 p-4 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none"
                placeholder="<h2>¡Se viene la fiesta!</h2><p>Recomendá a 3 amigos...</p>"
              ></textarea>
            </div>

            <!-- Plantilla de mensaje -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label class="block text-sm font-semibold text-slate-700">Asunto para Email (mailto)</label>
                <input id="camp-share-subject" type="text" placeholder="{{nombre}} te invita a la fiesta" class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-sm font-semibold text-slate-700">Plantilla de mensaje para WhatsApp / Email / Redes *</label>
                <textarea id="camp-share-message" rows="3" required placeholder="¡Hola! Soy {{nombre}} y te recomiendo esto. Anotate desde mi link: {{link}}" class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"></textarea>
                <p class="mt-1 text-xs text-slate-500">Variables disponibles: <code class="rounded bg-slate-100 px-1">{{nombre}}</code>, <code class="rounded bg-slate-100 px-1">{{link}}</code>, <code class="rounded bg-slate-100 px-1">{{titulo}}</code>, <code class="rounded bg-slate-100 px-1">{{meta}}</code></p>
              </div>
            </div>

            <!-- Mensaje de éxito (visible solo al alcanzar la meta) -->
            <div class="rounded-2xl bg-emerald-50/50 p-4 ring-1 ring-emerald-200/80">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div>
                  <label class="block text-sm font-bold text-slate-800">Mensaje de éxito (visible solo al alcanzar la meta)</label>
                  <p class="text-xs text-slate-500">Agregá acá los enlaces para retirar el premio. Mientras el cliente no llegue a la meta, verá esta tarjeta blureada y vacía.</p>
                </div>
                <div class="inline-flex rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-slate-200">
                  <button type="button" id="succ-mode-visual" class="rounded-md bg-emerald-600 px-3 py-1 text-white shadow-sm">Editor visual</button>
                  <button type="button" id="succ-mode-html" class="rounded-md px-3 py-1 text-slate-600">HTML puro</button>
                </div>
              </div>

              <div id="succ-visual-wrap" class="overflow-hidden rounded-xl border border-slate-300 bg-white">
                <div class="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 px-2.5 py-2">
                  <button type="button" data-cmd="bold" class="succ-rte-btn rounded px-2.5 py-1 text-xs font-bold hover:bg-slate-200">B</button>
                  <button type="button" data-cmd="italic" class="succ-rte-btn rounded px-2.5 py-1 text-xs italic hover:bg-slate-200">I</button>
                  <button type="button" data-cmd="insertUnorderedList" class="succ-rte-btn rounded px-2.5 py-1 text-xs hover:bg-slate-200">• Lista</button>
                  <button type="button" id="succ-rte-link" class="rounded px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">🔗 Link de retiro</button>
                </div>
                <div
                  id="succ-wysiwyg"
                  contenteditable="true"
                  data-placeholder="Ej. ¡Felicitaciones {{nombre}}! Retirá tu premio acá: https://..."
                  class="wysiwyg-editor campaign-html p-4 text-sm"
                  style="min-height: 120px;"
                ></div>
              </div>

              <textarea
                id="succ-raw-html"
                rows="6"
                class="hidden mt-1 block w-full rounded-xl border border-slate-300 bg-slate-900 p-4 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none"
                placeholder="<p>¡Felicitaciones {{nombre}}! Retirá tu premio acá: <a href='https://...'>Retirar premio</a></p>"
              ></textarea>
              <p class="mt-1.5 text-xs text-slate-500">Variables disponibles: <code class="rounded bg-white px-1 ring-1 ring-slate-200">{{nombre}}</code>, <code class="rounded bg-white px-1 ring-1 ring-slate-200">{{titulo}}</code>, <code class="rounded bg-white px-1 ring-1 ring-slate-200">{{meta}}</code></p>
            </div>

            <!-- Configuración -->
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label class="block text-sm font-semibold text-slate-700">Meta de referidos *</label>
                <input id="camp-goal" type="number" min="1" max="1000" value="3" required class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none" />
              </div>
              <div>
                <label class="block text-sm font-semibold text-slate-700">Estado</label>
                <select id="camp-status" class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none">
                  <option value="active">Activa</option>
                  <option value="paused">Pausada</option>
                </select>
              </div>
              <div>
                <label class="block text-sm font-semibold text-slate-700">Fecha límite (opcional)</label>
                <input id="camp-expires" type="datetime-local" class="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none" />
              </div>
            </div>

            <!-- FOMO y Prueba Social -->
            <div class="grid grid-cols-1 gap-4 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 sm:grid-cols-3">
              <div class="sm:col-span-2">
                <label class="block text-sm font-semibold text-slate-700">Beneficio para el invitado (banner en /r/:codigo)</label>
                <input
                  id="camp-invitee-benefit"
                  type="text"
                  maxlength="240"
                  placeholder="Ej. Anotate gratis ahora y participá por el Pase VIP + tu propio link."
                  class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <p class="mt-1 text-xs text-slate-500">Se muestra junto al nombre de quien invitó. Si lo dejás vacío, usa un texto por defecto.</p>
              </div>
              <div>
                <label class="block text-sm font-semibold text-slate-700">Prueba social desde</label>
                <input
                  id="camp-social-proof-min"
                  type="number"
                  min="0"
                  max="100000"
                  value="10"
                  class="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <p class="mt-1 text-xs text-slate-500">Muestra "🔥 Ya participan X" al llegar a este número (<code>0</code> = oculto).</p>
              </div>
            </div>

            <div class="space-y-2.5">
              <label class="flex items-center gap-2.5 text-sm text-slate-700">
                <input id="camp-require-verify" type="checkbox" checked class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span><strong>Exigir confirmación de email para retirar el premio (Mailgun):</strong> el participante recibe su link al instante, pero debe validar su correo al cumplir la meta para desbloquear el Mensaje de éxito</span>
              </label>

              <label class="flex items-center gap-2.5 text-sm text-slate-700">
                <input id="camp-only-new" type="checkbox" checked class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span><strong>Solo personas nuevas:</strong> solo suman punto los referidos que nunca hayan participado en campañas anteriores</span>
              </label>

              <label class="flex items-center gap-2.5 text-sm text-slate-700">
                <input id="camp-strict-ip" type="checkbox" checked class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span><strong>Control estricto por IP:</strong> rechazar más de un registro desde la misma dirección IP en esta campaña</span>
              </label>
            </div>

            <div id="editor-error" class="hidden rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700 ring-1 ring-rose-200"></div>

            <div class="flex items-center justify-end gap-3 pt-2">
              <button type="button" id="btn-cancel-editor-2" class="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200">
                Cancelar
              </button>
              <button type="submit" id="btn-save-campaign" class="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition">
                Guardar campaña
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  </div>

  <script>
    (function () {
      let campaigns = [];
      let currentCampaign = null;
      let participants = [];
      let currentFilter = 'all';
      let sortCol = 'referrals_count';
      let sortDir = 'desc';
      let editorMode = 'visual';
      let succEditorMode = 'visual';

      const loginView = document.getElementById('login-view');
      const appView = document.getElementById('app-view');
      const campaignsSection = document.getElementById('campaigns-section');
      const participantsSection = document.getElementById('participants-section');
      const editorSection = document.getElementById('editor-section');

      const wysiwyg = document.getElementById('wysiwyg');
      const rawHtml = document.getElementById('raw-html');
      const visualWrap = document.getElementById('visual-wrap');

      const succWysiwyg = document.getElementById('succ-wysiwyg');
      const succRawHtml = document.getElementById('succ-raw-html');
      const succVisualWrap = document.getElementById('succ-visual-wrap');

      function esc(s) {
        return String(s ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function showSection(name) {
        campaignsSection.classList.toggle('hidden', name !== 'campaigns');
        participantsSection.classList.toggle('hidden', name !== 'participants');
        editorSection.classList.toggle('hidden', name !== 'editor');
      }

      // LOGIN
      document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('login-error');
        errEl.classList.add('hidden');
        const username = document.getElementById('login-user').value.trim();
        const password = document.getElementById('login-pass').value;

        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || 'Error de acceso';
          errEl.classList.remove('hidden');
          return;
        }
        loginView.classList.add('hidden');
        appView.classList.remove('hidden');
        loadCampaigns();
      });

      document.getElementById('btn-logout').addEventListener('click', async () => {
        await fetch('/api/admin/logout', { method: 'POST' });
        appView.classList.add('hidden');
        loginView.classList.remove('hidden');
      });

      document.getElementById('btn-test-mailgun').addEventListener('click', async () => {
        const to = prompt('Ingresá tu email para recibir el correo de prueba de Mailgun:');
        if (!to || !to.trim()) return;
        const btn = document.getElementById('btn-test-mailgun');
        const prev = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Enviando...';
        try {
          const res = await fetch('/api/admin/test-mailgun', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ to: to.trim() }),
          });
          const data = await res.json();
          if (res.ok) {
            alert('✅ Correo de prueba enviado vía Mailgun a ' + to.trim());
          } else {
            alert('❌ Error Mailgun: ' + (data.error || 'No se pudo enviar'));
          }
        } catch {
          alert('❌ Error de conexión al probar Mailgun.');
        }
        btn.disabled = false;
        btn.textContent = prev;
      });

      // CAMPAIGNS LIST
      async function loadCampaigns() {
        showSection('campaigns');
        const res = await fetch('/api/admin/campaigns');
        if (res.status === 401) {
          appView.classList.add('hidden');
          loginView.classList.remove('hidden');
          return;
        }
        const data = await res.json();
        campaigns = data.campaigns || [];
        renderCampaigns();
      }

      function renderCampaigns() {
        const totals = campaigns.reduce(
          (acc, c) => {
            acc.participants += Number(c.participants_count || 0);
            acc.clicks += Number(c.total_clicks || 0);
            acc.winners += Number(c.winners_count || 0);
            return acc;
          },
          { participants: 0, clicks: 0, winners: 0 }
        );

        document.getElementById('kpi-grid').innerHTML = [
          { label: 'Campañas', val: campaigns.length },
          { label: 'Registrados', val: totals.participants },
          { label: 'Clics únicos', val: totals.clicks },
          { label: 'Metas cumplidas', val: totals.winners },
        ]
          .map(
            (k) => \`<div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">\${k.label}</p>
              <p class="mt-1 text-2xl font-extrabold text-slate-900">\${k.val}</p>
            </div>\`
          )
          .join('');

        const listEl = document.getElementById('campaigns-list');
        if (!campaigns.length) {
          listEl.innerHTML = \`<div class="rounded-3xl bg-white p-12 text-center shadow-sm ring-1 ring-slate-200">
            <p class="text-base font-bold text-slate-800">Todavía no creaste ninguna campaña</p>
            <p class="mt-1 text-sm text-slate-500">Hacé clic en "+ Nueva campaña" para crear tu primera campaña viral.</p>
          </div>\`;
          return;
        }

        listEl.innerHTML = campaigns
          .map((c) => {
            const publicUrl = window.location.origin + '/c/' + c.slug;
            const isActive = c.status === 'active';
            const totalClicks = Number(c.total_clicks || 0);
            const directCount = Number(c.direct_participants || 0);
            const validRefs = Number(c.valid_referred_registrations || 0);
            const level2Plus = Number(c.level2_plus_registrations || 0);
            const convRate = totalClicks > 0 ? ((validRefs / totalClicks) * 100).toFixed(1) : '0.0';
            const viralK = directCount > 0 ? (validRefs / directCount).toFixed(2) : '0.00';
            const kClass = Number(viralK) >= 1 ? 'text-emerald-700' : Number(viralK) >= 0.5 ? 'text-indigo-700' : 'text-slate-700';

            return \`<div class="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="rounded-full px-2.5 py-0.5 text-xs font-bold \${isActive ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-100 text-slate-600'}">
                      \${isActive ? 'Activa' : 'Pausada'}
                    </span>
                    <span class="text-xs text-slate-400">Meta: \${c.referral_goal} referidos</span>
                    \${c.expires_at ? \`<span class="text-xs text-amber-600">· Vence \${new Date(c.expires_at).toLocaleDateString('es-AR')}</span>\` : ''}
                  </div>
                  <h3 class="mt-1.5 text-lg font-extrabold text-slate-900">\${esc(c.title)}</h3>
                  <div class="mt-1 flex items-center gap-2 text-xs font-mono text-indigo-600">
                    <a href="\${esc(publicUrl)}" target="_blank" class="hover:underline">\${esc(publicUrl)} ↗</a>
                    <button type="button" data-copy="\${esc(publicUrl)}" class="copy-url-btn rounded bg-indigo-50 px-2 py-0.5 font-sans font-semibold text-indigo-700 hover:bg-indigo-100">Copiar</button>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <button type="button" data-id="\${c.id}" class="btn-view-parts rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700">
                    Participantes (\${c.participants_count || 0})
                  </button>
                  <button type="button" data-id="\${c.id}" class="btn-edit-camp rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                    Editar
                  </button>
                  <a href="/api/admin/campaigns/\${c.id}/export.csv" class="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                    CSV
                  </a>
                  <button type="button" data-id="\${c.id}" class="btn-del-camp rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100">
                    Eliminar
                  </button>
                </div>
              </div>

              <div class="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-4">
                <div><span class="text-slate-400">Registrados:</span> <strong class="text-slate-800">\${c.participants_count || 0}</strong></div>
                <div><span class="text-slate-400">Clics únicos:</span> <strong class="text-slate-800">\${totalClicks}</strong></div>
                <div><span class="text-slate-400">Metas cumplidas:</span> <strong class="text-emerald-700">\${c.winners_count || 0}</strong></div>
                <div><span class="text-slate-400">Premios entregados:</span> <strong class="text-slate-800">\${c.delivered_count || 0}</strong></div>
              </div>

              <div class="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                <span>Conversión clic → registro: <strong class="text-slate-900">\${convRate}%</strong></span>
                <span>Factor viral (K): <strong class="\${kClass}">\${viralK}</strong></span>
                <span>Cadena viral: <strong class="text-slate-900">Nivel 1: \${Math.max(0, Number(c.referred_registrations || 0) - level2Plus)}</strong> · <strong class="text-indigo-700">Nivel 2+: \${level2Plus}</strong></span>
              </div>
            </div>\`;
          })
          .join('');

        listEl.querySelectorAll('.copy-url-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await navigator.clipboard.writeText(btn.dataset.copy);
            btn.textContent = '¡Copiado!';
            setTimeout(() => (btn.textContent = 'Copiar'), 1500);
          });
        });

        listEl.querySelectorAll('.btn-view-parts').forEach((btn) => {
          btn.addEventListener('click', () => openParticipants(btn.dataset.id));
        });

        listEl.querySelectorAll('.btn-edit-camp').forEach((btn) => {
          btn.addEventListener('click', () => {
            const camp = campaigns.find((x) => x.id === btn.dataset.id);
            if (camp) openEditor(camp);
          });
        });

        listEl.querySelectorAll('.btn-del-camp').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('¿Eliminar esta campaña y todos sus participantes? Esta acción no se puede deshacer.')) return;
            await fetch('/api/admin/campaigns/' + btn.dataset.id, { method: 'DELETE' });
            loadCampaigns();
          });
        });
      }

      // PARTICIPANTS VIEW
      async function openParticipants(campaignId) {
        const res = await fetch('/api/admin/campaigns/' + campaignId + '/participants');
        const data = await res.json();
        currentCampaign = data.campaign;
        participants = data.participants || [];
        currentFilter = 'all';

        document.getElementById('part-campaign-title').textContent = currentCampaign.title;
        document.getElementById('part-campaign-meta').textContent =
          'Meta: ' + currentCampaign.referral_goal + ' referidos · Total registrados: ' + participants.length;
        document.getElementById('btn-export-csv').href = '/api/admin/campaigns/' + currentCampaign.id + '/export.csv';
        document.getElementById('part-search').value = '';

        const m = data.metrics || {};
        const kVal = Number(m.viral_k || 0);
        const kBadge = kVal >= 1 ? 'text-emerald-600' : kVal >= 0.5 ? 'text-indigo-600' : 'text-slate-900';
        document.getElementById('part-viral-kpis').innerHTML = [
          {
            label: 'Conversión clic → registro',
            val: (m.conversion_rate ?? 0) + '%',
            sub: (m.valid_referred || 0) + ' nuevos / ' + (m.total_clicks || 0) + ' clics',
            cls: 'text-slate-900',
          },
          {
            label: 'Factor viral (K)',
            val: kVal.toFixed(2),
            sub: (m.direct_participants || 0) + ' directos iniciales',
            cls: kBadge,
          },
          {
            label: 'Referidos Nivel 1',
            val: m.level1_count || 0,
            sub: 'Invitados por directos',
            cls: 'text-slate-900',
          },
          {
            label: 'Referidos Nivel 2+',
            val: m.level2_plus_count || 0,
            sub: 'Invitados por invitados',
            cls: 'text-indigo-600',
          },
        ]
          .map(
            (card) => \`<div class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">\${card.label}</p>
              <p class="mt-1 text-2xl font-extrabold \${card.cls}">\${card.val}</p>
              <p class="mt-0.5 text-xs text-slate-400">\${card.sub}</p>
            </div>\`
          )
          .join('');

        updateFilterButtons();
        renderParticipants();
        showSection('participants');
      }

      function updateFilterButtons() {
        document.querySelectorAll('.filter-btn').forEach((btn) => {
          const active = btn.dataset.filter === currentFilter;
          btn.className = active
            ? 'filter-btn rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white'
            : 'filter-btn rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200';
        });
      }

      function renderParticipants() {
        const q = document.getElementById('part-search').value.trim().toLowerCase();
        const goal = currentCampaign.referral_goal;

        const filtered = participants
          .filter((p) => {
            if (currentFilter === 'winners' && p.referrals_count < goal) return false;
            if (currentFilter === 'pending' && (p.referrals_count < goal || p.prize_delivered)) return false;
            if (currentFilter === 'delivered' && !p.prize_delivered) return false;
            if (q) {
              const hay = [p.name, p.email, p.whatsapp, p.short_code, p.referrer_name || ''].join(' ').toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          })
          .sort((a, b) => {
            const mult = sortDir === 'asc' ? 1 : -1;
            if (sortCol === 'name') return String(a.name || '').localeCompare(String(b.name || '')) * mult;
            if (sortCol === 'clicks') {
              return (Number(a.clicks_count) - Number(b.clicks_count)) * mult || (Number(b.referrals_count) - Number(a.referrals_count));
            }
            return (Number(a.referrals_count) - Number(b.referrals_count)) * mult || (Number(b.clicks_count) - Number(a.clicks_count));
          });

        const tbody = document.getElementById('participants-tbody');
        if (!filtered.length) {
          tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-10 text-center text-sm text-slate-400">No hay participantes para mostrar.</td></tr>';
          return;
        }

        tbody.innerHTML = filtered
          .map((p) => {
            const reached = p.referrals_count >= goal;
            const waDigits = String(p.whatsapp || '').replace(/\\D+/g, '');
            return \`<tr class="hover:bg-slate-50/70">
              <td class="px-4 py-3">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="font-bold text-slate-900">\${esc(p.name)}</span>
                  \${p.email_verified === 0 ? '<span class="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">⏳ Mail pendiente</span>' : ''}
                </div>
                <div class="text-xs text-slate-500">\${esc(p.email)}</div>
                <div class="text-xs text-slate-500">
                  <a href="https://wa.me/\${esc(waDigits)}" target="_blank" class="text-emerald-700 hover:underline">💬 \${esc(p.whatsapp)}</a>
                </div>
              </td>
              <td class="px-4 py-3 text-xs">
                \${
                  p.referrer_name
                    ? \`<span class="font-semibold text-slate-800">\${esc(p.referrer_name)}</span>
                       <div class="font-mono text-slate-400">/r/\${esc(p.referrer_short_code)}</div>
                       \${p.referral_counted === 0 ? '<span class="mt-0.5 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">Previo · no sumó</span>' : ''}\`
                    : '<span class="text-slate-400">Directo</span>'
                }
              </td>
              <td class="px-4 py-3 text-center font-semibold text-slate-700">\${p.clicks_count}</td>
              <td class="px-4 py-3 text-center">
                <span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold \${reached ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}">
                  \${p.referrals_count} / \${goal}
                </span>
              </td>
              <td class="px-4 py-3 text-center">
                <button
                  type="button"
                  data-id="\${p.id}"
                  data-delivered="\${p.prize_delivered ? '1' : '0'}"
                  class="btn-toggle-prize rounded-lg px-2.5 py-1 text-xs font-semibold transition \${p.prize_delivered ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}"
                >
                  \${p.prize_delivered ? 'Entregado ✓' : 'Marcar entregado'}
                </button>
              </td>
              <td class="px-4 py-3 text-right text-xs whitespace-nowrap">
                <a href="/estado/\${esc(p.status_token)}" target="_blank" class="mr-2 font-semibold text-indigo-600 hover:underline">Estado ↗</a>
                <button type="button" data-id="\${p.id}" class="btn-del-part font-semibold text-rose-600 hover:underline">Borrar</button>
              </td>
            </tr>\`;
          })
          .join('');

        tbody.querySelectorAll('.btn-toggle-prize').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const next = btn.dataset.delivered !== '1';
            await fetch('/api/admin/participants/' + btn.dataset.id + '/prize', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ delivered: next }),
            });
            openParticipants(currentCampaign.id);
          });
        });

        tbody.querySelectorAll('.btn-del-part').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (!confirm('¿Eliminar este participante? Si fue invitado por alguien, se descontará ese referido.')) return;
            await fetch('/api/admin/participants/' + btn.dataset.id, { method: 'DELETE' });
            openParticipants(currentCampaign.id);
          });
        });
      }

      document.getElementById('btn-back-campaigns').addEventListener('click', loadCampaigns);
      document.getElementById('btn-refresh-participants').addEventListener('click', () => {
        if (currentCampaign) openParticipants(currentCampaign.id);
      });
      document.getElementById('part-search').addEventListener('input', renderParticipants);
      document.querySelectorAll('.filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          currentFilter = btn.dataset.filter;
          updateFilterButtons();
          renderParticipants();
        });
      });

      function updateSortIndicators() {
        document.querySelectorAll('.sort-col').forEach((btn) => {
          const active = btn.dataset.sort === sortCol;
          btn.classList.toggle('text-indigo-600', active);
          const ind = btn.querySelector('.sort-ind');
          if (ind) ind.textContent = active ? (sortDir === 'desc' ? '↓' : '↑') : '↕';
        });
      }

      document.querySelectorAll('.sort-col').forEach((btn) => {
        btn.addEventListener('click', () => {
          const col = btn.dataset.sort;
          if (sortCol === col) {
            sortDir = sortDir === 'desc' ? 'asc' : 'desc';
          } else {
            sortCol = col;
            sortDir = col === 'name' ? 'asc' : 'desc';
          }
          updateSortIndicators();
          renderParticipants();
        });
      });

      function setSuccEditorMode(mode) {
        if (mode === succEditorMode) return;
        if (mode === 'html') {
          succRawHtml.value = succWysiwyg.innerHTML;
          succVisualWrap.classList.add('hidden');
          succRawHtml.classList.remove('hidden');
          document.getElementById('succ-mode-html').className = 'rounded-md bg-emerald-600 px-3 py-1 text-white shadow-sm';
          document.getElementById('succ-mode-visual').className = 'rounded-md px-3 py-1 text-slate-600';
        } else {
          succWysiwyg.innerHTML = succRawHtml.value;
          succRawHtml.classList.add('hidden');
          succVisualWrap.classList.remove('hidden');
          document.getElementById('succ-mode-visual').className = 'rounded-md bg-emerald-600 px-3 py-1 text-white shadow-sm';
          document.getElementById('succ-mode-html').className = 'rounded-md px-3 py-1 text-slate-600';
        }
        succEditorMode = mode;
      }

      document.getElementById('succ-mode-visual').addEventListener('click', () => setSuccEditorMode('visual'));
      document.getElementById('succ-mode-html').addEventListener('click', () => setSuccEditorMode('html'));

      document.querySelectorAll('.succ-rte-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          succWysiwyg.focus();
          document.execCommand(btn.dataset.cmd, false);
        });
      });

      document.getElementById('succ-rte-link').addEventListener('click', () => {
        const url = prompt('Ingresá la URL para retirar el premio (https://...)');
        if (url) {
          succWysiwyg.focus();
          document.execCommand('createLink', false, url);
        }
      });

      // EDITOR
      function setEditorMode(mode) {
        if (mode === editorMode) return;
        if (mode === 'html') {
          rawHtml.value = wysiwyg.innerHTML;
          visualWrap.classList.add('hidden');
          rawHtml.classList.remove('hidden');
          document.getElementById('mode-html').className = 'rounded-md bg-white px-3 py-1 text-indigo-700 shadow-sm';
          document.getElementById('mode-visual').className = 'rounded-md px-3 py-1 text-slate-600';
        } else {
          wysiwyg.innerHTML = rawHtml.value;
          rawHtml.classList.add('hidden');
          visualWrap.classList.remove('hidden');
          document.getElementById('mode-visual').className = 'rounded-md bg-white px-3 py-1 text-indigo-700 shadow-sm';
          document.getElementById('mode-html').className = 'rounded-md px-3 py-1 text-slate-600';
        }
        editorMode = mode;
      }

      document.getElementById('mode-visual').addEventListener('click', () => setEditorMode('visual'));
      document.getElementById('mode-html').addEventListener('click', () => setEditorMode('html'));

      document.querySelectorAll('.rte-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          wysiwyg.focus();
          document.execCommand(btn.dataset.cmd, false);
        });
      });

      document.querySelectorAll('.rte-block').forEach((btn) => {
        btn.addEventListener('click', () => {
          wysiwyg.focus();
          document.execCommand('formatBlock', false, btn.dataset.block);
        });
      });

      document.getElementById('rte-link').addEventListener('click', () => {
        const url = prompt('Ingresá la URL del enlace (https://...)');
        if (url) {
          wysiwyg.focus();
          document.execCommand('createLink', false, url);
        }
      });

      function updateCoverPreview(url) {
        const wrap = document.getElementById('cover-preview-wrap');
        const img = document.getElementById('cover-preview');
        if (url) {
          img.src = url;
          wrap.classList.remove('hidden');
        } else {
          wrap.classList.add('hidden');
        }
      }

      document.getElementById('camp-cover-url').addEventListener('input', (e) => {
        updateCoverPreview(e.target.value.trim());
      });

      document.getElementById('camp-cover-file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || 'Error al subir la imagen');
          return;
        }
        document.getElementById('camp-cover-url').value = data.url;
        updateCoverPreview(data.url);
      });

      document.getElementById('camp-title').addEventListener('input', (e) => {
        if (document.getElementById('camp-id').value) return;
        const slug = e.target.value
          .normalize('NFD')
          .replace(/[\\u0300-\\u036f]/g, '')
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        document.getElementById('camp-slug').value = slug;
      });

      function openEditor(camp) {
        document.getElementById('editor-error').classList.add('hidden');
        setEditorMode('visual');
        setSuccEditorMode('visual');

        if (camp) {
          document.getElementById('editor-heading').textContent = 'Editar campaña';
          document.getElementById('camp-id').value = camp.id;
          document.getElementById('camp-title').value = camp.title;
          document.getElementById('camp-slug').value = camp.slug;
          document.getElementById('camp-subtitle').value = camp.subtitle || '';
          document.getElementById('camp-cover-url').value = camp.cover_image_url || '';
          updateCoverPreview(camp.cover_image_url || '');
          wysiwyg.innerHTML = camp.html_content || '';
          rawHtml.value = camp.html_content || '';
          document.getElementById('camp-share-subject').value = camp.share_subject || '';
          document.getElementById('camp-share-message').value = camp.share_message || '';
          succWysiwyg.innerHTML = camp.success_message || '';
          succRawHtml.value = camp.success_message || '';
          document.getElementById('camp-goal').value = camp.referral_goal || 3;
          document.getElementById('camp-status').value = camp.status || 'active';
          document.getElementById('camp-expires').value = camp.expires_at ? camp.expires_at.slice(0, 16) : '';
          document.getElementById('camp-invitee-benefit').value = camp.invitee_benefit || '';
          document.getElementById('camp-social-proof-min').value = camp.social_proof_min ?? 10;
          document.getElementById('camp-require-verify').checked = camp.require_email_verification !== 0;
          document.getElementById('camp-only-new').checked = camp.only_new_referrals !== 0;
          document.getElementById('camp-strict-ip').checked = camp.strict_ip !== 0;
        } else {
          document.getElementById('editor-heading').textContent = 'Nueva campaña';
          document.getElementById('camp-id').value = '';
          document.getElementById('camp-title').value = '';
          document.getElementById('camp-slug').value = '';
          document.getElementById('camp-subtitle').value = '';
          document.getElementById('camp-cover-url').value = '';
          updateCoverPreview('');
          wysiwyg.innerHTML = '<h2>¡Sumate y recomendá!</h2><p>Contá acá de qué se trata la campaña y qué ganan las personas que recomienden a sus amigos.</p>';
          rawHtml.value = wysiwyg.innerHTML;
          document.getElementById('camp-share-subject').value = '{{nombre}} te recomienda: {{titulo}}';
          document.getElementById('camp-share-message').value = '¡Hola! Soy {{nombre}} y te recomiendo sumarte a {{titulo}}. Si todavía no participaste antes, anotate desde mi link: {{link}}';
          succWysiwyg.innerHTML = '<p><strong>¡Felicitaciones, {{nombre}}!</strong> Ya cumpliste la meta de {{meta}} personas nuevas confirmadas.</p><p>Retirá tu premio directamente desde este enlace: <a href="https://en-radionube.com" target="_blank">Retirar mi premio</a></p>';
          succRawHtml.value = succWysiwyg.innerHTML;
          document.getElementById('camp-goal').value = 5;
          document.getElementById('camp-status').value = 'active';
          document.getElementById('camp-expires').value = '';
          document.getElementById('camp-invitee-benefit').value = '';
          document.getElementById('camp-social-proof-min').value = 10;
          document.getElementById('camp-require-verify').checked = true;
          document.getElementById('camp-only-new').checked = true;
          document.getElementById('camp-strict-ip').checked = true;
        }
        showSection('editor');
      }

      document.getElementById('btn-new-campaign').addEventListener('click', () => openEditor(null));
      document.getElementById('btn-test-telegram').addEventListener('click', async () => {
        const btn = document.getElementById('btn-test-telegram');
        const original = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Enviando...';
        try {
          const res = await fetch('/api/admin/test-telegram', { method: 'POST' });
          const data = await res.json();
          if (res.ok && data.ok) {
            alert('✅ Mensaje de prueba enviado a tu Telegram.');
          } else {
            alert('❌ Error al enviar a Telegram: ' + (data.error || 'Error desconocido'));
          }
        } catch (err) {
          alert('❌ Error de red al probar Telegram.');
        } finally {
          btn.disabled = false;
          btn.textContent = original;
        }
      });
      document.getElementById('btn-cancel-editor').addEventListener('click', loadCampaigns);
      document.getElementById('btn-cancel-editor-2').addEventListener('click', loadCampaigns);

      document.getElementById('campaign-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errEl = document.getElementById('editor-error');
        errEl.classList.add('hidden');

        const htmlContent = editorMode === 'html' ? rawHtml.value : wysiwyg.innerHTML;
        const successMessage = succEditorMode === 'html' ? succRawHtml.value : succWysiwyg.innerHTML;
        const id = document.getElementById('camp-id').value;
        const expiresVal = document.getElementById('camp-expires').value;

        const payload = {
          title: document.getElementById('camp-title').value.trim(),
          slug: document.getElementById('camp-slug').value.trim(),
          subtitle: document.getElementById('camp-subtitle').value.trim(),
          cover_image_url: document.getElementById('camp-cover-url').value.trim(),
          html_content: htmlContent,
          share_subject: document.getElementById('camp-share-subject').value.trim(),
          share_message: document.getElementById('camp-share-message').value.trim(),
          success_message: successMessage,
          referral_goal: Number(document.getElementById('camp-goal').value) || 3,
          status: document.getElementById('camp-status').value,
          expires_at: expiresVal ? new Date(expiresVal).toISOString() : null,
          invitee_benefit: document.getElementById('camp-invitee-benefit').value.trim(),
          social_proof_min: Math.max(0, Number(document.getElementById('camp-social-proof-min').value) || 0),
          require_email_verification: document.getElementById('camp-require-verify').checked ? 1 : 0,
          only_new_referrals: document.getElementById('camp-only-new').checked ? 1 : 0,
          strict_ip: document.getElementById('camp-strict-ip').checked ? 1 : 0,
        };

        const url = id ? '/api/admin/campaigns/' + id : '/api/admin/campaigns';
        const method = id ? 'PUT' : 'POST';

        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          errEl.textContent = data.error || 'No se pudo guardar la campaña.';
          errEl.classList.remove('hidden');
          return;
        }
        loadCampaigns();
      });

      if (${authenticated ? 'true' : 'false'}) {
        loadCampaigns();
      }
    })();
  </script>`;

  return renderLayout({
    title: 'Admin · Recomendador',
    body,
  });
}
