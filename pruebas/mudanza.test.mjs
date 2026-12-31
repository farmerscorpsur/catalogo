import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const codigo = await fs.readFile(new URL('../site/mudanza.js', import.meta.url), 'utf8');
function abrir(url, referrer, guardado = {}, llegaAlNuevo = true) {
  const u = new URL(url), r = { ls: { ...guardado }, va: null, queda: null };
  const metodos = { getItem: (k) => (Object.hasOwn(r.ls, k) ? r.ls[k] : null), setItem: (k, v) => { r.ls[k] = v; } };
  const localStorage = new Proxy(r.ls, { get: (o, k) => metodos[k] ?? o[k] });
  const window = {};
  vm.runInNewContext(codigo, { window, localStorage, URL, Image: class { set src(x) { if (llegaAlNuevo) this.onload(); } }, document: { referrer }, history: { state: null, replaceState: (_, __, x) => { r.queda = x; } },
    location: { hostname: u.hostname, pathname: u.pathname, search: u.search, hash: u.hash, replace: (x) => { r.va = x; } } });
  return { ...r, window };
}
const V = 'https://catalogo.supplyba.store', N = 'https://supplyba.com.ar';

test('mudanza: pasa el carrito y el carnet, conserva la página y limpia el link', () => {
  const ida = abrir(`${V}/?utm_source=x#p=bape-1`, 'https://www.instagram.com/', { supplyba_cart_v1: '[{"id":"a ñ"}]', supplyba_socio_v1: '{"codigo":"X"}', supplyba_blue_v1: '1', otra: 'no' });
  assert.ok(ida.va.startsWith(`${N}/?utm_source=x#p=bape-1~sb=`));
  const llega = abrir(ida.va, `${V}/`, { supplyba_socio_v1: 'ya tenía' });
  assert.equal(llega.queda, '/?utm_source=x#p=bape-1');
  assert.deepEqual(llega.ls, { supplyba_cart_v1: '[{"id":"a ñ"}]', supplyba_socio_v1: 'ya tenía' });
  assert.equal(llega.window.sbDesde, 'www.instagram.com');
});

test('mudanza: un link armado por otro no carga datos, ni pasando por el dominio viejo', () => {
  const malo = '#~sb=' + encodeURIComponent(JSON.stringify({ datos: { supplyba_cart_v1: 'malo' } }));
  assert.deepEqual(abrir(`${N}/${malo}`, 'https://malo.example/').ls, {});
  assert.deepEqual(abrir(`${N}/${malo}`, '').ls, {});
  assert.deepEqual(abrir(abrir(`${V}/${malo}`, 'https://malo.example/').va, `${V}/`).ls, {});
  assert.equal(abrir(`${V}/`, '', {}, false).va, null, 'sin DNS nuevo se queda donde está');
  assert.equal(abrir('http://localhost:5195/#ver=todo', '').va, null);
  assert.equal(abrir('https://www.supplyba.com.ar/stock?a=1#b', '').va, `${N}/stock?a=1#b`);
});
