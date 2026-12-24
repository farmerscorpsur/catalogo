#!/usr/bin/env node
// Pasa los cambios del panel a site/data/products.json y site/config.json, y borra los archivos
// de datos/cambios. build.mjs lo corre solo al empezar; a mano: node tools/consolidar.mjs
// Antes hacé git pull, para tener todo lo que se publicó desde el panel.
import fs from 'node:fs/promises';
import path from 'node:path';
import { aplicar, recontar } from '../compartido/cambios.mjs';
import { leerCambios } from './publicar.mjs';

export async function consolidar(site, dir) {
  const cambios = await leerCambios(dir);
  if (!cambios.length) return { cambios: 0, avisos: [] };
  const fData = path.join(site, 'data', 'products.json'), fCfg = path.join(site, 'config.json');
  const data = JSON.parse(await fs.readFile(fData, 'utf8')), cfg = JSON.parse(await fs.readFile(fCfg, 'utf8'));
  const avisos = aplicar(data, cfg, cambios);
  recontar(data);
  await fs.writeFile(fData, JSON.stringify(data, null, 2) + '\n');
  await fs.writeFile(fCfg, JSON.stringify(cfg, null, 2) + '\n');
  for (const c of cambios) await fs.rm(path.join(dir, c.archivo));
  return { cambios: cambios.length, avisos };
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  const raiz = path.resolve(import.meta.dirname, '..');
  const r = await consolidar(path.join(raiz, 'site'), path.join(raiz, 'datos', 'cambios'));
  r.avisos.forEach((a) => console.warn('  ! ' + a));
  console.log(`Consolidadas ${r.cambios} tandas del panel.`);
}
