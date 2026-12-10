# Auditoria: Calendário, Gastos e Lixeira

Checklist de Gestalt (7 leis) e Nielsen (10 heurísticas) das três telas, antes e depois do redesign. Método de limpeza: etapas do unslop (espaço, cor, ícones, texto, tipografia, layout, detalhes, visuais, movimento). Testado em 390 px e 1440 px, claro e escuro, no app local com dados de exemplo e dados extras (muitas tarefas no mesmo dia, itens com nome longo, valores com centavos, lixeira com tarefas e janela).

Notas: ok, atenção, falha, n/a (com motivo). A coluna "Nota depois" é o resultado do segundo passe do checklist.

## 1. Calendário (#/calendario)

| Princípio | Nota antes | Problema achado (ANTES) | Correção aplicada | Nota depois |
|---|---|---|---|---|
| Proximidade | atenção | Células separadas por 6 px de vão e cada uma com borda própria: a grade lia como 35 caixas soltas. | Grade em linhas finas de 1 px (vão revela a linha), número e tarefas do dia juntos no canto da célula. | ok |
| Similaridade | atenção | Tarefa de dia, hoje e dia fora do mês usavam três fundos e bordas diferentes. | Mesma célula para todos; só o dia fora do mês cai para o fundo da página e o número para o texto discreto. | ok |
| Continuidade | atenção | Cabeçalho dos dias centralizado, números alinhados à esquerda. | Rótulos da semana alinhados ao mesmo recuo do número (esquerda no computador, centro no celular, onde os números também são centrados). | ok |
| Fechamento | ok | Grade lida como bloco. | Contorno de 1 px com raio 14 fecha a grade sem caixa por célula. | ok |
| Figura e fundo | falha | Hoje: borda, fundo e círculo cheio ao mesmo tempo; selecionado: contorno grosso. | Hoje só marca o número (círculo de acento, 24 px). Selecionado (celular) é um anel fino no número. Células sem cor de fundo extra. | ok |
| Região comum | atenção | Lista do dia no celular era um cartão com fundo. | Lista sobre o fundo da página, separada da grade por espaço e linha fina; sem cartão. | ok |
| Simetria | ok | Sete colunas iguais. | Mantido. | ok |
| 1 Visibilidade do estado | atenção | Mês sem tarefas não dizia nada. | Frase "Nenhuma tarefa com data neste mês." sob a grade. Hoje e dia aberto seguem visíveis. | ok |
| 2 Correspondência com o mundo real | ok | Semana começa na segunda em pt, domingo em en; nomes de dia pelo `Intl`. | Mantido. Título com mês em destaque e ano em tom discreto. | ok |
| 3 Controle e liberdade | ok | Esc fecha a lista do dia; setas movem o dia. | Mantido e testado (setas, Enter abre a folha, Esc). | ok |
| 4 Consistência e padrões | atenção | Setas de mês eram os caracteres ‹ e ›, botão "Hoje" em pílula e botão redondo de acento só no celular. | Setas em SVG do mesmo traço dos outros ícones; três botões iguais (raio 10, 40 px, 44 px no celular); "Nova tarefa" vira botão secundário com texto. | ok |
| 5 Prevenção de erro | n/a | Tela só de leitura; criar tarefa abre a folha de edição. | n/a | n/a |
| 6 Reconhecer em vez de lembrar | atenção | Bolinha de categoria era o único sinal no celular. | No computador ponto mais título; no celular a lista do dia mostra ponto, título e hora, e o rótulo da célula diz o número de tarefas. Tarefa feita ganha o texto "feita" para leitor de tela, além do risco. | ok |
| 7 Flexibilidade e eficiência | ok | Setas, Enter, Esc, "Hoje", clique direito no dia, deslizar no celular. | Mantidos. | ok |
| 8 Estética e design minimalista | falha | Vários fundos, bordas e pesos 600 e 700; texto 12 px em negrito nos rótulos. | Um fundo para dias, linhas finas, pesos 400 e 500, sem negrito nos rótulos. | ok |
| 9 Ajudar a reconhecer e corrigir erros | n/a | Sem entrada de dados na tela. | n/a | n/a |
| 10 Ajuda e documentação | n/a | Sem ajuda própria; atalhos ficam em Ajustes. | n/a | n/a |

Contraste medido: texto discreto 4,6:1 sobre o fundo claro e 5,3:1 no escuro; texto 2 acima de 6,8:1. Alvos no celular: dias, botões do mês e "Nova tarefa" com 44 px ou mais; linhas da lista do dia com 56 px.

## 2. Gastos (#/gastos)

| Princípio | Nota antes | Problema achado (ANTES) | Correção aplicada | Nota depois |
|---|---|---|---|---|
| Proximidade | falha | Três cartões com ícone de cor, categorias e itens em caixas separadas; filtros longe da lista que filtram. | Resumo, categorias e itens agrupados por espaço e linha fina. Filtros passam para o cabeçalho da lista de itens. | ok |
| Similaridade | falha | Previsto em preto, Pago em verde, Falta pagar em marrom: três tratamentos para o mesmo tipo de dado. | Os três valores com o mesmo tamanho, peso e cor; só o rótulo diferencia. | ok |
| Continuidade | falha | Números à direita de larguras variáveis (botão "Marcar como pago" com largura própria), colunas desalinhadas entre linhas. | Colunas fixas (Previsto, Pago, ação), valores alinhados à direita, tabulares, com cabeçalho de colunas. | ok |
| Fechamento | atenção | Cada bloco num cartão. | Blocos fechados por linhas finas, sem cartões. | ok |
| Figura e fundo | falha | Três valores disputando atenção com cor. | Um único momento: o resumo em números de 32 px com uma barra de progresso de acento (pago sobre o previsto). Resto em tons neutros. | ok |
| Região comum | atenção | Cartão dentro de cartão no bloco de categorias. | Sem cartões; linha fina e espaço delimitam cada região. | ok |
| Simetria | ok | Três colunas iguais. | Três colunas iguais com divisórias finas; no celular, linhas com rótulo à esquerda e número à direita. | ok |
| 1 Visibilidade do estado | atenção | "Pago" mostrava "—" no resumo; sem proporção. | Pago mostra R$ 0 quando nada foi pago; barra e frase "53% do previsto pago" e "2 de 7 itens pagos"; subtítulo de cada valor conta os itens. Barra com `role="progressbar"`. | ok |
| 2 Correspondência com o mundo real | atenção | Valores com centavos saíam como "R$ 4.459,9". | Um formato só: sem decimais quando o valor é inteiro, duas casas quando há centavos. | ok |
| 3 Controle e liberdade | ok | "Marcar como pago" e "Desfazer". | Mantido; "Desfazer" vira botão de texto discreto. | ok |
| 4 Consistência e padrões | atenção | Pílulas de acento para filtro, botão pílula para a ação, estilos próprios por bloco. | Filtros como botões de texto com aria-pressed, ação com o botão secundário de raio 10, mesmos títulos de seção do resto do app. | ok |
| 5 Prevenção de erro | ok | Marcar como pago é reversível e não apaga valor. | Mantido. | ok |
| 6 Reconhecer em vez de lembrar | falha | Rótulos "Previsto" e "Pago" em cada linha, pequenos; em outras larguras sumiam. | Cabeçalho de colunas sempre visível no computador; no celular o rótulo aparece em cada célula. O rótulo continua no leitor de tela em ambos. Categorias mostram "Pago R$ …" com rótulo. | ok |
| 7 Flexibilidade e eficiência | ok | Linha inteira abre o item, botão marca como pago, filtros. | Mantido. | ok |
| 8 Estética e design minimalista | falha | Ícones coloridos, cores de estado em valores, pesos 700, sombra e cartões. | Sem cor de estado nos valores, pesos 400 e 500, uma barra de acento e uma categoria em destaque (a maior) com as demais em cinza. | ok |
| 9 Ajudar a reconhecer e corrigir erros | n/a | Sem entrada de dados na tela. | n/a | n/a |
| 10 Ajuda e documentação | atenção | Estado vazio sem ação. | Estado vazio com frase que explica o próximo passo e botão "Nova tarefa". | ok |

Contraste medido: texto discreto 4,6:1 a 5,3:1; texto 2 acima de 6,8:1. Alvos no celular: botões de ação, filtros e título do item com 44 px ou mais. Sem rolagem lateral em 390 px com nomes longos.

## 3. Lixeira (#/lixeira)

| Princípio | Nota antes | Problema achado (ANTES) | Correção aplicada | Nota depois |
|---|---|---|---|---|
| Proximidade | ok | Texto e ações da linha juntos. | Mantido; título e data de exclusão juntos, ações à direita (abaixo no celular). | ok |
| Similaridade | ok | Todas as linhas iguais. | Mantido. | ok |
| Continuidade | atenção | Títulos de grupo recuados 18 px em relação às linhas. | Título do grupo e linhas na mesma borda esquerda. | ok |
| Fechamento | atenção | Cada grupo em cartão. | Linhas finas em vez de cartões. | ok |
| Figura e fundo | atenção | "Excluir para sempre" e "Restaurar" de peso parecido, confirmação no meio da linha em texto pequeno. | Restaurar em acento, excluir em vermelho, confirmação com texto próprio na linha e, para esvaziar tudo, uma faixa abaixo do cabeçalho. | ok |
| Região comum | atenção | Cartão por grupo. | Grupos separados por espaço e linha fina. | ok |
| Simetria | ok | Layout simples. | Mantido. | ok |
| 1 Visibilidade do estado | atenção | Estado vazio com ícone grande; prazo urgente só em cor. | Frase de vazio sem ícone; prazo vira texto "Some hoje" ou "N dias restantes" e fica vermelho nos últimos 3 dias (o texto já carrega o sentido). Toast ao restaurar. | ok |
| 2 Correspondência com o mundo real | ok | Termos de lixeira. | Mantido. | ok |
| 3 Controle e liberdade | atenção | Confirmação não devolvia o foco. | O foco vai para "Cancelar" ao abrir a confirmação e volta ao botão de origem ao cancelar. | ok |
| 4 Consistência e padrões | ok | Mesmos botões de texto do app. | Mantido. | ok |
| 5 Prevenção de erro | falha | Confirmação dizia só "Excluir para sempre?"; para janela não avisava que os itens dela somem. | Texto diz o efeito: "Será excluído para sempre. Não dá para desfazer."; para janela: "A janela e os itens apagados dela serão excluídos para sempre…"; esvaziar diz quantos itens. | ok |
| 6 Reconhecer em vez de lembrar | ok | Data de exclusão e prazo na linha. | Mantido. | ok |
| 7 Flexibilidade e eficiência | ok | "Esvaziar lixeira" no cabeçalho. | Mantido. | ok |
| 8 Estética e design minimalista | atenção | Títulos em 700, cartões. | Títulos em 500, lista sem cartão. | ok |
| 9 Ajudar a reconhecer e corrigir erros | n/a | Nada falha nesta tela. | n/a | n/a |
| 10 Ajuda e documentação | atenção | Vazio não dizia por quanto tempo ficam os itens. | "Itens excluídos ficam aqui por 30 dias e depois somem. Dá para restaurar até lá." | ok |

Contraste: vermelho de erro 6,1:1 (claro) e 6,4:1 (escuro). Alvos no celular: ações com 44 px.
