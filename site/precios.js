// Precios en USD de las páginas estáticas. La incluye tools/pages.mjs.
(async () => {
  // precios en USD con el dólar blue del día (mismo cálculo y caché que el catálogo)
  let v = 0;
  try { const o = JSON.parse(localStorage.getItem('supplyba_blue_v1')); if (o && o.val > 0 && Date.now() - o.ts < 36e5) v = +o.val; } catch {}
  if (!(v > 0)) try { const j = await (await fetch('https://dolarapi.com/v1/dolares/blue', { signal: AbortSignal.timeout(4000) })).json(); if (+j.venta > 0) { v = +j.venta; try { localStorage.setItem('supplyba_blue_v1', JSON.stringify({ val: v, f: j.fechaActualizacion || '', ts: Date.now() })); } catch {} } } catch {}
  if (!(v > 0)) try { const o = JSON.parse(localStorage.getItem('supplyba_blue_v1')); if (o && o.val > 0) v = +o.val; } catch {}
  if (!(v > 0)) return;
  const usd = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  const ars = (n) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
  const toUsd = (a) => Math.max(1, Math.round(a / v));
  document.querySelectorAll('[data-ars]').forEach((el) => {
    const u = toUsd(+el.dataset.ars);
    el.textContent = usd(el.dataset.cash ? Math.floor(u * (1 - +el.dataset.cash / 100)) : u);
  });
  document.querySelectorAll('[data-blueeq]').forEach((el) => { el.textContent = '≈ ' + ars(toUsd(+el.dataset.blueeq) * v) + ' · Dólar blue hoy: ' + ars(v); });
})();
