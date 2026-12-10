# Cadastro fechado e convites

O AllNotes é para um grupo fechado de até 30 pessoas. Só entra quem o responsável criou no painel do Supabase. O código e o banco precisam dizer a mesma coisa, porque só o código não basta: quem chama a API direto com a chave pública poderia criar conta.

## Como funciona

- No app, o pedido de link usa `shouldCreateUser: false`: o Supabase só envia o link se o e-mail já existe.
- No painel, "Allow new users to sign up" fica **desligado**. Isso vale para todos os métodos, inclusive o Google.
- A tela de login nunca diz se um e-mail tem conta ("Se o e-mail puder entrar, o link chega em instantes").

## O que o responsável faz no painel do Supabase

1. **Authentication > Sign In / Providers > User Signups:** desligue **Allow new users to sign up**.
2. **Authentication > Sign In / Providers > Email:** deixe **Confirm email** ligado.
3. **Authentication > URL Configuration:** Site URL `https://notes.emanon.com.br` e, em Redirect URLs, só essa mesma URL.
4. Para convidar alguém: **Authentication > Users > Add user > Create new user**, com o e-mail da pessoa, **Auto Confirm User** marcado e sem senha. Evite "Invite user": o app usa PKCE e o link de convite do painel não foi testado nesse fluxo.
5. Avise a pessoa para abrir `https://notes.emanon.com.br`, digitar o e-mail e abrir o link recebido **no mesmo navegador**.
6. Para tirar alguém: **Authentication > Users**, abra o usuário e escolha **Delete user**. Os registros e a cota dele saem junto (exclusão em cascata no esquema). As fotos ficam no bucket de Storage e precisam ser apagadas à mão, na pasta com o id da pessoa.

## Teste de aceitação (com dois e-mails seus)

1. E-mail que **existe**: o link chega e entra.
2. E-mail que **não existe**: a tela mostra a mesma mensagem de "link enviado" e nenhum e-mail chega.
3. Chamada direta, sem o app: `POST /auth/v1/signup` com a chave pública deve responder erro de cadastro desativado.
4. Google com uma conta que não foi criada: não entra.

Resultado de cada teste deve ser anotado em `SEGURANCA.md`, no passo 7 de "Antes de abrir ao público".

## Limites

- Com 30 pessoas, o limite de e-mails do Supabase (envio padrão) pode ser pequeno. Configure SMTP próprio antes de convidar o grupo inteiro.
