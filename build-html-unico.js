/*
 * Gera "rafaela-xavier.html": UM arquivo só, que abre com dois cliques, sem servidor.
 * Tem tudo dentro: fotos, estilo, as 3 páginas e um "servidor de mentira" que salva no navegador.
 * Uso: node build-html-unico.js tools/qr-browser.js
 */
const fs = require('fs');
const path = require('path');
const R = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8');

const server = R('server.js');
const css = R('public/css/style.css');
const qrLib = fs.readFileSync(process.argv[2], 'utf8');

// Reaproveita a lógica do servidor (dados padrão, PIX, horários)
const defaultDb = server.slice(server.indexOf('const DEFAULT_DB = '), server.indexOf('function loadDb'));
const logic = server.slice(server.indexOf('function emv('), server.indexOf('/* ------------------------------------------------------------------ */\n/* Notificações'));

const shim = `
${qrLib}
(function(){
const HOLD_MINUTES = 30;
${defaultDb}
const KEY = 'rx_demo_db';
let db = JSON.parse(localStorage.getItem(KEY) || 'null') || JSON.parse(JSON.stringify(DEFAULT_DB));
if (!db.settings.pixKey) db.settings.pixKey = 'chave-pix-de-exemplo@email.com';
const save = () => localStorage.setItem(KEY, JSON.stringify(db));
const reload = () => { db = JSON.parse(localStorage.getItem(KEY) || 'null') || db; };
save();
${logic}
const IMG = (s) => String(s || '').replace(/\\/img\\/([\\w-]+)\\.jpg/g, (m, n) => (window.RXIMG || {})[n] || m);
const json = (b, status = 200) => Promise.resolve(new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } }));
const pub = (b) => { const { phone, receipt, ...r } = b; return { ...r, hasReceipt: !!receipt }; };
const withPix = async (b) => {
  const s = db.settings;
  const code = pixPayload({ key: s.pixKey, name: s.pixName, city: s.pixCity, amount: b.amount, txid: 'RX' + b.id });
  const qr = await QRCodeLib.toDataURL(code, { margin: 1, width: 360, color: { dark: '#2b1a14', light: '#ffffff' } });
  return { ...pub(b), pix: { code, qr, holdMinutes: HOLD_MINUTES } };
};
const emit = (event, data) => {
  const msg = JSON.stringify({ event, data, t: Date.now() + Math.random() });
  localStorage.setItem('rx_demo_evt', msg);
  window.dispatchEvent(new CustomEvent('rx-evt', { detail: msg }));
};
const isAdmin = (o) => ((o.headers || {}).Authorization || '').includes(localStorage.getItem('rx_demo_token') || '#');
const setStatus = (id, status, extra = {}) => {
  const b = db.bookings.find((x) => x.id === id); if (!b) return null;
  b.status = status; Object.assign(b, extra); b.history.push({ at: new Date().toISOString(), status }); save(); emit('atualizado', pub(b)); return b;
};

const realFetch = window.fetch.bind(window);
window.fetch = async (url, o = {}) => {
  url = String(url);
  if (!url.startsWith('/api/')) return realFetch(url, o);
  reload();
  const u = new URL(url, 'http://x'), p = u.pathname, m = (o.method || 'GET').toUpperCase();
  const body = o.body ? JSON.parse(o.body) : {};
  let mm;
  if (p === '/api/config') {
    const s = db.settings;
    return json({ salonName: s.salonName, whatsapp: s.whatsapp, instagram: s.instagram, address: s.address, depositPercent: s.depositPercent, hours: s.hours, pixReady: !!s.pixKey,
      categories: db.categories, services: db.services.filter((x) => !x.hidden), reviews: db.reviews.map((r) => ({ ...r, img: r.img && IMG(r.img) })), blockedDates: s.blockedDates });
  }
  if (p === '/api/availability') return json({ date: u.searchParams.get('date'), slots: freeSlots(u.searchParams.get('date'), Math.max(15, +u.searchParams.get('duration') || 30)) });
  if (p === '/api/bookings' && m === 'POST') {
    const { name, phone, notes, serviceIds, date, time } = body;
    const services = serviceIds.map((id) => db.services.find((s) => s.id === id && !s.hidden)).filter(Boolean);
    const duration = services.reduce((a, s) => a + s.duration, 0);
    if (!freeSlots(date, duration).includes(time)) return json({ error: 'Esse horário acabou de ser ocupado. Escolha outro, por favor.' }, 409);
    const total = services.reduce((a, s) => a + s.price, 0);
    const amount = Math.round(total * (db.settings.depositPercent || 100)) / 100;
    const id = Math.random().toString(16).slice(2, 10).toUpperCase();
    const b = { id, name, phone: String(phone).replace(/\\D/g, ''), notes: notes || '', services: services.map(({ id, name, price, duration }) => ({ id, name, price, duration })),
      date, time, duration, total, amount, status: 'aguardando_pagamento', createdAt: new Date().toISOString(), history: [{ at: new Date().toISOString(), status: 'aguardando_pagamento' }] };
    db.bookings.push(b); save(); emit('novo', pub(b));
    return json(await withPix(b));
  }
  if ((mm = p.match(/^\\/api\\/bookings\\/(\\w+)\\/paid$/))) {
    const b = db.bookings.find((x) => x.id === mm[1]); if (!b) return json({ error: 'Agendamento não encontrado' }, 404);
    if (b.status !== 'aguardando_pagamento') return json(pub(b));
    if (body.receipt) { b.receipt = b.id + (body.receipt.includes('pdf') ? '.pdf' : '.jpg'); try { localStorage.setItem('rx_demo_r_' + b.receipt, body.receipt); } catch (e) {} }
    b.status = 'aguardando_confirmacao'; b.paidAt = new Date().toISOString(); b.history.push({ at: b.paidAt, status: b.status }); save();
    emit('pagamento', pub(b)); return json(pub(b));
  }
  if ((mm = p.match(/^\\/api\\/bookings\\/(\\w+)$/))) {
    const b = db.bookings.find((x) => x.id === mm[1]); if (!b) return json({ error: 'Agendamento não encontrado' }, 404);
    return json(b.status === 'aguardando_pagamento' ? await withPix(b) : pub(b));
  }
  if (p === '/api/admin/login') {
    if (body.password !== 'rafaela123') return json({ error: 'Senha incorreta' }, 401);
    const token = Math.random().toString(36).slice(2); localStorage.setItem('rx_demo_token', token); return json({ token });
  }
  if (p.startsWith('/api/admin/') && !isAdmin(o)) return json({ error: 'Não autorizado' }, 401);
  if (p === '/api/admin/bookings') return json(db.bookings.map((b) => ({ ...b, expired: b.status === 'aguardando_pagamento' && !isHolding(b) })).sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)));
  if ((mm = p.match(/^\\/api\\/admin\\/bookings\\/(\\w+)\\/(approve|reject|cancel|done)$/))) {
    const st = { approve: 'confirmado', reject: 'recusado', cancel: 'cancelado', done: 'concluido' }[mm[2]];
    const extra = mm[2] === 'approve' ? { confirmedAt: new Date().toISOString() } : mm[2] === 'reject' ? { rejectReason: body.reason || '' } : {};
    return json(setStatus(mm[1], st, extra));
  }
  if (p === '/api/admin/settings' && m === 'GET') return json({ settings: db.settings, services: db.services, categories: db.categories });
  if (p === '/api/admin/settings') {
    if (body.settings) Object.assign(db.settings, body.settings);
    if (!db.settings.pixKey) db.settings.pixKey = 'chave-pix-de-exemplo@email.com';
    if (body.services) db.services = body.services;
    save(); return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
};
window.rxReceipt = (f) => localStorage.getItem('rx_demo_r_' + f) || '';

// "Notificações ao vivo" entre abas do mesmo navegador
window.EventSource = class {
  constructor() { this.h = {}; const fire = (raw) => { const { event, data } = JSON.parse(raw); (this.h[event] || []).forEach((f) => f({ data: JSON.stringify(data) })); };
    this._s = (e) => e.key === 'rx_demo_evt' && e.newValue && fire(e.newValue); this._l = (e) => fire(e.detail);
    addEventListener('storage', this._s); addEventListener('rx-evt', this._l);
    setTimeout(() => (this.h.hello || []).forEach((f) => f({ data: '{}' })), 50); }
  addEventListener(ev, f) { (this.h[ev] = this.h[ev] || []).push(f); }
  close() { removeEventListener('storage', this._s); removeEventListener('rx-evt', this._l); }
};
})();
`;

const ribbon = `<div id="rx-demo" onclick="this.remove()" style="position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9999;background:rgba(42,26,20,.92);color:#f4e2da;font:600 11px/1.3 Manrope,system-ui,sans-serif;padding:6px 12px;border-radius:999px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.2);cursor:pointer;transition:opacity .5s">Demonstração · dados salvos só neste navegador ✕</div><script>setTimeout(function(){var d=document.getElementById('rx-demo');if(d){d.style.opacity=0;setTimeout(function(){d.remove()},600)}},6000)</script>`;

function page(file) {
  let h = R('public/' + file);
  h = h.replace('<link rel="stylesheet" href="/css/style.css">', `<style>${css}</style>`);
  h = h.replace('<head>', `<head>\n<script>${shim}</script>`);
  h = h.replace(/(["'`])\/agendar\?/g, '$1?p=agendar&')
       .replace(/(["'`])\/agendar(["'`])/g, '$1?p=agendar$2')
       .replace(/(["'`])\/admin(["'`])/g, '$1?p=admin$2')
       .replace(/href="\/"/g, 'href="?p=home"')
       .replace(/href="\/(#\w+)"/g, 'href="?p=home$1"');
  // galeria monta o caminho da foto em tempo real
  h = h.replace('src="/img/${f}.jpg"', 'src="${window.RXIMG[f]}"');
  // comprovantes (admin)
  h = h.replace('src="/api/admin/receipt/${b.receipt}?token=${token}"', 'src="${rxReceipt(b.receipt)}"')
       .replace('`/api/admin/receipt/${r.dataset.r}?token=${token}`', 'rxReceipt(r.dataset.r)');
  h = h.replace('</body>', ribbon + '\n</body>');
  return h;
}

const imgs = {};
for (const f of fs.readdirSync(path.join(__dirname, 'public/img'))) {
  if (f.endsWith('.jpg')) imgs[f.replace('.jpg', '')] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'public/img', f)).toString('base64');
}
const enc = (s) => JSON.stringify(s).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
const pages = { home: page('index.html'), agendar: page('agendar.html'), admin: page('admin.html') };

const out = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Rafaela Xavier · Espaço de Beleza</title></head>
<body>
<script>
window.RXIMG = ${enc(imgs)};
(function () {
  var PAGES = { home: ${enc(pages.home)}, agendar: ${enc(pages.agendar)}, admin: ${enc(pages.admin)} };
  var p = new URLSearchParams(location.search).get('p') || 'home';
  var html = (PAGES[p] || PAGES.home).replace(/\\/img\\/([\\w-]+)\\.jpg/g, function (m, n) { return window.RXIMG[n] || m; });
  document.open(); document.write(html); document.close();
})();
</script>
</body></html>`;

fs.writeFileSync(path.join(__dirname, 'rafaela-xavier.html'), out);
console.log('ok', (out.length / 1024 / 1024).toFixed(2) + ' MB');
