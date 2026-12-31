(async () => {
  const $ = (s) => document.querySelector(s);
  const PAGE = 48;
  const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const track = (name, props) => { try { window.dataLayer = window.dataLayer || []; window.dataLayer.push(Object.assign({ event: name }, props)); window.sbMedir?.(name, props); } catch {} };
  const fmtArs = (v) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: (typeof cfg !== 'undefined' && cfg && cfg.moneda) || 'ARS', maximumFractionDigits: 0 }).format(v);
  const _siz = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];
  const markImg = (im) => { if (!im || im.tagName !== 'IMG') return; const ph = im.closest('.ph'); if (ph) ph.classList.add('done'); };
  document.addEventListener('load', (e) => markImg(e.target), true);
  document.addEventListener('error', (e) => markImg(e.target), true);
  const sweepImgs = () => { document.querySelectorAll('.ph img').forEach((im) => { if (im.complete) markImg(im); }); };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let revObs;
  const markReveals = () => {
    if (reduceMotion) return;
    const els = document.querySelectorAll('.homeonly .doors,.homeonly .heroctl,.homeonly .trust,.homeonly .sec,.homeonly .catrow,.homeonly .cats,.homeonly .relwrap2,.homeonly .ofstage,.homeonly .ofbar');
    if (!revObs) revObs = new IntersectionObserver((ents) => {
      ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); revObs.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    let first = true;
    els.forEach((el) => {
      if (el.classList.contains('reveal')) return;
      el.classList.add('reveal');
      if (first) { el.classList.add('in'); first = false; } else revObs.observe(el);
    });
  };
  function expandTalles(r) {
    if (!r) return null;
    const n = r.match(/^(\d+)\s*-\s*(\d+)$/);
    if (n) {
      const a = +n[1], b = +n[2];
      if (a >= b || b - a > 40) return null;
      const o = []; for (let i = a; i <= b; i++) o.push(String(i)); return o;
    }
    const l = r.match(/^(XS|S|M|L|XL|2XL|3XL|4XL)\s*-\s*(XS|S|M|L|XL|2XL|3XL|4XL)$/);
    if (l) {
      const a = _siz.indexOf(l[1]), b = _siz.indexOf(l[2]);
      if (a < 0 || b < 0 || a > b) return null;
      return _siz.slice(a, b + 1);
    }
    return null;
  }

  let cfg, data;
  try {
    [cfg, data] = await Promise.all([
      fetch('config.json').then((r) => r.json()),
      fetch('data/products.json').then((r) => r.json()),
    ]);
  } catch {
    const m = $('#main');
    m.innerHTML = '<div class="loadfail"><h1>No pudimos cargar el catálogo</h1><p>Puede ser la conexión. Probá de nuevo o escribinos y te pasamos lo que buscás.</p>' +
      '<button class="btn main" type="button" id="lfRetry">Reintentar</button>' +
      '<a class="btn" href="https://wa.me/5491144785658?text=' + encodeURIComponent('Hola Supply BA! No me carga el catálogo, ¿me ayudás?') + '" target="_blank" rel="noopener">Escribir por WhatsApp</a></div>';
    $('#lfRetry').addEventListener('click', () => location.reload());
    return;
  }

  /* colores del filtro: [nombre, muestra]; el orden es el de la fila */
  const COLORES = [['Negro', '#111111'], ['Blanco', '#f4f4f4'], ['Gris', '#8a8a8a'], ['Beige', '#d8c8a8'], ['Marrón', '#6b4a32'], ['Rojo', '#c62828'], ['Naranja', '#ef7d22'], ['Amarillo', '#f2d024'], ['Verde', '#2e7d4f'], ['Celeste', '#8cc8ee'], ['Azul', '#1f4fb0'], ['Violeta', '#7a4fb8'], ['Rosa', '#f08cb8'], ['Plateado', '#c0c4c8'], ['Dorado', '#c9a227'], ['Camuflado', '#6b7355'], ['Multicolor', 'conic-gradient(#c62828,#f2d024,#2e7d4f,#1f4fb0,#c62828)']];
  const colorSlug = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const colorBySlug = new Map(COLORES.map(([n, hex]) => [colorSlug(n), { name: n, hex }]));
  data.tipos = data.tipos || [];
  /* precios en USD: el precio base sigue en pesos y se pasa a dólares con el dólar blue del día
     (config.precios.cotizacion = 'blue'; si la API falla: último valor guardado o config.precios.cotizacionRespaldo) */
  let tcFijo = 0, tcFecha = '';
  if (cfg.moneda === 'USD') {
    try { const o = JSON.parse(localStorage.getItem('supplyba_blue_v1')); if (o && o.val > 0 && Date.now() - o.ts < 36e5) { tcFijo = +o.val; tcFecha = o.f || ''; } } catch {}
    if (!(tcFijo > 0)) {
      try {
        const r = await fetch('https://dolarapi.com/v1/dolares/' + (cfg.precios?.cotizacion || 'blue'), { signal: AbortSignal.timeout(4000) });
        const j = await r.json(); const v = +j.venta;
        if (v > 0) { tcFijo = v; tcFecha = j.fechaActualizacion || ''; try { localStorage.setItem('supplyba_blue_v1', JSON.stringify({ val: v, f: tcFecha, ts: Date.now() })); } catch {} }
      } catch {}
    }
    if (!(tcFijo > 0)) { try { const o = JSON.parse(localStorage.getItem('supplyba_blue_v1')); if (o && o.val > 0) { tcFijo = +o.val; tcFecha = o.f || ''; } } catch {} }
    if (!(tcFijo > 0)) tcFijo = Number(cfg.precios?.cotizacionRespaldo) || 0;
  }
  if (tcFijo > 0) data.products.forEach((p) => { if (p.price > 0) { p.ars = p.price; p.price = Math.max(1, Math.round(p.price / tcFijo)); } });
  const fmtPesos = (v) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(v);
  const blueTxt = () => tcFijo > 0 ? `Dólar blue hoy: ${fmtPesos(tcFijo)}` : '';
  /* sin precio no se muestra: ni en la grilla, ni en los conteos, ni en los menús */
  if (cfg.mostrarPrecios !== false) {
    data.products = data.products.filter((p) => p.price != null || p.usd != null);
    const nB = new Map(), nT = new Map();
    data.products.forEach((p) => { nB.set(p.brandSlug, (nB.get(p.brandSlug) || 0) + 1); nT.set(p.tipo, (nT.get(p.tipo) || 0) + 1); });
    data.brands = data.brands.filter((b) => nB.has(b.slug)).map((b) => ({ ...b, count: nB.get(b.slug) }));
    data.tipos = data.tipos.filter((t) => nT.has(t.name)).map((t) => ({ ...t, count: nT.get(t.name) }));
  }
  data.products.forEach((p) => { p._s = norm([p.name, p.brand, p.category, p.tipo || '', p.num ?? '', p.talles ?? '', (p.colores || []).join(' ')].join(' ')); p._c = (p.colores || []).map(colorSlug); });
  const usdCfg = cfg.precios || {};
  let cotiz = { val: Number(usdCfg.usdCotizacion) || 0 };
  async function asegurarCotizacion() {
    try {
      const c = localStorage.getItem('supplyba_usd_v1');
      if (c) { const o = JSON.parse(c); if (o.val > 0 && Date.now() - o.ts < 6 * 36e5) { cotiz.val = +o.val; return; } }
    } catch {}
    try {
      const r = await fetch('https://dolarapi.com/v1/dolares/tarjeta', { signal: AbortSignal.timeout(3500) });
      const j = await r.json(); const v = +j.venta;
      if (v > 0) { cotiz.val = v; try { localStorage.setItem('supplyba_usd_v1', JSON.stringify({ val: v, ts: Date.now() })); } catch {} }
    } catch {}
  }
  const money = cfg.mostrarPrecios
    ? new Intl.NumberFormat('es-AR', { style: 'currency', currency: cfg.moneda || 'ARS', maximumFractionDigits: 0 })
    : null;
  const usdOn = () => !!(usdCfg.mostrar && cotiz.val > 0);
  const arsNum = (usd) => { const r = Number(usdCfg.redondeo) || 1000; return Math.ceil((usd * cotiz.val) / r) * r; };
  const arsOf = (usd) => fmtArs(arsNum(usd));
  // precio unitario en pesos que se usa en el pedido (USD convertido o precio fijo en ARS)
  const unitArs = (p) => {
    if (!p) return 0;
    if (usdOn() && p.usd != null && p.usd > 0) return arsNum(p.usd);
    if (money && p.price > 0) return p.price;
    return 0;
  };
  let divisa = 'ARS';
  try { divisa = localStorage.getItem('supplyba_cur_v1') === 'USD' ? 'USD' : 'ARS'; } catch {}
  if (tcFijo > 0) divisa = 'ARS'; // los precios ya están en USD: sin conversión ni selector
  const fmtUsd = (v) => 'US$ ' + new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(v));
  const priceSpan = (p) => {
    if (usdOn() && p.usd != null && p.usd > 0) return `<span>${arsOf(p.usd)}<small>US$ ${p.usd}</small></span>`;
    if (money && p.price) {
      if (divisa === 'USD' && cotiz.val > 0) return `<span>${fmtUsd(p.price / cotiz.val)}<small>${money.format(p.price)}</small></span>`;
      return `<span>${money.format(p.price)}</span>`;
    }
    if (money) return `<span class="apc">Consultar precio</span>`;
    return '';
  };
  // precio de contado (transferencia/efectivo): config.precios.contado.porcentaje; 0 = apagado
  const cash = Object.assign({ porcentaje: 0, texto: 'con transferencia o efectivo' }, usdCfg.contado || {});
  const cashPct = Math.min(50, Math.max(0, Number(cash.porcentaje) || 0));
  const cashOf = (v) => tcFijo > 0 ? Math.floor(v * (1 - cashPct / 100)) : Math.floor((v * (1 - cashPct / 100)) / 100) * 100;
  const cashLine = (p, cls = 'cash') => {
    const u = cashPct ? unitArs(p) : 0;
    return u ? `<span class="${cls}"><b>${fmtArs(cashOf(u))}</b> ${esc(cash.texto)}</span>` : '';
  };
  const encBadge = '<span class="bd">Por encargue</span>';
  if (usdCfg.mostrar || (divisa === 'USD' && money)) await asegurarCotizacion();

  const tipoBySlug = new Map(data.tipos.map((t) => [t.slug, t]));
  const brandBySlug = new Map(data.brands.map((b) => [b.slug, b]));
  const prodById = new Map(data.products.map((x) => [x.id, x]));
  const slugOf = (s) => norm(s).replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // misma regla que tools/pages.mjs → página estática con foto para compartir
  const productUrl = (p) => `${location.origin}/p/${slugOf(p.name).slice(0, 70).replace(/-+$/, '')}-${p.id.split('-').pop()}`;
  data.products.forEach((p) => { p.tipoSlug = slugOf(p.tipo || 'otros'); });

  const state = { brand: '', tipo: '', color: '', q: '', ver: '', p: '', sort: '' };
  let list = [], shown = 0, cur = -1, selTalle = '';

  /* ---------- contacto ---------- */
  const waBase = `https://wa.me/${cfg.whatsapp}`;
  const igUrl = `https://ig.me/m/${cfg.instagram}`;
  $('#fWa').href = waBase;
  $('#fIg').href = `https://instagram.com/${cfg.instagram}`;
  $('#hgIg').href = `https://instagram.com/${cfg.instagram}`;
  $('#hgWa').href = waBase;
  $('#fab').href = `${waBase}?text=${encodeURIComponent('Hola Supply BA! Quiero hacer un encargue.')}`;

  /* ---------- menús del header ---------- */
  function buildHeaderMenus() {
    const countOf = (slug) => data.products.reduce((n, p) => n + (p.brandSlug === slug ? 1 : 0), 0);
    const head = (label) => {
      const h = document.createElement('div'); h.className = 'megahd';
      h.innerHTML = `<span>${esc(label)}</span><a href="#ver=todo">Ver todo</a>`;
      return h;
    };
    const item = (href, label, cnt, isOn, img) => {
      const a = document.createElement('a');
      a.href = href; a.dataset.slug = href;
      a.classList.toggle('on', !!isOn);
      a.innerHTML = `${img ? `<img loading="lazy" decoding="async" src="${esc(img)}" alt="">` : ''}<span>${esc(label)}</span><small>${cnt}</small>`;
      const im = a.querySelector('img');
      if (im) im.addEventListener('error', () => im.remove(), { once: true });
      return a;
    };
    const mm = $('#ddmMarcas'); mm.classList.add('mega');
    const bg = document.createElement('div'); bg.className = 'megagrid';
    bg.append(...[...data.brands]
      .sort((a, b) => countOf(b.slug) - countOf(a.slug) || a.name.localeCompare(b.name, 'es'))
      .map((b) => item(`#marca=${b.slug}`, b.name, countOf(b.slug), state.brand === b.slug, b.logo || `logos/${b.slug}.webp`)));
    mm.replaceChildren(head('Marcas'), bg);
    const mt = $('#ddmTipos'); mt.classList.add('mega');
    const tg = document.createElement('div'); tg.className = 'megagrid';
    tg.append(...data.tipos.map((t) => item(`#tipo=${t.slug}`, t.name, t.count, state.tipo === t.slug, t.cover)));
    mt.replaceChildren(head('Categorías'), tg);
    const curBrand = state.brand && brandBySlug.get(state.brand);
    const curTipo = state.tipo && tipoBySlug.get(state.tipo);
    $('#ddMarcas .ddb').childNodes[0].textContent = curBrand ? curBrand.name : 'Marcas';
    $('#ddTipos .ddb').childNodes[0].textContent = curTipo ? curTipo.name : 'Categorías';
  }
  function closeDds() {
    document.querySelectorAll('.dd').forEach((d) => { d.classList.remove('open'); d.querySelector('.ddb').setAttribute('aria-expanded', 'false'); });
  }
  document.querySelectorAll('.dd').forEach((d) => {
    const b = d.querySelector('.ddb');
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = d.classList.contains('open');
      closeDds();
      if (!open) { d.classList.add('open'); b.setAttribute('aria-expanded', 'true'); }
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dd')) closeDds();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDds(); });
  buildHeaderMenus();
  const message = (p) => cfg.mensaje
    .replace('{producto}', p.name)
    .replace('{codigo}', p.num != null ? `#${p.num}` : p.id)
    .replace('{marca}', p.brand) + `
${productUrl(p)}`;

  $('#hWa').href = $('#fab').href;
  $('#mWa').href = $('#fab').href;
  [['#hWa', 'header'], ['#mWa', 'barra'], ['#fab', 'flotante']].forEach(([s, src]) => {
    const el = $(s); if (el) el.addEventListener('click', () => track('whatsapp_click', { source: src }));
  });
  const _wa = String(cfg.whatsapp);
  const fwn = $('#fWaNum'); fwn.href = waBase; fwn.textContent = `+${_wa.slice(0,2)} ${_wa.slice(2,3)} ${_wa.slice(3,5)} ${_wa.slice(5,9)}-${_wa.slice(9)}`;

  /* ---------- pedido (carrito) ---------- */
  const cartEls = { rw: $('#citems'), empty: $('#cartEmpty'), badge: $('#cartBadge'), cnt: $('#cCount'), dl: $('#cart'), wa: $('#cartWa') };
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('supplyba_cart_v1')) || []; } catch {}
  cart = cart.filter((e) => prodById.has(e.id));

  const totalQty = () => cart.reduce((s, e) => s + (e.q || 1), 0);
  const cartEntry = (id) => cart.find((e) => e.id === id);
  const saveCart = () => { try { localStorage.setItem('supplyba_cart_v1', JSON.stringify(cart)); } catch {} };
  let lastQty = 0;
  const badgeQty = () => {
    const n = totalQty();
    cartEls.badge.hidden = n === 0;
    if (n) cartEls.badge.textContent = n;
    cartEls.cnt.textContent = String(n);
    if (n > lastQty) { const b = cartEls.badge; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    lastQty = n;
  };
  /* prenda que vuela al carrito (config.animaciones3d; nunca con "reducir movimiento") */
  let flySrc = null, flyAt = 0;
  addEventListener('click', (e) => {
    const b = e.target.closest?.('.qa, #dAdd'); if (!b) return;
    flySrc = b.id === 'dAdd' ? $('#dImg') : b.closest('.tile, .card')?.querySelector('.ph img');
    flyAt = Date.now();
  }, true);
  // capa superior (popover) para animar por encima de la ficha abierta
  function flyLayerOn() {
    let layer = $('#flyLayer');
    if (!layer) { layer = document.createElement('div'); layer.id = 'flyLayer'; layer.setAttribute('aria-hidden', 'true'); if ('popover' in layer) layer.popover = 'manual'; document.body.append(layer); }
    try { if (layer.popover) { if (layer.matches(':popover-open')) layer.hidePopover(); layer.showPopover(); } } catch {}
    return layer;
  }
  function flyLayerOff(layer) { if (layer.children.length) return; try { if (layer.popover && layer.matches(':popover-open')) layer.hidePopover(); } catch {} }
  // caja visible de una imagen con object-fit: contain
  function fitBox(img) {
    const r = img.getBoundingClientRect(); const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh || !r.width || !r.height) return null;
    const s = Math.min(r.width / nw, r.height / nh); const w = nw * s, h = nh * s;
    return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h };
  }
  /* de la tarjeta a la ficha: la prenda viaja desde la grilla hasta su lugar en la ficha */
  let openSrc = null, openAt = 0;
  addEventListener('click', (e) => {
    if (e.target.closest?.('.qa')) return;
    const t = e.target.closest?.('.tile, .card'); if (!t) return;
    openSrc = t.querySelector('.ph img'); openAt = Date.now();
  }, true);
  function morphToFicha() {
    const src = Date.now() - openAt < 1500 ? openSrc : null; openSrc = null;
    if (!src || cfg.animaciones3d === false || reduceMotion || !src.isConnected) return;
    const dImg = $('#dImg'); const a = fitBox(src);
    if (!a || !src.complete) return;
    // la foto de la ficha arranca con la miniatura (misma proporción); se mide con esa
    const pr = dImg.getBoundingClientRect(); if (!pr.width) return;
    const s0 = Math.min(pr.width / src.naturalWidth, pr.height / src.naturalHeight);
    const b = { width: src.naturalWidth * s0, height: src.naturalHeight * s0 }; b.left = pr.left + (pr.width - b.width) / 2; b.top = pr.top + (pr.height - b.height) / 2;
    const layer = flyLayerOn();
    const im = new Image(); im.src = src.currentSrc || src.src; im.alt = '';
    Object.assign(im.style, { width: b.width + 'px', height: b.height + 'px', transformOrigin: '0 0', filter: 'drop-shadow(0 18px 18px rgba(0,0,0,.25))' });
    layer.append(im);
    dImg.style.opacity = '0';
    const k = a.width / b.width;
    const anim = im.animate([
      { transform: `translate(${a.left}px,${a.top}px) scale(${k}) rotateY(0deg)` },
      { transform: `translate(${(a.left + b.left) / 2}px,${(a.top + b.top) / 2 - 30}px) scale(${(k + 1) / 2}) rotateY(-14deg)`, offset: 0.55 },
      { transform: `translate(${b.left}px,${b.top}px) scale(1) rotateY(0deg)` },
    ], { duration: 460, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
    const fin = () => { dImg.style.opacity = ''; im.remove(); flyLayerOff(layer); };
    anim.finished.then(fin, fin);
    setTimeout(fin, 1200); // por si la pestaña queda en segundo plano
  }
  /* foto de la ficha: se inclina con el mouse (o con el giro del celular si no pide permiso) */
  (() => {
    if (cfg.animaciones3d === false || reduceMotion) return;
    const pic = document.querySelector('#dlg .pic'); if (!pic) return;
    let raf = 0, nx = 0, ny = 0;
    const set = () => { raf = 0; pic.style.setProperty('--x', nx.toFixed(3)); pic.style.setProperty('--y', ny.toFixed(3)); };
    const queue = (x, y) => { nx = Math.max(-1, Math.min(1, x)); ny = Math.max(-1, Math.min(1, y)); if (!raf) raf = requestAnimationFrame(set); };
    pic.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = pic.getBoundingClientRect(); pic.classList.add('t3d');
      queue(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    });
    pic.addEventListener('pointerleave', () => { pic.classList.remove('t3d'); queue(0, 0); });
    const DO = window.DeviceOrientationEvent;
    if (DO && typeof DO.requestPermission !== 'function' && !matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let base = null;
      addEventListener('deviceorientation', (e) => {
        if (!document.querySelector('#dlg')?.open || e.gamma == null || e.beta == null) { base = null; return; }
        if (!base) base = { g: e.gamma, b: e.beta };
        pic.classList.add('t3d');
        queue((e.gamma - base.g) / 20, (e.beta - base.b) / 20);
      }, { passive: true });
    }
  })();
  function bumpCart() { const c = $('#cartBtn'); if (!c) return; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  function flyToCart() {
    const src = Date.now() - flyAt < 1000 ? flySrc : null; flySrc = null;
    if (cfg.animaciones3d === false || reduceMotion) return;
    const cartB = $('#cartBtn'); const to = cartB?.getBoundingClientRect();
    if (!src || !src.isConnected || !to || !to.width) { bumpCart(); return; }
    const from = src.getBoundingClientRect();
    if (!from.width || !(src.currentSrc || src.src) || /^data:/.test(src.currentSrc || src.src)) { bumpCart(); return; }
    const layer = flyLayerOn();
    const im = new Image(); im.src = src.currentSrc || src.src; im.alt = '';
    const w = from.width, h = from.height;
    im.style.width = w + 'px'; im.style.height = h + 'px';
    layer.append(im);
    const dx = to.left + to.width / 2 - (from.left + w / 2), dy = to.top + to.height / 2 - (from.top + h / 2);
    const sEnd = Math.max(0.06, Math.min(28 / w, 1));
    const lift = Math.min(140, Math.max(60, Math.abs(dy) * 0.35));
    const a = im.animate([
      { transform: `translate(${from.left}px,${from.top}px) scale(1) rotateX(0) rotateY(0)`, opacity: 1 },
      { transform: `translate(${from.left + dx * 0.3}px,${from.top + dy * 0.3 - lift}px) scale(${Math.max(sEnd, 0.62)}) rotateX(18deg) rotateY(-28deg)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${from.left + dx * 0.8}px,${from.top + dy * 0.8 - lift * 0.4}px) scale(${Math.max(sEnd, 0.22)}) rotateX(32deg) rotateY(-50deg)`, opacity: 0.95, offset: 0.78 },
      { transform: `translate(${from.left + dx}px,${from.top + dy}px) scale(${sEnd}) rotateX(40deg) rotateY(-60deg)`, opacity: 0 },
    ], { duration: 780, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    // translate en px desde (0,0): el origen de la escala tiene que ser el centro de la imagen
    im.style.transformOrigin = '50% 50%';
    const fin = () => { if (!im.isConnected) return; im.remove(); flyLayerOff(layer); bumpCart(); };
    a.finished.then(fin, fin);
  }
  function addToCart(id, talle) {
    // mismo producto en otro talle = otra línea del pedido
    const e = talle ? cart.find((x) => x.id === id && (x.talle || '') === talle) : cartEntry(id);
    if (e) e.q = (e.q || 1) + 1;
    else cart.push({ id, q: 1, talle: talle || '' });
    saveCart(); badgeQty(); flyToCart();
    const p = prodById.get(id);
    track('add_to_cart', { product: id, content_name: p?.name, categoria: p?.tipo, marca: p?.brand, value: unitArs(p) || undefined, currency: cfg.moneda || 'ARS' });
    toast(`Agregado a tu pedido: ${p?.name || ''}`, openCart);
  }
  function cartText() {
    const lines = []; let n = 0;
    cart.forEach((e) => {
      const p = prodById.get(e.id); if (!p) return;
      n += e.q || 1;
      let l = `${lines.length + 1}. ${p.name}` + (p.num != null ? ` (código ${p.num})` : '') + (p.brand ? ` · ${p.brand}` : '');
      if (e.talle) l += ` · Talle ${e.talle}`;
      if ((e.q || 1) > 1) l += ` · ${e.q} unidades`;
      const u = unitArs(p);
      if (u) l += ` · ${fmtArs(u * (e.q || 1))}`;
      else if (money) l += ' · consultar precio';
      lines.push(l);
    });
    const head = `Hola Supply BA! Quiero hacer un encargue con estos ${n} ${n === 1 ? 'producto' : 'productos'}:\n\n` + lines.join('\n');
    const { total, missing } = cartTotal();
    if (total > 0) {
      const extra = missing ? ` (+ ${missing} a consultar)` : '';
      const c = cashPct ? `\n${fmtArs(cashOf(total))} ${cash.texto} (${cashPct}% off)` : '';
      const bl = tcFijo > 0 ? `\n${blueTxt()} (≈ ${fmtPesos(total * tcFijo)})` : '';
      return `${head}\n\nTotal estimado: ${fmtArs(total)}${extra}${c}${bl}${socioLine()}`;
    }
    return head + socioLine();
  }
  // código del Club Supply BA (club.html lo guarda en este navegador)
  function socioLine() {
    try { const s = JSON.parse(localStorage.getItem('supplyba_socio_v1')); if (s && s.codigo) return `\n\nSocio del club: ${s.codigo}`; } catch {}
    return '';
  }
  function cartTotal() {
    let total = 0, missing = 0;
    cart.forEach((e) => { const u = unitArs(prodById.get(e.id)); if (u) total += u * (e.q || 1); else missing++; });
    return { total, missing };
  }
  function renderCart() {
    const isEmpty = cart.length === 0;
    cartEls.empty.hidden = !isEmpty;
    const expl = $('#cartExplore'); if (expl) expl.hidden = !isEmpty;
    cartEls.dl.classList.toggle('empty', isEmpty);
    cartEls.cnt.textContent = String(totalQty());
    const cpr = $('#cPrice');
    if (cpr) {
      const { total, missing } = cartTotal();
      cpr.hidden = !(cart.length && total > 0);
      if (!cpr.hidden) $('#cPriceV').textContent = fmtArs(total) + (missing ? ` + ${missing} a consultar` : '') + (tcFijo > 0 ? ` (≈ ${fmtPesos(total * tcFijo)})` : '');
      const cb = $('#cBlue'); if (cb) { cb.hidden = cpr.hidden || !(tcFijo > 0); cb.textContent = blueTxt(); }
      const cc = $('#cCash');
      cc.hidden = cpr.hidden || !cashPct;
      if (!cc.hidden) cc.innerHTML = `<span>${esc(cash.texto[0].toUpperCase() + cash.texto.slice(1))} (${cashPct}% off)</span><b>${fmtArs(cashOf(total))}</b>`;
    }
    cartEls.wa.href = `${waBase}?text=${encodeURIComponent(cartText())}`;
    cartEls.rw.replaceChildren(...cart.map((e) => {
      const p = prodById.get(e.id); if (!p) return null;
      const row = document.createElement('div');
      row.className = 'citem'; row.dataset.i = cart.indexOf(e);
      row.innerHTML =
        `<div class="cth"><img loading="lazy" decoding="async" src="${esc(p.thumb)}" alt=""></div>` +
        `<div class="ci"><div class="cin">${esc(p.name)}</div>` +
        `<div class="cim">${p.num != null ? `#${p.num}` : ''}${p.brand ? ` · ${esc(p.brand)}` : ''}</div>` +
        `<input type="text" value="${esc(e.talle || '')}" placeholder="Talle (opcional)" aria-label="Talle de ${esc(p.name)}" maxlength="14"></div>` +
        `<div class="qty"><button type="button" data-act="minus" aria-label="Quitar uno">–</button><b>${e.q || 1}</b><button type="button" data-act="plus" aria-label="Sumar uno">+</button></div>` +
        `<button type="button" class="rm" data-act="rm" aria-label="Quitar del pedido">×</button>`;
      return row;
    }).filter(Boolean));
  }
  function syncAdd() {
    const id = cur >= 0 ? list[cur]?.id : null;
    const b = $('#dAdd'); if (!b) return;
    const on = !!id && !!cartEntry(id);
    b.textContent = selTalle
      ? (on ? `✓ En el pedido (${selTalle})` : `Agregar al pedido (${selTalle})`)
      : (on ? '✓ En el pedido' : 'Agregar al pedido');
    b.classList.toggle('added', on);
  }
  function setSelTalle(v) {
    selTalle = v;
    $('#dTalles').querySelectorAll('.tchip').forEach((c) => c.classList.toggle('on', c.dataset.v === v));
    syncAdd();
  }
  function openCart() {
    if (dlg.open) dlg.close();
    renderCart();
    cartEls.dl.showModal();
    document.body.classList.add('lock');
    track('begin_checkout', { items: cart.length, qty: totalQty() });
  }

  /* ---------- navegación por hash ---------- */
  const isHome = () => !(state.brand || state.tipo || state.color || state.q || state.ver || state.p);
  function hashFor(s) {
    const h = new URLSearchParams();
    if (s.brand) h.set('marca', s.brand);
    if (s.tipo) h.set('tipo', s.tipo);
    if (s.color) h.set('color', s.color);
    if (s.q) h.set('q', s.q);
    if (s.p) h.set('p', s.p);
    if (s.sort) h.set('orden', s.sort);
    if (!s.brand && !s.tipo && !s.color && !s.q && !s.p && s.ver) h.set('ver', s.ver);
    return h.toString();
  }
  function readHash() {
    const h = new URLSearchParams(location.hash.slice(1));
    state.brand = brandBySlug.has(h.get('marca')) ? h.get('marca') : '';
    state.tipo = tipoBySlug.has(h.get('tipo')) ? h.get('tipo') : '';
    state.color = colorBySlug.has(h.get('color')) ? h.get('color') : '';
    state.q = h.get('q') || '';
    state.ver = h.get('ver') || '';
    state.p = prodById.has(h.get('p')) ? h.get('p') : '';
    state.sort = h.get('orden') || '';
    $('#q').value = state.q;
    $('#sort').value = state.sort;
  }
  function go(patch, replace) {
    Object.assign(state, patch);
    const s = hashFor(state);
    if (replace) {
      history.replaceState(null, '', s ? '#' + s : location.pathname + location.search);
      render();
    } else if (('#' + s) === location.hash || (!s && !location.hash)) {
      render();
    } else {
      location.hash = s;
    }
  }

  /* ---------- landing ---------- */
  function renderClubLinks() {
    const on = !!(cfg.club && cfg.club.activo && cfg.club.publicado);
    ['#navClub', '#clubTeaser'].forEach((sel) => { const el = $(sel); if (el) el.hidden = !on; });
  }
  function renderHome() {
    renderClubLinks();
    const hs = $('#heroStats');
    if (hs) hs.innerHTML = `<b>${data.products.length.toLocaleString('es-AR')}</b> productos · <b>${data.brands.length}</b> marcas · <b>${data.tipos.length}</b> secciones`;
    const countOf = (slug) => data.products.reduce((n, p) => n + (p.brandSlug === slug ? 1 : 0), 0);
    const doorImg = (sel, src) => {
      const ph = document.querySelector(sel);
      if (ph) {
        ph.style.backgroundImage = `linear-gradient(180deg,rgba(5,5,5,.14),rgba(5,5,5,.26) 55%,rgba(5,5,5,.52)),url("${src}")`;
        ph.style.backgroundSize = 'cover';
        ph.style.backgroundPosition = 'center';
      }
    };
    doorImg('.door.s .ph', 'img/hero-stock.webp');
    doorImg('.door.e .ph', 'img/hero-encargues.webp');
    const brandList = [...data.brands].sort((a, b) => countOf(b.slug) - countOf(a.slug) || a.name.localeCompare(b.name, 'es'));
    const mq = $('#brandMarquee');
    if (mq) {
      const mtile = (b, dup) => {
        const a = document.createElement('a');
        a.className = 'mtile'; a.href = `#marca=${b.slug}`; a.title = b.name;
        if (dup) { a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; }
        a.innerHTML = `<img loading="lazy" decoding="async" src="${esc(b.logo || `logos/${b.slug}.webp`)}" alt="${dup ? '' : esc(b.name)}">`;
        a.firstChild.addEventListener('error', () => a.remove(), { once: true });
        return a;
      };
      mq.replaceChildren(...brandList.map((b) => mtile(b, false)), ...brandList.map((b) => mtile(b, true)));
      const bar = mq.parentElement;
      const scrollBar = matchMedia('(hover:none)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (bar && scrollBar && !bar.dataset.loopBound) {
        bar.dataset.loopBound = '1';
        bar.addEventListener('scroll', () => {
          const h = bar.scrollWidth / 2;
          if (h > 0 && bar.scrollLeft >= h) bar.scrollLeft -= h;
        }, { passive: true });
      }
    }
    const fresh = newest();
    $('#featured').replaceChildren(...fresh.slice(0, 20).map(homeCard));
    renderHero(fresh);
    renderCircles();
    renderBrandTabs(brandList);
    buildCatRows();
    renderExtras();
    markReveals();
    sweepImgs();
  }

  /* ---------- home: tarjeta, hero, círculos y pestañas ---------- */
  // lo último cargado de cada marca (num más alto), mezclado entre marcas
  function newest() {
    const by = new Map();
    data.products.forEach((p) => { if (!by.has(p.brandSlug)) by.set(p.brandSlug, []); by.get(p.brandSlug).push(p); });
    const top = [];
    by.forEach((g) => top.push(...g.sort((a, b) => (b.num ?? 0) - (a.num ?? 0)).slice(0, 4)));
    return interleave(top);
  }
  const QA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/></svg>';
  function homeCard(p) {
    const a = document.createElement('a');
    a.className = 'card hc'; a.href = `#p=${p.id}`;
    const inCart = !!cartEntry(p.id);
    a.innerHTML = `<span class="ph"><img loading="lazy" decoding="async" src="${esc(p.thumb)}" alt="${esc(p.name)}">${encBadge}` +
      `<button type="button" class="qa${inCart ? ' in' : ''}" data-id="${esc(p.id)}" aria-label="${inCart ? `Tu pedido tiene ${esc(p.name)}` : `Agregar ${esc(p.name)} a tu pedido`}">${QA_SVG}</button></span>` +
      `<span class="bm">${esc(p.brand)}</span><span class="nm">${esc(p.name)}</span>` +
      `<span class="hp">${priceSpan(p)}</span>${cashLine(p)}`;
    return a;
  }
  // agregar rápido desde cualquier tarjeta de la home
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.hc .qa'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const id = b.dataset.id;
    if (cartEntry(id)) { openCart(); return; }
    addToCart(id);
    document.querySelectorAll(`.hc .qa[data-id="${CSS.escape(id)}"]`).forEach((x) => x.classList.add('in'));
  }, true);

  function renderHero(fresh) {
    const sub = $('#h2Sub');
    if (sub) sub.textContent = `Más de ${(Math.floor(data.products.length / 100) * 100).toLocaleString('es-AR')} productos de ${data.brands.length} marcas, por encargue a todo el país.`;
    const tr = $('#h2Track'); if (!tr) return;
    const pill = (p, dup) => {
      const a = document.createElement('a');
      a.className = 'h2pill'; a.href = `#p=${p.id}`;
      if (dup) { a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; }
      const pr = unitArs(p);
      a.innerHTML = `<img loading="lazy" decoding="async" src="${esc(p.thumb)}" alt=""><span><b>${esc(p.name)}</b><small>${pr ? fmtArs(pr) : esc(p.brand)}</small></span><i aria-hidden="true">→</i>`;
      return a;
    };
    const items = fresh.slice(0, 14);
    tr.replaceChildren(...items.map((p) => pill(p, false)), ...items.map((p) => pill(p, true)));
    tr.style.setProperty('--dur', `${items.length * 4.5}s`);
  }

  // cada círculo va pasando por fotos de su categoría
  let circleTimer;
  function renderCircles() {
    const box = $('#circles'); if (!box) return;
    const sets = data.tipos.map((t) => {
      const pics = interleave(data.products.filter((p) => p.tipoSlug === t.slug)).slice(0, 5).map((p) => p.thumb);
      const a = document.createElement('a');
      a.className = 'circ'; a.href = `#tipo=${t.slug}`;
      a.innerHTML = `<span class="cimg">${pics.map((src, i) => `<img ${i ? 'loading="lazy" ' : ''}decoding="async" src="${esc(src)}" alt=""${i ? '' : ' class="on"'}>`).join('')}</span>` +
        `<b>${esc(t.name)}</b><small>${t.count}</small>`;
      return a;
    });
    box.replaceChildren(...sets);
    clearInterval(circleTimer);
    if (reduceMotion) return;
    let tick = 0;
    circleTimer = setInterval(() => {
      if (document.hidden || !isHome()) return;
      tick++;
      box.querySelectorAll('.circ').forEach((c, i) => {
        if ((tick + i) % 3) return; // no cambian todos juntos
        const imgs = c.querySelectorAll('img'); if (imgs.length < 2) return;
        const k = [...imgs].findIndex((im) => im.classList.contains('on'));
        imgs[k].classList.remove('on'); imgs[(k + 1) % imgs.length].classList.add('on');
      });
    }, 1100);
  }

  function renderBrandTabs(brandList) {
    const bar = $('#btBar'), rail = $('#btRail'); if (!bar || !rail) return;
    const brands = brandList.slice(0, 8);
    const show = (b, focus) => {
      bar.querySelectorAll('button').forEach((x) => { const on = x.dataset.slug === b.slug; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; if (on && focus) x.focus(); });
      const items = data.products.filter((p) => p.brandSlug === b.slug).sort((a, c) => (c.num ?? 0) - (a.num ?? 0)).slice(0, 16);
      rail.replaceChildren(...items.map(homeCard));
      rail.scrollLeft = 0;
      $('#btMore').href = `#marca=${b.slug}`;
      $('#btMore').textContent = `Ver todo ${b.name} →`;
      sweepImgs();
    };
    bar.replaceChildren(...brands.map((b) => {
      const x = document.createElement('button');
      x.type = 'button'; x.role = 'tab'; x.dataset.slug = b.slug; x.textContent = b.name;
      x.addEventListener('click', () => { show(b); track('brand_tab', { marca: b.slug }); });
      return x;
    }));
    bar.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = brands.findIndex((b) => b.slug === bar.querySelector('[aria-selected="true"]')?.dataset.slug);
      show(brands[(i + (e.key === 'ArrowRight' ? 1 : brands.length - 1)) % brands.length], true);
    });
    const scroll = (dir) => rail.scrollBy({ left: dir * Math.round(rail.clientWidth * 0.85), behavior: 'smooth' });
    $('#btPrev').onclick = () => scroll(-1);
    $('#btNext').onclick = () => scroll(1);
    show(brands[0]);
  }

  /* ---------- reseñas / colecciones (se llenan desde config.json) ---------- */
  function renderExtras() {
    const rw = $('#reviewsWrap');
    if (rw) {
      const resenas = (Array.isArray(cfg.resenas) ? cfg.resenas : []).filter((r) => r && (r.texto || r.text));
      if (resenas.length) {
        const grid = document.createElement('div'); grid.className = 'revgrid';
        resenas.forEach((r) => {
          const n = Math.max(1, Math.min(5, Number(r.estrellas ?? r.stars) || 5));
          const d = document.createElement('div'); d.className = 'rev';
          const st = document.createElement('span'); st.className = 'stars'; st.setAttribute('aria-hidden', 'true'); st.textContent = '★'.repeat(n) + '☆'.repeat(5 - n);
          const tx = document.createElement('p'); tx.textContent = r.texto || r.text || '';
          const nm = document.createElement('b'); nm.textContent = r.nombre || r.name || '';
          d.append(st, tx, nm); grid.append(d);
        });
        const h = document.createElement('h2'); h.className = 'sec'; h.innerHTML = '<span aria-hidden="true">✦</span> Opiniones';
        rw.replaceChildren(h, grid); rw.hidden = false;
      } else rw.hidden = true;
    }
    const cw = $('#colsWrap');
    if (cw) {
      const cols = (Array.isArray(cfg.colecciones) ? cfg.colecciones : []).filter((c) => c && (c.titulo || c.title));
      if (cols.length) {
        const grid = document.createElement('div'); grid.className = 'cols';
        cols.forEach((c) => {
          const a = document.createElement('a'); a.className = 'col'; a.href = c.href || c.url || '#ver=todo';
          const ph = document.createElement('span'); ph.className = 'ph';
          if (c.img) ph.style.backgroundImage = `url("${c.img}")`;
          const lb = document.createElement('span'); lb.className = 'lb2';
          const b = document.createElement('b'); b.textContent = c.titulo || c.title || '';
          lb.append(b);
          const sub = c.texto || c.sub;
          if (sub) { const s = document.createElement('small'); s.textContent = sub; lb.append(s); }
          a.append(ph, lb); grid.append(a);
        });
        const h = document.createElement('h2'); h.className = 'sec'; h.innerHTML = '<span aria-hidden="true">✦</span> Colecciones';
        cw.replaceChildren(h, grid); cw.hidden = false;
      } else cw.hidden = true;
    }
  }

  /* ---------- filas por categoría ---------- */
  const HOME_CATS = ['zapatillas', 'buzos', 'camperas', 'remeras'];
  function buildCatRows() {
    const wrap = $('#catRows'); if (!wrap) return;
    const card = homeCard;
    wrap.replaceChildren(...HOME_CATS.map((slug) => {
      const t = tipoBySlug.get(slug); if (!t) return null;
      const items = interleave(data.products.filter((p) => p.tipoSlug === slug)).slice(0, 16);
      if (!items.length) return null;
      const s = document.createElement('section');
      s.className = 'catrow';
      s.innerHTML =
        `<div class="sech"><h2 class="sec"><span aria-hidden="true">✦</span> ${esc(t.name)}</h2>` +
        `<a class="seemore" href="#tipo=${slug}">Ver todo →</a></div>` +
        `<div class="relwrap2"><div class="rail"></div>` +
        `<button type="button" class="railbtn prev" aria-label="Ver anteriores">‹</button>` +
        `<button type="button" class="railbtn next" aria-label="Ver siguientes">›</button></div>`;
      const rail = s.querySelector('.rail');
      rail.replaceChildren(...items.map(card));
      const scroll = (dir) => rail.scrollBy({ left: dir * Math.round(rail.clientWidth * 0.85), behavior: 'smooth' });
      s.querySelector('.railbtn.prev').addEventListener('click', () => scroll(-1));
      s.querySelector('.railbtn.next').addEventListener('click', () => scroll(1));
      return s;
    }).filter(Boolean));
  }

  /* ---------- chips ---------- */
  function chip(label, count, pressed, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip';
    b.setAttribute('aria-pressed', pressed);
    b.innerHTML = `${esc(label)}${count != null ? ` <small>${count}</small>` : ''}`;
    b.addEventListener('click', onClick);
    return b;
  }
  function renderChips() {
    const byBrand = data.products.filter((p) => (!state.brand || p.brandSlug === state.brand) && (!state.color || p._c.includes(state.color)));
    const byTipo = data.products.filter((p) => (!state.tipo || p.tipoSlug === state.tipo) && (!state.color || p._c.includes(state.color)));
    const tCount = new Map(), bCount = new Map();
    byBrand.forEach((p) => tCount.set(p.tipoSlug, (tCount.get(p.tipoSlug) || 0) + 1));
    byTipo.forEach((p) => bCount.set(p.brandSlug, (bCount.get(p.brandSlug) || 0) + 1));

    const tr = $('#tipoRow'); tr.replaceChildren();
    const lab = (t) => { const s = document.createElement('span'); s.className = 'rowlab'; s.textContent = t; return s; };
    tr.append(lab('Tipo'), chip('Todo', byBrand.length, !state.tipo, () => go({ tipo: '', ver: 'todo' })));
    data.tipos.filter((t) => tCount.has(t.slug)).forEach((t) =>
      tr.append(chip(t.name, tCount.get(t.slug), state.tipo === t.slug, () => go({ tipo: t.slug, ver: 'todo' }))));

    const cr = $('#colorRow'); cr.replaceChildren();
    const cCount = new Map();
    data.products.forEach((p) => {
      if ((state.brand && p.brandSlug !== state.brand) || (state.tipo && p.tipoSlug !== state.tipo)) return;
      p._c.forEach((c) => cCount.set(c, (cCount.get(c) || 0) + 1));
    });
    cr.append(lab('Color'), chip('Todos', null, !state.color, () => go({ color: '', ver: 'todo' })));
    COLORES.filter(([n]) => cCount.has(colorSlug(n))).forEach(([n, hex]) => {
      const sl = colorSlug(n);
      const b = chip(n, cCount.get(sl), state.color === sl, () => go({ color: state.color === sl ? '' : sl, ver: 'todo' }));
      const sw = document.createElement('i'); sw.className = 'sw'; sw.style.background = hex; sw.setAttribute('aria-hidden', 'true');
      b.prepend(sw);
      cr.append(b);
    });

    const br = $('#brandRow'); br.replaceChildren();
    br.append(lab('Marca'), chip('Todas', byTipo.length, !state.brand, () => go({ brand: '', ver: 'todo' })));
    data.brands.filter((b) => bCount.has(b.slug)).forEach((b) =>
      br.append(chip(b.name, bCount.get(b.slug), state.brand === b.slug, () => go({ brand: b.slug, ver: 'todo' }))));
  }

  /* flechas para mover las filas de filtros con el mouse (en el celular se desliza con el dedo) */
  document.querySelectorAll('.rows .row').forEach((row) => {
    const wrap = document.createElement('div'); wrap.className = 'rw';
    row.replaceWith(wrap); wrap.append(row);
    const mk = (dir) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = `rarr ${dir}`; b.hidden = true;
      b.setAttribute('aria-label', `${row.getAttribute('aria-label')}: ver ${dir === 'l' ? 'anteriores' : 'siguientes'}`);
      b.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" d="${dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;
      b.addEventListener('click', () => row.scrollBy({ left: (dir === 'l' ? -1 : 1) * row.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }));
      return b;
    };
    const l = mk('l'), r = mk('r');
    wrap.append(l, r);
    const sync = () => {
      l.hidden = row.scrollLeft < 4;
      r.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
    };
    row.addEventListener('scroll', sync, { passive: true });
    new ResizeObserver(sync).observe(row);
    new MutationObserver(sync).observe(row, { childList: true });
    sync();
  });

  /* ---------- lista ---------- */
  function interleave(items) {
    const groups = new Map();
    items.forEach((p) => { if (!groups.has(p.brandSlug)) groups.set(p.brandSlug, []); groups.get(p.brandSlug).push(p); });
    const arr = [...groups.values()], out = [];
    for (let i = 0; out.length < items.length; i++) arr.forEach((g) => { if (g[i]) out.push(g[i]); });
    return out;
  }
  function onePerBrand() {
    const groups = new Map();
    data.products.forEach((p) => { if (!groups.has(p.brandSlug)) groups.set(p.brandSlug, []); groups.get(p.brandSlug).push(p); });
    const out = [];
    groups.forEach((g) => out.push(g[Math.floor(Math.random() * g.length)]));
    return interleave(out);
  }
  function filter() {
    const tokens = norm(state.q).split(/\s+/).filter(Boolean);
    let items = data.products.filter((p) =>
      (state.ver !== 'stock' || p.price != null || p.usd != null) &&
      (!state.brand || p.brandSlug === state.brand) &&
      (!state.tipo || p.tipoSlug === state.tipo) &&
      (!state.color || p._c.includes(state.color)) &&
      tokens.every((t) => p._s.includes(t)));
    if (state.sort === 'new') {
      items = [...items].sort((a, b) => (b.num ?? 0) - (a.num ?? 0) || a.name.localeCompare(b.name, 'es'));
    } else if (state.sort === 'az') {
      items = [...items].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    } else if (state.sort === 'price-asc' || state.sort === 'price-desc') {
      const dir = state.sort === 'price-asc' ? 1 : -1;
      items = [...items].sort((a, b) => {
        if (a.price == null && b.price == null) return a.name.localeCompare(b.name, 'es');
        if (a.price == null) return 1;
        if (b.price == null) return -1;
        return dir * (a.price - b.price) || a.name.localeCompare(b.name, 'es');
      });
    } else if (!state.brand) {
      items = interleave(items);
    }
    return items;
  }
  /* ---------- en stock ----------
     Lo que ya está en el local (data/stock.json, con precio y disponibilidad al día desde /api/stock).
     `catalogo` lista los productos de acá que son esa misma prenda. */
  let enStock = []; const stockDe = new Map();
  const OTROS = { remeras: 'remera tee camiseta', shorts: 'short jort bermuda pantalon corto', boxers: 'boxer calzoncillo ropa interior', medias: 'media soquete sock', cinturones: 'cinturon cinto belt', bandolera: 'bandolera rinonera bolso bolsito morral bag', gorras: 'gorra cap trucker', collares: 'collar cadena cadenita necklace', anillo: 'anillo ring' };
  const talleStock = (d) => d.medida ? `medida ${d.medida.toLowerCase()}` : d.talles.length ? `${d.talles.length > 1 ? 'talles' : 'talle'} ${d.talles.map((t) => t.t).join(' y ')}` : 'talle único';
  const buscarStock = () => {
    const tokens = norm(state.q).split(/\s+/).filter(Boolean), marca = state.brand && brandBySlug.get(state.brand)?.name;
    if (!tokens.length && !marca) return [];
    return enStock.filter((d) => (!marca || d.marca === marca) && (!state.tipo || d.tipo === state.tipo) && !state.color && tokens.every((t) => d._s.includes(t)));
  };
  function pintarStock() {
    const caja = $('#enStock'), hay = buscarStock(); caja.hidden = !hay.length;
    $('#esLista').replaceChildren(...hay.map((d) => {
      const a = document.createElement('a'); a.className = 'esi'; a.href = `stock#${d.id}`;
      a.innerHTML = `<img loading="lazy" decoding="async" width="96" height="120" src="${esc(d.fotos[0].replace(/(\/f-[^/]+)\.webp$/, '$1-s.webp'))}" alt=""><span><span class="esn">${esc(d.nombre)}</span><span class="est">${esc(talleStock(d))}</span><b>${fmtPesos(d.precio)}</b></span>`;
      a.addEventListener('click', () => track('stock_desde_catalogo', { product: d.id, desde: 'busqueda' }));
      return a;
    }));
    return hay.length;
  }
  function marcarStock(el, p) {
    const d = stockDe.get(p.id); if (!d) return;
    const bd = el.querySelector('.bd'); bd.textContent = 'En stock'; bd.classList.add('si');
    const l = document.createElement('span'); l.className = 'cash hay'; l.innerHTML = `En stock: ${esc(talleStock(d))}, <b>${fmtPesos(d.precio)}</b>`; el.append(l);
  }
  const pintarFichaStock = (p) => {
    const d = stockDe.get(p.id), a = $('#dDisp'); a.hidden = !d; if (!d) return;
    a.href = `stock#${d.id}`; a.innerHTML = `<span><b>En stock para llevar ya</b><span>${esc(talleStock(d))}, ${fmtPesos(d.precio)}</span></span><span class="ir">Ver y comprar</span>`;
  };
  (async () => {
    try {
      const vivo = fetch('/api/stock', { signal: AbortSignal.timeout?.(6000) }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
      const { items } = await fetch('data/stock.json').then((r) => r.json()), al = await vivo;
      enStock = items.map((d) => ({ ...d, ...al[d.id] })).filter((d) => !d.agotado && d.link);
      enStock.forEach((d) => { if (d.con?.length) d.talles = d.talles.filter((t) => d.con.includes(t.t)); });
      enStock.forEach((d) => {
        d._s = norm([d.nombre, d.marca, d.tipo, OTROS[d.tipo] || '', d.talles.map((t) => t.t).join(' '), 'stock'].join(' '));
        (d.catalogo || []).forEach((id) => { stockDe.set(id, d); });
      });
      // la grilla ya puede estar dibujada: se completa sin volver a armarla
      document.querySelectorAll('#grid .tile').forEach((t) => { const p = list[+t.dataset.i]; if (p) marcarStock(t, p); });
      if (!isHome()) { const n = pintarStock(); if (n) $('#empty').hidden = true; }
      if (dlg.open && list[cur]) pintarFichaStock(list[cur]);
    } catch { /* sin datos de stock el catálogo sigue igual */ }
  })();
  function tile(p, i) {
    const d = document.createElement('div');
    d.className = 'tile'; d.dataset.i = i; d.setAttribute('role', 'button'); d.setAttribute('tabindex', '0');
    const inCart = !!cartEntry(p.id);
    d.innerHTML =
      `<span class="ph"><img loading="lazy" decoding="async" src="${esc(p.thumb)}" alt="">${encBadge}` +
      `<button type="button" class="qa${inCart ? ' in' : ''}" data-i="${i}" aria-label="${inCart ? `Tu pedido tiene ${esc(p.name)}. Tocalo para verlo.` : `Agregar ${esc(p.name)} a tu pedido`}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 2h12a1 1 0 0 1 1 1v1h2a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2V3a1 1 0 0 1 1-1Zm0 4H4v14h16V6h-2v1H6V6Zm2-2v3h8V4H8Z"/></svg></button></span>` +
      `<span class="nm">${esc(p.name)}</span>` +
      `<span class="meta"><span class="bm">${esc(p.brand)}</span>${p.num != null ? `<span>#${p.num}</span>` : ''}${priceSpan(p)}</span>` +
      cashLine(p);
    d.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); }
    });
    marcarStock(d, p);
    return d;
  }
  let entrada = false; // true justo después de buscar o filtrar: los primeros resultados entran escalonados
  function more() {
    if (shown >= list.length) return;
    const frag = document.createDocumentFragment();
    const anim = entrada && cfg.animaciones3d !== false && !reduceMotion; entrada = false;
    list.slice(shown, shown + PAGE).forEach((p, k) => {
      const t = tile(p, shown + k);
      if (anim && k < 12) { t.classList.add('rin'); t.style.setProperty('--d', k * 45 + 'ms'); t.addEventListener('animationend', () => t.classList.remove('rin'), { once: true }); }
      frag.append(t);
    });
    shown = Math.min(shown + PAGE, list.length);
    $('#grid').append(frag);
    sweepImgs();
  }
  new IntersectionObserver((e) => { if (e[0].isIntersecting) more(); }, { rootMargin: '900px' }).observe($('#sentinel'));

  function buildList() {
    list = filter(); shown = 0; entrada = true;
    $('#grid').replaceChildren();
    const n = list.length;
    $('#count').textContent = n ? `${n.toLocaleString('es-AR')} ${n === 1 ? 'producto' : 'productos'}${tcFijo > 0 ? ' · precios en USD · ' + blueTxt() : ''}` : '';
    const hayStock = pintarStock();
    $('#empty').hidden = n > 0 || hayStock > 0;
    if (!n) $('#emptyMsg').textContent = state.ver === 'stock'
      ? 'Todavía no hay productos con precio publicado. Escribinos por WhatsApp o Instagram y lo conseguimos.'
      : state.q
        ? `No encontramos nada para “${state.q}”. Probá con otra palabra o sacá los filtros.`
        : 'No hay productos con esos filtros.';
    more();
  }

  /* ---------- tema por marca ---------- */
  const brandColorCache = new Map();
  function brandColor(slug) {
    if (brandColorCache.has(slug)) return brandColorCache.get(slug);
    const b = brandBySlug.get(slug);
    const src = b && (b.logo || `logos/${slug}.webp`);
    const pr = new Promise((resolve) => {
      if (!src) return resolve(null);
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => {
        try {
          const S = 32, c = document.createElement('canvas');
          c.width = c.height = S;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(im, 0, 0, S, S);
          const d = ctx.getImageData(0, 0, S, S).data;
          let r = 0, g = 0, bl = 0, w = 0, ar = 0, ag = 0, ab = 0, an = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 24) continue;
            const R = d[i], G = d[i + 1], B = d[i + 2];
            ar += R; ag += G; ab += B; an++;
            const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
            const sat = mx ? (mx - mn) / mx : 0;
            const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
            if (sat > 0.16 && lum > 0.14 && lum < 0.9) {
              const k = sat * (1 - Math.abs(lum - 0.5));
              r += R * k; g += G * k; bl += B * k; w += k;
            }
          }
          let col = null;
          if (w > 0.5) col = [r / w, g / w, bl / w];
          else if (an) col = [ar / an, ag / an, ab / an];
          resolve(col ? col.map((v) => Math.max(0, Math.min(255, Math.round(v)))) : null);
        } catch { resolve(null); }
      };
      im.onerror = () => resolve(null);
      im.src = src;
    });
    brandColorCache.set(slug, pr);
    return pr;
  }
  let brandThemeSlug = '';
  function applyBrandTheme() {
    const slug = state.brand && brandBySlug.has(state.brand) ? state.brand : '';
    if (slug === brandThemeSlug) return;
    brandThemeSlug = slug;
    const hero = $('#catBrand');
    if (!slug) {
      document.body.classList.remove('brand-theme', 'brand-color');
      if (hero) hero.hidden = true;
      return;
    }
    const b = brandBySlug.get(slug);
    document.body.classList.add('brand-theme');
    document.body.classList.remove('brand-color');
    if (hero) {
      const lg = $('#cbLogo');
      lg.hidden = false;
      lg.src = b.logo || `logos/${slug}.webp`;
      lg.onerror = () => { lg.hidden = true; };
      $('#cbName').textContent = b.name;
      $('#cbCount').textContent = b.count ? `${b.count.toLocaleString('es-AR')} productos` : 'Colección';
      hero.hidden = false;
    }
    brandColor(slug).then((col) => {
      if (slug !== brandThemeSlug || !col) return;
      const rt = document.documentElement.style;
      rt.setProperty('--brand-rgb', col.join(','));
      rt.setProperty('--brand-rgb-2', col.map((v) => Math.min(255, Math.round(v * 1.7 + 46))).join(','));
      document.body.classList.add('brand-color');
    });
  }

  function render(keepScroll) {
    const home = isHome();
    document.body.dataset.view = home ? 'home' : 'cat';
    applyBrandTheme();
    buildHeaderMenus();
    const bits = [];
    if (state.q) bits.push(`“${state.q}”`);
    if (state.tipo && tipoBySlug.get(state.tipo)) bits.push(tipoBySlug.get(state.tipo).name);
    if (state.color && colorBySlug.get(state.color)) bits.push(colorBySlug.get(state.color).name);
    if (state.brand && brandBySlug.get(state.brand)) bits.push(brandBySlug.get(state.brand).name);
    document.title = bits.length
      ? `${bits.join(' · ')} — Supply BA`
      : 'Supply BA — Catálogo de ropa y zapatillas | Encargue y stock';
    if (home) {
      if (dlg.open) dlg.close();
    } else {
      renderChips();
      buildList();
      if (state.p) {
        let idx = list.findIndex((x) => x.id === state.p);
        if (idx < 0 && data.products.some((x) => x.id === state.p)) {
          state.brand = state.tipo = state.color = state.q = ''; state.ver = 'todo';
          renderChips(); buildList();
          idx = list.findIndex((x) => x.id === state.p);
        }
        if (idx >= 0) {
          while (shown <= idx + 6 && shown < list.length) more();
          open(idx, true);
        } else state.p = '';
      } else if (dlg.open) dlg.close();
    }
    const outfitHash = new URLSearchParams(location.hash.slice(1)).has('outfit');
    if (!keepScroll && !state.p && !outfitHash) window.scrollTo({ top: 0 });
  }

  /* ---------- ficha ---------- */
  const dlg = $('#dlg');
  let fichaPush = false;
  const toast = (t, act) => {
    const el = $('#toast'); if (!el) return;
    el.textContent = t;
    el.classList.toggle('act', !!act);
    el.onclick = act ? () => { act(); el.classList.remove('on'); } : null;
    el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), act ? 5200 : 3200);
  };
  function open(i, fromHash) {
    const p = list[i]; if (!p) return;
    cur = i;
    track('select_item', { product: p.id, content_name: p.name, categoria: p.tipo, marca: p.brand });
    if (!fromHash) {
      state.p = p.id;
      // al abrir la ficha desde la grilla se suma una entrada: "Atrás" la cierra en vez de salir del catálogo
      if (dlg.open) history.replaceState(null, '', '#' + hashFor(state));
      else { history.pushState(null, '', '#' + hashFor(state)); fichaPush = true; }
    }
    $('#dName').textContent = p.name;
    const kind = p.tipo && p.tipo !== 'Otros' ? p.tipo : (p.category !== 'General' ? p.category : '');
    $('#dSub').textContent = [kind, p.num != null ? `#${p.num}` : ''].filter(Boolean).join(' · ');
    const bl = $('#dBrand');
    if (p.brandSlug && brandBySlug.has(p.brandSlug)) {
      bl.hidden = false; bl.textContent = p.brand; bl.dataset.slug = p.brandSlug;
    } else { bl.hidden = true; }
    const pr = $('#dPrice'); pr.hidden = !priceSpan(p); if (!pr.hidden) pr.innerHTML = priceSpan(p) + (tcFijo > 0 && p.price > 0 ? `<small class="blueeq">≈ ${fmtPesos(p.price * tcFijo)} · ${blueTxt()}</small>` : '');
    pintarFichaStock(p);
    const dc = $('#dCash'); const cl = cashLine(p, 'dcash'); dc.hidden = !cl; dc.innerHTML = cl;
    const tl = $('#dTalles'); selTalle = '';
    if (p.talles) {
      tl.hidden = false; tl.replaceChildren();
      const lab = document.createElement('span'); lab.className = 'tl'; lab.textContent = 'Talles:'; tl.append(lab);
      const chips = expandTalles(p.talles);
      if (chips) {
        chips.forEach((v) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'tchip'; b.dataset.v = v; b.textContent = v;
          b.addEventListener('click', () => setSelTalle(v));
          tl.append(b);
        });
      } else {
        const lab2 = document.createElement('span'); lab2.className = 'tl'; lab2.textContent = p.talles === 'DEPENDE PROVEEDOR' ? 'A confirmar por chat' : p.talles; tl.append(lab2);
      }
    } else tl.hidden = true;
    const img = $('#dImg'); img.alt = p.name; img.src = p.thumb;
    const full = new Image(); full.onload = () => { if (cur === i) img.src = p.img; }; full.src = p.img;
    $('#dWa').href = `${waBase}?text=${encodeURIComponent(message(p))}`;
    syncAdd();
    const rw = $('#dRelWrap');
    rw.hidden = true;
    const rel = data.products.filter((x) => x.tipoSlug && x.tipoSlug === p.tipoSlug && x.id !== p.id);
    if (rel.length) {
      const pick = interleave(rel).slice(0, matchMedia('(min-width:800px)').matches ? 4 : 8);
      $('#dRel').replaceChildren(...pick.map((q) => {
        const a = document.createElement('a');
        a.className = 'card'; a.href = `#p=${q.id}`;
        a.innerHTML = `<span class="ph"><img loading="lazy" decoding="async" src="${esc(q.thumb)}" alt="${esc(q.name)}"></span><span class="nm">${esc(q.name)}</span><span class="bm">${esc(q.brand)}</span>`;
        return a;
      }));
      rw.hidden = false;
    }
    $('#dIg').href = igUrl;
    const ld = $('#ldProduct');
    if (ld) {
      const seller = { '@type': 'Organization', name: 'Supply BA' };
      const offer = {
        '@type': 'Offer', priceCurrency: cfg.moneda || 'ARS', availability: 'https://schema.org/PreOrder',
        itemCondition: 'https://schema.org/NewCondition', url: location.href, seller,
      };
      if (p.price != null) offer.price = p.price;
      const imgs = [new URL(p.thumb, location.href).href];
      if (p.img && p.img !== p.thumb) imgs.push(new URL(p.img, location.href).href);
      ld.textContent = JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Product',
        name: p.name,
        brand: { '@type': 'Brand', name: p.brand },
        category: p.tipo || p.category || undefined,
        sku: p.num != null ? String(p.num) : p.id,
        image: imgs,
        description: `${p.name} — ${p.brand}${p.tipo ? ' · ' + p.tipo : ''}. Disponible por encargue en Supply BA.`,
        offers: offer,
      });
    }
    $('#prev').disabled = i <= 0; $('#next').disabled = i >= list.length - 1;
    if (!dlg.open) { dlg.showModal(); document.body.classList.add('lock'); dlg.scrollTop = 0; morphToFicha(); }
    dlg.scrollTop = 0;
    if (i + 1 >= shown - 6) more();
  }
  $('#dIg').addEventListener('click', () => {
    const p = list[cur]; if (!p) return;
    navigator.clipboard?.writeText(message(p)).then(
      () => toast('Copiamos el pedido. Pegalo en el chat de Instagram.'),
      () => toast('Abrí el chat y escribinos el nombre del producto.'));
  });
  $('#dStock').addEventListener('click', () => {
    const p = list[cur]; if (p) track('ver_stock', { product: p.id });
  });
  $('#grid').addEventListener('click', (e) => {
    if (e.target.closest('.qa')) {
      const t = e.target.closest('.qa'); const p = list[+t.dataset.i]; if (!p) return;
      if (cartEntry(p.id)) openCart(); else addToCart(p.id);
      return;
    }
    const t = e.target.closest('.tile'); if (t) open(+t.dataset.i);
  });
  $('#close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => {
    if (!$('#cart').open) document.body.classList.remove('lock'); cur = -1;
    if (state.p) {
      state.p = '';
      if (new URLSearchParams(location.hash.slice(1)).has('p')) {
        if (fichaPush) { fichaPush = false; history.back(); return; }
        const s = hashFor(state);
        history.replaceState(null, '', s ? '#' + s : location.pathname + location.search);
      }
    }
    fichaPush = false;
  });
  $('#cartClose').addEventListener('click', () => $('#cart').close());
  $('#cart').addEventListener('click', (e) => { if (e.target === $('#cart')) $('#cart').close(); });
  $('#cart').addEventListener('close', () => { if (!dlg.open) document.body.classList.remove('lock'); });
  $('#cartBtn').addEventListener('click', openCart);
  $('#dAdd').addEventListener('click', () => {
    const id = cur >= 0 ? list[cur]?.id : null;
    if (!id) return;
    const was = cartEntry(id);
    addToCart(id, selTalle || undefined);
    if (was) openCart(); else syncAdd();
  });
  $('#citems').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const row = e.target.closest('.citem'); if (!row) return;
    const en = cart[+row.dataset.i]; if (!en) return;
    if (b.dataset.act === 'rm') cart = cart.filter((x) => x !== en);
    else if (b.dataset.act === 'plus') en.q = (en.q || 1) + 1;
    else { en.q = (en.q || 1) - 1; if (en.q < 1) cart = cart.filter((x) => x !== en); }
    saveCart(); renderCart(); badgeQty(); syncAdd();
  });
  $('#citems').addEventListener('input', (e) => {
    const row = e.target.closest('.citem'); const inp = e.target.closest('input');
    if (!row || !inp) return;
    const en = cart[+row.dataset.i]; if (!en) return;
    en.talle = inp.value; saveCart();
  });
  $('#cartExplore').addEventListener('click', () => { $('#cart').close(); location.hash = '#ver=todo'; });
  $('#cartWa').addEventListener('click', (e) => {
    if (!cart.length) { e.preventDefault(); toast('Tu pedido está vacío. Agregá productos desde el catálogo.'); return; }
    track('send_order_whatsapp', { items: cart.length, qty: totalQty(), value: cartTotal().total || undefined, currency: cfg.moneda || 'ARS' });
    toast('Abrimos WhatsApp con tu pedido listo para enviar.');
  });
  $('#dWa').addEventListener('click', () => { const p = list[cur]; if (p) track('whatsapp_product', { product: p.id, categoria: p.tipo, marca: p.brand }); });
  $('#cCopy').addEventListener('click', () => {
    if (!cart.length) { toast('Tu pedido está vacío.'); return; }
    navigator.clipboard?.writeText(cartText()).then(
      () => toast('Copiamos tu pedido. Pegalo donde quieras.'),
      () => toast('No se pudo copiar.'));
  });
  $('#cClear').addEventListener('click', () => {
    if (!cart.length) return;
    cart = []; saveCart(); renderCart(); badgeQty(); syncAdd();
    toast('Vaciaste tu pedido.');
  });
  $('#dShare').addEventListener('click', async () => {
    const p = list[cur]; if (!p) return;
    track('share', { product: p.id });
    const url = productUrl(p);
    try {
      if (navigator.share) await navigator.share({ title: `${p.name} — Supply BA`, text: p.name, url });
      else { await navigator.clipboard.writeText(`${p.name}\n${url}`); toast('Link copiado.'); }
    } catch {}
  });
  $('#dCopy').addEventListener('click', () => {
    const p = list[cur]; if (!p) return;
    const txt = `${p.name}${p.num != null ? ` (#${p.num})` : ''}`;
    navigator.clipboard?.writeText(txt).then(
      () => toast('Copiado: ' + txt),
      () => toast('No se pudo copiar.'));
  });
  $('#dBrand').addEventListener('click', (e) => {
    e.preventDefault();
    const slug = $('#dBrand').dataset.slug;
    if (slug) go({ brand: slug, tipo: '', q: '', p: '', ver: 'todo' });
  });
  $('#prev').addEventListener('click', () => open(cur - 1));
  $('#next').addEventListener('click', () => open(cur + 1));
  document.addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.key === 'ArrowLeft') open(cur - 1);
    if (e.key === 'ArrowRight') open(cur + 1);
  });

  /* ---------- búsqueda e inicio ---------- */
  let t, tBusca;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(t); clearTimeout(tBusca);
    // cuando deja de escribir: qué buscó y si encontró algo
    tBusca = setTimeout(() => { const q = state.q.trim(); if (q.length > 2) track('search', { search_string: q, resultados: list.length + buscarStock().length }); }, 1800);
    t = setTimeout(() => {
      const q = e.target.value.trim();
      go(q ? { q, brand: '', tipo: '', color: '', ver: 'todo' } : { q: '' }, true);
    }, 180);
  });
  /* atajos: "/" enfoca la búsqueda · Esc limpia o sale */
  document.addEventListener('keydown', (e) => {
    const q = $('#q'); if (!q) return;
    const ae = document.activeElement;
    const typing = ae && (/^(input|textarea|select)$/i.test(ae.tagName) || ae.isContentEditable);
    if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault(); q.focus();
    } else if (e.key === 'Escape' && ae === q) {
      if (q.value) { q.value = ''; go({ q: '' }, true); } else { q.blur(); }
    }
  });
  const reset = (e) => {
    e?.preventDefault();
    $('#q').value = '';
    go({ brand: '', tipo: '', color: '', q: '', ver: '' });
  };
  $('#featPrev').addEventListener('click', () => { $('#featured').scrollBy({ left: -360, behavior: 'smooth' }); });
  $('#featNext').addEventListener('click', () => { $('#featured').scrollBy({ left: 360, behavior: 'smooth' }); });
  $('#home').addEventListener('click', reset);
  $('#clear').addEventListener('click', () => { $('#q').value = ''; go({ brand: '', tipo: '', color: '', q: '', ver: 'todo' }); });
  $('#sort').addEventListener('change', (e) => go({ sort: e.target.value, ver: 'todo' }, true));
  window.addEventListener('hashchange', () => { readHash(); render(); });

  /* ---------- barra de anuncios rotativa ---------- */
  (() => {
    const el = $('#tb'); if (!el) return;
    // se editan en config.json → "anuncios"
    const msgs = Array.isArray(cfg.anuncios) && cfg.anuncios.length ? cfg.anuncios : [
      '10% OFF en tu primer encargue · cupón BIENVENIDO10',
      'Envíos a todo el país · con seguimiento',
      'Encargues con seña del 50% · el resto al recibir',
      'Transferencia en ARS o USD',
      'Plazo habitual de 25 a 35 días',
      'Respondemos por WhatsApp todos los días',
    ];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = msgs[0]; return; }
    let k = 0, iv = null;
    const tick = () => {
      el.classList.add('out');
      setTimeout(() => { k = (k + 1) % msgs.length; el.textContent = msgs[k]; el.classList.remove('out'); }, 360);
    };
    const start = () => { if (!iv) iv = setInterval(tick, 4200); };
    const stop = () => { clearInterval(iv); iv = null; };
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    start();
  })();

  /* ---------- guía de talles ---------- */
  (() => {
    const sd = $('#sizeDlg'); if (!sd) return;
    let TALLES = null;
    const tabla = (p) => {
      const box = $('#sizeTable');
      const key = TALLES && p && TALLES.tipos[p.tipo];
      const t = key && TALLES.tablas[key];
      const guide = sd.querySelector('.guide');
      box.hidden = !t; guide.hidden = !!t;
      if (!t) return;
      const mine = new Set(expandTalles(p.talles) || []);
      const nota = TALLES.marcas[p.brandSlug];
      box.innerHTML =
        (nota ? `<p class="snota"><b>${esc(p.brand)}:</b> ${esc(nota)}</p>` : '') +
        `<div class="sscroll"><table><caption>${esc(t.titulo)}${mine.size ? ' · <span>resaltados los talles de este producto</span>' : ''}</caption>` +
        `<thead><tr>${t.columnas.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>` +
        t.filas.map((f) => `<tr${mine.has(f[0]) ? ' class="on"' : ''}>${f.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join('')}</tr>`).join('') +
        '</tbody></table></div>' +
        (t.medir ? `<p class="smedir"><b>Cómo medir:</b> ${esc(t.medir)}</p>` : '');
    };
    $('#dGuide').addEventListener('click', async () => {
      const p = cur >= 0 ? list[cur] : null;
      const txt = p ? `Hola Supply BA! Necesito ayuda con el talle de ${p.name}${p.num != null ? ` (código ${p.num})` : ''}. Mi talle habitual es: ` : 'Hola Supply BA! Necesito ayuda para elegir un talle.';
      $('#sizeWa').href = `${waBase}?text=${encodeURIComponent(txt)}`;
      if (!TALLES) { try { TALLES = await fetch('data/talles.json').then((r) => r.json()); } catch { TALLES = null; } }
      tabla(p);
      sd.showModal();
      track('size_guide', { product: p?.id, categoria: p?.tipo });
    });
    $('#sizeClose').addEventListener('click', () => sd.close());
    sd.addEventListener('click', (e) => { if (e.target === sd) sd.close(); });
  })();


  /* ---------- cotizar un producto (mensaje por WhatsApp) ---------- */
  (() => {
    const dlg = $('#quoteDlg'); if (!dlg) return;
    const el = { form: $('#qForm'), desc: $('#qDesc'), talle: $('#qTalle'), link: $('#qLink'), err: $('#qErr') };
    const aviso = (t) => { el.err.textContent = t; el.err.hidden = !t; };
    let origen = '';

    const abrir = (src) => {
      origen = src || '';
      aviso('');
      if (state.q && !el.desc.value.trim() && src === 'sin_resultados') el.desc.value = `Busco: ${state.q}`;
      if (!dlg.open) dlg.showModal();
      track('quote_open', { source: origen });
    };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.qopen'); if (!b) return;
      e.preventDefault(); abrir(b.dataset.src);
    });
    $('#qClose').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => {
      if (location.hash === '#cotizar') history.replaceState(null, '', location.pathname + location.search);
    });

    el.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = el.desc.value.trim(), t = el.talle.value.trim(), k = el.link.value.trim();
      if (k && !/^https?:\/\/\S+\.\S+/i.test(k)) { aviso('El link tiene que empezar con https:// (copialo entero desde la página).'); el.link.focus(); return; }
      if (!d && !k) { aviso('Contanos qué estás buscando o pegá el link del producto.'); el.desc.focus(); return; }
      aviso('');
      const l = ['Hola Supply BA! Quiero cotizar un producto que no encontré en el catálogo.'];
      if (d) l.push(`Detalle: ${d}`);
      if (t) l.push(`Talle: ${t}`);
      if (k) l.push(`Link: ${k}`);
      const url = `${waBase}?text=${encodeURIComponent(l.join('\n'))}`;
      track('quote_send', { source: origen });
      if (!window.open(url, '_blank', 'noopener')) location.href = url;
      el.desc.value = el.talle.value = el.link.value = '';
      dlg.close();
    });

    // link directo: …/#cotizar (para Instagram, stickers, QR)
    const porHash = () => { if (location.hash === '#cotizar') abrir('link'); };
    porHash(); window.addEventListener('hashchange', porHash);
  })();

  /* ---------- header scroll + volver arriba ---------- */
  (() => {
    const top = document.querySelector('.top');
    const totop = $('#totop');
    const on = () => {
      const y = window.scrollY;
      if (top) top.classList.toggle('is-scrolled', y > 4);
      if (totop) totop.classList.toggle('on', y > 900);
    };
    on(); window.addEventListener('scroll', on, { passive: true });
    if (totop) totop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
  })();

  /* ---------- selector de moneda ARS / USD ---------- */
  (() => {
    const b = $('#curBtn'); if (!b) return;
    const paint = () => {
      b.hidden = !cfg.mostrarPrecios || tcFijo > 0;
      b.textContent = divisa;
      b.title = divisa === 'USD' ? 'Ver precios en pesos (ARS)' : 'Ver precios en dólares (USD)';
    };
    paint();
    b.addEventListener('click', async () => {
      if (divisa === 'ARS') {
        if (!(cotiz.val > 0)) await asegurarCotizacion();
        if (!(cotiz.val > 0)) { toast('No pudimos obtener la cotización del día. Probá más tarde.'); return; }
        divisa = 'USD';
      } else divisa = 'ARS';
      try { localStorage.setItem('supplyba_cur_v1', divisa); } catch {}
      paint();
      render(true);
    });
  })();

  /* ---------- 3D: inclinación de tarjetas siguiendo el mouse (config.animaciones3d) ---------- */
  (() => {
    if (cfg.animaciones3d === false || reduceMotion) return;
    const root = document.documentElement;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) { root.classList.add('fx3dt'); return; }
    root.classList.add('fx3d');
    let el = null, ev = null, raf = 0;
    const paint = () => {
      raf = 0; if (!el || !ev) return;
      const r = el.querySelector('.ph')?.getBoundingClientRect(); if (!r || !r.width) return;
      const x = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      el.style.setProperty('--x', x.toFixed(3)); el.style.setProperty('--y', y.toFixed(3));
      el.style.setProperty('--gx', ((x + 1) * 50).toFixed(1) + '%'); el.style.setProperty('--gy', ((y + 1) * 50).toFixed(1) + '%');
    };
    const soltar = () => { if (!el) return; el.classList.remove('t3d'); el.style.setProperty('--x', '0'); el.style.setProperty('--y', '0'); el = null; };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target.closest?.('.tile, .card.hc');
      if (t !== el) { soltar(); if (t && t.querySelector('.ph')) { el = t; el.classList.add('t3d'); } }
      if (el) { ev = e; if (!raf) raf = requestAnimationFrame(paint); }
    }, { passive: true });
    document.addEventListener('pointerleave', soltar);
    addEventListener('blur', soltar);
    addEventListener('scroll', () => { if (el && ev && !el.matches(':hover')) soltar(); }, { passive: true });
  })();

  /* ---------- aviso: precios en USD al dólar blue (una vez por visita) ---------- */
  (() => {
    const av = $('#aviso'); if (!av) return;
    if (tcFijo > 0) $('#avBlue').textContent = ` (hoy ${fmtPesos(tcFijo)})`;
    let visto = false;
    try { visto = sessionStorage.getItem('supplyba_aviso_v1') === '1'; } catch {}
    const cerrar = () => { try { sessionStorage.setItem('supplyba_aviso_v1', '1'); } catch {} if (av.open) av.close(); };
    $('#avClose').addEventListener('click', cerrar);
    $('#avOk').addEventListener('click', cerrar);
    av.addEventListener('click', (e) => { if (e.target === av) cerrar(); });
    av.addEventListener('close', cerrar);
    if (!visto) { try { av.showModal(); } catch {} }
  })();

  /* ---------- popup de bienvenida (10% en el primer encargue) ---------- */
  (() => {
    const wl = $('#welcome'); if (!wl) return;
    const promo = Object.assign({ activo: true, porcentaje: 10, cupon: 'BIENVENIDO10', titulo: '', texto: '' }, cfg.promo || {});
    if (promo.activo === false) return;
    try { if (localStorage.getItem('supplyba_welcome_v1') === '1') return; } catch {}
    const pct = Number(promo.porcentaje) || 10;
    const code = promo.cupon || 'BIENVENIDO10';
    $('#wTitle').textContent = promo.titulo || `${pct}% OFF en tu primer encargue`;
    $('#wText').textContent = promo.texto || `Es tu primera vez en Supply BA. Te dejamos un ${pct}% de descuento en tu primer encargue: escribinos por WhatsApp y aplicá tu cupón.`;
    $('#wCupon').textContent = code;
    $('#wWa').href = `${waBase}?text=${encodeURIComponent(`Hola Supply BA! Quiero usar el ${pct}% OFF de mi primer encargue (cupón ${promo.cupon || 'BIENVENIDO10'}).`)}`;
    const closeW = () => { try { localStorage.setItem('supplyba_welcome_v1', '1'); } catch {} if (wl.open) wl.close(); };
    $('#wClose').addEventListener('click', closeW);
    $('#wSkip').addEventListener('click', closeW);
    wl.addEventListener('click', (e) => { if (e.target === wl) closeW(); });
    wl.addEventListener('close', closeW); // Escape o botón atrás también cuenta como visto
    $('#wCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(promo.cupon || 'BIENVENIDO10'); toast('Cupón copiado'); }
      catch { toast('Tu cupón es ' + (promo.cupon || 'BIENVENIDO10')); }
    });
    const openW = () => { try { if (!wl.open && !$('#aviso').open && !dlg.open && !$('#cart').open && !$('#quoteDlg').open && !$('#sizeDlg').open) wl.showModal(); } catch {} };
    const deep = () => { const h = new URLSearchParams(location.hash.slice(1)); return h.has('p') || h.has('marca') || h.has('tipo') || h.has('color') || h.has('q') || h.has('outfit') || h.has('ver') || h.has('cotizar'); };
    if (!cart.length && !deep()) {
      // esperar a que la persona vea las puertas Stock/Encargues: abre al scrollear o a los 12 s
      let done = false;
      const fire = () => { if (done) return; done = true; removeEventListener('scroll', onSc); clearTimeout(t); openW(); };
      const onSc = () => { if (scrollY > innerHeight * .9) fire(); };
      const t = setTimeout(fire, 12000);
      addEventListener('scroll', onSc, { passive: true });
      return;
    }
    if (cart.length || !matchMedia('(pointer:fine)').matches) return;
    const onOut = (e) => { if (!e.relatedTarget && e.clientY <= 0) { document.removeEventListener('mouseout', onOut); openW(); } };
    document.addEventListener('mouseout', onOut);
  })();

  /* ================= "Armá tu outfit" ================= */
  (() => {
    const stage = $('#ofStage');
    if (!stage) return;

    const SLOTS = [
      { id: 'top', label: 'Arriba', hint: 'Remera o buzo', tipos: ['Remeras', 'Buzos'] },
      { id: 'outer', label: 'Abrigo', hint: 'Campera', tipos: ['Camperas'] },
      { id: 'bottom', label: 'Abajo', hint: 'Pantalón o short', tipos: ['Pantalones', 'Shorts', 'Faldas'] },
      { id: 'shoes', label: 'Calzado', hint: 'Zapatillas', tipos: ['Zapatillas'] },
      { id: 'head', label: 'Cabeza', hint: 'Gorra o beanie', tipos: ['Gorras', 'Beanies'] },
      { id: 'acc', label: 'Accesorio', hint: 'Cadena, bolso, cinto…', tipos: ['Accesorios', 'Bolsos', 'Riñoneras/Bandoleras'] },
    ];
    const slotById = new Map(SLOTS.map((s) => [s.id, s]));
    const pools = new Map();
    for (const s of SLOTS) { const set = new Set(s.tipos); pools.set(s.id, data.products.filter((p) => set.has(p.tipo))); }

    let COLORS = {};
    let colorsReady = false;
    fetch('data/colors.json').then((r) => r.json()).then((j) => { COLORS = j || {}; colorsReady = true; refreshAll(); if (pickSlot) renderPicker(true); }).catch(() => {});

    const hex2rgb = (h) => { const m = /^#([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const rgb2hsl = (c) => {
      const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
      let h = 0, s = 0;
      if (d) {
        s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
        if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (mx === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
      }
      return [h, s, l];
    };
    const colorOf = (p) => hex2rgb(COLORS[p.id]);

    function pairScore(a, b) {
      const ca = colorOf(a), cb = colorOf(b);
      if (!ca || !cb) return .55;
      const [ha, sa, la] = rgb2hsl(ca), [hb, sb, lb] = rgb2hsl(cb);
      const an = sa < .16 || la > .9 || la < .12;
      const bn = sb < .16 || lb > .9 || lb < .12;
      let s;
      if (an && bn) s = .86;
      else if (an || bn) s = .82;
      else {
        let d = Math.abs(ha - hb); if (d > 180) d = 360 - d;
        if (d <= 22) s = .95; else if (d <= 55) s = .86; else if (d >= 150) s = .72; else if (d >= 110) s = .62; else s = .5;
        s += (1 - Math.abs(sa - sb)) * .05 + (1 - Math.abs(la - lb)) * .05;
      }
      if (a.brandSlug && a.brandSlug === b.brandSlug) s += .05;
      return Math.max(0, Math.min(1, s));
    }
    const othersOf = (cur, except) => SLOTS.map((s) => s.id).filter((id) => id !== except && cur[id]).map((id) => prodById.get(cur[id])).filter(Boolean);
    function candidateScore(cand, cur, except) { const o = othersOf(cur, except); if (!o.length) return .55; return o.reduce((a, x) => a + pairScore(cand, x), 0) / o.length; }
    function outfitScore(cur) {
      const it = SLOTS.map((s) => s.id).filter((id) => cur[id]).map((id) => prodById.get(cur[id])).filter(Boolean);
      if (it.length < 2) return 0;
      let t = 0, n = 0;
      for (let i = 0; i < it.length; i++) for (let j = i + 1; j < it.length; j++) { t += pairScore(it[i], it[j]); n++; }
      return n ? t / n : 0;
    }

    let sel = {};
    try { sel = JSON.parse(localStorage.getItem('supplyba_outfit_v1')) || {}; } catch (e) { sel = {}; }
    for (const k of Object.keys(sel)) if (!slotById.has(k) || !prodById.has(sel[k])) delete sel[k];
    const persist = () => { try { localStorage.setItem('supplyba_outfit_v1', JSON.stringify(sel)); } catch (e) {} };

    function slotTile(s) {
      const d = document.createElement('div');
      d.className = 'oflot'; d.dataset.slot = s.id; d.dataset.filled = '0';
      d.setAttribute('role', 'button'); d.setAttribute('tabindex', '0');
      d.setAttribute('aria-label', 'Elegir ' + s.hint);
      d.innerHTML = '<span class="ph"><span class="ofmatch"><span class="bar"><i></i></span><b></b></span></span>' +
        '<span class="add"><span><i>+</i><small>' + esc(s.hint) + '</small></span></span>' +
        '<span class="slot"><b>' + esc(s.label) + '</b><span class="clr" hidden></span></span>';
      const ph = d.querySelector('.ph');
      const rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'x2'; rm.textContent = '×'; rm.setAttribute('aria-label', 'Quitar prenda');
      rm.addEventListener('click', (e) => { e.stopPropagation(); setSlot(s.id, null); });
      ph.append(rm);
      d.addEventListener('click', () => openPicker(s.id));
      d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(s.id); } });
      return d;
    }
    stage.replaceChildren(...SLOTS.map(slotTile));

    function refreshSlot(id) {
      const tile = stage.querySelector('.oflot[data-slot="' + id + '"]');
      if (!tile) return;
      const p = sel[id] ? prodById.get(sel[id]) : null;
      const ph = tile.querySelector('.ph');
      const match = tile.querySelector('.ofmatch');
      let img = ph.querySelector('img');
      if (p) {
        if (!img) { img = document.createElement('img'); img.loading = 'lazy'; img.decoding = 'async'; img.alt = ''; ph.prepend(img); }
        if (img.getAttribute('src') !== p.thumb) img.src = p.thumb;
        tile.dataset.filled = '1';
        const clr = tile.querySelector('.clr'); const hex = COLORS[p.id];
        if (hex) { clr.hidden = false; clr.style.background = hex; } else clr.hidden = true;
        const others = othersOf(sel, id);
        if (colorsReady && others.length) {
          match.style.display = '';
          const sc = candidateScore(p, sel, id);
          tile.querySelector('.ofmatch b').textContent = Math.round(sc * 100) + '%';
          tile.querySelector('.ofmatch .bar i').style.width = (sc * 100) + '%';
        } else match.style.display = 'none';
      } else {
        if (img) img.remove();
        tile.dataset.filled = '0';
        tile.querySelector('.clr').hidden = true;
      }
    }
    function refreshScore() {
      const box = $('#ofScore');
      if (!box) return;
      const n = SLOTS.filter((s) => sel[s.id]).length;
      if (n < 2 || !colorsReady) { box.hidden = true; return; }
      const v = Math.round(outfitScore(sel) * 100);
      box.hidden = false;
      box.innerHTML = 'Combina <span class="bar"><i style="width:' + v + '%"></i></span><b>' + v + '%</b>';
    }
    function refreshAll() { SLOTS.forEach((s) => refreshSlot(s.id)); refreshScore(); }
    function setSlot(id, pid) { if (pid) sel[id] = pid; else delete sel[id]; persist(); refreshSlot(id); refreshScore(); }

    const randItem = (arr) => (arr && arr.length) ? arr[Math.floor(Math.random() * arr.length)] : null;
    function bestFor(id, chosen) {
      const pool = pools.get(id) || [];
      if (!pool.length) return null;
      if (!colorsReady) return randItem(pool);
      const scored = pool.map((p) => [candidateScore(p, chosen, id), p]);
      scored.sort((a, b) => b[0] - a[0]);
      return randItem(scored.slice(0, Math.min(10, scored.length)))[1];
    }
    function randomOutfit() {
      const chosen = {};
      const seed = randItem(['top', 'bottom', 'shoes']);
      const sp = randItem(pools.get(seed)); if (sp) chosen[seed] = sp.id;
      for (const id of ['top', 'bottom', 'shoes']) if (!chosen[id]) { const b = bestFor(id, chosen); if (b) chosen[id] = b.id; }
      for (const id of ['outer', 'head', 'acc']) if (Math.random() < .6) { const b = bestFor(id, chosen); if (b) chosen[id] = b.id; }
      sel = chosen; persist(); refreshAll();
      stage.querySelectorAll('.oflot').forEach((t) => { if (t.dataset.filled === '1') { t.classList.remove('is-new'); void t.offsetWidth; t.classList.add('is-new'); } });
      toast('Te armamos un look. Cambiá lo que quieras.');
      track('outfit_random', { items: Object.keys(chosen).length });
    }

    const pk = $('#ofPick'), pkGrid = $('#ofpGrid'), pkQ = $('#ofpQ');
    let pickSlot = null, pickMode = 'sug', pickList = [], pickShown = 0;
    let pkTimer = 0;
    const PKPAGE = 60;
    function pickerSorted() {
      let pool = (pools.get(pickSlot) || []).slice();
      const q = norm(pkQ && pkQ.value ? pkQ.value : '').trim();
      if (q) pool = pool.filter((p) => p._s.includes(q));
      if (pickMode === 'sug' && colorsReady) {
        const scored = pool.map((p) => [candidateScore(p, sel, pickSlot), p]);
        scored.sort((a, b) => b[0] - a[0] || (a[1].name > b[1].name ? 1 : -1));
        return scored.map((x) => x[1]);
      }
      return pool;
    }
    function pickerCard(p) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ofp-card';
      const sc = (pickMode === 'sug' && colorsReady) ? candidateScore(p, sel, pickSlot) : null;
      const hex = COLORS[p.id];
      b.innerHTML = '<span class="ph"><img loading="lazy" decoding="async" src="' + esc(p.thumb) + '" alt=""><span class="dot"' + (hex ? ' style="background:' + hex + '"' : ' hidden') + '></span></span>' +
        '<span class="nm">' + esc(p.name) + '</span>' +
        '<span class="mt"><span>' + esc(p.brand) + (p.num != null ? ' · #' + p.num : '') + '</span>' +
        (sc != null ? '<span class="pc">' + Math.round(sc * 100) + '%</span>' : '<span class="pc" hidden></span>') + '</span>';
      b.addEventListener('click', () => {
        setSlot(pickSlot, p.id);
        pk.close();
        const t = stage.querySelector('.oflot[data-slot="' + pickSlot + '"]');
        if (t) { t.classList.remove('is-new'); void t.offsetWidth; t.classList.add('is-new'); }
      });
      return b;
    }
    function renderPicker(reset) {
      if (reset) { pickList = pickerSorted(); pickShown = 0; pkGrid.replaceChildren(); }
      if (!pickList.length) { pkGrid.innerHTML = '<p class="ofp-empty">No encontramos prendas con esos filtros.</p>'; return; }
      const old = pkGrid.querySelector('.ofp-more'); if (old) old.remove();
      const frag = document.createDocumentFragment();
      pickList.slice(pickShown, pickShown + PKPAGE).forEach((p) => frag.append(pickerCard(p)));
      pkGrid.append(frag);
      pickShown = Math.min(pickShown + PKPAGE, pickList.length);
      if (pickShown < pickList.length) {
        const w = document.createElement('div'); w.className = 'ofp-more';
        const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn'; bt.textContent = 'Ver más';
        bt.addEventListener('click', () => renderPicker(false));
        w.append(bt); pkGrid.append(w);
      }
    }
    function setSeg() {
      const sug = $('#ofpSug'), all = $('#ofpAll');
      if (sug) { sug.classList.toggle('on', pickMode === 'sug'); sug.setAttribute('aria-selected', String(pickMode === 'sug')); }
      if (all) { all.classList.toggle('on', pickMode === 'all'); all.setAttribute('aria-selected', String(pickMode === 'all')); }
    }
    function openPicker(id) {
      pickSlot = id;
      const s = slotById.get(id);
      pkQ.value = '';
      const others = othersOf(sel, id);
      pickMode = (others.length && colorsReady) ? 'sug' : 'all';
      $('#ofpSlot').textContent = s.label;
      $('#ofpName').textContent = sel[id] ? 'Cambiar prenda' : ('Elegí: ' + s.hint);
      setSeg();
      renderPicker(true);
      if (!pk.open) pk.showModal();
      document.body.classList.add('lock');
    }
    function closePicker() { if (pk.open) pk.close(); }
    pk.addEventListener('click', (e) => { if (e.target === pk) closePicker(); });
    pk.addEventListener('close', () => { pickSlot = null; if (!$('#cart').open) document.body.classList.remove('lock'); });
    $('#ofpClose').addEventListener('click', closePicker);
    $('#ofpSug').addEventListener('click', () => { pickMode = 'sug'; setSeg(); renderPicker(true); });
    $('#ofpAll').addEventListener('click', () => { pickMode = 'all'; setSeg(); renderPicker(true); });
    pkQ.addEventListener('input', () => { clearTimeout(pkTimer); pkTimer = setTimeout(() => renderPicker(true), 140); });

    const SAVE_KEY = 'supplyba_outfits_v1';
    const loadSaved = () => { try { const a = JSON.parse(localStorage.getItem(SAVE_KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const putSaved = (a) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(a)); } catch (e) {} };
    function renderSaved() {
      const list = loadSaved(), box = $('#ofSaved'), wrap = $('#ofSavedList');
      if (!list.length) { wrap.replaceChildren(); box.hidden = true; return; }
      box.hidden = false;
      wrap.replaceChildren(...list.map((sv, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ofsv';
        const items = SLOTS.map((s) => sv && sv.items ? sv.items[s.id] : null).filter(Boolean).map((id) => prodById.get(id)).filter(Boolean);
        let mini = items.slice(0, 6).map((p) => '<img loading="lazy" src="' + esc(p.thumb) + '" alt="">').join('');
        for (let k = items.length; k < 6; k++) mini += '<span class="gap"></span>';
        b.innerHTML = '<span class="mini">' + mini + '</span><span class="row"><b>' + esc(sv.name) + '</b><span class="rmx" role="button" aria-label="Borrar look" title="Borrar">×</span></span>';
        b.addEventListener('click', (e) => {
          if (e.target.closest('.rmx')) { const a = loadSaved(); a.splice(i, 1); putSaved(a); renderSaved(); return; }
          sel = Object.assign({}, sv.items); persist(); refreshAll();
          const sec = document.getElementById('outfit'); if (sec) sec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          toast('Cargamos «' + sv.name + '».');
        });
        return b;
      }));
    }
    function saveLook() {
      const items = Object.assign({}, sel);
      const n = SLOTS.filter((s) => items[s.id]).length;
      if (n < 2) { toast('Elegí al menos 2 prendas para guardar.'); return; }
      const list = loadSaved();
      const def = 'Look ' + (list.length + 1);
      let name = '';
      try { name = (prompt('Nombre del look', def) || '').trim(); } catch (e) { name = ''; }
      if (!name) name = def;
      list.unshift({ name, items, ts: Date.now() });
      putSaved(list.slice(0, 24)); renderSaved();
      toast('Guardamos «' + name + '».');
      track('outfit_save', { items: n });
    }
    function clearLook() { sel = {}; persist(); refreshAll(); toast('Vaciamos el look.'); }
    function orderLook() {
      const ids = SLOTS.map((s) => sel[s.id]).filter(Boolean);
      if (!ids.length) { toast('Elegí alguna prenda primero.'); return; }
      ids.forEach((id) => { if (!cartEntry(id)) cart.push({ id, q: 1, talle: '' }); });
      saveCart(); badgeQty(); renderCart();
      track('outfit_order', { items: ids.length });
      openCart();
    }
    async function shareLook() {
      const pairs = SLOTS.map((s) => sel[s.id] ? (s.id + ':' + sel[s.id]) : '').filter(Boolean).join(',');
      const count = pairs.split(',').filter(Boolean).length;
      if (count < 2) { toast('Armá al menos 2 prendas.'); return; }
      const url = location.origin + location.pathname + '#outfit=' + encodeURIComponent(pairs);
      track('outfit_share', { items: count });
      try {
        if (navigator.share) { await navigator.share({ title: 'Mi outfit — Supply BA', text: 'Mirá el look que armé en Supply BA', url }); return; }
        await navigator.clipboard.writeText(url); toast('Link del look copiado.');
      } catch (e) {
        try { await navigator.clipboard.writeText(url); toast('Link del look copiado.'); } catch (e2) { toast('No pudimos copiar el link.'); }
      }
    }
    async function exportPng() {
      const items = SLOTS.map((s) => ({ s, p: sel[s.id] ? prodById.get(sel[s.id]) : null })).filter((x) => x.p);
      if (!items.length) { toast('Elegí alguna prenda primero.'); return; }
      toast('Generando imagen…');
      const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
      const imgs = await Promise.all(items.map(async (it) => ({ s: it.s, im: await load(it.p.thumb) })));
      const cols = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(imgs.length))));
      const rows = Math.ceil(imgs.length / cols);
      const cell = 300, pad = 26, top = 108, foot = 74;
      const W = cols * cell + pad * 2, H = top + rows * cell + foot;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const x = cv.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#171a22'); g.addColorStop(1, '#050505');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.textAlign = 'center';
      x.fillStyle = '#ededed'; x.font = '700 40px "Space Grotesk", Arial, sans-serif';
      x.fillText('SUPPLY BA', W / 2, 66);
      x.fillStyle = '#8a8a8a'; x.font = '500 15px "Space Grotesk", Arial, sans-serif';
      x.fillText('M I   O U T F I T', W / 2, 90);
      imgs.forEach((o, i) => {
        const cx = i % cols, cy = Math.floor(i / cols);
        const cw = cell - 20, ch = cell - 20;
        const ox = pad + cx * cell + 10, oy = top + cy * cell + 10;
        if (o.im && o.im.width) {
          const r = Math.min(cw / o.im.width, ch / o.im.height);
          const w = o.im.width * r, h = o.im.height * r;
          x.drawImage(o.im, ox + (cw - w) / 2, oy + (ch - h) / 2, w, h);
        }
        x.fillStyle = '#8a8a8a'; x.font = '700 11px "JetBrains Mono", monospace';
        x.fillText(o.s.label.toUpperCase(), ox + cw / 2, oy + ch + 16);
      });
      x.fillStyle = '#8a8a8a'; x.font = '500 15px "Space Grotesk", Arial, sans-serif';
      x.fillText('supplyba.com', W / 2, H - 26);
      try {
        await new Promise((res) => cv.toBlob((bl) => {
          if (!bl) { res(); return; }
          const a = document.createElement('a');
          a.href = URL.createObjectURL(bl);
          a.download = 'supplyba-outfit.png';
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          res();
        }, 'image/png'));
        track('outfit_png', { items: items.length });
      } catch (e) { toast('No pudimos generar la imagen.'); }
    }

    $('#ofRandom').addEventListener('click', randomOutfit);
    $('#ofSave').addEventListener('click', saveLook);
    $('#ofShare').addEventListener('click', shareLook);
    $('#ofPng').addEventListener('click', exportPng);
    $('#ofOrder').addEventListener('click', orderLook);
    $('#ofClear').addEventListener('click', clearLook);
    const how = $('#ofHow');
    if (how) how.addEventListener('click', (e) => { e.preventDefault(); toast('Los neutros (negro, blanco, gris) van con todo. Los tonos parecidos y los complementarios suman más. También premiamos combinar la misma marca.'); });

    const deep = new URLSearchParams(location.hash.slice(1)).get('outfit');
    const applyDeep = (raw, scroll) => {
      const d = {};
      String(raw || '').split(',').forEach((pair) => { const parts = pair.split(':'); if (parts.length === 2 && slotById.has(parts[0]) && prodById.has(parts[1])) d[parts[0]] = parts[1]; });
      if (!Object.keys(d).length) return false;
      sel = d; persist(); refreshAll();
      if (scroll) setTimeout(() => { const sec = document.getElementById('outfit'); if (sec) sec.scrollIntoView({ behavior: 'auto', block: 'start' }); }, 60);
      return true;
    };
    if (deep) applyDeep(deep, true);
    window.addEventListener('hashchange', () => {
      const v = new URLSearchParams(location.hash.slice(1)).get('outfit');
      if (v) applyDeep(v, true);
    });
    refreshAll();
    renderSaved();
  })();

  renderHome();
  readHash();
  render(true);
  // viene de "Agregar al pedido" en una página estática de producto (/p/…)
  if (state.p && new URLSearchParams(location.hash.slice(1)).get('agregar') === '1') {
    if (!cartEntry(state.p)) addToCart(state.p, '');
    history.replaceState(null, '', '#' + hashFor(state));
  }
  renderCart();
  badgeQty();
  syncAdd();
})();
