-- Organizador: prova do isolamento entre contas. Cole no SQL Editor do Supabase depois de schema.sql.
-- Sucesso = termina sem erro. Qualquer falha para aqui com uma mensagem 'FALHA: ...'.
-- Cria dois usuários falsos dentro de uma transação e desfaz tudo no fim: nada fica no banco, mesmo em caso de erro.

begin;

do $$
declare
  a uuid := '00000000-0000-4000-8000-00000000000a';
  b uuid := '00000000-0000-4000-8000-00000000000b';
  claims_a text := json_build_object('sub', a, 'role', 'authenticated')::text;
  claims_b text := json_build_object('sub', b, 'role', 'authenticated')::text;
  n int;
  l bigint;
  bts bigint;
  bts2 bigint;
  lap bigint;
  lap2 bigint;
  t timestamptz;
  txt text;
begin
  -- ---------- Estrutura ----------
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relname = 'registros' and c.relrowsecurity and c.relforcerowsecurity;
  if n <> 1 then raise exception 'FALHA: RLS não está ativa e forçada em public.registros'; end if;

  select count(*) into n from pg_policies
    where schemaname = 'public' and tablename = 'registros' and roles = '{authenticated}';
  if n <> 4 then raise exception 'FALHA: esperava 4 políticas só para authenticated, achei %', n; end if;

  select count(*) into n from pg_policies
    where schemaname = 'public' and tablename = 'registros' and roles <> '{authenticated}';
  if n <> 0 then raise exception 'FALHA: há % política(s) para outros papéis', n; end if;

  if has_table_privilege('anon', 'public.registros', 'select,insert,update,delete,truncate') then
    raise exception 'FALHA: anon tem privilégio em public.registros';
  end if;
  if has_table_privilege('authenticated', 'public.registros', 'truncate') then
    raise exception 'FALHA: authenticated pode dar truncate em public.registros';
  end if;
  if has_function_privilege('anon', 'public.excluir_minha_conta()', 'execute') then
    raise exception 'FALHA: anon pode chamar excluir_minha_conta';
  end if;

  -- ---------- Estrutura da cota (public.uso e gatilho registros_cota) ----------
  select count(*) into n from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relname = 'uso' and c.relrowsecurity;
  if n <> 1 then raise exception 'FALHA: RLS não está ativa em public.uso'; end if;

  select count(*) into n from pg_policies where schemaname = 'public' and tablename = 'uso';
  if n <> 1 then raise exception 'FALHA: esperava 1 política em public.uso, achei %', n; end if;
  select count(*) into n from pg_policies
    where schemaname = 'public' and tablename = 'uso' and roles = '{authenticated}' and cmd = 'SELECT';
  if n <> 1 then raise exception 'FALHA: a única política de public.uso devia ser SELECT para authenticated'; end if;

  if has_table_privilege('anon', 'public.uso', 'select,insert,update,delete,truncate') then
    raise exception 'FALHA: anon tem privilégio em public.uso';
  end if;
  if has_table_privilege('authenticated', 'public.uso', 'insert,update,delete,truncate') then
    raise exception 'FALHA: authenticated pode escrever em public.uso';
  end if;
  if not has_table_privilege('authenticated', 'public.uso', 'select') then
    raise exception 'FALHA: authenticated não pode ler a própria linha de public.uso';
  end if;

  select count(*) into n from information_schema.columns
    where table_schema = 'public' and table_name = 'uso' and column_name in ('linhas', 'lapides', 'bytes');
  if n <> 3 then raise exception 'FALHA: public.uso precisa das colunas linhas, lapides e bytes (achei %)', n; end if;
  if has_function_privilege('anon', 'public.recalcular_uso()', 'execute')
     or has_function_privilege('authenticated', 'public.recalcular_uso()', 'execute') then
    raise exception 'FALHA: anon ou authenticated pode executar recalcular_uso';
  end if;

  select count(*) into n from pg_trigger
    where tgrelid = 'public.registros'::regclass and tgname = 'registros_cota' and not tgisinternal;
  if n <> 1 then raise exception 'FALHA: gatilho registros_cota ausente em public.registros'; end if;

  select count(*) into n from pg_proc p
    where p.oid = 'public.registros_cota()'::regprocedure and p.prosecdef
      and exists (select 1 from unnest(p.proconfig) c where c ~ '^search_path=(""|)$');
  if n <> 1 then raise exception 'FALHA: registros_cota precisa ser SECURITY DEFINER com search_path vazio'; end if;
  if has_function_privilege('anon', 'public.registros_cota()', 'execute')
     or has_function_privilege('authenticated', 'public.registros_cota()', 'execute') then
    raise exception 'FALHA: anon ou authenticated pode executar registros_cota';
  end if;

  -- ---------- Usuários falsos ----------
  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'teste-rls-a@exemplo.invalid'),
    (b, 'authenticated', 'authenticated', 'teste-rls-b@exemplo.invalid');

  -- ---------- A grava e lê o que é dela ----------
  perform set_config('request.jwt.claims', claims_a, true);
  set local role authenticated;

  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('item', 'r1', '{"titulo":"de A"}', now()),
    ('item', 'r2', '{"titulo":"de A"}', now());
  select count(*) into n from public.registros;
  if n <> 2 then raise exception 'FALHA: A devia ver 2 linhas, viu %', n; end if;
  select count(*) into n from public.registros where user_id = a;
  if n <> 2 then raise exception 'FALHA: user_id de A não foi preenchido por padrão'; end if;

  -- ---------- B não alcança nada de A ----------
  perform set_config('request.jwt.claims', claims_b, true);

  select count(*) into n from public.registros;
  if n <> 0 then raise exception 'FALHA: B leu % linha(s) de A', n; end if;
  select count(*) into n from public.registros where user_id = a;
  if n <> 0 then raise exception 'FALHA: B leu linhas de A filtrando por user_id'; end if;

  update public.registros set dados = '{"titulo":"de B"}' where user_id = a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: B alterou % linha(s) de A', n; end if;

  delete from public.registros where user_id = a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: B apagou % linha(s) de A', n; end if;

  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (a, 'item', 'r3', '{}', now());
    raise exception 'FALHA: B inseriu linha com o user_id de A';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (a, 'item', 'r1', '{"titulo":"de B"}', now() + interval '1 minute')
      on conflict (user_id, tipo, id) do update set dados = excluded.dados, atualizado_em = excluded.atualizado_em;
    raise exception 'FALHA: B sobrescreveu linha de A por upsert';
  exception when insufficient_privilege then null;
  end;

  -- Mesmo tipo e id em outra conta é outra linha.
  insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'r1', '{"titulo":"de B"}', now());

  begin
    update public.registros set user_id = a where id = 'r1';
    raise exception 'FALHA: B transferiu a própria linha para A';
  exception when insufficient_privilege or unique_violation then null;
  end;

  begin
    insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'r4', '{}', now());
    update public.registros set user_id = a where id = 'r4';
    raise exception 'FALHA: B transferiu a própria linha para A';
  exception when insufficient_privilege then null;
  end;

  -- ---------- Autenticado sem identidade não vê nem grava ----------
  perform set_config('request.jwt.claims', '', true);
  select count(*) into n from public.registros;
  if n <> 0 then raise exception 'FALHA: sem identidade, leu % linha(s)', n; end if;
  begin
    insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'r5', '{}', now());
    raise exception 'FALHA: sem identidade, conseguiu inserir';
  exception when insufficient_privilege or not_null_violation then null;
  end;

  -- ---------- anon não tem acesso, nem fingindo ser A ----------
  perform set_config('request.jwt.claims', claims_a, true);
  set local role anon;

  begin
    select count(*) into n from public.registros;
    raise exception 'FALHA: anon consultou public.registros (% linhas)', n;
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (a, 'item', 'r6', '{}', now());
    raise exception 'FALHA: anon inseriu';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.registros set dados = '{}' where user_id = a;
    raise exception 'FALHA: anon executou update';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.registros where user_id = a;
    raise exception 'FALHA: anon executou delete';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.excluir_minha_conta();
    raise exception 'FALHA: anon chamou excluir_minha_conta';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.uso;
    raise exception 'FALHA: anon consultou public.uso (% linhas)', n;
  exception when insufficient_privilege then null;
  end;

  -- ---------- A segue intacta ----------
  perform set_config('request.jwt.claims', claims_a, true);
  set local role authenticated;

  select count(*) into n from public.registros where dados ->> 'titulo' = 'de A';
  if n <> 2 then raise exception 'FALHA: as linhas de A mudaram; restam % intactas', n; end if;

  -- ---------- Regras do gatilho e limites ----------
  update public.registros set dados = '{"titulo":"velho"}', atualizado_em = now() - interval '1 day' where id = 'r2';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: versão mais velha sobrescreveu a mais nova'; end if;

  insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'r7', '{}', now() + interval '10 years');
  select atualizado_em into t from public.registros where id = 'r7';
  if t > now() + interval '5 minutes' then raise exception 'FALHA: data no futuro não foi corrigida: %', t; end if;

  begin
    txt := repeat('x', 300000);
    insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'r8', jsonb_build_object('notas', txt), now());
    raise exception 'FALHA: aceitou registro maior que o limite';
  exception when check_violation then null;
  end;
  begin
    insert into public.registros (tipo, id, dados, atualizado_em) values ('outro', 'r9', '{}', now());
    raise exception 'FALHA: aceitou tipo fora da lista';
  exception when check_violation then null;
  end;
  begin
    insert into public.registros (tipo, id, dados, atualizado_em, apagado) values ('item', 'r10', '{"titulo":"x"}', now(), true);
    raise exception 'FALHA: aceitou lápide com dados';
  exception when check_violation then null;
  end;

  -- ---------- Cota: uso confere com as linhas, ninguém edita uso, teto de linhas ----------
  select count(*) into n from public.uso;
  if n <> 1 then raise exception 'FALHA: A devia ver só a própria linha de uso, viu %', n; end if;
  select count(*) filter (where not apagado), count(*) filter (where apagado), coalesce(sum(octet_length(dados::text)), 0)
    into n, lap2, bts2 from public.registros;
  select linhas, lapides, bytes into l, lap, bts from public.uso;
  if l <> n or lap <> lap2 or bts <> bts2 then
    raise exception 'FALHA: uso de A (% ativos, % lápides, % bytes) não bate com as linhas reais (% ativos, % lápides, % bytes)', l, lap, bts, n, lap2, bts2;
  end if;

  begin
    update public.uso set linhas = 0, bytes = 0;
    raise exception 'FALHA: A alterou a própria linha de uso';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.uso;
    raise exception 'FALHA: A apagou a própria linha de uso';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.uso (user_id, linhas, bytes) values (a, 0, 0);
    raise exception 'FALHA: A inseriu em public.uso';
  exception when insufficient_privilege then null;
  end;
  select linhas into l from public.uso;
  if l <> n then raise exception 'FALHA: a tentativa de editar uso mudou o contador (%)', l; end if;

  -- Enche A até o teto de 20000 linhas: tudo cabe; a linha 20001 é recusada com a mensagem da cota.
  insert into public.registros (tipo, id, dados, atualizado_em)
    select 'item', 'q' || g, '{}'::jsonb, now() from generate_series(1, 20000 - n) g;
  select linhas into l from public.uso;
  if l <> 20000 then raise exception 'FALHA: depois de encher, uso.linhas devia ser 20000, é %', l; end if;
  begin
    insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'estouro', '{}', now());
    raise exception 'FALHA: aceitou a linha 20001';
  exception when check_violation then
    get stacked diagnostics txt = message_text;
    if txt not like 'cota_excedida%' then raise exception 'FALHA: erro inesperado ao passar de 20000 linhas: %', txt; end if;
  end;
  select linhas into l from public.uso;
  if l <> 20000 then raise exception 'FALHA: a linha recusada mudou o contador (%)', l; end if;
  -- No teto, editar uma linha que já existe continua valendo, e apagar libera uma vaga.
  update public.registros set dados = '{"titulo":"editado no teto"}' where id = 'q1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: não conseguiu editar linha existente no teto de linhas'; end if;
  delete from public.registros where id = 'q2';
  insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'depois-de-apagar', '{}', now());
  select linhas into l from public.uso;
  if l <> 20000 then raise exception 'FALHA: depois de apagar e inserir, uso.linhas devia ser 20000, é %', l; end if;

  -- ---------- Lápides: contam à parte e não tomam a vaga dos registros ativos ----------
  select lapides into lap from public.uso;
  if lap <> 0 then raise exception 'FALHA: A ainda não tem lápide, mas uso.lapides é %', lap; end if;
  -- Exclusão que sobe para a nuvem: o registro ativo vira lápide, sai da conta de ativos e entra na de lápides.
  update public.registros set dados = '{}', apagado = true where id = 'q3';
  select linhas, lapides into l, lap from public.uso;
  if l <> 19999 or lap <> 1 then raise exception 'FALHA: ao virar lápide, uso devia ser 19999 ativos e 1 lápide, é % e %', l, lap; end if;
  -- Com os 20000 ativos de novo, lápides novas entram: não disputam a vaga dos ativos.
  insert into public.registros (tipo, id, dados, atualizado_em) values ('item', 'depois-da-lapide', '{}', now());
  insert into public.registros (tipo, id, dados, atualizado_em, apagado)
    select 'item', 'lap' || g, '{}'::jsonb, now(), true from generate_series(1, 100) g;
  select linhas, lapides into l, lap from public.uso;
  if l <> 20000 or lap <> 101 then raise exception 'FALHA: com 20000 ativos e 100 lápides novas, uso devia ser 20000 e 101, é % e %', l, lap; end if;
  -- Reviver uma lápide com 20000 ativos passa do teto de ativos e é recusado.
  begin
    update public.registros set dados = '{"titulo":"de volta"}', apagado = false where id = 'q3';
    raise exception 'FALHA: aceitou reviver lápide acima do teto de ativos';
  exception when check_violation then
    get stacked diagnostics txt = message_text;
    if txt not like 'cota_excedida%' then raise exception 'FALHA: erro inesperado ao reviver lápide no teto: %', txt; end if;
  end;
  select linhas, lapides into l, lap from public.uso;
  if l <> 20000 or lap <> 101 then raise exception 'FALHA: a lápide que não reviveu mudou os contadores (% ativos, % lápides)', l, lap; end if;

  -- O recálculo (schema.sql) chega aos mesmos números, mesmo partindo de um contador estragado, e rodar de novo não muda nada.
  select count(*) filter (where not apagado), count(*) filter (where apagado), coalesce(sum(octet_length(dados::text)), 0)
    into n, lap2, bts2 from public.registros;
  reset role;
  update public.uso set linhas = 1, lapides = 1, bytes = 1 where user_id = a;
  perform public.recalcular_uso();
  perform public.recalcular_uso();
  select linhas, lapides, bytes into l, lap, bts from public.uso where user_id = a;
  if l <> n or lap <> lap2 or bts <> bts2 then
    raise exception 'FALHA: recalcular_uso deu % ativos, % lápides, % bytes; o certo é %, % e %', l, lap, bts, n, lap2, bts2;
  end if;

  -- Teto de 200000 lápides, forçado aqui como administrador (criar 200 mil linhas seria lento).
  update public.uso set lapides = 200000 where user_id = a;
  set local role authenticated;
  perform set_config('request.jwt.claims', claims_a, true);
  begin
    insert into public.registros (tipo, id, dados, atualizado_em, apagado) values ('item', 'lap-estouro', '{}', now(), true);
    raise exception 'FALHA: aceitou lápide acima do teto de lápides';
  exception when check_violation then
    get stacked diagnostics txt = message_text;
    if txt not like 'cota_excedida%' then raise exception 'FALHA: erro inesperado ao passar de 200000 lápides: %', txt; end if;
  end;
  select lapides into lap from public.uso;
  if lap <> 200000 then raise exception 'FALHA: a lápide recusada mudou uso.lapides (%)', lap; end if;
  -- No teto de lápides, editar um registro ativo continua valendo, e apagar uma lápide libera a vaga.
  update public.registros set dados = '{"titulo":"editado com lápides no teto"}' where id = 'q1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: não conseguiu editar registro ativo com as lápides no teto'; end if;
  delete from public.registros where id = 'lap1';
  insert into public.registros (tipo, id, dados, atualizado_em, apagado) values ('item', 'lap-nova', '{}', now(), true);
  select linhas, lapides into l, lap from public.uso;
  if l <> 20000 or lap <> 200000 then raise exception 'FALHA: depois de apagar e inserir lápide, uso devia ser 20000 e 200000, é % e %', l, lap; end if;

  -- ---------- Cota de bytes (B): 50 MB por pessoa; outra pessoa não lê o uso ----------
  perform set_config('request.jwt.claims', claims_b, true);
  select count(*) into n from public.uso where user_id = a;
  if n <> 0 then raise exception 'FALHA: B leu o uso de A'; end if;
  insert into public.registros (tipo, id, dados, atualizado_em)
    select 'item', 'g' || g, jsonb_build_object('notas', repeat('x', 249000)), now() from generate_series(1, 200) g;
  select bytes into bts from public.uso;
  if bts < 49000000 or bts > 52428800 then raise exception 'FALHA: uso.bytes de B fora do esperado: %', bts; end if;
  select count(*) into n from public.uso;
  if n <> 1 then raise exception 'FALHA: B devia ver só a própria linha de uso, viu %', n; end if;
  begin
    insert into public.registros (tipo, id, dados, atualizado_em)
      select 'item', 'h' || g, jsonb_build_object('notas', repeat('x', 249000)), now() from generate_series(1, 20) g;
    raise exception 'FALHA: aceitou passar de 50 MB';
  exception when check_violation then
    get stacked diagnostics txt = message_text;
    if txt not like 'cota_excedida%' then raise exception 'FALHA: erro inesperado ao passar de 50 MB: %', txt; end if;
  end;
  select bytes into bts2 from public.uso;
  if bts2 <> bts then raise exception 'FALHA: a gravação recusada mudou uso.bytes de B (% para %)', bts, bts2; end if;

  -- Com B já acima do teto (forçado aqui como administrador), crescer é recusado e encolher ou apagar continua valendo.
  reset role;
  update public.uso set bytes = 60 * 1024 * 1024 where user_id = b;
  set local role authenticated;
  perform set_config('request.jwt.claims', claims_b, true);
  begin
    update public.registros set dados = jsonb_build_object('titulo', repeat('y', 1000)) where id = 'r1';
    raise exception 'FALHA: aceitou crescer acima do teto de bytes';
  exception when check_violation then null;
  end;
  update public.registros set dados = '{}' where id = 'g1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: não conseguiu encolher uma linha acima do teto de bytes'; end if;
  delete from public.registros where id = 'g2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: não conseguiu apagar uma linha acima do teto de bytes'; end if;

  -- ---------- Excluir a própria conta leva só a própria conta ----------
  perform set_config('request.jwt.claims', claims_b, true);
  perform public.excluir_minha_conta();
  select count(*) into n from public.registros;
  if n <> 0 then raise exception 'FALHA: restaram % linha(s) de B depois de excluir a conta', n; end if;

  perform set_config('request.jwt.claims', claims_a, true);
  select count(*) into n from public.registros where dados ->> 'titulo' = 'de A';
  if n <> 2 then raise exception 'FALHA: excluir B atingiu as linhas de A'; end if;

  reset role;
  select count(*) into n from auth.users where id = b;
  if n <> 0 then raise exception 'FALHA: o usuário B continua em auth.users'; end if;
  select count(*) into n from auth.users where id = a;
  if n <> 1 then raise exception 'FALHA: excluir B apagou o usuário A'; end if;
  select count(*) into n from public.uso where user_id = b;
  if n <> 0 then raise exception 'FALHA: a linha de uso de B sobrou depois de excluir a conta'; end if;
  select count(*) into n from public.uso where user_id = a and linhas = 20000;
  if n <> 1 then raise exception 'FALHA: excluir B mexeu no uso de A'; end if;
end;
$$;

-- ---------- Código do iPhone (widget e atalho): public.tokens_widget e as cinco funções widget_* ----------
-- C e D fazem o papel de "A" e "B" para o código: usuários novos, sem os tetos de cota forçados nos testes acima.
-- O bloco anterior terminou com reset role: este começa como administrador.
do $$
declare
  uc uuid := '00000000-0000-4000-8000-00000000000c';
  ud uuid := '00000000-0000-4000-8000-00000000000d';
  claims_c text := json_build_object('sub', uc, 'role', 'authenticated')::text;
  claims_d text := json_build_object('sub', ud, 'role', 'authenticated')::text;
  claims_anon text := json_build_object('role', 'anon')::text;
  h date := (now() at time zone 'UTC')::date;
  tc text;
  tc2 text;
  td text;
  td2 text;
  ruim text;
  res jsonb;
  res2 jsonb;
  rec record;
  n int;
  n2 int;
  l bigint;
  txt text;
  det text;
  dica text;
begin
  -- ---------- Estrutura ----------
  select count(*) into n from pg_class k join pg_namespace s on s.oid = k.relnamespace
    where s.nspname = 'public' and k.relname = 'tokens_widget' and k.relrowsecurity and k.relforcerowsecurity;
  if n <> 1 then raise exception 'FALHA: RLS não está ativa e forçada em public.tokens_widget'; end if;
  select count(*) into n from pg_policies where schemaname = 'public' and tablename = 'tokens_widget';
  if n <> 0 then raise exception 'FALHA: public.tokens_widget devia ter zero políticas, achei %', n; end if;
  if has_table_privilege('anon', 'public.tokens_widget', 'select,insert,update,delete,truncate,references,trigger') then
    raise exception 'FALHA: anon tem privilégio em public.tokens_widget';
  end if;
  if has_table_privilege('authenticated', 'public.tokens_widget', 'select,insert,update,delete,truncate,references,trigger') then
    raise exception 'FALHA: authenticated tem privilégio em public.tokens_widget';
  end if;
  select count(*) into n from information_schema.columns
    where table_schema = 'public' and table_name = 'tokens_widget' and column_name in ('user_id', 'hash', 'criado_em', 'usado_em', 'leitura_usos');
  if n <> 5 then raise exception 'FALHA: public.tokens_widget sem as colunas esperadas (achei %)', n; end if;

  if has_function_privilege('anon', 'public.widget_gerar_token()', 'execute')
     or has_function_privilege('anon', 'public.widget_revogar_token()', 'execute')
     or has_function_privilege('anon', 'public.widget_tem_token()', 'execute') then
    raise exception 'FALHA: anon pode gerar, revogar ou consultar o código do widget';
  end if;
  if not has_function_privilege('authenticated', 'public.widget_gerar_token()', 'execute')
     or not has_function_privilege('authenticated', 'public.widget_revogar_token()', 'execute')
     or not has_function_privilege('authenticated', 'public.widget_tem_token()', 'execute')
     or not has_function_privilege('authenticated', 'public.widget_resumo(text, date)', 'execute')
     or not has_function_privilege('authenticated', 'public.widget_adicionar(text, text, date)', 'execute') then
    raise exception 'FALHA: authenticated não pode executar uma das funções widget_*';
  end if;
  if not has_function_privilege('anon', 'public.widget_resumo(text, date)', 'execute')
     or not has_function_privilege('anon', 'public.widget_adicionar(text, text, date)', 'execute') then
    raise exception 'FALHA: anon não pode executar widget_resumo ou widget_adicionar (o atalho e o widget não usam login)';
  end if;
  -- SECURITY DEFINER, search_path vazio e nenhum EXECUTE para PUBLIC (grantee 0).
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public'
      and p.proname in ('widget_gerar_token', 'widget_revogar_token', 'widget_tem_token', 'widget_resumo', 'widget_adicionar');
  if n <> 5 then raise exception 'FALHA: esperava 5 funções widget_*, achei %', n; end if;
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public'
      and p.proname in ('widget_gerar_token', 'widget_revogar_token', 'widget_tem_token', 'widget_resumo', 'widget_adicionar')
      and (not p.prosecdef
           or not exists (select 1 from unnest(p.proconfig) cf where cf ~ '^search_path=(""|)$')
           or p.proacl is null
           or exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0));
  if n <> 0 then raise exception 'FALHA: % função(ões) widget_* sem SECURITY DEFINER, sem search_path vazio ou com EXECUTE para PUBLIC', n; end if;

  insert into auth.users (id, aud, role, email) values
    (uc, 'authenticated', 'authenticated', 'teste-rls-c@exemplo.invalid'),
    (ud, 'authenticated', 'authenticated', 'teste-rls-d@exemplo.invalid');

  -- ---------- Sem login não há como gerar, revogar nem consultar ----------
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  begin
    perform public.widget_gerar_token();
    raise exception 'FALHA: anon gerou código';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.widget_revogar_token();
    raise exception 'FALHA: anon revogou código';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.widget_tem_token();
    raise exception 'FALHA: anon consultou widget_tem_token';
  exception when insufficient_privilege then null;
  end;
  begin
    select count(*) into n from public.tokens_widget;
    raise exception 'FALHA: anon leu public.tokens_widget';
  exception when insufficient_privilege then null;
  end;

  -- ---------- C gera o código: só o hash fica guardado ----------
  perform set_config('request.jwt.claims', claims_c, true);
  set local role authenticated;

  select x.tem, x.criado_em, x.usado_em into rec from public.widget_tem_token() x;
  if rec.tem or rec.criado_em is not null or rec.usado_em is not null then
    raise exception 'FALHA: C ainda não gerou código, mas widget_tem_token diz que existe';
  end if;

  tc := public.widget_gerar_token();
  if tc !~ '^ow_[0-9a-f]{64}$' then raise exception 'FALHA: formato inesperado do código gerado (% caracteres)', length(tc); end if;
  select x.tem, x.criado_em, x.usado_em into rec from public.widget_tem_token() x;
  if not rec.tem or rec.criado_em is null or rec.usado_em is not null then
    raise exception 'FALHA: depois de gerar, widget_tem_token devia dizer tem = true, criado_em preenchido e usado_em vazio';
  end if;

  -- A tabela é ilegível para quem tem sessão, e ninguém escreve nela direto.
  begin
    select count(*) into n from public.tokens_widget;
    raise exception 'FALHA: authenticated leu public.tokens_widget';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.tokens_widget (user_id, hash) values (uc, sha256('x'::bytea));
    raise exception 'FALHA: authenticated inseriu em public.tokens_widget';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tokens_widget set hash = sha256('x'::bytea);
    raise exception 'FALHA: authenticated alterou public.tokens_widget';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.tokens_widget;
    raise exception 'FALHA: authenticated apagou de public.tokens_widget';
  exception when insufficient_privilege then null;
  end;

  reset role;
  select count(*) into n from public.tokens_widget where user_id = uc and hash = sha256(convert_to(tc, 'UTF8'));
  if n <> 1 then raise exception 'FALHA: o hash sha256 do código não está guardado para C'; end if;
  select count(*) into n from public.tokens_widget g where strpos(g::text, tc) > 0 or strpos(g::text, substr(tc, 4)) > 0;
  if n <> 0 then raise exception 'FALHA: o texto do código aparece em public.tokens_widget'; end if;

  -- ---------- Dados de C e de D ----------
  perform set_config('request.jwt.claims', claims_c, true);
  set local role authenticated;
  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('item', 'c-atrasada', jsonb_build_object('titulo', 'C atrasada', 'data', to_char(h - 3, 'YYYY-MM-DD'), 'prioridade', 'alta', 'notas', 'NOTA-SECRETA-C',
       'valorMin', 98765, 'feito', false, 'janelaId', 'tarefas', 'excluidoEm', null::text), now()),
    ('item', 'c-hoje', jsonb_build_object('titulo', 'C hoje', 'data', to_char(h, 'YYYY-MM-DD'), 'prioridade', 'media', 'feito', false, 'excluidoEm', null::text), now()),
    ('item', 'c-mais7', jsonb_build_object('titulo', 'C em 7 dias', 'data', to_char(h + 7, 'YYYY-MM-DD'), 'prioridade', 'baixa', 'feito', false), now()),
    ('item', 'c-mais8', jsonb_build_object('titulo', 'C em 8 dias', 'data', to_char(h + 8, 'YYYY-MM-DD'), 'feito', false), now()),
    ('item', 'c-feita', jsonb_build_object('titulo', 'C feita', 'data', to_char(h, 'YYYY-MM-DD'), 'feito', true), now()),
    ('item', 'c-excluida', jsonb_build_object('titulo', 'C excluída', 'data', to_char(h, 'YYYY-MM-DD'), 'feito', false, 'excluidoEm', '2026-01-01T00:00:00.000Z'), now()),
    ('item', 'c-sem-data', jsonb_build_object('titulo', 'C sem data', 'data', null::text, 'feito', false), now()),
    ('item', 'c-data-ruim', jsonb_build_object('titulo', 'C data ruim', 'data', '2999-02-30', 'feito', false), now()),
    ('item', 'c-data-lixo', jsonb_build_object('titulo', 'C data lixo', 'data', 'amanhã', 'feito', false), now()),
    ('projeto', 'c-projeto', jsonb_build_object('nome', 'C projeto', 'titulo', 'C projeto', 'data', to_char(h, 'YYYY-MM-DD'), 'feito', false), now());
  insert into public.registros (tipo, id, dados, atualizado_em, apagado) values ('item', 'c-lapide', '{}', now(), true);

  perform set_config('request.jwt.claims', claims_d, true);
  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('item', 'd-hoje', jsonb_build_object('titulo', 'D hoje', 'data', to_char(h, 'YYYY-MM-DD'), 'prioridade', 'alta', 'notas', 'NOTA-SECRETA-D',
       'valorMin', 54321, 'feito', false, 'janelaId', 'tarefas'), now());
  td := public.widget_gerar_token();
  if td = tc then raise exception 'FALHA: C e D receberam o mesmo código'; end if;

  -- ---------- Código errado, malformado ou truncado falha sem detalhe, em leitura e em escrita ----------
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  foreach ruim in array array[null::text, '', 'x', 'ow_' || repeat('0', 64), repeat('z', 5000), substr(tc, 1, 66), tc || '0', upper(tc)] loop
    begin
      perform public.widget_resumo(ruim, h);
      raise exception 'FALHA: widget_resumo aceitou um código inválido (%)', coalesce(left(ruim, 8), 'nulo');
    exception when sqlstate '28000' then
      get stacked diagnostics txt = message_text, det = pg_exception_detail, dica = pg_exception_hint;
      if txt <> 'token_invalido' or coalesce(det, '') <> '' or coalesce(dica, '') <> '' then
        raise exception 'FALHA: o erro de código inválido devia ser só token_invalido, veio "%" / "%" / "%"', txt, det, dica;
      end if;
    end;
    begin
      perform public.widget_adicionar(ruim, 'não deve entrar', null);
      raise exception 'FALHA: widget_adicionar aceitou um código inválido (%)', coalesce(left(ruim, 8), 'nulo');
    exception when sqlstate '28000' then
      get stacked diagnostics txt = message_text;
      if txt <> 'token_invalido' then raise exception 'FALHA: erro inesperado em widget_adicionar com código inválido: %', txt; end if;
    end;
  end loop;
  reset role;
  select count(*) into n from public.registros where user_id in (uc, ud) and id like 'tw%';
  if n <> 0 then raise exception 'FALHA: código inválido criou % registro(s)', n; end if;

  -- ---------- Leitura: só titulo, data e prioridade; o que é de C nunca mistura com o de D ----------
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  res := public.widget_resumo(tc, h);
  if (res ->> 'hoje')::int <> 1 or (res ->> 'atrasadas')::int <> 1 then
    raise exception 'FALHA: C devia ter hoje = 1 e atrasadas = 1, veio %', res;
  end if;
  if jsonb_array_length(res -> 'tarefas') <> 3
     or res -> 'tarefas' -> 0 ->> 'titulo' <> 'C atrasada' or res -> 'tarefas' -> 1 ->> 'titulo' <> 'C hoje' or res -> 'tarefas' -> 2 ->> 'titulo' <> 'C em 7 dias' then
    raise exception 'FALHA: as tarefas de C vieram erradas ou fora de ordem: %', res -> 'tarefas';
  end if;
  if res -> 'tarefas' -> 0 ->> 'prioridade' <> 'alta' or res -> 'tarefas' -> 1 ->> 'prioridade' <> 'media' or res -> 'tarefas' -> 2 ->> 'prioridade' <> 'baixa'
     or res -> 'tarefas' -> 0 ->> 'data' <> to_char(h - 3, 'YYYY-MM-DD') then
    raise exception 'FALHA: prioridade ou data erradas em %', res -> 'tarefas';
  end if;
  select count(*) into n from jsonb_object_keys(res);
  if n <> 3 then raise exception 'FALHA: o resumo devia ter só hoje, atrasadas e tarefas (% chaves)', n; end if;
  select count(*) into n from jsonb_array_elements(res -> 'tarefas') e where (select count(*) from jsonb_object_keys(e)) <> 3;
  if n <> 0 then raise exception 'FALHA: uma tarefa do resumo tem campos além de titulo, data e prioridade'; end if;
  txt := res::text;
  if strpos(txt, 'NOTA-SECRETA') > 0 or strpos(txt, '98765') > 0 or strpos(txt, 'valorMin') > 0 or strpos(txt, 'notas') > 0 then
    raise exception 'FALHA: o resumo devolveu notas ou valores';
  end if;
  if strpos(txt, 'C feita') > 0 or strpos(txt, 'C excluída') > 0 or strpos(txt, 'C sem data') > 0 or strpos(txt, 'C em 8 dias') > 0
     or strpos(txt, 'C projeto') > 0 or strpos(txt, 'C data') > 0 then
    raise exception 'FALHA: o resumo devolveu tarefa concluída, excluída, sem data, fora da janela, projeto ou de data estragada: %', txt;
  end if;
  if strpos(txt, 'D hoje') > 0 or strpos(txt, '54321') > 0 or strpos(txt, 'NOTA-SECRETA-D') > 0 then
    raise exception 'FALHA: o código de C devolveu dados de D';
  end if;

  res2 := public.widget_resumo(td, h);
  txt := res2::text;
  if (res2 ->> 'hoje')::int <> 1 or (res2 ->> 'atrasadas')::int <> 0 or jsonb_array_length(res2 -> 'tarefas') <> 1 or res2 -> 'tarefas' -> 0 ->> 'titulo' <> 'D hoje' then
    raise exception 'FALHA: o resumo de D veio errado: %', res2;
  end if;
  if strpos(txt, 'C ') > 0 or strpos(txt, 'NOTA-SECRETA') > 0 or strpos(txt, '98765') > 0 or strpos(txt, '54321') > 0 then
    raise exception 'FALHA: o código de D devolveu dados de C ou notas e valores: %', txt;
  end if;

  -- "Hoje" do aparelho: até 2 dias de diferença do servidor; sem p_hoje vale a data do servidor.
  perform public.widget_resumo(tc, h + 2);
  perform public.widget_resumo(tc, h - 2);
  perform public.widget_resumo(tc, null);
  perform public.widget_resumo(tc);
  begin
    perform public.widget_resumo(tc, h + 3);
    raise exception 'FALHA: aceitou p_hoje 3 dias à frente do servidor';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.widget_resumo(tc, h - 3);
    raise exception 'FALHA: aceitou p_hoje 3 dias atrás do servidor';
  exception when sqlstate '22023' then null;
  end;

  -- Com mais de 8 candidatas, vêm só 8 (as mais antigas primeiro), e as contagens olham todas.
  perform set_config('request.jwt.claims', claims_c, true);
  set local role authenticated;
  insert into public.registros (tipo, id, dados, atualizado_em)
    select 'item', 'cb' || g, jsonb_build_object('titulo', 'C lote ' || g, 'data', to_char(h - 10 - g, 'YYYY-MM-DD'), 'feito', false), now()
      from generate_series(1, 10) g;
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  res := public.widget_resumo(tc, h);
  if jsonb_array_length(res -> 'tarefas') <> 8 or res -> 'tarefas' -> 0 ->> 'titulo' <> 'C lote 10' then
    raise exception 'FALHA: o resumo devia trazer 8 tarefas, a mais antiga primeiro: %', res -> 'tarefas';
  end if;
  if (res ->> 'atrasadas')::int <> 11 or (res ->> 'hoje')::int <> 1 then
    raise exception 'FALHA: as contagens com mais de 8 tarefas vieram erradas: %', res;
  end if;
  perform set_config('request.jwt.claims', claims_c, true);
  set local role authenticated;
  delete from public.registros where id like 'cb%';

  -- Quem tem sessão também pode chamar com o código (o app não usa, mas o grant existe).
  perform public.widget_resumo(tc, h);

  -- A leitura marca o uso.
  select x.tem, x.criado_em, x.usado_em into rec from public.widget_tem_token() x;
  if not rec.tem or rec.usado_em is null then raise exception 'FALHA: depois de ler, usado_em devia estar preenchido'; end if;

  -- ---------- Adicionar: só na conta de quem tem o código ----------
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  res := public.widget_adicionar(tc, E'  Comprar pão \n', h + 1);
  if not (res ->> 'ok')::boolean or res ->> 'titulo' <> 'Comprar pão' or res ->> 'data' <> to_char(h + 1, 'YYYY-MM-DD') then
    raise exception 'FALHA: resposta de widget_adicionar inesperada: %', res;
  end if;
  reset role;
  select count(*) into n from public.registros where user_id = uc and tipo = 'item' and id like 'tw%';
  select count(*) into n2 from public.registros where user_id = ud and id like 'tw%';
  if n <> 1 or n2 <> 0 then raise exception 'FALHA: a tarefa devia existir só na conta de C (C %, D %)', n, n2; end if;
  select count(*) into n from public.registros where user_id = ud;
  if n <> 1 then raise exception 'FALHA: adicionar com o código de C mexeu na conta de D (% linhas)', n; end if;

  select dados into res2 from public.registros where user_id = uc and id like 'tw%';
  if res2 ->> 'id' !~ '^tw[0-9a-f]{24}$' or res2 ->> 'id' ~ '["''<>&`\\]' then
    raise exception 'FALHA: id fora do formato aceito pelo app: %', res2 ->> 'id';
  end if;
  select count(*) into n from jsonb_object_keys(res2);
  if n <> 23 then raise exception 'FALHA: o item criado devia ter os 23 campos do app, tem %', n; end if;
  if res2 ->> 'titulo' <> 'Comprar pão' or res2 ->> 'janelaId' <> 'tarefas' or res2 ->> 'coluna' <> 'a-fazer' or res2 -> 'feito' <> 'false'::jsonb
     or res2 ->> 'data' <> to_char(h + 1, 'YYYY-MM-DD') or res2 ->> 'prioridade' <> 'nenhuma' or res2 ->> 'categoria' <> '' or res2 ->> 'notas' <> ''
     or res2 -> 'subtarefas' <> '[]'::jsonb or res2 ->> 'excluidoEm' is not null or res2 -> 'valorMin' <> 'null'::jsonb or res2 -> 'pago' <> 'false'::jsonb
     or jsonb_typeof(res2 -> 'ordem') <> 'number' or jsonb_typeof(res2 -> 'ordemLista') <> 'number' or (res2 ->> 'ordem')::numeric < 1 then
    raise exception 'FALHA: o item criado pelo widget tem campos fora do formato do app: %', res2;
  end if;
  if res2 ->> 'criadoEm' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$' or res2 ->> 'atualizadoEm' <> res2 ->> 'criadoEm' then
    raise exception 'FALHA: criadoEm ou atualizadoEm do item criado fora do formato ISO: %', res2;
  end if;
  select count(*) into n from public.registros where user_id = uc and id like 'tw%' and not apagado and tipo = 'item';
  select linhas into l from public.uso where user_id = uc;
  select count(*) into n2 from public.registros where user_id = uc and not apagado;
  if l <> n2 then raise exception 'FALHA: a cota (uso.linhas = %) não contou a linha criada pelo widget (% reais)', l, n2; end if;
  select leitura_usos into n from public.tokens_widget where user_id = uc;
  if n < 1 then raise exception 'FALHA: leitura_usos não contou as leituras'; end if;

  -- A tarefa nova aparece na leitura seguinte.
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  res := public.widget_resumo(tc, h);
  if jsonb_array_length(res -> 'tarefas') <> 4 or strpos(res::text, 'Comprar pão') = 0 then
    raise exception 'FALHA: a tarefa adicionada não apareceu no resumo: %', res -> 'tarefas';
  end if;

  -- ---------- Título e data ----------
  foreach ruim in array array[null::text, '', '   ', E'\t', repeat('a', 301), 'a' || chr(9) || 'b', 'a' || chr(10) || 'b', 'a' || chr(13) || 'b',
                               'a' || chr(7), 'a' || chr(27) || 'b', 'a' || chr(127), 'a' || chr(133), 'a' || chr(8232)] loop
    begin
      perform public.widget_adicionar(tc, ruim, null);
      raise exception 'FALHA: widget_adicionar aceitou um título inválido (%)', coalesce(left(ruim, 20), 'nulo');
    exception when sqlstate '22023' then
      get stacked diagnostics txt = message_text;
      if txt <> 'titulo_invalido' then raise exception 'FALHA: erro inesperado para título inválido: %', txt; end if;
    end;
  end loop;
  begin
    perform public.widget_adicionar(tc, 'ok', date '1999-12-31');
    raise exception 'FALHA: aceitou data antes de 2000';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.widget_adicionar(tc, 'ok', date '2101-01-01');
    raise exception 'FALHA: aceitou data depois de 2100';
  exception when sqlstate '22023' then null;
  end;
  perform public.widget_adicionar(tc, repeat('a', 300), null);        -- 300 é o máximo
  perform public.widget_adicionar(tc, 'Pão — ação 日本 😀', null);     -- acentos e Unicode comum passam
  reset role;
  select count(*) into n from public.registros where user_id = uc and id like 'tw%';
  if n <> 3 then raise exception 'FALHA: depois dos títulos inválidos devia haver 3 tarefas do widget, há %', n; end if;
  select cardinality(adicoes) into n from public.tokens_widget where user_id = uc;
  if n <> 3 then raise exception 'FALHA: as adições recusadas entraram na contagem do limite (%)', n; end if;

  -- ---------- Limite: 60 por hora por pessoa ----------
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  for n in 1..57 loop
    perform public.widget_adicionar(tc, 'Lote ' || n, null);
  end loop;
  begin
    perform public.widget_adicionar(tc, 'a de número 61', null);
    raise exception 'FALHA: aceitou a adição 61 na mesma hora';
  exception when sqlstate 'PT429' then
    get stacked diagnostics txt = message_text;
    if txt not like 'limite_por_hora%' then raise exception 'FALHA: erro inesperado no limite por hora: %', txt; end if;
  end;
  reset role;
  select count(*) into n from public.registros where user_id = uc and id like 'tw%';
  if n <> 60 then raise exception 'FALHA: com o limite devia haver 60 tarefas do widget, há %', n; end if;
  -- O limite é por pessoa: D segue livre.
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  perform public.widget_adicionar(td, 'D livre', null);

  -- Gerar outro código troca o anterior e não zera o limite de C.
  perform set_config('request.jwt.claims', claims_c, true);
  set local role authenticated;
  tc2 := public.widget_gerar_token();
  if tc2 = tc then raise exception 'FALHA: o código novo é igual ao anterior'; end if;
  select x.tem, x.criado_em, x.usado_em into rec from public.widget_tem_token() x;
  if not rec.tem or rec.usado_em is not null then raise exception 'FALHA: código novo devia chegar com usado_em vazio'; end if;
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  begin
    perform public.widget_resumo(tc, h);
    raise exception 'FALHA: o código antigo continuou valendo depois de gerar outro';
  exception when sqlstate '28000' then null;
  end;
  begin
    perform public.widget_adicionar(tc, 'com o antigo', null);
    raise exception 'FALHA: o código antigo adicionou depois de gerar outro';
  exception when sqlstate '28000' then null;
  end;
  begin
    perform public.widget_adicionar(tc2, 'gerar de novo não zera o limite', null);
    raise exception 'FALHA: gerar um código novo zerou o limite por hora';
  exception when sqlstate 'PT429' then null;
  end;
  perform public.widget_resumo(tc2, h);
  reset role;
  select count(*) into n from public.tokens_widget where user_id = uc;
  if n <> 1 then raise exception 'FALHA: C devia ter uma linha em tokens_widget, tem %', n; end if;

  -- Passada uma hora, o limite libera (janela deslizante): 60 adições de 2 horas atrás não contam.
  update public.tokens_widget set adicoes = array(select now() - interval '2 hours' from generate_series(1, 60)) where user_id = uc;
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  perform public.widget_adicionar(tc2, 'depois de uma hora', null);
  reset role;
  select cardinality(adicoes) into n from public.tokens_widget where user_id = uc;
  if n <> 1 then raise exception 'FALHA: adições antigas deviam sair da contagem; restaram % horários', n; end if;

  -- ---------- Revogar: só o código de quem chama ----------
  perform set_config('request.jwt.claims', claims_d, true);
  set local role authenticated;
  perform public.widget_revogar_token();
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  begin
    perform public.widget_resumo(td, h);
    raise exception 'FALHA: o código de D continuou valendo depois de revogado';
  exception when sqlstate '28000' then null;
  end;
  begin
    perform public.widget_adicionar(td, 'com o revogado', null);
    raise exception 'FALHA: o código revogado de D adicionou uma tarefa';
  exception when sqlstate '28000' then null;
  end;
  perform public.widget_resumo(tc2, h);   -- o de C não foi tocado

  perform set_config('request.jwt.claims', claims_d, true);
  set local role authenticated;
  select x.tem into rec from public.widget_tem_token() x;
  if rec.tem then raise exception 'FALHA: D revogou, mas widget_tem_token diz que há código'; end if;
  perform public.widget_revogar_token();   -- revogar sem código não é erro
  td2 := public.widget_gerar_token();

  perform set_config('request.jwt.claims', claims_c, true);
  perform public.widget_revogar_token();
  select x.tem, x.criado_em, x.usado_em into rec from public.widget_tem_token() x;
  if rec.tem or rec.criado_em is not null then raise exception 'FALHA: C revogou, mas widget_tem_token diz que há código'; end if;
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  begin
    perform public.widget_resumo(tc2, h);
    raise exception 'FALHA: o código revogado de C continuou valendo na leitura';
  exception when sqlstate '28000' then null;
  end;
  begin
    perform public.widget_adicionar(tc2, 'com o revogado', null);
    raise exception 'FALHA: o código revogado de C adicionou uma tarefa';
  exception when sqlstate '28000' then null;
  end;
  perform public.widget_resumo(td2, h);   -- o novo de D vale
  reset role;
  select count(*) into n from public.registros where user_id = uc and id like 'tw%';
  if n <> 61 then raise exception 'FALHA: revogar o código não devia apagar tarefas já criadas (% restam)', n; end if;

  -- ---------- Cota da conta vale para o widget ----------
  update public.uso set linhas = 20000 where user_id = ud;
  select count(*) into n from public.registros where user_id = ud and id like 'tw%';
  select cardinality(adicoes) into n2 from public.tokens_widget where user_id = ud;
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  begin
    perform public.widget_adicionar(td2, 'não cabe', null);
    raise exception 'FALHA: o widget passou do teto de 20000 registros';
  exception when check_violation then
    get stacked diagnostics txt = message_text;
    if txt not like 'cota_excedida%' then raise exception 'FALHA: erro inesperado ao passar da cota pelo widget: %', txt; end if;
  end;
  reset role;
  select count(*) into l from public.registros where user_id = ud and id like 'tw%';
  if l <> n then raise exception 'FALHA: a adição recusada pela cota criou uma linha'; end if;
  select cardinality(adicoes) into n from public.tokens_widget where user_id = ud;
  if n <> n2 then raise exception 'FALHA: a adição recusada pela cota entrou na contagem do limite por hora'; end if;

  -- ---------- Excluir a conta leva o código junto ----------
  perform set_config('request.jwt.claims', claims_d, true);
  set local role authenticated;
  perform public.excluir_minha_conta();
  reset role;
  select count(*) into n from public.tokens_widget where user_id = ud;
  if n <> 0 then raise exception 'FALHA: o código de D sobrou depois de excluir a conta'; end if;
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  begin
    perform public.widget_resumo(td2, h);
    raise exception 'FALHA: o código de uma conta excluída continuou valendo';
  exception when sqlstate '28000' then null;
  end;
  reset role;
end;
$$;

-- ---------- Vault: tipos 'vaultmeta' e 'vault' aceitos e isolados como os outros ----------
-- E e F são usuários novos. O bloco anterior terminou com reset role: este começa como administrador.
do $$
declare
  ue uuid := '00000000-0000-4000-8000-00000000000e';
  uf uuid := '00000000-0000-4000-8000-00000000000f';
  claims_e text := json_build_object('sub', ue, 'role', 'authenticated')::text;
  claims_f text := json_build_object('sub', uf, 'role', 'authenticated')::text;
  claims_anon text := json_build_object('role', 'anon')::text;
  h date := (now() at time zone 'UTC')::date;
  n int;
  tk text;
  res jsonb;
begin
  select count(*) into n from pg_constraint
    where conrelid = 'public.registros'::regclass and conname = 'registros_tipo_valido'
      and pg_get_constraintdef(oid) like '%vaultmeta%' and pg_get_constraintdef(oid) like '%''vault''%';
  if n <> 1 then raise exception 'FALHA: registros_tipo_valido sem os tipos do Vault: rode schema.sql de novo'; end if;

  insert into auth.users (id, aud, role, email) values
    (ue, 'authenticated', 'authenticated', 'teste-rls-e@exemplo.invalid'),
    (uf, 'authenticated', 'authenticated', 'teste-rls-f@exemplo.invalid');

  -- E grava e lê o Vault dela. A nota imita um item para provar, adiante, que widget_resumo olha só o tipo item.
  perform set_config('request.jwt.claims', claims_e, true);
  set local role authenticated;
  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('vaultmeta', 'geral', '{"salt":"AAAAAAAAAAAAAAAAAAAAAA==","iter":600000}', now()),
    ('vault', 'v1', jsonb_build_object('iv', 'AAAAAAAAAAAAAAAA', 'ct', 'CIFRADO-DE-E', 'titulo', 'VAULT-SECRETO-E', 'data', to_char(h, 'YYYY-MM-DD'), 'feito', false), now()),
    ('vault', 'v2', '{"iv":"AAAAAAAAAAAAAAAA","ct":"CIFRADO-DE-E"}', now());
  select count(*) into n from public.registros where tipo in ('vaultmeta', 'vault');
  if n <> 3 then raise exception 'FALHA: E devia ver as 3 linhas do próprio Vault, viu %', n; end if;

  -- F não lê, não altera, não apaga e não sobrescreve nada do Vault de E.
  perform set_config('request.jwt.claims', claims_f, true);
  select count(*) into n from public.registros where tipo in ('vaultmeta', 'vault');
  if n <> 0 then raise exception 'FALHA: F leu % linha(s) do Vault de E', n; end if;
  select count(*) into n from public.registros where user_id = ue;
  if n <> 0 then raise exception 'FALHA: F leu o Vault de E filtrando por user_id'; end if;
  update public.registros set dados = '{}' where user_id = ue and tipo in ('vaultmeta', 'vault');
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: F alterou % linha(s) do Vault de E', n; end if;
  delete from public.registros where user_id = ue and tipo in ('vaultmeta', 'vault');
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: F apagou % linha(s) do Vault de E', n; end if;
  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (ue, 'vault', 'v3', '{}', now());
    raise exception 'FALHA: F inseriu nota no Vault de E';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (ue, 'vaultmeta', 'geral', '{"iter":1}', now() + interval '1 minute')
      on conflict (user_id, tipo, id) do update set dados = excluded.dados, atualizado_em = excluded.atualizado_em;
    raise exception 'FALHA: F sobrescreveu a meta do Vault de E';
  exception when insufficient_privilege then null;
  end;

  -- anon não alcança, nem fingindo ser E.
  perform set_config('request.jwt.claims', claims_e, true);
  set local role anon;
  begin
    select count(*) into n from public.registros where tipo in ('vaultmeta', 'vault');
    raise exception 'FALHA: anon consultou o Vault (% linhas)', n;
  exception when insufficient_privilege then null;
  end;

  -- O código do iPhone de E nunca devolve o Vault, mesmo com nota que parece tarefa de hoje.
  set local role authenticated;
  tk := public.widget_gerar_token();
  perform set_config('request.jwt.claims', claims_anon, true);
  set local role anon;
  res := public.widget_resumo(tk, h);
  if strpos(res::text, 'VAULT-SECRETO') > 0 or strpos(res::text, 'CIFRADO-DE-E') > 0 then
    raise exception 'FALHA: widget_resumo devolveu conteúdo do Vault: %', res;
  end if;

  -- Lápide de nota vale como nos outros tipos, e E segue intacta.
  perform set_config('request.jwt.claims', claims_e, true);
  set local role authenticated;
  update public.registros set dados = '{}', apagado = true, atualizado_em = now() + interval '1 second' where tipo = 'vault' and id = 'v2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: E não conseguiu gravar a lápide da própria nota'; end if;
  select count(*) into n from public.registros where tipo in ('vaultmeta', 'vault') and not apagado;
  if n <> 2 then raise exception 'FALHA: E devia ter 2 linhas ativas do Vault, tem %', n; end if;
  reset role;
end;
$$;

-- Numa transação com erro este select também falha: ele não mostra sucesso falso.
select 'Todos os testes de RLS passaram.' as resultado;

rollback;
