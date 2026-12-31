// Panel de Supply BA. Los cambios se juntan en un borrador (en este dispositivo) y se
// publican todos juntos. El servidor vuelve a validar todo: lo de acá es solo comodidad.
const $ = (s) => document.querySelector(s);
try { localStorage.setItem('supplyba_equipo', '1'); } catch {} // las visitas de quien usa el panel no se cuentan en Webs
const PRECIO_MIN = 1000, PRECIO_MAX = 5_000_000, PAGINA = 50;
const TALLES = ['M-3XL', 'S-XL', 'S-3XL', 'M-2XL', '36-46', '30-38', 'DEPENDE PROVEEDOR'];
const LETRAS = 'XS|S|M|L|XL|2XL|3XL|4XL';
const RE_TALLES = new RegExp(`^(?:DEPENDE PROVEEDOR|\\d{2}-\\d{2}|(?:${LETRAS})-(?:${LETRAS}))$`);

// h('div', {class:'x', onclick:fn}, hijos...) → todo el texto entra como texto, nunca como HTML
function h(tag, at = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(at)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const slug = (s) => norm(s).replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const aNumero = (s) => { const t = String(s).replace(/[\s$.]/g, ''); return /^\d+$/.test(t) ? Number(t) : NaN; };
const errorPrecio = (n) => (!Number.isInteger(n) ? 'Escribí el precio en pesos, solo números.' : n < PRECIO_MIN ? `El mínimo es ${pesos(PRECIO_MIN)}.` : n > PRECIO_MAX ? `El máximo es ${pesos(PRECIO_MAX)}.` : '');
const plural = (n, uno, varios) => `${n.toLocaleString('es-AR')} ${n === 1 ? uno : varios}`;
const clave = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
let tToast; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tToast); tToast = setTimeout(() => { t.hidden = true; }, 3500); };

async function api(ruta, cuerpo) {
  let r;
  try {
    r = await fetch('api/' + ruta, cuerpo ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Panel': '1' }, body: JSON.stringify(cuerpo) } : { redirect: 'manual' });
  } catch { throw new Error('No hay conexión. Tu borrador sigue guardado en este dispositivo.'); }
  if (r.type === 'opaqueredirect' || !(r.headers.get('Content-Type') || '').includes('json')) throw new Error('Se venció la sesión. Recargá la página para entrar de nuevo: tu borrador queda guardado.');
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Algo falló. Probá de nuevo.');
  return j;
}

/* ---------- datos y borrador ---------- */
const VACIO = () => ({ editar: {}, nuevos: [], marcas: [], contado: null, clave: '' });
const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
let D, estado = { usuario: '', cambios: [], listo: true }, blue = 0;
let B = { ...VACIO(), ...leer('panel_borrador_v1', {}) };
let enCamino = leer('panel_encamino_v1', []); // publicado desde acá y todavía no visible en la web
const guardar = () => {
  B.clave = ''; // si el borrador cambió, es otra publicación
  try { localStorage.setItem('panel_borrador_v1', JSON.stringify(B)); } catch { toast('No queda lugar para guardar el borrador. Publicá lo que tenés antes de seguir.'); }
  barra();
};
const f = { q: '', marca: '', tipo: '', ver: '', cuantos: PAGINA };
let vista = 'productos';

// lo publicado + lo que está en camino
function base() {
  const m = new Map(D.productos.map((p) => [p.id, { ...p }]));
  const marcas = D.marcas.map((x) => ({ ...x }));
  let contado = D.contado;
  for (const t of enCamino) {
    for (const [id, set] of Object.entries(t.editar)) if (m.has(id)) Object.assign(m.get(id), set);
    marcas.push(...t.marcas.filter((x) => !marcas.some((y) => y.slug === x.slug)));
    if (t.contado != null) contado = t.contado;
  }
  return { productos: [...m.values()], porId: m, marcas, contado };
}
let P;
const actual = (p) => ({ ...p, ...(B.editar[p.id] || {}) });
const todasLasMarcas = () => [...P.marcas, ...B.marcas.filter((x) => !P.marcas.some((y) => y.slug === x.slug))].sort((a, b) => a.name.localeCompare(b.name, 'es'));
const nombreMarca = (s) => todasLasMarcas().find((m) => m.slug === s)?.name || s;
const cantidad = () => Object.keys(B.editar).length + B.nuevos.length + B.marcas.length + (B.contado != null ? 1 : 0);

function editar(id, set) {
  const orig = P.porId.get(id), n = { ...(B.editar[id] || {}), ...set };
  for (const k of Object.keys(n)) if (!['foto', 'previa'].includes(k) && (n[k] ?? '') === (orig[k] ?? (k === 'oculto' ? false : ''))) delete n[k];
  if (Object.keys(n).length) B.editar[id] = n; else delete B.editar[id];
  guardar();
}
const enUsd = (n) => (D.moneda === 'USD' && blue > 0 && n > 0 ? `US$ ${Math.max(1, Math.round(n / blue)).toLocaleString('es-AR')} en la web hoy` : '');

/* ---------- fotos ---------- */
async function achicar(archivo, lados) {
  if (!/^image\//.test(archivo.type) && !/\.(heic|heif)$/i.test(archivo.name)) throw new Error('Ese archivo no es una foto.');
  let bmp;
  try { bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' }); } catch { throw new Error('No se puede abrir esa foto. Probá con JPG o PNG.'); }
  const hacer = async (max, calidad) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const pintar = (tipo) => {
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      if (tipo === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
      x.drawImage(bmp, 0, 0, c.width, c.height);
      return new Promise((ok) => c.toBlob(ok, tipo, calidad));
    };
    let b = await pintar('image/webp');
    if (b?.type !== 'image/webp') b = await pintar('image/jpeg'); // Safari no genera WebP
    if (!b) throw new Error('No se pudo procesar la foto.');
    return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
  };
  const [grande, chica, previa] = [await hacer(lados[0], 0.82), await hacer(lados[1], 0.76), await hacer(96, 0.7)];
  bmp.close();
  return { grande, chica, previa };
}
const subir = async (x) => api('fotos', { grande: x.grande.split(',')[1], chica: x.chica.split(',')[1] });

// campo de foto reutilizable: devuelve { el, valor() → {foto, previa} | null }
function campoFoto(texto, previaActual, lados = [1200, 360]) {
  let valor = null, trabajo = null;
  const img = h('img', { class: 'previa', src: previaActual || '', alt: '', hidden: !previaActual });
  const est = h('span', { class: 'ayuda', role: 'status' });
  const inp = h('input', { type: 'file', accept: 'image/*', onchange: () => {
    const a = inp.files[0]; if (!a) return;
    valor = null; est.textContent = 'Subiendo la foto…';
    trabajo = (async () => {
      const x = await achicar(a, lados);
      img.src = x.chica; img.hidden = false;
      valor = { foto: await subir(x), previa: x.previa };
      est.textContent = 'Foto lista.';
    })();
    trabajo.catch((e) => { est.textContent = e.message; });
  } });
  return { el: h('label', { class: 'campo' }, texto, img, inp, est), valor: async () => { await trabajo; return valor; } };
}

/* ---------- diálogos ---------- */
const dlg = $('#dlg');
function abrir(titulo, cuerpo) {
  dlg.replaceChildren(h('div', { class: 'cuerpo' }, h('h2', { id: 'dt' }, titulo), cuerpo));
  dlg.setAttribute('aria-labelledby', 'dt');
  if (!dlg.open) dlg.showModal();
}
const cerrar = () => dlg.close();
// formulario con manejo de errores: guardar() puede tirar Error y se muestra ahí mismo
function formulario(titulo, campos, textoOk, alGuardar, extra) {
  const err = h('p', { class: 'error', role: 'alert', hidden: true });
  const ok = h('button', { class: 'b fuerte', type: 'submit' }, textoOk);
  const correr = async (fn) => {
    err.hidden = true; ok.disabled = true;
    try { await fn(); } catch (e) { err.textContent = e.message; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); } finally { ok.disabled = false; }
  };
  const form = h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); correr(async () => { if (await alGuardar() !== false) { cerrar(); pintar(); } }); } },
    campos, err, h('div', { class: 'pie' }, h('button', { class: 'b', type: 'button', onclick: cerrar }, 'Cancelar'), extra?.(correr), ok));
  form.style.padding = '0';
  abrir(titulo, form);
}
const opciones = (lista, sel) => lista.map(([v, t]) => { const o = h('option', { value: v }, t); o.selected = v === sel; return o; });

function camposProducto(p) {
  const name = h('input', { value: p.name || '', maxlength: 120, autocomplete: 'off' });
  const tipo = h('select', {}, opciones([['', 'Elegí una categoría'], ...D.tipos.map((t) => [t, t])], p.tipo || ''));
  const usd = h('span', { class: 'ayuda' }, enUsd(p.price));
  const price = h('input', { class: 'mono', inputmode: 'numeric', value: p.price ? p.price.toLocaleString('es-AR') : '', autocomplete: 'off', oninput: () => { usd.textContent = enUsd(aNumero(price.value)); } });
  const id = 'talles-l';
  const talles = h('input', { value: p.talles || '', list: id, placeholder: 'Ej: M-3XL o 36-46', autocomplete: 'off' });
  return {
    els: [
      h('label', {}, 'Nombre', name),
      h('div', { class: 'dos' }, h('label', {}, 'Categoría', tipo), h('label', {}, 'Talles', talles, h('datalist', { id }, TALLES.map((t) => h('option', { value: t }))))),
      h('label', {}, 'Precio en pesos', price, usd),
    ],
    leer() {
      const v = { name: name.value.replace(/\s+/g, ' ').trim(), tipo: tipo.value, price: aNumero(price.value), talles: talles.value.trim().toUpperCase().replace(/\s*-\s*/g, '-') };
      if (v.name.length < 2 || /[<>]/.test(v.name)) throw new Error('Escribí el nombre del producto (sin los signos < y >).');
      if (!v.tipo) throw new Error('Elegí una categoría.');
      if (v.talles && !RE_TALLES.test(v.talles)) throw new Error('Escribí los talles como un rango: M-3XL o 36-46. Si no sabés, dejalo vacío.');
      const e = errorPrecio(v.price); if (e) throw new Error(e);
      return v;
    },
  };
}
const src = (p) => p.previa || '../' + p.thumb;

function editarProducto(p0) {
  const p = actual(p0), c = camposProducto(p), foto = campoFoto('Cambiar la foto', src(p));
  const oculto = h('input', { type: 'checkbox', checked: !p.oculto });
  formulario(`${nombreMarca(p.brandSlug)} #${p.num}`, [foto.el, c.els, h('label', { class: 'fila' }, oculto, 'Mostrar en la web')], 'Guardar', async () => {
    const v = c.leer(), n = await foto.valor();
    editar(p.id, { ...v, oculto: !oculto.checked, ...(n || {}) });
  });
}

function nuevoProducto(i = null, previo = {}) {
  const p = i != null ? B.nuevos[i] : previo;
  const marca = h('select', {}, opciones([['', 'Elegí una marca'], ...todasLasMarcas().map((m) => [m.slug, m.name])], p.brandSlug || f.marca));
  const c = camposProducto(p), foto = campoFoto('Foto', p.previa);
  const agregar = async () => {
    if (!marca.value) throw new Error('Elegí una marca.');
    const v = c.leer(), n = (await foto.valor()) || (p.foto ? { foto: p.foto, previa: p.previa } : null);
    if (!n) throw new Error('Falta la foto.');
    const x = { ...v, brandSlug: marca.value, ...n };
    if (i != null) B.nuevos[i] = x; else B.nuevos.push(x);
    guardar(); toast('Agregado al borrador.');
    return x;
  };
  formulario(i != null ? 'Editar producto nuevo' : 'Producto nuevo', [foto.el, h('label', {}, 'Marca', marca), c.els], i != null ? 'Guardar' : 'Agregar', agregar,
    i == null && ((correr) => h('button', { class: 'b', type: 'button', onclick: () => correr(async () => { const x = await agregar(); pintar(); nuevoProducto(null, { brandSlug: x.brandSlug, tipo: x.tipo, talles: x.talles }); }) }, 'Agregar y cargar otro')));
}

function nuevaMarca(existente) {
  const name = h('input', { value: existente?.name || '', maxlength: 40, autocomplete: 'off', disabled: !!existente });
  const foto = campoFoto(existente ? 'Logo nuevo' : 'Logo (cuadrado, con su fondo)', existente?.previa || (existente?.logo && '../' + existente.logo), [400, 400]);
  formulario(existente ? `Logo de ${existente.name}` : 'Marca nueva', [h('label', {}, 'Nombre', name), foto.el], 'Guardar', async () => {
    const nom = name.value.replace(/\s+/g, ' ').trim(), s = existente?.slug || slug(nom), n = await foto.valor();
    if (nom.length < 2 || !s || /[<>]/.test(nom)) throw new Error('Escribí el nombre de la marca.');
    if (!existente && todasLasMarcas().some((m) => m.slug === s)) throw new Error('Esa marca ya existe.');
    if (existente && !n) throw new Error('Elegí el logo nuevo.');
    B.marcas = B.marcas.filter((m) => m.slug !== s);
    B.marcas.push({ slug: s, name: nom, ...(n || {}) });
    guardar();
  });
}

function ajustarPrecios(lista) {
  const dir = h('select', {}, opciones([['1', 'Subir'], ['-1', 'Bajar']], '1'));
  const pct = h('input', { inputmode: 'decimal', placeholder: 'Ej: 10', autocomplete: 'off' });
  const red = h('select', {}, opciones([['1000', 'a $1.000'], ['5000', 'a $5.000'], ['500', 'a $500']], '1000'));
  const muestra = h('p', { class: 'ayuda' });
  const nuevo = (p) => {
    const n = Number(pct.value.replace(',', '.'));
    if (!(n > 0 && n <= 90)) return null;
    const r = +red.value;
    return Math.max(PRECIO_MIN, Math.round((p.price * (1 + dir.value * n / 100)) / r) * r);
  };
  const ver = () => { const p = lista[0], n = nuevo(p); muestra.textContent = n ? `Ejemplo: ${p.name} pasa de ${pesos(p.price)} a ${pesos(n)}.` : ''; };
  [dir, pct, red].forEach((e) => e.addEventListener('input', ver));
  formulario(`Ajustar ${plural(lista.length, 'precio', 'precios')}`, [
    h('p', { class: 'ayuda' }, 'Se aplica a los productos que estás viendo con los filtros actuales.'),
    h('div', { class: 'dos' }, h('label', {}, 'Qué hacer', dir), h('label', {}, 'Porcentaje', pct)), h('label', {}, 'Redondear', red), muestra,
  ], 'Aplicar al borrador', () => {
    if (nuevo(lista[0]) == null) throw new Error('Escribí un porcentaje entre 1 y 90.');
    const malos = lista.filter((p) => errorPrecio(nuevo(p)));
    if (malos.length) throw new Error(`${plural(malos.length, 'precio quedaría', 'precios quedarían')} por encima del máximo de ${pesos(PRECIO_MAX)}.`);
    for (const p of lista) { const e = { ...(B.editar[p.id] || {}), price: nuevo(p) }; if (e.price === P.porId.get(p.id).price) delete e.price; if (Object.keys(e).length) B.editar[p.id] = e; else delete B.editar[p.id]; }
    guardar(); toast('Listo. Revisalos y publicá.');
  });
}

/* ---------- vistas ---------- */
function filtrados() {
  const t = norm(f.q).split(/\s+/).filter(Boolean);
  return P.productos.map(actual).filter((p) =>
    (!f.marca || p.brandSlug === f.marca) && (!f.tipo || p.tipo === f.tipo) &&
    (!f.ver || (f.ver === 'ocultos' ? p.oculto : f.ver === 'cambios' ? B.editar[p.id] : !p.talles)) &&
    (!t.length || t.every((w) => norm(`${p.name} ${nombreMarca(p.brandSlug)} #${p.num} ${p.tipo}`).includes(w))));
}

function filaProducto(p) {
  const nota = h('small', {}, enUsd(p.price));
  const li = h('li', { class: [B.editar[p.id] && 'cambio', p.oculto && 'oculto'].filter(Boolean).join(' ') });
  const inp = h('input', { inputmode: 'numeric', value: p.price.toLocaleString('es-AR'), 'aria-label': `Precio de ${p.name}`, autocomplete: 'off',
    oninput: () => { const n = aNumero(inp.value), e = errorPrecio(n); nota.className = e ? 'err' : ''; nota.textContent = e || enUsd(n); },
    onchange: () => {
      const n = aNumero(inp.value);
      if (errorPrecio(n)) return;
      editar(p.id, { price: n }); inp.value = n.toLocaleString('es-AR'); li.classList.toggle('cambio', !!B.editar[p.id]);
    },
    onkeydown: (e) => { if (e.key === 'Enter') inp.blur(); } });
  li.append(h('img', { class: 'foto', src: src(p), alt: '', loading: 'lazy', width: 64, height: 64 }),
    h('div', { class: 'nom' }, h('b', {}, p.name), h('small', {}, `${nombreMarca(p.brandSlug)} #${p.num} · ${p.tipo}${p.talles ? ' · ' + p.talles : ''}${p.oculto ? ' · oculto' : ''}`)),
    h('div', { class: 'precio' }, inp, nota),
    h('button', { class: 'b', type: 'button', onclick: () => editarProducto(P.porId.get(p.id)), 'aria-label': `Editar ${p.name}` }, 'Editar'));
  return li;
}

let listaEl;
function pintarLista() {
  const l = filtrados(), nuevos = !f.ver && !f.q ? B.nuevos.map((n, i) => [n, i]).filter(([n]) => (!f.marca || n.brandSlug === f.marca) && (!f.tipo || n.tipo === f.tipo)) : [];
  const hay = l.length + nuevos.length;
  listaEl.replaceChildren(
    h('div', { class: 'cuenta' }, h('span', {}, plural(l.length, 'producto', 'productos')), l.length > 0 && h('button', { class: 'link', type: 'button', onclick: () => ajustarPrecios(l) }, 'Subir o bajar estos precios')),
    hay ? h('ul', { class: 'lista' },
      nuevos.map(([n, i]) => h('li', { class: 'cambio' }, h('img', { class: 'foto', src: n.previa, alt: '' }),
        h('div', { class: 'nom' }, h('b', {}, n.name), h('small', {}, `${nombreMarca(n.brandSlug)} · ${n.tipo} · nuevo, sin publicar`)), h('div', { class: 'precio mono' }, pesos(n.price)),
        h('button', { class: 'b', type: 'button', onclick: () => nuevoProducto(i) }, 'Editar'))),
      l.slice(0, f.cuantos).map(filaProducto))
      : h('p', { class: 'vacio' }, 'No hay productos con esos filtros.'),
    l.length > f.cuantos ? h('button', { class: 'b mas', type: 'button', onclick: () => { f.cuantos += PAGINA; pintarLista(); } }, 'Ver más') : '');
}
function vistaProductos() {
  const cambia = (k) => (e) => { f[k] = e.target.value; f.cuantos = PAGINA; pintarLista(); };
  listaEl = h('div');
  const el = [
    h('div', { class: 'cab' }, h('h1', {}, 'Productos'), h('button', { class: 'b fuerte', type: 'button', onclick: () => nuevoProducto() }, 'Agregar producto')),
    h('div', { class: 'filtros' },
      h('input', { type: 'search', placeholder: 'Buscar por nombre o código', 'aria-label': 'Buscar', value: f.q, oninput: cambia('q') }),
      h('select', { 'aria-label': 'Marca', onchange: cambia('marca') }, opciones([['', 'Todas las marcas'], ...todasLasMarcas().map((m) => [m.slug, m.name])], f.marca)),
      h('select', { 'aria-label': 'Categoría', onchange: cambia('tipo') }, opciones([['', 'Todas las categorías'], ...D.tipos.map((t) => [t, t])], f.tipo)),
      h('select', { 'aria-label': 'Mostrar', onchange: cambia('ver') }, opciones([['', 'Todos'], ['cambios', 'Con cambios sin publicar'], ['ocultos', 'Ocultos'], ['sintalles', 'Sin talles cargados']], f.ver))),
    listaEl];
  pintarLista();
  return el;
}
function vistaMarcas() {
  const n = {}; P.productos.forEach((p) => { if (!p.oculto) n[p.brandSlug] = (n[p.brandSlug] || 0) + 1; });
  return [
    h('div', { class: 'cab' }, h('h1', {}, 'Marcas'), h('button', { class: 'b fuerte', type: 'button', onclick: () => nuevaMarca() }, 'Agregar marca')),
    h('p', { class: 'cuenta' }, 'Una marca aparece en la web cuando tiene al menos un producto.'),
    h('ul', { class: 'lista marcas' }, todasLasMarcas().map((m0) => {
      const b = B.marcas.find((x) => x.slug === m0.slug), m = { ...m0, ...(b || {}) }, img = m.previa || (m.logo && '../' + m.logo);
      return h('li', { class: b && 'cambio' }, img ? h('img', { class: 'foto', src: img, alt: '', width: 64, height: 64 }) : h('span', { class: 'foto' }),
        h('div', { class: 'nom' }, h('b', {}, m.name), h('small', {}, plural(n[m.slug] || 0, 'producto', 'productos') + (img ? '' : ' · sin logo'))),
        h('button', { class: 'b', type: 'button', onclick: () => nuevaMarca(m) }, 'Cambiar logo'));
    }))];
}
function vistaAjustes() {
  const pct = h('input', { class: 'mono', inputmode: 'numeric', value: String(B.contado ?? P.contado) });
  const err = h('p', { class: 'error', role: 'alert', hidden: true });
  return [
    h('div', { class: 'cab' }, h('h1', {}, 'Ajustes')),
    h('form', { class: 'caja', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      const n = /^\d+$/.test(pct.value.trim()) ? +pct.value : -1;
      err.hidden = n >= 0 && n <= 50; err.textContent = 'Escribí un número entero entre 0 y 50.';
      if (!err.hidden) return;
      B.contado = n === P.contado ? null : n; guardar(); toast(B.contado == null ? 'Quedó como estaba.' : 'Agregado al borrador.');
    } }, h('h2', {}, 'Descuento de contado'), h('p', {}, 'Es el porcentaje que se descuenta por transferencia o efectivo. En 0 no se muestra.'),
      h('label', { class: 'campo' }, 'Porcentaje', pct), err, h('button', { class: 'b', type: 'submit' }, 'Guardar')),
    h('div', { class: 'caja' }, h('h2', {}, 'Dólar'), h('p', {}, D.moneda === 'USD'
      ? `Los precios se cargan en pesos y la web los muestra en dólares, con el blue del día${blue ? ` (hoy ${pesos(blue)})` : ''}. No hace falta tocar nada cuando cambia.`
      : 'La web muestra los precios en pesos.')),
  ];
}
function pintar() {
  P = base();
  document.querySelectorAll('[data-vista]').forEach((b) => (b.dataset.vista === vista ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  $('#main').replaceChildren(...{ productos: vistaProductos, marcas: vistaMarcas, ajustes: vistaAjustes }[vista]());
  barra();
}

/* ---------- revisar y publicar ---------- */
function barra() {
  const n = cantidad();
  $('#barra').hidden = !n;
  $('#barraTxt').textContent = plural(n, 'cambio sin publicar', 'cambios sin publicar');
}
const NOMBRES = { name: 'nombre', price: 'precio', tipo: 'categoría', talles: 'talles', oculto: 'visible' };
const valor = (k, v) => (k === 'price' ? pesos(v) : k === 'oculto' ? (v ? 'no' : 'sí') : v || 'sin cargar');
function revisar() {
  if (!cantidad()) { cerrar(); return; }
  const quitar = (fn) => () => { fn(); guardar(); pintar(); revisar(); };
  const li = (t, d, fn) => h('li', {}, h('div', {}, t, h('small', {}, d)), h('button', { class: 'link', type: 'button', onclick: quitar(fn), 'aria-label': `Quitar el cambio de ${t}` }, 'Quitar'));
  const ed = Object.entries(B.editar);
  const items = [
    ...B.marcas.map((m) => li(m.name, P.marcas.some((x) => x.slug === m.slug) ? 'logo nuevo' : 'marca nueva', () => { B.marcas = B.marcas.filter((x) => x !== m); B.nuevos = B.nuevos.filter((x) => P.marcas.some((y) => y.slug === x.brandSlug) || x.brandSlug !== m.slug); })),
    ...B.nuevos.map((n) => li(n.name, `producto nuevo · ${nombreMarca(n.brandSlug)} · ${pesos(n.price)}`, () => { B.nuevos = B.nuevos.filter((x) => x !== n); })),
    ...(B.contado != null ? [li('Descuento de contado', `de ${P.contado}% a ${B.contado}%`, () => { B.contado = null; })] : []),
    ...ed.slice(0, 200).map(([id, set]) => { const o = P.porId.get(id); return li(o?.name || id, Object.keys(set).filter((k) => k !== 'previa').map((k) => (k === 'foto' ? 'foto nueva' : `${NOMBRES[k]}: ${valor(k, o?.[k])} → ${valor(k, set[k])}`)).join(' · '), () => { delete B.editar[id]; }); }),
  ];
  abrir('Cambios sin publicar', h('div', { class: 'campo' }, h('ul', { class: 'resumen' }, items),
    ed.length > 200 && h('span', { class: 'ayuda' }, `Y ${ed.length - 200} más.`),
    h('div', { class: 'pie' },
      h('button', { class: 'b', type: 'button', onclick: () => { if (confirm('¿Descartar todos los cambios sin publicar?')) { B = VACIO(); guardar(); cerrar(); pintar(); } } }, 'Descartar todo'),
      h('button', { class: 'b', type: 'button', onclick: cerrar }, 'Seguir editando'),
      h('button', { class: 'b fuerte', type: 'button', onclick: () => { cerrar(); publicar(); } }, 'Publicar'))));
}

async function publicar() {
  const b = $('#publicar');
  if (b.disabled) return;
  b.disabled = true; b.textContent = 'Publicando…';
  try {
    if (!estado.listo) throw new Error('Falta conectar GitHub en Cloudflare para poder publicar.');
    if (!B.clave) { B.clave = clave(); localStorage.setItem('panel_borrador_v1', JSON.stringify(B)); }
    const ops = [
      ...B.marcas.map(({ slug: s, name, foto }) => ({ op: 'marca', slug: s, name, foto })),
      ...B.nuevos.map(({ foto, previa, ...producto }) => ({ op: 'nuevo', producto, foto })),
      ...Object.entries(B.editar).map(([id, { foto, previa, ...set }]) => ({ op: 'editar', id, set, foto })),
      ...(B.contado != null ? [{ op: 'contado', porcentaje: B.contado }] : []),
    ];
    const { id } = await api('publicar', { clave: B.clave, ops });
    enCamino.push({ id, cuando: Date.now(), editar: B.editar, marcas: B.marcas, contado: B.contado, nuevos: B.nuevos.length });
    localStorage.setItem('panel_encamino_v1', JSON.stringify(enCamino));
    B = VACIO(); guardar(); pintar(); avisar(); esperar();
  } catch (e) { abrir('No se publicó', h('div', { class: 'campo' }, h('p', { class: 'error', role: 'alert' }, e.message), h('div', { class: 'pie' }, h('button', { class: 'b fuerte', type: 'button', onclick: cerrar }, 'Entendido')))); }
  finally { b.disabled = false; b.textContent = 'Publicar'; }
}

/* ---------- estado de la publicación ---------- */
const pendientes = () => [...new Set([...estado.cambios.filter((c) => !D.aplicados.includes(c)), ...enCamino.map((e) => e.id)])];
function avisar(msg, mal) {
  const a = $('#aviso'), p = pendientes();
  const vieja = p.some((id) => Date.now() - Date.parse(id.slice(0, 10) + 'T' + id.slice(11, 19).replace(/-/g, ':') + 'Z') > 10 * 60e3);
  a.classList.toggle('mal', !!mal || vieja);
  a.textContent = msg || (vieja ? 'Lo publicado está tardando más de lo normal en salir. Si sigue así, avisale a quien maneja la web.'
    : p.length ? 'Publicado. Se está actualizando la web, tarda unos minutos. Podés seguir trabajando.' : '');
  a.hidden = !a.textContent;
}
let reloj;
function esperar() {
  clearInterval(reloj);
  if (!pendientes().length) return;
  reloj = setInterval(async () => {
    try {
      const d = await (await fetch('datos.json', { cache: 'no-store' })).json();
      const nuevo = d.generado !== D.generado;
      D = d; limpiarEnCamino();
      if (!pendientes().length) { clearInterval(reloj); toast('La web ya tiene los últimos cambios.'); }
      avisar();
      if (nuevo && !dlg.open && document.activeElement?.tagName !== 'INPUT') pintar(); else P = base();
    } catch { /* se vuelve a intentar en la próxima vuelta */ }
  }, 20e3);
}
// una tanda sale de "en camino" cuando la web ya la aplicó (o ya la pasó a los datos base)
function limpiarEnCamino() {
  enCamino = enCamino.filter((e) => !D.aplicados.includes(e.id) && !(Date.parse(D.generado) > e.cuando + 60e3 && !estado.cambios.includes(e.id) && Date.now() - e.cuando > 30 * 60e3));
  localStorage.setItem('panel_encamino_v1', JSON.stringify(enCamino));
}

/* ---------- arranque ---------- */
document.querySelectorAll('[data-vista]').forEach((b) => b.addEventListener('click', () => { vista = b.dataset.vista; pintar(); scrollTo(0, 0); }));
$('#revisar').addEventListener('click', revisar);
$('#publicar').addEventListener('click', revisar);
addEventListener('storage', (e) => { if (e.key === 'panel_borrador_v1' && D) { B = { ...VACIO(), ...leer('panel_borrador_v1', {}) }; if (!dlg.open) pintar(); } });

(async () => {
  try {
    const r = await fetch('datos.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudo cargar el catálogo. Recargá la página.');
    D = await r.json();
    try {
      const j = await (await fetch(`https://dolarapi.com/v1/dolares/${encodeURIComponent(D.cotizacion)}`, { signal: AbortSignal.timeout(4000) })).json();
      blue = +j.venta || 0;
    } catch { blue = D.respaldo; }
    let errorEstado = '';
    try { estado = await api('estado'); } catch (e) { errorEstado = e.message; }
    limpiarEnCamino();
    for (const id of Object.keys(B.editar)) if (!D.productos.some((p) => p.id === id)) delete B.editar[id];
    $('#quien').replaceChildren(h('span', {}, estado.usuario), h('a', { href: '/cdn-cgi/access/logout' }, 'Salir'));
    pintar();
    avisar(errorEstado || (!estado.listo && 'Falta conectar GitHub en Cloudflare: podés preparar cambios, pero todavía no publicarlos.'), true);
    if (!errorEstado && estado.listo) avisar();
    esperar();
  } catch (e) { $('#main').replaceChildren(h('p', { class: 'vacio' }, e.message)); }
})();
