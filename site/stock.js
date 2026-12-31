// Página de stock: ficha, lista y controles. La escena 3D vive en stock-local.js.
const $ = (s) => document.querySelector(s);
const canvas = $('#local'), ficha = $('#ficha'), lista = $('#lista'), nav = $('#secciones'), ayuda = $('#ayuda'), modo = $('#modo');
const pesos = (n) => '$ ' + Number(n).toLocaleString('es-AR');
const nodo = (tag, props = {}, ...hijos) => { const n = Object.assign(document.createElement(tag), props); n.append(...hijos.filter((h) => h != null)); return n; };
const datos = await fetch('data/stock.json').then((r) => r.json());
const carga = $('#carga'), capitulo = $('#capitulo'), avance = $('#avance'), recorrido = $('#recorrido'), rot = $('#rotulos'), cierre = $('#cierre');
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
let local = null, activo = null, fijo = false, espera = 0, yendo = 0, salida = 0;

function comprar(d) {
  if (d.agotado) return nodo('span', { className: 'comprar', textContent: 'Agotado', ariaDisabled: 'true' });
  if (!d.link) return nodo('span', { className: 'comprar', textContent: 'Todavía no está a la venta', ariaDisabled: 'true' });
  const a = nodo('a', { className: 'comprar', href: d.link, textContent: 'Comprar' });
  a.addEventListener('click', () => window.sbMedir?.('stock_comprar', { content_name: d.nombre, value: d.precio, currency: 'ARS' }));
  return a;
}
const talles = (d) => d.talles.map((t) => (d.unidades > 1 ? `${t.t} (${t.n})` : t.t)).join(' / ');

function pintarFicha(d) {
  clearTimeout(salida); document.body.classList.toggle('confoco', !!d);
  if (!d) { if (ficha.hidden) return; ficha.classList.add('sale'); salida = setTimeout(() => { ficha.hidden = true; ficha.replaceChildren(); }, quieto ? 0 : 200); return; }
  ficha.hidden = false; ficha.classList.remove('sale');
  const dl = nodo('dl'), fila = (a, b) => dl.append(nodo('dt', { textContent: a }), nodo('dd', { textContent: b }));
  if (d.medida) fila('medida', d.medida);
  else if (d.talles.length || ['remeras', 'shorts', 'cinturones'].includes(d.tipo)) fila('talle', talles(d) || 'consultar');
  fila('stock', d.agotado ? 'sin unidades' : d.unidades === 1 ? 'última unidad' : `${d.unidades} unidades`);
  const cerrar = nodo('button', { type: 'button', className: 'cerrar', textContent: '×', ariaLabel: 'Volver al perchero', title: 'Volver al perchero' }); cerrar.onclick = soltar;
  let girar = null;
  if (local?.girable(d.id)) { girar = nodo('button', { type: 'button', textContent: 'Dar vuelta' }); girar.onclick = () => { fijo = true; local.girar(Math.PI); }; }
  ficha.replaceChildren(...[cerrar, nodo('p', { className: 'm', textContent: d.marca }), nodo('h2', { textContent: d.nombre }), nodo('p', { className: 'precio', textContent: pesos(d.precio) }), dl,
    d.detalle ? nodo('p', { className: 'det', textContent: d.detalle }) : null,
    nodo('div', { className: 'fotos' }, ...d.fotos.map((f, i) => nodo('a', { href: f, target: '_blank', rel: 'noopener' }, nodo('img', { src: f, alt: `${d.nombre}, foto ${i + 1}`, loading: 'lazy' })))),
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

function pintarLista() {
  lista.replaceChildren(...datos.items.map((d) => nodo('article', { className: 'tar' }, nodo('img', { src: d.fotos[0], alt: d.nombre, loading: 'lazy' }), nodo('p', { className: 'm', textContent: d.marca }), nodo('h2', { textContent: d.nombre }),
    nodo('p', { className: 'precio', textContent: pesos(d.precio) + (d.talles.length ? '  /  ' + (d.talles.length > 1 ? 'TALLES ' : 'TALLE ') + talles(d) : '') }), comprar(d))));
}
function verLista(si) {
  document.body.classList.toggle('enlista', si); lista.hidden = !si; modo.setAttribute('aria-pressed', si); modo.textContent = si ? 'Ver el local' : 'Ver en lista';
  if (si && local) soltar(); local?.pausa(si); scrollTo(0, 0);
}
modo.onclick = () => verLista(lista.hidden);

// Precio, stock y descripción al día desde la tienda; si no responde quedan los de data/stock.json
fetch('/api/stock').then((r) => (r.ok ? r.json() : {})).then((vivo) => {
  for (const d of datos.items) Object.assign(d, vivo[d.id]);
  pintarLista(); if (activo) pintarFicha(datos.items.find((d) => d.id === activo));
}).catch(() => {});
pintarLista();

// Cada zona del recorrido tiene su título; las letras entran de a una.
const ZONAS = { entrada: [`drop ${datos.drop}`, datos.titulo], perchero: ['el perchero', 'de casi todo hay uno solo.'], cueros: ['los cueros', 'parches, cruces y hebilla.'], gorras: ['las gorras', 'te siguen con la visera.'], cruces: ['las cruces', 'silicona y cadena de bolitas.'], anillo: ['el anillo', 'el más chico del local.'], final: ['', ''] };
let zona = '';
function titular(z) {
  if (z === zona) return; zona = z; const [t, b] = ZONAS[z]; let i = 0;
  capitulo.replaceChildren(nodo('h2', { ariaLabel: t }, ...t.split(' ').map((p) => nodo('span', { className: 'pal', ariaHidden: 'true' }, ...[...p].map((l) => { const n = nodo('i', { textContent: l }); n.style.setProperty('--i', i++); return n; })))), nodo('p', { textContent: b }));
  cierre.classList.toggle('ve', z === 'final'); cierre.inert = z !== 'final';
}

try {
  const { crearLocal } = await import('./stock-local.js');
  const tipos = [...new Set(datos.items.map((d) => d.tipo))], cont = carga.querySelector('b');
  nav.append(...tipos.map((t) => { const b = nodo('button', { type: 'button', textContent: t }); b.dataset.t = t; b.onclick = () => { soltar(); ir(datos.items.find((d) => d.tipo === t).id); }; return b; }));
  const rotulos = new Map(datos.items.map((d) => [d.id, nodo('p', {}, nodo('span', { textContent: d.nombre }), nodo('b', { textContent: pesos(d.precio) }))])); rot.append(...rotulos.values());
  let ult = null;
  local = await crearLocal(canvas, datos, {
    quieto, rotulos, alElegir: pintarFicha,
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
  $('#volver').onclick = () => { scrollTo({ top: 0, behavior: quieto ? 'auto' : 'smooth' }); }; $('#verlista').onclick = () => verLista(true);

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
  local.abrir();
} catch (err) { // sin 3D: queda la lista completa
  console.warn('Stock sin 3D:', err); modo.hidden = true; verLista(true);
}
document.body.classList.add('listo');
