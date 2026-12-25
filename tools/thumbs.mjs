#!/usr/bin/env node
// Regenera las miniaturas (-s.webp) a THUMB.w px a partir de la imagen grande ya publicada.
// Uso: node tools/thumbs.mjs [site]   (build.mjs ya las crea a este tamaño para lo nuevo)
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const THUMB = { w: 360, q: 74 };
const out = path.resolve(process.argv[2] || 'site', 'img');
const files = (await fs.readdir(out)).filter((f) => f.endsWith('-s.webp'));
let done = 0, before = 0, after = 0;
const queue = [...files];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (queue.length) {
    const f = queue.shift();
    const thumb = path.join(out, f), full = path.join(out, f.replace(/-s\.webp$/, '.webp'));
    try {
      const st = await fs.stat(thumb); before += st.size;
      const meta = await sharp(await fs.readFile(thumb)).metadata(); // por buffer: en Windows sharp deja el archivo tomado
      if (meta.width > THUMB.w) {
        const buf = await sharp(await fs.readFile(full)).resize({ width: THUMB.w, withoutEnlargement: true }).webp({ quality: THUMB.q }).toBuffer();
        await fs.writeFile(thumb, buf); after += buf.length; done++;
      } else after += st.size;
    } catch (e) { console.warn('  ✗ ' + f + ': ' + e.message); }
  }
}));
console.log(`Miniaturas: ${done}/${files.length} regeneradas · ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB`);
