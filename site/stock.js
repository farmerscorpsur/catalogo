// Página de stock: ficha, lista y controles. La escena 3D vive en stock-local.js.
const $ = (s) => document.querySelector(s);
const canvas = $('#local'), ficha = $('#ficha'), lista = $('#lista'), nav = $('#secciones'), ayuda = $('#ayuda'), modo = $('#modo');
const pesos = (n) => '$ ' + Number(n).toLocaleString('es-AR');
const nodo = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos.filter((h) => h != null)); return n; };
const datos = await fetch('data/stock.json').then((r) => r.json());
const carga = $('#carga'), capitulo = $('#capitulo'), avance = $('#avance'), recorrido = $('#recorrido'), rot = $('#rotulos'), cierre = $('#cierre');
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const memo = { get: () => { try { return localStorage.getItem('stock3d'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('stock3d', v); } catch { /* sin almacenamiento: vale solo para esta visita */ } } };
const chica = (f) => f.replace(/(\/f-[^/]+)\.webp$/, '$1-s.webp');
let local = null, filtro = '', activo = null, fijo = false, espera = 0, yendo = 0, salida = 0;

function comprar(d) {
  if (d.agotado) return nodo('span', { className: 'comprar', textContent: 'Agotado', ariaDisabled: 'true' });
  if (!d.link) return nodo('span', { className: 'comprar', textContent: 'Todavía no está a la venta', ariaDisabled: 'true' });
  const a = nodo('a', { className: 'comprar', href: d.link, textContent: 'Comprar' });
  a.addEventListener('click', () => window.sbMedir?.('stock_comprar', { content_name: d.nombre, value: d.precio, currency: 'ARS' }));
  return a;
}
const talles = (d) => d.talles.map((t) => (d.unidades > 1 ? `${t.t} (${t.n})` : t.t)).join(' / ');

function detalles(d) {
  const dl = nodo('dl'), fila = (a, b) => dl.append(nodo('dt', { textContent: a }), nodo('dd', { textContent: b }));
  if (d.medida) fila('medida', d.medida);
  else if (d.talles.length || ['remeras', 'shorts', 'cinturones'].includes(d.tipo)) fila('talle', talles(d) || 'consultar');
  fila('stock', d.agotado ? 'sin unidades' : d.unidades === 1 ? 'última unidad' : `${d.unidades} unidades`);
  return dl;
}

function pintarFicha(d) {
  clearTimeout(salida); document.body.classList.toggle('confoco', !!d);
  if (!d) { if (ficha.hidden) return; ficha.classList.add('sale'); salida = setTimeout(() => { ficha.hidden = true; ficha.replaceChildren(); }, quieto ? 0 : 200); return; }
  ficha.hidden = false; ficha.classList.remove('sale');
  const cerrar = nodo('button', { type: 'button', className: 'cerrar', textContent: '×', ariaLabel: 'Volver al perchero', title: 'Volver al perchero' }); cerrar.onclick = soltar;
  let girar = null;
  if (local?.girable(d.id)) { girar = nodo('button', { type: 'button', textContent: 'Dar vuelta' }); girar.onclick = () => { fijo = true; local.girar(Math.PI); }; }
  ficha.replaceChildren(...[cerrar, nodo('p', { className: 'm', textContent: d.marca }), nodo('h2', { textContent: d.nombre }), nodo('p', { className: 'precio', textContent: pesos(d.precio) }), detalles(d),
    d.detalle ? nodo('p', { className: 'det', textContent: d.detalle }) : null,
    nodo('div', { className: 'fotos' }, ...d.fotos.map((f, i) => nodo('a', { href: f, target: '_blank', rel: 'noopener' }, nodo('img', { loading: 'lazy', src: chica(f), alt: `${d.nombre}, foto ${i + 1}` })))),
    comprar(d), nodo('div', { className: 'mas' }, ...[paso(-1, 'Anterior'), girar, paso(1, 'Siguiente')].filter(Boolean))].filter(Boolean));
  ficha.scrollTop = 0; if (!quieto) [...ficha.children].forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 60 + i * 38, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }));
}
const paso = (n, t) => { const b = nodo('button', { type: 'button', textContent: t }); b.onclick = () => saltar(n); return b; };
function saltar(p) {
  const n = datos.items.length, i = datos.items.findIndex((d) => d.id === (activo || local.cercano().id)), d = datos.items[activo ? (i + p + n) % n : i];
  ir(d.id); elegir(d.id, true);
}
const largo = () => recorrido.offsetHeight - innerHeight;
function ir(id) { yendo = performance.now() + 400; scrollTo(0, local.lugar(id) * largo()); }
function elegir(id, clavar = false) {
  clearTimeout(espera); espera = 0; fijo = clavar || (fijo && id === activo);
  canvas.classList.toggle('fija', !!id && fijo); if (id === activo) return; activo = id; local.elegir(id);
  if (id) window.sbMedir?.('stock_ver', { content_name: datos.items.find((d) => d.id === id).nombre });
}
function soltar() { fijo = false; elegir(null); }

// La tienda sin 3D: grilla con filtro por tipo y una ficha con las fotos grandes.
const vitrina = nodo('dialog', { id: 'vitrina' }); document.body.append(vitrina);
vitrina.addEventListener('click', (e) => { if (e.target === vitrina) vitrina.close(); });
vitrina.addEventListener('close', () => { vitrina.dataset.id = ''; });
function verProducto(d) {
  const fotos = nodo('div', { className: 'pase', tabIndex: 0 }, ...d.fotos.map((f, i) => nodo('img', { loading: i ? 'lazy' : 'eager', src: f, alt: `${d.nombre}, foto ${i + 1}` }))), cuenta = nodo('p', { className: 'cuenta', textContent: `1 / ${d.fotos.length}` });
  const pos = () => Math.round(fotos.scrollLeft / fotos.clientWidth), mover = (n) => fotos.scrollTo({ left: (pos() + n) * fotos.clientWidth, behavior: quieto ? 'auto' : 'smooth' });
  fotos.addEventListener('scroll', () => { cuenta.textContent = `${pos() + 1} / ${d.fotos.length}`; }, { passive: true });
  const flecha = (n, t, a) => { const b = nodo('button', { type: 'button', className: 'flecha', textContent: t, ariaLabel: a }); b.onclick = () => mover(n); return b; };
  const cerrar = nodo('button', { type: 'button', className: 'cerrar', textContent: '×', ariaLabel: 'Cerrar' }); cerrar.onclick = () => vitrina.close();
  vitrina.setAttribute('aria-label', d.nombre); vitrina.dataset.id = d.id;
  vitrina.replaceChildren(nodo('div', { className: 'galeria' }, fotos, d.fotos.length > 1 ? nodo('div', { className: 'pasar' }, flecha(-1, '←', 'Foto anterior'), cuenta, flecha(1, '→', 'Foto siguiente')) : null),
    nodo('div', { className: 'info' }, nodo('p', { className: 'm', textContent: d.marca }), nodo('h2', { textContent: d.nombre }), nodo('p', { className: 'precio', textContent: pesos(d.precio) }), detalles(d), d.detalle ? nodo('p', { className: 'det', textContent: d.detalle }) : null, comprar(d)), cerrar);
  if (!vitrina.open) { vitrina.showModal(); window.sbMedir?.('stock_ver', { content_name: d.nombre }); }
}
function pintarLista() {
  if (lista.hidden) return; // con el 3D abierto no baja las fotos de la tienda
  const tipos = [...new Set(datos.items.map((d) => d.tipo))];
  const chip = (t, v) => { const b = nodo('button', { type: 'button', textContent: t, ariaPressed: String(filtro === v) }); b.onclick = () => { filtro = v; pintarLista(); lista.querySelector('.filtros [aria-pressed="true"]').focus(); }; return b; };
  const orden = datos.items.filter((d) => !filtro || d.tipo === filtro).sort((a, b) => !!a.agotado - !!b.agotado);
  lista.replaceChildren(nodo('div', { className: 'filtros', role: 'group', ariaLabel: 'Filtrar por tipo' }, chip('todo', ''), ...tipos.map((t) => chip(t, t))),
    nodo('div', { className: 'grilla' }, ...orden.map((d) => {
      const ver = nodo('button', { type: 'button', className: 'ver' }, nodo('span', { className: 'marco' }, ...d.fotos.slice(0, 2).map((f, i) => nodo('img', { loading: 'lazy', src: chica(f), alt: i ? '' : d.nombre }))), nodo('span', { className: 'm', textContent: d.marca }), nodo('span', { className: 'nom', textContent: d.nombre })); ver.onclick = () => verProducto(d);
      return nodo('article', { className: 'tar' + (d.agotado ? ' agotado' : '') }, ver, nodo('p', { className: 'precio', textContent: pesos(d.precio) }), nodo('p', { className: 'tal', textContent: d.medida || (d.talles.length ? (d.talles.length > 1 ? 'talles ' : 'talle ') + talles(d) : 'talle único') }), comprar(d));
    })));
}
function verLista(si) {
  document.body.classList.toggle('enlista', si); lista.hidden = !si; pintarLista(); modo.textContent = si ? 'Ver en 3D' : 'Ver sin 3D'; aviso.hidden = true;
  if (si && local) soltar(); local?.pausa(si); scrollTo(0, 0);
}
async function cambiar(sin) {
  memo.set(sin ? 'no' : 'si'); window.sbMedir?.('stock_modo', { modo: sin ? 'sin_3d' : '3d' });
  verLista(sin); if (!sin && !local) await abrir3D();
}
modo.onclick = () => cambiar(lista.hidden);
// Aviso corto al pie: en equipos justos, o si el recorrido va a los saltos
const aviso = nodo('div', { id: 'aviso', role: 'status', hidden: true }); document.body.append(aviso);
function avisar(texto, boton, sin) {
  const b = nodo('button', { type: 'button', textContent: boton }), x = nodo('button', { type: 'button', textContent: '×', ariaLabel: 'Cerrar aviso' });
  b.onclick = () => cambiar(sin); x.onclick = () => { aviso.hidden = true; memo.set(sin ? 'si' : 'no'); };
  aviso.replaceChildren(nodo('p', { textContent: texto }), b, x); aviso.hidden = false;
}

// Precio, stock y descripción al día desde la tienda; si no responde quedan los de data/stock.json
fetch('/api/stock').then((r) => (r.ok ? r.json() : {})).then((vivo) => {
  for (const d of datos.items) { Object.assign(d, vivo[d.id]); if (d.con?.length) { d.talles = d.talles.filter((t) => d.con.includes(t.t)); d.unidades = d.talles.reduce((n, t) => n + t.n, 0) || 1; } }
  pintarLista(); if (activo) pintarFicha(datos.items.find((d) => d.id === activo)); if (vitrina.open) verProducto(datos.items.find((d) => d.id === vitrina.dataset.id));
}).catch(() => {});

// Cada zona del recorrido tiene su título; las letras entran de a una.
const ZONAS = { entrada: [`drop ${datos.drop}`, datos.titulo], perchero: ['el perchero', 'de casi todo hay uno solo.'], cueros: ['los cueros', 'parches, cruces y hebilla.'], gorras: ['las gorras', 'te siguen con la visera.'], cruces: ['las cruces', 'silicona y cadena de bolitas.'], anillo: ['el anillo', 'el más chico del local.'], final: ['', ''] };
let zona = '';
function titular(z) {
  if (z === zona) return; zona = z; const [t, b] = ZONAS[z]; let i = 0;
  capitulo.replaceChildren(nodo('h2', { ariaLabel: t }, ...t.split(' ').map((p) => nodo('span', { className: 'pal', ariaHidden: 'true' }, ...[...p].map((l) => { const n = nodo('i', { textContent: l }); n.style.setProperty('--i', i++); return n; })))), nodo('p', { textContent: b }));
  cierre.classList.toggle('ve', z === 'final'); cierre.inert = z !== 'final';
}

let abriendo = false;
async function abrir3D() {
  document.body.classList.remove('listo'); if (abriendo) return; abriendo = true;
  try {
    const { crearLocal } = await import('./stock-local.js');
    const tipos = [...new Set(datos.items.map((d) => d.tipo))], cont = carga.querySelector('b');
    nav.append(...tipos.map((t) => { const b = nodo('button', { type: 'button', textContent: t }); b.dataset.t = t; b.onclick = () => { soltar(); ir(datos.items.find((d) => d.tipo === t).id); }; return b; }));
    const rotulos = new Map(datos.items.map((d) => [d.id, nodo('p', {}, nodo('span', { textContent: d.nombre }), nodo('b', { textContent: pesos(d.precio) }))])); rot.append(...rotulos.values());
    let ult = null;
    local = await crearLocal(canvas, datos, {
      quieto, rotulos, alElegir: pintarFicha,
      alLento: () => { if (!memo.get()) avisar('¿Va lento en tu equipo?', 'Ver sin 3D', true); },
      alCargar(k) { cont.textContent = String(Math.round(k * 100)).padStart(3, '0'); carga.style.setProperty('--k', k); },
      alMover({ p, zona: z, avance: a, tipo: t }) {
        avance.style.transform = `scaleX(${p.toFixed(4)})`; titular(z); capitulo.classList.toggle('ve', a < (z === 'entrada' ? .5 : .95)); ayuda.classList.toggle('va', p > .012);
        if (t === ult) return; ult = t;
        for (const b of nav.children) { if (b.dataset.t === t) { b.setAttribute('aria-current', 'true'); nav.scrollTo({ left: b.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } else b.removeAttribute('aria-current'); }
      },
    });
    const dedo = matchMedia('(hover:none)').matches;
    ayuda.firstElementChild.textContent = dedo ? 'deslizá para entrar' : 'scrolleá para entrar';
    recorrido.style.height = `${Math.round((local.pantallas * (dedo ? .85 : 1) + 1) * 100)}lvh`;

    const leer = () => { if (document.body.classList.contains('enlista')) return; if (activo && performance.now() > yendo) soltar(); local.avanzar(scrollY / largo()); };
    addEventListener('scroll', leer, { passive: true }); addEventListener('resize', leer); leer();
    $('#volver').onclick = () => { scrollTo({ top: 0, behavior: quieto ? 'auto' : 'smooth' }); }; $('#verlista').onclick = () => cambiar(true);

    let ag = null, pinza = 0, ux = 0; const dedos = new Map();
    canvas.addEventListener('pointerdown', (e) => { dedos.set(e.pointerId, e); pinza = 0; ag = { x: e.clientX, y: e.clientY, u: e.clientX, v: e.clientY, m: 0, gira: activo && fijo && local.tocar(e.clientX, e.clientY) === activo }; if (activo && fijo) canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      const dx = e.clientX - ux; ux = e.clientX; if (e.pointerType === 'mouse') local.apuntar(e.clientX, e.clientY);
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, e);
      if (dedos.size === 2 && fijo) { const [a, b] = [...dedos.values()], l = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinza) local.acercar(l / pinza); pinza = l; ag.m = 99; return; }
      if (ag) {
        const px = e.clientX - ag.u; ag.u = e.clientX; ag.m = Math.max(ag.m, Math.hypot(e.clientX - ag.x, e.clientY - ag.y));
        if (ag.m < 6 || dedos.size > 1) return;
        if (ag.gira) { canvas.classList.add('agarra'); local.girar(px * .011); if (local.cerca) local.subir(e.clientY - ag.v); ag.v = e.clientY; }
        return;
      }
      if (e.pointerType !== 'mouse') return;
      const id = local.tocar(e.clientX, e.clientY); canvas.classList.toggle('sobre', !!id); if (id && id !== activo) local.rozar(id, dx);
      if (fijo) return;
      if (id === activo) { clearTimeout(espera); espera = 0; canvas.dataset.id = ''; return; }
      if (canvas.dataset.id === String(id) && espera) return;
      canvas.dataset.id = String(id); clearTimeout(espera); espera = setTimeout(() => elegir(id), id ? 220 : 420);
    });
    const suelta = (e) => { dedos.delete(e.pointerId); if (!ag) return; const a = ag; ag = null; canvas.classList.remove('agarra'); if (e.type === 'pointerup' && a.m < 6) { const id = local.tocar(e.clientX, e.clientY); if (id) elegir(id, true); else soltar(); } };
    canvas.addEventListener('pointerup', suelta); canvas.addEventListener('pointercancel', suelta);
    canvas.addEventListener('pointerleave', () => { if (!fijo) { clearTimeout(espera); espera = 0; } });
    ficha.addEventListener('pointerenter', () => { clearTimeout(espera); espera = 0; });
    ficha.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !fijo && activo) espera = setTimeout(soltar, 420); });
    canvas.addEventListener('wheel', (e) => { clearTimeout(espera); espera = 0; if (!activo || !fijo) return; e.preventDefault(); local.acercar(Math.exp(-e.deltaY * (e.deltaMode ? 30 : 1) * .0016)); }, { passive: false });
    addEventListener('keydown', (e) => {
      if (document.body.classList.contains('enlista')) return;
      if (e.key === 'Escape') return soltar();
      const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!p) return; e.preventDefault();
      saltar(p);
    });
    document.addEventListener('visibilitychange', () => local.pausa(document.hidden || !lista.hidden));
    canvas.addEventListener('webglcontextlost', () => { modo.hidden = true; verLista(true); });
    if (location.hash === '#prueba') window.__local = { local, elegir, soltar, ir };
    local.abrir(); if (!lista.hidden) local.pausa(true); // eligió la versión sin 3D mientras cargaba
  } catch (err) { // sin 3D: queda la tienda común
    console.warn('Stock sin 3D:', err); modo.hidden = true; verLista(true);
  }
  document.body.classList.add('listo');
}

// En qué modo se abre: lo que la persona eligió antes o, si nunca eligió, lo que aguante el equipo
const flojo = () => {
  if (navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType) || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2) return true;
  try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return true; const i = g.getExtension('WEBGL_debug_renderer_info'), n = i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return /swiftshader|llvmpipe|basic render/i.test(n); } catch { return true; }
};
const pedido = () => datos.items.find((d) => d.id === location.hash.slice(1));
const mostrar = (d) => { if (!d) return; if (lista.hidden) { ir(d.id); elegir(d.id, true); } else verProducto(d); };
const guardado = memo.get(), sin3d = guardado ? guardado === 'no' : flojo();
$('#sin3d').onclick = () => { memo.set('no'); verLista(true); document.body.classList.add('listo'); };
if (sin3d) { verLista(true); document.body.classList.add('listo'); if (!guardado) avisar('Te mostramos la versión liviana para que ande bien en tu equipo.', 'Probar en 3D', false); }
else await abrir3D();
mostrar(pedido()); addEventListener('hashchange', () => mostrar(pedido()));
