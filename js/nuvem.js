/* Conversa com o banco (Supabase). As regras de verdade ficam em supabase/banco.sql. */
(function () {
  if (window.DEMO) return; // demonstração: js/demo.js
  const S = window.SUPABASE, base = S && S.url.replace(/\/+$/, '');
  const ler = (p) => ({ ...p, semPix: p.sem_pix, comFoto: p.com_foto, pagoEm: p.pago_em && Date.parse(p.pago_em), confirmadoEm: p.confirmado_em && Date.parse(p.confirmado_em), vence: p.vence && Date.parse(p.vence), criado: Date.parse(p.criado) });

  /* ---------- páginas da cliente ---------- */
  window.NuvemCliente = function () {
    const rpc = async (nome, dados) => {
      const r = await fetch(`${base}/rest/v1/rpc/${nome}`, { method: 'POST', headers: { apikey: S.key, 'Content-Type': 'application/json' }, body: JSON.stringify(dados) });
      const t = await r.text(), j = t ? JSON.parse(t) : null;
      if (!r.ok) throw Object.assign(new Error((j && j.message) || 'erro'), { code: j && j.message });
      return j;
    };
    return {
      ocupados: async (dia) => (await rpc('ocupados', { p_dia: dia })).map((o) => [o.ini, o.fim]),
      criar: (p) => rpc('criar_pedido', { p_nome: p.nome, p_fone: p.fone, p_obs: p.obs, p_servicos: p.servicos, p_dia: p.dia, p_ini: p.ini }),
      // confere a cada 6 segundos enquanto a página está aberta na tela
      async ouvir(id, cb, naoAchou) {
        let vivo = true;
        const ver = async () => { const p = await rpc('ver_pedido', { p_id: id }); if (!vivo) return; p ? cb({ ...p, venceEm: Date.now() + p.restam * 1000 }) : naoAchou(); };
        await ver();
        const t = setInterval(() => { if (!document.hidden) ver().catch(() => {}); }, 6000);
        return () => { vivo = false; clearInterval(t); };
      },
      ver: async (id) => { const p = await rpc('ver_pedido', { p_id: id }); return { ...p, venceEm: Date.now() + p.restam * 1000 }; },
      pagou: (id, foto) => rpc('avisar_pagamento', { p_id: id, p_foto: foto || null }),
      desistir: (id) => rpc('desistir', { p_id: id })
    };
  };

  /* ---------- painel ---------- */
  window.NuvemAdmin = function () {
    const c = window.criarSupabase(base, S.key, { auth: { storageKey: 'rx-painel' } });
    const ok = ({ data, error }) => { if (error) throw Object.assign(new Error(error.message), { code: error.message, status: error.code }); return data; };
    const rpc = async (n, d) => ok(await c.rpc(n, d));
    return {
      aoEntrar: (cb) => { let ant; c.auth.onAuthStateChange((ev, s) => { const u = s && s.user.id; if (u === ant && ev !== 'INITIAL_SESSION') return; ant = u; setTimeout(() => cb(s && s.user), 0); }); },
      login: async (email, password) => ok(await c.auth.signInWithPassword({ email, password })),
      sair: () => c.auth.signOut({ scope: 'local' }),
      souAdmin: () => rpc('eh_admin'),
      // Avisa na hora (tempo real) e, por garantia, confere a cada 15 s se algo mudou.
      ouvirPedidos(cb, erro) {
        let marca, vivo = true, rodando = null;
        const carregar = async (forca) => {
          const m = await rpc('ultima_mudanca');
          if (!vivo || (!forca && m === marca)) return;
          const l = ok(await c.from('painel').select('*').order('criado', { ascending: false }).limit(500));
          if (vivo) { marca = m; cb(l.map(ler)); }
        };
        const tentar = (f) => (rodando = (rodando || Promise.resolve()).then(() => vivo && carregar(f)).catch((e) => vivo && erro(e)));
        tentar(true);
        const t = setInterval(() => tentar(false), 15000);
        const canal = c.channel('pedidos').on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => tentar(false)).subscribe();
        return { parar() { vivo = false; clearInterval(t); c.removeChannel(canal); }, agora: () => tentar(true) };
      },
      confirmar: (id) => rpc('confirmar', { p_id: id }),
      liberar: (id, status, motivo) => rpc('liberar', { p_id: id, p_status: status, p_motivo: motivo || '' }),
      concluir: (id) => rpc('concluir', { p_id: id }),
      pagamento: (id, tudo) => rpc('marcar_pagamento', { p_id: id, p_tudo: tudo }),
      manual: (p) => rpc('marcar_manual', { p_nome: p.nome, p_fone: p.fone, p_servico: p.servico, p_dia: p.dia, p_ini: p.ini }),
      comprovante: async (id) => { const l = ok(await c.from('comprovantes').select('foto').eq('pedido', id)); return l[0] && l[0].foto; },
      salvarConfig: async (d) => ok(await c.from('config').upsert({ id: 1, dados: d }))
    };
  };
})();
