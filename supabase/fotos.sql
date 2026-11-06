-- AllNotes: fotos do widget de fotos do Início. Idempotente: pode colar de novo no SQL Editor depois de schema.sql.
-- Bucket privado 'fotos' (só JPEG, até 2 MB). Cada pessoa só enxerga a própria pasta '<auth.uid()>/'. Nada para anon.
-- O navegador já reduz e regrava a foto como JPEG; as regras abaixo valem mesmo se alguém chamar a API direto.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg'];

drop policy if exists fotos_select on storage.objects;
drop policy if exists fotos_insert on storage.objects;
drop policy if exists fotos_delete on storage.objects;

create policy fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- No máximo 4 objetos por pessoa no bucket. A contagem fica numa função SECURITY DEFINER:
-- uma política que consulta a própria tabela causa "infinite recursion detected in policy".
-- Atômico: VOLATILE, com trava de transação por pessoa. Dois envios paralelos se enfileiram na trava; o segundo conta
-- depois que o primeiro gravou e saiu. A contagem é um comando separado da trava, então ela enxerga a linha recém-confirmada.
create or replace function public.fotos_da_pessoa()
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n bigint;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('fotos:' || auth.uid()::text));
  select pg_catalog.count(*) into n from storage.objects o
   where o.bucket_id = 'fotos'
     and (storage.foldername(o.name))[1] = (select auth.uid())::text;
  return n;
end;
$$;
revoke all on function public.fotos_da_pessoa() from public, anon, authenticated;
grant execute on function public.fotos_da_pessoa() to authenticated;

create policy fotos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.fotos_da_pessoa() < 4
  );

create policy fotos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
