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
end;
$$;

-- Numa transação com erro este select também falha: ele não mostra sucesso falso.
select 'Todos os testes de RLS passaram.' as resultado;

rollback;
