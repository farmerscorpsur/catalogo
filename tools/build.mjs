#!/usr/bin/env node
// Uso:  node tools/build.mjs "<carpeta con las marcas>" [site]
// Recorre MARCA / (categorías...) / "(N) Nombre del producto.png", optimiza las
// fotos a webp y escribe site/data/products.json. Se puede correr las veces que
// quieras: lo que ya está procesado se saltea.

import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { computeColors } from './colors.mjs';
import { buildPages } from './pages.mjs';
import { assignColores } from './colores.mjs';
import { consolidar } from './consolidar.mjs';

const src = process.argv[2];
const out = path.resolve(process.argv[3] || 'site');
if (!src) {
  console.error('Falta la carpeta de origen.\n  node tools/build.mjs "./Catalogo"');
  process.exit(1);
}

const EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const THUMB = { w: 360, q: 74 }; // igual que tools/thumbs.mjs; el sitio la combina con la grande en srcset
const FULL = { w: 1400, q: 82 };
const CONCURRENCY = 6;

const slug = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// "RO Shoes (36-46)" -> "RO Shoes",  "Tops (DEPENDE PROVEEDOR)" -> "Tops"
const cleanFolder = (s) => s.replace(/\s*\([^)]*\)/g, '').trim();

// Normaliza el nombre del producto para mostrarlo: convierte los "_" de los
// archivos en separadores/espacios (colores, apóstrofes, talles, styles, etc.).
// Debe coincidir con la limpieza ya aplicada a site/data/products.json.
function cleanName(name) {
  let s = String(name || '').replace(/\s+/g, ' ').trim();
  s = s.replace(/\b_80_\b/g, "'80s");                                 // _80_ -> '80s
  s = s.replace(/(\d{2,3})_ Cotton/g, '$1% Cotton');                  // 100_ Cotton -> 100% Cotton
  s = s.replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1$2');                 // _ADIDAS_ -> ADIDAS
  s = s.replace(/P_NK\b/g, 'P*NK').replace(/P_nk\b/g, 'P*nk');        // Sp5der
  s = s.replace(/\bL_([A-Z])/g, "L'$1");                              // L_Art -> L'Art
  s = s.replace(/\bOl_/g, "Ol'");                                     // Big Ol_
  s = s.replace(/([A-Za-z])_s\b/g, "$1's");                           // Women_s -> Women's
  s = s.replace(/([A-Za-z])_([a-z])/g, "$1'$2");                      // L_oeil -> L'oeil, Can_t -> Can't
  s = s.replace(/(\d)_\s*Boot\b/g, '$1" Boot');                       // 6_ Boot -> 6" Boot
  s = s.replace(/\s_(\d{2})\b/g, " '$1");                            // _87 -> '87
  s = s.replace(/(\d)_(\d)/g, '$1/$2');                               // 50_50 -> 50/50
  s = s.replace(/\s_\s/g, ' ');                                       // Bag _ Wallet -> Bag Wallet
  s = s.replace(/_/g, ' ');                                           // colores: Pink_Green -> Pink Green
  return s.replace(/[ \t]+/g, ' ').trim();
}

// Clave estable para conservar datos curados (tipo/talles/precio/usd) entre builds,
// independiente del id (que incluye el tamaño del archivo): marca + numero + nombre.
const dataKey = (brandSlug, num, name) => `${brandSlug}:${num ?? 'x'}:${slug(name || '')}`;

// ---------- tipos (Remeras, Shorts, ...) ----------
const norm = (s) => slug(s).replace(/-/g, ' ');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tiposCfg = JSON.parse(await fs.readFile(new URL('./tipos.json', import.meta.url), 'utf8'));
const rules = tiposCfg.reglas.map((r) => ({
  nombre: r.nombre,
  res: r.palabras.map((w) => new RegExp(`(?: )${escRe(norm(w))}(?:s|es)?(?: )`)),
}));
function classify(category, name) {
  for (const text of [` ${norm(category)} `, ` ${norm(name)} `])
    for (const r of rules) if (r.res.some((re) => re.test(text))) return r.nombre;
  return 'Otros';
}

async function walk(dir, acc = []) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, acc);
    else if (EXT.has(path.extname(e.name).toLowerCase())) acc.push(p);
  }
  return acc;
}

// Precios opcionales: precios.csv con "marca,numero,precio" (una fila por producto, precio final)
// y precios-usd.csv con "marca,numero,usd" (USD); el precio en pesos se calcula en el sitio
// con la cotización del día y el redondeo de site/config.json.
async function loadPrices() {
  const prices = new Map();
  const usd = new Map();
  const readCsv = async (file, col) => {
    try {
      const txt = await fs.readFile(file, 'utf8');
      for (const line of txt.split(/\r?\n/).slice(1)) {
        const cells = line.split(/[;,]/).map((x) => x?.trim());
        if (!cells[0] || !cells[1] || !cells[col]) continue;
        prices.set(`${slug(cells[0])}:${cells[1]}`, Number(cells[col].replace(/[^\d.]/g, '')));
        usd.set(`${slug(cells[0])}:${cells[1]}`, Number(cells[col].replace(/[^\d.]/g, '')));
      }
    } catch {}
  };
  try {
    const txt = await fs.readFile('precios.csv', 'utf8');
    for (const line of txt.split(/\r?\n/).slice(1)) {
      const [brand, num, price] = line.split(/[;,]/).map((x) => x?.trim());
      if (brand && num && price) prices.set(`${slug(brand)}:${num}`, Number(price.replace(/[^\d.]/g, '')));
    }
  } catch {}
  try {
    const txt = await fs.readFile('precios-usd.csv', 'utf8');
    for (const line of txt.split(/\r?\n/).slice(1)) {
      const [brand, num, usdVal] = line.split(/[;,]/).map((x) => x?.trim());
      if (brand && num && usdVal) usd.set(`${slug(brand)}:${num}`, Number(usdVal.replace(/[^\d.]/g, '')));
    }
  } catch {}
  console.log(`Precios cargados: ${prices.size} (ARS) · ${usd.size} (USD)`);
  return { prices, usd };
}

async function exists(p) {
  try { await fs.access(p); return true; } catch { return false; }
}

async function main() {
  const root = path.resolve(src);
  const files = await walk(root);
  const { prices, usd } = await loadPrices();
  const co = await consolidar(out, path.resolve('datos', 'cambios'));
  if (co.cambios) console.log(`Cambios del panel incorporados: ${co.cambios}`);
  await fs.mkdir(path.join(out, 'img'), { recursive: true });
  await fs.mkdir(path.join(out, 'data'), { recursive: true });

  // Si ya existe products.json, conservamos la clasificación curada de cada producto,
  // los talles, el precio y el usd. La clave es estable (marca+numero+nombre), así
  // reemplazar o recortar las fotos no borra esos datos. Solo lo nuevo se clasifica con tools/tipos.json.
  const prevTipo = new Map();
  const prevTalles = new Map();
  const prevPrice = new Map();
  const prevUsd = new Map();
  const prevId = new Map();
  const prevLogos = new Map();
  try {
    const ex = JSON.parse(await fs.readFile(path.join(out, 'data', 'products.json'), 'utf8'));
    for (const b of ex.brands || []) prevLogos.set(b.slug, b);
    for (const p of ex.products || []) {
      prevId.set(p.id, p);
      const k = dataKey(p.brandSlug || slug(p.brand || ''), p.num, p.name);
      if (p.tipo) prevTipo.set(k, p.tipo);
      if (p.talles) prevTalles.set(k, p.talles);
      if (p.price != null) prevPrice.set(k, p.price);
      if (p.usd != null) prevUsd.set(k, p.usd);
    }
  } catch {}

  // curación extra desde tools/import.mjs: tipo/talles/precio por "marcaSlug:numero"
  let curaduria = new Map();
  try {
    const c = JSON.parse(await fs.readFile(new URL('./curaduria.json', import.meta.url), 'utf8'));
    curaduria = new Map(Object.entries(c.entries || {}));
  } catch {}

  const products = [];
  let skipped = 0;

  const jobs = files.flatMap((file) => {
    const rel = path.relative(root, file).split(path.sep);
    const base = path.basename(file, path.extname(file)).trim();
    if (!/[\p{L}\p{N}]/u.test(base)) { skipped++; return []; } // ej. "!!!.png"
    const brandRaw = rel.length > 1 ? rel[0] : 'Varios';
    const catParts = rel.slice(1, -1).map(cleanFolder).filter(Boolean);
    const m = base.match(/^\((\d+)\)\s*(.*)$/);
    const num = m ? Number(m[1]) : null;
    const name = cleanName(m ? m[2] : base) || base;
    return [{ file, rel: rel.join('/'), brandRaw, category: catParts.join(' / ') || 'General', num, name }];
  });

  let done = 0;
  async function run(job) {
    const stat = await fs.stat(job.file);
    const hash = crypto.createHash('sha1').update(job.rel + stat.size).digest('hex').slice(0, 8);
    const brandSlug = slug(job.brandRaw);
    const id = `${brandSlug}-${job.num ?? 'x'}-${hash}`;
    const key = dataKey(brandSlug, job.num, job.name);
    const cured = curaduria.get(`${brandSlug}:${job.num ?? 'x'}`) || {};
    const thumbRel = `img/${id}-s.webp`;
    const fullRel = `img/${id}.webp`;
    if (!(await exists(path.join(out, thumbRel)))) {
      const img = sharp(job.file, { failOn: 'none' }).rotate();
      await img.clone().resize({ width: THUMB.w, withoutEnlargement: true }).webp({ quality: THUMB.q }).toFile(path.join(out, thumbRel));
      await img.clone().resize({ width: FULL.w, withoutEnlargement: true }).webp({ quality: FULL.q }).toFile(path.join(out, fullRel));
    }
    const curPrice = job.num != null && cured.precio != null ? cured.precio : undefined;
    const prevP = prevId.get(id)?.price ?? prevPrice.get(key);
    const prevU = prevUsd.get(key);
    products.push({
      id, brand: job.brandRaw, brandSlug, category: job.category, tipo: prevTipo.get(key) || cured.tipo || classify(job.category, job.name), num: job.num, name: job.name,
      thumb: thumbRel, img: fullRel,
      ...(prevTalles.has(key) ? { talles: prevTalles.get(key) } : cured.talles ? { talles: cured.talles } : {}),
      ...(curPrice != null ? { price: curPrice } : prevP != null ? { price: prevP } : prices.has(`${brandSlug}:${job.num}`) ? { price: prices.get(`${brandSlug}:${job.num}`) } : {}),
      ...(prevU != null ? { usd: prevU } : usd.has(`${brandSlug}:${job.num}`) ? { usd: usd.get(`${brandSlug}:${job.num}`) } : {}),
    });
    if (++done % 50 === 0) console.log(`  ${done}/${jobs.length}`);
  }

  const queue = [...jobs];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const job = queue.shift();
      try { await run(job); } catch (e) { console.warn(`  ✗ ${job.rel}: ${e.message}`); }
    }
  }));

  // lo editado en el panel (nombre, categoría, foto, oculto...) manda sobre la carpeta de fotos,
  // y lo cargado en el panel no tiene foto en la carpeta: se conserva tal cual
  const enCarpeta = new Set(products.map((p) => p.id));
  products.forEach((p, i) => { if (prevId.has(p.id)) products[i] = { ...p, ...prevId.get(p.id), price: p.price }; });
  for (const p of prevId.values()) if (p.origen === 'panel' && !enCarpeta.has(p.id)) products.push(p);

  // orden: marca A-Z, dentro de cada marca los números más altos (más nuevos) primero
  products.sort((a, b) =>
    a.brand.localeCompare(b.brand, 'es') ||
    (b.num ?? -1) - (a.num ?? -1) ||
    a.name.localeCompare(b.name, 'es'));

  // marcas (+ logo si existe en site/logos/<slug>.png|svg|webp|jpg)
  const brandMap = new Map();
  for (const p of products) {
    const b = brandMap.get(p.brandSlug) || { name: p.brand, slug: p.brandSlug, count: 0 };
    b.count++; brandMap.set(p.brandSlug, b);
  }
  const missingLogos = [];
  for (const b of brandMap.values()) {
    for (const ext of ['svg', 'png', 'webp', 'jpg', 'jpeg']) {
      if (await exists(path.join(out, 'logos', `${b.slug}.${ext}`))) { b.logo = `logos/${b.slug}.${ext}`; break; }
    }
    if (!b.logo) missingLogos.push(b.slug);
  }
  // marcas creadas en el panel que todavía no tienen productos
  for (const [s, b] of prevLogos) if (!brandMap.has(s)) brandMap.set(s, { ...b, count: 0 });

  // tipos, en el orden de tipos.json; la portada es el producto más nuevo de cada tipo
  const tipoMap = new Map();
  for (const p of products) {
    const t = tipoMap.get(p.tipo) || { name: p.tipo, slug: slug(p.tipo), count: 0, cover: p.thumb, _n: p.num ?? -1 };
    t.count++;
    if ((p.num ?? -1) > t._n) { t.cover = p.thumb; t._n = p.num ?? -1; }
    tipoMap.set(p.tipo, t);
  }
  const rank = (n) => { const i = tiposCfg.orden.indexOf(n); return i < 0 ? 999 : i; };
  const tipos = [...tipoMap.values()].sort((a, b) => rank(a.name) - rank(b.name)).map(({ _n, ...t }) => t);

  // los productos sin precio no se publican: el sitio los oculta igual, así no viajan 20 filas de más
  await fs.writeFile(
    path.join(out, 'data', 'products.json'),
    JSON.stringify({ generated: new Date().toISOString(), brands: [...brandMap.values()], tipos, products: products.filter((p) => p.price != null || p.usd != null) }, null, 2) + '\n'
  );

  // color dominante por producto (lo usa la sección "Armá tu outfit")
  const col = await computeColors(out);
  console.log(`Colores: ${col.stored}/${col.total} (${col.computed} nuevos, ${col.failed} fallidos).`);

  // colores para el filtro (salen del nombre)
  const cl = await assignColores(out);
  console.log(`Colores del filtro: ${cl.total - cl.sin}/${cl.total} (${cl.sin} sin color en el nombre).`);

  // páginas estáticas por producto/marca/categoría + sitemap (SEO y vistas previas)
  const pg = await buildPages(out);
  console.log(`Páginas: ${pg.products} productos, ${pg.brands} marcas, ${pg.tipos} categorías + sitemap.xml`);

  // limpia miniaturas huérfanas de productos (siempre deja intacto lo demás,
  // p. ej. hero-*.jpg que no son webp/png)
  const keep = new Set(products.flatMap((p) => [path.basename(p.thumb), path.basename(p.img)]));
  for (const f of await fs.readdir(path.join(out, 'img'))) {
    if (keep.has(f)) continue;
    if (!/\.(webp|png)$/i.test(f)) continue;            // no toca jpg/svg/etc
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)+(-s)?\.(webp|png)$/i.test(f)) continue; // solo ids de producto
    await fs.rm(path.join(out, 'img', f), { force: true });
  }

  console.log(`\nListo: ${products.length} productos en ${brandMap.size} marcas${skipped ? ` (${skipped} archivos ignorados)` : ''}.`);
  console.log('\nPor tipo: ' + tipos.map((t) => `${t.name} ${t.count}`).join(' · '));
  const otros = products.filter((p) => p.tipo === 'Otros');
  if (otros.length) {
    console.log(`\n${otros.length} productos quedaron en "Otros". Agregá palabras en tools/tipos.json para clasificarlos. Algunos:`);
    otros.slice(0, 15).forEach((p) => console.log(`  - ${p.brand} / ${p.category} / ${p.name}`));
  }
  if (missingLogos.length) {
    console.log(`\nFaltan logos (guardalos en site/logos/ con estos nombres, .png o .svg):`);
    console.log('  ' + missingLogos.map((x) => x + '.png').join('\n  '));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
