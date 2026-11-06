-- AllNotes: migração de 2026-11-06. Cole tudo no SQL Editor do Supabase e rode UMA vez (é seguro rodar duas: tudo é idempotente).
-- O que faz:
--   1. Remove o código do iPhone (recurso retirado do app): as cinco funções widget_* e a tabela public.tokens_widget.
--   2. Remove o índice registros_usuario_atualizado_idx, que nenhuma consulta usa (registros_usuario_recebido_idx fica).
--   3. Troca public.fotos_da_pessoa() por uma versão atômica (trava de transação por pessoa): dois envios em paralelo
--      não passam do limite de 4 fotos. As políticas fotos_* continuam as mesmas e passam a chamar a função nova.
--   4. Reafirma os limites do bucket 'fotos': 2 MB por arquivo e só image/jpeg (o navegador já grava a foto como JPEG).
-- Depois de rodar, confira com supabase/teste-rls.sql e supabase/teste-fotos.sql (cada um desfaz o que cria).
-- Se o bucket 'fotos' ainda não existe, rode supabase/fotos.sql antes (a parte 4 aqui só atualiza um bucket existente).

begin;

-- 1. Código do iPhone
drop function if exists public.widget_gerar_token();
drop function if exists public.widget_revogar_token();
drop function if exists public.widget_tem_token();
drop function if exists public.widget_resumo(text, date);
drop function if exists public.widget_adicionar(text, text, date);
drop table if exists public.tokens_widget;

-- 2. Índice sem uso
drop index if exists public.registros_usuario_atualizado_idx;

-- 3. Limite de 4 fotos atômico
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

-- 4. Limites do bucket
update storage.buckets
   set file_size_limit = 2097152,
       allowed_mime_types = array['image/jpeg']
 where id = 'fotos';

commit;
