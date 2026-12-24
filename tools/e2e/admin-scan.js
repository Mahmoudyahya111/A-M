return (async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (el) => (el ? el.innerText.replace(/\s+/g, ' ').trim() : '');
  const num = (s) => {
    const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : null;
  };

  // every tab button the sidebar offers this account
  const tabButtons = Array.from(document.querySelectorAll('[data-tab]'));
  const tabs = [];
  for (const b of tabButtons) {
    const t = b.getAttribute('data-tab');
    if (t && !tabs.includes(t)) tabs.push(t);
  }

  const report = { url: location.href, isOwner: (typeof ISOWNER !== 'undefined' ? ISOWNER : null), tabs: [], scan: [] };

  for (const tab of tabs) {
    const btn = tabButtons.find((b) => b.getAttribute('data-tab') === tab);
    if (!btn) continue;
    btn.click();
    // wait for the panel to settle: no spinner and some text
    let last = -1, stable = 0;
    for (let i = 0; i < 30; i++) {
      await sleep(300);
      const len = (document.querySelector('#app') || document.body).innerText.length;
      if (len === last) stable++; else { stable = 0; last = len; }
      if (stable >= 3 && len > 200) break;
    }
    const app = document.querySelector('#app') || document.body;
    const bodyText = app.innerText.replace(/\s+/g, ' ').trim();
    const rows = app.querySelectorAll('table tbody tr').length;
    const cards = app.querySelectorAll('.card').length;
    const buttons = Array.from(app.querySelectorAll('button')).map((b) => ({
      id: b.id || null,
      label: text(b).slice(0, 40),
      disabled: !!b.disabled,
    })).filter((b) => b.id || b.label);
    const inputs = Array.from(app.querySelectorAll('input,select,textarea')).map((i) => i.id || i.name || i.type);
    const loading = /Loading|بيتحمّل|جارٍ التحميل/i.test(bodyText);
    const failed = /Could not load|could not be loaded|تعذّر|خطأ في التحميل|Failed/i.test(bodyText);
    const headings = Array.from(app.querySelectorAll('h1,h2,h3')).map((h) => text(h)).filter(Boolean).slice(0, 12);

    report.scan.push({
      tab,
      hash: location.hash,
      rows,
      cards,
      buttons: buttons.length,
      inputs: inputs.length,
      loading,
      failed,
      headings,
      chars: bodyText.length,
      head: bodyText.slice(0, 260),
      buttonIds: buttons.filter((b) => b.id).map((b) => b.id).slice(0, 40),
    });
  }
  return JSON.stringify(report);
})()
