# Organizador v3 — contrato entre módulos

App local sem build: `index.html` + scripts clássicos (sem ES modules, precisa abrir via `file://`). Tudo no objeto global `window.App`. Idioma da UI e do código: português.

## Arquivos e donos

| Arquivo | Dono | Conteúdo |
| --- | --- | --- |
| `index.html` | fase 0 | Casca: rail, navbar, `#view`, diálogos, toast; carrega CSS e scripts na ordem abaixo |
| `css/base.css` | fase 0 | Tokens, casca, componentes comuns |
| `js/core.js` | fase 0 | Estado, migração, salvar, eventos, utilitários, CRUD, toast, roteador, registro de visões |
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

Ordem de carga: `dados.exemplo.js`, `dados.local.js` (404 é ok), `core.js`, `sheets.js`, `lista.js`, `projetos.js`, `inicio.js`, `kanban.js`, `lixeira.js`, `gastos.js`, `recorrencia.js`, `app.js`.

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

## Visual (app inteiro, claro)

Referência: dashboards "Saved for later" / "Dashboard V18" e navbar estilo Apple.

- Fonte Inter (Google Fonts). Fundo `#EEF0F4`; superfícies `#FFFFFF`, `#F6F7F9`; texto `#111114`, secundário `#6B6E76`, linha `#E6E8EC`.
- Acento lavanda `#8B7CF6`, suave `#EDE9FE`. Pastéis de miniatura: lavanda `#E9E4FF`, menta `#DDF3E8`, rosa `#FCE1EC`, céu `#DCEBFF`, pêssego `#FFE8D6`, limão `#FFF6CC`. Cores de categoria continuam tokens (`orange`, `blue`…) mapeados para tons sóbrios.
- Raio: cartão 20px, interno 14px, pílula 999px. Sombra `0 1px 2px rgba(16,24,40,.04), 0 8px 24px rgba(16,24,40,.06)`.
- **Rail** (substitui o menu ☰): pílula preta `#111114` fixa à esquerda (16px das bordas, 64px de largura, raio 32px). Topo: marca do app. Itens: Início, Tarefas, Projetos, janelas custom, `+` nova janela; embaixo: Gastos, Lixeira, Ajustes. Ícone branco 55%; ativo = quadrado 44px raio 14 lavanda `#C9BFFF` com ícone preto; tooltip pílula escura à direita no hover/foco. ≤720px vira barra inferior flutuante horizontal com rolagem.
- **Navbar**: pílula de vidro no topo do conteúdo (`rgba(255,255,255,.72)` + blur), altura 56. Esquerda: busca. Centro: logo + "Organizador". Direita: botão pílula preto "+ Novo" (cria item na janela atual ou projeto).
- Cabeçalho de página: título 32px/700 + subtítulo cinza; à direita, pílulas de filtro (ativa preta) e alternador Lista/Kanban.
- Linha de tarefa limpa: círculo, título, `!!!` laranja se alta, data à direita (vermelha atrasada, lavanda hoje). Detalhes só ao expandir. Linha focável (Enter/Espaço).
- Cartões de projeto/janela: miniatura pastel com chip de ícone branco 44px no centro e etiqueta pílula branca no canto.
- Tarefas: painel à direita "Listas" (categorias com contagem e barra fina), como o painel "Collections".
- Modais: folhas no estilo iOS (Cancelar · título · Salvar), grupos brancos com linhas.
- Acessível: foco visível lavanda, `aria-current` no rail, contraste AA.

## Regras para telas novas

- Todo texto visível passa por `App.t('Frase em português', vars)`. Traduções ficam em `App.I18N.en`. `App.estado.prefs.idioma`: `auto` (segue o sistema), `pt` ou `en`.
- Cores só por tokens CSS de `css/base.css`, nunca hex solto, para o modo escuro funcionar.
