# Pendências legais: privacidade.html e termos.html

> **Rascunho. Isto não é aconselhamento jurídico.** Os textos foram escritos a partir dos fatos do produto informados e de material de referência público. Nenhum advogado os revisou. Antes de publicar, preencha os campos abaixo e peça revisão a advogado de proteção de dados.

Arquivos: `privacidade.html`, `termos.html`, `css/legal.css`. Os dois HTML trazem português e inglês na mesma página (links `#pt` e `#en`). O português é o texto que vale.

> **Atualização 2026-12-10:** todos os campos acima foram preenchidos com os dados do MEI (CNPJ 70.510.259/0001-68, Jundiaí/SP, foro de Jundiaí, Supabase em São Paulo, maiores de 18 anos, aviso de 30 dias). O bloco "Rascunho" foi removido das páginas. **Falta a revisão por advogado**, que pode passar de 15/12. Confirmar: e-mail de contato (veio do comprovante do CNPJ), prazos de backup e logs (hoje "os do provedor") e o provedor de e-mail quando houver SMTP próprio (a linha foi removida; volta a existir com SMTP).

## 1. Campos a preencher (aparecem em amarelo nas páginas)

| Campo | Onde aparece |
| --- | --- |
| `[NOME OU RAZÃO SOCIAL]` | Controlador, fornecedor, propriedade intelectual |
| `[CPF/CNPJ]` | Controlador, fornecedor |
| `[ENDEREÇO]` | Controlador, fornecedor |
| `[E-MAIL DE CONTATO]` | Contato, exercício de direitos |
| `[ENCARREGADO/DPO]` | Nome e contato do encarregado |
| `[REGIÃO SUPABASE]` | Compartilhamento e transferência internacional (confirmar no painel do Supabase) |
| `[DATA DE VIGÊNCIA]` e `[DATA DA ÚLTIMA ATUALIZAÇÃO]` | Topo das duas páginas, nos dois idiomas |
| `[CIDADE/UF DO FORO]` | Foro, nas duas páginas |
| `[PROVEDOR DE ENVIO DE E-MAIL, SE FOR DIFERENTE DO SUPABASE]` | Lista de fornecedores. Se o e-mail do link de acesso sai por SMTP próprio ou outro serviço, nomeie. Se sai só pelo Supabase, apague a linha |
| `[PRAZO DE BACKUP DO PROVEDOR, A CONFIRMAR]` | Retenção (ver plano e termos do Supabase) |
| `[PRAZO DE LOGS, A CONFIRMAR]` | Retenção de IP e logs técnicos |
| `[CONFIRMAR O MEIO DE AVISO]` | Como avisar mudanças (aviso no app, e-mail) |
| `[PRAZO DE AVISO, EX.: 30 DIAS, A DEFINIR]` | Termos, encerramento do serviço |

Ao preencher, o texto inglês tem os mesmos campos (alguns bilíngues). Preencha nos dois idiomas e remova o bloco "Rascunho" de cada seção quando o texto estiver final.

## 2. Decisões do responsável

1. **Idade mínima.** Os textos dizem hoje que o serviço não é para menores de 18 anos, com marcador de decisão. Se aceitar menores, é preciso rever o art. 14 da LGPD (consentimento de responsável para crianças, melhor interesse) e o ECA Digital (Lei 15.211/2025). Isso exige revisão jurídica específica.
2. **Quem é o controlador:** pessoa física (CPF) ou pessoa jurídica/MEI (CNPJ). Isso muda a exposição do endereço nas páginas.
3. **Encarregado (DPO).** Indicar uma pessoa ou, se couber como agente de pequeno porte, manter só um canal de contato. Confirme o enquadramento com o advogado.
4. **Prazos reais** de logs, backups e resposta a pedidos. Os textos prometem resposta em até 15 dias (LGPD art. 19, II).
5. **Região do Supabase.** Se a região for fora do Brasil, a transferência internacional continua descrita na seção 5. Se for no Brasil, ainda há GitHub (EUA) e talvez o Supabase como empresa.
6. **Meio de aviso** de mudanças e prazo de aviso antes de encerrar o serviço.
7. **Foro:** cidade e UF. Mantenha a ressalva do domicílio do consumidor.

## 3. O código precisa bater com o texto

Confirme estes pontos antes de publicar. O texto afirma:

- **Sem analytics, anúncios ou cookies de rastreamento**; só armazenamento essencial do navegador (`localStorage`: dados do app, preferências, token de sessão). Se o app ou o Supabase JS gravar mais alguma coisa, ajuste a seção 3.
- **Exportar dados e excluir conta existem em Ajustes.** O texto de retenção diz que a exclusão apaga conta e conteúdo do banco. Verifique se a exclusão remove de fato os dados no Supabase (e o usuário em `auth.users`), e não só do aparelho.
- **Lixeira apaga sozinha em 30 dias** (conforme `CONTRATO.md`). Confirme que também vale para os dados já sincronizados.
- **Nenhuma edição foi feita no app.** Faltam: link para `privacidade.html` e `termos.html` dentro do app (Ajustes, tela de login) e, se quiser provar o aceite, gravar a versão e a data de aceite dos Termos. Isso fica para outra tarefa.
- **Segurança:** o texto não promete controle de acesso por usuário no banco. Se o Supabase usa RLS por usuário, vale dizer isso na seção 8. Se não usa, **corrija antes de lançar**, pois sem isso um usuário pode ler dados de outros.

## 4. Pontos para o advogado revisar

- **Aplicação do CDC** a serviço gratuito sem remuneração direta. O texto trata o CDC como aplicável "quando se aplicar" e mantém foro com ressalva do consumidor, para ficar seguro nos dois casos.
- **Marco Civil, art. 15 (guarda de registros de acesso por 6 meses).** Vale para provedor de aplicações que exerce a atividade de forma organizada, profissional e com fins econômicos. Para um app gratuito pessoal, pode não valer. O texto cita "obrigação legal" só "quando a lei exigir". Defina a posição.
- **Bases legais** escolhidas (execução de contrato, legítimo interesse, obrigação legal). Confira se fazem sentido para conteúdo livre digitado pelo usuário, que pode incluir dado sensível sem que nós saibamos.
- **Papel de controlador e operador** de Supabase e GitHub, e se há contrato de processamento de dados (DPA) aceito com cada um.
- **Transferência internacional** (LGPD art. 33; Resolução CD/ANPD 19/2024): o texto cita as cláusulas-padrão e o art. 33, IX. Confirme o mecanismo realmente usado e se vale a pena citar outro.
- **Comunicação de incidentes:** o texto diz "em regra, até 3 dias úteis" (Resolução CD/ANPD 15/2024). Confirme o prazo e o gatilho.
- **Cláusula de limitação de responsabilidade** (seção 7 dos Termos), destacada em negrito (CDC art. 54, §4º): confirme que não é abusiva (CDC arts. 25 e 51).
- **Sem criptografia de ponta a ponta:** o texto avisa. Avalie se o aviso precisa ser mais visível, por exemplo na tela de login.
- **Licença do conteúdo do usuário** e a frase de que o conteúdo é de uso pessoal e não é publicado.
- **Versão em inglês:** tradução de cortesia. Se houver usuários na União Europeia, o GDPR pode se aplicar e este texto não o cobre.
- **Registro das operações (art. 37)** e relatório de impacto: não criados aqui.

## 4b. Vídeos em notas (desde `VERSAO_TERMOS` = `2026-11-02.2`)

Links de vídeo do YouTube (`youtube-nocookie.com`) e do Vimeo (`player.vimeo.com`) em notas só se conectam ao provedor depois do clique; antes disso não há requisição nem miniatura. A pessoa que clica passa a trocar dados com o provedor, que age por conta própria. Para o advogado: confirmar se os provedores de vídeo exigem aviso adicional.

## 4c. Quadros (a entrar no texto junto com a próxima versão dos termos)

`privacidade.html` ainda não cita os quadros. Acrescentar, na parte que fala de notas e pastas em texto aberto:

- Português: "Os quadros também ficam no servidor em texto legível: o nome do quadro, os textos, os links, os rótulos das setas e a posição de cada card. Quem administra o banco de dados pode ler esse conteúdo. Para senhas e segredos, use o Vault."
- Inglês: "Boards are also stored on the server as readable text: the board name, the texts, the links, the arrow labels and the position of each card. Whoever manages the database can read this content. For passwords and secrets, use the Vault."

O tratamento, a finalidade e os fornecedores são os mesmos das notas. Ao publicar, suba `VERSAO_TERMOS` e a data das páginas, como nas outras mudanças.

## 5. O que os textos não fazem

- Não inventam dados do responsável, certificações, prazos ou fornecedores além de Cloudflare, Supabase, Resend e Google.
- Não usam consentimento como base: o serviço não pede consentimento para nada hoje. Se algo for acrescentado (analytics, newsletter), revise tudo.
- Se o produto mudar (pagamento, anúncios, analytics, novos fornecedores, IA, dados de menores), os dois documentos têm de mudar antes.
