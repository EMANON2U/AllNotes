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
  select count(*) filter (where not apagado), count(*) filter (where apagado), coalesce(sum(octet_length(dados::text) + octet_length(id)), 0)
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
  select count(*) filter (where not apagado), count(*) filter (where apagado), coalesce(sum(octet_length(dados::text) + octet_length(id)), 0)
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

-- ---------- Vault: tipos 'vaultmeta' e 'vault' aceitos e isolados como os outros ----------
-- E e F são usuários novos. O bloco anterior (exclusão de conta) terminou com reset role: este começa como administrador.
do $$
declare
  ue uuid := '00000000-0000-4000-8000-00000000000e';
  uf uuid := '00000000-0000-4000-8000-00000000000f';
  claims_e text := json_build_object('sub', ue, 'role', 'authenticated')::text;
  claims_f text := json_build_object('sub', uf, 'role', 'authenticated')::text;
  claims_anon text := json_build_object('role', 'anon')::text;
  h date := (now() at time zone 'UTC')::date;
  n int;
begin
  select count(*) into n from pg_constraint
    where conrelid = 'public.registros'::regclass and conname = 'registros_tipo_valido'
      and pg_get_constraintdef(oid) like '%vaultmeta%' and pg_get_constraintdef(oid) like '%''vault''%';
  if n <> 1 then raise exception 'FALHA: registros_tipo_valido sem os tipos do Vault: rode schema.sql de novo'; end if;

  insert into auth.users (id, aud, role, email) values
    (ue, 'authenticated', 'authenticated', 'teste-rls-e@exemplo.invalid'),
    (uf, 'authenticated', 'authenticated', 'teste-rls-f@exemplo.invalid');

  -- E grava e lê o Vault dela.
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

-- ---------- Notas: tipos 'pasta' e 'nota' aceitos e isolados como os outros ----------
-- G e H são usuários novos. O bloco do Vault terminou com reset role: este começa como administrador.
do $$
declare
  ug uuid := '00000000-0000-4000-8000-000000000010';
  uh uuid := '00000000-0000-4000-8000-000000000011';
  claims_g text := json_build_object('sub', ug, 'role', 'authenticated')::text;
  claims_h text := json_build_object('sub', uh, 'role', 'authenticated')::text;
  n int;
begin
  select count(*) into n from pg_constraint
    where conrelid = 'public.registros'::regclass and conname = 'registros_tipo_valido'
      and pg_get_constraintdef(oid) like '%''pasta''%' and pg_get_constraintdef(oid) like '%''nota''%';
  if n <> 1 then raise exception 'FALHA: registros_tipo_valido sem os tipos pasta e nota: rode schema.sql de novo'; end if;

  insert into auth.users (id, aud, role, email) values
    (ug, 'authenticated', 'authenticated', 'teste-rls-g@exemplo.invalid'),
    (uh, 'authenticated', 'authenticated', 'teste-rls-h@exemplo.invalid');

  -- G grava e lê a pasta e as notas dela.
  perform set_config('request.jwt.claims', claims_g, true);
  set local role authenticated;
  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('pasta', 'p1', '{"nome":"Pasta de G","cor":"blue","icone":"pasta","ordem":1}', now()),
    ('nota', 'n1', '{"pastaId":"p1","titulo":"Nota de G","texto":"TEXTO-DE-G","fixada":false,"ligacoes":[]}', now()),
    ('nota', 'n2', '{"pastaId":null,"titulo":"","texto":"solta","fixada":true,"ligacoes":[]}', now());
  select count(*) into n from public.registros where tipo in ('pasta', 'nota');
  if n <> 3 then raise exception 'FALHA: G devia ver as 3 linhas dela, viu %', n; end if;

  -- H não lê, não altera, não apaga, não insere e não sobrescreve nada de G.
  perform set_config('request.jwt.claims', claims_h, true);
  select count(*) into n from public.registros where tipo in ('pasta', 'nota') or user_id = ug;
  if n <> 0 then raise exception 'FALHA: H leu % linha(s) das notas de G', n; end if;
  update public.registros set dados = '{}' where user_id = ug and tipo in ('pasta', 'nota');
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: H alterou % linha(s) das notas de G', n; end if;
  delete from public.registros where user_id = ug and tipo in ('pasta', 'nota');
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: H apagou % linha(s) das notas de G', n; end if;
  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (ug, 'nota', 'n3', '{}', now());
    raise exception 'FALHA: H inseriu nota na conta de G';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.registros (user_id, tipo, id, dados, atualizado_em) values (ug, 'nota', 'n1', '{"texto":"INVASOR"}', now() + interval '1 minute')
      on conflict (user_id, tipo, id) do update set dados = excluded.dados, atualizado_em = excluded.atualizado_em;
    raise exception 'FALHA: H sobrescreveu a nota de G';
  exception when insufficient_privilege then null;
  end;

  -- anon não alcança, nem fingindo ser G.
  perform set_config('request.jwt.claims', claims_g, true);
  set local role anon;
  begin
    select count(*) into n from public.registros where tipo in ('pasta', 'nota');
    raise exception 'FALHA: anon consultou as notas (% linhas)', n;
  exception when insufficient_privilege then null;
  end;

  -- O limite por registro vale para a nota, e a lápide também.
  perform set_config('request.jwt.claims', claims_g, true);
  set local role authenticated;
  begin
    insert into public.registros (tipo, id, dados, atualizado_em) values ('nota', 'grande', jsonb_build_object('texto', repeat('x', 262144)), now());
    raise exception 'FALHA: o banco aceitou uma nota acima do limite';
  exception when check_violation then null;
  end;
  update public.registros set dados = '{}', apagado = true, atualizado_em = now() + interval '1 second' where tipo = 'nota' and id = 'n2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: G não conseguiu gravar a lápide da própria nota'; end if;
  select count(*) into n from public.registros where tipo in ('pasta', 'nota') and not apagado;
  if n <> 2 then raise exception 'FALHA: G devia ter 2 linhas ativas, tem %', n; end if;
  select count(*) into n from public.registros where tipo = 'nota' and id = 'n1' and dados->>'texto' = 'TEXTO-DE-G';
  if n <> 1 then raise exception 'FALHA: a nota de G não está intacta'; end if;
  reset role;
end;
$$;

-- Numa transação com erro este select também falha: ele não mostra sucesso falso.
select 'Todos os testes de RLS passaram.' as resultado;

rollback;
