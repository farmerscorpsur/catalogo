// Reglas de los cambios que manda el panel. Las usan el servidor (functions/panel),
// al recibirlos, y tools/publicar.mjs, al aplicarlos sobre site/data/products.json.
// Un cambio es un archivo datos/cambios/<fecha>-<clave>.json con { v, por, fecha, ops: [...] }.

// Mismos nombres que "orden" en tools/tipos.json (lo controla pruebas/panel.test.mjs).
export const TIPOS = ['Remeras', 'Buzos', 'Camperas', 'Pantalones', 'Shorts', 'Zapatillas', 'Gorras', 'Beanies', 'Medias', 'Ropa interior', 'Conjuntos', 'Mochilas', 'Riñoneras/Bandoleras', 'Bolsos', 'Accesorios', 'Faldas', 'Otros'];
export const PRECIO_MIN = 1000;
export const PRECIO_MAX = 5_000_000;
export const MAX_OPS = 3000;
export const EXT_FOTO = ['webp', 'jpg'];

export const RE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{8}$/;
export const RE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RE_FOTO = /^img\/[a-z0-9-]+\.(?:webp|jpg)$/;
const RE_LOGO = /^logos\/[a-z0-9-]+\.(?:webp|jpg)$/;
const TALLE = 'XS|S|M|L|XL|2XL|3XL|4XL';
const RE_TALLES = new RegExp(`^(?:DEPENDE PROVEEDOR|\\d{2}-\\d{2}|(?:${TALLE})-(?:${TALLE}))$`);

export const slug = (s) =>
  String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const rutaProducto = (p) => `p/${slug(p.name).slice(0, 70).replace(/-+$/, '')}-${p.id.split('-').pop()}`;

export class ErrorDeCambio extends Error {}
const falla = (m) => { throw new ErrorDeCambio(m); };

function texto(v, campo, max) {
  if (typeof v !== 'string') falla(`${campo}: falta el texto.`);
  const s = v.replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > max) falla(`${campo}: tiene que tener entre 2 y ${max} caracteres.`);
  if (/[<>\p{C}]/u.test(s)) falla(`${campo}: no puede tener los signos < o >.`);
  if (!slug(s)) falla(`${campo}: tiene que tener letras o números.`);
  return s;
}
function precio(v) {
  if (!Number.isInteger(v) || v < PRECIO_MIN || v > PRECIO_MAX) {
    falla(`Precio: tiene que ser un número entero entre ${PRECIO_MIN} y ${PRECIO_MAX} pesos.`);
  }
  return v;
}
const tipo = (v) => (TIPOS.includes(v) ? v : falla('Categoría desconocida.'));
function talles(v) {
  if (v === '') return '';
  if (typeof v !== 'string' || !RE_TALLES.test(v)) falla('Talles: usá un rango como M-3XL o 36-46.');
  const n = v.match(/^(\d+)-(\d+)$/);
  if (n && +n[1] >= +n[2]) falla('Talles: el primero tiene que ser menor que el segundo.');
  const o = TALLE.split('|'), l = v.split('-');
  if (!n && l.length === 2 && o.indexOf(l[0]) > o.indexOf(l[1])) falla('Talles: el primero tiene que ser menor que el segundo.');
  return v;
}
const conFormato = (v, re, campo) => (typeof v === 'string' && v.length <= 160 && re.test(v) ? v : falla(`${campo}: formato inválido.`));

const CAMPOS = {
  name: (v) => texto(v, 'Nombre', 120),
  price: precio,
  tipo,
  talles,
  oculto: (v) => (typeof v === 'boolean' ? v : falla('Oculto: valor inválido.')),
  img: (v) => conFormato(v, RE_FOTO, 'Foto'),
  thumb: (v) => conFormato(v, RE_FOTO, 'Foto'),
};

// Devuelve una copia limpia de la operación (solo los campos conocidos) o tira ErrorDeCambio.
export function validarOp(op) {
  if (!op || typeof op !== 'object') falla('Cambio inválido.');
  switch (op.op) {
    case 'editar': {
      const set = {};
      for (const k of Object.keys(op.set || {})) {
        if (!Object.hasOwn(CAMPOS, k)) falla('Campo desconocido.');
        set[k] = CAMPOS[k](op.set[k]);
      }
      if (!Object.keys(set).length) falla('El cambio está vacío.');
      if (('img' in set) !== ('thumb' in set)) falla('Foto incompleta.');
      return { op: 'editar', id: conFormato(op.id, RE_ID, 'Producto'), set };
    }
    case 'nuevo': {
      const p = op.producto || {};
      return {
        op: 'nuevo',
        producto: {
          id: conFormato(p.id, RE_ID, 'Producto'), brandSlug: conFormato(p.brandSlug, RE_SLUG, 'Marca'),
          name: CAMPOS.name(p.name), tipo: tipo(p.tipo), talles: talles(p.talles ?? ''), price: precio(p.price),
          img: CAMPOS.img(p.img), thumb: CAMPOS.thumb(p.thumb),
        },
      };
    }
    case 'marca': {
      const name = texto(op.name, 'Marca', 40);
      const s = conFormato(op.slug, RE_SLUG, 'Marca');
      return { op: 'marca', slug: s, name, ...(op.logo != null ? { logo: conFormato(op.logo, RE_LOGO, 'Logo') } : {}) };
    }
    case 'contado': {
      const n = op.porcentaje;
      if (!Number.isInteger(n) || n < 0 || n > 50) falla('Descuento de contado: tiene que ser un entero entre 0 y 50.');
      return { op: 'contado', porcentaje: n };
    }
    default: return falla('Cambio desconocido.');
  }
}

export const ordenar = (products) => products.sort((a, b) =>
  a.brand.localeCompare(b.brand, 'es') || (b.num ?? -1) - (a.num ?? -1) || a.name.localeCompare(b.name, 'es'));

// Aplica los cambios, en orden, sobre data (products.json) y cfg (config.json).
// Lo que no se puede aplicar se saltea con aviso: un cambio malo no frena la publicación.
export function aplicar(data, cfg, cambios) {
  const avisos = [];
  const porId = new Map(data.products.map((p) => [p.id, p]));
  const marcas = new Map(data.brands.map((b) => [b.slug, b]));
  const ultimo = new Map();
  for (const p of data.products) ultimo.set(p.brandSlug, Math.max(ultimo.get(p.brandSlug) || 0, p.num || 0));

  for (const c of cambios) for (const cruda of Array.isArray(c.ops) ? c.ops : []) {
    try {
      const op = validarOp(cruda);
      if (op.op === 'editar') {
        const p = porId.get(op.id) || falla(`no existe el producto ${op.id}`);
        const antes = rutaProducto(p);
        Object.assign(p, op.set);
        if (!p.talles) delete p.talles;
        if (!p.oculto) delete p.oculto;
        const ahora = rutaProducto(p);
        if (ahora !== antes) p.rutasPrevias = [...new Set([...(p.rutasPrevias || []), antes])].filter((r) => r !== ahora);
      } else if (op.op === 'nuevo') {
        const n = op.producto;
        const m = marcas.get(n.brandSlug) || falla(`no existe la marca ${n.brandSlug}`);
        if (porId.has(n.id)) continue;
        const num = (ultimo.get(m.slug) || 0) + 1;
        ultimo.set(m.slug, num);
        const p = { id: n.id, brand: m.name, brandSlug: m.slug, category: n.tipo, tipo: n.tipo, num, name: n.name, thumb: n.thumb, img: n.img, price: n.price, ...(n.talles ? { talles: n.talles } : {}), origen: 'panel' };
        porId.set(p.id, p); data.products.push(p);
      } else if (op.op === 'marca') {
        const m = marcas.get(op.slug);
        if (m) { if (op.logo) m.logo = op.logo; continue; }
        const b = { name: op.name, slug: op.slug, count: 0, ...(op.logo ? { logo: op.logo } : {}) };
        marcas.set(b.slug, b); data.brands.push(b);
      } else if (op.op === 'contado') {
        cfg.precios.contado.porcentaje = op.porcentaje;
      }
    } catch (e) {
      if (!(e instanceof ErrorDeCambio)) throw e;
      avisos.push(`${c.archivo || '?'}: ${e.message}`);
    }
  }
  ordenar(data.products);
  data.brands.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return avisos;
}

// Cantidades por marca y categoría, y portada de cada categoría (el producto más nuevo).
export function recontar(data) {
  const n = new Map(), t = new Map();
  for (const p of data.products) {
    n.set(p.brandSlug, (n.get(p.brandSlug) || 0) + 1);
    const x = t.get(p.tipo) || { name: p.tipo, slug: slug(p.tipo), count: 0, cover: p.thumb, _n: p.num ?? -1 };
    x.count++;
    if ((p.num ?? -1) > x._n) { x.cover = p.thumb; x._n = p.num ?? -1; }
    t.set(p.tipo, x);
  }
  data.brands.forEach((b) => { b.count = n.get(b.slug) || 0; });
  data.tipos = [...t.values()].sort((a, b) => TIPOS.indexOf(a.name) - TIPOS.indexOf(b.name)).map(({ _n, ...x }) => x);
}
