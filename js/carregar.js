/* Junta o js/config.js com o que a Rafaela salvou no painel (se o painel estiver ligado). */
window.SITE_PRONTO = (async function () {
  var sb = window.SUPABASE;
  if (!sb || sb.demo) return window.SITE;
  try {
    var ctl = new AbortController(); setTimeout(function () { ctl.abort(); }, 6000);
    var r = await fetch(sb.url.replace(/\/+$/, '') + '/rest/v1/config?select=dados&id=eq.1', { signal: ctl.signal, cache: 'no-store', headers: { apikey: sb.key } });
    var l = r.ok ? await r.json() : [];
    if (l[0]) Object.assign(window.SITE, l[0].dados);
  } catch (e) { /* sem conexão com o painel: usa o config.js */ }
  return window.SITE;
})();
