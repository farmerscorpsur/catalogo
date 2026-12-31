import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../functions/api/stock.js';

test('/api/stock: agotado si la ficha no existe o manda a la portada; otro desvío o una caída no tocan nada', async (t) => {
  const T = 'https://supplyba.store/productos/', ficha = '<script type="application/ld+json">{"@type":"Product","offers":{"price":"100","availability":"https://schema.org/InStock"}}</script>';
  const casos = { ok: [200, T + 'ok', ficha], no: [404, T + 'no', ''], sacado: [200, 'https://supplyba.store/', '<h1>Tienda</h1>'], mudado: [200, 'https://otra.example/', ''], caido: [500, T + 'caido', ''] };
  t.mock.method(globalThis, 'fetch', async (u) => { const [status, url, html] = casos[u.slice(T.length)]; return { status, url, ok: status === 200, text: async () => html }; });
  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  const items = Object.keys(casos).map((id) => ({ id, link: T + id }));
  const r = await onRequestGet({ request: new Request('https://supplyba.com.ar/api/stock'), env: { ASSETS: { fetch: async () => Response.json({ items }) } }, waitUntil: () => {} });
  assert.deepEqual(await r.json(), { ok: { precio: 100, agotado: false, detalle: '' }, no: { agotado: true }, sacado: { agotado: true } });
});
