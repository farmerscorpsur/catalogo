// El catálogo pasó de catalogo.supplyba.store a supplyba.com.ar. El navegador guarda carrito, carnet del club
// y álbum por dominio: acá viajan una sola vez, en la parte del link que no llega a ningún servidor (#).
(() => {
  const VIEJO = 'catalogo.supplyba.store', NUEVO = 'supplyba.com.ar', MARCA = '~sb=';
  const LLEVA = /^supplyba_(cart|cur|outfits?|album|club_preview|socio|consent|welcome|tema)_v1$|^supplyba_(dia|equipo)$/;
  const h = location.hash, i = h.indexOf(MARCA), limpio = i < 0 ? h : h.slice(0, i);
  if (location.hostname === `www.${NUEVO}`) return location.replace(`https://${NUEVO}${location.pathname}${location.search}${h}`);
  if (location.hostname === VIEJO) {
    const ir = () => {
      const h = location.hash, i = h.indexOf(MARCA), datos = {};
      try { for (const k of Object.keys(localStorage)) if (LLEVA.test(k)) datos[k] = localStorage.getItem(k); } catch {}
      let de = ''; try { de = new URL(document.referrer).hostname; } catch {}
      location.replace(`https://${NUEVO}${location.pathname}${location.search}${i < 0 ? h : h.slice(0, i)}${MARCA}${encodeURIComponent(JSON.stringify({ de, datos }))}`);
    };
    // salta solo si a esta persona el dominio nuevo ya le muestra el catálogo; si no, sigue acá
    const sonda = new Image();
    sonda.onload = ir;
    sonda.src = `https://${NUEVO}/brand/mudanza.png?${Date.now()}`;
    return;
  }
  if (i < 0) return;
  history.replaceState(history.state, '', location.pathname + location.search + limpio);
  // solo vale si viene del dominio viejo: nadie más puede armar un link que cargue datos
  let desde = ''; try { desde = new URL(document.referrer).origin; } catch {}
  if (location.hostname !== NUEVO || desde !== `https://${VIEJO}`) return;
  try {
    const { de, datos } = JSON.parse(decodeURIComponent(h.slice(i + MARCA.length)));
    window.sbDesde = String(de || '');
    for (const [k, v] of Object.entries(datos || {})) if (LLEVA.test(k) && typeof v === 'string' && localStorage.getItem(k) === null) localStorage.setItem(k, v);
  } catch {}
})();
