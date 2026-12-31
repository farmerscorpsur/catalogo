import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leerFicha } from '../functions/api/stock.js';

const site = new URL('../site/', import.meta.url), leer = (f) => JSON.parse(fs.readFileSync(new URL(f, site), 'utf8'));

test('stock.json: cada foto, modelo 3D y ficha del catálogo que nombra existe', () => {
  const ids = new Set(leer('data/products.json').products.map((p) => p.id)), esta = (f) => assert.ok(fs.existsSync(new URL(f, site)), `falta ${f}`);
  for (const d of leer('data/stock.json').items) {
    assert.ok(d.precio > 0 && d.fotos.length && d.link.startsWith('https://supplyba.store/productos/'), d.id);
    for (const f of d.fotos) { esta(f); if (f.includes('/f-')) esta(f.replace('.webp', '-s.webp')); }
    const { tex, forma } = d.modelo; if (tex) ['.bin', '-1k.webp', '-2k.webp', ...(['prenda', 'paquete'].includes(forma) ? ['-b-1k.webp', '-b-2k.webp'] : [])].forEach((x) => esta(`img/stock/${tex}${x}`));
    for (const id of d.catalogo || []) assert.ok(ids.has(id), `${d.id}: ${id} no está en el catálogo`);
  }
});

test('leerFicha: con variantes toma el precio y los talles que quedan', () => {
  const v = (size, price, a) => ({ '@type': 'Product', size, offers: { price, availability: `https://schema.org/${a}` } });
  const html = (...hasVariant) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'ProductGroup', description: 'x', hasVariant })}</script>`;
  assert.deepEqual(leerFicha(html(v('M', 100, 'OutOfStock'), v('L', 120, 'InStock'))), { precio: 120, agotado: false, detalle: 'x', con: ['L'] });
  assert.deepEqual(leerFicha(html(v('M', 100, 'OutOfStock'))), { precio: 100, agotado: true, detalle: 'x', con: [] });
});
