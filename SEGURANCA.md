# Segurança e publicação

Vale quando `js/config.js` está preenchido. Com os campos vazios o app roda só local: sem login, sem rede, sem nada no servidor.

## Ameaças, em resumo

| Ameaça | Defesa |
| --- | --- |
| Uma pessoa ler ou mudar dados de outra | RLS forçada em `public.registros`; prova em `supabase/teste-rls.sql` |
| Uma pessoa ler, gravar ou apagar fotos de outra | Bucket privado, políticas só para `authenticated` na pasta do próprio `auth.uid()`, 4 objetos por pessoa; prova em `supabase/teste-fotos.sql`. O navegador valida, reduz e regrava como JPEG (sem metadados); o servidor aceita só `image/jpeg` até 2 MB |
| Notas com HTML ou link perigoso (Markdown) | `App.md.html` escapa tudo antes de formatar; links só http, https e mailto; vídeo só com id validado e só após clique, em iframe com `sandbox`; CSP `frame-src` só com youtube-nocookie.com e player.vimeo.com |
| Visitante sem login mexer no banco | Privilégios de `anon` revogados; políticas só para `authenticated` |
| Script injetado por dado salvo ou importado | Escape com `App.u.esc`, validação na importação e no pull, CSP sem `unsafe-inline` em scripts |
| Link de e-mail interceptado | PKCE: o código só troca por sessão no navegador que pediu o link |
| Descobrir quem tem conta | Mensagens genéricas na tela do app. **Não testado contra a API do Auth**, que pode responder de forma diferente a quem a chama direto: ver o teste no passo 7 de "Antes de abrir ao público" |
| Relógio errado ou adulterado vencer para sempre | O gatilho do banco troca data mais de 5 minutos no futuro por agora |
| Duas pessoas no mesmo navegador | `localStorage` separado por usuário; Sair apaga o que é da conta |
| Encher o banco | Limite de 256 KB por registro e cota por pessoa de 20 mil registros ativos, 200 mil lápides (`lapides`, contadas à parte) ou 50 MB (`public.uso` e gatilho `registros_cota`). Escrito e coberto por `teste-rls.sql`, mas só vale depois que o teste passar no seu projeto. Contas criadas em massa continuam possíveis: ver CAPTCHA e "Confirm email" abaixo |
| Quem administra o banco ler notas privadas | Vault: título e conteúdo cifrados no navegador; o servidor só guarda texto cifrado. Limites em "Vault" abaixo |
| Perder o iPhone ou vazar o código do widget e do atalho | Código separado do login, revogável, que só lê as próximas tarefas e adiciona tarefas (até 60 por hora); no banco fica só o hash. Detalhes em "Código do iPhone" abaixo |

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

## Código do iPhone (widget e atalho)

O widget (Scriptable) e o atalho (Atalhos) não recebem a sessão de login. Usam um **código pessoal** (`ow_` + 64 hexadecimais), separado, revogável e com poder mínimo. Passo a passo para quem usa: `iphone/LEIA-ME.md`.

**Como funciona**

- `public.tokens_widget`: uma linha por pessoa, só com o **hash sha256** do código. RLS ativa e forçada, nenhuma política, nenhum privilégio para `anon` nem `authenticated`: só as cinco funções `widget_*` (`SECURITY DEFINER`, `search_path` vazio) tocam na tabela. O código em texto nunca é gravado, nem em log nem em mensagem de erro.
- Geração: `widget_gerar_token()` (só `authenticated`) junta dois `gen_random_uuid()` do Postgres, sem extensão. Um UUID v4 tem 122 bits aleatórios, então o código tem **244 bits** de entropia. Gerar outro **substitui** o anterior. O código volta uma vez só; na tela do app ele fica na memória (nunca em `localStorage`) até a pessoa copiar, sair de Ajustes ou passarem 10 minutos.
- `widget_revogar_token()` apaga a linha. `widget_tem_token()` devolve só se existe, quando foi criado e quando foi usado pela última vez, para a pessoa notar um uso que não é dela.
- `widget_resumo(p_token, p_hoje)` e `widget_adicionar(p_token, p_titulo, p_data)` são as **únicas** funções que `anon` executa. Código ausente, malformado, errado ou revogado dá sempre o mesmo erro (`token_invalido`, HTTP 403), sem detalhe.
- O que o código **alcança**: ler no máximo 8 tarefas (`titulo`, `data`, `prioridade`) atrasadas ou com data até 7 dias à frente, mais as contagens `hoje` e `atrasadas`; e criar tarefas (tipo `item`, janela `tarefas`) na conta dele.
- O que **não** alcança: notas, valores, categorias, projetos, janelas, tarefas concluídas, excluídas ou sem data, outra conta, editar ou apagar qualquer registro, a sessão de login, a conta (e-mail, exclusão).

**Ameaças e respostas**

| Ameaça | Resposta | Risco que sobra |
| --- | --- | --- |
| iPhone perdido, roubado ou desbloqueado por outra pessoa; atalho compartilhado (o link do atalho **leva o código junto**) | Revogar em Ajustes, Conta, iPhone, de qualquer navegador logado; o efeito é imediato | Até revogar, quem tem o código lê os títulos das próximas tarefas e cria até 60 por hora. Não há código por aparelho: revogar derruba o widget e o atalho de todos os aparelhos |
| Adivinhar o código na API (`anon` pode chamar as funções) | 244 bits de entropia; comparação só pelo hash | Não há contador de tentativas erradas (o erro desfaz a transação, então a função não consegue gravá-las); só o limite de entrada do Supabase. Inviável por força bruta, mas não medido |
| Vazamento do banco ou de backup | Só o hash sha256 fica guardado; com 244 bits não há como voltar ao código | Quem lê o banco já lê as tarefas, que não têm criptografia de ponta a ponta |
| Encher a conta pelo código vazado | No máximo 60 adições por hora por pessoa (janela deslizante, sobrevive a gerar outro código); cota da conta vale (`cota_excedida`); título de até 300 caracteres | 1.440 por dia: sem revogar, enche os 20 mil registros em cerca de 14 dias. Revogar não apaga o que já entrou |
| Título malicioso (HTML, quebra de linha, caracteres de controle) | O servidor recusa controle e o excesso de tamanho; o app escapa tudo com `App.u.esc`; o id criado (`tw` + 24 hexadecimais) passa na validação do `core.js` | `<` e aspas no título são aceitos como texto e exibidos escapados |
| Relógio do aparelho errado para "hoje" | `p_hoje` só vale a até 2 dias da data do servidor (UTC) | Perto da meia-noite, tarefas de "hoje" podem aparecer um dia antes ou depois |
| Código visto em tela ou captura | Aparece uma vez, some ao sair de Ajustes ou após 10 minutos | Nada impede print ou colar o código em lugar inseguro: o `LEIA-ME` avisa |
| Chave secreta colocada no iPhone por engano | O script recusa `sb_secret_…` e JWT com `role: service_role` | Só vale para o que o script consegue reconhecer |

**Dependências a conferir no seu projeto** (nada disto foi executado por quem escreveu):

- As funções `widget_*` escrevem em `public.registros`, que tem RLS **forçada**. Elas rodam como dono do banco e dependem de esse papel ignorar a RLS (`BYPASSRLS`, o caso do papel `postgres` do Supabase). `public.recalcular_uso()` já depende da mesma coisa. Se o teste falhar logo no começo da parte do iPhone, é isto.
- `gen_random_uuid()` e `sha256()` são nativos do Postgres 13 ou mais; o Supabase atual atende. Não se usa `pgcrypto`.
- A chave pública (`anon` / `publishable`) é necessária no iPhone só para passar pelo gateway do Supabase; não dá acesso a dados. Com chave antiga (JWT, começa com `eyJ`), o script também manda `Authorization: Bearer`; com chave `publishable`, só `apikey`. Qual combinação o gateway do seu projeto aceita não foi testado.
- O corpo do pedido (`POST`) leva o código; ele não vai na URL. Se o Supabase registra corpos de pedido nos logs da API do seu plano, não foi verificado.

## Vault (notas cifradas no navegador)

**Passo obrigatório ao atualizar um projeto existente:** rode de novo `supabase/schema.sql` (idempotente) no SQL Editor e depois `supabase/teste-rls.sql`. É o que acrescenta `vaultmeta` e `vault` à restrição `registros_tipo_valido`. Sem isso o banco recusa as linhas com `23514`: o Vault funciona neste navegador, nada se perde, e a tela avisa para rodar o SQL. Ao recarregar a página depois de rodar, o que foi recusado sobe sozinho.

**Como funciona:** PBKDF2-SHA-256 com 600 mil iterações e salt aleatório de 16 bytes deriva uma chave AES-GCM de 256 bits não extraível. Cada cifragem usa IV aleatório de 12 bytes novo, e o id da nota entra como dado autenticado. Um verificador cifrado separa senha errada de dado bom. Valor de `iter` abaixo de 600 mil (ou acima de 10 milhões) é recusado na importação e no pull.

**O que protege**

- Quem administra o banco, quem lê um backup ou um vazamento dele, e quem abre o `localStorage` ou um arquivo exportado não leem título nem conteúdo. A segurança depende da força da senha: quem tem o texto cifrado pode tentar adivinhar offline, e o custo por tentativa é o do PBKDF2.
- Texto cifrado alterado, truncado ou movido de uma nota para outra não abre: a nota aparece como ilegível, sem derrubar a tela e sem ser apagada.
- Com o Vault travado (por botão, depois de 1 a 30 minutos sem uso, ao sair da conta ou ao recarregar; com "Imediatamente", assim que a pessoa sai da tela do Vault, troca de aba ou de janela), o app descarta a referência à chave e ao texto aberto, e limpa a tela.
- A prévia usa `App.md.html(texto, { videos: false })`: nada no Vault cria conexão com terceiros sozinho. Um link só abre se a pessoa clicar nele, com `noreferrer`.
- O texto aberto não vai para busca global, Início, Gastos, menu de contexto, avisos, Lixeira nem para as funções do iPhone.

**O que não protege**

- **Esquecer a senha perde o conteúdo para sempre.** Não há recuperação por ninguém.
- **O código vem do servidor.** Quem controla a hospedagem pode entregar um JavaScript que copia a senha na próxima abertura. Isto protege contra leitura do banco, não contra quem altera o app publicado. Origem própria (passo 2 de "Antes de abrir ao público") importa mais aqui.
- Aparelho ou navegador comprometido, extensão maliciosa e script injetado na página enquanto o Vault está destravado. JavaScript também não garante apagar a memória: "limpar" significa soltar as referências, e o coletor de lixo decide quando.
- Metadados continuam em claro: id de cada nota, datas, `salt` e `iter` de cada nota, quantidade de notas e tamanho aproximado do conteúdo.
- Importar ou restaurar um arquivo mais antigo remove as notas do Vault que ele não tem (viram lápides em todos os aparelhos). A confirmação conta quantas; a única volta é "Restaurar cópia". Dados anônimos com Vault, ao entrar em conta que já tem Vault, não são juntados: a pergunta avisa e permite exportar a cópia.
- Markdown: linha com mais de 20000 caracteres sai como texto escapado, sem formatação, para a aba não travar.
- O servidor não lê, mas pode apagar notas ou devolver uma versão antiga de uma nota. "Apagar Vault" pede a palavra e uma segunda confirmação; com o Vault aberto pede também a senha, e antes de apagar o app chama `backup()` (a cópia volta por "Restaurar cópia" enquanto outra troca não a substituir). Com o Vault travado apaga sem a senha: é a única saída de quem a esqueceu, e a confirmação diz isso.
- Mais novo vence, por nota. Uma edição offline feita com a senha antiga em outro aparelho, depois de "Trocar senha", pode subir por cima da versão recifrada. Como cada nota guarda o `salt` e o `iter` da chave que a cifrou, ela não se perde: aparece como "precisa da senha antiga", e quem lembra a senha antiga a reabre e a recifra com a atual. Trocar senha deixa essas notas como estão e nunca é bloqueada por elas. Notas de versões anteriores, sem `salt` próprio, valem a meta atual: se foram cifradas com uma chave já trocada, o salt antigo não existe mais e elas seguem ilegíveis (nada é apagado).
- Um rascunho aberto e alterado é cifrado e salvo ao travar por tempo, por Imediatamente ou por Vault trocado em outro aparelho; se a nota já existe com outra chave, o rascunho vira nota nova. Travar pelo botão, ao sair da conta ou ao recarregar não salva rascunho.
- **Senha fraca.** O servidor guarda `salt`, `iter` e o verificador: quem os obtém tenta senhas offline, sem limite. O app exige 10 caracteres e recusa senhas repetitivas (menos de 4 símbolos distintos ou um bloco repetido, como `aaaaaaaaaa`), mas não mede entropia. Use uma frase longa.
- A cópia de segurança da última importação (`organizador-v3-backup:<uid>`) e arquivos exportados guardam o texto cifrado de antes. Trocar a senha não recifra essas cópias: quem tem uma delas e a senha antiga ainda abre as notas daquela época.

## Google Calendar (opcional, `js/gcal.js`)

Desligado por padrão: só aparece "Conectar" se `App.CONFIG.googleClientId` (`js/config.js`, público) estiver preenchido.

- **Token** do Google (OAuth, modelo de token do Google Identity Services, escopo único `https://www.googleapis.com/auth/calendar.app.created`) fica só numa variável do módulo: nunca em `localStorage`, nunca em prefs, nunca sincronizado nem exportado. Recarregar a página o perde; a renovação tenta primeiro sozinha, em silêncio (`prompt: ''`); se o Google exigir uma janela, a tentativa falha e aparece o aviso "Reconectar Google Calendar", que pede uma ação da pessoa. Desconectar chama `google.accounts.oauth2.revoke`.
- **Em prefs** só `gcal: { ativo, calendario }`, com `calendario` = id da agenda "AllNotes" criada pelo app (`''` até existir; nunca `'primary'`) (sincroniza como as outras prefs; a normalização e o pull descartam qualquer outro formato). Em cada tarefa, `gcalId` (`[A-Za-z0-9_-]{1,1024}`, validado na importação, no pull e na normalização; inválido é descartado).
- **O que sai do aparelho**: título, notas (texto, até 8000 caracteres), data e hora das tarefas com data criadas ou editadas depois de conectar, para a agenda "AllNotes" que o app cria na conta Google da própria pessoa (o escopo `calendar.app.created` não alcança o calendário principal nem os eventos pessoais). Notas do Vault e tarefas anteriores à conexão nunca são enviadas. Eventos já criados continuam no Google ao desconectar.
- **CSP** acrescentou: `script-src https://accounts.google.com/gsi/client`, `connect-src https://www.googleapis.com https://accounts.google.com/gsi/` e `frame-src https://accounts.google.com/gsi/`. O script do Google só é carregado ao conectar ou renovar (elemento criado em `js/gcal.js`, nunca inline). Quem não usa a integração pode remover essas três entradas.
- **Riscos**: o token vale enquanto a página vive (XSS roubaria o token; por isso a CSP sem script inline e o escape de tudo); a fila de envios pendentes é só memória, então recarregar com envios pendentes os perde (a tarefa fica sem evento e não é reenviada). Dois aparelhos com a integração ligada podem, numa corrida, criar dois eventos para a mesma tarefa recém-criada; tarefas que chegam da nuvem com mais de 2 minutos não geram evento.

## Configuração, nesta ordem

1. Crie o projeto em [supabase.com](https://supabase.com). Guarde a senha do banco fora do repositório.
2. No **SQL Editor**, cole e execute `supabase/schema.sql`. Pode executar de novo depois de alterar: é idempotente.
3. No **SQL Editor**, cole e execute `supabase/teste-rls.sql`. Sucesso é terminar sem erro. Uma mensagem `FALHA: ...` significa que **o app não pode ser aberto ao público** até a causa ser corrigida. O script desfaz tudo o que cria.
   - **3a. Fotos (widget do Início).** Cole e execute `supabase/fotos.sql` (idempotente): cria o bucket privado `fotos` (só `image/jpeg`, 2 MB) e as políticas de `storage.objects` só para `authenticated`, restritas à pasta `<auth.uid()>/`, com no máximo 4 fotos por pessoa. Sem esse passo o widget mostra uma mensagem amigável e o resto do app funciona.
   - **3b.** Cole e execute `supabase/teste-fotos.sql`. Sucesso é terminar sem erro. `FALHA: ...` significa que uma pessoa alcança a pasta de outra: **não abra ao público** com fotos ligadas até corrigir. Também desfaz tudo o que cria.
4. Em **Authentication > URL Configuration**:
   - **Site URL**: a URL do GitHub Pages, por exemplo `https://usuario.github.io/organizador/`.
   - **Redirect URLs**: a mesma URL exata, sem curinga. Inclua `http://localhost:8080/` só se for testar localmente e retire antes de abrir ao público.
5. Em **Authentication > Providers > Email**: mantenha e-mail ligado, ligue **Confirm email** e defina **Email OTP Expiration** em 3600 segundos ou menos. Desligue **anonymous sign-ins** e os provedores que não usa.
6. Em **Authentication > Rate Limits**: revise os limites de envio de e-mail e de verificação. O app mostra uma mensagem amigável quando o limite é atingido e espera 60 segundos entre reenvios, mas quem protege de verdade é o servidor.
7. Em **Authentication > SMTP Settings**: configure um SMTP próprio. O mailer embutido tem cota muito baixa e não serve para produção. Configure SPF e DKIM no domínio remetente.
8. Em **Project Settings > API**, copie a Project URL e a chave pública para `js/config.js`:
   ```js
   App.CONFIG = { supabaseUrl: 'https://SEU-PROJETO.supabase.co', supabaseAnonKey: 'SUA-CHAVE-PUBLICA' };
   ```
9. Publique e teste com dois e-mails, em dois navegadores: dados de um não aparecem no outro; edição em um chega no outro; excluir a conta remove tudo.

## Antes de abrir ao público

Nada abaixo foi executado por quem escreveu este arquivo: o código e o SQL foram revisados só por leitura, e `schema.sql` e `teste-rls.sql` (inclusive a parte da cota e a do código do iPhone) ainda não rodaram em um projeto real. O widget e o atalho também não foram testados em um iPhone. Os itens 1 a 7 dependem da sua configuração e devem ser feitos nesta ordem. Marque cada um só depois de ver o resultado.

1. [ ] **Esquema e prova no seu projeto.** Execute `supabase/schema.sql` e depois `supabase/teste-rls.sql`. Sucesso é o resultado `Todos os testes de RLS passaram.` sem nenhum `FALHA: ...`. Repita depois de qualquer alteração do esquema. Se falhar, não siga.
2. [ ] **Origem própria para o app (achado 9).** Publique em conta dedicada do GitHub só para isto, ou em domínio próprio. Em `usuario.github.io/organizador/` o app divide a origem com todos os outros sites Pages da mesma conta: qualquer um deles lê o `localStorage` (token e dados) e a CSP `script-src 'self'` aceita scripts desses sites. Se essa conta publica só o AllNotes, o risco não existe, mas confirme. Depois ajuste **Site URL** e **Redirect URLs** (passo 4 de "Configuração") para a URL final.
3. [x] **Host exato do Supabase na CSP (achado 9).** Feito: o `connect-src` de `index.html` (linha 5) já traz `https://pockacodxwevxqfbiodm.supabase.co`, sem curinga e sem `wss:` (o app não usa realtime). Ao trocar de projeto ou usar domínio próprio no Supabase, troque esse host em `connect-src` e confira no console do navegador, depois de entrar e editar um item, que não há erro de CSP.
4. [ ] **Confirm email ligado (achado 12).** **Authentication > Providers > Email > Confirm email**. Sem isso, um cadastro com senha pode devolver sessão sem provar a posse do e-mail, e cada conta assim conta na cota e no abuso.
5. [ ] **CAPTCHA no Auth (achado 12).** Hoje não há. Qualquer pessoa com a chave pública pode chamar `/auth/v1/otp` para endereços de terceiros, gastar a cota de e-mail e criar linhas em `auth.users`; se o limite de envio for do projeto todo, ninguém mais consegue entrar (comportamento do Supabase não verificado).
   - **O que ligar:** **Authentication > Attack Protection > Enable CAPTCHA protection**, com hCaptcha ou Cloudflare Turnstile; a chave secreta do provedor vai no painel do Supabase, nunca no repositório.
   - **O que ainda é código (não feito):** carregar o widget do provedor, pegar o token e passá-lo em `options.captchaToken` na chamada `signInWithOtp` de `js/conta.js` (função `enviarLink`, `js/conta.js:120-123`). A CSP precisa liberar o script do widget (`script-src`), o `frame-src` e o `connect-src` do provedor.
   - **Ordem:** faça a mudança de código **antes** de ligar o CAPTCHA no painel. Ligado sem o token, o Auth recusa todo pedido de link e ninguém consegue entrar.
6. [ ] **Limites e e-mail.** SMTP próprio configurado, SPF e DKIM no domínio remetente, link de e-mail testado de ponta a ponta em dois navegadores, **Rate Limits** de envio revisados, Redirect URLs só com a URL de produção.
7. [ ] **Testes contra a API do Auth (achado 12).** Rode no seu projeto, com um e-mail seu que não tenha conta, e anote o resultado.
   - **Cadastro com senha.** `curl -s -X POST 'https://SEU-PROJETO.supabase.co/auth/v1/signup' -H 'apikey: SUA-CHAVE-PUBLICA' -H 'Content-Type: application/json' -d '{"email":"voce+teste1@seudominio.com","password":"Teste-1234-abcd"}'`. Esperado com **Confirm email** ligado: resposta **sem** `access_token`. Se vier `access_token`, a posse do e-mail não está sendo exigida; corrija antes de abrir. Também verifique se isso criou conta sem passar pelo aceite dos termos: criou, e o app pede o aceite na primeira abertura (`js/conta.js`, `executarPosPull`), mas a conta existe do lado do servidor. Apague o usuário de teste em **Authentication > Users**.
   - **Descoberta de e-mails.** Chame `/auth/v1/otp` com `{"email":"...","create_user":false}` uma vez para um e-mail que **tem** conta e outra para um que **não tem**, e compare status, corpo e tempo da resposta. Se forem diferentes, qualquer pessoa descobre quem usa o app, e a frase "o login nunca diz se o e-mail existe" não vale para a API. O app em si usa `shouldCreateUser: true` e mostra a mesma mensagem nos dois casos.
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

- **GitHub Pages não define cabeçalhos HTTP.** A CSP vai por `<meta>` no `index.html`, o que deixa `frame-ancestors` sem efeito: outro site pode embutir o app num iframe (clickjacking), e não há HSTS nem `X-Content-Type-Options` definidos pelo app. Para ter esses cabeçalhos, publique atrás de um CDN ou host que permita configurá-los.
- **A CSP entregue já usa o host exato do projeto Supabase** (passo 3 de "Antes de abrir ao público"), sem curinga. Outro projeto, domínio próprio no Supabase ou Supabase local exige trocar ou acrescentar o endereço em `connect-src`.
- **Edição simultânea em dois aparelhos: vale a que for enviada por último.** Quando o banco já tem uma versão com data maior que a da edição enviada (outro aparelho, ou relógio atrasado), o app lê a linha por id e, se o conteúdo for diferente, regrava a edição local com data acima da do banco para o texto digitado não se perder. Em compensação, uma edição antiga feita offline pode sobrescrever uma mais nova feita em outro aparelho. Linha apagada no banco continua valendo: a exclusão vence.
- **Cota:** nada remove lápides do servidor. Elas contam à parte (teto de 200 mil por pessoa) e não ocupam a vaga dos 20 mil registros ativos, mas uma conta com exclusões sem fim chega ao teto de lápides, e aí nenhuma exclusão nova sobe (os dados seguem no navegador). Limpar lápides antigas é trabalho futuro.
- **Código do iPhone:** um código por conta (sem um por aparelho), sem prazo de validade e sem limite de leituras além do que o Supabase aplica na entrada; ver "Código do iPhone".
- **Importar ou restaurar substitui tudo, em todos os aparelhos.** O app mostra as contagens (apaga, mantém, novos) e só troca depois da confirmação. Guarda uma única cópia, a do estado anterior à última troca (`organizador-v3-backup:<uid>`), restaurável em Ajustes; se o navegador estiver sem espaço, a cópia pode não caber e o app avisa.
- **`style-src 'unsafe-inline'` continua ligado**, porque as visões usam `style=` para cores e posições. A validação de `cor` e de ids fecha a entrada desses valores.
- **O link de e-mail precisa abrir no navegador que o pediu** (PKCE). Em outro navegador a pessoa vê um aviso e pede um novo. Filtros de e-mail corporativos que visitam links podem consumi-lo antes dela; nesse caso também aparece o aviso.
- **Login não funciona em `file://`:** o retorno do e-mail precisa de uma URL real. Sem conta, prefira `iniciar.bat`, que abre em `http://localhost:8080`.
- **Dados locais ficam em `localStorage` sem criptografia.** Quem usa o mesmo perfil do navegador pode lê-los enquanto a conta não sair. Sair apaga os dados da conta, mas a cópia anônima de antes do login (`organizador-v3-anonimo-backup`, ou `organizador-v3` se a resposta foi Não) continua no navegador, porque já estava lá antes da conta.

- Entrar com Google: o Supabase guarda o `provider_token` (escopo `calendar.app.created`, vale 1 hora) dentro da sessão em `localStorage`, como a própria sessão. O app só usa esse token no retorno do botão e não o reaproveita depois.
