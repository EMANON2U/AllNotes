# AllNotes v3 — contrato entre módulos

App sem build: `index.html` + scripts clássicos (sem ES modules). Sem conta configurada roda só local, inclusive via `file://`; com `js/config.js` preenchido, tem login e sincronização (ver "Contas e sincronização"). Tudo no objeto global `window.App`. Idioma da UI e do código: português.

## Arquivos e donos

| Arquivo | Dono | Conteúdo |
| --- | --- | --- |
| `index.html` | fase 0 | Casca: rail, navbar, `#view`, diálogos, toast; carrega CSS e scripts na ordem abaixo |
| `css/base.css` | fase 0 | Tokens, casca, componentes comuns |
| `js/core.js` | fase 0 | Estado, migração, salvar, eventos, utilitários, CRUD, toast, roteador, registro de visões |
| `js/i18n.js` | i18n | Dicionário inglês (`App.I18N.en`) dos textos de core, sheets, lista, projetos, app e das fatias sem dono próprio; carrega logo depois de `core.js` |
| `js/sheets.js` | fase 0 | Formulários: item, projeto, janela |
| `js/lista.js` | fase 0 | Visão lista de uma janela de itens (tarefas e janelas custom) |
| `js/projetos.js` | fase 0 | Visão grade de projetos + detalhe |
| `js/app.js` | fase 0 | Monta rail, navbar, busca, inicia roteador (carrega por último) |
| `js/inicio.js`, `css/inicio.css` | fase 1 (E) | Dashboard: widgets numa grade de 48 colunas, modo Personalizar (mover, 8 lados de redimensionar, remover), sem buracos ao soltar. Personalizar edita um rascunho em memória: nada é gravado nem sincronizado antes de Concluir; Esc, troca de rota/janela, recarregar ou fechar descartam |
| `js/kanban.js`, `css/kanban.css` | fase 1 (A) | Visão kanban de qualquer janela, colunas editáveis; colunas e cartões arrastáveis por ponteiro e teclado |
| `js/travas.js`, `css/travas.css` | fase 3B | `App.travas`: travas "layout" e "cards" (prefs), botão de cadeado e menu pequeno no cabeçalho do Início e do Kanban |
| `js/lixeira.js` | fase 1 (B) | Visão lixeira |
| `js/gastos.js`, `css/gastos.css` | fase 1 (C) | Visão gastos |
| `js/recorrencia.js`, `css/lembrete.css` | fase 1 (D) | Repetição e lembretes (pop-up `<dialog>` ou toast sutil, adiar, fila) |
| `js/importar.js`, `css/importar.css` | importação | `App.importador`: lê CSV/TSV, Todoist, TickTick, Trello, Google Tasks e texto; folha de prévia; só adiciona |
| `js/calendario.js`, `css/calendario.css` | calendário | Visão `#/calendario`: grade do mês (segunda no pt, domingo no en) com as tarefas ativas que têm `data`, de todas as janelas (bolinha da categoria, hora, feita riscada, `+N`). Clicar na tarefa abre a folha de edição; clicar no dia vazio abre `App.abrirItem(null, { janelaId: 'tarefas', data })`; no celular (≤ 720 px) a grade vira pontos e tocar no dia lista as tarefas abaixo, com "Nova tarefa". Teclado: setas movem o dia, Enter abre (form no desktop, lista no celular), Esc fecha a lista. Botão direito no dia: "Nova tarefa neste dia" (`menu.js`) |
| `js/gcal.js` | calendário | `App.gcal`: Google Calendar opcional (ver "Google Calendar") |
| `dados.exemplo.js` | fase 0 | Dados fictícios (versionado) |
| `dados.local.js` | usuário | Dados reais (no `.gitignore`); sobrescreve o exemplo |
| `js/config.js` | dono do site | `App.CONFIG = { supabaseUrl, supabaseAnonKey, googleClientId }`, públicos; Supabase vazio = só local; `googleClientId` vazio = sem Google Calendar |
| `js/tema-inicial.js` | conta | Tema antes da primeira pintura (`window.aplicarTema`); no `<head>`, síncrono |
| `js/ajustes.js`, `css/ajustes.css` | fase 4 | Visão Ajustes (lista agrupada por seções), aparência (tema, densidade, fonte, cantos), categorias, `App.seletorIcone`, ícones `.ic-img`/`.ic-emoji` |
| `js/menu.js`, `css/menu.css` | fase 4 | Menu de botão direito / toque longo (`App.menu`) e estilo da janela de atalhos |
| `js/atalhos.js` | fase 4 | Atalhos de teclado e janela `?` (`App.atalhos`) |
| `js/markdown.js`, `css/markdown.css` | conteúdo | `App.md.html(texto, { videos })`: Markdown seguro das notas (escapa tudo antes de formatar; links só http/https/mailto com `rel="noopener noreferrer nofollow"` e `target="_blank"`; títulos, negrito, itálico, riscado, código, citação, listas, tarefas só leitura, régua). Com `videos` (padrão `true`), linha só com link do YouTube ou Vimeo vira cartão neutro sem requisição; o clique cria o iframe (`youtube-nocookie.com` / `player.vimeo.com`, `sandbox`, `referrerpolicy`, 16:9). Usado nas notas da lista e do detalhe do projeto, e na prévia do formulário |
| `js/fotos.js` | conteúdo | `App.fotos`: widget de fotos do Início, até 4 por conta (`MAX`). Cada arquivo novo valida cabeçalho + `createImageBitmap`, reduz a 1600 px e regrava JPEG (≤ 2 MB, sem SVG). Com conta: bucket privado `fotos`, pasta `<uid>/` (`supabase/fotos.sql`, prova em `supabase/teste-fotos.sql`); sem conta: IndexedDB `allnotes-fotos`. `MAX/carregar/carregado/adicionar/remover/liberar/mensagem/lista/falha/aoMudar`; URLs de blob revogadas em `liberar()`. `removerTodasDaConta` roda em `conta.js` antes de `excluir_minha_conta` |
| `js/vault.js`, `css/vault.css` | vault | Visão `#/vault`: notas cifradas no navegador (`App.vault`). Chave e texto aberto só na memória do módulo. Validação de formato em `core.js`; ameaças em `SEGURANCA.md` |
| `js/senhas-comuns.js` | vault | `App.senhasComuns = { tem(senha), sequencia(senha) }`: lista local de senhas comuns (minúsculas, sem acento, com troca simples de `@ $ ! 0 1 3 4 5 7 8` por letras e sem dígitos nas pontas) e detector de sequências de letras, números e teclado. Sem rede. Usado só ao criar ou trocar a senha do Vault |
| `js/conta.js`, `css/conta.css` | conta | Escolhe os scripts do modo, login, sessão, seção Conta de Ajustes |
| `js/sync.js` | conta | Sincronização; só carrega com conta |
| `js/vendor/supabase-2.117.3.js` | conta | Biblioteca (global `supabase`); não editar; só carrega com conta |
| `supabase/schema.sql`, `supabase/teste-rls.sql` | conta | Esquema idempotente e prova de isolamento |
| `supabase/fotos.sql`, `supabase/teste-fotos.sql` | conteúdo | Bucket privado `fotos` e políticas (o dono roda; não rodam sozinhos) e prova de isolamento com rollback |
| `SEGURANCA.md` | conta | Modelo de ameaças e passos para publicar |

Na fase 0 os arquivos da fase 1 existem como stub que registra a visão com "Em breve". Na fase 1 cada worker só edita os próprios arquivos.

Ordem de carga: `tema-inicial.js` (no `<head>`), `config.js`, `conta.js`, depois o que `conta.js` escreve com `document.write` (sem conta: `dados.exemplo.js`, `dados.local.js`, 404 é ok; com conta: `vendor/supabase-2.117.3.js`, `sync.js`), `core.js`, `importar.js`, `i18n.js`, `markdown.js`, `fotos.js`, `sheets.js`, `lista.js`, `projetos.js`, `travas.js`, `inicio.js`, `kanban.js`, `lixeira.js`, `gastos.js`, `recorrencia.js`, `gcal.js`, `calendario.js`, `ajustes.js`, `senhas-comuns.js`, `vault.js`, `menu.js`, `atalhos.js`, `app.js`. `ajustes.js` e `vault.js` registram as visões `ajustes` e `vault` e precisam vir antes de `app.js`, que liga o roteador.

`conta.js` e `sync.js` carregam antes de `core.js`: no nível de cima só usam `App.CONFIG`; `App.t`, `App.u` e `App.on` só dentro de funções. `core.js` preserva o `window.App` existente. No fim, `app.js` chama `App.iniciarRoteador()` (sem conta) ou `App.conta.iniciar()` (com conta, que liga o roteador depois de abrir a sessão).

## Dados (`localStorage['organizador-v3']`)

```js
estado = { versao: 3, janelas: [], categorias: {}, itens: [], projetos: [], vault: null }

// Vault (js/vault.js): null, ou só o que pode ficar em claro. Base64 em salt (16 bytes), iv (12 bytes) e ct (no mínimo 16 bytes; nota até 220000 caracteres).
vault = { salt, iter /*600000 a 2000000; maior que 600000 mostra aviso de parâmetro incomum ao destravar*/, verificador: { iv, ct }, atualizadoEm, entradas: [{ id, iv, ct /*título e conteúdo juntos, JSON { t, c, p }: p são espaços até o JSON ter um múltiplo de 256 bytes, contados no limite de 160000 bytes; quem abre ignora p, e notas antigas sem p continuam abrindo*/, salt?, iter? /*chave que cifrou esta nota; os dois ou nenhum; sem eles vale a da meta*/, criadoEm, atualizadoEm, excluidoEm /*sempre null nesta versão; apagar tira a nota da lista e gera lápide*/ }] }
// Texto aberto nunca entra em estado. Preferência estado.prefs.vaultMinutos: 0, 1, 5, 15 ou 30 (padrão 5; ausente até alguém mudar em Ajustes), só deste aparelho (SO_APARELHO: não sobe e o pull não a troca). Só conta como uso o que acontece com a rota em #/vault; ao sair dela, a chave fica no máximo min(tempo escolhido, 1 min) e o texto decifrado (cache, busca) é descartado na hora, sendo decifrado de novo ao voltar. 0 = Imediatamente: sem timer, trava ao sair de #/vault, ao esconder a aba (visibilitychange) e ao perder o foco da janela (blur com document.hasFocus() falso). Travar pelo botão, por tempo ou por Imediatamente avisa as outras abas por BroadcastChannel('allnotes-vault') ({ motivo }); a que recebe trava com motivo 'remoto' (salva o próprio rascunho e não reenvia), sempre que o motivo é o botão e, nos outros, só se estiver escondida ou sem foco. Antes de zerar, a folha de nota aberta e alterada é cifrada com a chave capturada e salva (também no travamento por tempo e por Vault trocado em outro aparelho). Nota com salt/iter diferentes da meta fica intacta, marcada "precisa da senha antiga"; a senha antiga a reabre e a recifra com a chave atual. Trocar senha não a toca nem é bloqueada por ela.

janela = { id, nome, tipo: 'tarefas'|'projetos'|'custom', icone, cor, ordem, kanbanAtivo /*bool, padrão true; false esconde o Kanban e a alternância Lista/Kanban da janela (rota /kanban cai na lista) sem apagar nada; com false a lista mostra também itens que só estavam no Kanban*/,
           visao: 'lista'|'kanban'|'grade',            // última visão usada
           ordemSemData: 'manual'|'az'|'za'|'adicao'|'modificacao'|'prioridade',  // ordem do grupo "Sem data" na lista; padrão 'manual'
           colunas: [{ id, nome, cor, concluida: false }] }  // kanban; 'concluida' marca item como feito
// Fixas: id 'tarefas' (colunas a-fazer, fazendo, feito[concluida]) e id 'projetos' (colunas ideia, andamento, pausado, concluido[concluida]).

categorias = { 'Casa': { cor: 'orange', subs: ['Compras', …], icone?, ordem? }, … }   // globais, usadas por itens de qualquer janela
// cor (de categoria, janela, projeto e coluna): token ('blue'…) ou hex livre '#rgb'/'#rrggbb' (App.u.hex normaliza para '#rrggbb'; nada fora desse formato vira CSS).
// icone (janela e categoria): nome da biblioteca (App.ICONES_JANELA), 'emoji:<emoji>' ou 'img:data:image/(png|jpeg);base64,…' (até 24000 caracteres, reduzida a 128x128 por canvas; PNG começa por iVBORw0KGgo, JPEG por /9j/). SVG nunca é aceito: o que não passa em App.u.iconeOk é descartado na validação e vira o ícone padrão.
// ordem (categoria): posição escolhida em Ajustes (o banco não guarda a ordem das chaves); sem ela vale a ordem de criação. Leia sempre por App.categorias.nomes().
// Contas novas (e só elas) nascem com Carro, Casa, Finanças, Pessoal, Pessoas, Saúde, Tecnologia e Trabalho, com ícone e ordem; como "registro padrão" valem NUNCA até a primeira edição.

// categoria pode ser '' (sem categoria): nunca é forçada a um padrão e '' não vira entrada em estado.categorias.
item = { id, janelaId, titulo, notas, categoria /*'' = sem categoria*/, subcategoria, data /*YYYY-MM-DD|null*/, hora /*'HH:MM'|null*/, prazo /*YYYY-MM-DD|null*/,
         noLista, noKanban /*bool; onde o item aparece, nunca os dois false*/, prioridade: 'alta'|'media'|'baixa'|'nenhuma' /*padrão; valor desconhecido vira 'nenhuma'*/,
         valorMin, valorMax, valorPago /*number|null; só vale com pago=true, o formulário salva null com Pago desligado*/, pago: false /*única verdade de "pago"*/,
         feito, coluna, ordem /*posição na coluna do kanban*/, ordemLista /*ordem manual de "Sem data" na lista*/, projetoId /*id|null*/,
         recorrencia /*null|{ freq: 'diaria'|'semanal'|'mensal'|'anual', intervalo: inteiro de 1 a 999 (fora disso, a validação traz para a faixa) }*/,
         lembrete /*null|'HH:MM' no dia de data*/,
         subtarefas: [{ t, feito }], criadoEm, atualizadoEm, excluidoEm /*ISO|null*/ }

// Lugar do item: a lista mostra só noLista (contagens e pílulas também), o kanban só noKanban. Início, Gastos e Ajustes contam todo item ativo. Projetos não têm esses campos.
// noLista e noKanban ausentes os dois (item antigo, App.itens.criar sem dizer nada): noLista = true; noKanban = true só se não está feito e a coluna não é a primeira aberta da janela.
// Ao concluir, feito vale nos dois lugares. hora e prazo com formato inválido viram null na validação.
// Repetição exige horário: o formulário grava em hora e lembrete, e data de hoje se não houver. A próxima ocorrência copia hora, lembrete, noLista, noKanban e anda o prazo o mesmo intervalo da data.
// Barra lateral: estado.prefs.barraLateral ('flexivel'|'fixa') deixou de ter efeito: a barra é sempre fixa no computador e vira abas no celular. O campo continua aceito na importação e na normalização só para não quebrar arquivo antigo; é ignorado e não há opção em Ajustes.
// Botão direito (js/menu.js): abre em qualquer ponto da página; sem ação específica do contexto valem as gerais da página (nova tarefa, alternar visão, travas, Início/Ajustes). Campo de texto, texto selecionado, diálogo aberto e link dentro de #view ficam com o menu do navegador. Itens aceitam { cab } (linha de cabeçalho) e { desc } (descrição pequena).
// Preferências de novas tarefas: estado.prefs.destinoNovo 'lista'|'kanban'|'ambos' (padrão 'lista'), estado.prefs.horaPadrao 'HH:MM' (padrão '09:00').

// Campos extras de item (js/recorrencia.js), opcionais:
//   recorrenciaProx /*id da próxima ocorrência criada ao concluir*/, recorrenciaOrig /*cópia da recorrencia original, para desfazer ao reabrir*/,
//   recorrenciaDia /*1–31: dia do mês original de uma repetição mensal/anual; passa de ocorrência em ocorrência para um dia 31 que caiu no 28 em
//                    fevereiro voltar ao 31 em março (e o 29/02 ao 29/02 em ano bissexto). Só vale enquanto a data do item é a que ele produz
//                    (min(recorrenciaDia, último dia do mês)); se a pessoa mudou a data, vale o dia da data nova*/
//   lembreteDisparadoEm /*chave `${data} ${lembrete}` do último aviso; muda a data/hora = avisa de novo*/
//   lembreteAdiadoAte /*ISO, só deste aparelho: "Adiar 10 min" do pop-up. Vale enquanto lembreteDisparadoEm é a chave atual; ao chegar a hora, avisa de novo (atravessa a meia-noite) e o campo é apagado. Não muda dado da tarefa*/
//   lembreteModo /*null|'popup'|'sutil': tipo de aviso deste item; null (ou ausente) = prefs.lembreteModo. Valor desconhecido vira null*/
//   gcalId /*id do evento no Google Calendar, só com a integração ligada: /^[A-Za-z0-9_-]{1,1024}$/, senão descartado na validação e na normalização; a próxima ocorrência de uma repetição não o herda*/
// Ao concluir item com recorrencia: cria cópia com nova data (recorrencia vai para a cópia; no original fica null + recorrenciaProx/Orig).
// Ao reabrir: se a próxima não foi concluída nem editada, é apagada e a recorrencia volta ao original.
// Preferência de lembretes: estado.prefs.lembreteModo 'popup'|'sutil' (padrão 'popup'; normalizada). Pop-up = <dialog> modal (Concluir, Adiar 10 min, Abrir, Dispensar; Esc = Dispensar), um por vez, com fila;
//   não abre com folha aberta nem com foco em campo de texto: espera soltar. Sutil = toast. Aba escondida: notificação do sistema além disso. Lembrete com mais de 1 dia de atraso: toast "perdido", sem pop-up.
// Preferência extra: estado.prefs.avisosPerguntado (bool) — o pedido de permissão de notificação só aparece uma vez.
// Aparência (js/ajustes.js), em prefs, só valores planos, todos opcionais (ausente = padrão do tema): apCantos (0–200, % do raio; padrão 100), apDensidade ('compacta'|'ampla'), apFonte (chave de FONTES: 'serifa'|'mono'|'arredondada'|'humanista'; ausente = Geist). O design system tem um só acento e superfícies sólidas: apCor, apFundo, apSuperficie e apVidro foram removidos da interface e são ignorados ao aplicar; `aplicarAparencia` apaga essas chaves de prefs se existirem (arquivo ou nuvem antigos continuam importando). Valor inválido é apagado na normalização e ignorado ao aplicar.
// Travas (js/travas.js), sincronizadas com o resto de prefs, POR ÁREA: estado.prefs.travas = { [escopo]: { layout: bool, cards: bool } }, escopo = 'inicio' ou o id da janela
//   (a Lista e o Kanban de uma janela dividem o escopo dela). layout impede mover/redimensionar widgets do Início e mover colunas do Kanban; cards impede arrastar cartões do Kanban e
//   reordenar tarefas sem data na lista. Só vale chave própria (Object.hasOwn) e só `=== true`; escopo sem trava ligada some. A normalização, a importação e o pull passam por
//   `App.u.travasLimpas` (chaves proibidas/inseguras caem). travarLayout/travarCards globais de versões antigas são descartados. Nada é gravado até alguém mexer.

projeto = { id, nome, descricao, coluna, ferramenta, local, link, cor, inicio, notas, etapas: [{ t, feito }],
            ordem, criadoEm, atualizadoEm, excluidoEm }
// Nome do status = nome da coluna. Progresso = tarefas ligadas (projetoId) concluídas + etapas, se houver tarefas ligadas usa só elas.
```

- Todo objeto tem `atualizadoEm` (ISO), atualizado por qualquer mudança: base para sincronizar depois (mescla por id, mais novo vence).
- Excluir = `excluidoEm = agora` (lixeira). Nada é apagado de verdade exceto "Excluir para sempre" / "Esvaziar lixeira" / limpeza após 30 dias.
- `feito` e `coluna` andam juntos: concluir move para a coluna `concluida`; mover para ela marca `feito`.
- Migração: lê `organizador-v3`; senão `organizador-v2` / `minhas-tarefas-v1`; senão os globais de `dados.*.js` (`CATEGORIAS`, `TAREFAS_INICIAIS`, `PROJETOS_INICIAIS`). Converte tarefas v2 em itens da janela `tarefas`; `status` de projeto vira `coluna`. Nunca perder dado do usuário.

## API `App` (core.js)

```js
App.estado; App.salvar()                       // salvar emite 'mudou'
App.on(evento, fn); App.emit(evento, dados)    // eventos: 'mudou', 'item:concluido' {item}, 'item:reaberto' {item}, 'rota' {rota}, 'dia' {dia}
// 'dia' { dia: 'YYYY-MM-DD' }: emitido por inicio.js quando App.u.hoje() muda (virada da meia-noite, conferida a cada segundo e ao voltar para a aba). Não grava nada; Lista, Calendário e Gastos ouvem para redesenhar "Hoje", "Atrasadas" e o dia marcado sem esperar o próximo 'mudou'
App.u = { esc, iso, hoje, dias, rotuloData, brl, faixa, cv /*token→var(--x)*/, id(prefixo), agora, icone(nome) }
// brl(n): 'R$ ' + valor arredondado a centavos, no locale ativo (inteiro sem casas, senão 2 casas: 'R$ 10,50'); null, undefined ou não numérico = ''.
// faixa(min, max): um valor só quando iguais ou quando falta um dos dois; os dois vazios = ''. O mesmo formato do Gastos.
// id(prefixo): prefixo + milissegundo + contador da aba + 6 caracteres aleatórios (crypto); nunca repete dentro da mesma aba.
App.ativos(lista)                              // sem excluidoEm
App.janela(id); App.janelas()                  // ordenadas
App.itens.criar(dados) / atualizar(id, patch) / concluir(id, bool) / mover(id, colunaId, ordem) / excluir(id) / restaurar(id) / apagar(id)
App.itens.criarLote(lista, { categorias: { nome: cor } }) / removerLote({ ids, categorias })  // várias criações com uma gravação e um redesenho; devolve { ids, categorias: [criadas] }, que removerLote desfaz (itens e categorias criadas que ninguém mais usa)
App.importador = { ler(texto, nomeArquivo), abrir() }  // importar.js. ler é puro: { formato: 'csv'|'tsv'|'todoist'|'ticktick'|'trello'|'google'|'texto'|null, tarefas: [{ titulo, notas, data, prioridade, categoria, feito }], ignoradas, cortadas?, grande? }; limites 5 MB e 5000 tarefas; abrir mostra a folha (só adiciona, um toast com Desfazer)
App.itens.definirLugar(id, 'lista'|'kanban', bool)  // tirar do último lugar: toast e false; ir ao Kanban: fim da primeira coluna aberta, salvo item feito
App.projetos.criar / atualizar / mover / excluir / restaurar / apagar   // mesmas assinaturas
App.janelas.criar(dados) / atualizar(id, patch) / excluir(id)           // excluir janela leva itens para a lixeira
App.kanbanAtivo(janela)                        // false só se janela.kanbanAtivo === false
App.categorias = { nomes(), criar(nome, { cor, icone }), atualizar(nome, { cor, icone }), renomear(nome, novo), uso(nome), remover(nome), mover(nome, posicao), garantir(nome, sub), resumoPadrao(), redefinirPadrao(), restaurar(foto) }
// resumoPadrao() -> { categorias, tarefas }: quantas categorias sairiam e quantas tarefas ativas ficariam sem categoria. redefinirPadrao() troca o conjunto pelo padrão (Carro, Casa, Finanças, Pessoal, Pessoas, Saúde, Tecnologia, Trabalho, com as cores e ícones de CATEGORIAS_PADRAO), põe categoria ''/subcategoria '' nas tarefas cuja categoria deixou de existir e devolve uma foto; restaurar(foto) devolve categorias e a categoria/subcategoria de cada tarefa exatamente como estavam. Ambas gravam por App.salvar (sincronizam como qualquer mudança de categoria). Sem campo novo no estado.
                                               // garantir(nome, sub) devolve o nome a usar: o da categoria existente quando só muda maiúscula ou acento ("casa" com "Casa" = "Casa"); nome cortado em 60 e sem espaços nas pontas; categoria nova entra no fim da ordem; '' se vazio ou reservado. Quem chama grava o nome devolvido no item e salva
                                               // nomes() na ordem escolhida; renomear leva as tarefas; remover deixa as tarefas com categoria '' (devolve quantas ativas); criar/renomear recusam nome vazio ou repetido (sem distinguir maiúsculas)
App.u.hex(v) / App.u.iconeOk(v) / App.u.iconeHtml(v)   // cor livre validada ('#rrggbb' ou null); ícone válido?; HTML do ícone (SVG da biblioteca, emoji ou <img> de data URL validada). Use iconeHtml em vez de icone() onde o ícone vem de janela ou categoria
App.seletorIcone = { html(valor, padrao), ligar(raiz) }   // ajustes.js: biblioteca + emoji + imagem PNG/JPEG; guarda o resultado no <input type=hidden name=icone>
App.corCampo = { html(sel), ligar(raiz), ler(form), fechar(), aberto(), escEm }   // sheets.js: html = paleta + swatch "Mais cores" (botão .sw-mais-btn + <input type=hidden name=cor-livre>; abre o popover de cor do app, nunca <input type=color>: área saturação/brilho, matiz, cores recentes, Aplicar/Cancelar; Enter aplica, Esc cancela e devolve o foco; o popover dispara input+change no hidden ao aplicar; recentes ficam em localStorage 'organizador-cores-recentes', só neste navegador; guarda em name=cor-hex oculto); escEm guarda a hora do último Esc do popover, para a folha não fechar com o mesmo Esc; ler devolve a cor (hex via App.u.hex), null (nenhuma) ou false (hex inválido)
App.menu = { abrir(x, y, itens, origem), fechar(), aberto() }   // menu.js: itens [{ rotulo, fn, perigo, desabilitado } | 'sep']
App.atalhos = { lista() }                      // atalhos.js: lista() = [[tecla, descrição]], a mesma de Ajustes > Atalhos; a janela de ajuda abre pela tecla ?
App.toast(msg, { acao: { rotulo, fn } })      // excluir mostra "Desfazer"
App.registrarVisao(id, { titulo, render(el, params) })
App.backup()                                  // core.js: guarda o estado na posição única de cópia (a de "Restaurar cópia"); false se não coube. Sem espaço para as duas, a antiga sai para a nova entrar; se nem assim couber, a antiga volta para o lugar (nunca fica sem cópia). O Vault e a limpeza da Lixeira chamam antes de apagar
App.vault = { MINUTOS /*[0,1,5,15,30]*/, minutos(), aberto(), travar(), _inatividadeTeste(ms), _faltaTeste() }   // vault.js. Não expõe chave nem texto; _inatividadeTeste (encurta o tempo sem uso) e _faltaTeste (ms até travar, ou null) só servem ao teste de navegador
App.ir(rota)                                   // hash: #/inicio, #/calendario, #/janela/<id>, #/janela/<id>/kanban, #/lixeira, #/gastos, #/ajustes, #/vault
App.gcal = { montarAjustes(el) }               // gcal.js (ver "Google Calendar"); conectar e desconectar são botões da seção montada
                                               // <id> sempre vai por encodeURIComponent ao montar a rota (o id pode ter '/', '#', '?', '%'); o roteador decodifica
App.travas = { layout(escopo?), cards(escopo?), html(), definir(chave, bool, escopo?), escopo(), escopos(), nome(escopo) }   // travas.js. Sem `escopo`, vale o da rota atual ('inicio' ou o id da janela; null em Ajustes, Gastos etc.). html() devolve o botão de cadeado (+ menu com o nome da janela) para o cabeçalho; definir('layout'|'cards', bool, escopo?) grava e redesenha; escopos() lista o Início e cada janela com as travas que fazem sentido nela (Início: só layout; janela sem Kanban: só cards). Quem arrasta algo consulta antes de iniciar o gesto
App.busca                                      // texto da busca da navbar (string)
App.abrirItem(item|null, { janelaId, coluna, data, noLista, noKanban }); App.abrirProjeto(projeto|null); App.abrirJanela(janela|null)   // sheets.js
```

Visões re-renderizam ouvindo `'mudou'`. Nenhum módulo mexe no DOM de outro.

## Contas e sincronização (só com `js/config.js` preenchido)

```js
App.contaAtiva                                 // definido por conta.js antes de core.js
App.redesenhar()                               // redesenha a visão atual depois de dados chegarem de fora, sem subir a página
App.registros = { NUNCA, TIPOS, validar(tipo, dados), paraEnvio(tipo, dados), mapa(), chave(),
                  abrir(uid), recarregar(), gravacaoFalhou(), aplicar(lista), carimbar(chave, t) | carimbar([[chave, t], …]), idValido(tipo, id), anonimo(), trazer(anon), apagarLocal(uid) }  // core.js; carimbar em lista faz um só rastreio e uma só gravação; idValido diz se o id serve para aquele tipo (usada em sync.js)
App.sync = { preparar(), iniciar(cliente, uid), parar(), ativo(), jaSincronizou(), enviarAgora(), puxarAgora(), temPendencias(), cotaExcedida(), vaultRecusado(),
             situacao(), definir(s), anonimoPendente(), responderAnonimo(anon, sim) }  // sync.js
App.conta = { iniciar(), montarAjustes(secaoConta), verificarSessao(), sessao() }   // conta.js
App.lixeira = { purgar() }                                                             // lixeira.js; conta.js chama em executarPosPull
App.prepararImportacao(obj)                    // { ok, novo, resumo: { itens, projetos, janelas: { apaga, mantem, novos }, descartados } } ou { ok: false, erro }; não troca nada
App.aplicarImportacao(pronto)                  // troca o estado; { ok, copia } (copia = false: a cópia de segurança não coube)
App.copiaAnterior()                            // { dados, em } da última cópia guardada, ou null; passa por prepararImportacao como um arquivo
App.avisarArmazenamento()                      // disco cheio ou bloqueado: emite 'armazenamento:falhou' e mostra aviso
App.u.tem(obj, chave)                          // Object.hasOwn para valor guardado que vira chave de tabela; use no lugar de obj[valor]
App.u.localInvalido(texto)                     // pasta de projeto só com letras, dígitos, espaço e \ / : . _ - ( ): aspas retas ou curvas, crase, $, ;, |, & e quebras nunca viram comando
App.u.T(texto, vars)                           // App.t já escapado para HTML; único helper, os módulos fazem `const { T } = App.u`
App.u.ms / pad / agendaOk / gcalIdOk           // data ISO -> ms (0 se inválida); número com 2 dígitos; id de agenda do Google ('' se inválido ou 'primary'); id de evento do Google válido?
App.u.reduzMovimento() / movel() / alfa(a, b) / pesoPrioridade(p)   // prefers-reduced-motion; celular = largura ≤ 720px (igual aos @media do CSS; o JS testa o celular só por ela, exceto o ouvinte de troca em inicio.js, que precisa da MediaQueryList); ordem alfabética no locale; peso 0..3 da prioridade
App.u.chaveFoco(raiz) / focarChave(raiz, chave, opc)   // chave data-foco do elemento focado dentro de raiz (ou null); depois de refazer o HTML, devolve o foco ao elemento com a mesma chave e o retorna (null se sumiu). Toda visão que redesenha usa os dois
App.itens.atualizarLote([{ id, patch }])       // como atualizar, para vários itens, com uma persistência e um 'mudou'; App.projetos.atualizarLote idem
// Eventos: 'registros:mudaram' { mudados: [chave], apagados: [{ k, t }] }, 'sync:situacao' 'sincronizado'|'sincronizando'|'offline'|'erro',
//          'sync:cota' boolean (limite da conta atingido), 'sync:vaultRecusado' (banco sem os tipos do Vault), 'armazenamento:falhou'
```

**Armazenamento neste navegador**

| Chave | Conteúdo |
| --- | --- |
| `organizador-v3:<uid>` | Estado da conta; `estado.selos` guarda as datas de categorias, prefs, painel e perfil |
| `organizador-v3:<uid>:sync` | `{ pendentes, lapides, rejeitados, cursor, completo, cota?, cotaEm?, tipoRecusado? }`: a fila sobrevive a recarregar |
| `organizador-v3:<uid>:vault-visto` | `{ [id da nota]: ms }`: maior `atualizado_em` que o servidor já mostrou de cada nota do Vault (lido como objeto sem protótipo) |
| `organizador-v3:<uid>:vault-meta-visto` | `{ t, salt, trocados: [salt] }`: maior `atualizado_em` da `vaultmeta` vista do servidor, o salt dela e até 50 salts substituídos |
| `organizador-v3-vault-ilegivel` | Só texto cifrado: cópia única do Vault lido do disco quando algo nele não passou na validação; o estado segue sem o que falhou. Sair apaga |
| `organizador-v3-backup:<uid>` (e `:em`) | Única cópia, do estado antes da última importação ou restauração, e a data dela; lida por "Restaurar cópia" |
| `organizador-tema` | Só o tema, para `tema-inicial.js` não piscar |
| `organizador-conta` | `{ id, email }`, para abrir offline com token vencido |
| `organizador-v3`, `organizador-v3-anonimo-backup`, `organizador-v3-migracao` | Dados de antes do login, cópia deles e a resposta à pergunta (uma vez por navegador) |
| `organizador-aceite-pendente` | `{ em, versao }`: aceite dos termos dado antes de entrar; o primeiro pull o passa para `perfil.aceite` se for mais novo e apaga a chave |
| `organizador-aviso` (`sessionStorage`) | Texto do aviso de sessão terminada ou conta excluída, mostrado uma vez na tela de login |
| `organizador-v3-corrompido` | Só modo local: texto cru de `organizador-v3` quando a chave existe e não foi lida (JSON cortado, `versao` de outro app). Uma cópia que já esteja lá não é trocada |

**Registro**: unidade de sincronização, chave `tipo:id`. Tipos: `item`, `projeto`, `janela`, `vault` (uma nota), e um de cada `categorias`, `prefs`, `painel`, `perfil`, `vaultmeta` (id `geral`). Em `public.registros`: `dados`, `atualizado_em`, `apagado` e `recebido_em` (relógio do servidor).

**Regras**

- Quem muda o estado não precisa saber de sincronização: basta chamar `App.salvar()`. A cada gravação, `core.js` compara cada registro com a última foto; conteúdo novo sem data nova ganha carimbo, e id que sumiu vira lápide. Mudança direta e `filter` em `estado.itens` entram sozinhos. Mudou o estado e não salvou = não sobe.
- Mais novo vence, por registro. Lápide (`apagado = true`, `dados = {}`) mais nova apaga; registro mais novo vence lápide mais velha. Categorias, prefs e painel são um registro só: edições simultâneas não se somam.
- Só deste aparelho (`SO_APARELHO` em `core.js`): `janela.visao`, `item.lembreteDisparadoEm`, `item.lembreteAdiadoAte`, `prefs.visao`, `prefs.avisosPerguntado`, `prefs.vaultMinutos` (este, se não existe aqui, também é descartado do que chega da nuvem). Não sobem, não contam como mudança e não são sobrescritos pelo pull. Quem grava um desses campos escreve direto e chama `App.salvar()`, nunca `App.itens.atualizar` (ele carimbaria o registro).
- Carimbo de edição = `max(agora, última data conhecida do registro + 1 ms)`: relógio atrasado nunca gera edição "mais velha" que a versão que já existe.
- Registro enviado que o banco não devolve (ele tinha data maior): o cliente lê a linha por id (`resolverFaltantes` em `sync.js`). Mesmo conteúdo ou apagada lá: vale a do banco. Conteúdo diferente: a edição local ganha data acima da do banco e sobe de novo (até 3 tentativas por rodada; depois a situação fica em `erro`).
- Puxar acumula todas as páginas antes de mesclar e aplicar, para janelas e categorias chegarem antes dos itens que apontam para elas.
- Cota por pessoa (20 mil registros ativos, 200 mil lápides, 50 MB): `public.uso` conta `linhas` (`apagado = false`), `lapides` (`apagado = true`) e `bytes` à parte, então exclusões antigas não ocupam a vaga dos registros vivos. O banco recusa o que aumenta um desses usos acima do teto dele, com `23514` e mensagem `cota_excedida`. O registro vai para `rejeitados` e fica no navegador; `sync:cota` avisa. Apagar algo tenta de novo o que foi recusado, no máximo uma vez por minuto. `public.recalcular_uso()` refaz os três números a partir de `public.registros` (idempotente).
- Chave `organizador-v3` que existe mas não foi lida (JSON cortado, `versao` de outro app): o texto cru vai para `organizador-v3-corrompido`, o app abre com dados de exemplo **sem gravar** na chave original (toast de aviso, repetido a cada tentativa de gravar, no máximo uma vez por 30 s) e só volta a gravar depois de importar ou restaurar o exemplo, que são decisões explícitas. Estado lido do disco (local e da conta) passa por `limparEstado` como um arquivo importado, sem o limite de tamanho do banco: o que é válido fica.
- Gravação em disco que falha (`gravar` em `core.js`) avisa na tela, e `sync.js` zera `completo` e `cursor`: o próximo carregamento puxa tudo de novo. Meta (`:sync`) que não grava fica na memória e a situação deixa de ser `sincronizado`.
- Importar e restaurar cópia mostram contagens e pedem confirmação antes de trocar (`prepararImportacao` e `aplicarImportacao`). A troca preserva `perfil.aceite` da conta, não o do arquivo.
- Termos: `VERSAO_TERMOS` (`conta.js`) é comparada com `perfil.aceite.versao` depois do primeiro pull; diferente ou ausente, a tela de aceite bloqueia o app até aceitar ou sair.
- Valor guardado que indexa tabela (`TIPOS`, `FIXAS`, `PESO`, `LEGADO` etc.) passa por `Object.hasOwn`/`App.u.tem`; `rotear` captura erro de `render` e de `decodeURIComponent`, e `mostrarApp` nunca lança, para a sincronização sempre começar.
- Puxar usa `recebido_em` como cursor, com folga de 2 minutos. `atualizado_em` não serve de cursor: edição feita offline chega com data antiga.
- O gatilho do banco é a autoridade: recusa versão mais velha (a linha não volta no `RETURNING`, e o cliente puxa de novo) e troca data mais de 5 minutos no futuro por agora (o cliente adota a data devolvida).
- Linha que o banco recusa por tamanho ou formato vai para `rejeitados`: não trava a fila, situação fica em `erro` e sai quando o registro mudar.
- Registros padrão têm data `App.registros.NUNCA`: nunca sobem e perdem para qualquer versão real. Aparelho novo não apaga o que já está na conta.
- Nada sai antes de o servidor confirmar a sessão (`getUser`). Offline o app abre e grava local; a fila sobe depois.
- Dados de `dados.*.js` nunca entram com conta: os arquivos nem são pedidos, e `App.restaurarExemplo` não faz nada. Exemplo intocado que tenha ficado no navegador também não sobe.
- Aba: o evento `storage` relê o estado antes da próxima gravação. Quem redesenha por dado de fora usa `App.redesenhar`, que não grava a visão, senão duas abas se regravam sem parar.
- Pull não fecha folha nem perde texto: objetos existentes são atualizados no lugar, e o redesenho espera sair do campo e soltar o ponteiro. Visões que refazem o HTML ao ouvir `'mudou'` (detalhe do projeto, nome de coluna do kanban) guardam o texto digitado, o foco e a seleção antes e os devolvem depois.
- Painel do Início (`estado.painel.widgets`): widget de `tipo` que esta versão não conhece fica no dado e só deixa de ser desenhado. Desenhar o Início não grava nada; só adicionar, remover, mover ou redimensionar widget grava (`gravar` em `inicio.js`, que devolve os desconhecidos ao fim da lista). Layout de formato antigo é normalizado em memória a cada desenho. Controles (alça de mover, remover, 8 alças de redimensionar: `n s e w ne nw se sw`) só existem no DOM no modo Personalizar e sem `travarLayout`. Ao soltar um gesto, usar o teclado ou remover, `fechar` (`inicio.js`) fecha os buracos: cada widget sobe e vai para a esquerda até encostar, mudando só x/y, nunca o tamanho (idempotente; o tamanho escolhido pela pessoa não é desfeito, e widget sozinho na linha mantém a largura). Ao encolher a largura de um widget (ou removê-lo), `preencher` faz o vizinho que encostava na borda direita dele crescer para a esquerda até o próximo obstáculo; sem vizinho à direita o vazio fica. Pelo teclado, a alça de mover troca de lugar com o vizinho em que o passo cai; a borda que o teclado mexe segue a seta.
- Kanban: a última coluna `concluida` de uma janela não pode ser removida (o menu desabilita). O formulário de janela não edita colunas: elas se editam só no Kanban.
- Kanban, colunas: arrastam-se pelo cabeçalho (ou pela alça `.kb-alca`, que também aceita setas esquerda e direita) com a mesma mecânica do cartão (coluna `fixed`, marcador `.kb-col-fantasma`, vizinhas deslizam) e gravam com `App.janelas.atualizar(id, { colunas })` ao soltar. A trava `layout` da janela tira alça e arraste das colunas e desabilita "Mover para a esquerda/direita"; a trava `cards` da janela desliga o arraste de cartões e o Alt + setas, e na lista a alça de reordenar "Sem data".
- Gastos: `pago` é a única verdade de "pago". O cartão Pago, os totais por categoria, a coluna Pago da linha e "Falta pagar" só contam um item como pago se `pago === true` (valor = `valorPago`, ou o valor previsto assumido se não há). Item com `valorPago` e `pago: false` (dado antigo) conta como não pago e o valor guardado não é apagado. Na folha do item, "Valor pago" só fica habilitado com Pago ligado, e com Pago desligado `valorPago` salva `null`. O rótulo "Pago parcial" não existe mais.
- Vault: `vaultmeta` (salt, iter, verificador) e cada nota `vault` são registros separados, só com texto cifrado. Formato fora do esperado (base64, tamanhos, `iter` abaixo de 600000) é recusado por inteiro, sem conserto. Lápide de `vaultmeta` apaga o Vault deste aparelho. Puxar recusa (`sync.js`, com aviso) a `vaultmeta` com data menor que a já vista neste navegador, e a reenvia daqui se houver; recusa também a que volta para um salt já substituído, sem reenviar (para dois aparelhos não brigarem quando um importou um arquivo antigo). O que este aparelho envia e o banco confirma vale sempre e atualiza a marca. Nota que chega sem meta é ignorada. Meta diferente da usada ao destravar (`salt`, `iter` ou `verificador.ct`; importação, outra aba, outro aparelho) trava na hora, com motivo `mudou`. Importar arquivo sem Vault mantém o daqui; arquivo com outro Vault troca, e a confirmação avisa. `resumir` (core.js) devolve também `vault: { apaga, mantem, novos }` e `aplicarImportacao` o compara: a confirmação mostra quantas notas do Vault serão removidas. Nota com `salt`/`iter` próprios só passa se os dois existem e `iter` está na faixa. Dados anônimos com Vault, ao entrar em conta que já tem Vault, não entram (ver `registros.trazer`): a pergunta de migração avisa e oferece exportar a cópia (`anon.bruto`). Criar Vault espera `jaSincronizou()`, para dois aparelhos não criarem dois verificadores. Banco sem os tipos (`23514` em `registros_tipo_valido`): a linha vai para `rejeitados`, `tipoRecusado` fica na meta, a tela avisa, e `App.sync.iniciar` tenta de novo a cada abertura. Notas apagadas não vão à Lixeira, que não consegue lê-las. Textos da tela do Vault seguem "O que a tela promete" em `SEGURANCA.md`: trocar senha avisa, na folha e no aviso final, que arquivos exportados, a cópia de "Restaurar cópia" e aparelhos sem sincronizar continuam abrindo com a senha antiga; "Apagar Vault" diz que só volta por "Restaurar cópia" neste navegador, e que pedir a senha com o Vault aberto é só contra engano.
- Tudo que vem de fora (arquivo importado, linha do pull) passa por `App.registros.validar`: ids e cores viram atributos e estilos no HTML das visões, então nada com aspas ou `<` entra. `__proto__`, `prototype` e `constructor` são descartados. Link de projeto só vale com `http:`, `https:`, `mailto:` ou relativo (`linkSeguro` em `core.js`); `javascript:`, `data:`, `vbscript:`, `file:` e qualquer outro esquema viram vazio.

## Google Calendar (opcional, `js/gcal.js`)

- Desligado por padrão. Seção "Google Calendar" de Ajustes: com `App.CONFIG.googleClientId` vazio mostra só a nota de que falta o Client ID em `js/config.js`; preenchido, "Conectar Google Calendar" / "Desconectar".
- Google Identity Services, modelo de token: `https://accounts.google.com/gsi/client` é carregado sob demanda por um `<script>` criado em `gcal.js` (não carrega se `window.google.accounts.oauth2` já existe); `initTokenClient` com o escopo único `https://www.googleapis.com/auth/calendar.app.created`. O token fica só na memória do módulo (nunca em `localStorage`, prefs ou sincronização). Vencido, pede de novo com `prompt: ''`; se precisar de janela, toast "Reconectar Google Calendar" com botão. Desconectar chama `google.accounts.oauth2.revoke`, põe `ativo: false` e mantém os eventos no Google.
- Entrar com Google (tela de login de `conta.js`): `signInWithOAuth` do Supabase com `provider: 'google'` e só os escopos básicos (nome e e-mail). O botão só aparece com `App.CONFIG.entrarComGoogle === true`. O Google Calendar é uma ligação separada, feita em Ajustes por `App.gcal.conectar()` (Google Identity Services, precisa de `googleClientId`). Exige o provedor Google ligado no Supabase, com o mesmo Client ID.
- Agenda própria: ao conectar, `POST /calendar/v3/calendars` cria a agenda "AllNotes" (escopo `calendar.app.created`, que só alcança agendas criadas pelo app) e o id vai para `prefs.gcal.calendario` (validado por `agendaOk` em core.js: `[A-Za-z0-9._@-]{1,256}`, nunca `primary`; inválido vira ''). Os eventos vão para essa agenda. Sem agenda, a fila cria uma antes de enviar; POST de evento com 404 (agenda apagada no Google) zera o id e cria outra. Desconectar mantém o id, e reconectar volta para a mesma agenda.
- Nunca duas agendas: toda criação passa por `garantirAgenda()` (uma por vez no módulo; quem chega depois espera a mesma promessa). Com conta, antes de criar ela puxa a nuvem (`App.sync.puxarAgora()`) para achar o id que outro aparelho ou o login já gravou; sem conseguir sincronizar, não cria. O id novo é gravado na hora (`salvarAgora`) e enviado (`enviarAgora`). POST de evento com 404 só zera o id se `GET /calendars/{id}` confirmar 404/410. A permissão `calendar.app.created` não permite `calendarList.list`, então o app não acha agendas perdidas sozinho.
- Prefs: só `estado.prefs.gcal = { ativo: bool, calendario: '<id da agenda AllNotes>' }` (`''` até a agenda existir; nunca `'primary'`; sincroniza; qualquer outro formato é descartado). Item: `gcalId`.
- Com `ativo`, `gcal.js` compara as tarefas a cada `'mudou'` (formulário, calendário, adição rápida, próxima ocorrência, restaurar da Lixeira): tarefa nova (criada há menos de 2 min) ou que ganhou `data` sem evento → `POST https://www.googleapis.com/calendar/v3/calendars/<prefs.gcal.calendario>/events` e grava `gcalId`; mudou `titulo`, `notas`, `data` ou `hora` de tarefa com `gcalId` → `PATCH`; perdeu a `data` ou foi para a Lixeira → `DELETE` e `gcalId` apagado (restaurar com data recria). Sem hora = evento de dia inteiro (`start.date`, `end.date` = dia seguinte); com hora = 30 min no fuso do navegador (`Intl`). `summary` = título; `description` = notas, texto, até 8000. Tarefas anteriores à conexão não são enviadas. Notas do Vault nunca saem.
- Falha nunca trava o app: a operação fica numa fila em memória (reenviada quando o token volta ou na próxima mudança), com um toast discreto por série de erros. HTTP 404/410 em PATCH ou DELETE só apaga o `gcalId`; 401 pede novo token.

**CSP** (`<meta>` no `index.html`): sem script inline nem atributo `on*`; script novo vai em arquivo próprio, conexões só com o host exato do projeto Supabase (hoje `https://kgrunopfeyzrurlwelsc.supabase.co`, sem `wss:`; outro projeto ou domínio próprio exige trocar o host em `connect-src`) e, para o Google Calendar, `https://www.googleapis.com` e `https://accounts.google.com/gsi/` (`script-src` e `frame-src` também liberam `https://accounts.google.com/gsi/…`); imagens só próprias ou `data:`. `style=` é permitido. Detalhes e limites em `SEGURANCA.md`.

## Visual (app inteiro: vidro líquido e furta-cor, claro e escuro)

Referência: vidro líquido da Apple, com acento furta-cor discreto. É uma ferramenta de uso diário: bonita e calma.

- Fonte do sistema (`-apple-system`, `SF Pro`, `system-ui`, `Segoe UI`); sem web fonts nem bibliotecas.
- **Tokens**: toda cor é variável CSS em `:root` (claro), redefinida em `:root[data-tema="escuro"]` (`css/base.css`). Nada de hex solto em CSS ou JS, inclusive `App.u.pastel`, que mistura com `var(--card-solido)`.
- **Tema**: `App.estado.prefs.tema` = `auto` (padrão, acompanha `prefers-color-scheme` ao vivo), `claro` ou `escuro`. `js/tema-inicial.js` aplica `data-tema` no `<head>` antes da primeira pintura, lendo `organizador-tema` ou `organizador-v3` em try/catch, e mantém `<meta name=theme-color>` e `color-scheme`. `js/app.js` reaplica ao mudar em Ajustes (seção Aparência) ou ao importar. Campos nativos seguem por `color-scheme`.
- **Fundo**: `--bg` + malha fixa e estática `--malha` (lavanda, céu, menta, pêssego) em `body::before`, de baixo contraste. Não anima: cada quadro obrigaria todo o vidro a refazer o blur.
- **Vidro** (navbar, rail, folhas, toast, menus, cartões): preenchimento translúcido + `backdrop-filter` (`--vidro-blur`, ou `--vidro-blur-leve` em cartões), borda fina `--vidro-borda` e brilho interno `--vidro-brilho`. Sem suporte a `backdrop-filter`, `@supports not` troca os tokens por versões sólidas.
- **Onde não usar `backdrop-filter`**: `.kb-col` (o cartão arrastado é `position: fixed` e o menu da coluna precisa passar por cima da vizinha), `.ini-hero` (o menu ficaria atrás dos widgets), `.kb-cartao` e linhas de lista (desempenho; linhas dentro de um cartão ficam transparentes) e nada dentro de outro vidro, exceto o topo fixo da folha, que precisa desfocar o conteúdo que rola por baixo.
- **Furta-cor**: `--furta` (com texto `--sobre-furta`) só no botão flutuante, indicador ativo do rail, pílula ativa, barras de progresso e marca do app; `--furta-suave` no banner do Início; `--anel-foco` no halo do foco. Nunca em texto nem em blocos grandes de texto. Texto é sempre sólido.
- **Estados**: `--erro` (atrasada), `--acento-texto` (hoje), `--alerta` (`!!!`, pendente), `--dinheiro` (pago), todos AA sobre vidro e direto sobre a malha, nos dois temas. Cores de categoria continuam tokens (`orange`, `blue`…) com valor próprio em cada tema; pastéis de miniatura também (`--pastel-*`). Sobre cor de categoria o ícone usa `--sobre-c`.
- **Superfícies**: `--card` vidro; `--card2` preenchimento neutro de hover e campos; `--card-hover` hover de botão; `--card-forte` denso sem blur (cartão do kanban, controles); `--card-solido` opaco (item arrastado); `--menu`, `--folha`, `--folha-topo` e `--vidro-suave` (coluna do kanban); `--chip` (chip e etiqueta sobre miniatura); `--tinta` botão primário de Conta.
- Raios: `--raio-xs` 8, `--raio-s` 12, `--raio-m` 16, `--raio-l` 24, pílula 999px. Espaços: `--esp-1` a `--esp-6`. Profundidade: no claro, sombras em camadas (`--sombra-s`, `-m`, `-l`); no escuro, borda e brilho, com sombra só para assentar.
- Movimento: pressionar = `scale(.98)` em `--dur-press`; hover curto em `--dur`; tudo respeita `prefers-reduced-motion`. Barras de rolagem finas com `--rolagem`, inclusive nas listas do kanban.
- **Rail** (substitui o menu ☰): pílula de vidro fixa à esquerda (16px das bordas, 64px de largura, raio 32px). Topo: marca do app. Itens: Início, Calendário, janelas (Tarefas, Projetos e custom), `+` nova janela; embaixo: Gastos, Vault, Lixeira, Ajustes. Ícone `--fg2`; ativo = indicador 44px raio 14 em `--furta`; tooltip pílula `--vidro-escuro` à direita no hover/foco. ≤720px vira barra inferior flutuante horizontal com rolagem.
- **Navbar**: pílula de vidro no topo do conteúdo, altura 56. Esquerda: busca. Centro: logo + "AllNotes". Direita: vazio, para a marca ficar centrada.
- **Celular (≤ 720px), navegação e folhas** (o desktop não muda):
  - Barra de abas `#abas` (`.abas`, fixa embaixo, 49px + safe-area, ícone + rótulo 10px, ativa em `--acento-texto`, sem pílula): Início, Calendário, as 2 primeiras janelas de `App.janelas()` e "Mais". "Mais" abre `App.folha` (`.folha-mais`, `salvar: null`) com as demais janelas, Gastos, Vault, Lixeira, Ajustes e "Nova janela" (`[data-mais-nova]`). O `.rail` continua montado (escondido por `display:none` no celular); tablet sem hover mantém a barra antiga do `.rail`.
  - Topo: `.navbar` com 44px sem pílula, logo à esquerda, lupa à direita; busca aberta toma a linha com o escopo (16px) e `#buscaCancelar` ("Cancelar" limpa `App.busca` e recolhe).
  - FAB só nas rotas `inicio`, `lista`, `kanban` e `calendario` (classe `.fab-fora-celular` esconde nas demais, só no celular). FAB e toast ficam acima da barra (`--abas-h`); `.app` reserva `--abas-h + 80px`. Barra e FAB somem com `body.teclado-aberto` (input de texto, textarea ou select com foco).
  - `App.folha` (celular): folha compacta (altura pelo conteúdo, máx. `min(85dvh, 100dvh − safe-top − 24px)`), `.folha-grab` (irmão de `.folha-topo`, não filho, para não quebrar `:first-child`); arrastar o grabber ou o topo para baixo fecha (> 120px ou velocidade > 0,6px/ms); formulário sujo volta e mostra a confirmação "Descartar alterações?". Tocar fora fecha por `pointerdown` (o `mousedown` de compatibilidade é ignorado por 600ms; no toque, o clique seguinte é engolido); formulário vazio fecha direto, sujo pede confirmação. Altura e `margin-bottom` seguem o `visualViewport` (`--vv-h`, `--teclado`). Nenhuma folha dá foco automático em campo no celular (App.folha tira o foco de input/textarea/select depois do `aoMontar`). No desktop o `mousedown` fora e o foco automático seguem como antes.
  - `App.abrirJanela` no celular: nome e chave do Kanban à vista; Ícone e Cor são linhas `.mais-det.exp-linha` que expandem, com prévia (`[data-exp-prev]`); cores numa linha só de swatches de 34px com rolagem horizontal. Os controles (`[name=icone]`, `[name=cor]`) continuam no DOM, só ficam `visibility:hidden` enquanto recolhidos.
  - Erros: `rotear` mostra `err.message` e botão "Recarregar" (`[data-recarregar]`), tudo escapado. Em Ajustes, cada `painel(id, () => html)` e cada `montarAjustes` (conta, gcal) roda em try/catch; a seção que falha mostra "Esta seção falhou: {msg}" e o resto renderiza.
  - Modo standalone: `manifest.webmanifest` + metas `apple-mobile-web-app-capable`/`mobile-web-app-capable`. Sem `apple-touch-icon`: o repositório não tem PNG do logo (o logo é um SVG inline gerado em JS).
  - Calendário no celular: células sem borda/fundo (mín. 44px), hoje = círculo de acento, dia aberto = anel, no máximo 3 pontos de 5px, cabeçalho de uma linha com ‹ Hoje ›. A agenda do dia (`.cal-lista`, linhas `.cal-tar` de 52px, "+" compacto `[data-cal="novo"]` que abre `App.abrirItem` com a data) está sempre visível: `sel` nasce em hoje e, num mês novo, vira hoje (se for o mês atual) ou o dia 1. Deslizar na `.cal-grade` (≥ 50px e mais horizontal que vertical) troca o mês (esquerda = próximo). Esc ainda zera `sel` (a agenda some até o próximo toque). Desktop inalterado.
  - Início no celular: `estado.painel.cel = { ordem: [ids], tam: { id: 'meio'|'cheio' } }`, opcional; `limparPainel` (core.js) descarta ids que não são de widgets do painel e tamanhos fora da lista, e remove `cel` se sobrar vazio. O desktop ignora `cel` e os layouts desktop salvos não mudam. Sem `cel`: ordem por posição (y, x) e `w >= 32` = cheio. Semana e Projetos só cheio. Grade de 2 colunas, `data-tam="cheio"` ocupa as duas. O conjunto de widgets é um só: remover no celular remove no desktop também (e limpa `cel`). Personalizar no celular usa o mesmo rascunho (só Concluir grava; Esc/troca de rota descarta): barra por widget `.ini-cel-bar` com alça `.ini-cel-alca` (44px, `touch-action:none` só nela, toque longo de 250ms arma o arrasto, a página rola perto das bordas), `[Meio|Cheio]` (`[data-acao="tam"]`) e `.ini-rm`; chip fixo `.ini-concluir`; setas ↑/↓ na alça movem um passo; o menu de toque longo ganha "Mover para cima/baixo" e "Tamanho" via `App.inicioCel = { ativo(), mover(id, ±1), tamanho(id, tam), tamanhoDe(id) }`. "Adicionar widget" abre `App.folha` compacta (`.folha-mais`).
  - Ajustes: lista agrupada estilo iOS (`.aj-grupo` com título pequeno, `.aj-lista` com linhas `.aj-linha`: rótulo à esquerda, controle à direita, linhas finas entre elas). No computador, menu de seções à esquerda (`.aj-menu`) e a seção ao lado; no celular, lista vertical de seções (linhas de 52px com seta); tocar numa seção abre só ela, com `.aj-voltar`. Estado em `data-aj-nivel="lista"|"secao"` na raiz (módulo `secaoAberta`, volta para a lista ao entrar na rota). Tema é um controle segmentado (Automático, Claro, Escuro); Aparência tem também Densidade, Fonte e Cantos. Sem escolha de cor livre nem de vidro. As seções Conta e Google Calendar são montadas por `conta.js` e `gcal.js` dentro de `[data-aj-conta]` e `[data-aj-gcal]`.
  - Menu de contexto no celular: folha de ações no rodapé (`.menu-app.menu-app-baixo` com véu `.menu-app-veu`); tocar no véu fecha. Alça `.ini-cel-alca` não abre o menu de toque longo. Alvos de toque longo (`.tarefa`, `.kb-cartao`, `.cartao-projeto`, `.ini-w`, `.kb-col`, `.ini-row`, `.cal-dia`, `.cal-tar`) têm `-webkit-touch-callout:none` e `user-select:none` quando `hover:none`.
  - Entradas ≥ 16px no celular (select de Ajustes, `.imp-texto`, `.busca-escopo`); `100dvh` em `menu.css`; regras `:hover` de `base.css`, `calendario.css`, `inicio.css`, `ajustes.css`, `gastos.css`, `busca.css`, `menu.css`, `lembrete.css` dentro de `@media (hover: hover)`. Gastos no celular: Previsto em largura total, Pago e Falta pagar lado a lado, valores e faixas `nowrap`. "Novo projeto" tem 96px e margem de rolagem acima da barra. Popover de cor (`.cor-pop`) fecha ao tocar fora e fica centrado no celular. Lembrete (`dialog.lembrete`) não fecha ao tocar fora; tem `[data-l="fechar"]` ("Fechar", vale como Dispensar) além das 4 ações.
- **Botão flutuante** (`#btnFab`): o único "novo" do app, em toda rota menos `#/vault` (lá criaria tarefa sem cifra; o Vault tem "Nova nota" próprio). Lista: `{ ...App.opcNovo(id), noLista: true, noKanban: false }`. Kanban: `{ janelaId: id, noLista: false, noKanban: true }`, e o "+" da coluna passa também a coluna. Janela de projetos (grade e kanban): `App.abrirProjeto(null)`. Outras rotas: `{ janelaId: 'tarefas' }`, com o lugar vindo de `prefs.destinoNovo`.
- Cabeçalho de página: título 32px/700 + subtítulo `--fg2`; à direita, pílulas de filtro (ativa em `--furta`) e alternador Lista/Kanban.
- Linha de tarefa limpa: círculo, título, `!!!` em `--alerta` se alta, data seguida da hora (`--erro` atrasada, `--acento-texto` hoje), etiqueta `Prazo dd/mm` (`--erro` se venceu e não foi feita). Detalhes só ao expandir. Linha focável (Enter/Espaço).
- Cartões de projeto/janela: miniatura pastel com chip de ícone 44px no centro e etiqueta pílula no canto.
- Tarefas: painel à direita "Categorias" (categorias com contagem e barra fina).
- Modais: folhas no estilo iOS (Cancelar · título · Salvar), vidro `--folha` com grupos `--card` e linhas.
- Acessível: foco visível com anel `--acento` e halo furta-cor, `aria-current` no rail, contraste AA.

## Regras para telas novas

- Todo texto visível (título, botão, `aria-label`, `title`, `placeholder`, toast, vazio, confirmação, plural) passa por `App.t('Frase em português', vars)`. Traduções ficam em `App.I18N.en`: `js/i18n.js` traz o geral e cada módulo pode acrescentar as suas com `Object.assign(App.I18N.en, {...})`. `App.estado.prefs.idioma`: `auto` (segue o sistema), `pt` ou `en`. Texto traduzido que entra em HTML é escapado com `App.u.esc` como o original; valores do usuário (nomes de lista, janela criada, coluna, categoria) nunca são traduzidos.
- Plural: `App.u.pl(n, 'item', 'itens')` traduz as duas chaves; frases com número usam duas chaves (`'{n} item'` / `'{n} itens'`).
- Nomes embutidos: `App.u.nomeJanela(j)` e `App.u.nomeColuna(j, c)` exibem traduzidos 'Tarefas', 'Projetos' e as colunas padrão dessas duas janelas, sem alterar o dado salvo. Use sempre eles em vez de `j.nome` / `c.nome` ao exibir.
- Locale e formatos: `App.u.locale` é dinâmico (pref idioma: `pt` → pt-BR, `en` → en-US, `auto` → `navigator.language` se começar com `pt` ou `en`, senão en-US). Use-o em todo `Intl`, `toLocale*` e `localeCompare`. Datas guardadas sempre `YYYY-MM-DD`; exibir com `App.u.fmtData`, digitar com `App.u.maskData`/`lerData`/`modeloData` (pref `formatoData`: `auto` | `dmy` | `mdy` | `ymd`). Horas com `App.u.fmtHora(Date|'HH:MM', { seg })` (pref `formatoHora`: `auto` | `24` | `12`). `auto` segue o locale.
- Mudou idioma, formato de data ou relógio em Ajustes: `js/app.js` atualiza `<html lang>`, textos fixos, rail e navbar e redesenha a visão atual, sem recarregar.
- Cores só por tokens CSS de `css/base.css`, nunca hex solto, para o modo escuro funcionar. Exceções documentadas: `js/tema-inicial.js` repete `--bg` claro e escuro em hex (roda antes do CSS carregar, para o tema não piscar; mantenha igual a `css/base.css`); `css/legal.css` (`termos.html`, `privacidade.html`, fora do tema do app) tem as próprias cores em hex.
