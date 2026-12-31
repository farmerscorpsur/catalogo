// Conteo diario de las dos webs, en la base privada. Son sumas por día: no se guarda ningún dato de quién visita.
//   catalogo: lo suma site/medicion.js a través de functions/api/visita.js
//   tienda:   se importa de las Estadísticas de Sucuchito
export const SITIOS = ['catalogo', 'tienda'];
export const ORIGENES = ['Link directo o WhatsApp', 'Instagram', 'Facebook', 'TikTok', 'Google', 'Otros buscadores', 'Nuestra otra web', 'Otros lugares'];
export const SUELTOS = ['personas', 'miraron', 'carrito', 'whatsapp', 'pedidos', 'pagados', 'cobrado', 'otra_web'];
export const CON_CLAVE = ['origen', 'producto', 'buscado', 'sin_resultado'];
const DEL_CATALOGO = ['personas', 'miraron', 'carrito', 'whatsapp', 'pedidos', 'otra_web', ...CON_CLAVE];
const TOPE_DIA = 10_000, TOPE_CLAVES = 200; // un abuso no puede gastar el cupo diario de la base que usa el panel

export const hoyArgentina = (ahora = Date.now()) => new Date(ahora - 3 * 36e5).toISOString().slice(0, 10);
const limpiar = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);

export async function contar(db, eventos, fecha = hoyArgentina()) {
  const validos = eventos.slice(0, 15).flatMap((e) => {
    if (!Array.isArray(e) || !DEL_CATALOGO.includes(e[0])) return [];
    if (SUELTOS.includes(e[0])) return [[e[0], '']];
    let clave = limpiar(e[1]);
    if (e[0] === 'origen' && !ORIGENES.includes(clave)) clave = 'Otros lugares';
    if (e[0] === 'buscado' || e[0] === 'sin_resultado') clave = clave.toLowerCase();
    return clave ? [[e[0], clave]] : [];
  });
  if (!validos.length) return 0;
  const total = await db.prepare("SELECT n FROM web_conteo WHERE sitio = 'catalogo' AND fecha = ? AND tipo = 'total' AND clave = ''").bind(fecha).first();
  if ((total?.n || 0) >= TOPE_DIA) return 0;
  const sumar = `INSERT INTO web_conteo (sitio, fecha, tipo, clave, n) SELECT 'catalogo', ?1, ?2, ?3, ?4
    WHERE ?3 = '' OR EXISTS (SELECT 1 FROM web_conteo WHERE sitio = 'catalogo' AND fecha = ?1 AND tipo = ?2 AND clave = ?3)
      OR (SELECT COUNT(*) FROM web_conteo WHERE sitio = 'catalogo' AND fecha = ?1 AND tipo = ?2) < ${TOPE_CLAVES}
    ON CONFLICT (sitio, fecha, tipo, clave) DO UPDATE SET n = n + excluded.n`;
  await db.batch([...validos.map(([t, c]) => db.prepare(sumar).bind(fecha, t, c, 1)), db.prepare(sumar).bind(fecha, 'total', '', validos.length)]);
  return validos.length;
}

// Reemplaza los días [desde, hasta] de la tienda. filas: [[fecha, tipo, clave, n], ...]
export async function importarTienda(db, desde, hasta, filas) {
  const dia = /^\d{4}-\d{2}-\d{2}$/;
  if (!dia.test(desde) || !dia.test(hasta) || desde > hasta || !Array.isArray(filas) || !filas.length || filas.length > 3000) throw new Error('Importación inválida');
  const vistas = new Set();
  const limpias = filas.map((f) => {
    const [fecha, tipo, c, n] = Array.isArray(f) ? f : [];
    const clave = CON_CLAVE.includes(tipo) ? limpiar(c) : '';
    if (!dia.test(fecha) || fecha < desde || fecha > hasta || !(SUELTOS.includes(tipo) || (CON_CLAVE.includes(tipo) && clave)) || !Number.isFinite(n) || n < 0) throw new Error('Importación inválida');
    const id = [fecha, tipo, clave].join('|');
    if (vistas.has(id)) throw new Error('Importación inválida: hay filas repetidas');
    vistas.add(id);
    return [fecha, tipo, clave, n];
  });
  await db.batch([
    db.prepare("DELETE FROM web_conteo WHERE sitio = 'tienda' AND fecha BETWEEN ? AND ?").bind(desde, hasta),
    db.prepare(`INSERT INTO web_conteo (sitio, fecha, tipo, clave, n)
      SELECT 'tienda', json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?)`).bind(JSON.stringify(limpias)),
  ]);
  return limpias.length;
}

// Lo sumado en un período: por día lo suelto, y los 15 más altos de cada lista.
export async function leerWebs(db, desde = '0000', hasta = '9999') {
  const [dias, listas, tramos] = await db.batch([
    db.prepare("SELECT sitio, fecha, tipo, n FROM web_conteo WHERE clave = '' AND tipo <> 'total' AND fecha BETWEEN ? AND ? ORDER BY fecha").bind(desde, hasta),
    db.prepare("SELECT sitio, tipo, clave, SUM(n) AS n FROM web_conteo WHERE clave <> '' AND fecha BETWEEN ? AND ? GROUP BY sitio, tipo, clave ORDER BY n DESC, clave").bind(desde, hasta),
    db.prepare("SELECT sitio, MIN(fecha) AS desde, MAX(fecha) AS hasta FROM web_conteo GROUP BY sitio"),
  ]);
  const puestos = {};
  return { dias: dias.results, tramos: tramos.results,
    listas: listas.results.filter((x) => { const k = x.sitio + x.tipo; puestos[k] = (puestos[k] || 0) + 1; return puestos[k] <= 15; }) };
}
