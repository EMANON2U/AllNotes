# Organizador no iPhone: widget e atalho

Dois extras para o iPhone, sem instalar nada além do app gratuito **Scriptable**:

- **Widget** na tela de início com as próximas tarefas (atrasadas em vermelho).
- **Atalho "Nova tarefa"** (app Atalhos) para anotar uma tarefa por voz, pela Siri ou por um botão.

## Antes de começar

1. **O Supabase do Organizador precisa estar configurado.** Quem publicou o app já deve ter rodado `supabase/schema.sql` no painel do Supabase (isso cria o código do iPhone) e preenchido `js/config.js`. Sem isso, o botão "Gerar código" não existe e nada abaixo funciona. Se você não tem certeza, pergunte a quem instalou o site.
2. Tenha à mão: o **endereço do site** do Organizador, a **URL do projeto** Supabase (algo como `https://abcdefgh.supabase.co`) e a **chave pública** (anon / publishable). A URL e a chave estão em `js/config.js`, ou no painel do Supabase em Project Settings, API.

> **Nunca use a chave `service_role` ou `sb_secret_…`.** Ela abre todas as contas. O script recusa essa chave, mas não dependa disso.

## Passo 1: gerar o código

1. Abra o Organizador no navegador, entre na sua conta e vá em **Ajustes**.
2. Na seção **Conta**, no bloco **iPhone**, toque em **Gerar código**.
3. O código aparece **uma única vez**, algo como `ow_` seguido de 64 letras e números. Toque em **Copiar**.
4. Cole em um lugar seguro por enquanto (por exemplo, mande para você mesmo por um app de mensagens que você apaga depois). Se perder, é só gerar outro: o novo **substitui** o anterior, e o widget e o atalho antigos param de funcionar até você colocar o código novo neles.

## Passo 2: instalar o widget

1. Na App Store, instale o **Scriptable** (gratuito).
2. Abra o Scriptable e toque em **+** para criar um script novo.
3. Abra o arquivo `iphone/organizador-widget.js`, copie **todo** o conteúdo e cole no script novo.
4. Toque no nome do script (no alto) e chame de **Organizador**. Toque em **OK**.
5. Toque no botão de **play** (triângulo). O Scriptable pergunta:
   - **URL do projeto:** `https://SEU-PROJETO.supabase.co`
   - **Chave pública:** a chave anon / publishable
   - **Código do iPhone:** o código `ow_…` do passo 1
   - **Endereço do site:** o endereço do Organizador (é para onde o toque no widget leva; pode deixar em branco)
6. Toque em **Salvar**. Depois aparece um menu: escolha **Prévia: médio** para conferir se as tarefas aparecem. Esses dados ficam só no Keychain do iPhone.
7. Na tela de início, segure em um espaço vazio, toque em **+**, procure **Scriptable** e escolha o tamanho (pequeno, médio ou grande). Toque em **Adicionar Widget**.
8. Segure o widget, toque em **Editar Widget** e em **Script** escolha **Organizador**.

Para mudar a configuração depois, abra o script no Scriptable, toque em play e escolha **Mudar configuração**. Para apagar tudo do aparelho, **Apagar dados salvos**.

## Passo 3: criar o atalho "Nova tarefa"

1. Abra o app **Atalhos** e toque em **+** para criar um atalho novo. Dê o nome **Nova tarefa**.
2. Adicione a ação **Pedir entrada** (procure "Pedir"). Tipo: **Texto**. Pergunta: `Qual a tarefa?`
3. Adicione a ação **Obter conteúdo do URL** e configure:
   - **URL:** `https://SEU-PROJETO.supabase.co/rest/v1/rpc/widget_adicionar`
   - Toque em **Mostrar Mais**.
   - **Método:** `POST`
   - **Cabeçalhos** (toque em *Adicionar novo cabeçalho* duas vezes):
     - `apikey` = a chave pública (a mesma do widget)
     - `Content-Type` = `application/json`
   - **Corpo da Requisição:** `JSON`, e adicione estes campos (todos do tipo **Texto**):
     - `p_token` = o código `ow_…`
     - `p_titulo` = toque no campo e escolha a variável **Entrada Fornecida** (a resposta da ação anterior)
   - O corpo enviado fica assim:
     ```json
     {
       "p_token": "ow_SEU_CODIGO_AQUI",
       "p_titulo": "Comprar pão"
     }
     ```
   - Para dar uma data, acrescente um campo de texto `p_data` com o formato `AAAA-MM-DD`, por exemplo `2026-12-25`. Sem esse campo, a tarefa fica sem data.
   - Se o Atalhos recusar com erro 401 e a sua chave pública começa com `eyJ`, acrescente também o cabeçalho `Authorization` = `Bearer ` seguido da chave.
4. Adicione a ação **Mostrar notificação** com o texto `Tarefa adicionada` (ou use a resposta da ação anterior, que traz o título salvo).
5. Para falar com a Siri, diga o nome do atalho: "Nova tarefa". Para um botão na tela de início, toque em **Compartilhar** no atalho e **Adicionar à Tela de Início**.

A tarefa entra na janela **Tarefas** do Organizador, sem data (ou com a data que você mandou), e aparece nos seus outros aparelhos na próxima sincronização.

## Como revogar

- No Organizador: **Ajustes, Conta, iPhone, Revogar**. Confirme. O widget e o atalho deixam de funcionar na hora, em todos os aparelhos que usam esse código.
- Para voltar a usar, gere um código novo (passo 1) e coloque nos dois lugares (widget e atalho).
- **Se perder o iPhone, ou se achar que alguém viu o código, revogue imediatamente.** Pode fazer isso de qualquer navegador onde você entre na sua conta.

## O que o código permite (e o que não)

O código é como uma **chave**: quem o tiver pode **ler as próximas tarefas** (título, data e prioridade, no máximo 8) e **adicionar tarefas** (até 60 por hora). Mais nada: não vê notas nem valores, não apaga, não edita, não entra na sua conta e não lê outros dados. Mesmo assim, não compartilhe, não publique e não deixe em prints.

## O que isto não faz

- **O widget não atualiza na hora.** O iOS decide quando recarregar um widget (em geral algumas vezes por hora, menos com a bateria baixa ou o iPhone parado). O script pede uma atualização a cada 30 minutos, mas o iOS pode demorar mais. Abrir o Scriptable e tocar em play mostra os dados na hora, só na prévia.
- **Sem internet o widget mostra a última lista salva**, com o aviso "Offline" e a hora da atualização. Se ainda não havia lista salva, mostra um aviso.
- **O atalho precisa de internet** para adicionar. Sem conexão, o Atalhos mostra erro e a tarefa não é criada.
- **Não funciona sem o Supabase configurado.** Com o Organizador usado só no navegador, sem conta, não há como o iPhone ver as tarefas.
- O widget mostra tarefas **atrasadas ou com data nos próximos 7 dias**. Tarefas sem data, concluídas ou na Lixeira não aparecem.
- O widget não permite concluir tarefas: tocar nele só abre o site do Organizador.
- Não foi possível testar com todos os modelos e versões do iOS. Se algo aparecer cortado ou sem cor, abra a prévia no Scriptable e mande uma captura de tela para quem mantém o app.

## Se der erro

| O que aparece | O que fazer |
| --- | --- |
| "O código ou a chave foram recusados" | O código foi revogado ou substituído, ou a chave está errada. Gere outro código e use **Mudar configuração**. |
| "A data do iPhone parece errada" | Ajustes do iPhone, Geral, Data e Hora, ligue **Ajustar automaticamente**. |
| "Sem conexão e ainda sem dados salvos" | Abra o script no Scriptable com internet, uma vez. |
| Atalho: "limite_por_hora" | Mais de 60 tarefas na última hora. Espere um pouco. |
| Atalho: "titulo_invalido" | O título está vazio, passa de 300 caracteres ou tem caracteres de controle (por exemplo, quebra de linha). |
| Atalho: "cota_excedida" | A conta chegou ao limite de registros ou de tamanho. Apague itens e esvazie a Lixeira. |
