// Imita la base D1 de Cloudflare con SQLite en memoria (o en un archivo).
import { DatabaseSync } from 'node:sqlite';

export function base(archivo = ':memory:') {
  const sq = new DatabaseSync(archivo);
  const prepare = (sql, args = []) => {
    const st = () => sq.prepare(sql);
    const run = () => { const r = st().run(...args); return { results: [], meta: { last_row_id: Number(r.lastInsertRowid) } }; };
    const all = () => ({ results: st().all(...args).map((x) => ({ ...x })) });
    return { bind: (...a) => prepare(sql, a), run: async () => run(), all: async () => all(), first: async () => all().results[0] ?? null, _: () => (/^\s*SELECT/i.test(sql) ? all() : run()) };
  };
  return { prepare, batch: async (l) => l.map((s) => s._()) };
}
