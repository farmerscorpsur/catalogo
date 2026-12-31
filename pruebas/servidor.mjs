#!/usr/bin/env node
// Panel en tu máquina, con login y GitHub de mentira: no publica nada.
//   npm run panel   →  http://localhost:5195/panel/
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { publicar, archivosPanel } from '../tools/publicar.mjs';
import { servir } from '../compartido/archivos.mjs';
import { repo, atender, credencial, ENV } from './falso.mjs';
import { base } from './base.mjs';
import { onRequestPost as visita } from '../functions/api/visita.js';

const raiz = path.resolve(import.meta.dirname, '..'), dir = path.join(raiz, '.panel-local'), site = path.join(dir, 'site');
const env = { ...ENV, DB: base() }; // la gestión arranca vacía en cada corrida
let datosPanel;
const armar = async () => {
  for (const f of ['data/products.json', 'config.json']) await fs.cp(path.join(raiz, 'site', f), path.join(site, f));
  const { datosPanel: d, ...r } = await publicar(site, path.join(dir, 'cambios'));
  datosPanel = d;
  console.log('Web armada:', r);
};
await fs.rm(dir, { recursive: true, force: true });
await fs.cp(path.join(raiz, 'site'), site, { recursive: true });
await fs.cp(path.join(raiz, 'datos', 'cambios'), path.join(dir, 'cambios'), { recursive: true });
await armar();

repo({ alGuardar: async (rutas, r) => {
  for (const p of rutas) {
    const a = p.startsWith('datos/') ? path.join(dir, p.slice(6)) : path.join(dir, p);
    await fs.mkdir(path.dirname(a), { recursive: true }); await fs.writeFile(a, r.archivos.get(p));
  }
  setTimeout(() => armar().catch(console.error), 5000); // imita la demora de Cloudflare
} });

const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', ico: 'image/x-icon', woff2: 'font/woff2' };
const cabeceras = (await fs.readFile(path.join(site, '_headers'), 'utf8')).split('/img/*')[0].split(/\r?\n/).filter((l) => /^ {2}[A-Z]/.test(l)).map((l) => { const i = l.indexOf(':'); return [l.slice(2, i), l.slice(i + 1).trim()]; });
async function archivo(req) {
  let p = decodeURIComponent(new URL(req.url).pathname);
  if (p.endsWith('/')) p += 'index.html';
  for (const x of [p, p + '.html']) {
    const a = path.join(site, x);
    if (x.includes('..')) break;
    try { return new Response(await fs.readFile(a), { headers: { 'Content-Type': MIME[path.extname(a).slice(1)] || 'application/octet-stream', ...Object.fromEntries(cabeceras) } }); } catch { /* prueba la siguiente */ }
  }
  return new Response('No existe', { status: 404 });
}
http.createServer(async (q, s) => {
  const partes = []; for await (const c of q) partes.push(c);
  const req = new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: q.headers, ...(partes.length ? { body: Buffer.concat(partes) } : {}) });
  const panel = /^\/panel(\/|$)/.test(q.url);
  if (panel) req.headers.set('Cf-Access-Jwt-Assertion', credencial());
  const r = await (q.url === '/api/visita' && q.method === 'POST' ? visita({ request: req, env }) : panel ? atender(req, env, async (p) => servir(p, await archivosPanel(datosPanel))) : archivo(req));
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer()));
}).listen(5195, '127.0.0.1', () => console.log('Panel de prueba: http://localhost:5195/panel/'));
