// Recibe una foto ya achicada por el navegador: { chica, grande } en base64.
// Mira el contenido real (no el nombre) y solo acepta WebP o JPG.
import { github, ErrorGitHub } from '../../../compartido/github.mjs';
import { leerJson, mal } from '../../../compartido/cuerpo.mjs';

const MAX = { chica: 200_000, grande: 1_200_000 };

function formato(b64) {
  const c = atob(b64.slice(0, 24));
  if (c.startsWith('RIFF') && c.slice(8, 12) === 'WEBP') return 'webp';
  if (c.startsWith('\xff\xd8\xff')) return 'jpg';
  return null;
}

export async function onRequestPost({ request, env }) {
  const d = await leerJson(request, 2_000_000);
  if (!d) return mal('La foto es demasiado pesada o llegó mal.', 413);
  const ext = {};
  for (const k of ['chica', 'grande']) {
    const v = d[k];
    if (typeof v !== 'string' || v.length < 100 || v.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return mal('La foto llegó mal.');
    if (v.length * 0.75 > MAX[k]) return mal('La foto es demasiado pesada.', 413);
    ext[k] = formato(v);
    if (!ext[k]) return mal('Solo se aceptan fotos WebP o JPG.', 415);
  }
  if (ext.chica !== ext.grande) return mal('La foto llegó mal.');
  try {
    const gh = github(env);
    const [chica, grande] = await Promise.all([gh.blob(d.chica), gh.blob(d.grande)]);
    return Response.json({ chica, grande, ext: ext.chica });
  } catch (e) {
    if (!(e instanceof ErrorGitHub)) throw e;
    console.error(e.message);
    return mal('No se pudo guardar la foto. Probá de nuevo.', 502);
  }
}
