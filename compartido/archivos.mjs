// Archivos del panel. Viajan dentro del servidor (no en site/) para que ninguna dirección pública llegue a ellos.
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json' };

export function servir(request, archivos) {
  const { pathname } = new URL(request.url);
  if (pathname === '/panel') return new Response(null, { status: 308, headers: { Location: '/panel/' } });
  const pedido = pathname.slice('/panel/'.length) || 'index.html';
  const nombre = [pedido, `${pedido}.html`].find((n) => Object.hasOwn(archivos, n));
  if (!nombre) return new Response('No existe', { status: 404 });
  return new Response(request.method === 'HEAD' ? null : archivos[nombre], { headers: { 'Content-Type': MIME[nombre.split('.').pop()] } });
}
