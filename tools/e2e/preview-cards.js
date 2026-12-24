return (async () => {
  const sb = window.sb || (window.TG && TG.sb);
  const r = await sb.from('orders').select('order_number,customer_name,status,total,payment_status,payment_method,created_at,delivered_at,address,phone,items,refund_status,refund_amount').is('deleted_at', null).order('created_at', { ascending: false }).limit(8);
  const os = r.data || [];
  const money = n => (Number(n) || 0).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = s => String(s || '').slice(0, 10);
  const st = s => ({ delivered: 'Delivered', cancelled: 'Cancelled', new: 'New', confirmed: 'Confirmed', shipped: 'Shipped', made: 'Made' }[s] || s || '-');
  const pay = p => ({ cod: 'Cash on delivery', received: 'Received', pending: 'Not paid' }[p] || p || '-');
  const items = o => (Array.isArray(o.items) ? o.items : []);
  const line = x => `${x.qty || 1} × ${x.name || x.product || x.size || 'item'}${x.size ? ' (' + x.size + ')' : ''} — ${money(x.price || 0)}`;

  const card = (o, open) => `
  <div class="card" data-ord="${o.order_number}" style="padding:12px;margin:0 0 10px">
    <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
      <b style="font-size:15px">${o.order_number}</b>
      <span class="pill">${st(o.status)}</span>
    </div>
    <div style="font-size:14px;margin-top:4px">${o.customer_name || '-'}</div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:6px">
      <span style="font-size:13px;color:var(--muted)">${day(o.delivered_at || o.created_at)} · ${pay(o.payment_status)}</span>
      <b style="font-size:16px">${money(o.total)} EGP</b>
    </div>
    ${o.refund_status === 'refunded' ? `<div style="font-size:12px;color:#c0392b;margin-top:4px">Refunded ${money(o.refund_amount)}</div>` : ''}
    ${open ? `
    <div style="border-top:1px solid var(--line);margin-top:10px;padding-top:8px;font-size:13px">
      <div><b>Items</b><br>${items(o).map(line).join('<br>') || '-'}</div>
      <div style="margin-top:8px"><b>Delivery</b><br>${o.address || '-'}<br>${o.phone || ''}</div>
      <div style="margin-top:8px"><b>Payment</b><br>${pay(o.payment_status)} · ${o.payment_method || '-'}</div>
      <div class="row" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="b p">Open</button><button class="b">Cancel</button><button class="b">Refund</button>
      </div>
    </div>` : `
    <div class="row" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
      <button class="b p">Open</button><button class="b">Cancel</button><button class="b">Refund</button>
    </div>`}
  </div>`;

  const host = document.createElement('div');
  host.id = 'tgPreview';
  host.style.cssText = 'padding:10px';
  host.innerHTML = `<div style="font-size:12px;color:var(--muted);margin:0 0 8px">PREVIEW · orders as cards at 390 · not saved, not deployed</div>`
    + os.map((o, i) => card(o, i === 0)).join('');
  const app = document.querySelector('#app') || document.body;
  const old = document.getElementById('tgPreview'); if (old) old.remove();
  app.prepend(host);
  window.scrollTo(0, 0);
  return JSON.stringify({ rendered: os.length, first: os[0] && os[0].order_number });
})()
