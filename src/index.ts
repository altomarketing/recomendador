import { Hono } from 'hono';
import type { Env } from './types';
import { publicRoutes } from './routes/public';
import { apiPublic } from './routes/api-public';
import { apiAdmin } from './routes/api-admin';
import { isAdminAuthenticated } from './lib/auth';
import { renderAdminPage } from './views/admin';

const app = new Hono<{ Bindings: Env }>();

// Panel de administrador
app.get('/admin', async (c) => {
  const authed = await isAdminAuthenticated(c);
  return c.html(renderAdminPage(authed));
});

// Rutas API
app.route('/api', apiPublic);
app.route('/api/admin', apiAdmin);

// Rutas públicas (home, /c/:slug, /r/:code, /estado/:token, /media/*)
app.route('/', publicRoutes);

export default app;
