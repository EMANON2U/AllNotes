# PRD do AllNotes

Documento de produto. Diz o que o AllNotes é, para quem, e o que fica de fora. Fatos que ainda não foram confirmados estão marcados com **(a confirmar)**.

## 1. Produto

- **Nome:** AllNotes.
- **Frase:** tarefas, calendário, gastos e notas cifradas num só lugar, no celular e no computador.
- **Plataforma:** aplicativo web instalável (PWA), em HTML, CSS e JavaScript puro, sem etapa de build.
- **Endereço:** `notes.emanon.com.br`, hospedado no Cloudflare Pages.
- **Responsável:** o criador do projeto, pelo MEI dele **(dados do MEI a confirmar)**.

## 2. Problema

Quem organiza a vida em vários apps (lista de tarefas, agenda, planilha de gastos, bloco de notas) perde tempo trocando de um para o outro e não vê o dia inteiro num lugar. As notas privadas, no pior caso, ficam em serviços onde quem administra o banco consegue lê-las.

## 3. Objetivo

Ter o AllNotes no ar, para um grupo fechado de até 30 pessoas convidadas, com:

- cadastro só por convite;
- sincronização entre celular e computador sem perda de dados;
- o Vault cifrado no navegador, de modo que o servidor guarde só texto cifrado;
- visual e uso que pareçam um produto acabado, e não um protótipo.

Meta de calendário: versão para convidados até **15/12/2026**. O jurídico completo e o ajuste fino do Vault podem passar dessa data.

## 4. Para quem é

Um grupo fechado de até 30 pessoas convidadas pelo responsável. Usam no celular durante o dia e no computador para planejar. Querem abrir o app e ver o que fazer hoje, sem configurar nada.

O que essas pessoas querem, em uma frase: saber o que precisam fazer hoje e ter o resto guardado com segurança.

## 5. Primeira versão

Já existe no código e entra na versão para convidados:

- **Início** com o dia: semana, a tarefa em foco, a linha do tempo, o que não tem horário e os gastos do dia.
- **Tarefas** em lista e em Kanban, com categorias, prioridade, repetição e lembretes.
- **Calendário** do mês com as tarefas que têm data e os compromissos (início e fim, de uma hora a vários dias, local, repetição mensal ou anual), que também aparecem no Início e na busca, e a linha do tempo de cada dia.
- **Gastos** com previsto, pago e falta pagar.
- **Projetos** com progresso.
- **Notas** com edição visual (título, negrito, listas, caixas) e guardadas em Markdown, com pastas, ligadas a tarefas, compromissos e projetos. Texto legível no servidor; segredo vai no Vault.
- **Vault** de notas cifradas no navegador.
- **Lixeira** com recuperação.
- **Ajustes:** tema, idioma (português e inglês), aparência, importação e exportação, e Novidades, com o que mudou em cada atualização e como testar.
- **Conta e sincronização** com Supabase: entrada por link de e-mail, cadastro fechado.
- **Importar** de Notion, Obsidian, Google Keep, Trello, ClickUp, Todoist, TickTick, Google Tasks, CSV e texto.

Novo nesta versão:

- Redesign completo do visual, definido em `DESIGN_SYSTEM.md`.
- Fluxo de convite: só quem foi convidado cria conta.
- Página 404, favicon, ícone do app e imagem de compartilhamento.

## 6. Fica de fora

- Cobrança, planos pagos e termos de venda.
- Cadastro aberto ao público.
- Aplicativo nativo para iPhone ou Android (o PWA cobre).
- Recursos de equipe, como compartilhar tarefas ou editar em conjunto.
- Integrações novas além das que já existem (Google Calendar e importação).
- Inteligência artificial dentro do app.

## 7. Dados e privacidade, em resumo

- Cada pessoa só lê e grava os próprios registros (segurança por linha no banco).
- Título e conteúdo das notas do Vault são cifrados no navegador antes de sair.
- Sem rastreamento de terceiros e sem anúncios.
- Controlador dos dados: o MEI do responsável **(a confirmar)**. Textos legais em `termos.html` e `privacidade.html`, hoje rascunho. Pendências em `LEGAL-PENDENCIAS.md`.

## 8. Como saberemos que deu certo

- As pessoas convidadas conseguem entrar, criar tarefas no celular e ver o mesmo conteúdo no computador.
- Nenhuma pessoa vê dados de outra (prova em `supabase/teste-rls.sql`).
- Todas as telas passam no checklist de Gestalt e Nielsen, em 390 px e 1440 px.
- Teclado, foco visível e contraste AA em todas as telas.

## 9. Documentos relacionados

- `DESIGN_SYSTEM.md`: regras visuais e de interação.
- `../CONTRATO.md`: contrato técnico entre os módulos.
- `../SEGURANCA.md`: ameaças, defesas e checklist de publicação.
- `../LEGAL-PENDENCIAS.md`: o que falta nos termos e na privacidade.
- `../AGENTS.md`: regras de trabalho para quem for mexer no projeto.

