// Ventas, encargos, stock y caja. La puerta (_middleware.js) ya comprobó quién es y de dónde viene el pedido.
import { FIELDS, pick, log, importarRedes, nowISO, ensureSchema } from '../../../../compartido/gestion.mjs';
import { importarTienda, leerWebs } from '../../../../compartido/web.mjs';
import { usuarios } from '../../../../compartido/acceso.mjs';
import { leerJson } from '../../../../compartido/cuerpo.mjs';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
const TABLES = Object.keys(FIELDS);
const CONFIG_KEYS = ['dolar', 'comisiones', 'cuentas', 'objetivo_mensual'];

function resumen(table, r) {
  const $ = (n) => '$' + Math.round(Number(n) || 0).toLocaleString('es-AR');
  if (table === 'ventas') return `${r.producto || r.nivel || 'Venta'} x${r.cantidad ?? 1} a ${$(r.precio_unit)}${r.cliente ? ' — ' + r.cliente : ''}`;
  if (table === 'movimientos') return `${r.tipo}: ${$(r.monto)}${r.descripcion ? ' — ' + r.descripcion : ''}`;
  if (table === 'productos') return `${r.nombre}${r.talle ? ' (' + r.talle + ')' : ''} stock ${r.stock ?? 0}`;
  if (table === 'redes') return `${r.cuenta}: ${r.seguidores ?? '-'} seguidores`;
  return '';
}

// Los de la lista más los que ya figuraban en movimientos cargados antes
const socios = (env, movs = []) => [...new Set([...usuarios(env.PANEL_USUARIOS).values(), ...movs.map((m) => m.socio).filter(Boolean)])];

async function adjustStock(db, productoId, delta) {
  if (!productoId || !delta) return;
  await db.prepare('UPDATE productos SET stock = stock + ? WHERE id = ?').bind(delta, productoId).run();
}

export async function onRequest({ request, env, data, params }) {
  const db = env.DB;
  if (!db) return json({ error: 'Falta conectar la base de datos (DB) en Cloudflare.' }, 500);
  const user = data.apodo;
  const [resource, idRaw] = [params.ruta || []].flat();
  const leer = async () => { const b = await leerJson(request, 100_000); if (!b || typeof b !== 'object') throw new SyntaxError(); return b; };
  const method = request.method;
  const id = idRaw ? Number(idRaw) : null;
  if (idRaw && !Number.isInteger(id)) return json({ error: 'ID inválido' }, 400);

  try {
    await ensureSchema(db);
    if (method === 'GET' && resource === 'me') {
      return json({ user, socios: socios(env) });
    }

    if (method === 'GET' && resource === 'version') {
      const r = await db.prepare('SELECT MAX(id) AS v FROM actividad').first();
      return json({ v: r?.v || 0 });
    }

    if (method === 'GET' && (resource === 'data' || resource === 'export')) {
      const [ventas, movimientos, productos, redes, actividad, config, ver] = await db.batch([
        db.prepare('SELECT * FROM ventas ORDER BY fecha DESC, id DESC'),
        db.prepare('SELECT * FROM movimientos ORDER BY fecha DESC, id DESC'),
        db.prepare('SELECT * FROM productos ORDER BY nombre COLLATE NOCASE'),
        db.prepare('SELECT * FROM redes ORDER BY fecha DESC, id DESC'),
        db.prepare(`SELECT * FROM actividad ORDER BY id DESC LIMIT ${resource === 'export' ? 100000 : 300}`),
        db.prepare('SELECT * FROM config'),
        db.prepare('SELECT MAX(id) AS v FROM actividad'),
      ]);
      const cfg = {};
      for (const row of config.results) { try { cfg[row.clave] = JSON.parse(row.valor); } catch { cfg[row.clave] = row.valor; } }
      const webs = resource === 'export' ? (await db.prepare('SELECT * FROM web_conteo ORDER BY fecha DESC, sitio, tipo, clave').all()).results : undefined;
      if (resource === 'export') await log(db, user, 'exportar', 'datos', null, 'Descargó backup completo');
      return json({
        user, socios: socios(env, movimientos.results), version: ver.results[0]?.v || 0, config: cfg,
        ventas: ventas.results, movimientos: movimientos.results, productos: productos.results,
        redes: redes.results, actividad: actividad.results, webs,
      });
    }

    if (resource === 'config' && method === 'PUT') {
      const body = await leer();
      const stmts = [];
      for (const k of CONFIG_KEYS) {
        if (body[k] === undefined) continue;
        const v = JSON.stringify(body[k]);
        if (v.length > 5000) return json({ error: 'Config demasiado grande' }, 400);
        stmts.push(db.prepare('INSERT INTO config (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor').bind(k, v));
      }
      if (stmts.length) await db.batch(stmts);
      await log(db, user, 'editar', 'ajustes', null, Object.keys(body).filter((k) => CONFIG_KEYS.includes(k)).join(', '));
      return json({ ok: true });
    }

    if (resource === 'importar-redes' && method === 'POST') {
      const { cuenta, fuente, dias } = await leer();
      if (!cuenta || !fuente || !Array.isArray(dias) || !dias.length || dias.length > 400) return json({ error: 'Importación inválida' }, 400);
      if (new Set(dias.map((d) => d?.fecha)).size !== dias.length) return json({ error: 'Importación inválida: hay fechas repetidas' }, 400);
      await importarRedes(db, String(cuenta), String(fuente), dias, user);
      await log(db, user, 'crear', 'redes', null, `${cuenta}: ${dias.length} días importados de ${fuente}`);
      return json({ ok: true, dias: dias.length });
    }

    if (method === 'GET' && resource === 'webs') {
      const q = new URL(request.url).searchParams;
      return json(await leerWebs(db, q.get('desde') || undefined, q.get('hasta') || undefined));
    }

    if (resource === 'importar-tienda' && method === 'POST') {
      const { desde, hasta, filas } = await leer();
      const n = await importarTienda(db, String(desde), String(hasta), filas);
      await log(db, user, 'crear', 'webs', null, `Tienda: estadísticas de Sucuchito del ${desde} al ${hasta}`);
      return json({ ok: true, filas: n });
    }

    if (!TABLES.includes(resource)) return json({ error: 'No encontrado' }, 404);
    const table = resource; // validado contra la lista blanca: seguro para usar en el SQL

    if (method === 'POST' && !id) {
      const row = pick(table, await leer());
      row.creado_por = user; row.creado_en = nowISO();
      const cols = Object.keys(row);
      const res = await db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
        .bind(...cols.map((c) => row[c])).run();
      const newId = res.meta.last_row_id;
      if (table === 'ventas') await adjustStock(db, row.producto_id, -(row.cantidad ?? 1));
      await log(db, user, 'crear', table, newId, resumen(table, row));
      return json({ ok: true, id: newId });
    }

    if (method === 'PUT' && id) {
      const old = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
      if (!old) return json({ error: 'No existe' }, 404);
      const row = pick(table, await leer(), true);
      row.editado_por = user; row.editado_en = nowISO();
      const cols = Object.keys(row);
      await db.prepare(`UPDATE ${table} SET ${cols.map((c) => c + ' = ?').join(', ')} WHERE id = ?`)
        .bind(...cols.map((c) => row[c]), id).run();
      if (table === 'ventas') {
        const merged = { ...old, ...row };
        await adjustStock(db, old.producto_id, old.cantidad ?? 1);
        await adjustStock(db, merged.producto_id, -(merged.cantidad ?? 1));
      }
      await log(db, user, 'editar', table, id, resumen(table, { ...old, ...row }));
      return json({ ok: true });
    }

    if (method === 'DELETE' && id) {
      const old = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
      if (!old) return json({ error: 'No existe' }, 404);
      await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
      if (table === 'ventas') await adjustStock(db, old.producto_id, old.cantidad ?? 1);
      // el registro borrado queda guardado en la actividad, para que nada desaparezca sin rastro
      await log(db, user, 'borrar', table, id, resumen(table, old) + ' | ' + JSON.stringify(old).slice(0, 150));
      return json({ ok: true });
    }

    return json({ error: 'Método no permitido' }, 405);
  } catch (e) {
    if (e instanceof SyntaxError) return json({ error: 'JSON inválido' }, 400);
    if (/inválid|Falta/.test(e.message)) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: 'Error interno' }, 500);
  }
}
