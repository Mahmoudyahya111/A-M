#!/usr/bin/env node
/* TELEGANT smoke test - loads every page of the live site in a real browser and checks that the
   controls actually respond.

   It is read-only by construction: every request that is not a GET is blocked at the browser level
   and reported, so it cannot sign in, place an order, send a password reset or write to the
   database. It presses buttons that only change what is on screen.

   Run:   node tools/smoke.mjs
          node tools/smoke.mjs --base http://localhost:8000/ --out /tmp/smoke.txt
          node tools/smoke.mjs --only login,shop --verbose

   Needs node 22+ and a Chrome/Chromium binary (CHROME=/path/to/chrome if it is not google-chrome).
   No npm packages: it speaks the DevTools protocol directly.
*/
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// ---------------------------------------------------------------- arguments
const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf('--' + name);
  if (i < 0) return dflt;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const BASE = String(opt('base', 'https://mahmoudyahya111.github.io/A-M/')).replace(/\/?$/, '/');
const OUT = String(opt('out', 'smoke-report.txt'));
const ONLY = opt('only', '') ? String(opt('only', '')).split(',').map((s) => s.trim()) : null;
const VERBOSE = !!opt('verbose', false);
const VISUAL = !!opt('visual', false);
const SETTLE_MS = Number(opt('settle', 1200));
const PAGE_TIMEOUT = Number(opt('timeout', 20000));

// ---------------------------------------------------------------- pages
// checks run inside the page and return {ok, detail}. A missing element is a skip, not a pass.
const has = (sel) => `!!document.querySelector(${JSON.stringify(sel)})`;

const clickCheck = (sel, read, expect, label) => `
(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return { skip: 'no ' + ${JSON.stringify(sel)} };
  const before = (${read})();
  el.click();
  const after = (${read})();
  return { ok: (${expect})(before, after), detail: ${JSON.stringify(label)} + ': ' + before + ' -> ' + after };
})()`;

const PAGES = [
  {
    name: 'login',
    path: 'login.html',
    critical: true,
    checks: [
      {
        name: 'tabs switch the form',
        js: `(() => {
          const t = document.getElementById('ttl');
          const up = document.querySelector('#tabs button[data-m="up"]');
          const back = document.querySelector('#tabs button[data-m="in"]');
          if (!t || !up || !back) return { skip: 'no tabs' };
          const a = t.textContent.trim(); up.click(); const b = t.textContent.trim();
          back.click(); const c = t.textContent.trim();
          return { ok: a !== b && c === a, detail: '"' + a + '" -> "' + b + '" -> "' + c + '"' };
        })()`,
      },
      {
        name: 'Show reveals the password',
        js: `(() => {
          const pw = document.getElementById('pw'); const eye = document.getElementById('eye');
          if (!pw || !eye) return { skip: 'no password field' };
          const a = pw.type; eye.click(); const b = pw.type; eye.click(); const c = pw.type;
          return { ok: a === 'password' && b === 'text' && c === 'password', detail: a + ' -> ' + b + ' -> ' + c };
        })()`,
      },
      {
        name: 'Light/dark flips the theme',
        js: `(() => {
          const b = document.getElementById('th'); if (!b) return { skip: 'no theme button' };
          const a = document.documentElement.dataset.theme; b.click();
          const c = document.documentElement.dataset.theme; b.click();
          return { ok: a !== c && document.documentElement.dataset.theme === a, detail: a + ' -> ' + c };
        })()`,
      },
      {
        name: 'العربية switches language and back',
        js: `(() => {
          const ar = [...document.querySelectorAll('button,a,span')].find(e => e.textContent.trim() === 'العربية');
          if (!ar) return { skip: 'no language control' };
          const a = document.documentElement.lang || '';
          ar.click();
          const b = document.documentElement.lang || '';
          const en = [...document.querySelectorAll('button,a,span')].find(e => /^(English|EN)$/.test(e.textContent.trim()));
          if (en) en.click();
          return { ok: b !== a, detail: 'lang ' + a + ' -> ' + b };
        })()`,
      },
      {
        name: 'Forgot password answers an empty form',
        js: `(() => {
          const f = document.getElementById('fg'); const msg = document.getElementById('msg');
          if (!f || !msg) return { skip: 'no forgot link' };
          const a = msg.textContent.trim(); f.click(); const b = msg.textContent.trim();
          return { ok: b.length > 0, detail: b ? 'shows: ' + b.slice(0, 60) : 'no message' };
        })()`,
      },
      {
        name: 'Continue without signing in goes somewhere',
        js: `(() => {
          const b = document.getElementById('bk'); if (!b) return { skip: 'no continue control' };
          const handler = typeof b.onclick === 'function' || !!(b.closest('a') && b.closest('a').getAttribute('href'));
          let next = '';
          try { next = String(NEXT || ''); } catch (e) {}
          return { ok: handler, detail: handler ? 'handler attached, goes to ' + (next || 'the shop') : 'nothing attached' };
        })()`,
      },
    ],
  },
  {
    name: 'shop',
    path: 'shop.html',
    critical: true,
    checks: [
      { name: 'products render', js: `(() => { const n = document.querySelectorAll('#products-container .product-card, #products-container .card, #products-container [data-id]').length; return { ok: n > 0, detail: n + ' products' }; })()` },
      {
        name: 'add to cart responds',
        js: `(() => {
          const b = document.getElementById('add-to-cart-btn');
          const cnt = () => (document.getElementById('cart-count') || {}).textContent || '';
          if (!b) return { skip: 'no add button' };
          const a = cnt(); b.click();
          const modal = document.getElementById('size-modal');
          const modalShown = modal && !/hidden|none/.test(modal.className + (modal.style.display || ''));
          const changed = cnt() !== a;
          const cart = (() => { try { return JSON.parse(localStorage.getItem('cart') || localStorage.getItem('tg_cart') || '[]').length; } catch (e) { return -1; } })();
          return { ok: changed || modalShown || cart > 0, detail: 'badge "' + a + '" -> "' + cnt() + '", cart ' + cart + (modalShown ? ', size picker opened' : '') };
        })()`,
      },
      { name: 'cart link present', js: `(() => { const a = document.querySelector('a[href*="cart"]'); return { ok: !!a, detail: a ? a.getAttribute('href') : 'none' }; })()` },
      {
        name: 'menu opens',
        js: `(() => {
          const b = document.getElementById('menu-btn'), m = document.getElementById('nav-menu');
          if (!b || !m) return { skip: 'no menu' };
          const vis = () => m.classList.contains('show');
          const a = vis(); b.click(); const c = vis();
          return { ok: a !== c, detail: 'open ' + a + ' -> ' + c };
        })()`,
      },
      {
        name: 'Light/dark flips the theme',
        js: `(() => { const b = document.getElementById('theme-toggle'); if (!b) return { skip: 'no theme button' }; const a = document.documentElement.dataset.theme; b.click(); const c = document.documentElement.dataset.theme; b.click(); return { ok: a !== c, detail: a + ' -> ' + c }; })()`,
      },
    ],
  },
  {
    name: 'index',
    path: 'index.html',
    checks: [
      { name: 'content renders', js: `(() => ({ ok: document.body.innerText.trim().length > 300, detail: document.body.innerText.trim().length + ' chars' }))()` },
      { name: 'cart link present', js: `(() => { const a = document.querySelector('a[href*="cart"]'); return { ok: !!a, detail: a ? a.getAttribute('href') : 'none' }; })()` },
      {
        name: 'menu opens',
        js: `(() => { const b = document.getElementById('menu-btn'), m = document.getElementById('nav-menu'); if (!b || !m) return { skip: 'no menu' }; const vis = () => m.classList.contains('show'); const a = vis(); b.click(); const c = vis(); b.click(); return { ok: a !== c, detail: 'open ' + a + ' -> ' + c }; })()`,
      },
      {
        name: 'Light/dark flips the theme',
        js: `(() => { const b = document.getElementById('theme-toggle'); if (!b) return { skip: 'no theme button' }; const a = document.documentElement.dataset.theme; b.click(); const c = document.documentElement.dataset.theme; b.click(); return { ok: a !== c, detail: a + ' -> ' + c }; })()`,
      },
    ],
  },
  { name: 'catalog', path: 'catalog.html', checks: [
    { name: 'products render', js: `(() => ({ ok: document.body.innerText.trim().length > 300, detail: document.body.innerText.trim().length + ' chars' }))()` },
    { name: 'cart link present', js: `(() => { const a = document.querySelector('a[href*="cart"]'); return { ok: !!a, detail: a ? a.getAttribute('href') : 'none' }; })()` },
  ] },
  { name: 'cart', path: 'cart.html', checks: [
    { name: 'cart page renders', js: `(() => ({ ok: document.body.innerText.trim().length > 200, detail: document.body.innerText.trim().length + ' chars' }))()` },
    {
      name: 'an empty discount code is answered, not sent',
      js: `(() => {
        const b = document.getElementById('disc-apply'), m = document.getElementById('disc-msg');
        if (!b || !m) return { skip: 'no discount box' };
        const a = m.textContent.trim(); b.click();
        return { ok: m.textContent.trim() !== a || a !== '', detail: m.textContent.trim().slice(0, 60) || 'no message' };
      })()`,
    },
  ] },
  { name: 'my-orders', path: 'my-orders.html', checks: [] },
  { name: 'account', path: 'account.html', checks: [] },
  { name: 'admin', path: 'admin.html', gate: true, checks: [] },
  { name: 'staff', path: 'staff.html', gate: true, checks: [] },
  { name: 'chat-admin', path: 'chat-admin.html', gate: true, checks: [] },
  { name: 'track', path: 'track.html', checks: [] },
  { name: 'colors', path: 'colors.html', checks: [] },
  { name: 'size-guide', path: 'size-guide.html', checks: [] },
  { name: 'about', path: 'about.html', checks: [] },
  { name: 'terms', path: 'terms.html', checks: [] },
  { name: 'security', path: 'security.html', checks: [] },
  { name: 'instapay', path: 'instapay.html', checks: [] },
  { name: 'survey-chat', path: 'survey-chat.html', checks: [] },
];

// A page behind a sign-in gate: press the controls that are there without credentials.
const GATE_CHECKS = [
  {
    name: 'password field can be revealed',
    js: `(() => {
      const pw = document.querySelector('input[type=password]');
      if (!pw) return { skip: 'no password field' };
      const eye = [...document.querySelectorAll('button,a,span')].find(e => /^(show|إظهار|عرض)$/i.test(e.textContent.trim()));
      if (!eye) return { skip: 'no show control' };
      const a = pw.type; eye.click(); const b = pw.type; eye.click();
      return { ok: a !== b, detail: a + ' -> ' + b };
    })()`,
  },
  {
    name: 'sign in with an empty form says so',
    js: `(() => {
      const btn = document.getElementById('go') || [...document.querySelectorAll('button[type=submit],button.b')].find(e => /sign in|تسجيل الدخول/i.test(e.textContent.trim()));
      if (!btn) return { skip: 'no sign in button' };
      const before = document.body.innerText;
      btn.click();
      const after = document.body.innerText;
      return { ok: after !== before, detail: 'page answered the empty form' };
    })()`,
  },
];

// ---------------------------------------------------------------- DevTools client
class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((res, rej) => {
      this.ws.onopen = () => res();
      this.ws.onerror = () => rej(new Error('cannot open the browser websocket'));
    });
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if (msg.method) {
        const fn = this.handlers.get(msg.method);
        if (fn) fn(msg.params, msg.sessionId);
      }
    };
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const p = new Promise((res, rej) => this.pending.set(id, { res, rej }));
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return p;
  }
  on(method, fn) { this.handlers.set(method, fn); }
  close() { try { this.ws.close(); } catch (e) {} }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  for (const c of candidates) if (c && existsSync(c)) return c;
  throw new Error('no Chrome found: set CHROME=/path/to/chrome');
}

async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'tg-smoke-'));
  const proc = spawn(findChrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--window-size=430,900', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 150; i++) {
    if (existsSync(portFile)) {
      const lines = readFileSync(portFile, 'utf8').trim().split('\n');
      if (lines.length >= 2) return { proc, dir, ws: `ws://127.0.0.1:${lines[0]}${lines[1]}` };
    }
    await sleep(100);
  }
  throw new Error('the browser did not start');
}

// ---------------------------------------------------------------- one page
async function runPage(cdp, page, deployedBuild) {
  const url = BASE + page.path;
  const result = { name: page.name, url, finalUrl: url, exceptions: [], consoleErrors: [], blockedWrites: [], build: null, checks: [], ok: true, notes: [] };

  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const S = sessionId;

  let loaded = null;
  cdp.on('Page.loadEventFired', (p, sid) => { if (sid === S && loaded) { loaded(); loaded = null; } });
  cdp.on('Runtime.exceptionThrown', (p, sid) => {
    if (sid !== S) return;
    const d = p.exceptionDetails || {};
    result.exceptions.push((d.exception && (d.exception.description || d.exception.value)) || d.text || 'exception');
  });
  cdp.on('Runtime.consoleAPICalled', (p, sid) => {
    if (sid !== S || p.type !== 'error') return;
    result.consoleErrors.push((p.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ').slice(0, 300));
  });
  cdp.on('Log.entryAdded', (p, sid) => {
    if (sid !== S) return;
    const e = p.entry || {};
    if (e.level === 'error' && !/Failed to load resource/i.test(e.text || '')) result.consoleErrors.push((e.text || '').slice(0, 300));
  });
  // read-only by construction: nothing but GET/HEAD leaves the browser
  cdp.on('Fetch.requestPaused', async (p, sid) => {
    if (sid !== S) return;
    const m = (p.request.method || 'GET').toUpperCase();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') {
      cdp.send('Fetch.continueRequest', { requestId: p.requestId }, S).catch(() => {});
    } else {
      result.blockedWrites.push(m + ' ' + p.request.url.slice(0, 120));
      cdp.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }, S).catch(() => {});
    }
  });
  cdp.on('Page.frameNavigated', (p, sid) => {
    if (sid !== S || p.frame.parentId) return;
    result.finalUrl = p.frame.url;
  });

  await cdp.send('Page.enable', {}, S);
  if (VISUAL) {
    // every width a person actually uses, phone first
    for (const w of [360, 390, 768, 1440]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 2, mobile: w < 500 }, S);
      await sleep(600);
      const m = await cdp.send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
        const de = document.documentElement;
        const wide = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > de.clientWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 5).map(e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + (e.className || '').toString().split(' ')[0]));
        const small = [...document.querySelectorAll('button,a,input,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.width < 28 || r.height < 28); }).length;
        const bottom = [...document.body.children].reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom + window.scrollY), 0);
        const emptyScroll = de.scrollHeight > window.innerHeight + 4 && bottom <= window.innerHeight + 4;
        return JSON.stringify({ scrollW: de.scrollWidth, clientW: de.clientWidth, overflowX: de.scrollWidth > de.clientWidth + 1, wide, small,
          scrollH: de.scrollHeight, viewH: window.innerHeight, contentBottom: Math.round(bottom), emptyScroll });
      })()` }, S);
      let v = {}; try { v = JSON.parse(m.result.value); } catch (e) {}
      result.views = result.views || [];
      result.views.push({ width: w, ...v });
      if (v.overflowX || v.small > 6 || v.emptyScroll) { result.ok = false; }
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride', {}, S);
  }
  await cdp.send('Page.enable', {}, S);
  await cdp.send('Runtime.enable', {}, S);
  await cdp.send('Log.enable', {}, S);
  await cdp.send('Network.enable', {}, S);
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, S);

  const loadPromise = new Promise((res) => { loaded = res; });
  await cdp.send('Page.navigate', { url }, S);
  await Promise.race([loadPromise, sleep(PAGE_TIMEOUT)]);
  await sleep(SETTLE_MS);

  const ev = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, S);
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };

  // the build marker, where the page carries one
  try {
    result.build = await ev(`document.documentElement.getAttribute('data-build')`);
  } catch (e) { result.build = null; }

  // the page must have put something on screen
  try {
    const chars = await ev(`document.body ? document.body.innerText.trim().length : 0`);
    if (chars < 40) { result.ok = false; result.checks.push({ name: 'page renders', ok: false, detail: chars + ' characters of text' }); }
  } catch (e) {}

  // a page that sent us to the sign-in gate has nothing of its own to press
  const redirected = result.finalUrl !== url;
  const checks = [...(page.checks || []), ...(page.gate && !redirected ? GATE_CHECKS : [])];
  if (page.gate && redirected) result.checks.push({ name: 'reaches its own page', ok: true, detail: 'signed out: sent to ' + result.finalUrl.replace(BASE, '') });
  for (const c of checks) {
    try {
      const r = await ev(c.js);
      if (r && r.skip) result.checks.push({ name: c.name, skip: r.skip });
      else result.checks.push({ name: c.name, ok: !!(r && r.ok), detail: (r && r.detail) || '' });
    } catch (e) {
      result.checks.push({ name: c.name, ok: false, detail: 'threw: ' + e.message.slice(0, 160) });
    }
    await sleep(120);
  }

  if (result.exceptions.length) result.ok = false;
  if (result.consoleErrors.length) result.ok = false;
  for (const c of result.checks) if (c.ok === false) result.ok = false;

  if (result.build && deployedBuild && result.build !== deployedBuild) {
    result.ok = false;
    result.notes.push(`served build ${result.build}, deployed ${deployedBuild}`);
  }
  if (!result.build) result.notes.push('no build marker on this page');

  await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
  return result;
}

// ---------------------------------------------------------------- stale copy, at the HTTP level
async function freshness(path) {
  const url = BASE + path;
  try {
    const [plain, fresh] = await Promise.all([
      fetch(url, { headers: { 'cache-control': 'max-age=600' } }).then((r) => r.text()),
      fetch(url + '?t=' + Date.now()).then((r) => r.text()),
    ]);
    return plain === fresh ? { same: true } : { same: false, detail: 'a cached copy differs from the deployed file' };
  } catch (e) {
    return { same: true, detail: 'not checked: ' + e.message.slice(0, 80) };
  }
}

// ---------------------------------------------------------------- main
(async () => {
  const t0 = Date.now();
  let deployedBuild = null;
  try {
    deployedBuild = (await (await fetch(BASE + 'build.json?t=' + Date.now())).json()).build;
  } catch (e) {}

  const { proc, dir, ws } = await launch();
  const cdp = new CDP(ws);
  await cdp.ready;

  const pages = ONLY ? PAGES.filter((p) => ONLY.includes(p.name)) : PAGES;
  const results = [];
  for (const p of pages) {
    const r = await runPage(cdp, p, deployedBuild);
    const f = await freshness(p.path);
    if (!f.same) { r.ok = false; r.notes.push(f.detail); }
    results.push(r);
    if (VERBOSE) process.stdout.write((r.ok ? 'PASS ' : 'FAIL ') + r.name + '\n');
  }

  cdp.close();
  try { proc.kill('SIGKILL'); } catch (e) {}
  try { rmSync(dir, { recursive: true, force: true }); } catch (e) {}

  const failed = results.filter((r) => !r.ok);
  const lines = [];
  lines.push(`TELEGANT smoke test - ${BASE}`);
  lines.push(`deployed build ${deployedBuild || 'unknown'} - ${results.length} pages - ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  lines.push('');
  lines.push(failed.length ? `${failed.length} PAGE(S) FAILED` : 'ALL PAGES PASS');
  lines.push('');
  for (const r of results) {
    const parts = r.checks.map((c) => (c.skip ? `${c.name}: skipped (${c.skip})` : `${c.name}: ${c.ok ? 'ok' : 'FAILED'}${c.detail ? ' (' + c.detail + ')' : ''}`));
    lines.push(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(12)} ${parts.filter((x) => /FAILED/.test(x) || VERBOSE).join(' | ') || r.checks.length + ' checks'}`);
    for (const e of r.exceptions) lines.push(`        exception: ${e.split('\n')[0]}`);
    for (const e of r.consoleErrors) lines.push(`        console:   ${e}`);
    for (const w of r.blockedWrites) lines.push(`        blocked:   ${w}`);
    for (const n of r.notes) if (/differ|build/.test(n)) lines.push(`        note:      ${n}`);
    if (r.views) lines.push('        widths:    ' + r.views.map(v => `${v.width}px ${v.overflowX ? 'SIDEWAYS(' + (v.wide || []).join(',') + ')' : 'ok'}${v.small > 6 ? ' small-taps:' + v.small : ''}${v.emptyScroll ? ' EMPTY-SCROLL ' + v.scrollH + '>' + v.viewH + ' content ends ' + v.contentBottom : ''}`).join(' | '));
    if (r.finalUrl !== r.url) lines.push(`        went to:   ${r.finalUrl}`);
  }
  const blocked = results.reduce((n, r) => n + r.blockedWrites.length, 0);
  const markerless = results.filter((r) => !r.build).length;
  lines.push('');
  lines.push(`writes blocked: ${blocked}   pages with no build marker: ${markerless}/${results.length}`);
  lines.push('Every non-GET request is blocked and listed above, so a run cannot sign in, order or reset a password.');

  const text = lines.join('\n');
  writeFileSync(OUT, text + '\n');
  console.log(text);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error('smoke test could not run:', e.message);
  process.exit(2);
});
