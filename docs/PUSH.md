# Avisos com o app fechado

Sem os passos abaixo o recurso fica invisível e nada muda no app. Faça na ordem: a chave pública entra por último, porque é ela que mostra a opção em Ajustes.

Você precisa do Node instalado, da conta da Cloudflare que publica o site e do painel do Supabase.

## 1. Banco

1. No Supabase, abra **SQL Editor**, cole `supabase/push.sql` inteiro e execute. Pode executar de novo sem estragar nada.
2. Cole `supabase/teste-push.sql` e execute. O resultado certo é `Todos os testes dos avisos passaram.` Se aparecer `FALHA: ...`, pare aqui. O teste desfaz tudo o que cria.
3. Rode também `supabase/teste-rls.sql`, para confirmar que o resto continua isolado.

## 2. Chaves

No terminal, na pasta do projeto:

```
node push/gerar-chaves.mjs
```

O comando mostra duas chaves. A pública vai para o `js/config.js` no passo 5. A privada é a linha que começa com `{"x":` e vai para o Worker no passo 3. Guarde a privada no gerenciador de senhas e feche o terminal depois. Ela nunca entra em arquivo do repositório.

## 3. Publicar o Worker e gravar os segredos

```
cd push
npx wrangler login
npx wrangler deploy
npx wrangler secret put VAPID_JWK
npx wrangler secret put SUPABASE_SERVICE_ROLE
```

- `VAPID_JWK`: cole a linha privada inteira, das chaves `{` até `}`.
- `SUPABASE_SERVICE_ROLE`: cole a chave secreta do Supabase, em **Project Settings > API Keys**. De preferência crie uma `sb_secret_...` só para este Worker, para poder trocá-la sem mexer em mais nada.

Entre o `deploy` e os segredos o Worker roda e não faz nada.

## 4. Conferir o Worker

```
npx wrangler tail allnotes-push
```

Espere dois minutos. Cada execução deve mostrar uma linha com `"devidos":0,"enviados":0`. Se a linha tiver `"semConfiguracao":true`, falta um segredo. Se aparecer `banco: ... respondeu 401`, a chave do Supabase está errada. `respondeu 404` quer dizer que o passo 1 não foi feito.

## 5. Ligar no app

1. Em `js/config.js`, preencha `pushChavePublica: '...'` com a chave pública do passo 2.
2. Faça o commit, rode `scripts/publicar.sh` e publique o site como de costume.

A política de privacidade versão 7, que descreve os avisos, está guardada fora do ar até este passo. Antes de publicar, traga de volta com `git log --grep="adia a política"` e `git revert <commit>`, e atualize as datas. Quem já usa o app vai aceitar os termos de novo.

## 6. Testar de verdade

1. No celular, abra **Ajustes > Tarefas e lembretes** e ligue **Avisar com o app fechado**. No iPhone, só funciona com o AllNotes adicionado à Tela de Início, no iOS 16.4 ou mais novo.
2. Crie uma tarefa para hoje com lembrete para daqui a 3 minutos. Espere sincronizar e feche o app.
3. O aviso deve chegar em até dois minutos depois da hora. Toque nele: o app abre na tarefa.
4. Repita com a tarefa concluída antes da hora. Não deve chegar nada.
5. Saia da conta, espere outro lembrete e confira que não chega nada.

## Limites

- No plano gratuito da Cloudflare cada execução faz até 50 chamadas, cerca de 40 avisos por minuto. O que passar disso sai nos minutos seguintes, até 10 minutos depois da hora. O mesmo plano dá 10 ms de processamento por execução, e com muitos avisos juntos isso pode não bastar: olhe erros de CPU no painel. No plano pago, aumente `LIMITE_CHAMADAS` em `push/wrangler.jsonc`.
- Se o Worker ficar parado por mais de 10 minutos, os lembretes desse intervalo não são enviados. O app ainda mostra esses lembretes quando for aberto.
- Celular desligado ou sem rede recebe o aviso atrasado, até 4 horas depois.
- "Adiar 10 min" vale só com o app aberto.
- Se a conexão cair no meio de um envio, o Worker não repete, para não duplicar. Nesse caso raro o aviso se perde.

## Desligar ou trocar chaves

- Desligar para todos: esvazie `pushChavePublica`, publique o site e rode `npx wrangler delete` dentro de `push`. Para apagar o que ficou no banco: `drop function if exists public.push_lembretes(text[], text, text); drop table if exists public.push_enviados, public.push_inscricoes;`
- Trocar as chaves VAPID: gere outras, grave o segredo e publique a pública nova. Cada aparelho volta a receber avisos depois de abrir o app uma vez.
- Vazou a chave do Supabase: revogue no painel, crie outra e repita `npx wrangler secret put SUPABASE_SERVICE_ROLE`.
