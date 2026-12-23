/*
 * MODO DEMONSTRAÇÃO (agendar.html?demo e admin.html?demo)
 * Imita o banco dentro deste navegador, para testar o caminho completo sem o Supabase.
 * Nada daqui vai para a agenda de verdade.
 */
(function () {
  const q = new URLSearchParams(location.search);
  if (q.has('demo')) sessionStorage.setItem('rx_demo', '1');
  if (!sessionStorage.getItem('rx_demo')) return;
  window.DEMO = true; window.SUPABASE = { demo: true };
  const H = 3600000, K = 'rx_demo_pedidos', KC = 'rx_demo_config';
  const todos = () => JSON.parse(localStorage.getItem(K) || '[]');
  const gravar = (l) => { localStorage.setItem(K, JSON.stringify(l)); avisos.forEach((f) => f()); };
  const avisos = new Set(), mudar = (id, f) => { const l = todos(), p = l.find((x) => x.id === id); if (p) f(p, l); gravar(l); };
  const erro = (c) => Object.assign(new Error(c), { code: c });
  const ocupa = (p) => p.reserva && (['aguardando_confirmacao', 'confirmado', 'concluido'].includes(p.status) || (p.status === 'aguardando_pagamento' && p.vence > Date.now()));
  const choque = (l, dia, ini, fim, menos) => l.some((p) => p.dia === dia && p.ini < fim && p.fim > ini && p.id !== menos && ocupa(p));
  const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const S = window.SITE;
  Object.assign(S, JSON.parse(localStorage.getItem(KC) || '{}'));
  if (!S.pixKey) S.pixKey = 'teste@demonstracao.invalid'; // chave que não existe: ninguém paga de verdade

  function novo(o) {
    const sv = S.services.filter((s) => o.servicos.includes(s.id)), total = sv.reduce((a, s) => a + s.price, 0), agora = Date.now();
    const p = {
      id: crypto.randomUUID(), nome: o.nome, fone: o.fone, obs: o.obs || '', servicos: sv.map((s) => ({ id: s.id, nome: s.name, preco: s.price })),
      dia: o.dia, ini: o.ini, fim: o.ini + sv.reduce((a, s) => a + s.duration, 0), total, valor: Math.round(total * S.depositPercent) / 100, valor_pago: 0,
      semPix: false, manual: false, reserva: true, comFoto: false, status: 'aguardando_pagamento', motivo: '', criado: agora,
      vence: Math.min(agora + 48 * H, Math.max(agora + H / 2, new Date(o.dia + 'T00:00:00').getTime() + o.ini * 60000 - 3 * H)), ...o.extra
    };
    const l = todos(); if (choque(l, p.dia, p.ini, p.fim)) throw erro('ocupado');
    l.unshift(p); gravar(l); return p.id;
  }
  if (!localStorage.getItem(K)) {
    const d = new Date(); do d.setDate(d.getDate() + 1); while (!S.hours[d.getDay()]);
    novo({ nome: 'Exemplo: Carla', fone: '11900000001', servicos: [S.services[0].id], dia: ymd(d), ini: 600, extra: { status: 'aguardando_confirmacao', pagoEm: Date.now() } });
    novo({ nome: 'Exemplo: Paula', fone: '11900000002', servicos: [S.services[1].id], dia: ymd(d), ini: 840 });
  }
  const ver = (id) => { const p = todos().find((x) => x.id === id); return p && { ...p, venceEm: p.vence, atrasado: Date.now() - p.criado > 24 * H }; };

  window.NuvemCliente = () => ({
    ocupados: async (dia) => todos().filter((p) => p.dia === dia && ocupa(p)).map((p) => [p.ini, p.fim]),
    criar: async (o) => novo(o),
    async ouvir(id, cb, nao) { const f = () => { const p = ver(id); p ? cb(p) : nao(); }; f(); const t = setInterval(f, 1500); return () => clearInterval(t); },
    ver: async (id) => ver(id),
    pagou: async (id, foto) => mudar(id, (p, l) => { if (p.status !== 'aguardando_pagamento') return; p.status = 'aguardando_confirmacao'; p.pagoEm = Date.now(); p.comFoto = !!foto; p.reserva = !choque(l, p.dia, p.ini, p.fim, p.id); if (foto) try { localStorage.setItem('rx_demo_foto_' + id, foto); } catch { p.comFoto = false; } }),
    desistir: async (id) => mudar(id, (p) => { if (p.status === 'aguardando_pagamento') { p.status = 'cancelado'; p.motivo = 'Cliente desistiu antes de pagar'; } })
  });
  window.NuvemAdmin = () => ({
    aoEntrar: (cb) => setTimeout(() => cb({ id: 'demo' }), 0), souAdmin: async () => true, login: async () => {},
    sair: () => { sessionStorage.removeItem('rx_demo'); location.href = 'admin.html'; },
    ouvirPedidos(cb) {
      let ant; const f = () => { const s = localStorage.getItem(K) || '[]'; if (s !== ant) { ant = s; cb(JSON.parse(s).map((p) => ({ ...p, conflito: !p.reserva }))); } };
      avisos.add(f); const t = setInterval(f, 1500); setTimeout(f, 0); return { parar() { clearInterval(t); avisos.delete(f); }, agora: f };
    },
    confirmar: async (id) => mudar(id, (p, l) => { if (choque(l, p.dia, p.ini, p.fim, p.id)) throw erro('ocupado'); p.status = 'confirmado'; p.reserva = true; p.valor_pago = p.valor; }),
    liberar: async (id, st, m) => mudar(id, (p) => { p.status = st; p.motivo = m || ''; }),
    concluir: async (id) => mudar(id, (p) => { p.status = 'concluido'; }),
    pagamento: async (id, tudo) => mudar(id, (p) => { p.valor_pago = tudo ? p.total : p.semPix ? 0 : p.valor; }),
    manual: async (o) => novo({ ...o, servicos: [o.servico], extra: { status: 'confirmado', manual: true, semPix: true } }),
    comprovante: async (id) => localStorage.getItem('rx_demo_foto_' + id),
    salvarConfig: async (c) => localStorage.setItem(KC, JSON.stringify(c))
  });

  addEventListener('DOMContentLoaded', () => {
    const painel = /admin/.test(location.pathname), b = document.createElement('div');
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:250;background:#fff1d6;color:#5d3c02;padding:10px 14px calc(10px + env(safe-area-inset-bottom));font-size:13px;font-weight:700;display:flex;gap:8px 16px;flex-wrap:wrap;justify-content:center;align-items:center;box-shadow:0 -4px 20px rgba(0,0,0,.12)';
    b.innerHTML = '<span>DEMONSTRAÇÃO: não pague este PIX</span>' + (painel ? '<a href="agendar.html?demo" target="_blank" style="text-decoration:underline">Agendar como cliente</a><button id="demoDia" style="text-decoration:underline;font-weight:700">Avançar 1 dia</button>' : '<a href="admin.html?demo" target="_blank" style="text-decoration:underline">Abrir o painel da Rafaela</a>') + '<button id="demoZera" style="text-decoration:underline;font-weight:700">Recomeçar</button>';
    document.body.append(b); document.body.style.paddingBottom = '90px';
    // finge que passou 1 dia para as reservas que ainda não foram pagas
    if (painel) document.getElementById('demoDia').onclick = () => { const l = todos(); l.forEach((p) => { if (p.status === 'aguardando_pagamento') { p.criado -= 24.1 * H; p.vence -= 24.1 * H; } }); gravar(l); };
    document.getElementById('demoZera').onclick = () => { Object.keys(localStorage).filter((k) => k.startsWith('rx_demo') || k === 'rx_pedido').forEach((k) => localStorage.removeItem(k)); location.href = location.pathname + '?demo'; };
  });
})();
