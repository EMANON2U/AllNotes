begin;

do $$
declare
  a uuid := '00000000-0000-4000-8000-0000000000a1';
  b uuid := '00000000-0000-4000-8000-0000000000b1';
  claims_a text := json_build_object('sub', a, 'role', 'authenticated')::text;
  claims_b text := json_build_object('sub', b, 'role', 'authenticated')::text;
  p text := 'B' || repeat('A', 86);
  s text := repeat('A', 22);
  base text := 'https://fcm.googleapis.com/fcm/send/';
  ruim text;
  de_a uuid;
  n int;
  txt text;
begin
  select count(*) into n from pg_class c join pg_namespace e on e.oid = c.relnamespace
    where e.nspname = 'public' and c.relname in ('push_inscricoes', 'push_enviados') and c.relrowsecurity and c.relforcerowsecurity;
  if n <> 2 then raise exception 'FALHA: RLS não está ativa e forçada nas tabelas de avisos'; end if;
  select count(*) into n from pg_policies where schemaname = 'public' and tablename = 'push_inscricoes' and roles = '{authenticated}';
  if n <> 4 then raise exception 'FALHA: esperava 4 políticas em push_inscricoes, achei %', n; end if;
  select count(*) into n from pg_policies where schemaname = 'public' and (tablename = 'push_enviados' or (tablename = 'push_inscricoes' and roles <> '{authenticated}'));
  if n <> 0 then raise exception 'FALHA: há % política(s) a mais nas tabelas de avisos', n; end if;
  if has_table_privilege('anon', 'public.push_inscricoes', 'select,insert,update,delete,truncate')
     or has_any_column_privilege('anon', 'public.push_inscricoes', 'select,insert,update')
     or has_table_privilege('anon', 'public.push_enviados', 'select,insert,update,delete,truncate') then
    raise exception 'FALHA: anon tem privilégio nas tabelas de avisos';
  end if;
  if has_table_privilege('authenticated', 'public.push_enviados', 'select,insert,update,delete,truncate') then
    raise exception 'FALHA: authenticated tem privilégio em push_enviados';
  end if;
  if has_column_privilege('authenticated', 'public.push_inscricoes', 'user_id', 'insert,update') then
    raise exception 'FALHA: authenticated pode escolher o dono da inscrição';
  end if;
  if has_function_privilege('anon', 'public.push_lembretes(text[], text, text)', 'execute')
     or has_function_privilege('authenticated', 'public.push_lembretes(text[], text, text)', 'execute') then
    raise exception 'FALHA: anon ou authenticated pode chamar push_lembretes';
  end if;

  insert into auth.users (id, aud, role, email) values
    (a, 'authenticated', 'authenticated', 'teste-push-a@exemplo.invalid'),
    (b, 'authenticated', 'authenticated', 'teste-push-b@exemplo.invalid');

  perform set_config('request.jwt.claims', claims_a, true);
  set local role authenticated;
  insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (base || 'a1', p, s, 'America/Sao_Paulo');
  insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (base || 'a1', p, s, 'Europe/Lisbon')
    on conflict (endpoint) do update set endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth, fuso = excluded.fuso;
  select count(*) into n from public.push_inscricoes where user_id = a and fuso = 'Europe/Lisbon';
  if n <> 1 then raise exception 'FALHA: A não conseguiu gravar e atualizar a própria inscrição'; end if;

  foreach ruim in array array['http://fcm.googleapis.com/x', 'https://exemplo.com/x', 'https://fcm.googleapis.com.exemplo.com/x', 'https://malfcm.googleapis.com/x',
    'https://x@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8080/x', 'https://169.254.169.254/x', 'https://exemplo.com/https://fcm.googleapis.com/x'] loop
    begin
      insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (ruim, p, s, 'UTC');
      raise exception 'FALHA: o banco aceitou o endereço %', ruim;
    exception when check_violation then null;
    end;
  end loop;
  foreach ruim in array array['https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://db5p.notify.windows.com/w/?token=x'] loop
    insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (ruim, p, s, 'UTC');
  end loop;
  begin
    insert into public.push_inscricoes (user_id, endpoint, p256dh, auth, fuso) values (b, base || 'x', p, s, 'UTC');
    raise exception 'FALHA: A criou inscrição em nome de B';
  exception when insufficient_privilege then null;
  end;

  for n in 1..12 loop
    insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (base || 'lote' || n, p, s, 'UTC');
  end loop;
  select count(*) into n from public.push_inscricoes;
  if n <> 10 then raise exception 'FALHA: o limite de 10 aparelhos por conta não valeu, há %', n; end if;
  select i.id into de_a from public.push_inscricoes i limit 1;
  select i.endpoint into txt from public.push_inscricoes i where i.id = de_a;

  perform set_config('request.jwt.claims', claims_b, true);
  select count(*) into n from public.push_inscricoes;
  if n <> 0 then raise exception 'FALHA: B leu % inscrição(ões) de A', n; end if;
  update public.push_inscricoes set fuso = 'UTC' where id = de_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: B alterou a inscrição de A'; end if;
  delete from public.push_inscricoes where id = de_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: B apagou a inscrição de A'; end if;
  begin
    insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (txt, p, s, 'UTC')
      on conflict (endpoint) do update set fuso = excluded.fuso;
    raise exception 'FALHA: B tomou a inscrição de A';
  exception when insufficient_privilege then null;
  end;
  insert into public.push_inscricoes (endpoint, p256dh, auth, fuso) values (base || 'b1', p, s, 'UTC');
  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('prefs', 'geral', '{"modCalendario":false}', now()),
    ('item', 'bt', '{"titulo":"B","data":"2026-12-28","lembrete":"10:00"}', now()),
    ('item', 'bc', '{"tipo":"compromisso","titulo":"B","data":"2026-12-28","lembrete":"10:00"}', now());

  perform set_config('request.jwt.claims', claims_a, true);
  insert into public.registros (tipo, id, dados, atualizado_em) values
    ('item', 't1', '{"titulo":"tarefa","data":"2026-12-28","lembrete":"10:00","feito":false,"excluidoEm":null,"notas":"SEGREDO"}', now()),
    ('item', 't2', '{"titulo":"feita","data":"2026-12-28","lembrete":"10:00","feito":true}', now()),
    ('item', 't3', '{"titulo":"na lixeira","data":"2026-12-28","lembrete":"10:00","excluidoEm":"2026-12-27T00:00:00Z"}', now()),
    ('item', 't4', '{"titulo":"outra hora","data":"2026-12-28","lembrete":"11:00"}', now()),
    ('item', 't5', '{"titulo":"outro dia","data":"2026-12-20","lembrete":"10:00"}', now()),
    ('item', 't6', '{"titulo":"sem lembrete","data":"2026-12-28","lembrete":null}', now()),
    ('item', 't7', '{"tipo":"gasto","titulo":"gasto","data":"2026-12-28","lembrete":"10:00"}', now()),
    ('item', 'c1', '{"tipo":"compromisso","titulo":"anual","data":"1990-12-28","lembrete":"10:00","recorrencia":{"freq":"anual","intervalo":1}}', now()),
    ('item', 'c2', '{"tipo":"compromisso","titulo":"antigo","data":"1990-12-28","lembrete":"10:00","recorrencia":null}', now()),
    ('nota', 'n1', '{"titulo":"nota","data":"2026-12-28","lembrete":"10:00"}', now()),
    ('vault', 'v1', '{"titulo":"cofre","data":"2026-12-28","lembrete":"10:00"}', now());
  reset role;

  set local role service_role;
  select string_agg(l.id, ',' order by l.id) into txt from public.push_lembretes(array['10:00'], '2026-12-27', '2026-12-28') l where l.user_id in (a, b);
  if txt is distinct from 'bt,c1,t1' then raise exception 'FALHA: push_lembretes devolveu %', txt; end if;
  select string_agg(row_to_json(l)::text, '') into txt from public.push_lembretes(array['10:00'], '2026-12-27', '2026-12-28') l where l.user_id = a;
  if txt like '%SEGREDO%' then raise exception 'FALHA: push_lembretes devolveu as notas da tarefa'; end if;

  insert into public.push_enviados (inscricao_id, item_id, chave) values (de_a, 't1', '2026-12-28 10:00');
  insert into public.push_enviados (inscricao_id, item_id, chave) values (de_a, 't1', '2026-12-28 10:00') on conflict (inscricao_id, item_id, chave) do nothing;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHA: o mesmo aviso foi reservado duas vezes'; end if;
  reset role;

  set local role anon;
  begin
    select count(*) into n from public.push_inscricoes;
    raise exception 'FALHA: anon consultou push_inscricoes';
  exception when insufficient_privilege then null;
  end;
  reset role;

  perform set_config('request.jwt.claims', claims_a, true);
  set local role authenticated;
  perform public.excluir_minha_conta();
  reset role;
  select count(*) into n from public.push_inscricoes where user_id = a;
  if n <> 0 then raise exception 'FALHA: excluir a conta deixou % inscrição(ões)', n; end if;
  select count(*) into n from public.push_enviados where inscricao_id = de_a;
  if n <> 0 then raise exception 'FALHA: excluir a conta deixou o histórico de envios'; end if;
end;
$$;

select 'Todos os testes dos avisos passaram.' as resultado;

rollback;
