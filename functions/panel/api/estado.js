// Quién entró y qué publicaciones hay guardadas (la página compara con las que ya salieron).
import { github } from '../../../compartido/github.mjs';

export async function onRequestGet({ env, data }) {
  if (!env.GITHUB_TOKEN) return Response.json({ usuario: data.apodo, listo: false, cambios: [] });
  return Response.json({ usuario: data.apodo, listo: true, cambios: await github(env).cambios() });
}
