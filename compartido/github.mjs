// Guarda en el repositorio lo que publica el panel, en un solo commit por publicación.
export class ErrorGitHub extends Error {}

export function github(env) {
  const repo = env.GITHUB_REPO || 'farmerscorpsur/catalogo';
  const rama = env.GITHUB_RAMA || 'main';
  const api = async (metodo, ruta, cuerpo) => {
    const r = await fetch(`https://api.github.com/repos/${repo}/${ruta}`, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'panel-catalogo', 'Content-Type': 'application/json',
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    if (!r.ok) {
      const e = new ErrorGitHub(`GitHub respondió ${r.status} en ${metodo} ${ruta.split('/').slice(0, 2).join('/')}`);
      e.estado = r.status;
      throw e;
    }
    return r.json();
  };

  return {
    blob: async (base64) => (await api('POST', 'git/blobs', { content: base64, encoding: 'base64' })).sha,

    // nombres de los archivos de cambios que hay en la rama
    async cambios() {
      try {
        const t = await api('GET', `git/trees/${encodeURIComponent(`${rama}:datos/cambios`)}`);
        return t.tree.map((x) => x.path).filter((x) => x.endsWith('.json'));
      } catch (e) { if (e.estado === 404) return []; throw e; }
    },

    // archivos: [{ path, sha } | { path, content }]. Si alguien publicó en el medio, reintenta sobre lo nuevo.
    async commit(archivos, mensaje) {
      for (let intento = 1; ; intento++) {
        const cabeza = (await api('GET', `git/ref/heads/${rama}`)).object.sha;
        const base = (await api('GET', `git/commits/${cabeza}`)).tree.sha;
        const tree = await api('POST', 'git/trees', { base_tree: base, tree: archivos.map((a) => ({ mode: '100644', type: 'blob', ...a })) });
        const c = await api('POST', 'git/commits', { message: mensaje, tree: tree.sha, parents: [cabeza] });
        try { await api('PATCH', `git/refs/heads/${rama}`, { sha: c.sha, force: false }); return c.sha; }
        catch (e) { if (![409, 422].includes(e.estado) || intento === 3) throw e; }
      }
    },
  };
}
