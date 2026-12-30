import test from 'node:test';
import assert from 'node:assert/strict';
import { repo, atender, credencial, ENV } from './falso.mjs';
import { base } from './base.mjs';

const O = 'https://catalogo.supplyba.store';
const cliente = (env) => async (metodo, ruta, cuerpo, { cred = credencial(), cab = {} } = {}) => {
  const r = await atender(new Request(`${O}/panel/api/gestion/${ruta}`, {
    method: metodo, body: cuerpo && JSON.stringify(cuerpo),
    headers: { ...(cred ? { 'Cf-Access-Jwt-Assertion': cred } : {}), ...(metodo !== 'GET' ? { Origin: O, 'X-Panel': '1', 'Content-Type': 'application/json' } : {}), ...cab },
  }), env);
  return { estado: r.status, ...(await r.json()) };
};
const nuevo = () => { repo(); return cliente({ ...ENV, DB: base() }); };

test('la gestión no se lee ni se escribe sin login, ni desde otro sitio', async () => {
  const p = nuevo();
  assert.equal((await p('GET', 'data', null, { cred: null })).estado, 403);
  assert.equal((await p('POST', 'ventas', { fecha: '2026-12-30' }, { cred: null })).estado, 403);
  assert.equal((await p('POST', 'ventas', { fecha: '2026-12-30' }, { cab: { Origin: 'https://malo.example' } })).estado, 403);
  assert.equal((await p('GET', 'data')).ventas.length, 0);
});

test('sin la base conectada avisa y el resto del panel sigue', async () => {
  repo();
  assert.match((await cliente(ENV)('GET', 'data')).error, /base de datos/);
  assert.equal((await atender(new Request(`${O}/panel/`, { headers: { 'Cf-Access-Jwt-Assertion': credencial() } }))).status, 200);
});

test('un encargo con seña queda con su saldo y a nombre de quien lo cargó', async () => {
  const p = nuevo();
  const e = { fecha: '2026-12-30', producto: 'Cartera', modalidad: 'Encargo', estado: 'Seña', precio_unit: 110000, sena: 55000, medio_pago: 'Transferencia', cliente: 'Clienta' };
  assert.equal((await p('POST', 'ventas', e)).ok, true);
  const d = await p('GET', 'data'), v = d.ventas[0];
  assert.deepEqual([v.precio_unit, v.sena, v.estado, v.modalidad, v.producto_id, v.creado_por], [110000, 55000, 'Seña', 'Encargo', null, 'Uno']);
  assert.deepEqual(d.socios, ['Uno', 'Dos']);
});

test('vender descuenta stock y borrar la venta lo devuelve', async () => {
  const p = nuevo();
  const { id } = await p('POST', 'productos', { nombre: 'Boxer', talle: 'M', stock: 2, precio: 38000 });
  const stock = async () => (await p('GET', 'data')).productos[0].stock;
  const v = await p('POST', 'ventas', { fecha: '2026-12-30', producto_id: id, producto: 'Boxer', precio_unit: 38000 });
  assert.equal(await stock(), 1);
  assert.equal((await p('DELETE', `ventas/${v.id}`)).ok, true);
  assert.equal(await stock(), 2);
});

test('rechaza datos inválidos y tablas que no existen', async () => {
  const p = nuevo();
  assert.equal((await p('POST', 'ventas', { producto: 'sin fecha' })).estado, 400);
  assert.equal((await p('POST', 'productos', { nombre: 'x', precio: 'mucho' })).estado, 400);
  assert.equal((await p('GET', 'config')).estado, 404);
  assert.equal((await p('POST', 'actividad', { a: 1 })).estado, 404);
});
