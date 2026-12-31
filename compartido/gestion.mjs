// Datos de gestión (ventas, encargos, stock, caja, redes). Viven en la base privada D1, nunca en el repo.
// Columnas de redes sumadas después de crear la base: ensureSchema las agrega si faltan.
// `fuente`: día importado de las estadísticas de la red (Meta, TikTok); vacío si se cargó a mano.
// `desde`: la carga cubre de `desde` a `fecha` y solo cuenta en períodos que la contienen entera.
const NUEVAS_REDES = ['desde TEXT', 'alcance INTEGER', 'visitas INTEGER', 'interacciones INTEGER', 'compartidos INTEGER',
  'comentarios INTEGER', 'nuevos INTEGER', 'bajas INTEGER', 'fuente TEXT'];
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS ventas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL, negocio TEXT NOT NULL DEFAULT 'supply',
    producto_id INTEGER, producto TEXT, marca TEXT, categoria TEXT, talle TEXT,
    cantidad INTEGER NOT NULL DEFAULT 1,
    costo_unit REAL NOT NULL DEFAULT 0, precio_unit REAL NOT NULL DEFAULT 0,
    descuento REAL NOT NULL DEFAULT 0, envio_cobrado REAL NOT NULL DEFAULT 0,
    costo_envio REAL NOT NULL DEFAULT 0, comision REAL NOT NULL DEFAULT 0,
    medio_pago TEXT, canal TEXT, origen TEXT, modalidad TEXT, estado TEXT,
    sena REAL NOT NULL DEFAULT 0, nivel TEXT,
    cliente TEXT, contacto TEXT, zona TEXT, entrega TEXT, notas TEXT,
    creado_por TEXT, creado_en TEXT, editado_por TEXT, editado_en TEXT)`,
  `CREATE TABLE IF NOT EXISTS movimientos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL, negocio TEXT NOT NULL DEFAULT 'supply',
    tipo TEXT NOT NULL, monto REAL NOT NULL DEFAULT 0, monto_usd REAL,
    medio TEXT, socio TEXT, descripcion TEXT,
    creado_por TEXT, creado_en TEXT, editado_por TEXT, editado_en TEXT)`,
  `CREATE TABLE IF NOT EXISTS productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL, marca TEXT, categoria TEXT, talle TEXT, proveedor TEXT,
    costo REAL NOT NULL DEFAULT 0, precio REAL NOT NULL DEFAULT 0,
    stock INTEGER NOT NULL DEFAULT 0, peso_g INTEGER, ingreso TEXT, notas TEXT,
    creado_por TEXT, creado_en TEXT, editado_por TEXT, editado_en TEXT)`,
  `CREATE TABLE IF NOT EXISTS redes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fecha TEXT NOT NULL, cuenta TEXT NOT NULL,
    seguidores INTEGER, views INTEGER, likes INTEGER, publicaciones INTEGER,
    consultas INTEGER, clics_link INTEGER, notas TEXT,
    ${NUEVAS_REDES.join(', ')},
    creado_por TEXT, creado_en TEXT, editado_por TEXT, editado_en TEXT)`,
  `CREATE TABLE IF NOT EXISTS actividad (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cuando TEXT NOT NULL, usuario TEXT, accion TEXT, entidad TEXT, entidad_id INTEGER, resumen TEXT)`,
  `CREATE TABLE IF NOT EXISTS config (clave TEXT PRIMARY KEY, valor TEXT)`,
  `CREATE TABLE IF NOT EXISTS web_conteo (
    sitio TEXT NOT NULL, fecha TEXT NOT NULL, tipo TEXT NOT NULL, clave TEXT NOT NULL DEFAULT '', n REAL NOT NULL DEFAULT 0,
    PRIMARY KEY (sitio, fecha, tipo, clave)) WITHOUT ROWID`,
  `CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas(fecha)`,
  `CREATE INDEX IF NOT EXISTS idx_mov_fecha ON movimientos(fecha)`,
  `CREATE INDEX IF NOT EXISTS idx_redes_fecha ON redes(fecha)`,
];

let lista = null; // base que ya tiene las tablas creadas
export async function ensureSchema(db) {
  if (lista === db) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  const hay = new Set((await db.prepare('PRAGMA table_info(redes)').all()).results.map((c) => c.name));
  for (const c of NUEVAS_REDES) {
    if (hay.has(c.split(' ')[0])) continue;
    try { await db.prepare(`ALTER TABLE redes ADD COLUMN ${c}`).run(); }
    catch (e) { if (!/duplicate column/i.test(e.message)) throw e; } // otro pedido la agregó al mismo tiempo
  }
  lista = db;
}

// Campos que se pueden escribir desde la app, por tabla
export const FIELDS = {
  ventas: ['fecha', 'negocio', 'producto_id', 'producto', 'marca', 'categoria', 'talle', 'cantidad',
    'costo_unit', 'precio_unit', 'descuento', 'envio_cobrado', 'costo_envio', 'comision',
    'medio_pago', 'canal', 'origen', 'modalidad', 'estado', 'sena', 'nivel',
    'cliente', 'contacto', 'zona', 'entrega', 'notas'],
  movimientos: ['fecha', 'negocio', 'tipo', 'monto', 'monto_usd', 'medio', 'socio', 'descripcion'],
  productos: ['nombre', 'marca', 'categoria', 'talle', 'proveedor', 'costo', 'precio', 'stock', 'peso_g', 'ingreso', 'notas'],
  redes: ['fecha', 'cuenta', 'seguidores', 'views', 'likes', 'publicaciones', 'consultas', 'clics_link', 'notas',
    'desde', 'alcance', 'visitas', 'interacciones', 'compartidos', 'comentarios', 'nuevos', 'bajas'],
};

// Días de una cuenta bajados de su red. Volver a importar un tramo lo reemplaza, sin tocar lo cargado a mano.
export function importarRedes(db, cuenta, fuente, dias, user) {
  const filas = dias.map((d) => pick('redes', { ...d, cuenta, desde: null })), cuando = nowISO();
  const fechas = filas.map((f) => f.fecha).sort();
  const cols = ['fecha', 'cuenta', 'seguidores', 'views', 'likes', 'clics_link', 'alcance', 'visitas', 'interacciones', 'compartidos', 'comentarios', 'nuevos', 'bajas'];
  // Una sola consulta con json_each: el plan gratis de D1 corta a las 50 consultas por pedido
  return db.batch([
    db.prepare('DELETE FROM redes WHERE cuenta = ? AND fuente IS NOT NULL AND fecha BETWEEN ? AND ?').bind(cuenta, fechas[0], fechas.at(-1)),
    db.prepare(`INSERT INTO redes (${cols.join(',')}, fuente, creado_por, creado_en)
      SELECT ${cols.map((c) => `json_extract(value, '$.${c}')`).join(', ')}, ?, ?, ? FROM json_each(?)`).bind(fuente, user, cuando, JSON.stringify(filas)),
  ]);
}

export const nowISO = () => new Date().toISOString();

const NUMERIC = new Set(['producto_id', 'cantidad', 'costo_unit', 'precio_unit', 'descuento', 'envio_cobrado',
  'costo_envio', 'comision', 'sena', 'monto', 'monto_usd', 'costo', 'precio', 'stock', 'peso_g',
  'seguidores', 'views', 'likes', 'publicaciones', 'consultas', 'clics_link',
  'alcance', 'visitas', 'interacciones', 'compartidos', 'comentarios', 'nuevos', 'bajas']);
// Campos numéricos obligatorios en la base: si llegan vacíos, se guardan con este valor
const NOT_NULL_DEFAULT = { cantidad: 1, costo_unit: 0, precio_unit: 0, descuento: 0, envio_cobrado: 0, costo_envio: 0,
  comision: 0, sena: 0, monto: 0, costo: 0, precio: 0, stock: 0 };
const REQUIRED = { ventas: ['fecha'], movimientos: ['fecha', 'tipo'], productos: ['nombre'], redes: ['fecha', 'cuenta'] };
const ENUMS = {
  negocio: ['supply', 'argenreps'],
  tipo: ['capital_inicial', 'aporte', 'retiro', 'compra_stock', 'flete', 'impuestos', 'publicidad',
    'packaging', 'envios', 'herramientas', 'comisiones', 'otros'],
};

// Valida y limpia lo que llega del cliente. Tira error con mensaje claro si algo no cierra.
export function pick(table, body, partial = false) {
  const out = {};
  for (const f of FIELDS[table]) {
    if (body[f] === undefined) continue;
    let v = body[f];
    if (v === '' || v === null) { out[f] = f in NOT_NULL_DEFAULT ? NOT_NULL_DEFAULT[f] : null; continue; }
    if (NUMERIC.has(f)) {
      v = Number(v);
      if (!Number.isFinite(v) || Math.abs(v) > 1e12) throw new Error(`Valor inválido en ${f}`);
    } else {
      v = String(v).trim().slice(0, f === 'notas' || f === 'descripcion' ? 2000 : 200);
      if (f === 'fecha' || f === 'ingreso' || f === 'desde') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('Fecha inválida');
      }
      if (ENUMS[f] && !ENUMS[f].includes(v)) throw new Error(`Valor inválido en ${f}`);
    }
    out[f] = v;
  }
  if (!partial) for (const f of REQUIRED[table]) if (out[f] == null) throw new Error(`Falta ${f}`);
  return out;
}

export async function log(db, usuario, accion, entidad, id, resumen) {
  await db.prepare('INSERT INTO actividad (cuando, usuario, accion, entidad, entidad_id, resumen) VALUES (?,?,?,?,?,?)')
    .bind(nowISO(), usuario, accion, entidad, id, String(resumen || '').slice(0, 300)).run();
}
