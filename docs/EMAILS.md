# E-mail de acesso (Supabase Auth)

O AllNotes entra por link enviado ao e-mail. O Supabase manda esse e-mail, e o texto vem em inglês por padrão. Aqui está o modelo em português e como ligar o envio próprio.

## Envio próprio (SMTP com Resend)

Em **Authentication > Emails > SMTP Settings**, ligue **Enable custom SMTP** e preencha:

| Campo | Valor |
| --- | --- |
| Sender email | `entrar@mail.emanon.com.br` |
| Sender name | `AllNotes` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | a chave de envio do Resend (começa com `re_`), criada só com permissão **Sending access** e restrita ao domínio `mail.emanon.com.br` |

A chave nunca vai para o repositório nem para o chat. Depois de salvar, em **Authentication > Rate Limits** suba o limite de e-mails por hora (o padrão com SMTP próprio é 30).

DNS do remetente (na zona `emanon.com.br`, sem proxy): DKIM em `resend._domainkey.mail`, SPF e MX em `send.mail`, CNAME em `rsend.mail`. O DMARC do domínio raiz também cobre o subdomínio.

## Modelo "Magic Link"

Em **Authentication > Emails > Templates > Magic Link**.

**Assunto:** `Seu link de acesso ao AllNotes`

**Corpo (HTML):**

```html
<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1d1b18;line-height:1.55">
  <p style="font-size:20px;font-weight:600;margin:0 0 24px">AllNotes</p>
  <p style="margin:0 0 16px">Use o botão abaixo para entrar. O link vale por pouco tempo e funciona uma única vez.</p>
  <p style="margin:24px 0">
    <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#2d5a4c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">Entrar no AllNotes</a>
  </p>
  <p style="margin:0 0 8px;color:#57524a;font-size:14px">Abra o link no mesmo navegador em que você pediu o acesso.</p>
  <p style="margin:0;color:#756f66;font-size:13px">Se você não pediu este e-mail, ignore. Ninguém entra na sua conta sem o link.</p>
</div>
```

## Teste

1. Peça o link na tela de entrada com um e-mail criado em **Authentication > Users**.
2. Confira: chega em português, remetente `AllNotes <entrar@mail.emanon.com.br>`, não cai no spam, o botão entra logado.
3. Em **Authentication > Rate Limits**, confirme o novo limite.
