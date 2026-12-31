// Precio, disponibilidad y descripción al día de cada producto de /stock, leídos de su ficha pública en la tienda.
const TIENDA = 'https://supplyba.store/productos/', PORTADA = 'https://supplyba.store/';

const leerOferta = (o) => ({ precio: Number(o?.price ?? o?.lowPrice), agotado: !/InStock|LimitedAvailability|PreOrder/.test(o?.availability || 'InStock') });

export function leerFicha(html) {
  for (const [, t] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let p; try { p = [JSON.parse(t)].flat().find((o) => /^Product(Group)?$/.test(o?.['@type'])); } catch { continue; }
    // con talles, la tienda publica una oferta por variante: valen las que quedan, y `con` dice qué talles son
    if (p?.hasVariant) {
      const v = [p.hasVariant].flat().map((x) => ({ t: x.size, ...leerOferta([x.offers].flat()[0]) })).filter((x) => x.precio > 0), hay = v.filter((x) => !x.agotado);
      if (v.length) return { precio: Math.min(...(hay.length ? hay : v).map((x) => x.precio)), agotado: !hay.length, detalle: (p.description || '').trim(), con: hay.map((x) => x.t).filter(Boolean) };
      continue;
    }
    const o = p && leerOferta([p.offers].flat()[0]);
    if (o?.precio > 0) return { ...o, detalle: (p.description || '').trim() };
  }
  return null;
}

export async function onRequestGet({ request, env, waitUntil }) {
  const clave = new Request(new URL('/api/stock', request.url)), cache = caches.default;
  const guardado = await cache.match(clave); if (guardado) return guardado;
  const { items } = await (await env.ASSETS.fetch(new URL('/data/stock.json', request.url))).json();
  const vivo = {};
  await Promise.all(items.filter((d) => d.link?.startsWith(TIENDA)).map(async (d) => {
    try {
      const r = await fetch(d.link, { signal: AbortSignal.timeout(6000) });
      // un producto que se saca de la tienda da 404 o manda a la portada
      if (r.status === 404 || r.status === 410 || r.url === PORTADA) vivo[d.id] = { agotado: true };
      else if (r.ok) { const f = leerFicha(await r.text()); if (f) vivo[d.id] = f; }
    } catch { /* queda el dato guardado en stock.json */ }
  }));
  const res = Response.json(vivo, { headers: { 'Cache-Control': 'public, max-age=300' } });
  waitUntil(cache.put(clave, res.clone())); return res;
}
