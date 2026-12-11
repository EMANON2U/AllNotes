# AGENTS.md

Regras para quem for mexer neste projeto, pessoa ou agente de IA. Leia só o que a tarefa pede: o `docs/PRD.md` para saber o que o produto é, o `docs/DESIGN_SYSTEM.md` antes de qualquer tela, o `CONTRATO.md` antes de mexer em dados ou na API `App`, e o `SEGURANCA.md` antes de mexer em login, sincronização ou Vault. As auditorias de código e de telas, com o que já foi achado e o que ficou pendente, estão em `docs/auditoria/`.

## Como trabalhar

1. Ler o código e o documento da área antes de mudar.
2. Planejar a menor mudança que resolve.
3. Mudar.
4. Testar de verdade: abrir o app e provar o que mudou, em 390 px e em 1440 px.
5. Contar o que foi feito, o que passou, o que falhou e o que ficou sem testar.

## Regras do projeto

- Sem build, sem framework, sem ES modules. Scripts clássicos, tudo em `window.App`.
- Idioma da interface e do código: português. Todo texto visível passa por `App.t('...')`, com a tradução em `App.I18N.en`.
- Não escrever comentários dentro do código. O porquê que o código não mostra vai para a seção "Por que o código é assim" do `CONTRATO.md`. Única exceção: a linha de aviso no topo de `js/config.js`, o arquivo que o dono do site edita.
- Nenhum valor de cor, espaço, raio ou tempo solto: usar os tokens de `css/base.css`.
- Nada de emoji na interface. Ícones são SVG de uma família só.
- Todo dado vindo do usuário é escapado com `App.u.esc` antes de entrar no HTML.
- A CSP não permite script inline. Não adicionar.
- Nunca colocar no repositório chave secreta (`service_role`, `sb_secret_...`), senha ou token. Só a URL do projeto e a chave pública.
- O arquivo `dados.local.js` é pessoal e fica fora do git.

## Commits

- Formato: `tipo(escopo): resumo` em português, no imperativo, tipos `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `build`.
- Corpo com lista curta explicando **o que mudou e por quê**, uma linha por ideia.
- Um assunto por commit.
- Autor `EMANON2U` com o e-mail noreply do GitHub, configurado neste repositório.
- Sem coautor e sem linha de atribuição de ferramenta de IA.
- Subir (`git push`) a cada ajuste concluído.

## Design

- Toda tela nova ou alterada passa pelo checklist de Gestalt (7 leis) e Nielsen (10 heurísticas), com tabela de nota e problema, e é conferida de novo depois de corrigir.
- Conferir com Playwright em 390 px e 1440 px: rolagem lateral, foco por teclado, alvos de 44 px, contraste e `prefers-reduced-motion`.
- Antes de inventar um estilo novo, ver se o `DESIGN_SYSTEM.md` já tem o componente.

## Perguntar antes quando

- O pedido contradiz um documento.
- Há mais de um jeito razoável de fazer e a escolha muda o produto.
- Falta uma regra de negócio ou um dado (por exemplo, dados do MEI).
- A mudança mexe no Supabase real ou deixa algo público.

## Nunca

- Inventar o que não está no PRD.
- Apagar dados ou arquivos sem backup e sem perguntar.
- Desligar teste, política de segurança do banco ou a CSP para fazer algo funcionar.
- Dizer que está pronto sem ter testado.
- Testar com dados de terceiros ou em canal público.
