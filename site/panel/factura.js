  let items = [];
  let currentImg = null;

  const imgPick = document.getElementById('imgPick');
  const imgFile = document.getElementById('imgFile');
  imgPick.addEventListener('click', () => imgFile.click());
  imgFile.addEventListener('change', () => {
    const f = imgFile.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = e => {
      currentImg = e.target.result;
      imgPick.innerHTML = '<img src="' + currentImg + '">';
    };
    reader.readAsDataURL(f);
  });

  document.getElementById('addBtn').addEventListener('click', () => {
    const name = document.getElementById('pname').value.trim();
    const talle = document.getElementById('ptalle').value.trim();
    const valor = parseFloat(document.getElementById('pvalor').value);

    if (!name) { alert('Poné el nombre del producto'); return; }
    if (!valor || valor <= 0) { alert('Poné un valor válido'); return; }

    items.push({ name, talle, valor, img: currentImg });
    renderItems();
    renderInvoice();

    document.getElementById('pname').value = '';
    document.getElementById('ptalle').value = '';
    document.getElementById('pvalor').value = '';
    currentImg = null;
    imgPick.innerHTML = 'Tocar para subir foto';
  });

  document.getElementById('lista').addEventListener('click', (e) => {
    const b = e.target.closest('[data-quitar]');
    if (b) removeItem(+b.dataset.quitar);
  });

  function removeItem(i) {
    items.splice(i, 1);
    renderItems();
    renderInvoice();
  }

  function renderItems() {
    const panel = document.getElementById('listaPanel');
    const lista = document.getElementById('lista');
    if (items.length === 0) { panel.style.display = 'none'; return; }
    panel.style.display = 'block';
    lista.innerHTML = items.map((it, i) => `
      <div class="itemrow">
        ${it.img ? `<img src="${it.img}">` : `<div style="width:42px;height:42px;background:#222;border-radius:5px;"></div>`}
        <div class="info">
          <div class="n">${escapeHtml(it.name)}</div>
          <div class="m">${it.talle ? 'Talle ' + escapeHtml(it.talle) : ''}</div>
        </div>
        <div class="p">$${fmt(it.valor)}</div>
        <button class="btn-del" data-quitar="${i}" aria-label="Quitar">&times;</button>
      </div>
    `).join('');
  }

  function renderInvoice() {
    document.getElementById('ocliente').textContent = document.getElementById('cliente').value.trim() || '—';
    document.getElementById('onumero').textContent = document.getElementById('numero').value.trim() || '—';
    const fechaVal = document.getElementById('fecha').value;
    document.getElementById('ofecha').textContent = fechaVal ? formatFecha(fechaVal) : '—';

    const cont = document.getElementById('items');
    if (items.length === 0) {
      cont.innerHTML = '<p class="empty">Todavía no agregaste productos</p>';
    } else {
      cont.innerHTML = items.map(it => `
        <div class="inv-item">
          ${it.img ? `<img src="${it.img}">` : `<div style="width:56px;height:56px;background:#151515;border-radius:6px;border:1px solid #262626;"></div>`}
          <div class="d">
            <span class="name">${escapeHtml(it.name)}</span>
            ${it.talle ? `<span class="size">Talle ${escapeHtml(it.talle)}</span>` : ''}
          </div>
          <span class="val">$${fmt(it.valor)}</span>
        </div>
      `).join('');
    }
    const subtotal = items.reduce((s, it) => s + it.valor, 0);
    let pct = parseFloat(document.getElementById('descuento').value);
    if (!pct || pct < 0) pct = 0;
    if (pct > 100) pct = 100;
    const descuentoMonto = subtotal * (pct / 100);
    const totalConDescuento = subtotal - descuentoMonto;

    let senia = parseFloat(document.getElementById('senia').value);
    if (!senia || senia < 0) senia = 0;
    if (senia > totalConDescuento) senia = totalConDescuento;
    const saldo = totalConDescuento - senia;

    const subtotalRow = document.getElementById('subtotalRow');
    const descuentoRow = document.getElementById('descuentoRow');
    if (pct > 0 && items.length > 0) {
      subtotalRow.style.display = 'flex';
      descuentoRow.style.display = 'flex';
      document.getElementById('osubtotal').textContent = '$' + fmt(subtotal);
      document.getElementById('odescuentoLbl').textContent = 'Descuento (' + fmt(pct) + '%)';
      document.getElementById('odescuento').textContent = '-$' + fmt(descuentoMonto);
    } else {
      subtotalRow.style.display = 'none';
      descuentoRow.style.display = 'none';
    }

    const seniaRow = document.getElementById('seniaRow');
    if (senia > 0 && items.length > 0) {
      seniaRow.style.display = 'flex';
      document.getElementById('osenia').textContent = '-$' + fmt(senia);
      document.getElementById('ototalLbl').textContent = 'Saldo a pagar';
    } else {
      seniaRow.style.display = 'none';
      document.getElementById('ototalLbl').textContent = 'Total';
    }

    document.getElementById('ototal').textContent = '$' + fmt(saldo);
  }

  document.getElementById('cliente').addEventListener('input', renderInvoice);
  document.getElementById('numero').addEventListener('input', renderInvoice);
  document.getElementById('fecha').addEventListener('input', renderInvoice);
  document.getElementById('descuento').addEventListener('input', renderInvoice);
  document.getElementById('senia').addEventListener('input', renderInvoice);

  function fmt(n) { return Math.round(n).toLocaleString('es-AR'); }
  function formatFecha(v) {
    const [y,m,d] = v.split('-');
    return d + '/' + m + '/' + y;
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  document.getElementById('exportBtn').addEventListener('click', () => {
    const el = document.getElementById('invoice');
    html2canvas(el, { backgroundColor: '#0b0b0f', scale: 2 }).then(canvas => {
      const link = document.createElement('a');
      const num = document.getElementById('numero').value.trim() || 'factura';
      link.download = 'supplyba-' + num + '.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  });

  const today = new Date().toISOString().split('T')[0];
  document.getElementById('fecha').value = today;
  renderInvoice();
