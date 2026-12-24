return (async () => {
  await new Promise(r => setTimeout(r, 2200));
  const app = document.querySelector('#app') || document.body;
  const cards = [...app.querySelectorAll('.card')].slice(0, 4).map(c => {
    const h = c.querySelector('h1,h2,h3');
    return { head: (h ? h.innerText : '').trim().slice(0, 60), text: c.innerText.replace(/\s+/g, ' ').trim().slice(0, 300) };
  });
  return JSON.stringify({ p: (new URLSearchParams(location.search)).get('p'), rows: app.querySelectorAll('table tbody tr').length, cards });
})()
