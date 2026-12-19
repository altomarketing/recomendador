import { escapeHtml } from '../lib/utils';

export interface LayoutOptions {
  title: string;
  description?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogUrl?: string;
  headExtra?: string;
  body: string;
}

export function renderLayout(opts: LayoutOptions): string {
  const title = escapeHtml(opts.title);
  const desc = escapeHtml(opts.description || '');
  const ogTitle = escapeHtml(opts.ogTitle || opts.title);
  const ogDesc = escapeHtml(opts.ogDescription || opts.description || '');
  const ogImage = opts.ogImage ? escapeHtml(opts.ogImage) : '';
  const ogUrl = opts.ogUrl ? escapeHtml(opts.ogUrl) : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  ${desc ? `<meta name="description" content="${desc}" />` : ''}
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${ogTitle}" />
  ${ogDesc ? `<meta property="og:description" content="${ogDesc}" />` : ''}
  ${ogImage ? `<meta property="og:image" content="${ogImage}" />` : ''}
  ${ogUrl ? `<meta property="og:url" content="${ogUrl}" />` : ''}
  <meta name="twitter:card" content="${ogImage ? 'summary_large_image' : 'summary'}" />
  <meta name="twitter:title" content="${ogTitle}" />
  ${ogDesc ? `<meta name="twitter:description" content="${ogDesc}" />` : ''}
  ${ogImage ? `<meta name="twitter:image" content="${ogImage}" />` : ''}
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="/styles.css" />
  ${opts.headExtra || ''}
</head>
<body class="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
  ${opts.body}
</body>
</html>`;
}
