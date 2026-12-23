/*
 * LIGAÇÃO COM O PAINEL (Supabase)
 * Enquanto estiver "null", o site funciona só pelo WhatsApp, sem painel.
 * Siga o supabase/PASSO-A-PASSO.md e troque o null por:
 *
 * window.SUPABASE = {
 *   url: 'https://SEU-PROJETO.supabase.co',
 *   key: 'sb_publishable_...'
 * };
 *
 * Use só a chave "publishable" (ou "anon"), que pode ficar pública.
 * NUNCA coloque aqui a chave "secret" / "service_role" nem a senha do banco.
 */
window.SUPABASE = null;
