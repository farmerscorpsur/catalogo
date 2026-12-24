// Comprueba que cada pedido al panel venga de Cloudflare Access (login con código por mail)
// y de una persona de la lista PANEL_USUARIOS. Si falta configurar algo, no entra nadie.
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const json = (s) => JSON.parse(new TextDecoder().decode(b64(s)));

let cache = { equipo: '', hasta: 0, claves: [] };
async function clavePublica(equipo, kid) {
  const buscar = () => (cache.equipo === equipo ? cache.claves.find((k) => k.kid === kid) : null);
  if (cache.equipo !== equipo || Date.now() > cache.hasta || !buscar()) {
    // un kid inventado no puede forzar una descarga por pedido
    if (cache.equipo === equipo && cache.pedido && Date.now() - cache.pedido < 60e3) return buscar();
    const r = await fetch(`https://${equipo}/cdn-cgi/access/certs`);
    if (!r.ok) throw new Error('certs');
    cache = { equipo, hasta: Date.now() + 36e5, pedido: Date.now(), claves: (await r.json()).keys || [] };
  }
  return buscar();
}

// "mail@x.com=Apodo, otro@y.com=Apodo2" → Map(mail → apodo)
export const usuarios = (txt) => new Map(String(txt || '').split(',').map((x) => x.split('=').map((y) => y.trim()))
  .filter(([mail, apodo]) => mail?.includes('@') && apodo).map(([mail, apodo]) => [mail.toLowerCase(), apodo.slice(0, 30)]));

// Devuelve el apodo de la persona, o null si no puede entrar.
export async function quienEs(request, env) {
  const equipo = String(env.ACCESS_EQUIPO || '').replace(/^https:\/\//, '').replace(/\/$/, '');
  const aud = String(env.ACCESS_AUD || '');
  const lista = usuarios(env.PANEL_USUARIOS);
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(equipo) || aud.length < 32 || !lista.size) return null;
  const partes = (request.headers.get('Cf-Access-Jwt-Assertion') || '').split('.');
  if (partes.length !== 3) return null;
  try {
    const cab = json(partes[0]), datos = json(partes[1]);
    if (cab.alg !== 'RS256') return null;
    const jwk = await clavePublica(equipo, cab.kid);
    if (!jwk) return null;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ['verify']);
    if (!await crypto.subtle.verify(alg, key, b64(partes[2]), new TextEncoder().encode(`${partes[0]}.${partes[1]}`))) return null;
    const ahora = Date.now() / 1000;
    if (datos.iss !== `https://${equipo}` || ![].concat(datos.aud).includes(aud)) return null;
    if (!(datos.exp > ahora) || (datos.nbf && datos.nbf > ahora + 60)) return null;
    return lista.get(String(datos.email || '').toLowerCase()) || null;
  } catch { return null; }
}
