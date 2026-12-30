# Sistema de design do AllNotes

Regras para as telas parecerem do mesmo app. Valem para toda tela nova e para o redesign das telas existentes. Os valores marcados esperam a aprovação do responsável; o resto decorre das regras do projeto.

Contraste citado abaixo é a razão calculada pela fórmula WCAG 2.x sobre o fundo indicado.

## 1. Direção

- **Produto.** App de tarefas, calendário, gastos e notas cifradas para um grupo fechado de até 30 pessoas.
- **Modo da tela.** Operar: a pessoa abre todo dia, várias vezes. Clareza, consistência e velocidade valem mais que expressão. Padrões que ela já conhece.
- **Caráter.** Calmo, exato, discreto. Luxo aqui é precisão e silêncio: espaço, alinhamento, detalhe fino e nenhum efeito.
- **Mundo.** Papel e tinta, luz de mesa à noite. Define o tom dos neutros e o acento.
- **Momentos.** Poucos lugares onde a tela ganha riqueza: a data grande do Início, o gráfico principal de Gastos e o marco de concluir uma tarefa. O resto fica quieto.
- **Assinatura.** O círculo de concluir: ao marcar, o traço do visto se desenha em 180 ms. É o único detalhe próprio do produto e só aparece onde há tarefa.
- **Login e 404.** Seguem os tokens e o tema do app. Login no computador (1000 px ou mais): formulário central em pílulas e quatro peças reais do app flutuando nos cantos (tarefas que se marcam, gastos do mês, semana, nota), com leve parallax do ponteiro. Login abaixo de 1000 px: faixa de itens correndo no topo, título gigante "Suas [tarefas, contas, notas, ideias] em ordem." e formulário embaixo. 404: o número formado por pontos que se espalham com o ponteiro ou o dedo, sem esticar. Com movimento reduzido tudo fica parado.
- **Teste do template.** Trocando o nome por outro app de tarefas, a tela ainda serviria? Se sim, empurrar mais a direção no texto, no momento e na assinatura.

## 2. Cores

Tema claro e tema escuro, seguindo o sistema (`prefers-color-scheme`), com escolha manual em Ajustes. O escuro desenha a elevação com degraus de superfície e linha fina; não é o claro invertido.

Neutros em rampa quente de saturação muito baixa. Nenhuma superfície lê como uma cor.

| Papel | Claro | Escuro |
|---|---|---|
| Fundo da página | `#f8f6f2` | `#10100f` |
| Superfície (card) | `#fdfcfa` | `#1c1c1a` |
| Superfície elevada (campo, linha ativa) | `#f0ede7` | `#272724` |
| Linha fina | texto 1 a 8% | texto 1 a 8% |
| Texto 1 | `#1d1b18` (15,9) | `#f2f1ec` |
| Texto 2 | `#57524a` (7,2) | `#c2c0b8` |
| Texto discreto (só meta e legenda) | `#756f66` (4,6) | `#9b998f` |

**Acento (aprovado):** verde-cipreste, usado em no máximo uns poucos por cento da tela: ação principal, seleção e o número que importa.

| Papel | Claro | Escuro |
|---|---|---|
| Acento | `#2d5a4c` (7,3 no fundo) | `#8cc7b1` (9,6 no fundo) |
| Texto sobre o acento | `#ffffff` (7,8) | `#0f1a16` (9,3) |

Cores de estado, sempre acompanhadas de rótulo ou ícone, nunca sozinhas:

| Estado | Claro | Escuro |
|---|---|---|
| Atrasada, erro | `#b42318` (6,1) | `#f08a80` |
| Pago, sucesso | `#1f7a4d` (4,9) | `#5cc08f` (8,2) |
| Atenção | `#8a5a00` (5,5) | `#e8b266` |

Categorias das tarefas usam uma paleta de **seis** tons apagados, com a mesma luminosidade, ligados a um nome e a um ponto pequeno. Cor da categoria nunca é o único sinal.

Proibido: gradiente de matiz para matiz, texto em gradiente, brilho colorido, sombra colorida, malha ou manchas de cor no fundo, vidro como enfeite, roxo e neon.

## 3. Tipografia

- **Família:** uma só, **Geist** (licença OFL), hospedada no próprio site em `fonts/` para não depender de CDN e manter a CSP. Reserva: `-apple-system, "Segoe UI", system-ui, sans-serif`.
- **Pesos:** 400 e 500; 600 só para ênfase rara. Nada de 700 a 900.
- **Hierarquia por tamanho e cor**, não por peso.
- **Caixa de frase** em tudo. Sem rótulo em maiúsculas com espaçamento largo.
- **Números** com `font-variant-numeric: tabular-nums` e um formato só por tela.
- **Espaçamento entre letras:** 0 abaixo de 16 px; de 40 px para cima pode chegar a -0,02em.
- **Títulos** com `text-wrap: balance`. Texto corrido entre 45 e 75 caracteres por linha.

| Uso | Tamanho / linha | Peso |
|---|---|---|
| Meta, contagem, legenda | 12 / 16 | 400 |
| Texto secundário | 13 / 20 | 400 |
| Corpo, itens de navegação | 15 / 22 | 400, 500 |
| Título de seção | 17 / 24 | 500 |
| Título de tela | 28 / 32 | 500 |
| Data do Início (momento) | 56 / 56 no computador, 40 / 44 no celular | 400 |
| Valor em destaque (Gastos) | 32 / 36 | 500 |

## 4. Espaçamento e layout

- Grade de **4 px**. Escala: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80.
- Mesma coisa, mesmo tamanho: todas as linhas de uma lista têm a mesma altura e o mesmo espaço entre si.
- Espaço dentro do grupo menor que o espaço entre grupos. Mais espaço acima do título que abaixo.
- Page padding: 16 no celular, de 24 a 64 no computador, conforme a largura. O conteúdo usa a largura toda; leitura longa (nota, Vault) fica centrada.
- Navegação no computador: pílula embaixo, ao centro, com ícone e nome em todos os itens (Início, Planejar, Anotar, + Criar, Dinheiro, Lixeira, Ajustes). Planejar, Anotar, Dinheiro e Criar abrem um menu que sobe da pílula, um por vez. Some no quadro aberto e durante a seleção de vários. No celular, barra de abas embaixo com alvo de 44 px.
- Cabeçalho no computador: busca só com o ícone em cima à esquerda, voltar logo abaixo dela, título no centro e ações à direita.
- Troca de visão (Lista e Kanban, Grade e Kanban, por pastas e só notas): um botão quadrado com o ícone da outra visão e o nome "Ver: ...". Não usar alternador.
- Alvo de toque mínimo de 44 px, mesmo quando a marca visual é menor.
- Alinhamento: ícones numa coluna, rótulos começando na mesma linha, valores em dinheiro à direita, todos na mesma borda.
- Data, hora, contagem e ação de um item ficam junto do nome dele (sob o título ou logo depois), não no outro lado da tela.
- Responsivo é estrutural: reordenar e colapsar, não diminuir. Ordem de foco igual à ordem visual.
- Pontos de quebra: 390, 768, 1024, 1440.
- Sem card dentro de card. Agrupar por proximidade antes de pôr caixa.

## 5. Elevação, formas e movimento

- **Claro:** sombra pequena e neutra `0 1px 2px rgb(0 0 0 / 0.05)`; elementos flutuantes `0 8px 24px rgb(0 0 0 / 0.08)`.
- **Escuro:** degraus de superfície e linha fina, sem sombra, exceto em elementos flutuantes.
- **Raios:** campo e botão 10, cartão 14, painel e folha 20, etiqueta 6. Raio interno = raio externo menos o espaço entre os dois, nunca menos de 4.
- **Movimento:** uma curva só, `cubic-bezier(0.22, 1, 0.36, 1)`. Passar o mouse e pressionar 140 ms; menus 200 ms; entrada de folha 320 ms; saída de folha e diálogo 140 ms (desce 8 px e some; no celular a folha desce inteira em 200 ms). Troca de tela: o conteúdo sobe 8 px e aparece em 200 ms. Entrada sobe de 8 px. Pressionar encolhe a 0,98.
- Concluir, excluir e desfazer: as linhas vizinhas deslizam para o lugar novo em 200 ms e o item que volta acende. Mês e dia entram 12 px do lado para onde a pessoa foi. Senha errada e gasto sem valor tremem uma vez, 4 px. Nada disso vale para filtro, busca ou setas do teclado no mês. O visto de concluir é o mesmo na lista, no Kanban e no Início: cresce de 0,6 a 1 em 180 ms.
- Animar só `color`, `background-color`, `border-color`, `opacity`, `transform` e `stroke-dashoffset` (o visto). Nunca largura, altura, margem ou desfoque grande.
- Nada se move em laço (a arte do login para sozinha 5 s depois de cada mudança). Sem `hover` que escale cartão. Ações repetidas (filtrar, trocar de aba) quase sem animação.
- `prefers-reduced-motion: reduce` desliga tudo, e nada fica escondido por causa disso. O realce do item salvo continua, como cor parada.

## 6. Ícones

Um conjunto só, de traço, 18 px com traço de 1,5. Cor do papel de texto (2 ou discreto). O mesmo espaço de 8 px até o rótulo. Nada de emoji. A cor de categoria é um ponto pequeno, nunca o ícone colorido. Lápis é editar; os controles deslizantes são só de Ajustes. Sem internet e erro de sincronização têm ícone próprio na barra, além da cor.

## 7. Componentes

- **Botão principal:** cor de acento, texto sobre acento, 40 de altura (44 no celular), raio 10. Um por tela.
- **Botão secundário:** superfície elevada com linha fina, texto 1.
- **Botão de texto:** sem fundo, para ações de baixo peso.
- **Campo:** superfície elevada, linha fina, foco com anel de 2 px no acento mais 2 px de afastamento. Rótulo sempre visível; o placeholder nunca substitui o rótulo. Dentro de folha o anel de 2 px fica por dentro da linha; campo com erro e foco mostra os dois, erro por fora e acento por dentro. Rótulo que repete o título da seção fica só para leitor de tela.
- **Campo rápido (Gastos):** uma linha de texto com botão quadrado de enviar (44) dentro dela, texto 17 e contorno forte, porque é a ação principal da tela. O botão só ganha o acento quando a frase já tem valor. No computador fica no topo, com até 640 de largura; no celular fica fixo sobre as abas e sobe com o teclado (com a tela vazia, fica no topo, junto dos exemplos). No celular o rótulo existe só para leitor de tela, exceção à regra acima: a barra é única na tela e o exemplo no campo já diz o que escrever.
- **Linha de prévia:** mostra o que vai ser gravado antes de gravar ("R$ 25,00 · Mercado · Casa · hoje"), com um seletor pequeno para corrigir a categoria. Aparece 180 ms depois de parar de digitar, é lida por `aria-live="polite"` e some com o campo vazio. Erro ocupa o mesmo lugar, em vermelho e com contorno no campo.
- **Selo de tipo:** ícone e nome em fundo neutro ("Gasto"), sem cor própria; separa gasto avulso de tarefa com valor.
- **Linha de tarefa:** círculo de concluir (assinatura), título e, sob o título, a meta discreta (data, prazo, prioridade, subtarefas, categoria), nunca na outra ponta da linha. Com subtarefas, a meta mostra as feitas e o total ("2/5"). Na busca, o termo achado ganha fundo `--selecao` e peso 600.
- **Compromisso no calendário:** etiqueta preenchida com o fundo claro da categoria (`App.u.pastel`), hora e título, sem círculo e sem ponto. É o oposto da tarefa, que é contorno com círculo: a forma diz o tipo mesmo sem a cor. De vários dias, vira uma barra contínua entre as células, com canto redondo só no começo e no fim. No Início e na busca vale a mesma etiqueta preenchida.
- **Seletor de tipo:** o controle segmentado de Ajustes (`.aj-seg`) em largura cheia, no topo da folha.
- **Folha e diálogo:** só quando a tarefa pede interrupção. Fecham com Esc e toque fora (exceto lembrete). Foco preso dentro e devolvido ao fechar.
- **Menu:** aparece em 200 ms a partir de onde abriu, teclas de seta navegam. Cada item tem ícone numa coluna só; a ação destrutiva fica por último, depois de um separador.
- **Aviso (toast):** diz o que aconteceu e oferece Desfazer. Fica acima de folha aberta, empilha até 3, dura pelo tamanho do texto (no mínimo 8 s com Desfazer), pausa com o mouse ou o foco, tem botão de fechar, fecha com Esc, desfaz com Ctrl/Cmd+Z e não atravessa a troca de tela. Diz qual objeto (nome cortado em 28 caracteres): "Tarefa “Comprar pão” excluída". Ajuste sem efeito visível na hora confirma com "Preferência salva" (1,6 s); os que mudam a tela não avisam. No toque, deslizar para o lado fecha.
- **Retorno de ação:** criar e salvar mostram aviso curto, e o item novo ou editado rola para a vista e acende o fundo em verde suave por 1,2 s.
- **Passar o mouse, pressionar, desabilitado:** linha clicável ganha o fundo neutro no hover e um tom a mais ao pressionar; cartão encolhe a 0,98. Desabilitado é sempre 50% de opacidade com cursor de proibido, e não reage ao hover; quando o motivo não é óbvio, o botão aponta para a dica por `aria-describedby`. Ação destrutiva ao lado de uma segura fica mais afastada (16 px a mais) e com 40 px de altura. Rótulos de navegação, cartões e botões não são selecionáveis; texto de conteúdo é.
- **Barra de formatação (nota):** botões só de ícone sem fundo, 44 de altura, em quatro grupos separados por 12 de espaço: títulos, negrito e itálico, listas, link e Desfazer. Título e Subtítulo levam o nome ao lado a partir de 1000 de largura; abaixo disso, só o ícone, para a barra caber. Ligado usa `--acento-suave` com `--acento-texto`. No computador aparece ao escrever, logo abaixo da linha em que o cursor está, e acompanha o texto; no celular aparece ao escrever, acima do teclado, com os nove botões dividindo a largura (mínimo 40, exceção à regra de 44, para caberem todos de 360 em diante).
- **Chip de vínculo (nota):** ícone do tipo, nome em uma linha e "x" para desligar, 36 de altura (44 no celular). O corpo abre a tarefa ou o projeto por cima da nota. Alvo removido: contorno tracejado, texto 2 e a palavra "removida" ou "removido"; na Lixeira, leva a ela. Tarefa concluída traz "concluída" em texto 2, e a data quando outra tarefa da nota tem o mesmo nome. "Ligar" é o último da fila, tracejado como "Nova pasta". Até 8 à vista, o resto em "Mostrar todas (n)".
- **Alerta de limite (Gastos):** folha com o nome da categoria no título e uma frase com gasto e limite do mês. "Concluído" é o botão principal; "Não quero ver mais" é texto sem fundo, e o alerta volta em Ajustes, Gastos. Gasto salvo mostra só o aviso com Desfazer.
- **Tela Notas:** um botão no cabeçalho alterna entre só as notas e por pastas. Por pastas, as pastas são cartões em grade (quadro com o ícone, nome, contagem e menu), o último é o cartão tracejado "Nova pasta", e as notas sem pasta vêm depois, sob o título "Sem pasta". No computador as notas também são cartões, com o cartão tracejado de nova nota no fim; no celular seguem em linhas.
- **Cartão de criar:** contorno tracejado, ícone de mais e o nome da ação. No computador fecha a grade de Notas, Quadros, Hábitos e Vault; no celular só "Nova pasta" aparece, porque o botão flutuante já cria o resto.
- **Modelos:** um ícone (três quadrados e um mais). Na nota abre um menu com os quatro primeiros (só com o texto vazio), "Ver todos os modelos" e "Salvar como modelo". Na tela Notas e na tarefa nova abre a folha de modelos.
- **Vault travado:** depois da primeira senha errada, a mensagem fica à esquerda, sob o campo, e "Esqueci a senha" à direita. O link abre a confirmação de apagar o Vault, a única saída.
- **Hábito:** o botão de compacto ou completo aparece com o mouse em cima, o toque ou o foco no cartão; no menu é um item só, que alterna.
- **Seção "Notas ligadas":** no fim da folha de tarefa, compromisso e projeto, com a linha das etapas (`.etapa`). Embaixo, "Nova nota" e "Ligar nota existente". Linha desligada continua no lugar, riscada, com "Desfazer".
- **Seletor com busca:** folha com campo de busca no topo e caixas de marcar em grupos, os já ligados primeiro. Marcar grava na hora; "Fechar" só fecha.
- **Sair com alteração:** ação dentro da folha que leva a outra tela pergunta antes, numa faixa presa acima do rodapé: Descartar, Continuar editando, Salvar e abrir.
- **Rodapé de folha:** Cancelar e a ação ficam embaixo, nunca no topo. No celular os dois dividem a largura; no computador ficam à direita.
- **Escolhido em seletor:** preenchido no acento, com o texto sobre o acento.
- **Barra de baixo:** até quatro itens escolhidos pela pessoa, mais "Mais". Não some ao digitar. Só some no celular com um quadro aberto, e a seta do topo volta.
- **Primeiro acesso:** tour em janela central com fundo escurecido; Pular à esquerda, voltar (seta) e Continuar à direita.
- **Aviso de novidades:** faixa de cartão no topo do Início, com uma frase, "Ver novidades" e fechar. Uma linha no computador; no celular, o botão desce. Fica até a pessoa fechar ou abrir a tela.
- **Novidades (Ajustes):** um bloco por versão, grupos por categoria dentro dele e versões antigas recolhidas.
- **Alerta de limite:** discreto é uma faixa que some em 6 s; normal é uma janela com "Entendi"; forte usa o vermelho de erro, treme e vibra no celular.
- **Quadro:** fundo pontilhado (ou grade, ou liso, por quadro, com cor de fundo entre os tons pastel), cards de raio 10 com contorno inteiro. A cor do card pinta contorno e fundo claro, nunca uma faixa. Tracejado quer dizer item removido ou módulo desligado. Selecionado: contorno de 2 px no acento.
- **Controles do quadro:** adicionar fica embaixo no centro, com ícone e nome; zoom à direita; ações do selecionado flutuam perto dele e, no celular, tomam o lugar da barra de adicionar. No toque cada ação tem o nome embaixo do ícone; no mouse o nome aparece na dica.
- **Grupo no quadro:** área com contorno contínuo e nome no alto, atrás dos cards. A cor pinta contorno e um fundo leve.
- **Vários selecionados:** contorno de 2 px em cada card, sem as bolinhas de ligar, e uma barra só para todos. Achado da busca: fundo no tom do acento claro.
- **Mapa do quadro:** 200 x 100 px no canto de baixo, com um retângulo na parte à vista, sempre inteiro dentro do mapa. Some na apresentação.
- **Apresentação:** o quadro toma a tela, o card da vez fica centralizado com contorno no acento e a barra de baixo tem anterior, posição, próximo e Encerrar.
- **Estado vazio:** uma frase que explica o próximo passo e um botão com a ação. Dois tamanhos: de tela (ícone de traço 40 px, título, frase e botão, centrado) e compacto, para mês e coluna (frase e botão de texto). Busca sem resultado diz o termo buscado e oferece "Limpar busca". Gastos tem estado vazio próprio: resumo zerado com barra tracejada e guia de 3 passos com exemplos que preenchem o campo.
- **Carregando:** esqueleto com a forma do conteúdo, só depois de 150 ms; opacidade apenas; parado com movimento reduzido. O contêiner fica com `aria-busy` e o texto de espera continua para leitor de tela. Ação demorada (Vault) troca o rótulo do botão pelo que está acontecendo e trava os campos.
- **Erro:** diz o problema e como resolver, no lugar onde ocorreu. Em folha: texto em vermelho logo abaixo do campo, contorno do campo na cor de erro, foco no primeiro campo errado; nunca só o balão do navegador.

## 8. Texto da interface

- Português do Brasil, voz direta e calma. Botão diz a ação: "Salvar alterações", não "OK".
- Sem exclamação, sem saudação ("Bom dia!"): o título nomeia o contexto, como "Quinta, 10 de dezembro".
- Rótulos curtos, sem ponto final. Parágrafos de várias frases mantêm o ponto.
- Sem palavras de propaganda e sem número que não possa ser provado.
- Dados de exemplo plausíveis, nunca `123.456`.

## 9. Acessibilidade (piso)

- Contraste do texto comum e do placeholder ≥ 4,5:1; texto grande ≥ 3:1; ícones e bordas de controle ≥ 3:1.
- Todo controle tem nome acessível. Imagens têm `alt`. Títulos em ordem.
- Tab chega primeiro ao "Pular para o conteúdo". O anel de foco aparece na hora e nunca fica sob o cabeçalho.
- Cor nunca é o único sinal.
- Toque ≥ 44 px. Campo ≥ 16 px no celular para evitar o zoom do iOS. Vale para todo aparelho de toque (`pointer: coarse`), não só abaixo de 720 px.
- Atalhos de uma tecla podem ser desligados em Ajustes; Esc e Ctrl + Z continuam.
- Com cores forçadas pelo sistema, seleção, barras, caixas e foco usam as cores do sistema.

## 10. Faça e não faça

| Faça | Não faça |
|---|---|
| Um elemento em destaque por tela | Dois ou três competindo |
| Agrupar por espaço e alinhamento | Colocar caixa em volta de tudo |
| Neutros quentes e um acento | Gradiente, vidro, neon, roxo |
| Mesmo componente para a mesma função | Estilo novo por tela |
| Dizer o estado: salvando, salvo, offline | Deixar a pessoa adivinhar |
| Oferecer Desfazer | Pedir confirmação para tudo |

## 11. Como verificar uma tela

1. Capturar em 390 x 844 e 1440 x 900, no claro e no escuro, e olhar as quatro imagens.
2. Teste de apertar os olhos: dá para ver o principal, o secundário e os grupos, nessa ordem?
3. Conferir `scrollWidth <= innerWidth` em 320, 390, 768, 1024 e 1440.
4. Percorrer com Tab: foco visível, ordem lógica, nada sem nome.
5. Medir alvos de toque e contraste.
6. Emular `prefers-reduced-motion: reduce`.
7. Provar os estados: vazio, carregando, erro, texto longo, e listas com 0, 1 e 200 itens.
8. Preencher a tabela de Gestalt (7) e Nielsen (10) e corrigir o que for "atenção" ou "falha". Conferir de novo.

## 12. Lacunas conhecidas

- A paleta de seis tons de categoria ainda não foi definida em valores.
- Logo, ícone do app e imagem de compartilhamento serão explorados e desenhados na etapa de marca.
- Escala de tipografia para inglês não foi medida, e o texto em inglês costuma ser mais curto.
