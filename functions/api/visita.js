// Suma las visitas del catálogo (anónimas) para el panel. Nunca devuelve datos ni falla de cara a la web.
import { ensureSchema } from '../../compartido/gestion.mjs';
import { contar } from '../../compartido/web.mjs';
import { leerJson } from '../../compartido/cuerpo.mjs';

const nada = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return nada();
  if (/bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(request.headers.get('User-Agent') || 'bot')) return nada();
  try {
    const eventos = await leerJson(request, 4000);
    if (env.DB && Array.isArray(eventos)) { await ensureSchema(env.DB); await contar(env.DB, eventos); }
  } catch (e) { console.error(e); }
  return nada();
}
