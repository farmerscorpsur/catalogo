// Vape de juguete para el panel: se desenvuelve, se arrastra, se mantiene apretado para fumar y se suelta para largar el humo.
(() => {
  const S = innerHeight < 700 ? 1 : 1.2, W = 104 * S, H = 232 * S, MAX = 40000, CLAVE = 'sba-vape';
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const est = { x: null, y: null, caladas: MAX, hielo: 2, sonido: true, abierto: false, paso: 'caja' };
  try { Object.assign(est, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch { /* arranca de fábrica */ }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(est)); } catch { /* sin memoria */ } };

  const css = document.createElement('style');
  css.textContent = `
  .vp-bar { position: fixed; left: 16px; bottom: calc(68px + env(safe-area-inset-bottom, 0px)); z-index: 31; display: flex; gap: 8px; }
  .vp-bar button { width: 48px; height: 48px; padding: 0; border-radius: 50%; border: 1px solid #cfcfcf; background: #fff; color: #050505; display: grid; place-items: center; cursor: pointer; }
  .vp-bar button[aria-pressed=true] { background: #050505; color: #fff; border-color: #050505; }
  .vp-bar button:focus-visible, .vp:focus-visible { outline: 3px solid #1d4f91; outline-offset: 3px; }
  .vp { position: fixed; left: 0; top: 0; width: ${W}px; height: ${H}px; z-index: 33; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; filter: drop-shadow(0 10px 14px rgba(0,0,0,.28)); }
  .vp.agarrado { cursor: grabbing; }
  .vp svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .vp [data-luz] { opacity: .25; transition: opacity .25s; }
  .vp.fumando [data-luz] { opacity: 1; }
  .vp-caja { position: fixed; left: 0; top: 0; width: ${200 * S}px; height: ${360 * S}px; z-index: 32; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; filter: drop-shadow(0 14px 18px rgba(0,0,0,.25)); transition: opacity .7s, translate .9s cubic-bezier(.5,0,.8,.4); }
  .vp-caja svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .vp-caja:focus-visible { outline: 3px solid #1d4f91; outline-offset: 6px; }
  .vp-caja.chau { opacity: 0; translate: 0 140px; pointer-events: none; }
  .vp-caja [data-plas] { transition: transform 1.1s cubic-bezier(.3,.1,.4,1), opacity 1.1s; }
  .vp-caja.rota [data-plas=arriba] { transform: translate(34px,-120px) rotate(16deg) !important; opacity: 0; }
  .vp-caja.rota [data-plas=abajo] { transform: translate(-6px,150px) rotate(-4deg); opacity: 0; }
  .vp-caja.rota [data-tira] { opacity: 0; transition: opacity .3s; }
  .vp-caja.suave [data-adentro] { transition: transform .7s cubic-bezier(.2,.8,.3,1); }
  .vp [data-film] { transition: opacity .7s, transform .8s; }
  .vp.sinfilm [data-film] { opacity: 0; transform: translate(20px,90px) rotate(14deg); }
  .vp-humo { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 34; pointer-events: none; }
  .vp-dice { position: fixed; left: 0; top: 0; z-index: 35; pointer-events: none; background: #050505; color: #fff; font: 600 13px/1.3 'Space Grotesk', system-ui, sans-serif; padding: 7px 11px; max-width: 200px; opacity: 0; transition: opacity .2s; }
  .vp-dice.on { opacity: 1; }
  .vp[hidden], .vp-caja[hidden], .vp-humo[hidden], .vp-bar [hidden] { display: none; }`;
  document.head.append(css);

  const barra = document.createElement('div');
  barra.className = 'vp-bar';
  barra.innerHTML = `
    <button type="button" data-v="abrir"><svg width="22" height="28" viewBox="0 0 22 28" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M8 7V2.500h6V7"/><rect x="4" y="7" width="14" height="19" rx="4"/><path d="M8 12h6v6H8z"/></svg></button>
    <button type="button" data-v="sonido"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path data-on d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/><path data-off d="M17 9.500l5 5M22 9.500l-5 5"/></svg></button>
    <button type="button" data-v="nueva" aria-label="Abrir una caja nueva" title="Abrir una caja nueva"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M5 9h14v12H5zM5 9l3-5h8l3 5M10 13h4"/></svg></button>`;
  const bAbrir = barra.querySelector('[data-v=abrir]'), bSonido = barra.querySelector('[data-v=sonido]'), bNueva = barra.querySelector('[data-v=nueva]');

  const vape = document.createElement('div');
  vape.className = 'vp'; vape.tabIndex = 0; vape.hidden = true;
  vape.setAttribute('role', 'button');
  vape.setAttribute('aria-label', 'Vape Ice King Mango Magic. Mantené apretado para fumar, arrastralo para moverlo.');
  const defs = document.createElement('div');
  defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  defs.innerHTML = `<svg width="0" height="0" aria-hidden="true"><defs>
      <linearGradient id="vpL" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".14" stop-color="#fff" stop-opacity=".05"/><stop offset=".8" stop-color="#5a3a10" stop-opacity="0"/><stop offset="1" stop-color="#5a3a10" stop-opacity=".32"/></linearGradient>
      <linearGradient id="vpB" x1="0" x2="1"><stop offset="0" stop-color="#777b80"/><stop offset=".3" stop-color="#d3d6d9"/><stop offset=".6" stop-color="#8b8f94"/><stop offset="1" stop-color="#55585c"/></linearGradient>
      <linearGradient id="vpP" x1="0" x2="1"><stop offset="0" stop-color="#2b2f36"/><stop offset=".35" stop-color="#07080b"/><stop offset="1" stop-color="#15181d"/></linearGradient>
      <linearGradient id="vpK" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc52e"/><stop offset=".55" stop-color="#ffab12"/><stop offset="1" stop-color="#ff9500"/></linearGradient>
      <linearGradient id="vpG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".22" stop-color="#fff" stop-opacity=".08"/><stop offset=".4" stop-color="#fff" stop-opacity=".42"/><stop offset=".47" stop-color="#fff" stop-opacity=".08"/><stop offset=".8" stop-color="#dfeaf5" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>
      <radialGradient id="vpA"><stop offset="0" stop-color="#7fe3ff" stop-opacity=".9"/><stop offset="1" stop-color="#7fe3ff" stop-opacity="0"/></radialGradient>
      <clipPath id="vpCuerpo"><rect x="6" y="40" width="92" height="188" rx="17"/></clipPath>
    </defs></svg>`;
  const copo = (x, y) => `<g data-copo transform="translate(${x} ${y})" stroke-width="1.700" stroke-linecap="round"><path d="M0-6.500V6.500M-5.600-3.250L5.600 3.250M-5.600 3.250L5.600-3.250"/></g>`;
  const LETRA = `font-family="'Space Grotesk',system-ui,sans-serif"`;
  const equipo = `
    <path d="M35 40c0-8 4-12 4-22 0-9 3-14 13-14s13 5 13 14c0 10 4 14 4 22z" fill="url(#vpB)"/>
    <ellipse cx="52" cy="6.500" rx="7" ry="1.800" fill="#222"/>
    <path d="M22 44c1-7 5-9 11-9h38c6 0 10 2 11 9z" fill="#9a9da1"/>
    <rect x="6" y="40" width="92" height="188" rx="17" fill="#fbf5ea"/>
    <g clip-path="url(#vpCuerpo)" fill="none" stroke-linecap="round">
      <path d="M-4 128L60 62M2 146L70 84" stroke="#ffd9a3" stroke-width="13"/>
      <path d="M-2 176L58 112M8 196L66 140" stroke="#ff9d3c" stroke-width="12"/>
      <path d="M4 164L50 118M26 214L64 174" stroke="#ffbe73" stroke-width="6"/>
      <path d="M-4 226L40 186M20 236L70 196" stroke="#f47b20" stroke-width="9"/>
      <path d="M10 118L34 94M44 220L62 204" stroke="#fff" stroke-width="3"/>
    </g>
    <rect x="6" y="40" width="92" height="188" rx="17" fill="url(#vpL)"/>
    <text x="13" y="70" ${LETRA} font-size="12.500" font-weight="700" letter-spacing="1.100" fill="#6b4a1c">ELFBAR</text>
    <text x="13" y="80" ${LETRA} font-size="6.500" font-weight="700" letter-spacing=".8" fill="#6b4a1c">ICE KING</text>
    <text x="13" y="219" ${LETRA} font-size="6.500" font-weight="700" fill="#3b2508">MANGO MAGIC</text>
    <rect x="66" y="54" width="29" height="160" rx="12" fill="url(#vpP)"/>
    <rect x="66" y="54" width="29" height="160" rx="12" fill="none" stroke="#7fe3ff" stroke-width="2" data-luz/>
    <circle cx="80.500" cy="146" r="38" fill="url(#vpA)" data-luz/>
    <g text-anchor="middle" ${LETRA}>
      <text x="80.500" y="78" font-size="7.500" font-weight="700" fill="#fff" data-n>40.000</text>
      <text x="80.500" y="86" font-size="5" fill="#aeb8c2">caladas</text>
      <text x="80.500" y="202" font-size="5.500" fill="#7fe3ff" data-carga>helado</text>
    </g>
    <g stroke="#7fe3ff">${copo(80.5, 108)}${copo(80.5, 138)}${copo(80.5, 168)}</g>`;
  vape.innerHTML = `<svg viewBox="0 0 104 232" aria-hidden="true">${equipo}
    <g data-film><rect data-resto x="64" y="52" width="33" height="164" rx="12" fill="url(#vpG)" stroke="#fff" stroke-opacity=".9"/>
      <g data-solapa><rect data-doblez x="62" width="37" rx="5" fill="#eef5fb" fill-opacity=".72" stroke="#fff"/><path data-oreja fill="#1d8fe0"/></g></g>
  </svg>`;

  const caja = document.createElement('div');
  caja.className = 'vp-caja'; caja.tabIndex = 0; caja.hidden = true; caja.setAttribute('role', 'button');
  caja.innerHTML = `<svg viewBox="0 0 200 360" aria-hidden="true">
    <defs><clipPath id="vpTira"><rect data-tirarec x="8" y="92" width="184" height="16"/></clipPath></defs>
    <path data-techo d="M20 60l8-12h144l8 12z"/>
    <g data-tapa><path d="M20 0h160l-10 52a6 6 0 0 1-6 5H36a6 6 0 0 1-6-5z" fill="#fff4dc" stroke="#e0c48d"/><text x="100" y="-24" transform="scale(1 -1)" text-anchor="middle" ${LETRA} font-size="13" font-weight="700" fill="#d98a00" letter-spacing="2">ELFBAR</text></g>
    <g data-adentro><g transform="translate(48 0)">${equipo}</g></g>
    <path d="M20 60h160v276a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" fill="url(#vpK)"/>
    <path d="M20 60h7v280h-3a4 4 0 0 1-4-4z" fill="#fff" fill-opacity=".28"/><path d="M174 60h6v276a4 4 0 0 1-4 4h-2z" fill="#7a4300" fill-opacity=".22"/>
    <g ${LETRA} text-anchor="middle" fill="#fff" font-weight="700">
      <text x="100" y="136" font-size="29" letter-spacing="4">ELFBAR</text>
      <text x="100" y="153" font-size="11.500" letter-spacing="3">ICE KING</text>
      <g fill="none" stroke="#fff" stroke-width="1.500"><rect x="34" y="168" width="34" height="30" rx="7"/><rect x="34" y="206" width="34" height="30" rx="7"/></g>
      <text x="51" y="184" font-size="9.500">40K</text><text x="51" y="193" font-size="6">puffs</text>
      <text x="51" y="222" font-size="9.500">3</text><text x="51" y="231" font-size="6">hielos</text>
    </g>
    <g fill="#e8f8ff" stroke="#8fd4f3" stroke-linejoin="round"><path d="M96 196l22-10 22 9v24l-22 10-22-9z"/><path d="M126 212l19-8 18 8v19l-18 8-19-8z"/><path d="M84 218l16-7 15 7v15l-15 7-16-7z"/><path d="M96 196l22 9 22-10M118 205v24M126 212l19 8 18-8M145 220v19M84 218l16 7 15-7M100 225v15" fill="none"/></g>
    <rect x="20" y="246" width="160" height="17" fill="#f47b20"/><text x="100" y="258.500" text-anchor="middle" ${LETRA} font-size="11" font-weight="700" fill="#fff" letter-spacing="1.500">MANGO MAGIC</text>
    <rect x="27" y="270" width="146" height="63" fill="#fff" stroke="#111" stroke-width="2"/>
    <g text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" fill="#111" font-size="9.500"><text x="100" y="286">WARNING:</text><text x="100" y="299">This product contains</text><text x="100" y="311">nicotine. Nicotine is an</text><text x="100" y="323">addictive chemical.</text></g>
    <g data-plas="abajo"><path d="M16 108l8-3 8 4 9-4 8 3 9-3 8 4 9-4 9 3 8-3 9 4 8-4 9 3 9-3 8 4 9-4 8 3 9-3 8 4 7-3v236H16z" fill="url(#vpG)" stroke="#fff" stroke-opacity=".8"/><path d="M30 318l26-28M150 322l22-40M36 130l10 32M168 130l-12 26" stroke="#fff" stroke-opacity=".7" stroke-width="1.500" fill="none"/></g>
    <g data-plas="arriba"><path d="M16 94V54l10-9h148l10 9v40l-8 3-9-4-8 4-9-3-8 3-9-4-9 4-8-3-9 3-8-4-9 4-9-3-8 3-9-4-8 4-9-3-8 3-9-4z" fill="url(#vpG)" stroke="#fff" stroke-opacity=".8"/><path d="M26 45l18 18M174 45l-20 16" stroke="#fff" stroke-opacity=".8" fill="none"/></g>
    <g data-tira><rect x="16" y="95" width="168" height="10" fill="#d01f2e" fill-opacity=".92" clip-path="url(#vpTira)"/>
      <g data-rollo><path d="M-16-7h18v14h-18a5 5 0 0 1 0-14z" fill="#d01f2e"/><circle r="8" fill="#e8434f"/><path d="M0-4.500a4.500 4.500 0 1 0 4.500 4.500" fill="none" stroke="#fff" stroke-width="1.500"/></g></g>
  </svg>`;
  const lienzo = document.createElement('canvas'); lienzo.className = 'vp-humo'; lienzo.hidden = true; lienzo.setAttribute('aria-hidden', 'true');
  const globo = document.createElement('div'); globo.className = 'vp-dice'; globo.setAttribute('role', 'status');
  document.body.append(defs, barra, caja, vape, lienzo, globo);
  const g = lienzo.getContext('2d'), nTxt = vape.querySelector('[data-n]'), cargaTxt = vape.querySelector('[data-carga]');

  function pintar() {
    nTxt.textContent = est.caladas.toLocaleString('es-AR');
    vape.querySelectorAll('[data-copo]').forEach((c, i) => { c.style.opacity = i < est.hielo ? 1 : .18; });
    cargaTxt.textContent = ['', 'fresco', 'helado', 'polo sur'][est.hielo];
    lienzo.hidden = bSonido.hidden = bNueva.hidden = !est.abierto;
    vape.hidden = !est.abierto || est.paso === 'caja'; caja.hidden = !est.abierto || (est.paso !== 'caja' && !caja.classList.contains('chau'));
    vape.classList.toggle('sinfilm', est.paso === 'listo');
    bAbrir.setAttribute('aria-pressed', est.abierto);
    bAbrir.setAttribute('aria-label', est.abierto ? 'Guardar el vape' : 'Sacar el vape'); bAbrir.title = est.abierto ? 'Guardar el vape' : 'Sacar el vape';
    bSonido.setAttribute('aria-label', est.sonido ? 'Silenciar el vape' : 'Activar el sonido del vape');
    bSonido.querySelector('[data-on]').style.display = est.sonido ? '' : 'none';
    bSonido.querySelector('[data-off]').style.display = est.sonido ? 'none' : '';
  }

  // ───────── Humo ─────────
  const sprite = (r, gr, b) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), d = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, `rgba(${r},${gr},${b},.5)`); d.addColorStop(.5, `rgba(${r},${gr},${b},.2)`); d.addColorStop(1, `rgba(${r},${gr},${b},0)`);
    x.fillStyle = d; x.fillRect(0, 0, 128, 128); return c;
  };
  // Fondo del panel claro: hace falta un gris para que el humo se vea, y blanco para darle volumen
  const TONOS = [null, sprite(184, 178, 170), sprite(170, 180, 192), sprite(150, 184, 212)], BLANCO = sprite(255, 255, 255);
  let flota = null, humo = [], ang = 0, vAng = 0, vx = 0, vy = 0;
  const RES = .5; // el humo es difuso: a media resolución se ve igual y no traba el celular
  const tope = quieto ? 60 : 360;
  let ritmo = 16.7; // milisegundos por cuadro, promediados: si el equipo no llega, sale menos humo
  const boca = () => { const a = ang, dy = -H / 2 + 4; return { x: est.x + W / 2 - Math.sin(a) * dy, y: est.y + H / 2 + Math.cos(a) * dy, dx: Math.sin(a), dy: -Math.cos(a) }; };
  function soltar(x, y, dx, dy, r, vida) {
    if (humo.length >= tope) humo.shift();
    humo.push({ x, y, dx, dy, r, t: 0, vida, s: Math.random() * 9, img: Math.random() < .45 ? BLANCO : TONOS[est.hielo] });
  }
  function aro() {
    const b = boca(), n = quieto ? 14 : 34;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, px = Math.cos(a), py = Math.sin(a) * .45;
      soltar(b.x + px * 9, b.y - 8 + py * 9, b.dx * 2 + px * .75, b.dy * 2 + py * .75, 7, 130);
      humo.at(-1).aro = true;
    }
    despertar();
  }

  // ───────── Sonido ─────────
  let ac, ruido, vol, filtro;
  function audio() {
    if (!est.sonido) return false;
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .004 ? 1 : .3); // chasquidos de la resistencia
        ruido = ac.createBufferSource(); ruido.buffer = buf; ruido.loop = true;
        filtro = ac.createBiquadFilter(); filtro.type = 'bandpass'; vol = ac.createGain(); vol.gain.value = 0;
        ruido.connect(filtro).connect(vol).connect(ac.destination); ruido.start();
      }
      ac.resume(); return true;
    } catch { return false; }
  }
  const sonar = (hz, v, seg) => { if (!audio()) return; filtro.frequency.setTargetAtTime(hz, ac.currentTime, .05); vol.gain.setTargetAtTime(v, ac.currentTime, seg); };
  const callar = (seg = .08) => { if (ac) vol.gain.setTargetAtTime(0, ac.currentTime, seg); };

  let ultCruj = 0;
  function crujir(fuerte = 1, grave) { // un chasquidito de plástico (o de cartón, más grave)
    const t = performance.now(); if (t - ultCruj < 38 || !audio()) return; ultCruj = t;
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), a = ac.currentTime, dur = .03 + Math.random() * .05;
    n.buffer = ruido.buffer; f.type = 'bandpass'; f.frequency.value = (grave ? 500 : 2600) + Math.random() * (grave ? 500 : 2600); f.Q.value = .8;
    v.gain.setValueAtTime(.16 * fuerte * (.5 + Math.random() * .5), a); v.gain.exponentialRampToValueAtTime(.0008, a + dur);
    n.connect(f).connect(v).connect(ac.destination); n.start(a, Math.random() * 1.5, dur + .02);
  }
  function pop() {
    if (!audio()) return;
    const o = ac.createOscillator(), v = ac.createGain(), a = ac.currentTime;
    o.frequency.setValueAtTime(260, a); o.frequency.exponentialRampToValueAtTime(90, a + .12);
    v.gain.setValueAtTime(.16, a); v.gain.exponentialRampToValueAtTime(.001, a + .18);
    o.connect(v).connect(ac.destination); o.start(a); o.stop(a + .2);
  }

  // ───────── Fumar ─────────
  let pitada = 0, exhala = 0, fuerza = 0, tGlobo;
  const FRASES = ['Soltá los hombros.', 'Todo a su tiempo.', 'Mango con hielo, tranqui.', 'Una cosa a la vez.', 'Vienen bien.', 'Aflojá la mandíbula.', 'Mirá cómo se va el humo.'];
  function decir(t, fijo) {
    globo.textContent = t; globo.classList.add('on');
    clearTimeout(tGlobo); if (!fijo) tGlobo = setTimeout(() => globo.classList.remove('on'), 2600);
    despertar();
  }
  function aspirar() {
    if (pitada) return;
    pitada = performance.now(); exhala = 0; vape.classList.add('fumando'); sonar(700 + est.hielo * 200, .14, .3); decir('Inhalá…', true);
  }
  function largar() {
    if (!pitada) return;
    const seg = Math.min(5, (performance.now() - pitada) / 1000);
    pitada = 0; vape.classList.remove('fumando');
    fuerza = .5 + seg / 5; exhala = Math.round(24 + seg * 32);
    est.caladas--;
    if (est.caladas < 1) setTimeout(cajaNueva, 3000);
    decir(est.caladas < 1 ? 'Se terminó. Ya viene otra cajita.' : (MAX - est.caladas) % 4 === 0 ? FRASES[Math.floor(Math.random() * FRASES.length)] : 'Largá despacio…');
    sonar(340, .1, .12); setTimeout(() => { if (!pitada) callar(.6); }, 400 + seg * 260);
    pintar(); guardar(); despertar();
  }

  // ───────── Animación: solo corre mientras hay algo para mover ─────────
  let cuadro = 0, previo = 0;
  const despertar = () => { if (!cuadro && est.abierto) { previo = performance.now(); cuadro = requestAnimationFrame(paso); } };
  function paso(ahora) {
    const k = Math.min(3, (ahora - previo) / 16.7); ritmo += (Math.min(60, ahora - previo) - ritmo) * .08; previo = ahora;
    const meta = Math.max(-.6, Math.min(.6, vx * .022));
    vAng += (meta - ang) * .09 * k; vAng *= Math.pow(.84, k); ang += vAng * k;
    vx *= Math.pow(.8, k); vy *= Math.pow(.8, k);
    if (flota != null) { est.y += (flota - est.y) * .05 * k; if (Math.abs(flota - est.y) < 1) { flota = null; guardar(); } }
    if (pitada && ahora - pitada > 5500) largar();
    const b = boca();
    if (exhala > 0) {
      const gasto = Math.min(exhala, quieto ? 1 : 3), n = ritmo > 28 ? 1 : gasto; exhala -= gasto;
      for (let i = 0; i < n; i++) {
        const ab = (Math.random() - .5) * 1.5, v = (1.6 + Math.random() * 4.2) * fuerza;
        soltar(b.x, b.y, (b.dx + ab) * v + vx * .12, b.dy * v + vy * .12, 20 + Math.random() * 27, 260 + Math.random() * 220);
      }
    } else if (pitada && Math.random() < .12 * k) soltar(b.x, b.y, (Math.random() - .5) * .5, -.5, 4, 45);
    vape.style.transform = `translate(${est.x}px,${est.y}px) rotate(${ang}rad)`;
    const enCaja = est.paso === 'caja', gx = enCaja ? innerWidth / 2 : est.x + W / 2, gy = enCaja ? cajaY() - (etapa ? 26 : -30) * S - globo.offsetHeight : est.y - 46;
    globo.style.transform = `translate(${Math.max(8, Math.min(innerWidth - globo.offsetWidth - 8, gx - globo.offsetWidth / 2))}px,${Math.max(8, Math.min(innerHeight - 40, gy))}px)`;

    g.setTransform(RES, 0, 0, RES, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    humo = humo.filter((p) => (p.t += k) < p.vida);
    for (const p of humo) {
      const f = p.t / p.vida;
      if (p.aro) { p.dx *= Math.pow(.988, k); p.dy *= Math.pow(.985, k); p.r += .16 * k; }
      else {
        p.dx = p.dx * Math.pow(.95, k) + Math.sin(p.y / 46 + p.s + ahora / 900) * .05 * k;
        p.dy = p.dy * Math.pow(.95, k) - .026 * k; p.r += .8 * k;
      }
      p.x += p.dx * k; p.y += p.dy * k;
      g.globalAlpha = Math.min(1, p.t / 5) * Math.pow(1 - f, 1.4) * .9;
      g.drawImage(p.img, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    g.globalAlpha = 1;
    const vivo = humo.length || flota != null || pitada || exhala || agarre || Math.abs(ang) > .002 || Math.abs(vAng) > .002;
    cuadro = vivo ? requestAnimationFrame(paso) : 0;
  }

  // ───────── Desenvolver: plástico, tapa, sacar el equipo ─────────
  const PASOS = ['Tirá de la cinta roja para el costado', 'Levantá la tapa', 'Sacalo para arriba', 'Despegá el film para abajo'];
  let etapa = 0, av = 0, film = 0, tCaja = null, anima = 0;
  const cajaY = () => Math.max(20, Math.min(innerHeight - 440 * S, (innerHeight - 360 * S) / 2 + 40));
  const q = (sel) => caja.querySelector(sel);
  function pintarCaja() {
    const y = cajaY();
    caja.style.transform = `translate(${innerWidth / 2 - 100 * S}px,${y}px)`;
    caja.classList.toggle('rota', etapa > 0);
    const x0 = 16 + 168 * (etapa ? 1 : av);
    q('[data-tirarec]').setAttribute('x', x0); q('[data-rollo]').style.transform = `translate(${x0}px,100px) rotate(${etapa ? 0 : av * 720}deg)`;
    q('[data-plas=arriba]').style.transform = `translate(0,${-7 * av}px) rotate(${etapa ? 0 : -1.5 * av}deg)`;
    q('[data-tapa]').style.transform = `translate(0,60px) scale(1,${etapa === 0 ? -.001 : etapa === 1 ? -Math.max(.001, av) : -1})`;
    q('[data-techo]').setAttribute('fill', etapa ? '#5a3a06' : '#ffd769');
    q('[data-adentro]').style.transform = `translate(0,${etapa < 2 ? 88 : 40 - av * 200}px)`;
    caja.setAttribute('aria-label', 'Caja de Ice King Mango Magic. ' + PASOS[etapa] + ', o apretá Enter.');
  }
  function pintarFilm() {
    const f = 52 + 164 * film, alto = Math.min(216 + 40 - f, 164 * film * .62), v = vape.querySelector.bind(vape);
    v('[data-resto]').setAttribute('y', f); v('[data-resto]').setAttribute('height', Math.max(0, 216 - f));
    v('[data-doblez]').setAttribute('y', f - 1); v('[data-doblez]').setAttribute('height', Math.max(0, alto));
    v('[data-oreja]').setAttribute('d', `M76 ${f + alto - 2}h11v9a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4z`);
  }
  function avanzar(d) {
    if (d <= 0) return;
    if (est.paso === 'film') {
      film = Math.min(1, film + d); pintarFilm(); crujir(.7);
      if (film === 1) { est.paso = 'listo'; flota = Math.max(est.y, innerHeight * .56 - H / 2); pintar(); guardar(); pop(); decir('Listo. Mantené apretado y respirá.'); }
      return;
    }
    if (est.paso !== 'caja') return;
    av = Math.min(1, av + d); crujir(etapa ? .8 : 1, etapa > 0);
    if (av === 1) {
      if (etapa === 2) return sacar();
      etapa++; av = 0; caja.classList.toggle('suave', etapa === 2); if (etapa === 2) setTimeout(() => caja.classList.remove('suave'), 750);
      if (tCaja) tCaja.fin = true; // cada paso pide un gesto nuevo
      decir(PASOS[etapa], true);
    }
    pintarCaja();
  }
  function sacar() {
    pintarCaja(); pop();
    est.x = innerWidth / 2 - W / 2; est.y = cajaY() + (40 - 200) * S; est.paso = 'film'; film = 0; ang = vAng = vx = vy = 0;
    q('[data-adentro]').style.visibility = 'hidden'; caja.classList.add('chau');
    pintarFilm(); pintar(); ubicar(); guardar(); decir(PASOS[3], true);
    setTimeout(() => { caja.classList.remove('chau'); pintar(); }, 950);
  }
  function solo() { // con un toque (o Enter) el paso se completa solo
    if (anima) return;
    const [p0, e0] = [est.paso, etapa]; let t = performance.now();
    const f = (n) => { const d = (n - t) / 1000; t = n; anima = 0; if (est.abierto && est.paso === p0 && etapa === e0) { anima = requestAnimationFrame(f); avanzar(d); } };
    anima = requestAnimationFrame(f);
  }
  function cajaNueva() {
    pitada = exhala = 0; vape.classList.remove('fumando'); callar();
    Object.assign(est, { paso: 'caja', caladas: MAX }); etapa = av = film = 0;
    caja.classList.remove('chau', 'rota'); q('[data-adentro]').style.visibility = '';
    pintar(); pintarCaja(); pintarFilm(); guardar(); if (est.abierto) decir(PASOS[0], true);
  }
  caja.addEventListener('pointerdown', (e) => {
    if (e.button || tCaja) return;
    try { caja.setPointerCapture(e.pointerId); } catch { /* el dedo ya se levantó */ }
    tCaja = { id: e.pointerId, x: e.clientX, y: e.clientY, movio: 0 }; audio();
  });
  caja.addEventListener('pointermove', (e) => {
    if (tCaja?.id !== e.pointerId) return;
    const dx = e.clientX - tCaja.x, dy = e.clientY - tCaja.y; tCaja.x = e.clientX; tCaja.y = e.clientY; tCaja.movio += Math.abs(dx) + Math.abs(dy);
    if (!tCaja.fin) avanzar(etapa === 0 ? dx / (165 * S) : -dy / ((etapa === 1 ? 80 : 190) * S));
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) caja.addEventListener(t, (e) => {
    if (tCaja?.id !== e.pointerId) return;
    const toque = e.type === 'pointerup' && tCaja.movio < 6; tCaja = null; if (toque) solo();
  });
  caja.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) solo(); } });

  // ───────── Arrastre ─────────
  let agarre = null;
  function ubicar() {
    lienzo.width = innerWidth * RES; lienzo.height = innerHeight * RES;
    if (est.x == null) { est.x = innerWidth / 2 - W / 2; est.y = innerHeight / 2 - H / 2; }
    if (est.paso === 'caja') pintarCaja();
    est.x = Math.max(-W * .3, Math.min(innerWidth - W * .7, est.x)); est.y = Math.max(0, Math.min(innerHeight - H * .6, est.y));
    vape.style.transform = `translate(${est.x}px,${est.y}px) rotate(${ang}rad)`; despertar();
  }
  vape.addEventListener('pointerdown', (e) => {
    if (e.button || agarre) return;
    try { vape.setPointerCapture(e.pointerId); } catch { /* el dedo ya se levantó */ }
    const c = vape.getBoundingClientRect();
    agarre = { id: e.pointerId, ox: e.clientX - est.x, oy: e.clientY - est.y, x: e.clientX, y: e.clientY, movio: 0,
      pantalla: (e.clientX - c.left) / c.width > .6 && (e.clientY - c.top) / c.height > .22,
      film: est.paso === 'film', reloj: est.paso === 'film' ? 0 : setTimeout(aspirar, 170) };
    flota = null; vape.classList.add('agarrado'); audio(); despertar();
  });
  vape.addEventListener('pointermove', (e) => {
    if (agarre?.id !== e.pointerId) return;
    const dx = e.clientX - agarre.x, dy = e.clientY - agarre.y; agarre.x = e.clientX; agarre.y = e.clientY;
    agarre.movio += Math.abs(dx) + Math.abs(dy);
    if (agarre.film) return avanzar(est.paso === 'film' ? dy / (150 * S) : 0);
    vx = vx * .5 + dx; vy = vy * .5 + dy;
    est.x = e.clientX - agarre.ox; est.y = e.clientY - agarre.oy; despertar();
  });
  const soltarVape = (e) => {
    if (agarre?.id !== e.pointerId) return;
    const a = agarre; agarre = null; clearTimeout(a.reloj); vape.classList.remove('agarrado');
    if (a.film) { if (e.type === 'pointerup' && a.movio < 6) solo(); }
    else if (pitada) largar();
    else if (e.type === 'pointerup' && a.movio < 6) {
      if (a.pantalla) { est.hielo = est.hielo % 3 + 1; pintar(); decir(['', 'Hielo 1: fresco', 'Hielo 2: helado', 'Hielo 3: polo sur'][est.hielo]); }
      else aro();
    }
    ubicar(); guardar();
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) vape.addEventListener(t, soltarVape);
  vape.addEventListener('contextmenu', (e) => e.preventDefault());
  vape.addEventListener('keydown', (e) => {
    const m = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (m) { e.preventDefault(); est.x += m[0]; est.y += m[1]; vx = m[0]; ubicar(); guardar(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) est.paso === 'film' ? solo() : aspirar(); }
  });
  vape.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') largar(); });
  vape.addEventListener('blur', () => { if (!agarre) largar(); });
  // El mouse (o el dedo) sopla el humo que tiene cerca
  let mx = 0, my = 0;
  addEventListener('pointermove', (e) => {
    const dx = Math.max(-30, Math.min(30, e.clientX - mx)), dy = Math.max(-30, Math.min(30, e.clientY - my)); mx = e.clientX; my = e.clientY;
    for (const p of humo) { const d = Math.hypot(p.x - mx, p.y - my); if (d < 90) { p.dx += dx * .05 * (1 - d / 90); p.dy += dy * .05 * (1 - d / 90); } }
  }, { passive: true });
  addEventListener('resize', () => { if (est.abierto) ubicar(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { largar(); callar(); } });

  bAbrir.addEventListener('click', () => {
    est.abierto = !est.abierto; pintar(); guardar();
    if (est.abierto) { ubicar(); if (est.paso === 'listo') decir('Mantené apretado y respirá.'); else decir(est.paso === 'film' ? PASOS[3] : PASOS[etapa], true); }
    else { pitada = exhala = 0; humo = []; vape.classList.remove('fumando'); globo.classList.remove('on'); callar(); }
  });
  bSonido.addEventListener('click', () => { est.sonido = !est.sonido; if (!est.sonido) callar(); pintar(); guardar(); });
  bNueva.addEventListener('click', cajaNueva);
  pintar(); pintarCaja(); pintarFilm();
  if (est.abierto) { ubicar(); if (est.paso !== 'listo') decir(est.paso === 'film' ? PASOS[3] : PASOS[0], true); }
})();
