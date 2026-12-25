import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { repo, atender, credencial, ENV } from './falso.mjs';
import { aplicar, validarOp, recontar, rutaProducto, TIPOS, RE_ID } from '../compartido/cambios.mjs';
import { servir } from '../compartido/archivos.mjs';
import { consolidar } from '../tools/consolidar.mjs';

const O = 'https://catalogo.supplyba.store';
const pedir = (ruta, { cred = credencial(), cuerpo, env, cab = {}, metodo } = {}) => atender(new Request(O + ruta, {
  method: metodo || (cuerpo ? 'POST' : 'GET'),
  headers: { ...(cred ? { 'Cf-Access-Jwt-Assertion': cred } : {}), ...(cuerpo ? { Origin: O, 'X-Panel': '1', 'Content-Type': 'application/json' } : {}), ...cab },
  body: cuerpo ? (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) : undefined,
}), env);
const clave = (n) => String(n).padStart(16, '0');
const ID = 'adidas-223-f11cd558';
const editar = (set, n) => ({ clave: clave(n), ops: [{ op: 'editar', id: ID, set }] });
const webp = (n = 300) => Buffer.concat([Buffer.from('RIFF\x10\0\0\0WEBPVP8 ', 'latin1'), Buffer.alloc(n)]).toString('base64');
const datos = async () => [JSON.parse(await fs.readFile('site/data/products.json', 'utf8')), JSON.parse(await fs.readFile('site/config.json', 'utf8'))];

test('sin login válido no entra nadie, ni a la página ni a los datos', async () => {
  repo();
  const malas = {
    'sin credencial': null, basura: 'a.b.c', 'firma falsa': credencial({}, { falsa: true }), 'sin firma': credencial({}, { alg: 'none' }),
    vencida: credencial({ exp: 1 }), 'de otra aplicación': credencial({ aud: ['b'.repeat(64)] }), 'de otro equipo': credencial({ iss: 'https://otro.cloudflareaccess.com' }),
    'mail que no está en la lista': credencial({ email: 'intruso@example.com' }), 'sin mail': credencial({ email: undefined }),
  };
  for (const [caso, cred] of Object.entries(malas)) for (const ruta of ['/panel/', '/panel/datos.json', '/panel/factura', '/panel/api/estado']) {
    assert.equal((await pedir(ruta, { cred })).status, 403, `${caso} en ${ruta}`);
  }
  for (const falta of ['ACCESS_EQUIPO', 'ACCESS_AUD', 'PANEL_USUARIOS']) assert.equal((await pedir('/panel/', { env: { ...ENV, [falta]: '' } })).status, 403, `sin ${falta}`);
  const ok = await pedir('/panel/');
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), null);
  assert.match(ok.headers.get('Cache-Control'), /no-store/);
  assert.match(ok.headers.get('Content-Security-Policy'), /script-src 'self';/);
});

test('los archivos del panel no están en la parte pública y solo se entregan los que existen', async () => {
  await assert.rejects(fs.access('site/panel'));
  const a = { 'index.html': 'inicio', 'factura.html': 'factura', 'datos.json': '{}' };
  const r = (p) => servir(new Request(O + p), a);
  assert.equal(await r('/panel/').text(), 'inicio');
  assert.equal(await r('/panel/factura').text(), 'factura');
  assert.equal(r('/panel/datos.json').headers.get('Content-Type'), 'application/json');
  assert.equal(r('/panel').headers.get('Location'), '/panel/');
  for (const p of ['/panel/nada', '/panel/constructor', '/panel/__proto__', '/panel/..%2fpackage.json', '/panel/api/nada']) assert.equal(r(p).status, 404, p);
});

test('otro sitio no puede mandar cambios en nombre de la persona', async () => {
  const r = repo();
  for (const cab of [{ Origin: 'https://malo.example' }, { 'X-Panel': '' }]) assert.equal((await pedir('/panel/api/publicar', { cuerpo: editar({ price: 90000 }, 1), cab })).status, 403);
  assert.equal((await pedir('/panel/api/publicar', { cuerpo: editar({ price: 90000 }, 1), cab: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal(r.commits.length, 0);
});

test('publica en un commit, no repite y reintenta si otro publicó en el medio', async () => {
  const r = repo(); r.choques = 1;
  const a = await (await pedir('/panel/api/publicar', { cuerpo: editar({ price: 90000 }, 2), cred: credencial({ email: 'DOS@example.com' }) })).json();
  const b = await (await pedir('/panel/api/publicar', { cuerpo: editar({ price: 90000 }, 2) })).json();
  assert.equal(a.id, b.id);
  assert.deepEqual(r.commits, ['panel: 1 cambio (Dos)']);
  const g = JSON.parse(r.archivos.get(`datos/cambios/${a.id}`));
  assert.equal(g.por, 'Dos');
  assert.ok(!JSON.stringify(g).includes('@'), 'el mail no se guarda en el repositorio');
  r.caido = true;
  assert.equal((await pedir('/panel/api/publicar', { cuerpo: editar({ price: 90000 }, 3) })).status, 502);
});

test('el servidor rechaza datos inválidos', async () => {
  const r = repo();
  const malos = [
    { price: 0 }, { price: -5 }, { price: 99 }, { price: 1e9 }, { price: 1500.5 }, { price: '85000' }, { price: null }, { name: '<script>alert(1)</script>' }, { name: '' }, { name: 'x'.repeat(500) },
    { tipo: 'Inventada' }, { talles: 'cualquiera' }, { talles: '46-36' }, { talles: 'XL-S' }, { oculto: 'si' }, { id: 'otro' }, { __proto__x: 1 }, {},
  ];
  for (const set of malos) assert.equal((await pedir('/panel/api/publicar', { cuerpo: editar(set, 4) })).status, 400, JSON.stringify(set));
  for (const ops of [[{ op: 'borrar' }], [null], [{ op: 'editar', id: '../../x', set: { price: 9000 } }], [{ op: 'contado', porcentaje: 80 }], [{ op: 'marca', slug: '../x', name: 'Hola' }], []]) {
    assert.equal((await pedir('/panel/api/publicar', { cuerpo: { clave: clave(5), ops } })).status, 400, JSON.stringify(ops));
  }
  assert.equal((await pedir('/panel/api/publicar', { cuerpo: '{roto' })).status, 400);
  assert.equal((await pedir('/panel/api/publicar', { cuerpo: { clave: clave(6), ops: [], x: 'y'.repeat(2e6) } })).status, 400);
  assert.equal(r.commits.length, 0);
});

test('nadie puede elegir en qué archivo se guarda una foto', async () => {
  const r = repo();
  const f = await (await pedir('/panel/api/fotos', { cuerpo: { chica: webp(), grande: webp(900) } })).json();
  const cuerpo = { clave: clave(7), ops: [{ op: 'editar', id: ID, set: { img: 'img/robado.webp', thumb: 'img/robado.webp', price: 90000 }, foto: { ...f, ext: 'webp' } }] };
  assert.equal((await pedir('/panel/api/publicar', { cuerpo })).status, 200);
  assert.ok([...r.archivos.keys()].every((k) => /^(datos\/cambios\/[\w-]+\.json|site\/img\/adidas-223-f11cd558-[0-9a-f]{8}(-s)?\.webp)$/.test(k)), [...r.archivos.keys()].join());
  cuerpo.clave = clave(8); cuerpo.ops[0].foto.ext = 'html';
  assert.equal((await pedir('/panel/api/publicar', { cuerpo })).status, 400);
});

test('solo se aceptan fotos de verdad y de tamaño razonable', async () => {
  const r = repo();
  const html = Buffer.from('<html><script>alert(1)</script></html>'.repeat(9)).toString('base64');
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'.repeat(9)).toString('base64');
  assert.equal((await pedir('/panel/api/fotos', { cuerpo: { chica: html, grande: html } })).status, 415);
  assert.equal((await pedir('/panel/api/fotos', { cuerpo: { chica: svg, grande: svg } })).status, 415);
  assert.equal((await pedir('/panel/api/fotos', { cuerpo: { chica: webp(300_000), grande: webp() } })).status, 413);
  assert.equal((await pedir('/panel/api/fotos', { cuerpo: { chica: webp(), grande: webp(3_000_000) } })).status, 413);
  assert.equal((await pedir('/panel/api/fotos', { cuerpo: { chica: webp() } })).status, 400);
  assert.equal(r.blobs.size, 0);
});

test('aplicar: editar, renombrar, ocultar, marca y productos nuevos', async () => {
  const [data, cfg] = await datos();
  const antes = data.products.find((p) => p.id === ID), ruta = rutaProducto(antes), total = data.products.length;
  const nuevo = (h) => ({ op: 'nuevo', producto: { id: `marca-nueva-x-${h}`, brandSlug: 'marca-nueva', name: 'Buzo Black', tipo: 'Buzos', talles: 'S-XL', price: 100000, img: 'img/a.webp', thumb: 'img/a-s.webp' } });
  const avisos = aplicar(data, cfg, [
    { archivo: '1', ops: [{ op: 'marca', slug: 'marca-nueva', name: 'Marca Nueva' }, nuevo('00000001'), { op: 'editar', id: ID, set: { name: 'Otro Nombre', price: 91000, oculto: true } }] },
    { archivo: '2', ops: [nuevo('00000002'), { op: 'contado', porcentaje: 15 }, { op: 'editar', id: 'no-existe-00000000', set: { price: 5000 } }] },
  ]);
  assert.equal(avisos.length, 1);
  const p = data.products.find((x) => x.id === ID);
  assert.deepEqual([p.name, p.price, p.oculto, p.rutasPrevias], ['Otro Nombre', 91000, true, [ruta]]);
  assert.deepEqual(data.products.filter((x) => x.brandSlug === 'marca-nueva').map((x) => x.num), [2, 1]);
  assert.equal(cfg.precios.contado.porcentaje, 15);
  recontar(data);
  assert.equal(data.products.length, total + 2);
  assert.equal(data.brands.find((b) => b.slug === 'marca-nueva').count, 2);
});

test('los datos actuales cumplen las reglas del panel', async () => {
  const [data] = await datos();
  assert.deepEqual(TIPOS, JSON.parse(await fs.readFile('tools/tipos.json', 'utf8')).orden);
  for (const p of data.products) {
    assert.match(p.id, RE_ID);
    validarOp({ op: 'editar', id: p.id, set: { name: p.name, price: p.price, tipo: p.tipo, talles: p.talles || '' } });
  }
});

test('consolidar guarda los cambios y borra los archivos', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'panel-')), site = path.join(dir, 'site'), cambios = path.join(dir, 'cambios');
  await fs.mkdir(path.join(site, 'data'), { recursive: true }); await fs.mkdir(cambios);
  await fs.copyFile('site/data/products.json', path.join(site, 'data/products.json')); await fs.copyFile('site/config.json', path.join(site, 'config.json'));
  await fs.writeFile(path.join(cambios, '2026-a.json'), JSON.stringify({ ops: [{ op: 'editar', id: ID, set: { price: 77000, oculto: true } }] }));
  assert.equal((await consolidar(site, cambios)).cambios, 1);
  const p = JSON.parse(await fs.readFile(path.join(site, 'data/products.json'), 'utf8')).products.find((x) => x.id === ID);
  assert.deepEqual([p.price, p.oculto], [77000, true]);
  assert.equal((await fs.readdir(cambios)).length, 0);
  await fs.rm(dir, { recursive: true });
});
