#!/usr/bin/env node
// Arma la web que se publica: aplica los cambios del panel (datos/cambios), deja los datos
// completos para el panel y regenera colores, páginas y sitemap.
//   Cloudflare Pages lo corre en cada publicación:  npm run publicar
//   En tu máquina, sobre una copia:                 node tools/publicar.mjs --salida <carpeta>
import fs from 'node:fs/promises';
import path from 'node:path';
import { aplicar, recontar, rutaProducto, TIPOS } from '../compartido/cambios.mjs';
import { computeColors } from './colors.mjs';
import { assignColores } from './colores.mjs';
import { buildPages } from './pages.mjs';

// supplyba.com.ar era la tienda: sus links viejos siguen en supplyba.store
const TIENDA = ['productos/*', 'pagina/*', ...['productos', 'accesorios', 'bandoleras', 'boxers', 'cinturones', 'medias', 'remeras', 'shorts', 'underwear', 'carrito', 'contacto', 'arrepentimiento', 'denunciar', 'ingresar']]
  .map((r) => `/${r} https://supplyba.store/${r.replace('*', ':splat')} 301`);

export async function leerCambios(dir) {
  let nombres = [];
  try { nombres = (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).sort(); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return Promise.all(nombres.map(async (archivo) => ({ ...JSON.parse(await fs.readFile(path.join(dir, archivo), 'utf8')), archivo })));
}

export async function archivosPanel(datosPanel) {
  const dir = path.resolve(import.meta.dirname, '..', 'panel'), r = { 'datos.json': datosPanel };
  for (const f of await fs.readdir(dir)) r[f] = await fs.readFile(path.join(dir, f), 'utf8');
  return r;
}

export async function publicar(site, dirCambios) {
  const leer = async (f) => JSON.parse(await fs.readFile(path.join(site, f), 'utf8'));
  const data = await leer('data/products.json'), cfg = await leer('config.json');
  const cambios = await leerCambios(dirCambios);
  const avisos = aplicar(data, cfg, cambios);

  // una foto que no llegó no puede dejar un producto roto en la web
  const hayFoto = await Promise.all(data.products.map((p) => fs.access(path.join(site, p.thumb)).then(() => true, () => false)));
  data.products = data.products.filter((p, i) => hayFoto[i] || (avisos.push(`${p.id}: falta la foto, no se publica`), false));

  // panel: todo, incluidos los ocultos y las marcas vacías. No va en site/: lo entrega functions/panel solo con login.
  const datosPanel = JSON.stringify({
    generado: new Date().toISOString(), aplicados: cambios.map((c) => c.archivo), avisos, tipos: TIPOS,
    contado: cfg.precios?.contado?.porcentaje || 0, moneda: cfg.moneda || 'ARS', cotizacion: cfg.precios?.cotizacion || 'blue', respaldo: cfg.precios?.cotizacionRespaldo || 0,
    marcas: data.brands.map(({ name, slug, logo }) => ({ name, slug, logo })),
    productos: data.products.map(({ id, brandSlug, num, name, tipo, talles, price, thumb, img, oculto }) => ({ id, brandSlug, num, name, tipo, talles, price, thumb, img, oculto })),
  });

  // links viejos de productos a los que se les cambió el nombre
  const visibles = data.products.filter((p) => !p.oculto);
  const redir = visibles.flatMap((p) => (p.rutasPrevias || []).map((r) => `/${r} /${rutaProducto(p)} 301`)).slice(-1900);
  await fs.writeFile(path.join(site, '_redirects'), ['/factura /panel/factura 302', '/factura.html /panel/factura 302', ...TIENDA, ...redir].join('\n') + '\n');

  data.products = visibles.map(({ oculto, rutasPrevias, origen, ...p }) => p);
  recontar(data);
  data.brands = data.brands.filter((b) => b.count);
  await fs.writeFile(path.join(site, 'data', 'products.json'), JSON.stringify(data, null, 2) + '\n');
  await fs.writeFile(path.join(site, 'config.json'), JSON.stringify(cfg, null, 2) + '\n');
  await computeColors(site);
  await assignColores(site);
  return { datosPanel, cambios: cambios.length, avisos, ...(await buildPages(site)) };
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  const raiz = path.resolve(import.meta.dirname, '..');
  const i = process.argv.indexOf('--salida');
  let site = path.join(raiz, 'site');
  if (i > 0) {
    site = path.resolve(process.argv[i + 1]);
    await fs.cp(path.join(raiz, 'site'), site, { recursive: true });
  } else if (!process.env.CF_PAGES) {
    console.error('En tu máquina usá: node tools/publicar.mjs --salida <carpeta>\n(sin --salida reescribe site/, y eso solo corresponde en Cloudflare)');
    process.exit(1);
  }
  const r = await publicar(site, path.join(raiz, 'datos', 'cambios'));
  await fs.writeFile(path.join(raiz, 'compartido', 'panel.gen.mjs'), `export default ${JSON.stringify(await archivosPanel(r.datosPanel))};\n`);
  r.avisos.forEach((a) => console.warn('  ! ' + a));
  console.log(`Publicado: ${r.cambios} tandas del panel · ${r.products} productos · ${r.brands} marcas · ${r.tipos} categorías`);
}
