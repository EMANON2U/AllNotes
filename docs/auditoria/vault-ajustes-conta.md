# Auditoria de Vault, Ajustes, Conta e Importar (10/12/2026)

Escopo: `js/vault.js`, `js/ajustes.js`, `js/conta.js`, `js/importar.js`, CSS de cada um, `css/markdown.css` e `css/legal.css` (só visual; texto legal intacto). Método: auditoria de sinais de aparência de IA e correção em passes (espaço, cor, ícone, texto, tipografia, layout, detalhes, movimento).

## Mudanças principais

- Ajustes virou lista agrupada, estilo iOS. Foram removidos Intensidade do vidro, as cores de destaque, fundo e superfície e a opção Barra lateral. As chaves `apCor`, `apFundo`, `apSuperficie` e `apVidro` são ignoradas e apagadas de prefs ao aplicar.
- Vault ganhou linha de estado, texto sobre o que é cifrado e confirmações sem borda vermelha.
- Login e Conta ficaram em coluna única, com marca sólida e texto de acesso só por convite.
- Sem emoji, gradiente ou brilho; botões e campos com raio 10, peso 500, tokens de `base.css`.
- Páginas legais passaram para a paleta quente e a fonte Geist.

Colunas: Nota é o estado antes da correção; Depois é o resultado do checklist rodado de novo.

## Vault (#/vault)

| Princípio | Nota (antes) | Problema achado (ANTES) | Correção aplicada | Nota DEPOIS |
|---|---|---|---|---|
| Proximidade | atenção | Cartões soltos com espaçamentos próprios (24, 18, 16). | Blocos sem caixa, separados por filete; espaços só por tokens. | ok |
| Similaridade | atenção | Botão de apagar nota em vermelho em cada linha, competindo com o título. | Ação em cinza, vermelha só ao passar o mouse ou focar; destrutivos continuam identificáveis por rótulo. | ok |
| Continuidade | ok | Lista de notas alinhada à esquerda. | Mantido; linhas de 60 px. | ok |
| Fechamento | ok | Notas fechadas por borda. | Lista em um só contêiner com filetes. | ok |
| Figura e fundo | atenção | Cartões de mesmo peso para criar, segurança e apagar. | Só a lista tem superfície; segurança e apagar são texto e botão. | ok |
| Região comum | falha | Card dentro de card nas confirmações de apagar. | Confirmação vira faixa de fundo neutro dentro da linha, sem borda vermelha. | ok |
| Simetria | ok | Coluna única à esquerda. | Mantido, largura 760. | ok |
| 1 Visibilidade do estado | falha | Estado travado/aberto só se deduzia dos botões. | Linha de estado sempre no cabeçalho: "Travado" ou "Aberto, trava sozinho após N min", com cadeado. | ok |
| 2 Correspondência com o mundo real | atenção | Texto não dizia o que fica cifrado e o que não. | Segurança diz: cifrados título e conteúdo; visíveis datas e quantidade de notas. | ok |
| 3 Controle e liberdade | ok | Travar, Cancelar e Esc existem; senha esquecida tem saída documentada. | Mantido sem mudar a lógica. | ok |
| 4 Consistência e padrões | atenção | Botões em pílula e títulos 700, diferentes do resto. | Botões e campos do sistema (raio 10, peso 500), primário em acento. | ok |
| 5 Prevenção de erros | ok | Apagar nota e Vault pedem confirmação; Vault exige palavra e senha. | Mantido; textos dizem o que acontece. | ok |
| 6 Reconhecimento em vez de memória | ok | Rótulos de campo visíveis. | Mantido; busca com rótulo acessível. | ok |
| 7 Flexibilidade e eficiência | atenção | Sem atalho específico. | Sem mudança; foco automático no campo de senha. | atenção (fora do escopo) |
| 8 Estética e design minimalista | atenção | Sombras e bordas pesadas. | Superfícies sólidas, linha fina, sem sombra além da mínima. | ok |
| 9 Ajudar a reconhecer e corrigir erros | ok | Erros de senha com tempo de espera. | Mantido. | ok |
| 10 Ajuda e documentação | ok | Aviso do que acontece ao esquecer a senha. | Mantido na criação e na troca. | ok |

## Ajustes (#/ajustes)

| Princípio | Nota (antes) | Problema achado (ANTES) | Correção aplicada | Nota DEPOIS |
|---|---|---|---|---|
| Proximidade | atenção | Cartões grandes com campos empilhados, rótulo acima do controle. | Lista agrupada: rótulo à esquerda, controle à direita, grupos separados por 24 px. | ok |
| Similaridade | falha | Rádios, selects e sliders com estilos diferentes. | Tema em segmentado, opções em marca à direita, travas em chave, selects iguais. | ok |
| Continuidade | ok | Menu de seções e painéis alinhados. | Mantido; menu sem caixa. | ok |
| Fechamento | ok | Grupos fechados por borda. | Grupos fechados por linha fina. | ok |
| Figura e fundo | falha | Aviso de contraste e seletores de cor competiam com o tema. | Controles de cor e vidro removidos; Tema no topo. | ok |
| Região comum | falha | Card dentro de card (Perfil, categorias com preenchimento). | Um contêiner por grupo, linhas com filete. | ok |
| Simetria | atenção | Colunas do formulário de Aparência desiguais. | Todas as linhas com a mesma altura. | ok |
| 1 Visibilidade do estado | atenção | Sem retorno ao mudar vários ajustes. | Aplicação imediata; "Restaurar padrão" dá toast; destrutivos dizem o efeito. | ok |
| 2 Correspondência com o mundo real | atenção | Rótulos técnicos (Cor de superfície, Intensidade do vidro). | Rótulos em linguagem simples com dica por linha. | ok |
| 3 Controle e liberdade | ok | Restaurar e Cancelar existem. | Restaurar padrão não toca no tema. | ok |
| 4 Consistência e padrões | falha | Opções de aparência contradiziam o design system. | Um acento e superfícies sólidas; opção Barra lateral removida. | ok |
| 5 Prevenção de erros | ok | Importar e restaurar mostram contagens antes de trocar. | Mantido. | ok |
| 6 Reconhecimento em vez de memória | ok | Valores atuais visíveis. | Mantido. | ok |
| 7 Flexibilidade e eficiência | atenção | Sem busca nos ajustes. | Sem mudança. | atenção (fora do escopo) |
| 8 Estética e design minimalista | falha | Excesso de personalização. | Só tema, densidade, fonte e cantos. | ok |
| 9 Ajudar a reconhecer e corrigir erros | ok | Mensagens de erro locais. | Mantido. | ok |
| 10 Ajuda e documentação | ok | Cada linha com dica curta. | Dicas explicam efeito de exportar, restaurar e excluir conta. | ok |

## Conta e login

| Princípio | Nota (antes) | Problema achado (ANTES) | Correção aplicada | Nota DEPOIS |
|---|---|---|---|---|
| Proximidade | atenção | Marca, título e campos em cartão com sombra. | Coluna única sem caixa, 24 px de ritmo. | ok |
| Similaridade | ok | Dois botões de ação bem diferentes. | Primário em acento, Google secundário. | ok |
| Continuidade | ok | Fluxo vertical. | Mantido. | ok |
| Fechamento | ok | Formulário agrupado. | Mantido. | ok |
| Figura e fundo | falha | Cartão com sombra e logo em gradiente. | Fundo liso, marca sólida com visto, nome em Geist. | ok |
| Região comum | atenção | Cartão sobre fundo. | Sem cartão. | ok |
| Simetria | ok | Conteúdo alinhado à esquerda. | Mantido. | ok |
| 1 Visibilidade do estado | ok | Mensagens de sessão e envio. | Mantido. | ok |
| 2 Correspondência com o mundo real | falha | Texto sugeria cadastro livre. | "O acesso é só por convite" e e-mail do convite. | ok |
| 3 Controle e liberdade | ok | Usar outro e-mail e Sair. | Mantido. | ok |
| 4 Consistência e padrões | atenção | Seção Conta de Ajustes com estilo próprio. | Mesmas linhas de Ajustes. | ok |
| 5 Prevenção de erros | ok | Excluir conta exige digitar o e-mail. | Linha diz que apaga em todos os aparelhos. | ok |
| 6 Reconhecimento em vez de memória | ok | Rótulos sempre visíveis. | Mantido. | ok |
| 7 Flexibilidade e eficiência | ok | Foco automático no e-mail. | Mantido. | ok |
| 8 Estética e design minimalista | atenção | Gradiente e sombra na marca. | Removidos. | ok |
| 9 Ajudar a reconhecer e corrigir erros | atenção | Erro ficava abaixo dos botões e dizia só "e-mail válido". | Erro logo abaixo do campo, com exemplo de formato. | ok |
| 10 Ajuda e documentação | ok | Links para Termos e Privacidade. | Mantido. | ok |

## Folha Importar

| Princípio | Nota (antes) | Problema achado (ANTES) | Correção aplicada | Nota DEPOIS |
|---|---|---|---|---|
| Proximidade | ok | Dica, arquivo e texto agrupados. | Mantido. | ok |
| Similaridade | ok | Botões e campo com raio diferentes. | Todos raio 10. | ok |
| Continuidade | ok | Fluxo único. | Mantido. | ok |
| Fechamento | ok | Prévia em grupo. | Mantido. | ok |
| Figura e fundo | ok | Prévia separada. | Mantido. | ok |
| Região comum | atenção | Prévia em segundo grupo da folha. | Sem caixa dentro de caixa. | ok |
| Simetria | ok | Alinhado. | Mantido. | ok |
| 1 Visibilidade do estado | ok | Formato e contagem aparecem. | Botão mostra "Importar N tarefas". | ok |
| 2 Correspondência com o mundo real | ok | Linguagem direta. | Mantido. | ok |
| 3 Controle e liberdade | ok | Desfazer no toast. | Mantido. | ok |
| 4 Consistência e padrões | atenção | Campo sem foco igual aos outros. | Foco 2 px no acento. | ok |
| 5 Prevenção de erros | ok | Dica diz que nada é trocado ou apagado. | Mantido. | ok |
| 6 Reconhecimento em vez de memória | ok | Mostra as cinco primeiras tarefas. | Mantido. | ok |
| 7 Flexibilidade e eficiência | ok | Colar texto. | Mantido. | ok |
| 8 Estética e design minimalista | ok | Poucos elementos. | Mantido. | ok |
| 9 Ajudar a reconhecer e corrigir erros | ok | Erros explicam formatos aceitos. | Mantido. | ok |
| 10 Ajuda e documentação | ok | Dica de formatos no topo. | Mantido. | ok |

## Testes

Executados em Chromium (Playwright) nos temas claro e escuro, em 1440 e 390 px:

- Vault: criar, escrever, pré-visualizar, salvar, travar, senha errada, destravar, abrir confirmação de apagar.
- Ajustes: tema muda e persiste após recarregar; prefs antigas com `apCor`, `apVidro` e outras não quebram nada e são limpas; Restaurar padrão.
- Importar: CSV colado cria 2 tarefas.
- Tab: foco visível em todo o menu de Ajustes.
- Movimento reduzido ligado no teste de Importar.
- Contraste de texto menor que 4,5:1: nenhum caso nas seções de Ajustes e no Vault.
- Alvos de toque: no celular, todos os controles a 44 px ou cobertos por linha de 52 px; no computador os controles têm 40 px, como no design system.
- Textos em inglês: nenhuma chave sem tradução.
- Sem rolagem lateral e sem erro de JavaScript.

Não testado: login real, sincronização, Google Calendar conectado, importação de arquivo (só texto colado), VoiceOver e Safari.
