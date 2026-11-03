-- AllNotes: prova do isolamento das fotos. Cole no SQL Editor do Supabase depois de fotos.sql.
-- Sucesso = termina sem erro. Qualquer falha para aqui com uma mensagem 'FALHA: ...'.
-- Cria linhas falsas em storage.objects dentro de uma transação e desfaz tudo no fim: nada fica no banco, mesmo em caso de erro.

begin;

do $$
declare
  a uuid := '00000000-0000-4000-8000-00000000000a';
  b uuid := '00000000-0000-4000-8000-00000000000b';
  claims_a text := json_build_object('sub', a, 'role', 'authenticated')::text;
  claims_b text := json_build_object('sub', b, 'role', 'authenticated')::text;
  n int;
  ok boolean;
begin
  -- ---------- Estrutura ----------
  select count(*) into n from storage.buckets
    where id = 'fotos' and public = false and file_size_limit = 2097152 and allowed_mime_types = array['image/jpeg'];
  if n <> 1 then raise exception 'FALHA: bucket fotos precisa ser privado, de 2 MB e só image/jpeg (rode supabase/fotos.sql)'; end if;

  select count(*) into n from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'fotos\_%';
  if n <> 3 then raise exception 'FALHA: esperava 3 políticas fotos_*, achei %', n; end if;
  select count(*) into n from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname like 'fotos\_%' and roles <> '{authenticated}';
  if n <> 0 then raise exception 'FALHA: política de fotos para outro papel além de authenticated'; end if;

  -- ---------- A grava na própria pasta, no limite de 4 ----------
  perform set_config('request.jwt.claims', claims_a, true);
  set local role authenticated;
  for i in 1..4 loop
    insert into storage.objects (bucket_id, name, owner_id) values ('fotos', a::text || '/teste' || i || '.jpg', a::text);
  end loop;

  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('fotos', a::text || '/teste5.jpg', a::text);
    raise exception 'FALHA: A conseguiu gravar a 5ª foto';
  exception when insufficient_privilege then null; -- RLS recusou: esperado
  end;

  select count(*) into n from storage.objects where bucket_id = 'fotos' and name like a::text || '/%';
  if n <> 4 then raise exception 'FALHA: A devia ler as 4 fotos da própria pasta, leu %', n; end if;

  -- ---------- A não grava na pasta de B ----------
  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('fotos', b::text || '/invasao.jpg', a::text);
    raise exception 'FALHA: A gravou na pasta de B';
  exception when insufficient_privilege then null;
  end;

  -- ---------- B não lê nem apaga nada de A, e grava na própria pasta ----------
  perform set_config('request.jwt.claims', claims_b, true);
  select count(*) into n from storage.objects where bucket_id = 'fotos' and name like a::text || '/%';
  if n <> 0 then raise exception 'FALHA: B leu % foto(s) da pasta de A', n; end if;

  -- O Supabase bloqueia DELETE direto em storage.objects (trigger storage.protect_delete, erro 42501).
  -- Só neste teste a trava é aberta, valendo até o rollback, para as políticas de DELETE (RLS) serem exercitadas de verdade.
  set local storage.allow_delete_query = 'true';
  delete from storage.objects where bucket_id = 'fotos' and name like a::text || '/%';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: B apagou % foto(s) de A', n; end if;

  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('fotos', a::text || '/de-b.jpg', b::text);
    raise exception 'FALHA: B gravou na pasta de A';
  exception when insufficient_privilege then null;
  end;

  insert into storage.objects (bucket_id, name, owner_id) values ('fotos', b::text || '/minha.jpg', b::text);

  -- ---------- A não lê a pasta de B; A apaga a própria ----------
  perform set_config('request.jwt.claims', claims_a, true);
  select count(*) into n from storage.objects where bucket_id = 'fotos' and name like b::text || '/%';
  if n <> 0 then raise exception 'FALHA: A leu % foto(s) da pasta de B', n; end if;

  delete from storage.objects where bucket_id = 'fotos' and name = a::text || '/teste1.jpg';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHA: A devia apagar a própria foto, apagou %', n; end if;

  -- ---------- anon não vê nem grava nada ----------
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin
    select count(*) into n from storage.objects where bucket_id = 'fotos';
    if n <> 0 then raise exception 'FALHA: anon leu % foto(s)', n; end if;
  exception when insufficient_privilege then null; -- sem privilégio também vale
  end;
  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('fotos', a::text || '/anon.jpg', a::text);
    raise exception 'FALHA: anon gravou uma foto';
  exception when insufficient_privilege then null;
  end;

  reset role;
end;
$$;

-- Numa transação com erro este select também falha: ele não mostra sucesso falso.
select 'Todos os testes de fotos passaram.' as resultado;

rollback;
