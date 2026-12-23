-- ============================================================
--  BANCO DE DADOS DO SITE: Rafaela Xavier Espaço de Beleza
--  Cole tudo no Supabase: SQL Editor > New query > Run
--  Pode rodar de novo sem perder os agendamentos.
-- ============================================================

create table if not exists public.admins (email text primary key);

-- >>> TROQUE pelo e-mail que a Rafaela vai usar para entrar no painel <<<
insert into public.admins values (lower('EMAIL-DA-RAFAELA@gmail.com')) on conflict do nothing;
do $$ begin
  if exists (select 1 from public.admins where email = 'email-da-' || 'rafaela@gmail.com') then
    raise exception 'Falta trocar o e-mail da Rafaela no começo do arquivo.';
  end if;
end $$;

create table if not exists public.config (id int primary key check (id = 1), dados jsonb not null);

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 80),
  fone text not null check (fone ~ '^[0-9]{10,13}$'),
  obs text not null default '' check (char_length(obs) <= 400),
  servicos jsonb not null,
  dia date not null,
  ini int not null check (ini >= 0),          -- minutos desde a meia-noite
  fim int not null check (fim > ini and fim <= 1440),
  total numeric(10,2) not null,
  valor numeric(10,2) not null,               -- quanto pagar pelo site (total ou sinal)
  valor_pago numeric(10,2) not null default 0, -- quanto a Rafaela confirmou que recebeu
  sem_pix boolean not null default false,
  manual boolean not null default false,
  reserva boolean not null default true,      -- false: o horário já é de outra cliente
  com_foto boolean not null default false,
  status text not null check (status in ('aguardando_pagamento','aguardando_confirmacao','confirmado','recusado','cancelado','concluido')),
  motivo text not null default '',
  criado timestamptz not null default now(),
  pago_em timestamptz,
  confirmado_em timestamptz,
  mudou timestamptz not null default now(),
  vence timestamptz                           -- até quando o horário fica preso sem pagamento
);
alter table public.pedidos add column if not exists vence timestamptz;
create index if not exists pedidos_dia on public.pedidos (dia);
create index if not exists pedidos_mudou on public.pedidos (mudou);
create index if not exists pedidos_criado on public.pedidos (criado);

create table if not exists public.comprovantes (
  pedido uuid primary key references public.pedidos on delete cascade,
  foto text not null check (foto like 'data:image/jpeg;base64,%' and length(foto) < 1500000),
  criado timestamptz not null default now()
);

create or replace function public.marca_mudanca() returns trigger language plpgsql set search_path = '' as $$
begin new.mudou := clock_timestamp(); return new; end $$;
drop trigger if exists marca_mudanca on public.pedidos;
create trigger marca_mudanca before insert or update on public.pedidos for each row execute function public.marca_mudanca();

-- ---------------- Quem pode ver o quê ----------------
create or replace function public.eh_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where email = lower(auth.jwt() ->> 'email'));
$$;

alter table public.admins enable row level security;       -- ninguém lê pelo site
alter table public.config enable row level security;
alter table public.pedidos enable row level security;
alter table public.comprovantes enable row level security;

drop policy if exists "todos leem" on public.config;
create policy "todos leem" on public.config for select using (true);
drop policy if exists "admin cria" on public.config;
create policy "admin cria" on public.config for insert to authenticated with check ((select public.eh_admin()));
drop policy if exists "admin muda" on public.config;
create policy "admin muda" on public.config for update to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()));
drop policy if exists "admin le" on public.pedidos;
create policy "admin le" on public.pedidos for select to authenticated using ((select public.eh_admin()));
drop policy if exists "admin le" on public.comprovantes;
create policy "admin le" on public.comprovantes for select to authenticated using ((select public.eh_admin()));

-- O horário está preso por este pedido? (sem pagamento, só até a data em "vence")
create or replace function public.ocupa(p public.pedidos) returns boolean language sql stable set search_path = '' as $$
  select p.reserva and (p.status in ('aguardando_confirmacao','confirmado','concluido')
    or (p.status = 'aguardando_pagamento' and coalesce(p.vence, p.criado + interval '30 minutes') > now()));
$$;
create or replace function public.tem_choque(p_dia date, p_ini int, p_fim int, p_menos uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.pedidos p where p.dia = p_dia and p.ini < p_fim and p.fim > p_ini and p.id is distinct from p_menos and public.ocupa(p));
$$;

drop view if exists public.painel;
create view public.painel with (security_invoker = on) as
  select p.*, not p.reserva as conflito from public.pedidos p;

-- ---------------- Usado pelas clientes ----------------
create or replace function public.ocupados(p_dia date) returns table (ini int, fim int) language sql stable security definer set search_path = '' as $$
  select p.ini, p.fim from public.pedidos p where p.dia = p_dia and public.ocupa(p);
$$;

create or replace function public.criar_pedido(p_nome text, p_fone text, p_obs text, p_servicos text[], p_dia date, p_ini int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c jsonb; h jsonb; itens jsonb; v_total numeric; v_dur int; n int; v_valor numeric; v_id uuid; com_pix boolean;
  agora timestamp := now() at time zone 'America/Sao_Paulo';
begin
  select dados into c from public.config where id = 1;
  -- preço e duração vêm da tabela da Rafaela, nunca do celular da cliente
  select jsonb_agg(jsonb_build_object('id', s->>'id', 'nome', s->>'name', 'preco', (s->>'price')::numeric)), sum((s->>'price')::numeric), sum((s->>'duration')::int), count(*)
    into itens, v_total, v_dur, n
    from jsonb_array_elements(c->'services') s where s->>'id' = any(p_servicos) and not coalesce((s->>'hidden')::boolean, false);
  if n = 0 or n <> coalesce(array_length(p_servicos, 1), 0) then raise exception 'servico_invalido'; end if;

  h := c->'hours'->(extract(dow from p_dia)::int)::text;
  if h is null or jsonb_typeof(h) = 'null' or c->'blockedDates' ? p_dia::text
    or p_ini < extract(epoch from (h->>'open')::time) / 60 or p_ini + v_dur > extract(epoch from (h->>'close')::time) / 60
    or p_dia + make_interval(mins => p_ini) < agora + interval '45 minutes' or p_dia > agora::date + 61 then raise exception 'fora_do_horario'; end if;

  -- freio contra abuso
  if (select count(*) from public.pedidos p where p.fone = p_fone and not p.manual and p.status in ('aguardando_pagamento','aguardando_confirmacao') and p.dia >= agora::date and public.ocupa(p)) >= 3
    or (select count(*) from public.pedidos where not manual and criado > now() - interval '1 hour') >= 40 then raise exception 'muitos_pedidos'; end if;

  perform pg_advisory_xact_lock(hashtext(p_dia::text)); -- um pedido por vez em cada dia
  if public.tem_choque(p_dia, p_ini, p_ini + v_dur, null) then raise exception 'ocupado'; end if;

  com_pix := coalesce(c->>'pixKey', '') <> '';
  v_valor := round(v_total * least(100, greatest(1, (c->>'depositPercent')::numeric)) / 100, 2);
  insert into public.pedidos (nome, fone, obs, servicos, dia, ini, fim, total, valor, sem_pix, vence, status)
    values (trim(p_nome), p_fone, coalesce(p_obs, ''), itens, p_dia, p_ini, p_ini + v_dur, v_total, v_valor, not com_pix,
      -- sem pagamento, o horário fica preso por 2 dias, mas é liberado 3 horas antes do atendimento (mínimo de 30 min para pagar)
      least(now() + interval '48 hours', greatest(now() + interval '30 minutes', (p_dia + make_interval(mins => p_ini)) at time zone 'America/Sao_Paulo' - interval '3 hours')),
      case when com_pix then 'aguardando_pagamento' else 'aguardando_confirmacao' end)
    returning id into v_id;
  return v_id;
end $$;

-- O código é longo e impossível de adivinhar: só quem fez o pedido consegue ver.
create or replace function public.ver_pedido(p_id uuid) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('id', id, 'nome', nome, 'servicos', servicos, 'dia', dia, 'ini', ini, 'fim', fim, 'total', total, 'valor', valor, 'semPix', sem_pix,
    'status', status, 'motivo', motivo, 'atrasado', criado < now() - interval '24 hours',
    'restam', extract(epoch from coalesce(vence, criado + interval '30 minutes') - now())::int)
  from public.pedidos where id = p_id;
$$;

create or replace function public.avisar_pagamento(p_id uuid, p_foto text) returns void language plpgsql security definer set search_path = '' as $$
declare p public.pedidos;
begin
  select * into p from public.pedidos where id = p_id;
  perform pg_advisory_xact_lock(hashtext(p.dia::text));
  select * into p from public.pedidos where id = p_id for update;
  if p.status is distinct from 'aguardando_pagamento' then return; end if;
  if p_foto is not null then
    insert into public.comprovantes (pedido, foto) values (p_id, p_foto);
    delete from public.comprovantes where criado < now() - interval '90 days'; -- não guarda prints para sempre
  end if;
  -- se a reserva venceu e outra cliente pegou o horário, a Rafaela é avisada do conflito
  update public.pedidos set status = 'aguardando_confirmacao', pago_em = now(), com_foto = p_foto is not null,
    reserva = not public.tem_choque(p.dia, p.ini, p.fim, p.id) where id = p_id;
end $$;

create or replace function public.desistir(p_id uuid) returns void language sql security definer set search_path = '' as $$
  update public.pedidos set status = 'cancelado', motivo = 'Cliente desistiu antes de pagar' where id = p_id and status = 'aguardando_pagamento';
$$;

-- ---------------- Usado pelo painel ----------------
create or replace function public.exige_admin() returns void language plpgsql stable set search_path = '' as $$
begin if not public.eh_admin() then raise exception 'sem_acesso'; end if; end $$;

create or replace function public.ultima_mudanca() returns timestamptz language plpgsql stable security definer set search_path = '' as $$
begin perform public.exige_admin(); return (select max(mudou) from public.pedidos); end $$;

create or replace function public.confirmar(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare p public.pedidos;
begin
  perform public.exige_admin();
  select * into p from public.pedidos where id = p_id;
  perform pg_advisory_xact_lock(hashtext(p.dia::text));
  select * into p from public.pedidos where id = p_id for update;
  if p.status is null or p.status not in ('aguardando_pagamento','aguardando_confirmacao') then return; end if;
  if public.tem_choque(p.dia, p.ini, p.fim, p.id) then raise exception 'ocupado'; end if;
  update public.pedidos set status = 'confirmado', confirmado_em = now(), reserva = true, valor_pago = case when sem_pix then 0 else valor end where id = p_id;
end $$;

create or replace function public.liberar(p_id uuid, p_status text, p_motivo text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.exige_admin();
  if p_status not in ('recusado','cancelado') then raise exception 'status_invalido'; end if;
  update public.pedidos set status = p_status, motivo = left(p_motivo, 200) where id = p_id;
end $$;

create or replace function public.concluir(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.exige_admin(); update public.pedidos set status = 'concluido' where id = p_id and status = 'confirmado'; end $$;

create or replace function public.marcar_pagamento(p_id uuid, p_tudo boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.exige_admin();
  update public.pedidos set valor_pago = case when p_tudo then total when sem_pix then 0 else valor end where id = p_id and status in ('confirmado','concluido');
end $$;

create or replace function public.marcar_manual(p_nome text, p_fone text, p_servico text, p_dia date, p_ini int) returns uuid language plpgsql security definer set search_path = '' as $$
declare s jsonb; v_id uuid;
begin
  perform public.exige_admin();
  select x into s from public.config, jsonb_array_elements(dados->'services') x where x->>'id' = p_servico;
  if s is null then raise exception 'servico_invalido'; end if;
  perform pg_advisory_xact_lock(hashtext(p_dia::text));
  if public.tem_choque(p_dia, p_ini, p_ini + (s->>'duration')::int, null) then raise exception 'ocupado'; end if;
  insert into public.pedidos (nome, fone, servicos, dia, ini, fim, total, valor, sem_pix, manual, status, confirmado_em)
    values (trim(p_nome), p_fone, jsonb_build_array(jsonb_build_object('id', s->>'id', 'nome', s->>'name', 'preco', (s->>'price')::numeric)), p_dia, p_ini, p_ini + (s->>'duration')::int,
      (s->>'price')::numeric, (s->>'price')::numeric, true, true, 'confirmado', now()) returning id into v_id;
  return v_id;
end $$;

-- ---------------- Permissões ----------------
revoke all on public.admins, public.config, public.pedidos, public.comprovantes, public.painel from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.config to anon, authenticated;
grant insert, update on public.config to authenticated;
grant select on public.pedidos, public.comprovantes, public.painel to authenticated;

revoke execute on function public.marca_mudanca(), public.eh_admin(), public.ocupa(public.pedidos), public.tem_choque(date, int, int, uuid),
  public.ocupados(date), public.criar_pedido(text, text, text, text[], date, int), public.ver_pedido(uuid), public.avisar_pagamento(uuid, text), public.desistir(uuid),
  public.exige_admin(), public.ultima_mudanca(), public.confirmar(uuid), public.liberar(uuid, text, text), public.concluir(uuid), public.marcar_pagamento(uuid, boolean),
  public.marcar_manual(text, text, text, date, int) from public, anon, authenticated;
grant execute on function public.ocupados(date), public.criar_pedido(text, text, text, text[], date, int), public.ver_pedido(uuid), public.avisar_pagamento(uuid, text), public.desistir(uuid) to anon, authenticated;
grant execute on function public.eh_admin(), public.ultima_mudanca(), public.confirmar(uuid), public.liberar(uuid, text, text), public.concluir(uuid), public.marcar_pagamento(uuid, boolean), public.marcar_manual(text, text, text, date, int) to authenticated;

-- Avisos na hora no painel
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pedidos')
  then alter publication supabase_realtime add table public.pedidos; end if;
end $$;

-- ---------------- Preços, horários e PIX iniciais (depois se muda pelo painel) ----------------
insert into public.config (id, dados) values (1, $json$
{
 "whatsapp": "5511951326330",
 "address": "",
 "pixKey": "",
 "pixName": "RAFAELA XAVIER",
 "pixCity": "SAO PAULO",
 "depositPercent": 100,
 "hours": {
  "0": null,
  "1": {
   "open": "09:00",
   "close": "19:00"
  },
  "2": {
   "open": "09:00",
   "close": "19:00"
  },
  "3": {
   "open": "09:00",
   "close": "19:00"
  },
  "4": {
   "open": "09:00",
   "close": "19:00"
  },
  "5": {
   "open": "09:00",
   "close": "19:00"
  },
  "6": {
   "open": "08:00",
   "close": "17:00"
  }
 },
 "slotMinutes": 30,
 "blockedDates": [],
 "categories": [
  {
   "id": "unhas",
   "name": "Unhas",
   "icon": "💅",
   "desc": "Manicure, pedicure e spa"
  },
  {
   "id": "cabelo",
   "name": "Cabelo",
   "icon": "💇‍♀️",
   "desc": "Corte, escova, tintura e progressiva"
  },
  {
   "id": "cronograma",
   "name": "Cronograma Capilar",
   "icon": "💧",
   "desc": "Hidratação, nutrição e reconstrução"
  },
  {
   "id": "sobrancelhas",
   "name": "Sobrancelhas",
   "icon": "✨",
   "desc": "Design, henna, brow e micropigmentação"
  }
 ],
 "services": [
  {
   "id": "mani-pedi",
   "cat": "unhas",
   "name": "Manicure e pedicure tradicional",
   "price": 70,
   "duration": 90
  },
  {
   "id": "mao",
   "cat": "unhas",
   "name": "Mão",
   "price": 40,
   "duration": 45
  },
  {
   "id": "pe",
   "cat": "unhas",
   "name": "Pé",
   "price": 40,
   "duration": 45
  },
  {
   "id": "spa-pes",
   "cat": "unhas",
   "name": "SPA dos pés",
   "price": 70,
   "duration": 60
  },
  {
   "id": "spa-pedicure",
   "cat": "unhas",
   "name": "SPA mais pedicure",
   "price": 100,
   "duration": 90
  },
  {
   "id": "escova",
   "cat": "cabelo",
   "name": "Escova",
   "price": 50,
   "fromPrice": true,
   "duration": 60
  },
  {
   "id": "corte",
   "cat": "cabelo",
   "name": "Corte de cabelo",
   "price": 50,
   "duration": 45
  },
  {
   "id": "corte-escova",
   "cat": "cabelo",
   "name": "Corte com escova",
   "price": 80,
   "duration": 90
  },
  {
   "id": "tintura",
   "cat": "cabelo",
   "name": "Aplicação de tintura",
   "price": 50,
   "duration": 60
  },
  {
   "id": "tintura-escova",
   "cat": "cabelo",
   "name": "Aplicação de tintura com escova",
   "price": 80,
   "duration": 120
  },
  {
   "id": "progressiva",
   "cat": "cabelo",
   "name": "Progressiva sem formol",
   "price": 200,
   "duration": 180
  },
  {
   "id": "botox",
   "cat": "cabelo",
   "name": "Botox capilar",
   "price": 100,
   "duration": 120
  },
  {
   "id": "hidratacao",
   "cat": "cronograma",
   "name": "Hidratação com escova",
   "price": 100,
   "duration": 90
  },
  {
   "id": "nutricao",
   "cat": "cronograma",
   "name": "Nutrição com escova",
   "price": 100,
   "duration": 90
  },
  {
   "id": "reconstrucao",
   "cat": "cronograma",
   "name": "Reconstrução com escova",
   "price": 100,
   "duration": 90
  },
  {
   "id": "pacote-cronograma",
   "cat": "cronograma",
   "name": "Pacote completo de cronograma capilar",
   "price": 250,
   "duration": 120,
   "note": "Hidratação + nutrição + reconstrução"
  },
  {
   "id": "design",
   "cat": "sobrancelhas",
   "name": "Design personalizado",
   "price": 40,
   "duration": 30
  },
  {
   "id": "design-henna",
   "cat": "sobrancelhas",
   "name": "Design com henna",
   "price": 60,
   "duration": 45
  },
  {
   "id": "brow",
   "cat": "sobrancelhas",
   "name": "Brow lamination",
   "price": 80,
   "duration": 60
  },
  {
   "id": "micro",
   "cat": "sobrancelhas",
   "name": "Micropigmentação fio a fio",
   "price": 300,
   "duration": 150,
   "note": "Não inclui retoque"
  }
 ]
}
$json$) on conflict (id) do nothing;

notify pgrst, 'reload schema';
