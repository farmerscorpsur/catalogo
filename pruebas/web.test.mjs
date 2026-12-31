import test from 'node:test';
import assert from 'node:assert/strict';
import { repo, atender, credencial, ENV } from './falso.mjs';
import { base } from './base.mjs';
import { onRequestPost as visita } from '../functions/api/visita.js';
import { contar, hoyArgentina, leerWebs } from '../compartido/web.mjs';

const O = 'https://catalogo.supplyba.store', UA = 'Mozilla/5.0 (iPhone) Safari/604.1';
const avisar = (DB, eventos, cab = {}) => visita({ env: { DB }, request: new Request(`${O}/api/visita`, { method: 'POST', body: typeof eventos === 'string' ? eventos : JSON.stringify(eventos), headers: { Origin: O, 'User-Agent': UA, 'Content-Type': 'application/json', ...cab } }) });
const panel = (DB) => async (metodo, ruta, cuerpo, cred = credencial()) => {
  repo();
  const r = await atender(new Request(`${O}/panel/api/gestion/${ruta}`, { method: metodo, body: cuerpo && JSON.stringify(cuerpo),
    headers: { ...(cred ? { 'Cf-Access-Jwt-Assertion': cred } : {}), ...(metodo !== 'GET' ? { Origin: O, 'X-Panel': '1', 'Content-Type': 'application/json' } : {}) } }), { ...ENV, DB });
  return { estado: r.status, ...(await r.json()) };
};

test('las visitas del catálogo se suman por día y se ven solo con login', async () => {
  const db = base(), p = panel(db);
  for (let i = 0; i < 2; i++) assert.equal((await avisar(db, [['personas', ''], ['origen', 'Instagram'], ['producto', '  Buzo\n BAPE '], ['buscado', 'Campera']])).status, 204);
  const w = await p('GET', `webs?desde=${hoyArgentina()}&hasta=${hoyArgentina()}`);
  assert.deepEqual(w.dias.map((x) => [x.sitio, x.tipo, x.n]), [['catalogo', 'personas', 2]]);
  assert.deepEqual(w.listas.map((x) => [x.tipo, x.clave, x.n]).sort(), [['buscado', 'campera', 2], ['origen', 'Instagram', 2], ['producto', 'Buzo BAPE', 2]]);
  assert.equal((await p('GET', 'webs?desde=2020-01-01&hasta=2020-01-02')).dias.length, 0);
  assert.equal((await p('GET', 'webs', null, null)).estado, 403);
  assert.ok((await p('GET', 'export')).webs.length > 0);
});

test('descarta lo que viene de otro sitio, de bots o con datos raros, y no avisa', async () => {
  const db = base();
  await avisar(db, [['personas', '']], { Origin: 'https://malo.example' });
  await avisar(db, [['personas', '']], { 'User-Agent': 'Googlebot/2.1' });
  for (const malo of ['{', '{}', '[1,null,["x","y"],["producto",""],["cobrado",""]]', 'x'.repeat(5000)]) assert.equal((await avisar(db, malo)).status, 204);
  await avisar(db, [['origen', 'inventado']]);
  const w = await leerWebs(db);
  assert.deepEqual([w.dias.length, w.listas.map((x) => x.clave)], [0, ['Otros lugares']]);
});

test('un abuso no llena la base: hay tope por día y de nombres distintos', async () => {
  const db = base(), f = '2026-12-30';
  await avisar(db, []);
  await avisar(db, [['personas', '']]); // crea las tablas
  for (let i = 0; i < 20; i++) await contar(db, Array.from({ length: 15 }, (_, j) => ['producto', `p${i}-${j}`]), f);
  assert.equal((await db.prepare("SELECT COUNT(*) AS c FROM web_conteo WHERE fecha = ? AND tipo = 'producto'").bind(f).first()).c, 200);
  await contar(db, [['producto', 'p0-0']], f);
  assert.equal((await db.prepare("SELECT n FROM web_conteo WHERE fecha = ? AND clave = 'p0-0'").bind(f).first()).n, 2);
  await db.prepare("UPDATE web_conteo SET n = 10000 WHERE tipo = 'total' AND fecha = ?").bind(f).run();
  assert.equal(await contar(db, [['personas', '']], f), 0);
});

test('importar la tienda reemplaza esos días y no toca el catálogo', async () => {
  const db = base(), p = panel(db);
  await avisar(db, [['personas', '']]);
  const cuerpo = (n) => ({ desde: '2026-12-01', hasta: '2026-12-02', filas: [['2026-12-01', 'personas', '', n], ['2026-12-01', 'origen', 'Instagram', 3], ['2026-12-02', 'cobrado', '', 40668]] });
  assert.equal((await p('POST', 'importar-tienda', cuerpo(5))).ok, true);
  assert.equal((await p('POST', 'importar-tienda', cuerpo(6))).ok, true);
  const w = await p('GET', 'webs');
  assert.deepEqual(w.dias.map((x) => [x.sitio, x.tipo, x.n]), [['tienda', 'personas', 6], ['tienda', 'cobrado', 40668], ['catalogo', 'personas', 1]]);
  for (const malo of [{ ...cuerpo(1), filas: [] }, { ...cuerpo(1), desde: 'ayer' }, { ...cuerpo(1), filas: [['2026-11-30', 'personas', '', 1]] }, { ...cuerpo(1), filas: [['2026-12-01', 'otra', '', 1]] }, { ...cuerpo(1), filas: [['2026-12-01', 'personas', '', 1], ['2026-12-01', 'personas', '', 2]] }])
    assert.equal((await p('POST', 'importar-tienda', malo)).estado, 400);
});
