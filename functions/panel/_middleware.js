// Puerta del panel: corre antes que cualquier página, archivo o acción de /panel.
import { quienEs } from '../../compartido/acceso.mjs';

const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
  "img-src 'self' data: blob:; connect-src 'self' https://dolarapi.com; frame-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

function proteger(res) {
  const r = new Response(res.body, res);
  r.headers.set('Content-Security-Policy', CSP);
  r.headers.set('X-Frame-Options', 'DENY');
  r.headers.set('X-Content-Type-Options', 'nosniff');
  r.headers.set('Referrer-Policy', 'no-referrer');
  r.headers.set('Strict-Transport-Security', 'max-age=31536000');
  r.headers.set('X-Robots-Tag', 'noindex, nofollow');
  r.headers.set('Cache-Control', 'private, no-store');
  r.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  r.headers.delete('Access-Control-Allow-Origin');
  return r;
}
const error = (estado, msg) => proteger(Response.json({ error: msg }, { status: estado }));

export async function onRequest({ request, env, data, next }) {
  const apodo = await quienEs(request, env);
  if (!apodo) return error(403, 'No tenés permiso para entrar al panel.');
  data.apodo = apodo;

  // Solo la propia página del panel puede mandar cambios (evita que otro sitio los mande por vos).
  if (!['GET', 'HEAD'].includes(request.method)) {
    if (request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-Panel') !== '1') return error(403, 'Pedido rechazado.');
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return error(415, 'Formato no admitido.');
  }
  try { return proteger(await next()); }
  catch (e) {
    console.error(e);
    return error(500, 'Algo falló en el servidor. No se publicó nada; probá de nuevo.');
  }
}
