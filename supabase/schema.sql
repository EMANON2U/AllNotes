-- Organizador: esquema do Supabase. Idempotente: pode colar de novo no SQL Editor depois de alterar.
-- Uma linha por registro do app. O isolamento entre pessoas vem daqui (RLS), não do JavaScript.

create table if not exists public.registros (
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  tipo          text        not null,
  id            text        not null,
  dados         jsonb       not null,
  atualizado_em timestamptz not null,                -- data da edição, vinda do cliente: decide quem vence
  apagado       boolean     not null default false,  -- lápide: faz a exclusão chegar aos outros aparelhos
  primary key (user_id, tipo, id)
);

-- Relógio do servidor: é por ele que cada aparelho sabe o que chegou desde o último pull.
-- atualizado_em não serve de cursor: edição feita offline chega com data antiga e passaria despercebida.
alter table public.registros add column if not exists recebido_em timestamptz not null default now();

alter table public.registros drop constraint if exists registros_tipo_valido;
alter table public.registros add constraint registros_tipo_valido
  check (tipo in ('item', 'projeto', 'janela', 'categorias', 'prefs', 'painel', 'perfil'));

alter table public.registros drop constraint if exists registros_id_tamanho;
alter table public.registros add constraint registros_id_tamanho
  check (char_length(id) between 1 and 128);

alter table public.registros drop constraint if exists registros_dados_tamanho;
alter table public.registros add constraint registros_dados_tamanho
  check (octet_length(dados::text) < 262144);

alter table public.registros drop constraint if exists registros_lapide_vazia;
alter table public.registros add constraint registros_lapide_vazia
  check (not apagado or dados = '{}'::jsonb);

create index if not exists registros_usuario_atualizado_idx on public.registros (user_id, atualizado_em);
create index if not exists registros_usuario_recebido_idx on public.registros (user_id, recebido_em);

-- Regras que nenhum cliente pode pular:
-- 1. recebido_em é sempre o relógio do servidor.
-- 2. Data mais de 5 minutos no futuro vira agora: relógio adiantado não vence para sempre.
-- 3. Versão mais velha não sobrescreve a mais nova (a linha é ignorada e não volta no RETURNING).
create or replace function public.registros_antes_de_gravar()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  agora timestamptz := date_trunc('milliseconds', now());
begin
  new.recebido_em := now();
  if new.atualizado_em > agora + interval '5 minutes' then
    new.atualizado_em := agora;
  end if;
  if tg_op = 'UPDATE' and new.atualizado_em < old.atualizado_em then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists registros_antes_de_gravar on public.registros;
create trigger registros_antes_de_gravar
  before insert or update on public.registros
  for each row execute function public.registros_antes_de_gravar();

revoke all on function public.registros_antes_de_gravar() from public, anon, authenticated;

-- RLS: FORCE vale também para o dono da tabela.
alter table public.registros enable row level security;
alter table public.registros force row level security;

drop policy if exists registros_ler on public.registros;
create policy registros_ler on public.registros
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists registros_inserir on public.registros;
create policy registros_inserir on public.registros
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists registros_atualizar on public.registros;
create policy registros_atualizar on public.registros
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists registros_apagar on public.registros;
create policy registros_apagar on public.registros
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.registros from public, anon, authenticated;
grant select, insert, update, delete on table public.registros to authenticated;

-- Cota por usuário: public.uso guarda quantas linhas e quantos bytes (dados::text) cada pessoa ocupa em public.registros.
-- Quem escreve é só o gatilho registros_cota (SECURITY DEFINER, search_path vazio). A pessoa lê a própria linha e mais nada:
-- não há política nem privilégio de escrita para authenticated, e anon não tem acesso.
-- RLS só ENABLE (sem FORCE) de propósito: a função definer roda como dono da tabela e precisa escrever; sem política de escrita e sem
-- privilégio de escrita, nenhum outro papel consegue. teste-rls.sql prova isso.
create table if not exists public.uso (
  user_id uuid   primary key references auth.users (id) on delete cascade,
  linhas  bigint not null default 0,
  bytes   bigint not null default 0
);

alter table public.uso enable row level security;

drop policy if exists uso_ler on public.uso;
create policy uso_ler on public.uso
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.uso from public, anon, authenticated;
grant select on table public.uso to authenticated;

-- Tetos: 20 mil registros ou 50 MB por pessoa. Passou, a gravação falha com errcode 23514 e a mensagem começa com 'cota_excedida'
-- (o app reconhece e mostra o aviso). Só é recusado o que AUMENTA o uso acima do teto: quem está no limite ainda pode encolher e apagar.
-- AFTER: a gravação que o gatilho de datas ignorou (versão mais velha) não conta. A linha de uso trava a pessoa, então duas gravações
-- ao mesmo tempo não furam o teto.
create or replace function public.registros_cota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_linhas constant bigint := 20000;
  max_bytes  constant bigint := 50 * 1024 * 1024;
  dl bigint;
  db bigint;
  l  bigint;
  b  bigint;
begin
  -- Troca de dono da linha (service_role): sai de um, entra no outro.
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    update public.uso set linhas = greatest(linhas - 1, 0), bytes = greatest(bytes - octet_length(old.dados::text), 0) where user_id = old.user_id;
    insert into public.uso as u (user_id, linhas, bytes) values (new.user_id, 1, octet_length(new.dados::text))
      on conflict (user_id) do update set linhas = u.linhas + 1, bytes = u.bytes + excluded.bytes;
    return null;
  end if;

  if tg_op = 'DELETE' then
    -- Sem insert: no cascade de auth.users a linha de uso e o usuário podem já ter sumido.
    update public.uso set linhas = greatest(linhas - 1, 0), bytes = greatest(bytes - octet_length(old.dados::text), 0) where user_id = old.user_id;
    return null;
  end if;

  if tg_op = 'INSERT' then
    dl := 1;
    db := octet_length(new.dados::text);
  else
    dl := 0;
    db := octet_length(new.dados::text) - octet_length(old.dados::text);
  end if;

  insert into public.uso as u (user_id, linhas, bytes) values (new.user_id, dl, greatest(db, 0))
    on conflict (user_id) do update
      set linhas = greatest(u.linhas + dl, 0), bytes = greatest(u.bytes + db, 0)
    returning u.linhas, u.bytes into l, b;

  if (dl > 0 or db > 0) and (l > max_linhas or b > max_bytes) then
    raise exception 'cota_excedida: o limite de % registros ou % MB por conta foi atingido', max_linhas, max_bytes / 1024 / 1024
      using errcode = '23514';
  end if;
  return null;
end;
$$;

revoke all on function public.registros_cota() from public, anon, authenticated;

drop trigger if exists registros_cota on public.registros;
create trigger registros_cota
  after insert or update or delete on public.registros
  for each row execute function public.registros_cota();

-- Recalcula o uso a partir das linhas que já existem (instalação antiga, ou correção de desvio). Idempotente: pode rodar de novo.
-- O lock segura gravações até o fim do bloco, para nenhuma ficar de fora da conta.
do $$
begin
  lock table public.registros in share row exclusive mode;
  delete from public.uso u where not exists (select 1 from public.registros r where r.user_id = u.user_id);
  insert into public.uso (user_id, linhas, bytes)
    select user_id, count(*), coalesce(sum(octet_length(dados::text)), 0) from public.registros group by user_id
  on conflict (user_id) do update set linhas = excluded.linhas, bytes = excluded.bytes;
end;
$$;

-- Exclusão da própria conta. SECURITY DEFINER porque só o dono do banco apaga em auth.users;
-- search_path vazio e nomes completos para ninguém trocar o que a função enxerga.
-- Apaga só a linha de quem chama; registros somem por on delete cascade.
create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  quem uuid := auth.uid();
begin
  if quem is null then
    raise exception 'sessão obrigatória' using errcode = '42501';
  end if;
  delete from auth.users where id = quem;
end;
$$;

revoke all on function public.excluir_minha_conta() from public, anon, authenticated;
grant execute on function public.excluir_minha_conta() to authenticated;

-- Sem realtime: o app puxa ao ganhar foco, ao voltar a rede e a cada poucos minutos.
