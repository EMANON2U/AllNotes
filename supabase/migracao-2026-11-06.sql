-- AllNotes: migração de 2026-11-06. Cole tudo no SQL Editor do Supabase e rode UMA vez (é seguro rodar duas: tudo é idempotente).
-- O que faz:
--   1. Remove o código do iPhone (recurso retirado do app): as cinco funções widget_* e a tabela public.tokens_widget.
--   2. Remove o índice registros_usuario_atualizado_idx, que nenhuma consulta usa (registros_usuario_recebido_idx fica).
-- Depois de rodar, confira com supabase/teste-rls.sql (desfaz o que cria).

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

commit;
