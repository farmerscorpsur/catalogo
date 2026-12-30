// Imitaciones para probar el panel sin internet: el login de Cloudflare Access y GitHub.
import crypto from 'node:crypto';
import { onRequest as puerta } from '../functions/panel/_middleware.js';
import { onRequestGet as estado } from '../functions/panel/api/estado.js';
import { onRequestPost as fotos } from '../functions/panel/api/fotos.js';
import { onRequestPost as publicar } from '../functions/panel/api/publicar.js';
import { onRequest as gestion } from '../functions/panel/api/gestion/[[ruta]].js';

export const EQUIPO = 'prueba.cloudflareaccess.com', AUD = 'a'.repeat(64);
export const ENV = { ACCESS_EQUIPO: EQUIPO, ACCESS_AUD: AUD, PANEL_USUARIOS: 'uno@example.com=Uno, dos@example.com=Dos', GITHUB_TOKEN: 'token-de-prueba' };

const par = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const buena = par(), ajena = par();
const u = (x) => Buffer.from(JSON.stringify(x)).toString('base64url');
export function credencial(cambios = {}, { falsa = false, alg = 'RS256' } = {}) {
  const ahora = Math.floor(Date.now() / 1000);
  const t = `${u({ alg, kid: 'k1' })}.${u({ iss: `https://${EQUIPO}`, aud: [AUD], email: 'uno@example.com', iat: ahora, nbf: ahora, exp: ahora + 3600, ...cambios })}`;
  return `${t}.${alg === 'none' ? '' : crypto.sign('sha256', Buffer.from(t), (falsa ? ajena : buena).privateKey).toString('base64url')}`;
}

export function repo({ alGuardar } = {}) {
  const r = { blobs: new Map(), archivos: new Map(), commits: [], choques: 0, caido: false };
  const real = globalThis.fetch;
  globalThis.fetch = async (url, op = {}) => {
    const dir = String(url);
    if (dir === `https://${EQUIPO}/cdn-cgi/access/certs`) return Response.json({ keys: [{ kid: 'k1', ...buena.publicKey.export({ format: 'jwk' }) }] });
    if (!dir.startsWith('https://api.github.com/')) return real(url, op);
    if (r.caido) return Response.json({}, { status: 503 });
    const ruta = decodeURIComponent(dir.split('/repos/farmerscorpsur/catalogo/')[1]), c = op.body && JSON.parse(op.body);
    if (ruta === 'git/blobs') { const sha = crypto.createHash('sha1').update(c.content).digest('hex'); r.blobs.set(sha, Buffer.from(c.content, 'base64')); return Response.json({ sha }); }
    if (ruta === 'git/trees/main:datos/cambios') return Response.json({ tree: [...r.archivos.keys()].filter((k) => k.startsWith('datos/cambios/')).map((k) => ({ path: k.slice(14) })) });
    if (ruta === 'git/ref/heads/main') return Response.json({ object: { sha: 'c' + r.commits.length } });
    if (ruta.startsWith('git/commits/')) return Response.json({ tree: { sha: 't' } });
    if (ruta === 'git/trees') { r.tree = c.tree; return c.tree.every((a) => a.content != null || r.blobs.has(a.sha)) ? Response.json({ sha: 'tn' }) : Response.json({}, { status: 422 }); }
    if (ruta === 'git/commits') { r.msg = c.message; return Response.json({ sha: 'cn' }); }
    if (ruta === 'git/refs/heads/main') {
      if (r.choques-- > 0) return Response.json({}, { status: 422 });
      for (const a of r.tree) r.archivos.set(a.path, a.content != null ? Buffer.from(a.content) : r.blobs.get(a.sha));
      r.commits.push(r.msg); await alGuardar?.(r.tree.map((a) => a.path), r); return Response.json({});
    }
    return Response.json({}, { status: 404 });
  };
  return r;
}

// Misma cadena que arma Cloudflare: puerta → acción o archivo.
const RUTAS = { 'GET /panel/api/estado': estado, 'POST /panel/api/fotos': fotos, 'POST /panel/api/publicar': publicar };
export function atender(request, env = ENV, archivo = async () => new Response('archivo del panel', { headers: { 'Access-Control-Allow-Origin': '*' } })) {
  const { pathname } = new URL(request.url), g = '/panel/api/gestion/';
  const data = {}, fn = pathname.startsWith(g) ? gestion : RUTAS[`${request.method} ${pathname}`];
  const ctx = { request, env, data, params: { ruta: pathname.slice(g.length).split('/').filter(Boolean) } };
  return puerta({ ...ctx, next: () => (fn ? fn(ctx) : archivo(request)) });
}
