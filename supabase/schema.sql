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
  check (tipo in ('item', 'projeto', 'janela', 'categorias', 'prefs', 'painel', 'perfil', 'vaultmeta', 'vault'));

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

-- Cota por usuário: public.uso guarda quantas linhas ativas (apagado = false), quantas lápides (apagado = true) e quantos bytes
-- (dados::text) cada pessoa ocupa em public.registros. Lápides contam à parte: exclusões antigas não tomam a vaga dos registros vivos.
-- Quem escreve é só o gatilho registros_cota (SECURITY DEFINER, search_path vazio). A pessoa lê a própria linha e mais nada:
-- não há política nem privilégio de escrita para authenticated, e anon não tem acesso.
-- RLS só ENABLE (sem FORCE) de propósito: a função definer roda como dono da tabela e precisa escrever; sem política de escrita e sem
-- privilégio de escrita, nenhum outro papel consegue. teste-rls.sql prova isso.
create table if not exists public.uso (
  user_id uuid   primary key references auth.users (id) on delete cascade,
  linhas  bigint not null default 0,   -- registros ativos (apagado = false)
  bytes   bigint not null default 0
);

-- Instalação antiga: a coluna nasce zerada e o recálculo mais abaixo preenche os valores certos.
alter table public.uso add column if not exists lapides bigint not null default 0;  -- lápides (apagado = true)

alter table public.uso enable row level security;

drop policy if exists uso_ler on public.uso;
create policy uso_ler on public.uso
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.uso from public, anon, authenticated;
grant select on table public.uso to authenticated;

-- Tetos por pessoa: 20 mil registros ativos, 200 mil lápides e 50 MB. As lápides têm teto próprio (e bem maior) porque cada exclusão
-- deixa uma, para sempre: contá-las junto dos ativos bloquearia uma conta antiga, e sem teto o banco ficaria aberto a abuso.
-- Passou de qualquer um, a gravação falha com errcode 23514 e a mensagem começa com 'cota_excedida' (o app reconhece e mostra o aviso).
-- Só é recusado o que AUMENTA aquele uso acima do teto dele: quem está no limite ainda pode encolher, apagar e trocar ativo por lápide.
-- AFTER: a gravação que o gatilho de datas ignorou (versão mais velha) não conta. A linha de uso trava a pessoa, então duas gravações
-- ao mesmo tempo não furam o teto.
create or replace function public.registros_cota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_linhas  constant bigint := 20000;
  max_lapides constant bigint := 200000;
  max_bytes   constant bigint := 50 * 1024 * 1024;
  -- o que a linha antiga (ol, ot, ob) e a nova (nl, nt, nb) ocupam: ativa ou lápide, e bytes
  ol bigint := 0; ot bigint := 0; ob bigint := 0;
  nl bigint := 0; nt bigint := 0; nb bigint := 0;
  dl bigint;
  dt bigint;
  db bigint;
  l  bigint;
  t  bigint;
  b  bigint;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    ol := case when old.apagado then 0 else 1 end;
    ot := 1 - ol;
    ob := octet_length(old.dados::text);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    nl := case when new.apagado then 0 else 1 end;
    nt := 1 - nl;
    nb := octet_length(new.dados::text);
  end if;

  -- Troca de dono da linha (service_role): sai de um, entra no outro.
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then
    update public.uso set linhas = greatest(linhas - ol, 0), lapides = greatest(lapides - ot, 0), bytes = greatest(bytes - ob, 0)
      where user_id = old.user_id;
    insert into public.uso as u (user_id, linhas, lapides, bytes) values (new.user_id, nl, nt, nb)
      on conflict (user_id) do update set linhas = u.linhas + excluded.linhas, lapides = u.lapides + excluded.lapides, bytes = u.bytes + excluded.bytes;
    return null;
  end if;

  if tg_op = 'DELETE' then
    -- Sem insert: no cascade de auth.users a linha de uso e o usuário podem já ter sumido.
    update public.uso set linhas = greatest(linhas - ol, 0), lapides = greatest(lapides - ot, 0), bytes = greatest(bytes - ob, 0)
      where user_id = old.user_id;
    return null;
  end if;

  dl := nl - ol;
  dt := nt - ot;
  db := nb - ob;

  insert into public.uso as u (user_id, linhas, lapides, bytes) values (new.user_id, greatest(dl, 0), greatest(dt, 0), greatest(db, 0))
    on conflict (user_id) do update
      set linhas = greatest(u.linhas + dl, 0), lapides = greatest(u.lapides + dt, 0), bytes = greatest(u.bytes + db, 0)
    returning u.linhas, u.lapides, u.bytes into l, t, b;

  if (dl > 0 and l > max_linhas) or (dt > 0 and t > max_lapides) or (db > 0 and b > max_bytes) then
    raise exception 'cota_excedida: o limite de % registros, % apagados ou % MB por conta foi atingido', max_linhas, max_lapides, max_bytes / 1024 / 1024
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

-- Recalcula o uso a partir das linhas que já existem (instalação antiga, ou correção de desvio): ativos, lápides e bytes de cada pessoa.
-- Idempotente: pode rodar de novo, sempre chega aos mesmos números. O lock segura gravações até o fim da função, para nenhuma ficar
-- de fora da conta. Roda por aqui mesmo, e na mão: select public.recalcular_uso(); (só o dono do banco executa; teste-rls.sql chama).
create or replace function public.recalcular_uso()
returns void
language plpgsql
set search_path = ''
as $$
begin
  lock table public.registros in share row exclusive mode;
  delete from public.uso u where not exists (select 1 from public.registros r where r.user_id = u.user_id);
  insert into public.uso (user_id, linhas, lapides, bytes)
    select user_id, count(*) filter (where not apagado), count(*) filter (where apagado), coalesce(sum(octet_length(dados::text)), 0)
      from public.registros group by user_id
  on conflict (user_id) do update set linhas = excluded.linhas, lapides = excluded.lapides, bytes = excluded.bytes;
end;
$$;

revoke all on function public.recalcular_uso() from public, anon, authenticated;

select public.recalcular_uso();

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

-- ---------- Código do iPhone (widget do Scriptable e atalho do Atalhos) ----------
-- Um código pessoal, separado da sessão de login, que só faz duas coisas: ler as próximas tarefas e acrescentar uma tarefa. Revogável a qualquer momento.
-- Nada disto usa pgcrypto: gen_random_uuid() e sha256() são do próprio Postgres (pg_catalog, versão 13 ou mais). Os dois dependem do dono do banco
-- ignorar a RLS forçada de public.registros (papel postgres do Supabase tem BYPASSRLS): é o mesmo que public.recalcular_uso() já exige.
-- public.tokens_widget: uma linha por pessoa, só o hash (sha256) do código. O código em si nunca é gravado.
-- RLS ligada e forçada, nenhuma política e nenhum privilégio: só as funções abaixo (SECURITY DEFINER, search_path vazio) a tocam.
create table if not exists public.tokens_widget (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  hash         bytea       not null unique,                  -- sha256 do código; o código não é guardado
  criado_em    timestamptz not null default now(),
  usado_em     timestamptz,                                  -- última leitura ou adição feita com o código
  leitura_usos int         not null default 0,               -- quantas leituras (só para a pessoa ver se o código está em uso)
  adicoes      timestamptz[] not null default '{}'           -- horários das últimas adições (no máximo 60): base do limite por hora
);

alter table public.tokens_widget add column if not exists adicoes timestamptz[] not null default '{}';

alter table public.tokens_widget drop constraint if exists tokens_widget_hash_tamanho;
alter table public.tokens_widget add constraint tokens_widget_hash_tamanho check (octet_length(hash) = 32);

alter table public.tokens_widget enable row level security;
alter table public.tokens_widget force row level security;

revoke all on table public.tokens_widget from public, anon, authenticated;

-- Gera um código novo e o devolve UMA vez. Troca o anterior (que deixa de valer) e mantém o contador de adições, para gerar de novo
-- não zerar o limite por hora. Formato: 'ow_' + 64 hexadecimais de dois gen_random_uuid() (gerador criptográfico do servidor).
-- Entropia: um UUID v4 tem 122 bits aleatórios (6 são fixos), então o código tem 244 bits. Adivinhar é inviável.
create or replace function public.widget_gerar_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  quem  uuid := auth.uid();
  token text;
begin
  if quem is null then
    raise exception 'sessao_obrigatoria' using errcode = '42501';
  end if;
  token := 'ow_' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', '');
  insert into public.tokens_widget as t (user_id, hash)
    values (quem, pg_catalog.sha256(pg_catalog.convert_to(token, 'UTF8')))
  on conflict (user_id) do update
    set hash = excluded.hash, criado_em = pg_catalog.now(), usado_em = null, leitura_usos = 0;
  return token;
end;
$$;

-- Apaga o código da pessoa que chama. Sem código, não faz nada.
create or replace function public.widget_revogar_token()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  quem uuid := auth.uid();
begin
  if quem is null then
    raise exception 'sessao_obrigatoria' using errcode = '42501';
  end if;
  delete from public.tokens_widget where user_id = quem;
end;
$$;

-- Sempre uma linha: tem = false e datas nulas quando não há código. Nunca devolve o hash.
create or replace function public.widget_tem_token()
returns table (tem boolean, criado_em timestamptz, usado_em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select (t.user_id is not null), t.criado_em, t.usado_em
    from (select 1) x
    left join public.tokens_widget t on t.user_id = auth.uid();
$$;

-- Leitura do widget. Erro único e sem detalhe para código ausente, malformado, errado ou revogado ('token_invalido', 28000 = HTTP 403).
-- p_hoje: o "hoje" do aparelho (fuso do iPhone); tem de estar a até 2 dias da data do servidor (UTC), senão 'data_invalida'. Sem p_hoje, vale a do servidor.
-- Devolve só: hoje (tarefas de hoje), atrasadas (data antes de hoje) e até 8 tarefas atrasadas ou com data de hoje até hoje + 7 dias, com titulo, data e
-- prioridade. Ativa = tipo item, não apagado (lápide), sem excluidoEm e sem feito. Notas, valores e o resto do registro nunca saem.
create or replace function public.widget_resumo(p_token text, p_hoje date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid;
  v_srv     date := (pg_catalog.now() at time zone 'UTC')::date;
  v_hoje    date;
  v_hoje_t  text;
  v_limite  text;
  v_res     jsonb;
begin
  if p_token is not null and pg_catalog.char_length(p_token) between 8 and 200 then
    select t.user_id into v_user from public.tokens_widget t
      where t.hash = pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.btrim(p_token, E' \t\r\n'), 'UTF8'));
  end if;
  if v_user is null then
    raise exception 'token_invalido' using errcode = '28000';
  end if;

  v_hoje := coalesce(p_hoje, v_srv);
  if v_hoje < v_srv - 2 or v_hoje > v_srv + 2 then
    raise exception 'data_invalida' using errcode = '22023';
  end if;
  v_hoje_t := pg_catalog.to_char(v_hoje, 'YYYY-MM-DD');
  v_limite := pg_catalog.to_char(v_hoje + 7, 'YYYY-MM-DD');

  -- Datas ISO se comparam como texto; assim uma data estragada no registro (30 de fevereiro) nunca derruba a função.
  select pg_catalog.jsonb_build_object(
           'hoje',      pg_catalog.count(*) filter (where a.data = v_hoje_t),
           'atrasadas', pg_catalog.count(*) filter (where a.data < v_hoje_t),
           'tarefas',   '[]'::jsonb)
    into v_res
    from (
      select pg_catalog.left(r.dados ->> 'data', 10) as data
        from public.registros r
       where r.user_id = v_user and r.tipo = 'item' and not r.apagado
         and coalesce(r.dados ->> 'excluidoEm', '') = ''
         and r.dados -> 'feito' is distinct from 'true'::jsonb
         and pg_catalog.left(coalesce(r.dados ->> 'data', ''), 10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    ) a;

  select v_res || pg_catalog.jsonb_build_object('tarefas', coalesce(pg_catalog.jsonb_agg(
           pg_catalog.jsonb_build_object('titulo', x.titulo, 'data', x.data, 'prioridade', x.prioridade) order by x.data, x.peso, x.titulo), '[]'::jsonb))
    into v_res
    from (
      select pg_catalog.left(coalesce(r.dados ->> 'titulo', ''), 300) as titulo, pg_catalog.left(r.dados ->> 'data', 10) as data,
             case r.dados ->> 'prioridade' when 'alta' then 'alta' when 'media' then 'media' when 'baixa' then 'baixa' else 'nenhuma' end as prioridade,
             case r.dados ->> 'prioridade' when 'alta' then 0 when 'media' then 1 when 'baixa' then 2 else 3 end as peso
        from public.registros r
       where r.user_id = v_user and r.tipo = 'item' and not r.apagado
         and coalesce(r.dados ->> 'excluidoEm', '') = ''
         and r.dados -> 'feito' is distinct from 'true'::jsonb
         and pg_catalog.left(coalesce(r.dados ->> 'data', ''), 10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
         and pg_catalog.left(r.dados ->> 'data', 10) <= v_limite
       order by 2, 4, 1
       limit 8
    ) x;

  update public.tokens_widget
     set usado_em = pg_catalog.now(), leitura_usos = least(leitura_usos + 1, 2000000000)
   where user_id = v_user;
  return v_res;
end;
$$;

-- Acrescenta uma tarefa na janela 'tarefas' da conta dona do código. Título: sem espaços nas pontas, 1 a 300 caracteres, sem caracteres de controle
-- ('titulo_invalido'). Data opcional entre 2000 e 2100 ('data_invalida'). No máximo 60 adições por hora por pessoa (janela deslizante), depois erro
-- 'limite_por_hora' com SQLSTATE PT429 (HTTP 429). A gravação passa pelos gatilhos de public.registros, então a cota da conta vale ('cota_excedida').
-- O código é comparado só pelo hash e nunca é gravado nem aparece em mensagem de erro.
create or replace function public.widget_adicionar(p_token text, p_titulo text, p_data date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid;
  v_adic   timestamptz[];
  v_titulo text;
  v_id     text;
  v_agora  text := pg_catalog.to_char(pg_catalog.now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_ordem  numeric;
  v_ordem_lista numeric;
  v_dados  jsonb;
begin
  if p_token is not null and pg_catalog.char_length(p_token) between 8 and 200 then
    select t.user_id, t.adicoes into v_user, v_adic from public.tokens_widget t
      where t.hash = pg_catalog.sha256(pg_catalog.convert_to(pg_catalog.btrim(p_token, E' \t\r\n'), 'UTF8'))
      for update;
  end if;
  if v_user is null then
    raise exception 'token_invalido' using errcode = '28000';
  end if;

  v_titulo := pg_catalog.btrim(coalesce(p_titulo, ''), E' \t\r\n');
  if pg_catalog.char_length(v_titulo) not between 1 and 300 or v_titulo ~ '[\x01-\x1f\x7f\u0080-\u009f]' or pg_catalog.strpos(v_titulo, pg_catalog.chr(8232)) > 0 or pg_catalog.strpos(v_titulo, pg_catalog.chr(8233)) > 0 then
    raise exception 'titulo_invalido' using errcode = '22023';
  end if;
  if p_data is not null and (p_data < date '2000-01-01' or p_data > date '2100-12-31') then
    raise exception 'data_invalida' using errcode = '22023';
  end if;

  select coalesce(pg_catalog.array_agg(h), '{}'::timestamptz[]) into v_adic
    from pg_catalog.unnest(v_adic) as h where h > pg_catalog.now() - interval '1 hour';
  if pg_catalog.cardinality(v_adic) >= 60 then
    raise exception 'limite_por_hora: no máximo 60 tarefas por hora' using errcode = 'PT429';
  end if;

  -- Fim da fila, como App.itens.criar: ordem na coluna 'a-fazer' do kanban e ordemLista no grupo "Sem data".
  select greatest(coalesce(pg_catalog.max(case when r.dados ->> 'coluna' = 'a-fazer' and pg_catalog.jsonb_typeof(r.dados -> 'ordem') = 'number'
                                                then least((r.dados ->> 'ordem')::numeric, 1000000000) end), 0), 0) + 1,
         greatest(coalesce(pg_catalog.max(case when pg_catalog.jsonb_typeof(r.dados -> 'ordemLista') = 'number'
                                                then least((r.dados ->> 'ordemLista')::numeric, 1000000000) end), 0), 0) + 1
    into v_ordem, v_ordem_lista
    from public.registros r
   where r.user_id = v_user and r.tipo = 'item' and not r.apagado and r.dados ->> 'janelaId' = 'tarefas';

  -- 'tw' + 24 hexadecimais: passa na validação de ids do app (core.js, ID_OK) e marca a origem.
  v_id := 'tw' || pg_catalog.left(pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''), 24);
  v_dados := pg_catalog.jsonb_build_object(
    'id', v_id, 'janelaId', 'tarefas', 'titulo', v_titulo, 'notas', '', 'categoria', '', 'subcategoria', '',
    'data', case when p_data is null then null else pg_catalog.to_char(p_data, 'YYYY-MM-DD') end,
    'prioridade', 'nenhuma', 'valorMin', null::numeric, 'valorMax', null::numeric, 'valorPago', null::numeric, 'pago', false,
    'feito', false, 'coluna', 'a-fazer', 'ordem', v_ordem, 'ordemLista', v_ordem_lista, 'projetoId', null::text,
    'recorrencia', null::text, 'lembrete', null::text, 'subtarefas', '[]'::jsonb,
    'criadoEm', v_agora, 'atualizadoEm', v_agora, 'excluidoEm', null::text);

  insert into public.registros (user_id, tipo, id, dados, atualizado_em, apagado)
    values (v_user, 'item', v_id, v_dados, pg_catalog.now(), false);

  update public.tokens_widget set adicoes = v_adic || pg_catalog.now(), usado_em = pg_catalog.now() where user_id = v_user;
  return pg_catalog.jsonb_build_object('ok', true, 'titulo', v_titulo, 'data', v_dados -> 'data');
end;
$$;

revoke all on function public.widget_gerar_token() from public, anon, authenticated;
revoke all on function public.widget_revogar_token() from public, anon, authenticated;
revoke all on function public.widget_tem_token() from public, anon, authenticated;
revoke all on function public.widget_resumo(text, date) from public, anon, authenticated;
revoke all on function public.widget_adicionar(text, text, date) from public, anon, authenticated;

grant execute on function public.widget_gerar_token() to authenticated;
grant execute on function public.widget_revogar_token() to authenticated;
grant execute on function public.widget_tem_token() to authenticated;
grant execute on function public.widget_resumo(text, date) to anon, authenticated;
grant execute on function public.widget_adicionar(text, text, date) to anon, authenticated;

-- Sem realtime: o app puxa ao ganhar foco, ao voltar a rede e a cada poucos minutos.
