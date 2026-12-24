return (async () => {
  const out = { cols: {}, sums: {}, errors: [] };
  const sb = window.sb || (window.TG && TG.sb);
  if (!sb) return JSON.stringify({ fatal: 'no supabase client' });

  const one = async (t) => {
    try { const r = await sb.from(t).select('*').limit(1); if (r.error) throw r.error; out.cols[t] = r.data && r.data[0] ? Object.keys(r.data[0]) : []; }
    catch (e) { out.errors.push(t + ': ' + (e.message || e)); }
  };
  const all = async (t, cols) => {
    try { const r = await sb.from(t).select(cols).limit(5000); if (r.error) throw r.error; return r.data || []; }
    catch (e) { out.errors.push(t + ': ' + (e.message || e)); return []; }
  };

  for (const t of ['orders', 'ledger', 'book_journal', 'pay_runs', 'pay_lines', 'products', 'order_items', 'refunds', 'payments'])
    await one(t);

  // orders: count and money by status
  const orders = await all('orders', '*');
  const byStatus = {};
  let orderSum = 0;
  for (const o of orders) {
    const s = o.status || 'none';
    byStatus[s] = byStatus[s] || { n: 0, total: 0 };
    byStatus[s].n++;
    byStatus[s].total += Number(o.total || 0);
    orderSum += Number(o.total || 0);
  }
  out.sums.orders = { n: orders.length, total: Math.round(orderSum * 100) / 100, byStatus };

  // the journal must balance
  const j = await all('book_journal', '*');
  if (j.length && j[0].debit !== undefined) {
    let d = 0, c = 0;
    for (const r of j) { d += Number(r.debit || 0); c += Number(r.credit || 0); }
    out.sums.journal = { rows: j.length, debit: Math.round(d * 100) / 100, credit: Math.round(c * 100) / 100, diff: Math.round((d - c) * 100) / 100 };
  }

  // ledger: purchases and expenses
  const l = await all('ledger', '*');
  if (l.length) {
    const keys = Object.keys(l[0]);
    const amt = keys.find((k) => /amount|total|value|cost/i.test(k));
    const kind = keys.find((k) => /kind|type|category|direction/i.test(k));
    const byKind = {};
    let sum = 0;
    for (const r of l) {
      const v = Number((amt && r[amt]) || 0);
      const k = String((kind && r[kind]) || 'unset');
      byKind[k] = Math.round(((byKind[k] || 0) + v) * 100) / 100;
      sum += v;
    }
    out.sums.ledger = { rows: l.length, amountColumn: amt, kindColumn: kind, sum: Math.round(sum * 100) / 100, byKind };
  }

  // payroll
  const runs = await all('pay_runs', '*');
  const lines = await all('pay_lines', '*');
  out.sums.payroll = { runs: runs.length, lines: lines.length };

  // stock
  const prods = await all('products', '*');
  if (prods.length) {
    const sk = Object.keys(prods[0]).find((k) => /stock|qty|quantity/i.test(k));
    out.sums.stock = { products: prods.length, stockColumn: sk, total: sk ? prods.reduce((n, p) => n + Number(p[sk] || 0), 0) : null };
  }
  return JSON.stringify(out);
})()
