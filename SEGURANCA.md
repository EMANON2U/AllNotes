# Segurança e publicação

Vale quando `js/config.js` está preenchido. Com os campos vazios o app roda só local: sem login, sem rede, sem nada no servidor.

## Ameaças, em resumo

| Ameaça | Defesa |
| --- | --- |
| Uma pessoa ler ou mudar dados de outra | RLS forçada em `public.registros`; prova em `supabase/teste-rls.sql` |
| Visitante sem login mexer no banco | Privilégios de `anon` revogados; políticas só para `authenticated` |
| Script injetado por dado salvo ou importado | Escape com `App.u.esc`, validação na importação e no pull, CSP sem `unsafe-inline` em scripts |
| Link de e-mail interceptado | PKCE: o código só troca por sessão no navegador que pediu o link |
| Descobrir quem tem conta | Mensagens genéricas; o login nunca diz se o e-mail existe |
| Relógio errado ou adulterado vencer para sempre | O gatilho do banco troca data mais de 5 minutos no futuro por agora |
| Duas pessoas no mesmo navegador | `localStorage` separado por usuário; Sair apaga o que é da conta |
| Encher o banco | Limite de 256 KB por registro. **Não há limite de linhas por usuário**: ver "Antes de abrir ao público" |

Fora do escopo: navegador ou aparelho comprometido, extensões maliciosas, a própria pessoa alterar os dados dela (o servidor só garante que ela não alcança os dos outros). Os dados ficam no Supabase sem criptografia de ponta a ponta: quem administra o projeto consegue lê-los.

## O que a RLS garante

Em `public.registros`, com RLS ativa e forçada:

- Uma sessão `authenticated` só lê, insere, altera e apaga linhas com `user_id = auth.uid()`. O `auth.uid()` vem do JWT assinado pelo Supabase, não do JavaScript.
- Linha não pode ser criada com outro `user_id` nem transferida para outra pessoa.
- `anon` não tem privilégio algum na tabela nem na função de exclusão.
- `excluir_minha_conta()` apaga só a linha de quem chama em `auth.users`; os registros somem por `on delete cascade`.

A RLS não protege contra quem tem a chave `service_role` ou a senha do banco: esses ignoram todas as políticas.

## O que a chave anon significa

A chave `anon` (ou `publishable`) é pública. Vai no `js/config.js`, fica visível para qualquer visitante e pode ser versionada. Sozinha ela não dá acesso a dados: só identifica o projeto, e quem manda é a RLS.

**A chave `service_role` (ou `sb_secret_...`) nunca entra no cliente nem no repositório.** Ela ignora a RLS e abre todas as contas. O app recusa iniciar se reconhecer uma chave secreta em `js/config.js`. Se uma delas vazar, gere outra no painel imediatamente.

## Configuração, nesta ordem

1. Crie o projeto em [supabase.com](https://supabase.com). Guarde a senha do banco fora do repositório.
2. No **SQL Editor**, cole e execute `supabase/schema.sql`. Pode executar de novo depois de alterar: é idempotente.
3. No **SQL Editor**, cole e execute `supabase/teste-rls.sql`. Sucesso é terminar sem erro. Uma mensagem `FALHA: ...` significa que **o app não pode ser aberto ao público** até a causa ser corrigida. O script desfaz tudo o que cria.
4. Em **Authentication > URL Configuration**:
   - **Site URL**: a URL do GitHub Pages, por exemplo `https://usuario.github.io/organizador/`.
   - **Redirect URLs**: a mesma URL exata, sem curinga. Inclua `http://localhost:8080/` só se for testar localmente e retire antes de abrir ao público.
5. Em **Authentication > Providers > Email**: mantenha e-mail ligado e defina **Email OTP Expiration** em 3600 segundos ou menos. Desligue **anonymous sign-ins** e os provedores que não usa.
6. Em **Authentication > Rate Limits**: revise os limites de envio de e-mail e de verificação. O app mostra uma mensagem amigável quando o limite é atingido e espera 60 segundos entre reenvios, mas quem protege de verdade é o servidor.
7. Em **Authentication > SMTP Settings**: configure um SMTP próprio. O mailer embutido tem cota muito baixa e não serve para produção. Configure SPF e DKIM no domínio remetente.
8. Em **Project Settings > API**, copie a Project URL e a chave pública para `js/config.js`:
   ```js
   App.CONFIG = { supabaseUrl: 'https://SEU-PROJETO.supabase.co', supabaseAnonKey: 'SUA-CHAVE-PUBLICA' };
   ```
9. Publique e teste com dois e-mails, em dois navegadores: dados de um não aparecem no outro; edição em um chega no outro; excluir a conta remove tudo.

## Antes de abrir ao público

- [ ] `teste-rls.sql` passou neste projeto, depois da última alteração do esquema.
- [ ] Nenhuma chave secreta no repositório nem no histórico do git.
- [ ] SMTP próprio configurado e link de e-mail testado de ponta a ponta.
- [ ] Redirect URLs só com a URL de produção.
- [ ] `termos.html` e `privacidade.html` publicados e revisados. Ao mudar qualquer um, suba `VERSAO_TERMOS` em `js/conta.js`.
- [ ] Limites de envio de e-mail e backups do projeto revisados.
- [ ] Monitoramento de uso do banco definido. Não há cota de linhas por usuário: uma conta mal-intencionada pode ocupar espaço. Para ver as maiores:
  ```sql
  select user_id, count(*), sum(octet_length(dados::text)) as bytes
  from public.registros group by user_id order by bytes desc limit 20;
  ```

## Limites conhecidos

- **GitHub Pages não define cabeçalhos HTTP.** A CSP vai por `<meta>` no `index.html`, o que deixa `frame-ancestors` sem efeito: outro site pode embutir o app num iframe (clickjacking), e não há HSTS nem `X-Content-Type-Options` definidos pelo app. Para ter esses cabeçalhos, publique atrás de um CDN ou host que permita configurá-los.
- **A CSP só cobre `*.supabase.co`.** Domínio próprio no Supabase ou Supabase local exige acrescentar o endereço em `connect-src`.
- **`style-src 'unsafe-inline'` continua ligado**, porque as visões usam `style=` para cores e posições. A validação de `cor` e de ids fecha a entrada desses valores.
- **O link de e-mail precisa abrir no navegador que o pediu** (PKCE). Em outro navegador a pessoa vê um aviso e pede um novo. Filtros de e-mail corporativos que visitam links podem consumi-lo antes dela; nesse caso também aparece o aviso.
- **Login não funciona em `file://`:** o retorno do e-mail precisa de uma URL real. Sem conta, prefira `iniciar.bat`, que abre em `http://localhost:8080`.
- **Dados locais ficam em `localStorage` sem criptografia.** Quem usa o mesmo perfil do navegador pode lê-los enquanto a conta não sair. Sair apaga os dados da conta, mas a cópia anônima de antes do login (`organizador-v3-anonimo-backup`, ou `organizador-v3` se a resposta foi Não) continua no navegador, porque já estava lá antes da conta.
