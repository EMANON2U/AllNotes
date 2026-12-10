# Auditoria do Início (10/12/2026)

Escopo: tela Início (`js/inicio.js`, `css/inicio.css`), menu de travas (`js/travas.js`, `css/travas.css`) e pop-up de lembrete (`css/lembrete.css`). Método: auditoria de sinais de "cara de IA" (unslop), correção em passes e conferência em 390 e 1440 px, claro e escuro.

## Sinais de "cara de IA" achados e corrigidos

| Sinal | Antes | Depois |
|---|---|---|
| Saudação com exclamação | "Bom dia!" em negrito 700 num banner tingido | Título "Quinta, 10 de dezembro" em 56 px peso 400, sem caixa; é o único momento de destaque |
| Métrica heroica | Número 56 px com "/8" e dois cartões coloridos (rosa e lavanda) | Frase "1 / 8 tarefas concluídas", linha de progresso de 4 px e duas linhas de lista com valor à direita |
| Ícone decorativo em quadro | Quadro de ícone no menu e miniatura com ícone nos projetos | Ícone de 18 px solto no menu; projeto vira linha com nome, percentual e barra |
| Card dentro de card | Projetos: cartão com borda dentro do widget | Linhas separadas por filete, sem caixa |
| Efeitos | Brilho radial no banner, sombra que cresce ao passar o mouse, opacidade de vidro | Nenhum; cartões com linha fina e sombra mínima |
| Peso e tipografia | Pesos 600 e 700, títulos de 15 px | Pesos 400 e 500, escala do `DESIGN_SYSTEM.md` |
| Controles escondidos | Botões do banner só aparecem ao passar o mouse | Sempre visíveis, discretos |
| Movimento | Entrada com escala e salto | Entrada sobe 8 px; assinatura: o visto do círculo se desenha em 180 ms |

## Checklist antes

| Princípio | Nota | Problema achado | Correção aplicada |
|---|---|---|---|
| Proximidade | atenção | Espaços entre widgets e dentro deles variavam com `clamp` solto | Espaços só pelos tokens `--esp-*`: 16 dentro e 24 entre grupos no computador |
| Similaridade | falha | Quatro estilos de widget (hero tingido, cartão, miniatura, tiles coloridos) | Todos os widgets: mesmo raio 14, mesmo padding 24, mesma linha fina; listas com o mesmo padrão de linha |
| Continuidade | atenção | Linhas de lista com alturas diferentes entre Semana e Projetos | Linhas de 44 px nas duas, filete como guia |
| Fechamento | ok | Cartões fechados por borda | Mantido |
| Figura e fundo | falha | Banner tingido e tiles coloridos competiam com o conteúdo | Fundo neutro; só a data grande tem peso |
| Região comum | atenção | Card dentro de card em Projetos | Removido |
| Simetria | atenção | Resumo e botões desalinhados no banner | Título e controles alinhados ao topo da mesma linha |
| 1 Visibilidade do estado | atenção | Edição só marcada por anel colorido grosso; dia selecionado só por borda | Anel de 1 px no acento; dia selecionado com fundo suave; o visto desenha ao concluir |
| 2 Correspondência com o mundo real | falha | "Bom dia!" genérico | Título com a data de hoje |
| 3 Controle e liberdade | ok | Esc descarta Personalizar | Mantido |
| 4 Consistência e padrões | falha | Botões redondos de 36 px e círculos de 999 px, fora do sistema | Botões com raio 10, 40 px (44 no celular) |
| 5 Prevenção de erros | ok | Personalizar usa rascunho, travas disponíveis | Mantido |
| 6 Reconhecimento em vez de memória | atenção | Controles ocultos até passar o mouse | Sempre visíveis |
| 7 Flexibilidade e eficiência | ok | Teclado, arrastar, tamanhos por container | Mantido |
| 8 Estética e design minimalista | falha | Brilho, gradiente, tiles, ícones em quadros | Removidos |
| 9 Recuperação de erros | n/a | Tela sem formulário nem erro próprio | n/a |
| 10 Ajuda e documentação | ok | Textos de ajuda nos menus | Mantidos, com 13 px e contraste 7,2 |

## Checklist depois

| Princípio | Nota | Observação |
|---|---|---|
| Proximidade | ok | Itens do mesmo grupo a 12 e 16 px, grupos a 24 e 32 |
| Similaridade | ok | Um só tipo de cartão e de linha |
| Continuidade | ok | Colunas de texto alinhadas à esquerda, valores à direita |
| Fechamento | ok | Cartão fechado por linha fina |
| Figura e fundo | ok | A data grande é a figura; cartões são fundo calmo |
| Região comum | ok | Sem caixa dentro de caixa |
| Simetria | ok | Grade de 4 px; controles no canto oposto ao título |
| 1 Visibilidade do estado | ok | Visto desenhado em 180 ms, dia selecionado, anel de edição |
| 2 Correspondência com o mundo real | ok | "Quinta, 10 de dezembro" |
| 3 Controle e liberdade | ok | Inalterado |
| 4 Consistência e padrões | ok | Mesmos botões, raios e pesos do sistema |
| 5 Prevenção de erros | ok | Inalterado |
| 6 Reconhecimento em vez de memória | ok | Controles sempre à vista |
| 7 Flexibilidade e eficiência | ok | Inalterado |
| 8 Estética e design minimalista | ok | Sem efeitos nem decoração |
| 9 Recuperação de erros | n/a | Sem erro próprio |
| 10 Ajuda e documentação | ok | Inalterado |

## Testes

- Capturas em 390 e 1440 px, claro e escuro; sem rolagem lateral e sem erro de JavaScript.
- Concluir tarefa: visto desenhado, linha fica visível até o próximo desenho; com `prefers-reduced-motion: reduce` o visto aparece já pronto.
- Personalizar no computador e no celular, menu de opções, foco por teclado visível.
- Alvos no celular: todos com 44 px ou mais (o círculo de concluir tem 20 px visíveis e área de toque de 44 px). No computador, botões de ícone têm 32 a 40 px.
- Contraste: textos secundários usam `--fg3` (4,6 no claro) ou `--fg2`; conferência automática sobre fundos translúcidos não é conclusiva, foi feita pelos valores do `DESIGN_SYSTEM.md`.

## Pendências fora desta área

- `--folha-veu` não está definido em `css/base.css`: o fundo atrás do pop-up de lembrete e das folhas fica transparente.
- `css/markdown.css` guarda as regras de `.ini-fotos`; usam tokens e continuam válidas.
