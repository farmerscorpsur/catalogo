(async () => {
  const $ = (s) => document.querySelector(s);
  let cfg;
  try { cfg = await fetch('config.json').then((r) => r.json()); } catch { cfg = {}; }
  const wa = String(cfg.whatsapp || '5491144785658');
  const ig = cfg.instagram || 'supply_ba_';
  const waBase = `https://wa.me/${wa}`;
  const igUrl = `https://ig.me/m/${ig}`;
  const waMsg = `${waBase}?text=${encodeURIComponent('Hola Supply BA! Quiero consultar por un encargue.')}`;
  ['#hWa', '#heroWa', '#boxWa', '#fab'].forEach((s) => { const el = $(s); if (el) el.href = waMsg; });
  ['#heroIg', '#boxIg'].forEach((s) => { const el = $(s); if (el) el.href = igUrl; });
  const fIg = $('#fIg'); if (fIg) fIg.href = `https://instagram.com/${ig}`;
  const fWa = $('#fWa'); if (fWa) fWa.href = waBase;
  const fig = $('#faqIg'); if (fig) { fig.textContent = `@${ig}`; fig.href = igUrl; }

  const top = $('.top'), totop = $('#totop');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const onScroll = () => {
    const y = window.scrollY;
    if (top) top.classList.toggle('is-scrolled', y > 4);
    if (totop) totop.classList.toggle('on', y > 900);
  };
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
  if (totop) totop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
})();
