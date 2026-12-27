create table if not exists public.push_inscricoes (
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint      text        not null unique,
  p256dh        text        not null,
  auth          text        not null,
  fuso          text        not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.push_inscricoes drop constraint if exists push_inscricoes_endpoint_valido;
alter table public.push_inscricoes add constraint push_inscricoes_endpoint_valido
  check (char_length(endpoint) <= 1024
    and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))/[!-~]+$');

alter table public.push_inscricoes drop constraint if exists push_inscricoes_chaves_validas;
alter table public.push_inscricoes add constraint push_inscricoes_chaves_validas
  check (p256dh ~ '^B[A-Za-z0-9_-]{86}$' and auth ~ '^[A-Za-z0-9_-]{22}$');

alter table public.push_inscricoes drop constraint if exists push_inscricoes_fuso_valido;
alter table public.push_inscricoes add constraint push_inscricoes_fuso_valido
  check (fuso ~ '^[A-Za-z0-9_+/-]{1,64}$');

create index if not exists push_inscricoes_usuario_idx on public.push_inscricoes (user_id, atualizado_em);

create or replace function public.push_inscricoes_antes_de_gravar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
    if not exists (select 1 from public.push_inscricoes i where i.endpoint = new.endpoint) then
      delete from public.push_inscricoes i
        where i.user_id = new.user_id
          and i.id in (select x.id from public.push_inscricoes x where x.user_id = new.user_id order by x.atualizado_em desc, x.id offset 9);
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.push_inscricoes_antes_de_gravar() from public, anon, authenticated;

drop trigger if exists push_inscricoes_antes_de_gravar on public.push_inscricoes;
create trigger push_inscricoes_antes_de_gravar
  before insert or update on public.push_inscricoes
  for each row execute function public.push_inscricoes_antes_de_gravar();

alter table public.push_inscricoes enable row level security;
alter table public.push_inscricoes force row level security;

drop policy if exists push_inscricoes_ler on public.push_inscricoes;
create policy push_inscricoes_ler on public.push_inscricoes
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists push_inscricoes_inserir on public.push_inscricoes;
create policy push_inscricoes_inserir on public.push_inscricoes
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists push_inscricoes_atualizar on public.push_inscricoes;
create policy push_inscricoes_atualizar on public.push_inscricoes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists push_inscricoes_apagar on public.push_inscricoes;
create policy push_inscricoes_apagar on public.push_inscricoes
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.push_inscricoes from public, anon, authenticated;
grant select, delete on table public.push_inscricoes to authenticated;
grant insert (endpoint, p256dh, auth, fuso), update (endpoint, p256dh, auth, fuso) on table public.push_inscricoes to authenticated;
grant select, delete on table public.push_inscricoes to service_role;

create table if not exists public.push_enviados (
  id           uuid        primary key default gen_random_uuid(),
  inscricao_id uuid        not null references public.push_inscricoes (id) on delete cascade,
  item_id      text        not null,
  chave        text        not null,
  criado_em    timestamptz not null default now(),
  unique (inscricao_id, item_id, chave)
);

create index if not exists push_enviados_criado_idx on public.push_enviados (criado_em);

alter table public.push_enviados enable row level security;
alter table public.push_enviados force row level security;

revoke all on table public.push_enviados from public, anon, authenticated;
grant select, insert, delete on table public.push_enviados to service_role;

create index if not exists registros_lembrete_idx on public.registros (user_id, (left(dados->>'lembrete', 5)))
  where tipo = 'item' and not apagado;

create or replace function public.push_lembretes(p_horas text[], p_dia_min text, p_dia_max text)
returns table (user_id uuid, id text, tipo text, titulo text, data text, hora text, hora_fim text, data_fim text, lugar text,
  lembrete text, freq text, atualizado_em timestamptz)
language sql
stable
set search_path = ''
as $$
  select l.* from (select distinct i.user_id from public.push_inscricoes i) u
  cross join lateral (
    select r.user_id, r.id, coalesce(r.dados->>'tipo', 'tarefa'), left(r.dados->>'titulo', 200), left(r.dados->>'data', 10),
      left(r.dados->>'hora', 5), left(r.dados->>'horaFim', 5), left(r.dados->>'dataFim', 10), left(r.dados->>'local', 200),
      left(r.dados->>'lembrete', 5), r.dados->'recorrencia'->>'freq', r.atualizado_em
    from public.registros r
    where r.user_id = u.user_id and r.tipo = 'item' and not r.apagado
      and left(r.dados->>'lembrete', 5) = any (p_horas)
      and coalesce(r.dados->>'feito', 'false') <> 'true'
      and r.dados->>'excluidoEm' is null
      and (r.dados->>'data') collate "C" <= p_dia_max
      and (
        (coalesce(r.dados->>'tipo', 'tarefa') = 'tarefa' and (r.dados->>'data') collate "C" >= p_dia_min)
        or (r.dados->>'tipo' = 'compromisso'
          and ((r.dados->>'data') collate "C" >= p_dia_min or r.dados->'recorrencia'->>'freq' in ('mensal', 'anual'))
          and not exists (select 1 from public.registros p
            where p.user_id = u.user_id and p.tipo = 'prefs' and p.id = 'geral' and p.dados->>'modCalendario' = 'false'))
      )
    order by r.id
    limit 500
  ) l;
$$;

revoke all on function public.push_lembretes(text[], text, text) from public, anon, authenticated;
grant execute on function public.push_lembretes(text[], text, text) to service_role;
grant select on table public.registros to service_role;
