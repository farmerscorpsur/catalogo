// Lee el JSON de un pedido sin pasarse del tamaño máximo. Devuelve null si es inválido.
export async function leerJson(request, max) {
  if (Number(request.headers.get('Content-Length') || 0) > max) return null;
  const partes = [];
  let total = 0;
  for await (const p of request.body || []) {
    total += p.byteLength;
    if (total > max) return null;
    partes.push(p);
  }
  try { return JSON.parse(await new Blob(partes).text()); } catch { return null; }
}
export const mal = (msg, status = 400) => Response.json({ error: msg }, { status });
