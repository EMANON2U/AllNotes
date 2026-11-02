-- AllNotes: fotos do widget do Início. Idempotente: pode colar de novo no SQL Editor depois de schema.sql.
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
create or replace function public.fotos_da_pessoa()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*) from storage.objects o
   where o.bucket_id = 'fotos'
     and (storage.foldername(o.name))[1] = (select auth.uid())::text;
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
