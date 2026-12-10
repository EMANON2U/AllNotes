# Auditoria: Tarefas (lista e Kanban), Projetos e formulários

Arquivos: `css/lista.css`, `js/lista.js`, `css/kanban.css`, `js/kanban.js`, `js/sheets.js`, `js/projetos.js`. Método: unslop (auditar sinais de visual genérico, corrigir em passes) mais Gestalt e Nielsen.

## Antes

| Princípio | Nota | Problema achado (ANTES) | Correção aplicada |
|---|---|---|---|
| Proximidade | atenção | Categoria da tarefa só aparecia com a linha aberta; data embaixo do título; grupos de lista dentro de cartões | Meta (prioridade, data, prazo, categoria) à direita da linha; grupos separados por espaço de 32 px e rótulo discreto, linhas por filete |
| Similaridade | falha | Check colorido por categoria; lista, Kanban e Projetos com linguagens diferentes; cartão de projeto com miniatura pastel | Um círculo de concluir em acento nos três lugares; cartão do Kanban com a mesma linguagem da linha; cartão de projeto plano |
| Continuidade | atenção | Colunas de Kanban com sombras e linha de base irregular | Colunas com filete e cartões alinhados na mesma grade de 4 px |
| Fechamento | ok | Grupos fechados por caixas | Sem caixas: o filete e o espaço fecham o grupo |
| Figura e fundo | falha | Pílula ativa em preenchimento forte; sombra nos cartões; hover que levantava o cartão de projeto | Estado ativo é um degrau de superfície; sem sombra nem elevação em repouso e no hover |
| Região comum | atenção | Painel de categorias em cartão; barra em toda categoria | Painel sem caixa; barra só na categoria ativa |
| Simetria | atenção | Altura de linha variável; check desalinhado | Linha de 52 px (56 no celular), check de 44 px centralizado |
| Nielsen 1 Visibilidade do estado | atenção | Concluir tinha efeito só de cor | Traço do visto desenhado em 180 ms; a linha fica 520 ms antes de ir para Concluídas |
| Nielsen 2 Mundo real | ok | Textos claros | Mantidos; frases sem exclamação |
| Nielsen 3 Controle e liberdade | ok | Desfazer já existia | Mantido |
| Nielsen 4 Consistência | falha | `!!!` ora texto, ora inline; botões e chips com formas diferentes | Prioridade vira bandeira mais "Alta" em um só componente; raios 10 e tokens únicos |
| Nielsen 5 Prevenção de erros | ok | Confirmação de apagar concluídas | Mantida |
| Nielsen 6 Reconhecimento | atenção | Rótulos em caixa alta nas folhas | Caixa de frase |
| Nielsen 7 Flexibilidade | ok | Arraste e Alt+setas | Mantidos |
| Nielsen 8 Estética minimalista | falha | Sombras, pílula cheia, ícone grande em estado vazio, miniaturas | Removidos |
| Nielsen 9 Erros | n/a | Sem fluxo de erro nesta área | |
| Nielsen 10 Ajuda | atenção | Dica do Kanban em duas frases | Estado vazio com uma frase e uma ação |

## Depois (checklist de novo)

| Princípio | Nota | Evidência |
|---|---|---|
| Proximidade | ok | Meta junto do título; 32 px entre grupos contra 4 px dentro |
| Similaridade | ok | Mesmo círculo e mesma meta na lista e no Kanban |
| Continuidade | ok | Grade de 4 px, filetes alinhados ao texto |
| Fechamento | ok | Sem caixas |
| Figura e fundo | ok | Ativo = `--card2`; arraste = sombra apenas no item flutuante |
| Região comum | ok | Colunas do Kanban com filete; alvo de soltar muda a superfície |
| Simetria | ok | Linhas de mesma altura |
| N1 | ok | Animação e toast com Desfazer; reduzido: imediato |
| N2 | ok | Sem mudança |
| N3 | ok | Desfazer mantido |
| N4 | ok | Componentes únicos |
| N5 | ok | Mantido |
| N6 | ok | Meta visível sem abrir a linha |
| N7 | ok | Arraste e teclado testados |
| N8 | ok | Sem decoração |
| N9 | n/a | |
| N10 | ok | Vazio com frase e botão |

## Testes

Playwright em 1440 e 390, claro e escuro: sem erros de JS e sem rolagem lateral; 208 linhas com título longo sem quebra; arraste de cartão entre colunas; novo cartão; folha de nova tarefa; concluir com e sem movimento reduzido; contraste do texto de 5,5:1 a 15,9:1; alvos de 44 px no celular (alternador corrigido de 40 para 44).

Pendências: leitor de tela real não testado; foco por Tab na tela inteira depende do menu lateral de outro dono.
