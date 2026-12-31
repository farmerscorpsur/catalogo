// El local en 3D: la persiana, el pasillo, los productos y la cámara que avanza con el scroll.
import * as T from './vendor/three-stock.js';

const CRUZ = [[-0.078,0.44],[-0.047,0.443],[-0.024,0.452],[0.004,0.461],[0.032,0.45],[0.048,0.428],[0.066,0.424],[0.079,0.448],[0.081,0.399],[0.077,0.386],[0.11,0.385],[0.141,0.394],[0.174,0.391],[0.192,0.37],[0.18,0.341],[0.163,0.32],[0.144,0.3],[0.126,0.278],[0.112,0.254],[0.097,0.228],[0.086,0.2],[0.078,0.169],[0.087,0.148],[0.118,0.156],[0.147,0.166],[0.174,0.179],[0.197,0.194],[0.22,0.211],[0.242,0.227],[0.273,0.233],[0.293,0.213],[0.292,0.178],[0.283,0.149],[0.283,0.122],[0.306,0.106],[0.329,0.089],[0.337,0.062],[0.322,0.037],[0.3,0.019],[0.275,0.006],[0.273,-0.019],[0.284,-0.045],[0.279,-0.079],[0.261,-0.1],[0.235,-0.087],[0.213,-0.069],[0.19,-0.053],[0.164,-0.04],[0.133,-0.031],[0.102,-0.025],[0.065,-0.023],[0.064,-0.06],[0.065,-0.097],[0.068,-0.134],[0.072,-0.169],[0.077,-0.202],[0.083,-0.236],[0.091,-0.268],[0.101,-0.298],[0.112,-0.324],[0.126,-0.349],[0.144,-0.372],[0.164,-0.392],[0.178,-0.417],[0.176,-0.45],[0.147,-0.462],[0.118,-0.452],[0.089,-0.441],[0.06,-0.438],[0.04,-0.459],[0.022,-0.479],[0.002,-0.498],[-0.026,-0.496],[-0.046,-0.477],[-0.064,-0.455],[-0.082,-0.436],[-0.113,-0.443],[-0.142,-0.454],[-0.175,-0.459],[-0.2,-0.444],[-0.206,-0.415],[-0.191,-0.39],[-0.17,-0.372],[-0.152,-0.351],[-0.136,-0.329],[-0.122,-0.302],[-0.111,-0.275],[-0.101,-0.244],[-0.093,-0.214],[-0.086,-0.182],[-0.08,-0.149],[-0.075,-0.114],[-0.071,-0.079],[-0.067,-0.043],[-0.084,-0.023],[-0.117,-0.028],[-0.148,-0.036],[-0.177,-0.047],[-0.202,-0.061],[-0.225,-0.077],[-0.248,-0.094],[-0.276,-0.091],[-0.289,-0.066],[-0.285,-0.031],[-0.271,-0.006],[-0.283,0.014],[-0.307,0.029],[-0.327,0.048],[-0.337,0.076],[-0.32,0.097],[-0.295,0.113],[-0.272,0.128],[-0.274,0.156],[-0.287,0.184],[-0.286,0.215],[-0.266,0.235],[-0.236,0.229],[-0.215,0.212],[-0.192,0.195],[-0.168,0.18],[-0.142,0.167],[-0.113,0.156],[-0.082,0.148],[-0.069,0.165],[-0.076,0.196],[-0.087,0.225],[-0.099,0.252],[-0.114,0.277],[-0.131,0.3],[-0.148,0.32],[-0.167,0.343],[-0.179,0.37],[-0.161,0.391],[-0.126,0.395],[-0.095,0.387],[-0.075,0.39],[-0.088,0.417]];
const IMG = 'img/stock/';
const RIEL = 1.86, MEDIO = 3.3, ALTO = 3.35, FONDO = -27;
const lerp = (a, b, k) => a + (b - a) * k;
const suave = (v, dt) => 1 - Math.exp(-v * dt);
const entre = (v, a, b) => Math.min(b, Math.max(a, v));
const curva = (v, a, b) => { const k = entre((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const giroCorto = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Recorrido: posición de la cámara, hacia dónde mira y cuántas pantallas de scroll lleva llegar al punto siguiente.
const RUTA = [
  [0, 1.3, 5.3, 0, 1.4, 0, .9, 'entrada'], [0, 1.3, 3.1, 0, 1.3, -2, .7], [.45, 1.36, .5, -.9, 1.25, -2.6, .7, 'perchero'],
  [1.2, 1.36, -1.7, -1.5, 1.3, -2.5, 1.9], [1.2, 1.36, -5.3, -1.5, 1.3, -5.8, .8], [.45, 1.4, -7.5, 2.7, 1.35, -8.5, 1.6, 'cueros'],
  [.35, 1.36, -10.7, 2.7, 1.3, -11, .8], [1.1, 1.5, -12.5, -.6, 1.12, -14.3, 1, 'gorras'], [.55, 1.32, -13.3, -.5, 1.08, -15.1, .8],
  [.7, 1.36, -15.4, 0, 1.35, -19, .7, 'cruces'], [-.35, 1.34, -17.3, -.35, 1.3, -19.2, .8], [.4, 1.34, -17.5, .4, 1.3, -19.2, .8],
  [1.05, 1.36, -19.3, 0, 1.25, -22.8, .8, 'anillo'], [.05, 1.3, -21.4, 0, 1.18, -22.8, 1], [0, 1.6, -20.3, 0, 1.75, -26, .9, 'final'], [0, 1.6, -20, 0, 1.75, -26, 0],
];
// dónde va cada producto: el perchero a la izquierda, los cueros sobre la pared derecha y el resto sobre el eje del pasillo
const LUGAR = {
  prenda: (n) => [-1.5, RIEL, -2.3 - n * .88, 1.2], cinturon: (n) => [2.74, 1.42, -8.3 - n * .82, -Math.PI / 2], bolso: () => [2.74, 1.3, -11, -Math.PI / 2],
  gorra: (n) => [-1 + n * .95, 1.02, -14.1 - n * .75, .3], collar: (n) => [-.42 + n * .42, 1.4, -19.2, 0], anillo: () => [0, 1.13, -22.8, 0],
};

export async function crearLocal(canvas, datos, { alElegir, alMover, alCargar, alLento, rotulos, quieto }) {
  const movil = matchMedia('(pointer:coarse)').matches;
  const r = new T.WebGLRenderer({ canvas, antialias: movil, powerPreference: 'high-performance' });
  let nitidez = Math.min(devicePixelRatio, movil ? 2 : 1.75); r.setPixelRatio(nitidez);
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.12;
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const esc = new T.Scene(); esc.background = new T.Color('#050505'); esc.fog = new T.Fog('#050505', 5, 15);
  const cam = new T.PerspectiveCamera(40, 1, .05, 40);

  /* ---------- materiales y texturas ---------- */
  const cargador = new T.TextureLoader();
  const tex = async (u) => { const t = await cargador.loadAsync(u); t.colorSpace = T.SRGBColorSpace; t.anisotropy = r.capabilities.getMaxAnisotropy(); return t; };
  const entorno = new T.Scene();
  entorno.add(new T.Mesh(new T.BoxGeometry(10, 6, 10), new T.MeshBasicMaterial({ color: '#0b0b0b', side: T.BackSide })));
  for (const [x, y, z, w, h] of [[0, 2.8, 0, 7, .5], [-4.6, .8, 0, .3, 3], [4.6, .8, 1, .3, 3], [0, 1, 4.6, 3, 1]]) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, .4), new T.MeshBasicMaterial({ color: new T.Color(5, 5, 5) })); m.position.set(x, y, z); entorno.add(m);
  }
  const pm = new T.PMREMGenerator(r); const brillo = pm.fromScene(entorno, .03).texture; pm.dispose(); esc.environment = brillo; esc.environmentIntensity = .16;
  const metal = new T.MeshStandardMaterial({ color: '#4a4a4a', metalness: 1, roughness: .32, envMap: brillo, envMapIntensity: .9 });
  const negro = new T.MeshStandardMaterial({ color: '#101010', roughness: .62, metalness: .1 });

  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  // la grilla del isotipo: líneas finas con un punto en cada cruce mayor
  const grilla = (fondo, a) => { const t = lienzo(512, 512, (c, w) => {
    c.fillStyle = fondo; c.fillRect(0, 0, w, w);
    for (let i = 0; i <= 4; i++) { c.fillStyle = `rgba(237,237,237,${i % 4 ? a * .45 : a})`; const p = Math.min(i * w / 4, w - 2); c.fillRect(p, 0, 2, w); c.fillRect(0, p, w, 2); }
    c.fillStyle = `rgba(237,237,237,${a * 3})`; for (const x of [0, w]) for (const y of [0, w]) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
  }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

  /* ---------- productos ---------- */
  const cuenta = {};
  const items = datos.items.map((d) => { const f = d.modelo.forma === 'paquete' ? 'prenda' : d.modelo.forma, n = cuenta[f] = (cuenta[f] ?? -1) + 1, [x, y, z, giro] = LUGAR[f](n); return { d, f, n, x, y, z, giro }; });
  const de = (f) => items.filter((i) => i.f === f);

  // Las mallas (.bin) salen de simular cada prenda colgada y de medir la profundidad de las fotos de los accesorios:
  // u32 con el largo de la cabecera, cabecera JSON y bloques. f = frente, b = dorso, k = interior del cuello.
  const TIPOS = { i16: Int16Array, u16: Uint16Array, u8: Uint8Array };
  const malla = async (n) => {
    const buf = await (await fetch(`${IMG}${n}.bin`)).arrayBuffer(), l = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, l)));
    for (const k in m.b) { const [o, c, t] = m.b[k]; m.b[k] = new TIPOS[t](buf, 4 + l + o, c); }
    // en los pliegues del ruedo quedan triángulos al revés de su normal: se dan vuelta para que no se vean como agujeros
    for (const s of 'fb') if (m.b[s + 'i'] && m.b[s + 'n']) {
      const P = m.b[s + 'p'], N = m.b[s + 'n'], I = m.b[s + 'i'];
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        if ((uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
      }
    }
    return m;
  };
  const geo = (m, k, idx = m.b[k + 'i'], uv = m.b[k + 'u'], trama = 0) => {
    const g = new T.BufferGeometry(), c = m.b[k + 'c'], col = new Uint8Array(c.length * 3); c.forEach((v, i) => col.fill(v, i * 3, i * 3 + 3));
    g.setAttribute('position', new T.BufferAttribute(m.b[k + 'p'], 3, true)); g.setAttribute('normal', new T.BufferAttribute(m.b[k + 'n'], 3, true));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('color', new T.BufferAttribute(col, 3, true)); g.setIndex(new T.BufferAttribute(idx, 1));
    if (trama) { const d = m.b[k + 'd'], w = d.length / (c.length), u = new Float32Array(c.length * 2); for (let i = 0; i < c.length; i++) { u[i * 2] = d[i * w] / 32767 * trama; u[i * 2 + 1] = d[i * w + 1] / 32767 * trama; } g.setAttribute('uv1', new T.BufferAttribute(u, 2)); }
    return g;
  };
  const tramas = {}, trama = (n) => (tramas[n] ??= cargador.loadAsync(`${IMG}tela-${n}.webp`).then((t) => { t.wrapS = t.wrapT = T.RepeatWrapping; t.channel = 1; t.anisotropy = r.capabilities.getMaxAnisotropy(); return t; }));
  const TELA = { punto: { rug: .92, rel: .34, brillo: .35, por: 17 }, denim: { rug: .8, rel: .5, brillo: .12, por: 15 }, frisa: { rug: .97, rel: .75, brillo: .55, por: 14 } };
  const pendientes = []; // texturas que se cambian por la versión de 2048 px
  const foto = async (n, m) => { m.map = await tex(`${IMG}${n}-1k.webp`); m.hd = async () => { if (m.lista) return; m.lista = true; const t = await tex(`${IMG}${n}-2k.webp`), v = m.map; r.initTexture(t); m.map = t; v.dispose(); }; pendientes.push(m); return m; };
  const tubo = (pts, rad, mat, cerrado = false) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)), cerrado), 48, rad, 8, cerrado), mat);

  const satinado = new T.MeshPhysicalMaterial({ color: '#0b0b0b', roughness: .42, clearcoat: .5, clearcoatRoughness: .35, envMapIntensity: 1, envMap: brillo });
  const gancho = (g, y) => g.add(tubo([[-.03, -.026, 0], [-.031, .004, 0], [-.018, .022, 0], [0, .0215, 0], [.017, .01, 0], [.018, -.012, 0], [.004, -.032, 0], [0, -.05, 0], [0, y, 0]], .0026, metal));
  const redondeada = (w, h, z, rad = .004) => { const q = new T.Shape(), a = w / 2 - rad, b = h / 2 - rad; q.moveTo(-a, -b); q.lineTo(a, -b); q.lineTo(a, b); q.lineTo(-a, b); const e = new T.ExtrudeGeometry(q, { depth: z - rad * 2, bevelSize: rad, bevelThickness: rad, bevelSegments: 4 }); e.translate(0, 0, -z / 2 + rad); return e; };

  const formas = {
    async prenda({ tex: n, tela, interior, tono = '#ffffff', copias = 1 }) {
      const [m, nm] = await Promise.all([malla(n), trama(tela)]), q = TELA[tela], g = new T.Group(), s = new T.Group();
      const mat = (x = {}) => new T.MeshPhysicalMaterial({ roughness: q.rug, normalMap: nm, normalScale: new T.Vector2(q.rel, q.rel), sheen: q.brillo, sheenRoughness: .6, sheenColor: new T.Color('#8d8d8d'), vertexColors: true, ...x });
      const [mf, mb] = await Promise.all([foto(n, mat({ color: tono })), foto(n + '-b', mat({ color: tono }))]), dentro = mat({ color: interior, side: T.BackSide, sheen: 0 });
      const gf = geo(m, 'f', undefined, undefined, q.por), gb = geo(m, 'b', undefined, undefined, q.por), cu = new T.Group(); s.add(cu);
      cu.add(new T.Mesh(gf, mf), new T.Mesh(gb, mb), new T.Mesh(geo(m, 'f', m.b.fi.subarray(0, m.f0), undefined, q.por), dentro), new T.Mesh(geo(m, 'b', m.b.bi.subarray(0, m.b0), undefined, q.por), dentro));
      if (m.b.ki) { const k = mat({ side: T.BackSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, sheen: 0, color: '#b9b9b9' }); k.map = mf.map; mf.cuello = k; const hd = mf.hd; mf.hd = async () => { await hd(); k.map = mf.map; }; cu.add(new T.Mesh(geo(m, 'b', m.b.ki, m.b.ku, q.por), k)); }
      let y;
      if (m.percha) { // percha ancha, con la misma curva sobre la que se simuló la remera
        const p = m.percha, alto = Math.max(...p.map((v) => v[1])); y = -.085 - alto;
        const c = tubo([[p[0][0] - .004, p[0][1] - .02, 0], ...p.map(([a, b]) => [a, b - .0125, 0]), [p.at(-1)[0] + .004, p.at(-1)[1] - .02, 0]], .0112, satinado); c.scale.z = 1.35; c.position.y = y; s.add(c); gancho(s, -.092);
      } else { // percha de broches
        const [a, b] = m.broches; y = -.082; gancho(s, -.062);
        const v = new T.Mesh(new T.CylinderGeometry(.0048, .0048, b - a + .035, 20), metal); v.rotation.z = Math.PI / 2; v.position.set((a + b) / 2, -.064, 0); s.add(v);
        for (const x of [a + .022, b - .022]) for (const z of [-1, 1]) { const c = new T.Mesh(redondeada(.03, .052, .0055, .002), satinado); c.position.set(x, -.084, z * .0092); c.rotation.x = z * .06; s.add(c); }
      }
      cu.position.y = y; g.add(s);
      for (let i = 1; i < copias; i++) { const c = s.clone(); c.position.set(i * .085, 0, -i * .1); c.userData.copia = true; g.add(c); }
      const [mi, ma] = m.caja, alto = .085 + ma[1] - mi[1];
      return { g, alto, ancho: ma[0] - mi[0], centro: y + (ma[1] + mi[1]) / 2 + .03 };
    },
    // pack sellado: frente y dorso con sus fotos, brillo de bolsa y una pinza para colgarlo
    async paquete({ tex: n }) {
      const m = await malla(n), g = new T.Group(), cu = new T.Group(), [a, b] = m.caja, plast = () => new T.MeshPhysicalMaterial({ roughness: .55, vertexColors: true, clearcoat: .7, clearcoatRoughness: .22, envMap: brillo, envMapIntensity: .5 });
      const [mf, mb] = await Promise.all([foto(n, plast()), foto(n + '-b', plast())]); cu.add(new T.Mesh(geo(m, 'f'), mf), new T.Mesh(geo(m, 'b'), mb));
      const y = -.105 - b[1]; cu.position.y = y; g.add(cu); gancho(g, -.075);
      for (const z of [-1, 1]) { const c = new T.Mesh(redondeada(.085, .05, .006, .002), satinado); c.position.set(0, -.1, z * .009); g.add(c); }
      return { g, alto: .1 + b[1] - a[1], ancho: b[0] - a[0], centro: y + (b[1] + a[1]) / 2 + .04 };
    },
    async pieza(n, x) { const m = await malla(n), mat = await foto(n, new T.MeshPhysicalMaterial({ color: /blanca|cruces/.test(n) ? '#cfcfcf' : '#ffffff', roughness: .8, vertexColors: true, side: T.DoubleSide, ...x })), [a, b] = m.caja, g = new T.Group(); g.add(new T.Mesh(geo(m, 'f'), mat)); return { g, alto: b[1] - a[1], ancho: b[0] - a[0], centro: 0, m }; },
    async cinturon({ tex: n }) { return { ...await formas.pieza(n, { roughness: .5, envMapIntensity: 1.5 }), tope: .5, limite: .3 }; },
    async gorra({ tex: n }) { return { ...await formas.pieza(n, { roughness: .92 }), limite: .42 }; },
    async anillo({ tex: n }) { return { ...await formas.pieza(n, { roughness: .32, metalness: .35, envMap: brillo, envMapIntensity: 1.1 }), limite: .34 }; },
    async bolso({ tex: n }) {
      const p = await formas.pieza(n, { roughness: .48, side: T.FrontSide, clearcoat: .15, clearcoatRoughness: .5 }), { g, alto, ancho } = p, cuero = new T.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: .5, envMap: brillo, envMapIntensity: .35 });
      const s = new T.Shape(), w = ancho / 2 - .006, k = alto / 2 - .006, q = .058;
      s.moveTo(-w + q, -k); s.lineTo(w - q, -k); s.quadraticCurveTo(w, -k, w, -k + q); s.lineTo(w, k - q); s.quadraticCurveTo(w, k, w - q, k); s.lineTo(-w + q, k); s.quadraticCurveTo(-w, k, -w, k - q); s.lineTo(-w, -k + q); s.quadraticCurveTo(-w, -k, -w + q, -k);
      const c = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .075, bevelSize: .006, bevelThickness: .012, bevelSegments: 6, curveSegments: 24 }), cuero); c.position.z = -.103; g.add(c);
      const tira = tubo([[-w - .004, k * .72, -.05], [-w * .95, k + .12, -.052], [-w * .4, k + .33, -.055], [0, k + .4, -.055], [w * .4, k + .33, -.055], [w * .95, k + .12, -.052], [w + .004, k * .72, -.05]], .0035, new T.MeshStandardMaterial({ color: '#0c0c0d', roughness: .85 })); tira.scale.z = 1; tira.geometry.translate(0, 0, .055); tira.geometry.scale(1, 1, 4); tira.position.z = -.055; g.add(tira);
      return { ...p, tope: k + .4, encuadre: 1.4 };
    },
    async collar({ color, transparente }) {
      const g = new T.Group(), mat = new T.MeshPhysicalMaterial({ color, roughness: transparente ? .12 : .38, clearcoat: .6, clearcoatRoughness: .3, envMap: brillo, envMapIntensity: transparente ? 2.6 : .3, transparent: !!transparente, opacity: transparente ? .42 : 1 });
      const s = new T.Shape(CRUZ.map(([a, b]) => new T.Vector2(a * .2, b * .2)));
      const c = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .008, bevelSize: .005, bevelThickness: .011, bevelSegments: 5, steps: 1 }), mat); c.position.set(0, -.3, -.004); g.add(c);
      const curva = new T.CatmullRomCurve3([[0, -.2, 0], [-.045, -.08, 0], [-.095, .1, 0], [-.07, .27, 0], [0, .32, 0], [.07, .27, 0], [.095, .1, 0], [.045, -.08, 0]].map((p) => new T.Vector3(...p)), true);
      const N = 104, b = new T.InstancedMesh(new T.SphereGeometry(.0052, 10, 8), mat, N), m = new T.Matrix4();
      curva.getSpacedPoints(N).slice(0, N).forEach((p, i) => b.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z))); b.computeBoundingSphere(); g.add(b);
      return { g, alto: .74, ancho: .3, centro: -.04, tope: .32 };
    },
  };

  const invisible = new T.MeshBasicMaterial({ visible: false });
  let listos = 0;
  await Promise.all(items.map(async (it) => {
    Object.assign(it, await formas[it.d.modelo.forma](it.d.modelo)); alCargar?.(++listos / items.length);
    it.g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; if (o.material.hd) (it.hd ??= []).push(o.material); } });
    it.eje = new T.Group(); it.g.position.y = -it.centro; it.eje.add(it.g); // eje: centro del producto
    it.casa = new T.Vector3(it.x, it.y + it.centro, it.z); esc.add(it.eje);
    it.zona = new T.Mesh(new T.BoxGeometry(Math.min(it.f === 'collar' ? .4 : 9, it.ancho * 1.05), it.alto * 1.08, .25), invisible); it.zona.position.copy(it.casa); it.zona.rotation.y = it.giro; it.zona.userData.it = it; esc.add(it.zona);
    it.toque = new T.Mesh(new T.BoxGeometry(it.ancho * 1.08, it.alto * 1.05, .1), invisible); it.toque.userData.it = it; it.eje.add(it.toque);
    it.base = new T.Group(); esc.add(it.base);
    Object.assign(it, { k: 0, ent: 0, aparte: 0, vaiven: 0, vel: 0, vuelta: 0, vm: 0, fase: it.z * 1.7 + it.x });
  }));

  /* ---------- el lugar ---------- */
  const caja = (w, h, d, m, x, y, z, padre = esc) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); padre.add(b); return b; };
  const largo = -FONDO, medio = FONDO / 2;
  const muro = (w, h, x, y, z, ry) => { const t = grilla('#101010', .1); t.repeat.set(w, h); const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .8 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; esc.add(m); };
  muro(largo, ALTO, -MEDIO, ALTO / 2, medio, Math.PI / 2); muro(largo, ALTO, MEDIO, ALTO / 2, medio, -Math.PI / 2); muro(MEDIO * 2, ALTO, 0, ALTO / 2, FONDO, 0);
  const techo = new T.Mesh(new T.PlaneGeometry(MEDIO * 2, largo), new T.MeshStandardMaterial({ color: '#0a0a0a', roughness: .9 })); techo.rotation.x = Math.PI / 2; techo.position.set(0, ALTO, medio); esc.add(techo);
  const suelo = new T.PlaneGeometry(16, largo + 7);
  if (!movil) { const e = new T.Reflector(suelo, { textureWidth: innerWidth, textureHeight: innerHeight, color: '#8a8a8a', clipBias: .002 }); e.rotation.x = -Math.PI / 2; e.position.set(0, -.002, medio + 3.5); esc.add(e); }
  const tp = grilla('#080808', .16); tp.repeat.set(16, largo + 7);
  const piso = new T.Mesh(suelo, new T.MeshStandardMaterial({ map: tp, roughness: .5, transparent: !movil, opacity: movil ? 1 : .68 })); piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, medio + 3.5); piso.receiveShadow = true; esc.add(piso);

  // pórticos de luz: se prenden, con un parpadeo de tubo, a medida que uno avanza
  const degrade = lienzo(256, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 10; i++) { const a = Math.exp(-((i / 5 - 1) ** 2) * 5) - .007; g.addColorStop(i / 10, `rgb(${a * 255},${a * 255},${a * 255})`); } c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const brilloPared = new T.PlaneGeometry(3.4, ALTO);
  const porticos = Array.from({ length: 10 }, (_, i) => {
    const z = -1.35 - i * 2.62, luz = new T.MeshBasicMaterial({ color: 0, fog: false }), h = new T.MeshBasicMaterial({ map: degrade, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }), x = MEDIO - .06;
    caja(.03, ALTO - .12, .03, luz, -x, ALTO / 2, z); caja(.03, ALTO - .12, .03, luz, x, ALTO / 2, z); caja(x * 2, .03, .03, luz, 0, ALTO - .07, z);
    for (const s of [-1, 1]) { const m = new T.Mesh(brilloPared, h); m.position.set(s * (MEDIO - .012), ALTO / 2, z); m.rotation.y = -s * Math.PI / 2; esc.add(m); }
    return { z, luz, h, t: -1, v: 0 };
  });

  // fachada y persiana
  const frente = new T.Group(); esc.add(frente);
  const fach = new T.MeshStandardMaterial({ color: '#0d0d0d', roughness: .85 }), VANO = 3.3, DINTEL = 2.75;
  for (const s of [-1, 1]) caja(6, 6, .3, fach, s * (VANO / 2 + 3), 3, 0, frente); caja(VANO, 3.4, .3, fach, 0, DINTEL + 1.7, 0, frente);
  for (const s of [-1, 1]) caja(.05, DINTEL, .34, metal, s * VANO / 2, DINTEL / 2, 0, frente); caja(VANO + .1, .05, .34, metal, 0, DINTEL, 0, frente);
  const TABLA = .094, tablas = new T.InstancedMesh(new T.CylinderGeometry(.052, .052, VANO, 10).rotateZ(Math.PI / 2).scale(1, 1, .4), new T.MeshStandardMaterial({ color: '#2b2b2b', metalness: .85, roughness: .42, envMap: brillo, envMapIntensity: .8 }), Math.ceil(DINTEL / TABLA) + 1); tablas.frustumCulled = false; frente.add(tablas);
  const logo = await tex('brand/wordmark-cromo.webp'), lw = new T.Mesh(new T.PlaneGeometry(2.5, 2.5 * logo.image.height / logo.image.width), new T.MeshBasicMaterial({ map: logo, transparent: true, depthWrite: false, fog: false })); lw.renderOrder = 1; frente.add(lw);
  const derrame = new T.Mesh(new T.PlaneGeometry(VANO, 2.6), new T.MeshBasicMaterial({ map: lienzo(8, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#555'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, w, h); }), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); derrame.rotation.x = -Math.PI / 2; derrame.position.set(0, .006, 1.42); frente.add(derrame);

  // percheros, ganchos, pedestales y cables
  const barra = (x, y, z0, z1) => {
    const b = new T.Mesh(new T.CylinderGeometry(.016, .016, z0 - z1, 18), metal); b.rotation.x = Math.PI / 2; b.position.set(x, y, (z0 + z1) / 2); b.castShadow = true; esc.add(b);
    for (const z of [z0, z1]) { const p = new T.Mesh(new T.CylinderGeometry(.016, .016, y, 18), metal); p.position.set(x, y / 2, z); p.castShadow = true; esc.add(p); const s = new T.Mesh(new T.SphereGeometry(.026, 18, 12), metal); s.position.set(x, y, z); esc.add(s); }
  };
  const pr = de('prenda'); if (pr.length) barra(-1.5, RIEL, pr[0].z + .55, pr.at(-1).z - .55);
  for (const i of [...de('cinturon'), ...de('bolso')]) {
    const y = i.casa.y + (i.tope === .5 ? i.alto / 2 - .045 : i.tope - .014) - .012, g = new T.Mesh(new T.CylinderGeometry(.011, .011, .62, 14), metal); g.rotation.z = Math.PI / 2; g.position.set(MEDIO - .3, y, i.z); esc.add(g);
    const p = new T.Mesh(new T.SphereGeometry(.019, 16, 12), metal); p.position.set(MEDIO - .61, y, i.z); esc.add(p);
  }
  const filo = new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.6) });
  for (const i of [...de('gorra'), ...de('anillo')]) {
    const h = i.casa.y - i.alto / 2 - .012, a = i.f === 'anillo' ? .3 : .24, p = new T.Mesh(new T.CylinderGeometry(a, a, h, 56), negro); p.position.set(i.x, h / 2, i.z); p.castShadow = p.receiveShadow = true; i.base.add(p);
    const l = new T.Mesh(new T.CylinderGeometry(a + .003, a + .003, .007, 56, 1, true), filo); l.position.set(i.x, h - .03, i.z); i.base.add(l);
  }
  for (const i of de('collar')) { const y = i.y + .32, c = new T.Mesh(new T.CylinderGeometry(.0022, .0022, 3, 6), metal); c.position.set(i.x, y + 1.5, i.z); i.base.add(c); }

  // carteles sobre las paredes
  await Promise.all([document.fonts.load('700 200px "Space Grotesk"'), document.fonts.load('700 48px "JetBrains Mono"')]).catch(() => {});
  const cartel = (w, h, txt, col, x, y, z, ry, ancho) => { const t = lienzo(w, h, (c) => { c.font = `700 ${h * .9}px "Space Grotesk", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(txt, w / 2, h * .53, w); }), m = new T.Mesh(new T.PlaneGeometry(ancho, ancho * h / w), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.rotation.y = ry; esc.add(m); };
  cartel(2048, 520, `drop ${datos.drop}`, '#4a4a4a', -MEDIO + .02, 1.35, -4.1, Math.PI / 2, 6);
  cartel(2048, 250, datos.titulo, '#ededed', MEDIO - .02, 2.12, -9.6, -Math.PI / 2, 3.5);
  // cinta de leds que corre sobre el perchero
  const cinta = lienzo(2048, 64, (c, w, h) => { c.fillStyle = '#0a0a0a'; c.fillRect(0, 0, w, h); c.font = '700 46px "JetBrains Mono", monospace'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; const t = `DROP ${datos.drop}   ${datos.titulo.toUpperCase()}   SUPPLY BA   `, a = c.measureText(t).width, n = Math.max(1, Math.round(w / a)); c.scale(w / (a * n), 1); for (let i = 0; i < n; i++) c.fillText(t, i * a, h / 2 + 3); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0a0a0a'; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); });
  cinta.wrapS = T.RepeatWrapping;
  const led = new T.Mesh(new T.PlaneGeometry(6.4, .2), new T.MeshBasicMaterial({ map: cinta, color: new T.Color(1.5, 1.5, 1.5) })); led.position.set(-MEDIO + .03, 2.72, -4.1); led.rotation.y = Math.PI / 2; esc.add(led);

  // cortina de cadenas de bolitas: se abre cuando la cámara la atraviesa
  const CZ = -16.3, tiras = Array.from({ length: movil ? 34 : 50 }, (_, i) => ({ x: lerp(-MEDIO + .12, MEDIO - .12, i / ((movil ? 34 : 50) - 1)), a: 0, b: 0, va: 0, vb: 0 })), BOL = 52;
  const cortina = new T.InstancedMesh(new T.SphereGeometry(.0135, 8, 6), new T.MeshStandardMaterial({ color: '#b5b5b5', metalness: 1, roughness: .22, envMap: brillo, envMapIntensity: 1.6 }), tiras.length * BOL); cortina.instanceMatrix.setUsage(T.DynamicDrawUsage); cortina.frustumCulled = false; esc.add(cortina);

  // esferas del final: arrancan como un piso que respira, arman el número del drop y después el año
  const letrero = (txt, ancho, n) => { const w = 420, h = 200, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.font = '700 190px "Space Grotesk", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * .54, w); const d = g.getImageData(0, 0, w, h).data, p = []; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 128) p.push([(x - w / 2) / w * ancho, (h / 2 - y) / w * ancho]); let s = 7; for (let i = p.length - 1; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } return Array.from({ length: n }, (_, i) => p[i % p.length]); };
  const NE = movil ? 900 : 1700, angosto = innerWidth < innerHeight, LA = angosto ? 2.5 : 5.4, col = 50;
  const f06 = letrero(datos.drop, LA * .92, NE), f26 = letrero('2026', LA, NE);
  const esferas = new T.InstancedMesh(new T.SphereGeometry(angosto ? .015 : .024, 10, 8), new T.MeshStandardMaterial({ color: '#b4b4b4', roughness: .5, emissive: '#ededed', emissiveIntensity: .12 }), NE); esferas.instanceMatrix.setUsage(T.DynamicDrawUsage); esferas.frustumCulled = false; esc.add(esferas);

  // polvo en el aire
  const NP = movil ? 160 : 420, pol = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) { pol[i * 3] = (Math.random() - .5) * 6; pol[i * 3 + 1] = Math.random() * 3.2; pol[i * 3 + 2] = -Math.random() * 26; }
  const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pol, 3)); const polvo = new T.Points(gp, new T.PointsMaterial({ color: '#ededed', size: .016, map: lienzo(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }), transparent: true, opacity: .4, depthWrite: false })); polvo.visible = !quieto; esc.add(polvo);

  // velo: apaga el local detrás de la prenda elegida
  const velo = new T.Mesh(new T.PlaneGeometry(30, 30), new T.MeshBasicMaterial({ color: '#050505', transparent: true, opacity: 0, depthWrite: false, fog: false })); velo.renderOrder = 5; velo.visible = false; esc.add(velo);

  /* ---------- luces ---------- */
  esc.add(new T.HemisphereLight('#ffffff', '#262626', .55));
  const foco = new T.SpotLight('#ffffff', 40, 0, .52, .8, 1.7); foco.castShadow = true; foco.shadow.mapSize.set(movil ? 1024 : 2560, movil ? 1024 : 2560); foco.shadow.camera.near = 1; foco.shadow.camera.far = 9; foco.shadow.bias = -.00025; foco.shadow.normalBias = .006; foco.shadow.radius = 4; esc.add(foco, foco.target);
  const relleno = new T.DirectionalLight('#eef3ff', .5), contra = new T.DirectionalLight('#ffffff', 1.1); esc.add(relleno, contra);

  /* ---------- salida ---------- */
  let comp = null, bloom = null;
  if (!movil) {
    comp = new T.EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
    comp.addPass(new T.RenderPass(esc, cam)); bloom = new T.UnrealBloomPass(new T.Vector2(innerWidth / 2, innerHeight / 2), .26, .7, 1.05); comp.addPass(bloom); comp.addPass(new T.OutputPass());
  }

  /* ---------- recorrido ---------- */
  const cp = new T.CatmullRomCurve3(RUTA.map((k) => new T.Vector3(k[0], k[1], k[2])), false, 'centripetal'), cl = new T.CatmullRomCurve3(RUTA.map((k) => new T.Vector3(k[3], k[4], k[5])), false, 'centripetal');
  const S = [0]; for (const k of RUTA.slice(0, -1)) S.push(S.at(-1) + k[6]); const FIN = S.at(-1);
  const zonas = RUTA.map((k, i) => ({ id: k[7], s: S[i] })).filter((z) => z.id), sz = Object.fromEntries(zonas.map((z) => [z.id, z.s]));
  const ubicar = (s, p, l) => { let i = 0; while (i < S.length - 2 && s >= S[i + 1]) i++; const u = (i + entre((s - S[i]) / (S[i + 1] - S[i]), 0, 1)) / (S.length - 1); cp.getPoint(u, p); cl.getPoint(u, l); };
  const e = { s: 0, meta: 0, ap: quieto ? 1 : 0, mx: 0, my: 0, sx: 0, sy: 0, act: null, foco: 0, zoom: 1, zm: 1, pan: 0, vert: false, w: 1, h: 1, paso: 0 };
  const medir = () => {
    e.w = innerWidth; e.h = innerHeight; e.vert = e.w <= 760 || e.w <= e.h; cam.fov = e.vert ? 52 : 40; cam.aspect = e.w / e.h; cam.updateProjectionMatrix();
    r.setSize(e.w, e.h, false); if (comp) { comp.setPixelRatio(nitidez); comp.setSize(e.w, e.h); } lw.scale.setScalar(e.vert ? .78 : 1);
  };
  medir(); addEventListener('resize', medir);

  const luz = new T.Vector3(), blanco = new T.Vector3(), aux = new T.Vector3(), meta = new T.Vector3(), mira = new T.Vector3(), ade = new T.Vector3(), der = new T.Vector3(), antesP = new T.Vector3(), m4 = new T.Matrix4();
  // el punto del recorrido desde el que mejor se ve cada producto
  for (const it of items) { let mejor = 1e9; for (let s = sz.perchero; s <= FIN; s += .02) { ubicar(s, aux, mira); mira.sub(aux).normalize(); meta.copy(it.casa).sub(aux); const d = meta.length(), c = Math.acos(entre(meta.dot(mira) / d, -1, 1)) + Math.abs(d - 2.4) * .12; if (c < mejor) { mejor = c; it.s = s; } } }

  const rayo = new T.Raycaster(), pt = new T.Vector2();
  const tocar = (x, y) => {
    pt.set(x / e.w * 2 - 1, 1 - y / e.h * 2); rayo.setFromCamera(pt, cam);
    if (e.act && rayo.intersectObject(e.act.toque).length) return e.act.d.id;
    return rayo.intersectObjects(items.filter((i) => i.cerca).map((i) => i.zona))[0]?.object.userData.it.d.id ?? null;
  };
  const bola = (malla, i, x, y, z, k = 1) => { m4.makeScale(k, k, k); m4.setPosition(x, y, z); malla.setMatrixAt(i, m4); };

  let antes = performance.now(), corre = true, zona = '', cerca = null, levanta = -1;
  ubicar(0, antesP, mira);
  const cuadro = (ahora) => {
    if (!corre) return;
    const dt = Math.min(.05, (ahora - antes) / 1000), s = ahora / 1000; antes = ahora;
    e.ap = Math.min(1, e.ap + dt / 1.8); const ap = 1 - (1 - e.ap) ** 4;
    e.s = lerp(e.s, e.meta, quieto ? 1 : suave(4.2, dt)); e.sx = lerp(e.sx, e.mx, suave(4, dt)); e.sy = lerp(e.sy, e.my, suave(4, dt));
    ubicar(e.s, cam.position, mira);
    const andar = aux.copy(cam.position).sub(antesP).length(), dz = cam.position.z - antesP.z, dx = cam.position.x - antesP.x; antesP.copy(cam.position); e.paso += Math.min(andar, .2);
    ade.copy(mira).sub(cam.position).setY(0).normalize(); der.set(-ade.z, 0, ade.x);
    if (!quieto) { const quieta = 1 - e.foco * .7; cam.position.y += Math.sin(e.paso * 5.2) * .014 + e.sy * .06 * quieta; cam.position.addScaledVector(der, e.sx * .13 * quieta).addScaledVector(ade, -(1 - ap) * 1.4); mira.addScaledVector(der, e.sx * .3 * quieta); mira.y += e.sy * .12 * quieta; }
    cam.lookAt(mira); cam.updateMatrixWorld();
    const v = Math.sign(-dz || dx) * Math.hypot(dx, dz) / Math.max(dt, .004);

    /* el lugar */
    const abre = curva(e.s, .06, .86), sube = lerp(.2, DINTEL + .2, abre) * ap + (quieto ? 0 : Math.sin(s * 23) * .0025 * (abre > .01 && abre < .99 ? Math.min(3, Math.abs(e.meta - e.s) * 20) : .3));
    frente.visible = cam.position.z > -.4;
    if (frente.visible && sube !== levanta) { levanta = sube; for (let i = 0; i < tablas.count; i++) bola(tablas, i, 0, sube + TABLA / 2 + i * TABLA, -.06); tablas.instanceMatrix.needsUpdate = true; lw.position.set(0, 1.28 + sube, .02); lw.visible = sube < DINTEL; lw.material.opacity = 1 - curva(sube, .9, 1.9); derrame.material.opacity = Math.min(.5, .16 + sube * .3); }
    porticos.forEach((p, i) => {
      const on = i === 0 || cam.position.z < p.z + 6.4 + abre * 5; if (on && p.t < 0) p.t = s + (i ? 0 : .3); if (!on) p.t = -1;
      const q = s - p.t; const m = p.t < 0 ? 0 : quieto ? 1 : q < 0 ? 0 : q < .5 ? (Math.sin(q * 61 + i) * Math.sin(q * 23 + i * 2) > 0 ? .85 : .06) : 1;
      p.v = m > p.v ? m : lerp(p.v, m, suave(14, dt)); const b = p.v * (1 - e.foco * .55); p.luz.color.setScalar(b * (movil ? 1 : 2.1)); p.h.opacity = b * .1;
    });
    if (!quieto) { cinta.offset.x = s * .022 % 1; polvo.position.set(Math.sin(s * .11) * .25, Math.sin(s * .17) * .12, Math.sin(s * .07) * .3); }
    cortina.visible = cam.position.z < CZ + 9 && cam.position.z > CZ - 2.5;
    if (cortina.visible) {
      const zc = CZ - cam.position.z;
      tiras.forEach((t, i) => {
        const d = t.x - cam.position.x, w = Math.exp(-d * d * 3.2 - zc * zc * 1.1), ta = (d < 0 ? -1 : 1) * w * .75 + (quieto ? 0 : Math.sin(s * .9 + i * .5) * .012), tb = -w * .5 + (quieto ? 0 : Math.sin(s * .7 + i * .31) * .02);
        t.va += ((ta - t.a) * 42 - t.va * 5) * dt; t.a += t.va * dt; t.vb += ((tb - t.b) * 42 - t.vb * 5) * dt; t.b += t.vb * dt;
        for (let j = 0; j < BOL; j++) { const q = j / BOL, c = q ** 1.25; bola(cortina, i * BOL + j, t.x + t.a * c, ALTO - .02 - q * (ALTO - .25 + (i % 3) * -.07), CZ + t.b * c); }
      }); cortina.instanceMatrix.needsUpdate = true;
    }
    esferas.visible = cam.position.z < -14;
    if (esferas.visible) {
      const a = (e.s - sz.anillo + .5) / 1.2, b = (e.s - sz.final + .35) / .9;
      for (let i = 0; i < NE; i++) {
        const q = (i * .618) % 1, ka = curva(a, q * .5, q * .5 + .5), kb = curva(b, q * .45, q * .45 + .55), cx = (i % col) / (col - 1), cz = Math.floor(i / col) / Math.ceil(NE / col), [x1, y1] = f06[i], [x2, y2] = f26[i], ol = quieto ? 0 : Math.sin(s * 1.4 + cx * 9 + cz * 7);
        const arco = Math.sin(ka * Math.PI) * .5 + Math.sin(kb * Math.PI) * .7, x = lerp(lerp((cx - .5) * 6.2, x1, ka), x2, kb), y = lerp(lerp(.07 + ol * .05, 1.75 + y1, ka), 1.75 + y2, kb), zz = lerp(-26.6 + cz * 5, -26 + ol * .03, Math.max(ka, kb)) + arco;
        bola(esferas, i, x, y, zz, lerp(.5, 1, Math.max(ka, kb)));
      } esferas.instanceMatrix.needsUpdate = true;
    }

    /* los productos */
    e.zoom = lerp(e.zoom, e.zm, suave(9, dt)); e.foco = lerp(e.foco, e.act ? 1 : 0, quieto ? 1 : suave(6, dt)); if (e.foco < .002) e.foco = 0;
    const tan = Math.tan(cam.fov * Math.PI / 360); let fondo = 0;
    for (const it of items) {
      const on = it === e.act; it.k = lerp(it.k, on ? 1 : 0, quieto ? 1 : suave(on ? 6.5 : 5, dt)); if (it.k < .0005) it.k = 0;
      // cada producto entra a escena una sola vez, cuando uno se acerca
      if (quieto) it.ent = 1; else if (it.ent || on || e.s > (it.f === 'prenda' ? .75 + it.n * .1 : it.s - (it.f === 'cinturon' || it.f === 'bolso' ? .95 : 1.15))) { if (!it.ent) it.vel = -1.6; it.ent = Math.min(1, it.ent + dt / 1.25); }
      const falta = (1 - it.ent) ** 4;
      const dist = it.casa.distanceTo(cam.position); it.cerca = dist < 6.5 && it.ent > .5; it.eje.visible = it.base.visible = it.k > 0 || dist < 10; if (!it.eje.visible) continue;
      // péndulo: la percha responde a la velocidad con la que se recorre
      const f = (-v * .11 - it.vaiven) * 34 - it.vel * 3.2; it.vel += f * dt; it.vaiven += it.vel * dt; if (quieto) it.vaiven = 0;
      const cuelga = it.f === 'prenda' || it.f === 'collar';
      const corre = e.act && !on && e.act.f === it.f && Math.abs(e.act.n - it.n) === 1 ? Math.sign(it.n - e.act.n) * (it.f === 'collar' ? .08 : .16) : 0; it.aparte = lerp(it.aparte, corre, suave(6, dt));
      it.base.position.y = it.f === 'collar' ? falta * 2 : -falta * 1.7 - (it.f === 'anillo' && !it.k ? curva(e.s, sz.final - .45, sz.final + .25) * 1.9 : 0);
      it.eje.position.copy(it.casa); if (it.f === 'prenda') it.eje.position.z -= falta * 1.5 + it.aparte; else if (it.f === 'cinturon' || it.f === 'bolso') { it.eje.position.z -= it.aparte; it.eje.position.y -= falta * .5; } else { it.eje.position.y += it.base.position.y; it.eje.position.x += it.aparte; it.base.position.x = it.aparte; }
      if (it.k) {
        const altoV = e.vert ? .4 : .74, anchoV = e.vert ? .74 : .4;
        const d = (it.encuadre || 1) * Math.max(it.alto / (2 * tan * altoV), it.ancho / (2 * tan * cam.aspect * anchoV)); fondo = Math.max(fondo, d);
        const px = e.vert ? 0 : -.2, py = e.vert ? .4 : .02, dz = Math.max(.16, d / e.zoom); meta.set(px * tan * cam.aspect * dz, py * tan * dz - e.pan * it.alto * (1 - 1 / e.zoom), -dz).applyMatrix4(cam.matrixWorld);
        it.eje.position.lerp(meta, it.k * it.k * (3 - 2 * it.k));
      }
      const mirar = Math.atan2(cam.position.x - it.eje.position.x, cam.position.z - it.eje.position.z);
      const juego = quieto || e.zm > 1 ? 0 : Math.sin(s * .7 + it.fase) * .22;
      it.vuelta = lerp(it.vuelta, it.vm, quieto ? 1 : suave(11, dt)); let g = it.vuelta + juego + e.sx * .12; if (it.limite) g = entre(g, -it.limite, it.limite);
      // gorras, cinturones y anillo acompañan con la mirada a quien pasa
      let reposo = it.giro; if (it.limite) reposo += entre(giroCorto(mirar - it.giro), -.95, .95) * .85 + (quieto ? 0 : Math.sin(s * .6 + it.fase) * .1) + falta * 1.2; else if (it.f === 'collar' && !quieto) reposo += Math.sin(s * .5 + it.fase) * .5 + falta * 5;
      it.eje.rotation.y = reposo + giroCorto(mirar + g - reposo) * it.k;
      it.eje.rotation.z = cuelga ? (entre(it.vaiven, -.6, .6) * .55 + (quieto ? 0 : Math.sin(s * 1.1 + it.fase) * .008)) * (1 - it.k) : 0;
      it.g.rotation.x = cuelga && !quieto ? Math.sin(s * .9 + it.fase * 2) * .012 : 0;
      if (!on && it.k < .02) it.vuelta = it.vm = 0;
      it.g.children.forEach((c) => { if (c.userData.copia) c.visible = it.k < .5; });
      const orden = it.k > .02 ? 6 : 0; if (orden !== it.orden) { it.orden = orden; it.g.traverse((o) => { o.renderOrder = orden; }); }
    }
    velo.visible = e.foco > 0; if (velo.visible) { cam.getWorldDirection(aux); velo.position.copy(cam.position).addScaledVector(aux, (fondo || 1.6) + .45); velo.quaternion.copy(cam.quaternion); velo.material.opacity = e.foco * .72; }

    // nombre y precio al pie de lo que se tiene cerca
    if (rotulos) for (const it of items) {
      const n = rotulos.get(it.d.id); aux.copy(it.casa); aux.y -= it.alto / 2 + (it.f === 'gorra' || it.f === 'anillo' ? .13 : .06); const d = aux.distanceTo(cam.position); aux.project(cam); const enCuadro = aux.z < 1 && Math.abs(aux.x) < .86;
      const o = !e.act && it.ent > .7 && enCuadro && e.s > sz.perchero && e.s < sz.final - .4 && !(e.titulo && aux.x < 0 && aux.y < -.1) ? 1 - curva(d, 3.1, 3.9) : 0, f = o > .02;
      if (f) n.style.transform = `translate3d(${((aux.x + 1) * e.w / 2).toFixed(1)}px,${((1 - aux.y) * e.h / 2).toFixed(1)}px,0) translateX(-50%)`;
      if (f || n.dataset.o !== '0') { n.style.opacity = o.toFixed(2); n.dataset.o = f ? '1' : '0'; }
    }

    // la luz principal acompaña a la cámara y a la prenda que se acerca
    blanco.copy(cam.position).addScaledVector(ade, 2.6).setY(1.15); luz.copy(blanco).addScaledVector(der, -2.2).addScaledVector(ade, -2.9); luz.y = 3.1;
    for (const it of items) if (it.k) { const k = it.k * it.k; aux.copy(it.eje.position).addScaledVector(der, -2.35).addScaledVector(ade, -3.3); aux.y += 2; luz.lerp(aux, k); blanco.lerp(it.eje.position, k); }
    foco.position.copy(luz); foco.target.position.copy(blanco);
    relleno.position.copy(der).multiplyScalar(2.4).addScaledVector(ade, -3).setY(.9); contra.position.copy(der).multiplyScalar(1.6).addScaledVector(ade, 1.6).setY(2.6);

    comp ? comp.render(dt) : r.render(esc, cam);
    if (e.ap === 1 && dt > 0) { // si el equipo no llega, baja la resolución interna antes que la fluidez
      e.ms = lerp(e.ms ?? dt, dt, .04); e.n = (e.n || 0) + 1;
      if (e.n > 90 && e.ms > .024 && nitidez > .9) { nitidez = Math.max(.9, nitidez * .82); r.setPixelRatio(nitidez); medir(); e.n = 0; }
      else if (e.n > 150 && e.ms > .036 && !e.lento) { e.lento = true; alLento?.(); }
    }
    if (e.s !== e.us) { e.us = e.s; const z = zonas.findLast((z) => e.s >= z.s - .25) || zonas[0]; zona = z.id; e.titulo = e.s - z.s < .95; cerca = items.reduce((a, b) => (Math.abs(b.s - e.s) < Math.abs(a.s - e.s) ? b : a)); alMover({ p: e.s / FIN, zona, avance: e.s - z.s, tipo: e.s < sz.perchero - .3 || e.s > sz.final - .3 ? '' : cerca.d.tipo }); }
  };
  const todos = [tablas, cortina, esferas]; todos.forEach((m) => { for (let i = 0; i < m.count; i++) bola(m, i, 0, -5, 0); });
  await r.compileAsync(esc, cam);
  if (!movil) (async () => { for (const m of pendientes) await m.hd().catch(() => {}); })();

  return {
    tocar, pantallas: FIN,
    abrir() { antes = performance.now(); r.setAnimationLoop(cuadro); },
    apuntar(x, y) { if (quieto) return; e.mx = x / e.w * 2 - 1; e.my = 1 - y / e.h * 2; },
    rozar(id, px) { const it = items.find((i) => i.d.id === id); if (it && !quieto) it.vel = entre(it.vel + px * .035, -2.4, 2.4); },
    avanzar(p) { e.meta = entre(p, 0, 1) * FIN; },
    lugar: (id) => items.find((i) => i.d.id === id).s / FIN,
    girar(rad) { if (e.act) e.act.vm += rad; },
    acercar(f) { if (!e.act) return; e.zm = entre(e.zm * f, 1, 4); if (e.zm === 1) e.pan = 0; },
    subir(px) { e.pan = entre(e.pan + px / e.h * 1.2, -.6, .6); },
    get cerca() { return e.zm > 1; },
    elegir(id) { e.zm = 1; e.pan = 0; e.act = items.find((i) => i.d.id === id) || null; e.act?.hd?.forEach((m) => m.hd()); alElegir(e.act?.d || null); },
    cercano: () => (cerca || items[0]).d,
    girable: (id) => !items.find((i) => i.d.id === id)?.limite,
    pausa(p) { corre = !p; antes = performance.now(); r.setAnimationLoop(p ? null : cuadro); },
  };
}
