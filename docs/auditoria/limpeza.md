# Auditoria de limpeza do código

Método: untangle-codebase. Somente leitura: nenhum arquivo de código foi alterado. Régua: `AGENTS.md` e `CONTRATO.md`.
Classes: SEGURO REMOVER (provado sem uso), REVISAR (uso dinâmico ou de dado antigo possível), REFATORAR (muda estrutura). Risco: baixo, médio, alto.

Provas: varredura por script de todas as classes de `css/*.css` contra `index.html`, `privacidade.html`, `termos.html` e `js/*.js` (class="...", classList, seletores em string, prefixos montados em template); varredura de `var(--x)`; contagem de usos de cada membro de `App.*`; carga do dicionário `App.I18N.en` e cruzamento com `T(...)`/`App.t(...)`.

## Resumo por prioridade (maior ganho primeiro)

| # | Item | Ganho | Classe | Risco |
| --- | --- | --- | --- | --- |
| 1 | Comentários no código: cerca de 480 linhas `//` inteiras, 260 `//` ao fim de linha, 52 comentários em CSS, 1 em HTML (regra "sem comentários") | Alto | SEGURO REMOVER, com ressalva | Baixo |
| 2 | Seção "Visual" do `CONTRATO.md` descreve outro produto (vidro, malha, raios 8/12/16/24, sem web font) | Alto | REFATORAR (doc) | Baixo |
| 3 | `base.css` carrega estilo de telas que são de `lista.css` e legado de vidro: 16 tokens mortos, seletores mortos, base `.tarefa/.check/.lista-cat` re-vestida por `.visao-lista` | Alto | REVISAR | Médio |
| 4 | Salvar/restaurar foco por `data-foco` copiado em 6 views; 3 diálogos `<dialog>` criados à mão; 5 menus com abrir/fechar/Esc próprios; 5 arrastes por ponteiro | Alto | REFATORAR | Médio a alto |
| 5 | `core.js` com 1585 linhas: validação de dados de fora (linhas 285-492) e objeto `App.u` (170 linhas) misturados com estado | Médio | REFATORAR | Médio |

---

## 1. CSS

### 1.1 Seletores sem uso

| Onde | Seletor | Prova | Classe | Risco |
| --- | --- | --- | --- | --- |
| `css/base.css:226` | `.adicionar` (e `.adicionar svg`) | nenhuma ocorrência em class/classList; as buscas por "adicionar" em JS são funções com esse nome | SEGURO REMOVER | Baixo |
| `css/base.css:295` | `.quando-linha` | zero usos em JS/HTML | SEGURO REMOVER | Baixo |
| `css/base.css:322,323,529` | `.miniatura`, `.etiqueta` (e `@media` em 529) | `projetos.js:13` já não monta miniatura nem etiqueta; `etiquetaPrazo` é função, não classe | SEGURO REMOVER | Baixo |
| `css/base.css:326-328` | `.info .nome`, `.info .desc` | `.info` só é usado em `inicio.js` (`.ini-proj .info`); `.nome`/`.desc` do cartão de projeto vêm de outro CSS | REVISAR | Baixo |
| `css/base.css:228` | `.em-breve h1` | `core.js:1552,1556` desenha `<h2>`; a regra de `h1` nunca casa. Os estilos do `h2` ficam sem regra | REVISAR (trocar para `h2`) | Baixo |
| `css/legal.css:25` | `.rascunho` | nenhum uso em `privacidade.html` nem `termos.html` | SEGURO REMOVER | Baixo |
| `css/legal.css:27,45` | `.destaque` | idem | SEGURO REMOVER | Baixo |
| `css/legal.css:28` | `mark.ph` | nenhum `<mark>` nos dois HTML (placeholder já preenchido, ver README) | SEGURO REMOVER | Baixo |
| `css/markdown.css:7-9` | `.md-h1/.md-h2/.md-h3` | usados: `markdown.js:112` monta `md-h${n}`. Falso positivo; `md-h4` a `md-h6` ficam sem estilo próprio | manter | n/a |
| `css/inicio.css:110-118` | `.ini-redim-e/s/w/n/se/sw/ne/nw` | usados: `inicio.js:448` monta `ini-redim-${b}`. Falso positivo | manter | n/a |

### 1.2 Regras antigas em `base.css` (pedido específico)

Todas as classes citadas ainda têm uso, mas moram no arquivo errado e foram "re-vestidas" por `lista.css`:

| Classe | Definida em | Usada em | Observação | Classe |
| --- | --- | --- | --- | --- |
| `.tarefa`, `.check`, `.alca`, `.corpo` | `base.css:265-286` | só `lista.js` (`.check` e `.alca` também em kanban/inicio) | `lista.css` redefine por `.visao-lista .tarefa/.check/.alca` (`lista.css:75,78,98`). Duas camadas para o mesmo componente | REFATORAR (mover para `lista.css`, deixar só uma camada) |
| `.lista-cat`, `.lista-cats`, `.duas-colunas`, `.painel`, `.principal` | `base.css:239-256` | só `lista.js` | `lista.css:152` repete o hover | REFATORAR |
| `.cartao-projeto` (+ `.novo`, `.grade-projetos`) | `base.css:312-334, 490, 530` | só `projetos.js` | `lista.css:343-357` redefine por `.visao-projetos`; `base.css:490,530` ainda tem variantes móveis | REFATORAR |
| `.ghead` | `base.css:355`, `lista.css:251`, `lista.css:328` | `ajustes.js`, `projetos.js` | três definições do mesmo seletor | REFATORAR |
| `.pilula` | `base.css:192` | `lista.js`, `projetos.js`, `sheets.js`, `vault.js` | uso genuíno compartilhado; mantém em `base.css` | manter |

### 1.3 Regras duplicadas / redundantes

| Local | Problema | Classe | Risco |
| --- | --- | --- | --- |
| `css/vault.css:58-59` | `.vault-nota-confirma` declarado duas vezes em seguida (`max-width: 520px` e depois `none`); a primeira é morta | SEGURO REMOVER (fundir) | Baixo |
| `css/menu.css:11,13` | `.menu-app-i:focus-visible` duas vezes (fundir) | SEGURO REMOVER | Baixo |
| `css/ajustes.css:45,159` | `.aj-select` duas vezes; `ajustes.css:100,160` `.aj-cat-acoes .botao-icone.perigo` duas vezes | REVISAR (cascata) | Baixo |
| `css/busca.css:1,6` | `.busca-escopo` duas vezes; `.busca input` também em `base.css:150` | REVISAR | Baixo |
| `css/lista.css:140,143`, `lista.css:267,271` | par de regras iguais em sequência | REVISAR | Baixo |
| `css/gastos.css:75,78` | dois `@media (max-width: 1023px)` seguidos | SEGURO REMOVER (fundir) | Baixo |
| `css/base.css:479,577` | dois blocos `@media (max-width: 720px)`; sub-regras repetidas: `.busca-ico` (480/604), `main#view` (481/608), `.toast` (486/596), `.cartao-projeto.novo` (491/530), `.grade-projetos` (528/531) | REFATORAR (fundir) | Médio (ordem da cascata) |
| `css/legal.css:3-5,13,24` | repete `*`, `html`, `body`, `a`, `.meta` de `base.css`. Aceitável: a página não carrega `base.css` | manter | n/a |
| `css/inicio.css` 72/211, 138/230, 141/207, 144/213, 145/217, 152/212, 174/208, 185/227, 187/221, 201/224, 246/275 | repetição dentro de `@container`/`@media`: são sobrescritas legítimas | manter | n/a |

Breakpoint 720px repetido em 23 blocos CSS e em 5 pontos de JS (`core.js:213` `u.movel`, `sheets.js:5` reimplementa, `ajustes.js:207`, `inicio.js:1045`, `app.js:22` só texto). Outros pontos de corte inconsistentes: 1000px (`base.css:475`, `lista.css:201`, `kanban.css:184`) e 1023/1024px (`gastos.css`, `inicio.css:53`). Proposta: o JS usa só `App.u.movel` (REFATORAR, baixo risco); documentar no DESIGN_SYSTEM que 720/1000/1024 são os únicos cortes.

`@media (hover: hover)` repetido 60 vezes, normal; `prefers-reduced-motion` tem 10 blocos, dos quais `base.css:93` já zera tudo com `!important`; os de `inicio.css:239`, `lista.css:197`, `kanban.css:189`, `base.css:435` são redundantes com ele. REVISAR, baixo risco.

### 1.4 `!important`

| Local | Parecer |
| --- | --- |
| `base.css:94` (reduced-motion global), `base.css:98` (`[hidden]`), `conta.css:1` | justificados |
| `base.css:101`, `calendario.css:27`, `lista.css:98,109` (`box-shadow: none !important` contra o `:where(...):focus-visible !important`) | guerra de `!important` com a regra global de foco; resolver tirando o `!important` de `base.css:101` e ordenando por especificidade. REFATORAR, risco médio (foco visível) |
| `gastos.css:12,14,85,86` (`margin-top: ... !important`) | desnecessário se `.gs-n/.gs-s` forem mais específicos. REVISAR, baixo |
| `inicio.css:239`, `kanban.css:189`, `lista.css:198` | `transition/animation: none !important`; cobertos por `base.css:93` ou por classe de estado. REVISAR |

### 1.5 Tokens definidos e nunca usados em `var(--x)`

16 tokens, todos em `css/base.css` (claro e escuro), sem uso em CSS nem JS: `--ap-claro`, `--ap-escuro` (linhas 42, 69), `--furta-suave` (18), `--sombra-furta` (18), `--sombra` (26), `--vidro`, `--vidro-suave`, `--vidro-solido` (28, 63), `--vidro-escuro-solido` (31, 66), `--vidro-blur`, `--vidro-blur-leve` (30), `--vidro-g` (6), `--malha` (5, 46), `--heroi-fg2`, `--heroi-acento`, `--heroi-brilho` (20, 59). Classe: SEGURO REMOVER, risco baixo. Ressalva: `--vidro-borda`, `--vidro-brilho`, `--vidro-escuro`, `--sobre-vidro-escuro` ainda são usados com nome de vidro, embora o design diga "sem vidro" (`base.css:163,232`): renomear depois, REFATORAR.
`--pastel-*`, `--blue`, `--indigo`, `--graphite` e demais cores aparecem sem `var()` direto mas são montadas em `core.js:233-234`: não remover.

### 1.6 Valores fixos que deveriam ser token

| Local | Achado | Classe |
| --- | --- | --- |
| `base.css:396-404` | `#000`, `#fff`, `#f00` etc. no seletor de cor (HSV): inevitáveis; manter | manter |
| `legal.css` | 35 hex e 5 raios fixos (página independente, sem `base.css`) | REVISAR: aceitável por isolamento, mas é a 3a cópia da paleta |
| `404.html` | paleta repetida em `<style>` (hex) | REVISAR, mesma razão |
| `js/tema-inicial.js:15`, `index.html` `<meta theme-color>`, `manifest.webmanifest` | `#f8f6f2`/`#141413` copiados em 3 lugares + `--bg` (documentado em CONTRATO como exceção) | REVISAR |
| `font-size: Npx` solto | `ajustes.css` 10, `base.css` 20, `busca.css` 4, `menu.css` 6, `legal.css` 6, `markdown.css` 3, `vault.css` 3, `inicio.css` 2, `kanban.css` 2, `gastos.css` 2 etc. (cerca de 60) | REFATORAR para `--t-*`; risco baixo, muda pouco pixel |
| `border-radius: Npx` solto | `base.css` 16, `legal.css` 5, `gastos.css` 4, `inicio.css` 4, `calendario.css` 2 | REFATORAR para `--raio-*` |
| `js/inicio.js:532` | `'transform .24s cubic-bezier(.2, .8, .2, 1)'` | trocar por `var(--dur)`/`var(--ease)`. REFATORAR, baixo |
| `js/ajustes.js:91,93` | raios `6,10,14,20` e espaços `4,8,12,16,24,32` copiados de `base.css:21,37` | link escondido: se mudar o token, a aparência personalizada diverge. REFATORAR (ler do CSS com `getComputedStyle` ou expor uma tabela só) |
| `js/fotos.js:105` | `'#fff'` no canvas do JPEG | necessário (fundo da imagem); manter |

---

## 2. JS morto

### 2.1 Exports de `App.*` e `App.u.*` sem uso fora do próprio arquivo

| Item | Prova | Classe | Risco |
| --- | --- | --- | --- |
| `App.aparencia` inteiro (`ajustes.js:97`): `aplicar`, `avisos`, `chaves`, `meta` | só `meta()` é chamado, em `app.js:201,203,207`, e é no-op; `avisos` devolve `[]`; `aplicar`/`chaves` ninguém lê | SEGURO REMOVER (objeto, 3 chamadas em `app.js`, e a linha do CONTRATO:138) | Baixo |
| `App.fotos.MAX`, `processar`, `carregar`, `carregado`, `falha` | só `lista`, `liberar`, `remover`, `aoMudar`, `mensagem`, `removerTodasDaConta` são usados fora | REVISAR (podem ser chamados por teste Playwright externo) | Baixo |
| `App.travas.aplicaveis` | zero usos | SEGURO REMOVER | Baixo |
| `App.vault.disponivel`, `aberto` | zero usos fora; `_inatividadeTeste` só para teste de navegador (CONTRATO:144) | REVISAR | Baixo |
| `App.inicioCel.ativo/mover/tamanho/tamanhoDe` | só o objeto é lido por `menu.js:129`; os membros são chamados por `menu.js` via variável `cel`, não por `App.inicioCel.x` (falso alarme parcial) | REVISAR | Baixo |
| `App.corCampo.swatches`, `maisSwatch` | usados só dentro de `sheets.js`/`ajustes.js` via `App.corCampo.html`; `maisSwatch` é citado no CONTRATO para Ajustes | REVISAR | Baixo |
| `App.gcal.ativo/conectar/desconectar/pendentes` | só `usarToken` e `montarAjustes` são usados fora | REVISAR | Baixo |
| `App.atalhos.abrirAjuda`, `App.importador.ler` | só uso interno; `ler` é descrito no CONTRATO como API pura (útil para teste) | REVISAR | Baixo |
| `App.menu.abrir` | usado só via `App.menu` nos módulos (`atalhos.js`, `inicio.js`) com chamada indireta | manter | n/a |
| `App.u.iconeOk`, `App.u.travasLimpas` | wrappers de uma linha (`core.js:194,245`) sobre `iconeValido`/`travasLimpas`; excesso (wrapper só repassa). Têm uso externo, então só mudar de lugar | REFATORAR | Baixo |
| `App.u.gcalIdOk`, `App.u.agendaOk` | um único chamador cada (`gcal.js:131,192`); `agendaOk` é definida em `core.js:4` fora do IIFE principal, solta | REFATORAR (levar para `gcal.js` ou para o bloco de validação) | Baixo |

### 2.2 Eventos

| Evento | Situação | Classe |
| --- | --- | --- |
| `item:excluido` | emitido em `core.js:1128`, sem nenhum `App.on`; citado no CONTRATO:121 | REVISAR: remover o emit e a menção, ou usar |
| `registros:mudaram`, `armazenamento:falhou`, `sync:cota`, `sync:situacao`, `sync:vaultRecusado`, `item:concluido`, `item:reaberto`, `rota`, `mudou` | emitidos e ouvidos | ok |

### 2.3 Ícones em `js/core.js:30-75`

Todos têm uso, exceto aliases: `list` (`core.js:47`, zero usos; só existe `lista`) = SEGURO REMOVER, baixo risco (REVISAR se dado antigo guardar `icone: 'list'`; a validação `iconeValido` aceita qualquer nome e cai em `janela`). Duplicatas de SVG com nome diferente: `casa`/`inicio` (mesmo SVG, ok por intenção), `grade`/`projetos` (SVG idêntico, `grade` sem uso direto por `icone('grade')`; REVISAR).

### 2.4 i18n

- Chaves faltando: nenhuma real. Os 7 alertas do script são falsos positivos (`recorrencia.js` usa `EN['...'] = ...` em vez de `Object.assign`; a chave com `\\` em `sheets.js:613` existe em `i18n.js:343`; "Texto em português" é exemplo em comentário).
- Chaves provavelmente sem uso (nenhuma ocorrência literal em código): `Bom dia`, `Boa tarde`, `Boa noite` (`i18n.js:269-271`, saudação removida do Início), `Nenhuma tarefa`, `Itens apagados aparecem aqui até você restaurá-los ou excluí-los.`, `Nada por aqui. Use o + para criar uma tarefa.`, `Digite um e-mail válido.`, `Enviamos um link de acesso para o seu e-mail. Sem senha.`, `Excluir para sempre?`, `Excluir para sempre {n}?`, `Tudo o que você excluir aparece aqui.` (`lixeira.js:11`), `Escolher cor` (`sheets.js:184`), `Vault travado` (`vault.js:27`), `Travas do workspace` (`ajustes.js`), `Travas por área`, `Layout`, `Cards` (`travas.js:16-19`), duas frases do Vault sobre exportação (`vault.js`). Classe: REVISAR (podem ser montadas por `T(variavel)`); risco baixo. Total: 19.
- Chaves duplicadas entre arquivos (iguais): `Importar`, `Restaurar`, `Padrão`, `Escolher arquivo` (`ajustes.js` e `i18n.js`), `Lista` (`ajustes.js`, `kanban.js`), `Remover` e `Arraste ou use as setas` (`inicio.js`, `kanban.js`), `Reabrir` (`menu.js`, `vault.js`), `tarefas` (duas vezes em `i18n.js`). SEGURO REMOVER as cópias, risco baixo. Proposta: um só mecanismo (`Object.assign(App.I18N.en, {...})`) em todos os módulos; `recorrencia.js:5-12` usa `EN[...] =` e `Abrir`/`Fechar` ali também são genéricos.

### 2.5 Compatibilidade com dados antigos

| Local | O que é | Classe |
| --- | --- | --- |
| `core.js:281, 558-569` | `STATUS_V2`, `status`/`atualizado` de projeto v2 | REVISAR: depende de ainda existir `organizador-v2` em algum navegador |
| `core.js:7, 642-645, 677-681, 707-714` | `CHAVE_V2`, `CHAVE_V1`, `deV2`, `limparV2` e o ramo v1 | REVISAR: produto beta com convite; se nenhum navegador tem v1/v2, remove ~35 linhas |
| `core.js:473, 600` | `travarLayout`/`travarCards` descartados em dois lugares | REFATORAR: um só ponto |
| `core.js:607` e `ajustes.js:71-79,438` | chaves `apCor/apFundo/apSuperficie/apVidro` apagadas em `normalizar` e de novo em `limparAntigas` (que roda a cada `mudou` e muda `prefs` sem salvar) | REFATORAR: ficar só em `normalizar`; risco baixo |
| `core.js:592` | `barraLateral` ainda normalizado, mas "deixou de ter efeito" (CONTRATO:83) e não é lida em lugar nenhum | SEGURO REMOVER do `normalizar`, REVISAR para importação de arquivo antigo |
| `inicio.js:11-23, 149-229` | layout antigo P/M/G em 12 colunas (`LEGADO`, `migrarLegado`, `w.tamanho`) | REVISAR |
| `core.js:518` | "item antigo (inclui os criados pelo widget do iPhone, já removido)" | REVISAR |
| `supabase/migracao-2026-11-06.sql` | migração pontual, citada em `SEGURANCA.md:44` | manter enquanto houver banco antigo |

### 2.6 Casos especiais, sleeps, exceções engolidas

- 44 `catch` vazios ou só com comentário. Legítimos: acesso a `localStorage` e `sessionStorage`, `setPointerCapture`, `vibrate`. Dois padrões repetidos que pedem um helper: `try { localStorage.setItem(...) } catch {}` (`conta.js:29-30`, `core.js:654,674,1015`, `sync.js:25,53,56,429`, `sheets.js:204`) e `try { setPointerCapture } catch {}` (kanban x3, lista, inicio x2). REFATORAR: `App.u.guardar/ler` e `App.u.capturar(el, id)`. Risco baixo.
- `core.js:675` `setTimeout(avisarBloqueio, 500)`: ordem de carga implícita ("App.toast só existe depois que os scripts terminam"); trocar por emitir no `iniciarRoteador`. REFATORAR, risco médio.
- `conta.js:270,343,467,486` `Promise.race([..., pausa(5000|8000)])`: tempos soltos em 4 lugares; juntar em constantes. REFATORAR, baixo.
- `sync.js:352` retry por `setTimeout(espera)`: documentado, manter.
- Ordem de chamada implícita: `conta.js` escreve `<script>` com `document.write` para carregar `dados.*.js`/`sync.js`, depende de ficar antes de `core.js`; `ajustes.js:334` e `menu.js:129` testam `App.atalhos`/`App.inicioCel` antes de existirem. Documentado no CONTRATO:45-47; manter, mas é o ponto mais frágil.
- Globais fora de `App`: `window.aplicarTema` (`tema-inicial.js`), `window.CATEGORIAS/TAREFAS_INICIAIS/PROJETOS_INICIAIS` (dados). Aceitável, documentado.

---

## 3. Duplicação: um lugar para cada

| Tema | Onde se repete | Proposta (um lugar) | Classe | Risco |
| --- | --- | --- | --- | --- |
| Salvar e restaurar foco por `data-foco` | `gastos.js:158-167`, `inicio.js:488-504`, `kanban.js:260,302`, `lista.js:204,233`, `lixeira.js:106-120`, `projetos.js:35,63`, mais `vault.js:356` e `calendario.js:63` | `App.foco.salvar(raiz)` e `App.foco.restaurar(raiz, chave)` em `core.js` | REFATORAR | Médio |
| Padrão "redesenhar se `atual.raiz.isConnected`" | `App.on('mudou', ...)` em gastos, inicio, kanban, lista, lixeira, projetos, calendario | `App.registrarVisao` aceitar `aoMudar` e o roteador assina uma vez | REFATORAR | Médio |
| Dinheiro | `u.brl`/`u.faixa` (`core.js:227-232`) vs `gastos.js:6-7` (`numero`, `brl` próprios) | `gastos.js` usar `u.brl` com opção de casas | REFATORAR | Baixo |
| Data | `importar.js:22-33` (`dataOk`, `lerData` locais) vs `u.lerData`/`DATA_OK` (`core.js:151, 300`); `getFullYear/getMonth/getDate` repetido em `calendario.js`, `recorrencia.js`, `inicio.js:300` | `u.somarDias`, `u.primeiroDoMes`, `u.dataValida(y,m,d)` em `App.u` | REFATORAR | Baixo |
| Capitalizar | `calendario.js:15 maiuscula`, `inicio.js:77 cap` | `u.cap` | SEGURO REMOVER cópia | Baixo |
| Formatar dia da semana/mês via `Intl` | `calendario.js:65,72`, `inicio.js:78-85`, `core.js:206` | `u.fmtData(s, { semana, mes })` | REFATORAR | Baixo |
| Escape HTML | só `u.esc` (`core.js:94`) | ok | n/a | n/a |
| `matchMedia('(max-width: 720px)')` | `sheets.js:5`, `ajustes.js:207`, `inicio.js:1045` | `App.u.movel` | REFATORAR | Baixo |
| Diálogo modal | `sheets.js:9` (`App.folha`), `atalhos.js:27`, `recorrencia.js:127` criam `<dialog>` próprio | todos via `App.folha` | REFATORAR | Médio |
| Menus (abrir, fechar, Esc, clique fora, foco) | `App.menu` (`menu.js`), `.ini-menu` (`inicio.js:467`), `.kb-menu` (`kanban.js:194`), `.menu-ord-lista` (`lista.js:53`), `.travas-menu` (`travas.js:55`), popover de cor (`sheets.js:206-218`) | um `App.popover` com ancoragem, Esc e devolução de foco | REFATORAR | Alto |
| Arrastar por ponteiro | `kanban.js:354 iniciarArraste` (181 linhas) e `:539 iniciarArrasteColuna` (152), `lista.js:280` (69), `inicio.js:755,828`, mais `menu.js` toque longo | `App.arrastar` (limiar, captura, rAF, teclado) | REFATORAR | Alto |
| Navegação em três cópias | `app.js:13-26,50,84-93`: `itemRail`, `itemAba`, `linha` do "Mais" montam o mesmo link | uma lista `DESTINOS` e três renderizadores finos | REFATORAR | Baixo |
| Validação | `limparColecao`, `limparPainel`, `limparCategorias` e `normalizar*` fazem verificações parecidas em dois momentos (`core.js:354-420` e `515-635`); `COR_OK`, `ID_OK` etc. ficam no meio de `core.js` | `js/validacao.js` (ver 7) | REFATORAR | Médio |
| Aparência sem `style=` | `style="--c:..."` (22 usos), `width:%` (6), `top/left/--gx` (inicio) | valores dinâmicos de dado, aceitáveis | manter | n/a |
| `style="flex:none"` | `projetos.js:115` | virar classe | SEGURO REMOVER | Baixo |
| `style="background:${pastel(...)}"` | `projetos.js:87` | usar `--c` + CSS | REFATORAR | Baixo |

---

## 4. Contrato versus código

| CONTRATO diz | Código real | Ação |
| --- | --- | --- |
| Seção "Visual" (linhas 239-276): vidro líquido, furta-cor, malha, `backdrop-filter`, fonte do sistema "sem web fonts", raios 8/12/16/24, cabeçalho 32px/700, rail "pílula de vidro" | `base.css:1` e `DESIGN_SYSTEM.md`: sem vidro nem gradiente, Geist (`fonts/Geist-Variable.woff2`), raios 6/10/14/20, título 28px peso 500, `--malha: none` | reescrever a seção a partir do `DESIGN_SYSTEM.md`; é o maior desvio |
| "sem `apple-touch-icon`: o repositório não tem PNG" (linha ~270) | `assets/apple-touch-icon.png` existe e `index.html` o usa | corrigir |
| "Cartões de projeto: miniatura pastel com chip e etiqueta" | `projetos.js:13` monta cartão plano; `.miniatura/.etiqueta` mortos | corrigir |
| Linha 28: `App.CONFIG = { supabaseUrl, supabaseAnonKey, googleClientId }` | `config.js` e `conta.js:84` usam também `entrarComGoogle` | acrescentar |
| Linha 121: evento `item:excluido` | emitido, sem ouvintes | decidir (2.2) |
| Linha 122: `App.u = { esc, iso, hoje, dias, rotuloData, brl, faixa, cv, id, agora, icone }` | `App.u` tem ~45 membros (`T`, `pl`, `norm`, `fmtData`, `lerData`, `maskData`, `pastel`, `tem`, `hex`, `locale`...); parte documentada 30 linhas abaixo | juntar numa lista só |
| Linha 138: `App.aparencia = { aplicar, avisos, chaves, meta }` "mantidos só por compatibilidade com app.js" | objeto morto (2.1) | remover do código e da doc |
| Linha 101: `aplicarAparencia` apaga `apCor/...` | também `core.js:607` apaga | documentar o ponto único após refatorar |
| Armazenamento (linhas 175-191): `:sync`, chaves por usuário | `sync.js:50` grava também `<chave>:vault-visto`, não documentada; `organizador-cores-recentes` e `allnotes-fotos` aparecem fora da tabela | acrescentar à tabela |
| Linha 12: `i18n.js` traz o dicionário de core, sheets, lista... | cada módulo tem o seu bloco; `i18n.js` traz o geral | ajustar frase |
| Linha 43: "Na fase 0 os arquivos da fase 1 existem como stub ... Em breve" | não há stubs; só `em-breve` como erro de rota | remover frase |
| Tabela "Arquivos e donos" | faltam `css/busca.css`, `css/legal.css`, `404.html`, `docs/`, `scripts/publicar.sh`, `_headers`, `dist/` | acrescentar |
| `iniciar.bat` e `dados.local.js` fora do git | `iniciar.bat` não está no `.gitignore` e também não está versionado (aparece solto); README manda executá-lo | decidir: versionar ou ignorar |

---

## 5. Violações das regras do projeto

| Regra | Contagem | Onde | Classe |
| --- | --- | --- | --- |
| Sem comentários no código | JS: ~480 linhas só de `//`, ~260 `//` ao fim da linha, ~40 blocos `/* */` (inclusive nos `catch`). `core.js` 179+7, `inicio.js` 82+3, `sync.js` 54+5, `vault.js` 52+3, `conta.js` 47+10, `sheets.js` 42+2, `kanban.js` 39+6, `gcal.js` 34+5. CSS: 52 comentários (`base.css` 27, `inicio.css` 15, `ajustes.css` 4, `menu.css` 4, `markdown.css` 3, etc.). HTML: 1 (`index.html`, linha do `conta.js`). Cabeçalho `/* ... */` em quase todo arquivo (`tema-inicial.js:1-2`, `config.js:1-2`). A regra permite só exceção mínima sobre algo de fora do código (ex.: `tema-inicial.js:8` sobre frame-ancestors do host) | SEGURO REMOVER (a maioria); mover o "porquê" que importa para `CONTRATO.md`, que já repete grande parte. Risco baixo mas o diff é enorme: fazer por arquivo, com teste de carga |
| Emoji | nenhum na interface nem no código. Um `☰` em `CONTRATO.md:254` (seção velha) e `\p{Emoji_Component}` em `core.js:291` (regex de validação, legítimo) | SEGURO REMOVER o `☰` | Baixo |
| Texto fixo sem `App.t()` | `index.html`: `Buscar`, `Cancelar`, `Nova tarefa`, `Janelas`, `AllNotes` (reescritos por `app.js:214-226 textosFixos`); `404.html` e as duas páginas legais só em português; `conta.js:272,509` guardam texto PT em `sessionStorage` e traduzem só ao ler (REVISAR); `sheets.js:450-454` `placeholder="R$ 0"` | REVISAR (HTML estático é aceitável se `textosFixos` cobre) | Baixo |
| Cor, raio, espaço fora de tokens | ver 1.6: ~60 `font-size` em px, ~35 `border-radius` em px, hex só em `base.css` (tokens), `legal.css`, `404.html` | REFATORAR | Baixo |
| `style=` com valor fixo | só `projetos.js:115 flex:none`; os demais são valores dinâmicos de dado | SEGURO REMOVER | Baixo |
| `console.log` | nenhum. Há `console.error/warn` legítimos (`app.js:246`, `conta.js:189,224,281,313`, `core.js:724,863,1551`, `gcal.js:256`, `sync.js:108,306,349`) | ok | n/a |
| Script inline | nenhum | ok | n/a |
| Chave secreta | `config.js` traz só a URL e a chave `sb_publishable_...` (pública, permitida). URL do Supabase copiada em `index.html` (CSP), `CONTRATO.md`, `SEGURANCA.md`, `config.js` | link escondido: trocar de projeto exige 4 edições. REVISAR | Baixo |

---

## 6. Arquivos sobrando e documentação velha

| Arquivo | Situação | Classe | Risco |
| --- | --- | --- | --- |
| `assets/icon.svg` | idêntico a `favicon.svg` (`diff` sem diferença) e sem referência | SEGURO REMOVER | Baixo |
| `assets/icon-maskable.svg` | nenhuma referência (manifest usa o PNG `icon-maskable-512.png`) | REVISAR (pode ser a fonte do PNG; se for, mover para `docs/` ou manter) | Baixo |
| `docs/*.png` (7 imagens, ~430 KB) | usadas pelo `README.md` | manter; confirmar se refletem o visual atual | n/a |
| `docs/auditoria/*.md` (4 arquivos) | relatórios históricos de design ("Antes/Depois"); nenhum link de `README`/`AGENTS` | REVISAR (arquivar ou apagar após aprovação) | Baixo |
| `.wrangler/` | aparece como `??` no `git status`; falta no `.gitignore` | SEGURO adicionar ao `.gitignore` | Baixo |
| `dist/` | ignorado, gerado por `scripts/publicar.sh`; ok | manter | n/a |
| `scripts/publicar.sh` | copia `404.html`... mas não `LICENSE`; `cp ... dados.exemplo.js`: com conta nunca é carregado | REVISAR | Baixo |
| `supabase/migracao-2026-11-06.sql` | pontual, citada em `SEGURANCA.md:44` | manter por ora | n/a |
| `dados.exemplo.js` vs `dados.local.js` | exemplo tem 43 linhas e 3 globais (`CATEGORIAS`, `TAREFAS_INICIAIS`, `PROJETOS_INICIAIS`); local tem 97, mesmos três globais. Mesma forma, sem divergência de contrato. Comentário no topo do exemplo diz "formato global v2" enquanto o estado é v3 (`deV2` converte) | REVISAR (texto do cabeçalho; e comentário a remover) | Baixo |
| `README.md` | "Mapa das pastas" não lista `assets/`, `docs/`, `fonts/`, `scripts/`, `css/legal.css`; diz que `dados.exemplo.js` entra "na primeira abertura" (correto só sem conta); estado do projeto cita data/hosting que pode envelhecer | REVISAR | Baixo |
| `AGENTS.md` | aponta `docs/PRD.md`, `DESIGN_SYSTEM.md`, `SEGURANCA.md`; ok | manter | n/a |
| `LEGAL-PENDENCIAS.md`, `docs/EMAILS.md` (modificado, não commitado), `docs/CONVITES.md` | fora do escopo de código; conferir se ainda valem | REVISAR | Baixo |

---

## 7. Tamanho e complexidade (funções acima de ~80 linhas, aninhamento)

Medida por script (início/fim por indentação; confirmar na leitura). Acima de 80: `ajustes.js:396 render` (192), `kanban.js:354 iniciarArraste` (181), `kanban.js:539 iniciarArrasteColuna` (152), `projetos.js:67 detalhe` (102), `kanban.js:231 desenhar` (91), `sheets.js:466 aoMontar` (89), `importar.js:246 abrir` (86), `lista.js:153 desenhar` (85). Entre 60 e 80: `sheets.js:218 abrirPop` (78), `ajustes.js:322 desenharAjustes` (71), `inicio.js:755 iniciarGesto` (70), `lista.js:280 iniciarArraste` (69), `inicio.js:828 arrastarCel` (68). `vault.js` não tem função acima de 44. `core.js` não tem função grande, mas é o arquivo maior (1585 linhas) com objetos literais longos: `App.u` (170 linhas, 89-259), `App.registros` (866-1019), `App.itens` (1027-1149), `App.categorias` (1276-1391).

| Alvo | Sugestão que mantém o comportamento | Classe | Risco |
| --- | --- | --- | --- |
| `core.js:285-492` (validação) | extrair para `js/validacao.js` carregado antes de `core.js`, expondo só `App.validar` usada por `App.registros.validar`, `limparEstado` e `normalizar`; levar `COR_OK`, `ID_OK`, `DATA_OK`, `linkSeguro`, `limparVault*`, `travasLimpas`, `agendaOk`, `gcalIdOk` | REFATORAR | Médio (ordem de carga; cobrir com os 93 testes e `teste-rls.sql`) |
| `core.js:89-259` (`App.u`) | dividir em `js/util.js` (texto, data, hora, dinheiro, cor, ícone) e deixar em `core.js` só o que depende do estado (`nomeJanela`, `nomeColuna`) | REFATORAR | Médio |
| `core.js:495-635` | `normalizar` mistura prefs, janelas, categorias, itens, projetos: separar em `normalizarPrefs`, `normalizarJanelas` mantendo a mesma ordem de chamada (a ordem é parte do contrato: janelas antes de itens) | REFATORAR | Médio |
| `kanban.js` `iniciarArraste` e `iniciarArrasteColuna` | extrair `criarArraste({ alvo, eixo, aoSoltar })` com limiar, captura, rAF, toque longo e cancelamento; as duas funções passam só o que muda (cartão: vertical e horizontal; coluna: horizontal) | REFATORAR | Alto (gesto; testar mouse, toque e teclado) |
| `ajustes.js` `render` | uma função por painel (`painelConta`, `painelAparencia`, `painelCategorias`, `painelDados`...) já existe parcialmente via `painel(id, fn)`; mover os tratadores de clique para `tratarClique(a, el)` por tabela `{ acao: fn }` | REFATORAR | Médio |
| `projetos.js` `detalhe` | separar `htmlDetalhe(p)` e `ligarDetalhe(raiz, p)`; manter o guarda de texto digitado | REFATORAR | Médio |
| `sheets.js` `aoMontar` | separar ligação de data, de subtarefas, de "Onde" e de lembrete em funções | REFATORAR | Médio |
| `kanban.js`/`lista.js` `desenhar` | quebrar em `htmlCabecalho`, `htmlCorpo`, `restaurarEstado` (foco) | REFATORAR | Baixo a médio |
| `inicio.js`, `vault.js` | sem função acima de 80; `inicio.js` 1047 linhas e `vault.js` 714 aceitáveis; só dividir se mexer | manter | n/a |

---

## Observações finais

- Falsos positivos do detector, descartados: `.md-h1..3`, `.ini-redim-*`, `.pilula`, `.check`, `.tarefa`, `.lista-cat`, `.cartao-projeto`, `.ghead` (todos têm uso real).
- Não verificado: uso por testes externos de Playwright de `_inatividadeTeste` e de membros de `App.fotos/gcal/importador`; uso das chaves `v1`/`v2` em navegadores reais; renderização após remover regras CSS (exige teste visual em 390 px e 1440 px).
- Ordem sugerida: (1) remover o morto provado (tokens, classes, `App.aparencia`, aliases, chaves i18n duplicadas, `assets/icon.svg`); (2) corrigir `CONTRATO.md`; (3) comentários por arquivo; (4) helpers de foco, dinheiro, data e `movel`; (5) refatorações de arraste, menus e `core.js`.
