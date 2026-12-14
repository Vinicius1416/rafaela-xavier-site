/*
 * Rafaela Xavier — Espaço de Beleza
 * Servidor: site, agendamento, pagamento PIX e painel do administrador.
 * Dados ficam em data/db.json (criado automaticamente).
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'rafaela123';
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'comprovantes');
const HOLD_MINUTES = 30; // tempo que o horário fica reservado esperando o pagamento

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* ------------------------------------------------------------------ */
/* Banco de dados (arquivo JSON)                                        */
/* ------------------------------------------------------------------ */
const DEFAULT_DB = {
  settings: {
    salonName: 'Rafaela Xavier Espaço de Beleza',
    whatsapp: '5511951326330',
    instagram: 'rafa_xavier_profissional',
    address: '',
    pixKey: '',            // CONFIGURE NO PAINEL: CPF, CNPJ, e-mail, telefone (+55...) ou chave aleatória
    pixName: 'RAFAELA XAVIER',
    pixCity: 'SAO PAULO',
    depositPercent: 100,   // 100 = paga tudo na hora; 50 = sinal de 50%
    slotMinutes: 30,
    // 0 = domingo ... 6 = sábado. null = fechado
    hours: {
      0: null,
      1: { open: '09:00', close: '19:00' },
      2: { open: '09:00', close: '19:00' },
      3: { open: '09:00', close: '19:00' },
      4: { open: '09:00', close: '19:00' },
      5: { open: '09:00', close: '19:00' },
      6: { open: '08:00', close: '17:00' }
    },
    blockedDates: []
  },
  categories: [
    { id: 'unhas', name: 'Unhas', icon: '💅', desc: 'Manicure, pedicure e spa' },
    { id: 'cabelo', name: 'Cabelo', icon: '💇‍♀️', desc: 'Corte, escova, tintura e progressiva' },
    { id: 'cronograma', name: 'Cronograma Capilar', icon: '💧', desc: 'Hidratação, nutrição e reconstrução' },
    { id: 'sobrancelhas', name: 'Sobrancelhas', icon: '✨', desc: 'Design, henna, brow e micropigmentação' }
  ],
  services: [
    { id: 'mani-pedi', cat: 'unhas', name: 'Manicure e pedicure tradicional', price: 70, duration: 90 },
    { id: 'mao', cat: 'unhas', name: 'Mão', price: 40, duration: 45 },
    { id: 'pe', cat: 'unhas', name: 'Pé', price: 40, duration: 45 },
    { id: 'spa-pes', cat: 'unhas', name: 'SPA dos pés', price: 70, duration: 60 },
    { id: 'spa-pedicure', cat: 'unhas', name: 'SPA mais pedicure', price: 100, duration: 90 },

    { id: 'escova', cat: 'cabelo', name: 'Escova', price: 50, fromPrice: true, duration: 60 },
    { id: 'corte', cat: 'cabelo', name: 'Corte de cabelo', price: 50, duration: 45 },
    { id: 'corte-escova', cat: 'cabelo', name: 'Corte com escova', price: 80, duration: 90 },
    { id: 'tintura', cat: 'cabelo', name: 'Aplicação de tintura', price: 50, duration: 60 },
    { id: 'tintura-escova', cat: 'cabelo', name: 'Aplicação de tintura com escova', price: 80, duration: 120 },
    { id: 'progressiva', cat: 'cabelo', name: 'Progressiva sem formol', price: 200, duration: 180 },
    { id: 'botox', cat: 'cabelo', name: 'Botox capilar', price: 100, duration: 120 },

    { id: 'hidratacao', cat: 'cronograma', name: 'Hidratação com escova', price: 100, duration: 90 },
    { id: 'nutricao', cat: 'cronograma', name: 'Nutrição com escova', price: 100, duration: 90 },
    { id: 'reconstrucao', cat: 'cronograma', name: 'Reconstrução com escova', price: 100, duration: 90 },
    { id: 'pacote-cronograma', cat: 'cronograma', name: 'Pacote completo de cronograma capilar', price: 250, duration: 120, note: 'Hidratação + nutrição + reconstrução' },

    { id: 'design', cat: 'sobrancelhas', name: 'Design personalizado', price: 40, duration: 30 },
    { id: 'design-henna', cat: 'sobrancelhas', name: 'Design com henna', price: 60, duration: 45 },
    { id: 'brow', cat: 'sobrancelhas', name: 'Brow lamination', price: 80, duration: 60 },
    { id: 'micro', cat: 'sobrancelhas', name: 'Micropigmentação fio a fio', price: 300, duration: 150, note: 'Não inclui retoque' }
  ],
  reviews: [
    { name: 'Gabriella Xavier', stars: 5, when: '4 meses atrás', text: 'A Rafaela é uma profissional impecável! Faço questão de recomendar de olhos fechados. Além de um atendimento incrível, ela brilha em tudo o que faz.', img: '/img/unha-cafe.jpg' },
    { name: 'Rafaela Lopes', stars: 5, when: '4 meses atrás', text: 'A melhor que temos! Somos recebidas com amor, bons momentos e cafezinho 🧡✨🌻' },
    { name: 'Sandra Portela', stars: 5, when: '3 meses atrás', text: 'Super indico as meninas, são maravilhosas. A Rafaela e a Jaqueline, super profissionais.' },
    { name: 'Sara Oliveira', stars: 5, when: '3 meses atrás', text: 'Serviços: salão de beleza, escova, corte de cabelo, pedicure e manicure. ⭐⭐⭐⭐⭐' }
  ],
  bookings: []
};

function loadDb() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
let db = loadDb();
function saveDb() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

/* ------------------------------------------------------------------ */
/* PIX — gera o "copia e cola" (BR Code EMV) com o valor certo          */
/* ------------------------------------------------------------------ */
function emv(id, value) {
  const v = String(value);
  return id + String(v.length).padStart(2, '0') + v;
}
function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function strip(s, max) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().slice(0, max).trim();
}
function pixPayload({ key, name, city, amount, txid }) {
  const mai = emv('00', 'br.gov.bcb.pix') + emv('01', key.trim());
  let p =
    emv('00', '01') +
    emv('26', mai) +
    emv('52', '0000') +
    emv('53', '986') +
    emv('54', amount.toFixed(2)) +
    emv('58', 'BR') +
    emv('59', strip(name, 25) || 'RECEBEDOR') +
    emv('60', strip(city, 15) || 'SAO PAULO') +
    emv('62', emv('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***')) +
    '6304';
  return p + crc16(p);
}

/* ------------------------------------------------------------------ */
/* Horários disponíveis                                                 */
/* ------------------------------------------------------------------ */
const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const toHHMM = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

function isHolding(b) {
  if (b.status === 'aguardando_pagamento') {
    return Date.now() - new Date(b.createdAt).getTime() < HOLD_MINUTES * 60000;
  }
  return b.status === 'aguardando_confirmacao' || b.status === 'confirmado';
}

function freeSlots(date, duration) {
  const s = db.settings;
  const d = new Date(date + 'T12:00:00');
  if (isNaN(d)) return [];
  if (s.blockedDates.includes(date)) return [];
  const h = s.hours[d.getDay()];
  if (!h) return [];
  const open = toMin(h.open), close = toMin(h.close);
  const busy = db.bookings
    .filter((b) => b.date === date && isHolding(b))
    .map((b) => [toMin(b.time), toMin(b.time) + b.duration]);

  // Hoje: só horários a partir de agora + 1h (fuso de São Paulo)
  const nowSP = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
  const todaySP = nowSP.getFullYear() + '-' + String(nowSP.getMonth() + 1).padStart(2, '0') + '-' + String(nowSP.getDate()).padStart(2, '0');
  if (date < todaySP) return [];
  const minStart = date === todaySP ? nowSP.getHours() * 60 + nowSP.getMinutes() + 60 : 0;

  const out = [];
  for (let t = open; t + duration <= close; t += s.slotMinutes) {
    if (t < minStart) continue;
    const clash = busy.some(([a, b]) => t < b && t + duration > a);
    if (!clash) out.push(toHHMM(t));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Notificações em tempo real para o admin (Server-Sent Events)         */
/* ------------------------------------------------------------------ */
const adminStreams = new Set();
function notifyAdmins(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of adminStreams) res.write(msg);
}

/* ------------------------------------------------------------------ */
/* Auth do admin                                                        */
/* ------------------------------------------------------------------ */
const sessions = new Map(); // token -> expira em
function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '') || req.query.token;
  const exp = sessions.get(token);
  if (!exp || exp < Date.now()) return res.status(401).json({ error: 'Não autorizado' });
  next();
}

/* ------------------------------------------------------------------ */
/* App                                                                  */
/* ------------------------------------------------------------------ */
const app = express();
app.use(express.json({ limit: '8mb' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

function publicBooking(b) {
  const { phone, receipt, ...rest } = b;
  return { ...rest, hasReceipt: !!receipt };
}

// Dados públicos do site
app.get('/api/config', (req, res) => {
  const s = db.settings;
  res.json({
    salonName: s.salonName, whatsapp: s.whatsapp, instagram: s.instagram, address: s.address,
    depositPercent: s.depositPercent, hours: s.hours, pixReady: !!s.pixKey,
    categories: db.categories, services: db.services.filter((x) => !x.hidden), reviews: db.reviews,
    blockedDates: s.blockedDates
  });
});

app.get('/api/availability', (req, res) => {
  const { date } = req.query;
  const duration = Math.max(15, Number(req.query.duration) || 30);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return res.status(400).json({ error: 'Data inválida' });
  res.json({ date, slots: freeSlots(date, duration) });
});

// Cria agendamento (aguardando pagamento) e devolve o PIX
app.post('/api/bookings', async (req, res) => {
  const { name, phone, notes, serviceIds, date, time } = req.body || {};
  if (!name || !phone || !Array.isArray(serviceIds) || !serviceIds.length || !date || !time) {
    return res.status(400).json({ error: 'Preencha todos os campos.' });
  }
  if (!db.settings.pixKey) {
    return res.status(503).json({ error: 'O pagamento PIX ainda não foi configurado pelo salão. Chame no WhatsApp!' });
  }
  const services = serviceIds.map((id) => db.services.find((s) => s.id === id && !s.hidden)).filter(Boolean);
  if (services.length !== serviceIds.length) return res.status(400).json({ error: 'Serviço inválido.' });

  const duration = services.reduce((a, s) => a + s.duration, 0);
  if (!freeSlots(date, duration).includes(time)) {
    return res.status(409).json({ error: 'Esse horário acabou de ser ocupado. Escolha outro, por favor.' });
  }
  const total = services.reduce((a, s) => a + s.price, 0);
  const pct = Math.min(100, Math.max(1, Number(db.settings.depositPercent) || 100));
  const amount = Math.round(total * pct) / 100;
  const id = crypto.randomBytes(4).toString('hex').toUpperCase();

  const booking = {
    id,
    name: String(name).slice(0, 80),
    phone: String(phone).replace(/\D/g, '').slice(0, 13),
    notes: String(notes || '').slice(0, 400),
    services: services.map(({ id, name, price, duration }) => ({ id, name, price, duration })),
    date, time, duration, total, amount,
    status: 'aguardando_pagamento',
    createdAt: new Date().toISOString(),
    history: [{ at: new Date().toISOString(), status: 'aguardando_pagamento' }]
  };
  db.bookings.push(booking);
  saveDb();
  notifyAdmins('novo', publicBooking(booking));
  res.json(await withPix(booking));
});

async function withPix(b) {
  const s = db.settings;
  const code = pixPayload({ key: s.pixKey, name: s.pixName, city: s.pixCity, amount: b.amount, txid: 'RX' + b.id });
  const qr = await QRCode.toDataURL(code, { margin: 1, width: 360, color: { dark: '#2b1a14', light: '#ffffff' } });
  return { ...publicBooking(b), pix: { code, qr, holdMinutes: HOLD_MINUTES } };
}

app.get('/api/bookings/:id', async (req, res) => {
  const b = db.bookings.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Agendamento não encontrado' });
  if (b.status === 'aguardando_pagamento' && db.settings.pixKey) return res.json(await withPix(b));
  res.json(publicBooking(b));
});

// Cliente avisa que pagou (com comprovante opcional)
app.post('/api/bookings/:id/paid', (req, res) => {
  const b = db.bookings.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Agendamento não encontrado' });
  if (b.status !== 'aguardando_pagamento') return res.json(publicBooking(b));
  if (!isHolding(b) && !freeSlots(b.date, b.duration).includes(b.time)) {
    return res.status(409).json({ error: 'O tempo de reserva expirou e o horário foi ocupado. Fale com a gente no WhatsApp.' });
  }
  const { receipt } = req.body || {};
  if (receipt && /^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,/.test(receipt)) {
    const [meta, data] = receipt.split(',');
    const ext = meta.includes('pdf') ? 'pdf' : meta.includes('png') ? 'png' : meta.includes('webp') ? 'webp' : 'jpg';
    const file = `${b.id}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, file), Buffer.from(data, 'base64'));
    b.receipt = file;
  }
  b.status = 'aguardando_confirmacao';
  b.paidAt = new Date().toISOString();
  b.history.push({ at: b.paidAt, status: b.status });
  saveDb();
  notifyAdmins('pagamento', publicBooking(b));
  res.json(publicBooking(b));
});

/* ---------------------------- ADMIN -------------------------------- */
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  const a = Buffer.from(String(password || '')), b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Senha incorreta' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + 1000 * 60 * 60 * 24 * 7);
  res.json({ token });
});

app.get('/api/admin/stream', requireAdmin, (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('event: hello\ndata: {}\n\n');
  adminStreams.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(ping); adminStreams.delete(res); });
});

app.get('/api/admin/bookings', requireAdmin, (req, res) => {
  const list = db.bookings
    .map((b) => ({ ...b, expired: b.status === 'aguardando_pagamento' && !isHolding(b) }))
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  res.json(list);
});

app.get('/api/admin/receipt/:file', requireAdmin, (req, res) => {
  const file = path.basename(req.params.file);
  const p = path.join(UPLOAD_DIR, file);
  if (!fs.existsSync(p)) return res.status(404).end();
  res.sendFile(p);
});

function setStatus(id, status, extra = {}) {
  const b = db.bookings.find((x) => x.id === id);
  if (!b) return null;
  b.status = status;
  Object.assign(b, extra);
  b.history.push({ at: new Date().toISOString(), status });
  saveDb();
  notifyAdmins('atualizado', publicBooking(b));
  return b;
}

app.post('/api/admin/bookings/:id/approve', requireAdmin, (req, res) => {
  const b = setStatus(req.params.id, 'confirmado', { confirmedAt: new Date().toISOString() });
  b ? res.json(b) : res.status(404).end();
});
app.post('/api/admin/bookings/:id/reject', requireAdmin, (req, res) => {
  const b = setStatus(req.params.id, 'recusado', { rejectReason: String((req.body || {}).reason || '').slice(0, 200) });
  b ? res.json(b) : res.status(404).end();
});
app.post('/api/admin/bookings/:id/cancel', requireAdmin, (req, res) => {
  const b = setStatus(req.params.id, 'cancelado');
  b ? res.json(b) : res.status(404).end();
});
app.post('/api/admin/bookings/:id/done', requireAdmin, (req, res) => {
  const b = setStatus(req.params.id, 'concluido');
  b ? res.json(b) : res.status(404).end();
});

app.get('/api/admin/settings', requireAdmin, (req, res) => {
  res.json({ settings: db.settings, services: db.services, categories: db.categories });
});
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const { settings, services } = req.body || {};
  if (settings) {
    const allowed = ['address', 'whatsapp', 'instagram', 'pixKey', 'pixName', 'pixCity', 'depositPercent', 'slotMinutes', 'hours', 'blockedDates'];
    for (const k of allowed) if (k in settings) db.settings[k] = settings[k];
    db.settings.depositPercent = Math.min(100, Math.max(1, Number(db.settings.depositPercent) || 100));
    db.settings.slotMinutes = Math.min(120, Math.max(10, Number(db.settings.slotMinutes) || 30));
  }
  if (Array.isArray(services)) {
    db.services = services
      .filter((s) => s && s.id && s.name && db.categories.some((c) => c.id === s.cat))
      .map((s) => ({ ...s, price: Number(s.price) || 0, duration: Number(s.duration) || 30 }));
  }
  saveDb();
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`\n  ✨ Rafaela Xavier — rodando em http://localhost:${PORT}`);
  console.log(`  🔐 Painel admin: http://localhost:${PORT}/admin  (senha: ${ADMIN_PASSWORD === 'rafaela123' ? 'rafaela123 — troque com ADMIN_PASSWORD' : 'definida em ADMIN_PASSWORD'})\n`);
});
