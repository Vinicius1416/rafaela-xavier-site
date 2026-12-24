/*
 * LIGAÇÃO COM O PAINEL (Supabase)
 * Se estiver "null", o site funciona só pelo WhatsApp, sem painel.
 * Para ligar (veja supabase/PASSO-A-PASSO.md), use este formato:
 *
 * window.SUPABASE = {
 *   url: 'https://SEU-PROJETO.supabase.co',
 *   key: 'sb_publishable_...'
 * };
 *
 * Use só a chave "publishable" (ou "anon"), que pode ficar pública.
 * NUNCA coloque aqui a chave "secret" / "service_role" nem a senha do banco.
 */
window.SUPABASE = {
  url: 'https://njlsnjluoizwkaejbeew.supabase.co',
  key: 'sb_publishable_3Eql3tIW0cZP6XwQhR6pDA_xuxR17rY'
};
