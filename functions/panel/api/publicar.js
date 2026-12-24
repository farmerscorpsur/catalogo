// Recibe los cambios del borrador, los valida y los guarda en un solo commit.
// Cloudflare Pages ve el commit y vuelve a armar la web con tools/publicar.mjs.
import { github, ErrorGitHub } from '../../../compartido/github.mjs';
import { leerJson, mal } from '../../../compartido/cuerpo.mjs';
import { validarOp, slug, ErrorDeCambio, MAX_OPS, EXT_FOTO, RE_SLUG, RE_ID } from '../../../compartido/cambios.mjs';

const RE_SHA = /^[0-9a-f]{40}$/;
const azar = () => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('');
const fotoValida = (f) => f && RE_SHA.test(f.chica) && RE_SHA.test(f.grande) && EXT_FOTO.includes(f.ext);

// Las rutas de los archivos las arma siempre el servidor; el navegador solo manda qué foto subió.
export function armar(crudas) {
  const ops = [], archivos = [];
  const foto = (base, f) => {
    if (!fotoValida(f)) throw new ErrorDeCambio('Falta la foto o hay que volver a subirla.');
    const img = `img/${base}.${f.ext}`, thumb = `img/${base}-s.${f.ext}`;
    archivos.push({ path: `site/${img}`, sha: f.grande }, { path: `site/${thumb}`, sha: f.chica });
    return { img, thumb };
  };
  for (const c of crudas) {
    if (c?.op === 'nuevo') {
      const p = c.producto || {};
      if (typeof p.brandSlug !== 'string' || p.brandSlug.length > 60 || !RE_SLUG.test(p.brandSlug)) throw new ErrorDeCambio('Elegí una marca.');
      const id = `${p.brandSlug}-x-${azar()}`;
      ops.push(validarOp({ op: 'nuevo', producto: { ...p, id, ...foto(id, c.foto) } }));
    } else if (c?.op === 'editar') {
      const { img, thumb, ...set } = c.set || {};
      if (c.foto) {
        if (typeof c.id !== 'string' || c.id.length > 120 || !RE_ID.test(c.id)) throw new ErrorDeCambio('Producto inválido.');
        Object.assign(set, foto(`${c.id}-${azar()}`, c.foto));
      }
      ops.push(validarOp({ op: 'editar', id: c.id, set }));
    } else if (c?.op === 'marca') {
      const s = c.slug || slug(c.name || '');
      const op = validarOp({ op: 'marca', slug: s, name: c.name });
      if (c.foto) {
        if (!fotoValida(c.foto)) throw new ErrorDeCambio('El logo no se subió bien.');
        op.logo = `logos/${s}.${c.foto.ext}`;
        archivos.push({ path: `site/${op.logo}`, sha: c.foto.chica });
      }
      ops.push(op);
    } else ops.push(validarOp(c));
  }
  return { ops, archivos };
}

export async function onRequestPost({ request, env, data }) {
  const d = await leerJson(request, 1_500_000);
  if (!d || !Array.isArray(d.ops) || !d.ops.length) return mal('No hay cambios para publicar.');
  if (d.ops.length > MAX_OPS) return mal(`Son demasiados cambios juntos (máximo ${MAX_OPS}). Publicá una parte primero.`);
  if (typeof d.clave !== 'string' || !/^[0-9a-f]{16}$/.test(d.clave)) return mal('Pedido inválido.');
  try {
    const { ops, archivos } = armar(d.ops);
    const gh = github(env);
    // si se cortó la conexión y el navegador reintenta, no se publica dos veces
    const repetido = (await gh.cambios()).find((x) => x.endsWith(`-${d.clave}.json`));
    if (repetido) return Response.json({ id: repetido });
    const fecha = new Date().toISOString();
    const id = `${fecha.replace(/[:.]/g, '-')}-${d.clave}.json`;
    archivos.push({ path: `datos/cambios/${id}`, content: JSON.stringify({ v: 1, por: data.apodo, fecha, ops }) + '\n' });
    await gh.commit(archivos, `panel: ${ops.length} ${ops.length === 1 ? 'cambio' : 'cambios'} (${data.apodo})`);
    return Response.json({ id });
  } catch (e) {
    if (e instanceof ErrorDeCambio) return mal(e.message);
    if (!(e instanceof ErrorGitHub)) throw e;
    console.error(e.message);
    return mal([401, 403].includes(e.estado) ? 'GitHub no aceptó la clave del panel: puede haber vencido.' : 'No se pudo guardar. No se publicó nada; probá de nuevo.', 502);
  }
}
