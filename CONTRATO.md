# Organizador v3 — contrato entre módulos

App local sem build: `index.html` + scripts clássicos (sem ES modules, precisa abrir via `file://`). Tudo no objeto global `window.App`. Idioma da UI e do código: português.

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
| `js/inicio.js`, `css/inicio.css` | fase 1 (E) | Dashboard |
| `js/kanban.js`, `css/kanban.css` | fase 1 (A) | Visão kanban de qualquer janela, colunas editáveis |
| `js/lixeira.js` | fase 1 (B) | Visão lixeira |
| `js/gastos.js`, `css/gastos.css` | fase 1 (C) | Visão gastos |
| `js/recorrencia.js` | fase 1 (D) | Repetição e lembretes |
| `dados.exemplo.js` | fase 0 | Dados fictícios (versionado) |
| `dados.local.js` | usuário | Dados reais (no `.gitignore`); sobrescreve o exemplo |

Na fase 0 os arquivos da fase 1 existem como stub que registra a visão com "Em breve". Na fase 1 cada worker só edita os próprios arquivos.

Ordem de carga: `dados.exemplo.js`, `dados.local.js` (404 é ok), `core.js`, `i18n.js`, `sheets.js`, `lista.js`, `projetos.js`, `inicio.js`, `kanban.js`, `lixeira.js`, `gastos.js`, `recorrencia.js`, `app.js`.

## Dados (`localStorage['organizador-v3']`)

```js
estado = { versao: 3, janelas: [], categorias: {}, itens: [], projetos: [] }

janela = { id, nome, tipo: 'tarefas'|'projetos'|'custom', icone, cor, ordem,
           visao: 'lista'|'kanban'|'grade',            // última visão usada
           ordemSemData: 'manual'|'az'|'za'|'adicao'|'modificacao'|'prioridade',  // ordem do grupo "Sem data" na lista; padrão 'manual'
           colunas: [{ id, nome, cor, concluida: false }] }  // kanban; 'concluida' marca item como feito
// Fixas: id 'tarefas' (colunas a-fazer, fazendo, feito[concluida]) e id 'projetos' (colunas ideia, andamento, pausado, concluido[concluida]).

categorias = { 'Casa': { cor: 'orange', subs: ['Compras', …] }, … }   // globais, usadas por itens de qualquer janela

// categoria pode ser '' (sem lista): nunca é forçada a um padrão e '' não vira entrada em estado.categorias.
item = { id, janelaId, titulo, notas, categoria /*'' = sem lista*/, subcategoria, data /*YYYY-MM-DD|null*/, prioridade: 'alta'|'media'|'baixa',
         valorMin, valorMax, valorPago /*number|null*/, pago: false,
         feito, coluna, ordem /*posição na coluna do kanban*/, ordemLista /*ordem manual de "Sem data" na lista*/, projetoId /*id|null*/,
         recorrencia /*null|{ freq: 'diaria'|'semanal'|'mensal'|'anual', intervalo: 1 }*/,
         lembrete /*null|'HH:MM' no dia de data*/,
         subtarefas: [{ t, feito }], criadoEm, atualizadoEm, excluidoEm /*ISO|null*/ }

// Campos extras de item (js/recorrencia.js), opcionais:
//   recorrenciaProx /*id da próxima ocorrência criada ao concluir*/, recorrenciaOrig /*cópia da recorrencia original, para desfazer ao reabrir*/,
//   lembreteDisparadoEm /*chave `${data} ${lembrete}` do último aviso; muda a data/hora = avisa de novo*/
// Ao concluir item com recorrencia: cria cópia com nova data (recorrencia vai para a cópia; no original fica null + recorrenciaProx/Orig).
// Ao reabrir: se a próxima não foi concluída nem editada, é apagada e a recorrencia volta ao original.
// Preferência extra: estado.prefs.avisosPerguntado (bool) — o pedido de permissão de notificação só aparece uma vez.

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
App.on(evento, fn); App.emit(evento, dados)    // eventos: 'mudou', 'item:concluido' {item}, 'item:excluido' {item}, 'item:reaberto' {item}, 'rota' {rota}
App.u = { esc, iso, hoje, dias, rotuloData, dataCurta, brl, faixa, cv /*token→var(--x)*/, id(prefixo), agora, icone(nome) }
App.ativos(lista)                              // sem excluidoEm
App.janela(id); App.janelas()                  // ordenadas
App.itens.criar(dados) / atualizar(id, patch) / concluir(id, bool) / mover(id, colunaId, ordem) / excluir(id) / restaurar(id) / apagar(id)
App.projetos.criar / atualizar / mover / excluir / restaurar / apagar   // mesmas assinaturas
App.janelas.criar(dados) / atualizar(id, patch) / excluir(id)           // excluir janela leva itens para a lixeira
App.toast(msg, { acao: { rotulo, fn } })      // excluir mostra "Desfazer"
App.registrarVisao(id, { titulo, render(el, params) })
App.ir(rota)                                   // hash: #/inicio, #/janela/<id>, #/janela/<id>/kanban, #/lixeira, #/gastos, #/ajustes
App.busca                                      // texto da busca da navbar (string)
App.abrirItem(item|null, { janelaId, coluna, data }); App.abrirProjeto(projeto|null); App.abrirJanela(janela|null)   // sheets.js
```

Visões re-renderizam ouvindo `'mudou'`. Nenhum módulo mexe no DOM de outro.

## Visual (app inteiro: vidro líquido e furta-cor, claro e escuro)

Referência: vidro líquido da Apple, com acento furta-cor discreto. É uma ferramenta de uso diário: bonita e calma.

- Fonte do sistema (`-apple-system`, `SF Pro`, `system-ui`, `Segoe UI`); sem web fonts nem bibliotecas.
- **Tokens**: toda cor é variável CSS em `:root` (claro), redefinida em `:root[data-tema="escuro"]` (`css/base.css`). Nada de hex solto em CSS ou JS, inclusive `App.u.pastel`, que mistura com `var(--card-solido)`.
- **Tema**: `App.estado.prefs.tema` = `auto` (padrão, acompanha `prefers-color-scheme` ao vivo), `claro` ou `escuro`. `index.html` aplica `data-tema` no `<head>` antes da primeira pintura, lendo `organizador-v3` em try/catch, e mantém `<meta name=theme-color>` e `color-scheme`. `js/app.js` reaplica ao mudar em Ajustes (seção Aparência) ou ao importar. Campos nativos seguem por `color-scheme`.
- **Fundo**: `--bg` + malha fixa e estática `--malha` (lavanda, céu, menta, pêssego) em `body::before`, de baixo contraste. Não anima: cada quadro obrigaria todo o vidro a refazer o blur.
- **Vidro** (navbar, rail, folhas, toast, menus, cartões): preenchimento translúcido + `backdrop-filter` (`--vidro-blur`, ou `--vidro-blur-leve` em cartões), borda fina `--vidro-borda` e brilho interno `--vidro-brilho`. Sem suporte a `backdrop-filter`, `@supports not` troca os tokens por versões sólidas.
- **Onde não usar `backdrop-filter`**: `.kb-col` (o cartão arrastado é `position: fixed` e o menu da coluna precisa passar por cima da vizinha), `.ini-hero` (o menu ficaria atrás dos widgets), `.kb-cartao` e linhas de lista (desempenho; linhas dentro de um cartão ficam transparentes) e nada dentro de outro vidro, exceto o topo fixo da folha, que precisa desfocar o conteúdo que rola por baixo.
- **Furta-cor**: `--furta` (com texto `--sobre-furta`) só no botão flutuante, indicador ativo do rail, pílula ativa, barras de progresso e marca do app; `--furta-suave` no banner do Início; `--anel-foco` no halo do foco. Nunca em texto nem em blocos grandes de texto. Texto é sempre sólido.
- **Estados**: `--erro` (atrasada), `--acento-texto` (hoje), `--alerta` (`!!!`, pendente), `--dinheiro` (pago), todos AA sobre vidro e direto sobre a malha, nos dois temas. Cores de categoria continuam tokens (`orange`, `blue`…) com valor próprio em cada tema; pastéis de miniatura também (`--pastel-*`). Sobre cor de categoria o ícone usa `--sobre-c`.
- **Superfícies**: `--card` vidro; `--card2` preenchimento neutro de hover e campos; `--card-hover` hover de botão; `--card-forte` denso sem blur (cartão do kanban, controles); `--card-solido` opaco (item arrastado); `--menu`, `--folha`, `--folha-topo` e `--vidro-suave` (coluna do kanban); `--chip` (chip e etiqueta sobre miniatura); `--tinta` botão "Novo".
- Raios: `--raio-xs` 8, `--raio-s` 12, `--raio-m` 16, `--raio-l` 24, pílula 999px. Espaços: `--esp-1` a `--esp-6`. Profundidade: no claro, sombras em camadas (`--sombra-s`, `-m`, `-l`); no escuro, borda e brilho, com sombra só para assentar.
- Movimento: pressionar = `scale(.98)` em `--dur-press`; hover curto em `--dur`; tudo respeita `prefers-reduced-motion`. Barras de rolagem finas com `--rolagem`, inclusive nas listas do kanban.
- **Rail** (substitui o menu ☰): pílula de vidro fixa à esquerda (16px das bordas, 64px de largura, raio 32px). Topo: marca do app. Itens: Início, Tarefas, Projetos, janelas custom, `+` nova janela; embaixo: Gastos, Lixeira, Ajustes. Ícone `--fg2`; ativo = indicador 44px raio 14 em `--furta`; tooltip pílula `--vidro-escuro` à direita no hover/foco. ≤720px vira barra inferior flutuante horizontal com rolagem.
- **Navbar**: pílula de vidro no topo do conteúdo, altura 56. Esquerda: busca. Centro: logo + "Organizador". Direita: botão redondo `--tinta` "+" (cria item na janela atual ou projeto).
- Cabeçalho de página: título 32px/700 + subtítulo `--fg2`; à direita, pílulas de filtro (ativa em `--furta`) e alternador Lista/Kanban.
- Linha de tarefa limpa: círculo, título, `!!!` em `--alerta` se alta, data à direita (`--erro` atrasada, `--acento-texto` hoje). Detalhes só ao expandir. Linha focável (Enter/Espaço).
- Cartões de projeto/janela: miniatura pastel com chip de ícone 44px no centro e etiqueta pílula no canto.
- Tarefas: painel à direita "Listas" (categorias com contagem e barra fina).
- Modais: folhas no estilo iOS (Cancelar · título · Salvar), vidro `--folha` com grupos `--card` e linhas.
- Acessível: foco visível com anel `--acento` e halo furta-cor, `aria-current` no rail, contraste AA.

## Regras para telas novas

- Todo texto visível (título, botão, `aria-label`, `title`, `placeholder`, toast, vazio, confirmação, plural) passa por `App.t('Frase em português', vars)`. Traduções ficam em `App.I18N.en`: `js/i18n.js` traz o geral e cada módulo pode acrescentar as suas com `Object.assign(App.I18N.en, {...})`. `App.estado.prefs.idioma`: `auto` (segue o sistema), `pt` ou `en`. Texto traduzido que entra em HTML é escapado com `App.u.esc` como o original; valores do usuário (nomes de lista, janela criada, coluna, categoria) nunca são traduzidos.
- Plural: `App.u.pl(n, 'item', 'itens')` traduz as duas chaves; frases com número usam duas chaves (`'{n} item'` / `'{n} itens'`).
- Nomes embutidos: `App.u.nomeJanela(j)` e `App.u.nomeColuna(j, c)` exibem traduzidos 'Tarefas', 'Projetos' e as colunas padrão dessas duas janelas, sem alterar o dado salvo. Use sempre eles em vez de `j.nome` / `c.nome` ao exibir.
- Locale e formatos: `App.u.locale` é dinâmico (pref idioma: `pt` → pt-BR, `en` → en-US, `auto` → `navigator.language` se começar com `pt` ou `en`, senão en-US). Use-o em todo `Intl`, `toLocale*` e `localeCompare`. Datas guardadas sempre `YYYY-MM-DD`; exibir com `App.u.fmtData`, digitar com `App.u.maskData`/`lerData`/`modeloData` (pref `formatoData`: `auto` | `dmy` | `mdy` | `ymd`). Horas com `App.u.fmtHora(Date|'HH:MM', { seg })` (pref `formatoHora`: `auto` | `24` | `12`). `auto` segue o locale.
- Mudou idioma, formato de data ou relógio em Ajustes: `js/app.js` atualiza `<html lang>`, textos fixos, rail e navbar e redesenha a visão atual, sem recarregar.
- Cores só por tokens CSS de `css/base.css`, nunca hex solto, para o modo escuro funcionar.
