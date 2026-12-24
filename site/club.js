(async () => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'supplyba_socio_v1', ALB = 'supplyba_album_v1', PREV = 'supplyba_club_preview_v1';
  // códigos de vista previa (guardados como hash): desbloquean los 12 stickers solo en este dispositivo
  const CODIGOS = { '71348891c0b5193ef7aec134246864b7076e430367f8fff52b412b8b20114282': 'Rama', 'f3797e1c06c338e8e615c1e7f522f20f3510f0d8caa1ef7662984495416472f8': 'Moli' };
  const sha256 = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const preview = () => { try { return JSON.parse(localStorage.getItem(PREV)) || null; } catch { return null; } };
  let cfg;
  try { cfg = await fetch('config.json').then((r) => r.json()); } catch { return; }
  const club = cfg.club || {};
  const wa = `https://wa.me/${cfg.whatsapp}`;
  if (!club.activo) { $('#club').innerHTML = '<p class="soon">El club todavía no está abierto. ¡Muy pronto!</p>'; return; }

  const niveles = (club.niveles || []).slice().sort((a, b) => a.stickers - b.stickers);
  const top = niveles[niveles.length - 1];
  $('#cLead').textContent = club.bajada || '';

  /* ---------- meses del álbum ---------- */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const [y0, m0] = String(club.inicio || '2026-11').split('-').map(Number);
  const now = new Date(); const curKey = now.getFullYear() * 12 + now.getMonth();
  const total = Number(club.mesesAlbum) || 12;
  const slots = Array.from({ length: total }, (_, i) => {
    const k = y0 * 12 + (m0 - 1) + i;
    const y = Math.floor(k / 12), m = k % 12;
    const mes = `${y}-${String(m + 1).padStart(2, '0')}`;
    const def = (club.stickers || []).find((x) => x.mes === mes) || {};
    return { n: i + 1, mes, label: `drop ${String(i + 1).padStart(2, '0')} · ${MESES[m].slice(0, 3)} ${String(y).slice(2)}`, nombre: def.nombre || `Drop ${String(i + 1).padStart(2, '0')}`, img: def.img || '', open: k <= Math.max(curKey, y0 * 12 + m0 - 1) };
  });

  const levelFor = (n) => niveles.filter((l) => n >= l.stickers).pop() || null;
  const nextFor = (n) => niveles.find((l) => n < l.stickers) || null;
  const loadAlb = (real) => { if (!real && preview()) return new Set(slots.map((x) => x.n)); try { const a = JSON.parse(localStorage.getItem(ALB)); return new Set(Array.isArray(a) ? a : []); } catch { return new Set(); } };
  const saveAlb = (set) => { try { localStorage.setItem(ALB, JSON.stringify([...set].sort((a, b) => a - b))); } catch {} };
  const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.codigo ? s : null; } catch { return null; } };

  /* ---------- resumen de arriba ---------- */
  const pct = (txt) => { const m = String(txt).match(/(\d+)\s*%/); return m ? +m[1] : 0; };
  const bestPct = Math.max(0, ...niveles.flatMap((n) => n.beneficios.map(pct)));
  $('#cPerks').innerHTML =
    `<div><b>1 por mes</b><span>sticker nuevo con tu compra</span></div>` +
    `<div><b>${niveles.length} niveles</b><span>de ${esc(niveles[0]?.nombre || '')} a ${esc(top?.nombre || '')}</span></div>` +
    (bestPct ? `<div><b>Hasta ${bestPct}%</b><span>de descuento permanente</span></div>` : '') +
    `<div><b>Gratis</b><span>sin mail ni contraseña</span></div>`;

  /* ---------- niveles ---------- */
  $('#ladder').innerHTML = niveles.map((n) =>
    `<article class="lv${n === top ? ' top-tier' : ''}" data-st="${n.stickers}"><div class="top"><h3>${esc(n.nombre)}</h3><span class="from">${n.stickers} ${n.stickers === 1 ? 'sticker' : 'stickers'}</span></div>` +
    `<ul>${n.beneficios.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` +
    `<div class="bar" aria-hidden="true"><i></i></div></article>`).join('');
  $('#faq').innerHTML = (club.reglas || []).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');

  /* ---------- álbum ---------- */
  const rot = (n) => ((n * 37) % 7) - 3; // giro fijo por sticker, para que parezcan pegados a mano
  const LOCK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="11" width="14" height="10"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const renderAlbum = (popN) => {
    const own = loadAlb();
    $('#album').innerHTML = slots.map((sl) => {
      const has = own.has(sl.n);
      const open = sl.open || !!preview();
      const cls = !open ? 'lock' : has ? 'av own' : 'av';
      const face = !open ? `<b>${LOCK}</b>` : sl.img ? `<img src="${esc(sl.img)}" alt="">${has ? '' : `<b>${String(sl.n).padStart(2, '0')}</b>`}` : `<b>${String(sl.n).padStart(2, '0')}</b>`;
      const state = !open ? 'todavía no salió' : has ? 'lo tengo' : 'no lo tengo';
      const tag = has ? '<span class="tag">✓ Lo tengo</span>' : open ? '<span class="tag" style="color:var(--mute)">Tocá si lo tenés</span>' : '';
      return `<button type="button" class="slot ${cls}${popN === sl.n ? ' pop' : ''}" data-n="${sl.n}" style="--r:${rot(sl.n)}deg" ${open ? `aria-pressed="${has}"` : 'disabled'} aria-label="${esc(sl.nombre)}, ${esc(sl.label)}, ${state}">` +
        `<span class="stk">${face}</span><small>${esc(sl.label)}</small>${tag}</button>`;
    }).join('');
    const n = own.size;
    const lvl = levelFor(n), nxt = nextFor(n);
    $('#prevBar').hidden = !preview();
    $('#albN').textContent = `${n}/${total}`;
    $('#albBar').style.width = `${Math.round((n / total) * 100)}%`;
    $('#albLvl').textContent = lvl ? `Nivel ${lvl.nombre}` : '';
    $('#albTxt').textContent = nxt
      ? `Te ${nxt.stickers - n === 1 ? 'falta 1 sticker' : `faltan ${nxt.stickers - n} stickers`} para ${nxt.nombre}. Tocá los que ya tenés; los próximos se desbloquean mes a mes.`
      : '¡Completaste el último nivel! Mandanos la foto y te activamos todo.';
    document.querySelectorAll('.lv').forEach((el) => {
      const need = +el.dataset.st;
      el.querySelector('.bar i').style.width = `${Math.min(100, Math.round((n / need) * 100))}%`;
    });
    const s = load();
    const real = loadAlb(true);
    const which = [...real].sort((a, b) => a - b).map((k) => String(k).padStart(2, '0')).join(', ');
    $('#albWa').href = `${wa}?text=${encodeURIComponent(
      `Hola Supply BA! Quiero validar mis stickers del club${s ? ` (código ${s.codigo}, ${s.nombre})` : ''}. ` +
      (real.size ? `Tengo ${real.size}: ${which}. Te mando la foto.` : 'Te mando la foto.'))}`;
    paintCard();
  };
  $('#album').addEventListener('click', (e) => {
    const b = e.target.closest('.slot.av'); if (!b || preview()) return;
    const n = +b.dataset.n; const own = loadAlb();
    const add = !own.has(n);
    if (add) own.add(n); else own.delete(n);
    saveAlb(own); renderAlbum(add ? n : 0);
    window.sbMedir?.('club_sticker', { sticker: n, tiene: add });
  });

  /* ---------- tarjeta ---------- */
  const newCode = () => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O/1/I para dictarlo fácil
    const b = new Uint8Array(4); crypto.getRandomValues(b);
    return 'SBA-' + [...b].map((x) => A[x % A.length]).join('');
  };
  function paintCard() {
    const s = load(); const n = loadAlb().size; const lvl = levelFor(n);
    const card = $('#sCard');
    card.classList.toggle('empty', !s);
    card.classList.toggle('black', !!lvl && lvl === top);
    $('#sCode').textContent = s ? s.codigo : 'SBA-····';
    $('#sName').textContent = s ? s.nombre : 'Tu nombre';
    $('#sCount').textContent = `${n}/${total}`;
    $('#sLvl').textContent = lvl ? lvl.nombre : 'Sin stickers';
    $('#joinForm').hidden = !!s;
    $('#joined').hidden = !s;
    if (s) {
      $('#jWa').href = `${wa}?text=${encodeURIComponent(`Hola Supply BA! Me sumé al ${club.nombre || 'club'}. Soy ${s.nombre} y mi código de socio es ${s.codigo}.`)}`;
      $('#jAsk').href = `${wa}?text=${encodeURIComponent(`Hola Supply BA! ¿Qué nivel tengo validado en el club? Mi código de socio es ${s.codigo}.`)}`;
    }
  }
  $('#joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = $('#jName').value.trim().replace(/\s+/g, ' ').slice(0, 28);
    if (!nombre) return;
    try { localStorage.setItem(KEY, JSON.stringify({ nombre, codigo: newCode(), desde: new Date().toISOString() })); } catch {}
    renderAlbum();
    $('#sCard').animate([{ transform: 'rotateY(180deg) scale(.9)' }, { transform: 'rotateY(0) scale(1)' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
    window.sbMedir?.('club_join', {});
  });
  $('#jCopy').addEventListener('click', async () => {
    const s = load(); if (!s) return;
    try { await navigator.clipboard.writeText(s.codigo); $('#jCopy').textContent = '¡Copiado!'; } catch { $('#jCopy').textContent = s.codigo; }
    setTimeout(() => { $('#jCopy').textContent = 'Copiar código'; }, 1800);
  });
  $('#jReset').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch {} paintCard(); $('#jName').focus(); });

  /* ---------- código de vista previa ---------- */
  $('#codeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('#codeMsg');
    const v = $('#cCode').value.toLowerCase().replace(/\s+/g, '');
    if (!v) { msg.textContent = 'Escribí tu código.'; return; }
    let who = null;
    try { who = CODIGOS[await sha256(v)] || null; } catch {}
    if (!who) { msg.textContent = 'Ese código no es válido. Revisalo y probá de nuevo.'; return; }
    try { localStorage.setItem(PREV, JSON.stringify({ quien: who, desde: new Date().toISOString() })); } catch {}
    if (!load()) { try { localStorage.setItem(KEY, JSON.stringify({ nombre: who, codigo: newCode(), desde: new Date().toISOString() })); } catch {} }
    $('#cCode').value = ''; msg.textContent = `¡Listo, ${who}! Mirá tu álbum completo.`;
    renderAlbum();
    $('#album').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('#prevOff').addEventListener('click', () => { try { localStorage.removeItem(PREV); } catch {} $('#codeMsg').textContent = ''; renderAlbum(); });

  // la tarjeta se inclina con el mouse
  const card = $('#sCard');
  if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 12}deg)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  }
  renderAlbum();
})();
