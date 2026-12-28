# Segurança e publicação

Vale quando `js/config.js` está preenchido. Com os campos vazios o app roda só local: sem login, sem rede, sem nada no servidor.

## Ameaças, em resumo

| Ameaça | Defesa |
| --- | --- |
| Uma pessoa ler ou mudar dados de outra | RLS forçada em `public.registros`; prova em `supabase/teste-rls.sql` |
| Notas com HTML ou link perigoso (Markdown) | `App.md.html` escapa tudo antes de formatar; links só http, https e mailto; vídeo só com id validado e só após clique, em iframe com `sandbox`; CSP `frame-src` só com youtube-nocookie.com e player.vimeo.com |
| HTML colado ou arrastado para a nota | `js/editor.js` lê o HTML num documento inerte (`DOMParser`), aproveita só texto, negrito, itálico, riscado, código, listas, títulos e links http, https e mailto, converte para Markdown e desenha pelo mesmo `App.md`. Nada do HTML colado entra na página |
| Visitante sem login mexer no banco | Privilégios de `anon` revogados; políticas só para `authenticated` |
| Script injetado por dado salvo ou importado | Escape com `App.u.esc`, validação na importação e no pull, CSP sem `unsafe-inline` em scripts |
| Link de e-mail interceptado | PKCE: o código só troca por sessão no navegador que pediu o link |
| Descobrir quem tem conta | Mensagens genéricas na tela do app. A API do Auth responde `otp_disabled` para e-mail inexistente, então quem a chama direto distingue os dois casos (passo 7 de "Antes de abrir ao público"). O CAPTCHA do passo 5 dificulta a varredura |
| Relógio errado ou adulterado vencer para sempre | O gatilho do banco troca data mais de 5 minutos no futuro por agora |
| Duas pessoas no mesmo navegador | `localStorage` separado por usuário; Sair apaga o que é da conta |
| Encher o banco | Limite de 256 KB por registro e cota por pessoa de 20 mil registros ativos, 200 mil lápides (`lapides`, contadas à parte) ou 50 MB (`public.uso` e gatilho `registros_cota`). Escrito e coberto por `teste-rls.sql`, mas só vale depois que o teste passar no seu projeto. Contas criadas em massa continuam possíveis: ver CAPTCHA e "Confirm email" abaixo |
| Quem administra o banco ler notas privadas | Vault: título e conteúdo cifrados no navegador; o servidor só guarda texto cifrado. Limites em "Vault" abaixo |

Fora do escopo: navegador ou aparelho comprometido, extensões maliciosas, a própria pessoa alterar os dados dela (o servidor só garante que ela não alcança os dos outros). Fora do Vault, os dados ficam no Supabase sem criptografia de ponta a ponta: quem administra o projeto consegue lê-los.

## O que a RLS garante

Em `public.registros`, com RLS ativa e forçada:

- Uma sessão `authenticated` só lê, insere, altera e apaga linhas com `user_id = auth.uid()`. O `auth.uid()` vem do JWT assinado pelo Supabase, não do JavaScript.
- Linha não pode ser criada com outro `user_id` nem transferida para outra pessoa.
- `anon` não tem privilégio algum na tabela nem na função de exclusão.
- `excluir_minha_conta()` apaga só a linha de quem chama em `auth.users`; os registros somem por `on delete cascade`.

Em `public.uso` (contador da cota), RLS ativa: a pessoa lê só a própria linha e não tem privilégio nem política de escrita. Quem escreve é o gatilho `registros_cota` (`SECURITY DEFINER`, `search_path` vazio). Passando de 20 mil registros ativos, 200 mil lápides ou 50 MB (medidos em `dados::text`), a gravação que aumenta aquele uso falha com `23514` e mensagem `cota_excedida: ...`; encolher ou apagar continua valendo. Os tetos estão na função `registros_cota` em `supabase/schema.sql`. Registros apagados no app viram lápides, que **contam à parte** (`uso.lapides`, teto de 200 mil) e não tomam a vaga dos registros ativos; nada no app remove lápides do servidor, então o teto de lápides é o que limita uma conta com muita exclusão ao longo do tempo.

A RLS não protege contra quem tem a chave `service_role` ou a senha do banco: esses ignoram todas as políticas.

## O que a chave anon significa

A chave `anon` (ou `publishable`) é pública. Vai no `js/config.js`, fica visível para qualquer visitante e pode ser versionada. Sozinha ela não dá acesso a dados: só identifica o projeto, e quem manda é a RLS.

**A chave `service_role` (ou `sb_secret_...`) nunca entra no cliente nem no repositório.** Ela ignora a RLS e abre todas as contas. O app recusa iniciar se reconhecer uma chave secreta em `js/config.js`. Se uma delas vazar, gere outra no painel imediatamente.

## Recurso do iPhone removido

O código pessoal do widget e do atalho do iPhone (`tokens_widget`, funções `widget_*`, pasta `iphone/`, seção de Ajustes) foi retirado. Em um projeto que já rodou o `schema.sql` antigo, rode `supabase/migracao-2026-11-06.sql`: ela apaga as funções e a tabela. Sem a migração, as funções `widget_*` continuam chamáveis por `anon` com código válido, então **rode-a** (ela também desfaz os códigos já gerados, que passam a não valer).

## Notas e pastas (texto aberto)

A seção Notas guarda título, texto e nomes de pasta em texto legível no banco, como as tarefas; quem administra o banco pode ler. Os quadros também: nome, textos, links, rótulos e posição de cada card e seta ficam legíveis no banco, no tipo `painel`. O PNG e o `.canvas` exportados saem do app em texto aberto, com o conteúdo das notas e tarefas do quadro. Um `.canvas` importado é tratado como hostil: até 2 MB, só campos conhecidos, endereço só `http` ou `https`, ids sempre novos, e nada dele é carregado da internet. Senhas e outros segredos vão no Vault. A política de privacidade e os termos dizem isso, e `VERSAO_TERMOS` pede novo aceite.

**Passo obrigatório antes de publicar esta versão num projeto existente:** rode de novo `supabase/schema.sql` (idempotente) e depois `supabase/teste-rls.sql`. É o que acrescenta `pasta` e `nota` à restrição `registros_tipo_valido`. Sem isso as notas funcionam no navegador, não sincronizam, e a tela Notas avisa; depois de rodar o SQL, recarregar a página envia o que ficou.

## Vault (notas cifradas no navegador)

**Passo obrigatório ao atualizar um projeto existente:** rode de novo `supabase/schema.sql` (idempotente) no SQL Editor e depois `supabase/teste-rls.sql`. É o que acrescenta `vaultmeta` e `vault` à restrição `registros_tipo_valido`. Sem isso o banco recusa as linhas com `23514`: o Vault funciona neste navegador, nada se perde, e a tela avisa para rodar o SQL. Ao recarregar a página depois de rodar, o que foi recusado sobe sozinho.

**Como funciona:** PBKDF2-SHA-256 com 600 mil iterações e salt aleatório de 16 bytes deriva uma chave AES-GCM de 256 bits não extraível. Cada cifragem usa IV aleatório de 12 bytes novo, e o id da nota entra como dado autenticado. Um verificador cifrado separa senha errada de dado bom. Valor de `iter` abaixo de 600 mil (ou acima de 2 milhões) é recusado na importação e no pull; acima de 600 mil, a tela de destravar avisa que o parâmetro é incomum, porque um `iter` adulterado deixa cada tentativa mais lenta. Antes de cifrar, o JSON da nota é completado com espaços até um múltiplo de 256 bytes, para o tamanho visível no servidor ser só aproximado.

**O que a tela promete** (e só isso): título e conteúdo são cifrados neste navegador; o servidor guarda só texto cifrado; a proteção depende da força da senha e vale contra quem lê o banco, não contra quem altera o app publicado; sem a senha ficam visíveis datas, quantidade e tamanho aproximado das notas e quando a senha foi trocada. Os textos de `js/vault.js` seguem esta seção: quem mudar uma regra aqui muda a frase lá, em português e em inglês.

**O que protege**

- Quem administra o banco, quem lê um backup ou um vazamento dele, e quem abre o `localStorage` ou um arquivo exportado não leem título nem conteúdo. A segurança depende da força da senha: quem tem o texto cifrado pode tentar adivinhar offline, e o custo por tentativa é o do PBKDF2.
- Texto cifrado alterado, truncado ou movido de uma nota para outra não abre: a nota aparece como ilegível, sem derrubar a tela e sem ser apagada.
- Com o Vault travado (por botão, depois de 1 a 30 minutos sem usar a tela do Vault, ao sair da conta ou ao recarregar; com "Imediatamente", assim que a pessoa sai da tela do Vault, troca de aba ou de janela), o app descarta a referência à chave e ao texto aberto, e limpa a tela. Mexer em outras telas do app não conta como uso: ao sair da tela do Vault o texto decifrado é descartado na hora e a chave trava em até 1 minuto (ou no tempo escolhido, se for menor). Travar pelo botão trava também as outras abas abertas neste navegador (`BroadcastChannel`); a trava por tempo ou por "Imediatamente" de uma aba trava as outras que estão escondidas ou sem foco. O tempo escolhido vale só para este aparelho: não sincroniza, para o servidor ou outro aparelho não conseguir trocar "Imediatamente" por 30 minutos. Se a meta do Vault mudar (salt, `iter` ou verificador) enquanto ele está aberto, ele trava.
- Ao esconder a aba, mesmo sem travar, a lista, a busca e a nota aberta ficam invisíveis (classe `vault-oculto` no `<html>`), para a miniatura do alternador de apps não mostrar o texto. Isso depende de o sistema tirar a miniatura depois do evento, o que não é garantido. Título e texto da nota têm `spellcheck`, `autocorrect` e `autocapitalize` desligados, para o corretor e o teclado não aprenderem o que se digita (o teclado pode ignorar).
- A prévia usa `App.md.html(texto, { videos: false })`: nada no Vault cria conexão com terceiros sozinho. Um link só abre se a pessoa clicar nele, com `noreferrer`.
- O texto aberto não vai para busca global, Início, Gastos, menu de contexto, avisos nem Lixeira.

**O que não protege**

- **Esquecer a senha perde o conteúdo para sempre.** Não há recuperação por ninguém.
- **O código vem do servidor.** Quem controla a hospedagem pode entregar um JavaScript que copia a senha na próxima abertura. Isto protege contra leitura do banco, não contra quem altera o app publicado. Origem própria (passo 2 de "Antes de abrir ao público") importa mais aqui.
- Aparelho ou navegador comprometido, extensão maliciosa e script injetado na página enquanto o Vault está destravado. JavaScript também não garante apagar a memória: "limpar" significa soltar as referências, e o coletor de lixo decide quando.
- Metadados continuam em claro: id de cada nota (que embute a data de criação), datas, `salt` e `iter` de cada nota (que mostram quando houve troca de senha), quantidade de notas e tamanho aproximado do conteúdo, em degraus de 256 bytes.
- Importar ou restaurar um arquivo mais antigo remove as notas do Vault que ele não tem (viram lápides em todos os aparelhos). A confirmação conta quantas; a única volta é "Restaurar cópia". Dados anônimos com Vault, ao entrar em conta que já tem Vault, não são juntados: a pergunta avisa e permite exportar a cópia.
- Markdown: linha com mais de 20000 caracteres sai como texto escapado, sem formatação, para a aba não travar.
- O servidor não lê, mas pode apagar notas ou devolver uma versão antiga de uma nota ou da meta (salt, `iter`, verificador). Cada navegador guarda a maior data já vista de cada nota e da meta, e os salts já substituídos: versão mais velha que a vista é ignorada com aviso e a daqui sobe de novo; meta que volta para um salt substituído (o truque de fazer a pessoa digitar a senha antiga depois de trocá-la) é ignorada com aviso. Isso só vale no navegador que já viu a versão nova: um navegador novo aceita o que o servidor entregar. Se foi a própria pessoa que importou um arquivo antigo em outro aparelho, este aparelho avisa e mantém o seu Vault; importar o mesmo arquivo aqui resolve. "Apagar Vault" pede a palavra e uma segunda confirmação; com o Vault aberto pede também a senha, só para evitar engano (não é proteção, porque travado ele apaga sem ela, e a tela diz isso), e antes de apagar o app chama `backup()`. A cópia volta por "Restaurar cópia", neste navegador, enquanto outra importação, restauração ou exclusão do Vault não a substituir; a tela diz isso em vez de "não há como desfazer". Com o Vault travado apaga sem a senha: é a única saída de quem a esqueceu, e a confirmação diz isso.
- Mais novo vence, por nota. Uma edição offline feita com a senha antiga em outro aparelho, depois de "Trocar senha", pode subir por cima da versão recifrada. Como cada nota guarda o `salt` e o `iter` da chave que a cifrou, ela não se perde: aparece como "precisa da senha antiga", e quem lembra a senha antiga a reabre e a recifra com a atual. Trocar senha deixa essas notas como estão e nunca é bloqueada por elas. Notas de versões anteriores, sem `salt` próprio, valem a meta atual. Se uma delas não abre na hora da troca, ela recebe o `salt` e o `iter` da meta anterior e passa a aparecer como "precisa da senha antiga", em vez de ficar ilegível para sempre (nada é apagado).
- Um rascunho aberto e alterado é cifrado e salvo ao travar por tempo, por Imediatamente ou por Vault trocado em outro aparelho; se a nota já existe com outra chave, o rascunho vira nota nova. Travar pelo botão, ao sair da conta ou ao recarregar não salva rascunho: cifrar é assíncrono e não termina a tempo quando a página fecha. Por isso, com rascunho alterado, recarregar ou fechar a aba pede confirmação do navegador (`beforeunload`). O Safari do iPhone não mostra essa pergunta.
- **Senha fraca.** O servidor guarda `salt`, `iter` e o verificador: quem os obtém tenta senhas offline, sem limite. Ao criar ou trocar a senha, o app exige 12 caracteres e recusa senhas repetitivas (menos de 4 símbolos distintos ou um bloco repetido, como `aaaaaaaaaaaa`), as de uma lista local de cerca de 400 senhas comuns (`js/senhas-comuns.js`, com troca simples de `@`, `$`, `0`, `1`, `3` etc. por letras e sem os dígitos das pontas) e sequências de letras, números ou teclado (`qwertyuiop12`, `1234567890ab`). Recusa também nome ou palavra com número nas pontas (`joaosilva1990`, `Maria.Jose.123`): com menos de 4 palavras, a parte que sobra sem separadores e sem os números e símbolos das pontas precisa ter 16 letras, misturar outros caracteres no meio ou ter 8 letras ou mais com maiúsculas e minúsculas que não formem nomes (`KxVbQzJwPtHm` passa, `JoaoSilva1990` não); só números ou símbolos precisam de 20. Um medidor diz o motivo e sugere uma frase de 4 palavras. Isso barra o óbvio, não mede entropia: uma senha que passa ainda pode ser fraca. Senha criada antes dessa regra continua abrindo; a regra vale só para criar e trocar. Os campos usam `autocomplete="new-password"` e `current-password`, com um usuário oculto fixo ("AllNotes Vault"), para o gerenciador de senhas guardar a frase; há botão "Mostrar".
- A cópia de segurança da última importação (`organizador-v3-backup:<uid>`) e arquivos exportados guardam o texto cifrado de antes. Trocar a senha não recifra essas cópias nem as de aparelhos ainda sem sincronizar: quem tem uma delas e a senha antiga ainda abre as notas daquela época. A folha de trocar senha e o aviso no fim da troca dizem isso, para quem troca porque a senha vazou.

## Google Calendar (opcional, `js/gcal.js`)

Desligado por padrão: só aparece "Conectar" se `App.CONFIG.googleClientId` (`js/config.js`, público) estiver preenchido.

- **Token** do Google (OAuth, modelo de token do Google Identity Services, escopo único `https://www.googleapis.com/auth/calendar.app.created`) fica só numa variável do módulo: nunca em `localStorage`, nunca em prefs, nunca sincronizado nem exportado. Recarregar a página o perde; a renovação tenta primeiro sozinha, em silêncio (`prompt: ''`); se o Google exigir uma janela, a tentativa falha e aparece o aviso "Reconectar Google Calendar", que pede uma ação da pessoa. Desconectar chama `google.accounts.oauth2.revoke`.
- **Em prefs** só `gcal: { ativo, calendario }`, com `calendario` = id da agenda "AllNotes" criada pelo app (`''` até existir; nunca `'primary'`) (sincroniza como as outras prefs; a normalização e o pull descartam qualquer outro formato). Em cada tarefa, `gcalId` (`[A-Za-z0-9_-]{1,1024}`, validado na importação, no pull e na normalização; inválido é descartado).
- **O que sai do aparelho**: título, notas (texto, até 8000 caracteres), data e hora das tarefas com data criadas ou editadas depois de conectar, para a agenda "AllNotes" que o app cria na conta Google da própria pessoa (o escopo `calendar.app.created` não alcança o calendário principal nem os eventos pessoais). Notas do Vault e tarefas anteriores à conexão nunca são enviadas. Eventos já criados continuam no Google ao desconectar.
- **CSP** acrescentou: `script-src https://accounts.google.com/gsi/client`, `connect-src https://www.googleapis.com https://accounts.google.com/gsi/` e `frame-src https://accounts.google.com/gsi/`. O script do Google só é carregado ao conectar ou renovar (elemento criado em `js/gcal.js`, nunca inline). Quem não usa a integração pode remover essas três entradas.
- **Riscos**: o token vale enquanto a página vive (XSS roubaria o token; por isso a CSP sem script inline e o escape de tudo); a fila de envios pendentes é só memória, então recarregar com envios pendentes os perde (a tarefa fica sem evento e não é reenviada). Dois aparelhos com a integração ligada podem, numa corrida, criar dois eventos para a mesma tarefa recém-criada; tarefas que chegam da nuvem com mais de 2 minutos não geram evento.

## Avisos com o app fechado (opcional, `docs/PUSH.md`)

- **O Worker `allnotes-push` guarda a `service_role`**, que ignora a RLS e abre todas as contas. Ela e a chave privada VAPID ficam só como segredos do Worker, digitados pelo dono. O Worker não tem endereço público: só o agendamento o executa. Quem entrar na conta da Cloudflare e publicar código nele alcança o banco inteiro, inclusive o texto cifrado do Vault. Use verificação em duas etapas nessa conta.
- **O que o Worker lê:** `push_inscricoes`, `push_enviados` e a função `push_lembretes`, que devolve só itens com lembrete na hora, sem notas. Nenhuma consulta toca no Vault.
- **Endereço de envio (SSRF):** só `https`, porta padrão, em `fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.push.apple.com` e `*.notify.windows.com`. O banco recusa o resto, o Worker confere de novo e não segue redirecionamento.
- **Tela bloqueada:** o aviso mostra o título do item. Ajustes diz isso antes de ligar.
- **Aparelho perdido:** "Sair dos outros aparelhos" apaga também as inscrições deles. Trocar de conta no mesmo navegador cancela a inscrição anterior.
- **Registros do Worker:** só contagens e códigos de erro, sem título, endereço ou id.

## Configuração, nesta ordem

1. Crie o projeto em [supabase.com](https://supabase.com). Guarde a senha do banco fora do repositório.
2. No **SQL Editor**, cole e execute `supabase/schema.sql`. Pode executar de novo depois de alterar: é idempotente.
3. No **SQL Editor**, cole e execute `supabase/teste-rls.sql`. Sucesso é terminar sem erro. Uma mensagem `FALHA: ...` significa que **o app não pode ser aberto ao público** até a causa ser corrigida. O script desfaz tudo o que cria.
4. Em **Authentication > URL Configuration**:
   - **Site URL**: `https://notes.emanon.com.br`.
   - **Redirect URLs**: a mesma URL exata, sem curinga. Inclua `http://localhost:8080/` só se for testar localmente e retire antes de abrir ao público.
5. Em **Authentication > Providers > Email**: mantenha e-mail ligado, ligue **Confirm email** e defina **Email OTP Expiration** em 3600 segundos ou menos. Desligue **anonymous sign-ins** e os provedores que não usa.
6. Em **Authentication > Rate Limits**: revise os limites de envio de e-mail e de verificação. O app mostra uma mensagem amigável quando o limite é atingido e espera 60 segundos entre reenvios, mas quem protege de verdade é o servidor.
7. Em **Authentication > SMTP Settings**: configure um SMTP próprio. O mailer embutido tem cota muito baixa e não serve para produção. Configure SPF e DKIM no domínio remetente.
8. Em **Project Settings > API**, copie a Project URL e a chave pública para `js/config.js`:
   ```js
   App.CONFIG = { supabaseUrl: 'https://SEU-PROJETO.supabase.co', supabaseAnonKey: 'SUA-CHAVE-PUBLICA' };
   ```
9. Publique e teste com dois e-mails, em dois navegadores: dados de um não aparecem no outro; edição em um chega no outro; excluir a conta remove tudo.

## Álbum de fotos removido

O app não usa mais o Storage. Num projeto que já rodou o antigo `fotos.sql`, confirme que `select count(*) from storage.objects where bucket_id = 'fotos';` devolve 0, rode o SQL abaixo e apague o bucket `fotos` em **Storage**.

```sql
drop policy if exists fotos_select on storage.objects;
drop policy if exists fotos_insert on storage.objects;
drop policy if exists fotos_delete on storage.objects;
drop function if exists public.fotos_da_pessoa();
```

## Antes de abrir ao público

Nada abaixo foi executado por quem escreveu este arquivo: o código e o SQL foram revisados só por leitura, e `schema.sql` e `teste-rls.sql` (inclusive a parte da cota e a do código do iPhone) ainda não rodaram em um projeto real. O widget e o atalho também não foram testados em um iPhone. Os itens 1 a 7 dependem da sua configuração e devem ser feitos nesta ordem. Marque cada um só depois de ver o resultado.

1. [x] **Esquema e prova no seu projeto.** Feito em 2026-12-10 no projeto novo (São Paulo): schema e teste-rls ("Todos os testes de RLS passaram."). Execute `supabase/schema.sql` e depois `supabase/teste-rls.sql`. Sucesso é o resultado `Todos os testes de RLS passaram.` sem nenhum `FALHA: ...`. Repita depois de qualquer alteração do esquema. Se falhar, não siga.
2. [x] **Origem própria para o app (achado 9).** Feito: Cloudflare Pages, projeto `allnotes`, em `notes.emanon.com.br`, com cabeçalhos de segurança em `_headers`. Publique em conta dedicada do GitHub só para isto, ou em domínio próprio. Em `usuario.github.io/organizador/` o app divide a origem com todos os outros sites Pages da mesma conta: qualquer um deles lê o `localStorage` (token e dados) e a CSP `script-src 'self'` aceita scripts desses sites. Se essa conta publica só o AllNotes, o risco não existe, mas confirme. Depois ajuste **Site URL** e **Redirect URLs** (passo 4 de "Configuração") para a URL final.
3. [x] **Host exato do Supabase na CSP (achado 9).** Feito: o `connect-src` de `index.html` (linha 5) já traz `https://kgrunopfeyzrurlwelsc.supabase.co`, sem curinga e sem `wss:` (o app não usa realtime). Ao trocar de projeto ou usar domínio próprio no Supabase, troque esse host em `connect-src` e confira no console do navegador, depois de entrar e editar um item, que não há erro de CSP.
3b. [x] **Cadastro fechado.** Feito e conferido pela API em 2026-12-10: `disable_signup=true`, `POST /auth/v1/signup` responde `signup_disabled`, link para e-mail inexistente responde `otp_disabled` e o app mostra a mesma mensagem neutra. Google ligado no provedor, e só entra quem já foi criado. Desligue **Allow new users to sign up** e crie as pessoas à mão, como descrito em [docs/CONVITES.md](docs/CONVITES.md). O app já pede o link com `shouldCreateUser: false`. Anote aqui o resultado dos quatro testes de aceitação.
4. [x] **Confirm email ligado (achado 12).** Conferido: `mailer_autoconfirm=false` na API. **Authentication > Providers > Email > Confirm email**. Sem isso, um cadastro com senha pode devolver sessão sem provar a posse do e-mail, e cada conta assim conta na cota e no abuso.
5. [ ] **CAPTCHA no Auth (achado 12).** Hoje não há. Qualquer pessoa com a chave pública pode chamar `/auth/v1/otp` para endereços de terceiros, gastar a cota de e-mail e criar linhas em `auth.users`; se o limite de envio for do projeto todo, ninguém mais consegue entrar (comportamento do Supabase não verificado).
   - **O que ligar:** **Authentication > Attack Protection > Enable CAPTCHA protection**, com hCaptcha ou Cloudflare Turnstile; a chave secreta do provedor vai no painel do Supabase, nunca no repositório.
   - **O que ainda é código (não feito):** carregar o widget do provedor, pegar o token e passá-lo em `options.captchaToken` na chamada `signInWithOtp` de `js/conta.js` (função `enviarLink`, `js/conta.js:120-123`). A CSP precisa liberar o script do widget (`script-src`), o `frame-src` e o `connect-src` do provedor.
   - **Ordem:** faça a mudança de código **antes** de ligar o CAPTCHA no painel. Ligado sem o token, o Auth recusa todo pedido de link e ninguém consegue entrar.
6. [x] **Limites e e-mail.** Feito em 2026-12-10: SMTP próprio com Resend no subdomínio `mail.emanon.com.br` (DKIM, SPF e MX verificados, DMARC `p=reject` herdado do domínio raiz), limite de 30 e-mails por hora e 60 s entre e-mails ao mesmo usuário. O e-mail do link chega em segundos, em português, na caixa de entrada (testado com duas contas). Passo a passo em `docs/EMAILS.md`. SMTP próprio configurado, SPF e DKIM no domínio remetente, link de e-mail testado de ponta a ponta em dois navegadores, **Rate Limits** de envio revisados, Redirect URLs só com a URL de produção.
7. [x] **Testes contra a API do Auth (achado 12).** Feito em 2026-12-10: cadastro direto responde `signup_disabled`; link para e-mail inexistente responde `otp_disabled` e o app mostra a mesma mensagem neutra; Google com conta fora da lista de testadores é recusado (`access_denied`); login por link funcionou com duas contas criadas à mão. Detalhes originais do teste abaixo. Rode no seu projeto, com um e-mail seu que não tenha conta, e anote o resultado.
   - **Cadastro com senha.** `curl -s -X POST 'https://SEU-PROJETO.supabase.co/auth/v1/signup' -H 'apikey: SUA-CHAVE-PUBLICA' -H 'Content-Type: application/json' -d '{"email":"voce+teste1@seudominio.com","password":"Teste-1234-abcd"}'`. Esperado com **Confirm email** ligado: resposta **sem** `access_token`. Se vier `access_token`, a posse do e-mail não está sendo exigida; corrija antes de abrir. Também verifique se isso criou conta sem passar pelo aceite dos termos: criou, e o app pede o aceite na primeira abertura (`js/conta.js`, `executarPosPull`), mas a conta existe do lado do servidor. Apague o usuário de teste em **Authentication > Users**.
   - **Descoberta de e-mails.** Chame `/auth/v1/otp` com `{"email":"...","create_user":false}` uma vez para um e-mail que **tem** conta e outra para um que **não tem**, e compare status, corpo e tempo da resposta. Se forem diferentes, qualquer pessoa descobre quem usa o app, e a frase "o login nunca diz se o e-mail existe" não vale para a API. O app em si usa `shouldCreateUser: false` e mostra a mesma mensagem nos dois casos.
   - **Senha definida por terceiro.** Se o cadastro com senha estiver aberto, confirme com dois e-mails seus que quem cadastra uma senha para um e-mail ainda não confirmado não consegue entrar nele depois que o dono confirma pelo link. Sem esse teste, não conte com isso.

Também antes de abrir:

- [ ] Nenhuma chave secreta no repositório nem no histórico do git.
- [ ] `termos.html` e `privacidade.html` sem marcadores `[...]` pendentes (hoje há: controlador, contato, região do banco, prazos e meio de aviso; ver `LEGAL-PENDENCIAS.md`) e revisados por quem responde por eles. Ao mudar qualquer um, suba `VERSAO_TERMOS` em `js/conta.js`: quem já está logado vê a tela "Os termos mudaram" na próxima abertura e precisa aceitar de novo.
- [ ] Backups do projeto revisados.
- [ ] Monitoramento de uso definido. A cota por pessoa limita cada conta, não o número de contas. Para ver as maiores:
  ```sql
  select user_id, linhas, bytes from public.uso order by bytes desc limit 20;
  ```

## Limites conhecidos

- **Cabeçalhos HTTP vêm de `_headers` (Cloudflare Pages):** CSP completa (a mesma da `<meta>` do `index.html`, mais `frame-ancestors 'none'`), HSTS de um ano sem `includeSubDomains`, `nosniff`, sem referrer, `X-Frame-Options: DENY` e permissões fechadas. Endereços `pages.dev` redirecionam para o domínio próprio em `js/tema-inicial.js`.
- **A CSP entregue já usa o host exato do projeto Supabase** (passo 3 de "Antes de abrir ao público"), sem curinga. Outro projeto, domínio próprio no Supabase ou Supabase local exige trocar ou acrescentar o endereço em `connect-src`.
- **Edição simultânea em dois aparelhos: vale a que for enviada por último.** Quando o banco já tem uma versão com data maior que a da edição enviada (outro aparelho, ou relógio atrasado), o app lê a linha por id e, se o conteúdo for diferente, regrava a edição local com data acima da do banco para o texto digitado não se perder. Em compensação, uma edição antiga feita offline pode sobrescrever uma mais nova feita em outro aparelho. Linha apagada no banco continua valendo: a exclusão vence.
- **Cota:** nada remove lápides do servidor. Elas contam à parte (teto de 200 mil por pessoa) e não ocupam a vaga dos 20 mil registros ativos, mas uma conta com exclusões sem fim chega ao teto de lápides, e aí nenhuma exclusão nova sobe (os dados seguem no navegador). Limpar lápides antigas é trabalho futuro.
- **Importar ou restaurar substitui tudo, em todos os aparelhos.** O app mostra as contagens (apaga, mantém, novos) e só troca depois da confirmação. Guarda uma única cópia, a do estado anterior à última troca (`organizador-v3-backup:<uid>`), restaurável em Ajustes; se o navegador estiver sem espaço, a cópia pode não caber e o app avisa.
- **`style-src 'unsafe-inline'` continua ligado**, porque as visões usam `style=` para cores e posições. A validação de `cor` e de ids fecha a entrada desses valores.
- **O link de e-mail precisa abrir no navegador que o pediu** (PKCE). Em outro navegador a pessoa vê um aviso e pede um novo. Filtros de e-mail corporativos que visitam links podem consumi-lo antes dela; nesse caso também aparece o aviso.
- **Login não funciona em `file://`:** o retorno do e-mail precisa de uma URL real. Sem conta, prefira `iniciar.bat`, que abre em `http://localhost:8080`.
- **Dados locais ficam em `localStorage` sem criptografia.** Quem usa o mesmo perfil do navegador pode lê-los enquanto a conta não sair. Sair apaga os dados da conta, mas a cópia anônima de antes do login (`organizador-v3-anonimo-backup`, ou `organizador-v3` se a resposta foi Não) continua no navegador, porque já estava lá antes da conta. Excluir a conta que respondeu Sim apaga também a cópia anônima; com Não, `organizador-v3` fica.

- Entrar com Google: o Supabase guarda o `provider_token` (escopo `calendar.app.created`, vale 1 hora) dentro da sessão em `localStorage`, como a própria sessão. O app só usa esse token no retorno do botão e não o reaproveita depois.
