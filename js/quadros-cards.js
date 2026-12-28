(function () {
  'use strict';
  const { esc, icone, T, norm, pl } = App.u;

  Object.assign(App.I18N.en, {
    'Texto': 'Text', 'Card de texto vazio': 'Empty text card', 'Link sem endereço': 'Link without an address',
    'Está na Lixeira.': 'It is in the Trash.', 'Foi apagado para sempre.': 'It was deleted forever.',
    'O módulo {nome} está desligado.': 'The {nome} module is off.', 'Ligar em Ajustes': 'Turn on in Settings',
    'Nota removida': 'Removed note', 'Grupo': 'Group',
    'Escolher nota': 'Choose a note', 'Escolher tarefa': 'Choose a task', 'Escolher projeto': 'Choose a project',
    'Buscar ou escrever o título': 'Search or type the title', 'Criar nota “{nome}”': 'Create note “{nome}”', 'Criar tarefa “{nome}”': 'Create task “{nome}”', 'Criar projeto “{nome}”': 'Create project “{nome}”',
    'Escreva um título para criar, ou escolha abaixo.': 'Type a title to create one, or choose below.',
    'Nada com esse nome ainda.': 'Nothing with that name yet.', 'Já está no quadro': 'Already on the board',
    'Novo link': 'New link', 'Endereço': 'Address', 'Nome do link': 'Link name',
    'Use um endereço da web, como exemplo.com.': 'Use a web address, such as example.com.'
  });

  const TIPOS = {
    nota: { icone: 'doc', nome: 'Nota', titulo: 'Escolher nota', criar: 'Criar nota “{nome}”', w: 260, h: 160 },
    item: { icone: 'tarefas', nome: 'Tarefa', titulo: 'Escolher tarefa', criar: 'Criar tarefa “{nome}”', w: 240, h: 88 },
    projeto: { icone: 'projetos', nome: 'Projeto', titulo: 'Escolher projeto', criar: 'Criar projeto “{nome}”', w: 240, h: 112 },
    texto: { icone: 'texto', nome: 'Texto', w: 240, h: 64 },
    link: { icone: 'ext', nome: 'Link', w: 240, h: 96 },
    grupo: { icone: 'quadros', nome: 'Grupo', w: 480, h: 320 }
  };
  const LIGADOS = ['nota', 'item', 'projeto'];
  const LISTAS = { nota: 'notas', item: 'itens', projeto: 'projetos' };
  const GRUPO = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><rect x="5.5" y="6.5" width="4.5" height="3.5" rx="1"/><rect x="10" y="11" width="4.5" height="3" rx="1"/></svg>';
  const NOTA_PREVIA = 700, POR_VEZ = 40;

  function indice(cards) {
    const idx = {};
    for (const [t, lista] of Object.entries(LISTAS)) {
      const refs = new Set(cards.filter(c => c.t === t).map(c => c.ref));
      idx[t] = new Map(refs.size ? App.estado[lista].filter(x => refs.has(x.id)).map(x => [x.id, x]) : []);
    }
    return idx;
  }
  const alvoDireto = c => (Object.hasOwn(LISTAS, c.t) ? alvo(c, { [c.t]: new Map(App.estado[LISTAS[c.t]].filter(x => x.id === c.ref).map(x => [x.id, x])) }) : null);

  function alvo(c, idx) {
    if (!Object.hasOwn(LISTAS, c.t)) return null;
    const achado = idx[c.t].get(c.ref), x = achado && !(c.t === 'item' && App.u.ehGasto(achado)) && !achado.modelo ? achado : null;
    const comp = c.t === 'item' && !!x && App.u.ehCompromisso(x);
    const modulo = c.t === 'nota' ? ['notas', 'Notas'] : c.t === 'projeto' ? ['projetos', 'Projetos'] : comp ? ['calendario', 'Calendário'] : null;
    const situacao = modulo && !App.modulos.ligado(modulo[0]) ? 'desligado' : !x ? 'sumiu' : x.excluidoEm ? 'lixeira' : 'vivo';
    return { x, situacao, comp, modulo: modulo && modulo[1], tipo: App.t(comp ? 'Compromisso' : TIPOS[c.t].nome), icone: comp ? 'cal' : TIPOS[c.t].icone,
      nome: situacao === 'desligado' || !x ? '' : c.t === 'projeto' ? x.nome || App.t('Sem nome') : x.titulo || App.t('Sem título') };
  }

  const dominio = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (err) { return ''; } };
  const primeiraLinha = txt => txt.split('\n').map(l => l.replace(/^\s*(?:#{1,6}\s+|>\s?|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)/, '').replace(/\*\*|__|`/g, '').trim()).find(Boolean) || '';
  function nome(c, a) {
    if (c.t === 'texto') return App.u.curto(primeiraLinha(c.texto), 60) || App.t('Card de texto vazio');
    if (c.t === 'link') return App.u.curto(c.texto || dominio(c.url), 60) || App.t('Link sem endereço');
    if (!a) return c.texto || App.t(TIPOS[c.t].nome);
    return a.nome || (a.situacao === 'desligado' ? a.tipo : App.t(c.t === 'nota' ? 'Nota removida' : c.t === 'projeto' ? 'Projeto removido' : 'Tarefa removida'));
  }
  const aviso = a => (a.situacao === 'lixeira' ? App.t('Está na Lixeira.') : a.situacao === 'sumiu' ? App.t('Foi apagado para sempre.') : App.t('O módulo {nome} está desligado.', { nome: App.t(a.modulo) }));
  const rotulo = (c, a) => [a ? a.tipo : App.t(TIPOS[c.t].nome), c.t === 'grupo' ? c.texto : nome(c, a), a && a.situacao !== 'vivo' ? aviso(a) : a && a.x.feito ? App.t('concluída') : ''].filter(Boolean).join(': ');

  const topo = (ic, tipo, titulo) => `<div class="qd-topo"><span class="qd-ic" aria-hidden="true">${icone(ic)}</span><span class="qd-tipo">${esc(tipo)}</span></div><p class="qd-tit">${esc(titulo)}</p>`;
  function corpoDoItem(x, comp) {
    const quando = App.u.rotuloQuando(x);
    return `<div class="qd-item${x.feito ? ' feito' : ''}">${comp ? `<span class="qd-ic" aria-hidden="true">${icone('cal')}</span>` : `<span class="qd-visto" aria-hidden="true">${x.feito ? App.u.CHECK : ''}</span>`}
      <div><p class="qd-tit">${esc(x.titulo || App.t('Sem título'))}</p><p class="qd-meta">${[T(comp ? 'Compromisso' : 'Tarefa'), quando && `<span class="${App.u.classeQuando(x) === 'atrasada' && !comp ? 'qd-atrasada' : ''}">${esc(quando)}</span>`, x.feito && T('concluída')].filter(Boolean).join(' · ')}</p></div></div>`;
  }
  function corpoDoProjeto(p) {
    const j = App.janela('projetos'), col = j && j.colunas.find(k => k.id === p.coluna), pr = App.projetos.progresso(p);
    return `${topo('projetos', [App.t('Projeto'), col && App.u.nomeColuna(j, col)].filter(Boolean).join(' · '), p.nome || App.t('Sem nome'))}
      ${pr.total ? `<div class="qd-prog"><span class="barra" aria-hidden="true"><b style="width:${pr.pct}%"></b></span><span>${pr.feitas}/${pr.total}</span></div>` : `<p class="qd-meta">${T('Sem etapas')}</p>`}`;
  }
  function html(c, a, travado) {
    if (c.t === 'texto') return `<div class="qd-md md">${c.texto.trim() ? App.md.html(c.texto, { videos: false }) : `<p class="qd-meta">${T('Card de texto vazio')}</p>`}</div>`;
    if (c.t === 'link') return `${topo('ext', App.t('Link'), nome(c))}${c.url ? `<a class="qd-url" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer nofollow" tabindex="-1">${esc(c.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : ''}`;
    if (!a) return `<p class="qd-grupo-nome"><span class="qd-ic" aria-hidden="true">${GRUPO}</span><span class="qd-tipo">${esc(c.texto || App.t('Grupo'))}</span></p>`;
    if (a.situacao !== 'vivo') {
      return `${topo(a.icone, a.tipo, nome(c, a))}<p class="qd-meta">${esc(aviso(a))}</p>
        ${a.situacao === 'lixeira' && !travado ? `<button type="button" class="botao qd-mini" data-qd="restaurar" tabindex="-1">${T('Restaurar')}</button>` : ''}
        ${a.situacao === 'desligado' ? `<a class="qd-url" href="#/ajustes?secao=modulos" tabindex="-1">${T('Ligar em Ajustes')}</a>` : ''}`;
    }
    if (c.t === 'nota') return `${topo('doc', App.t('Nota'), a.nome)}${a.x.texto.trim() ? `<div class="qd-md md">${App.md.html(a.x.texto.slice(0, NOTA_PREVIA), { videos: false })}</div>` : ''}`;
    return c.t === 'projeto' ? corpoDoProjeto(a.x) : corpoDoItem(a.x, a.comp);
  }

  function abrir(c) {
    if (c.t === 'link') { if (c.url) window.open(c.url, '_blank', 'noopener,noreferrer'); return !!c.url; }
    const a = alvoDireto(c);
    if (!a || a.situacao !== 'vivo') return false;
    if (c.t === 'nota') App.ir(App.u.rotaNota(a.x.id));
    else if (c.t === 'projeto') App.detalheProjeto(a.x);
    else App.abrirItem(a.x);
    return true;
  }
  function restaurar(c) {
    const a = alvoDireto(c);
    if (!a || a.situacao !== 'lixeira') return '';
    ({ nota: App.notas, item: App.itens, projeto: App.projetos })[c.t].restaurar(c.ref);
    return App.t(c.t === 'nota' ? 'Nota restaurada' : c.t === 'projeto' ? 'Projeto restaurado' : a.comp ? 'Compromisso restaurado' : 'Item restaurado');
  }

  const recentes = lista => lista.slice().sort((a, b) => Number(!!a.feito) - Number(!!b.feito) || App.u.ms(b.atualizadoEm) - App.u.ms(a.atualizadoEm));
  function opcoes(t) {
    if (t === 'nota') return App.notas.ativas().map(n => { const p = App.notas.pastaDe(n); return { id: n.id, icone: 'doc', nome: n.titulo || App.t('Sem título'), sub: p ? p.nome : '' }; });
    if (t === 'projeto') { const j = App.janela('projetos'); return recentes(App.ativos(App.estado.projetos)).map(p => { const col = j.colunas.find(k => k.id === p.coluna); return { id: p.id, icone: 'projetos', nome: p.nome || App.t('Sem nome'), sub: col ? App.u.nomeColuna(j, col) : '' }; }); }
    return recentes([...App.itens.tarefas(), ...(App.modulos.ligado('calendario') ? App.itens.compromissos() : [])]).map(x => ({ id: x.id, icone: App.u.ehCompromisso(x) ? 'cal' : 'tarefas', nome: x.titulo || App.t('Sem título'),
      sub: [App.u.ehCompromisso(x) && App.t('Compromisso'), x.feito && App.t('concluída'), App.u.rotuloQuando(x)].filter(Boolean).join(' · ') }));
  }
  function criarAlvo(t, titulo) {
    if (t === 'nota') return App.notas.criar({ titulo }).id;
    if (t === 'projeto') return App.projetos.criar({ nome: titulo }).id;
    return App.itens.criar({ titulo: titulo.slice(0, 200), janelaId: 'tarefas' }).id;
  }
  function escolher(t, jaTem, pronto) {
    const todas = opcoes(t).map(o => ({ ...o, busca: norm(`${o.nome} ${o.sub}`) }));
    App.folha({
      titulo: App.t(TIPOS[t].titulo), salvar: null, classe: 'folha-edicao lg-folha qd-folha', sujo: () => false,
      html: `<div class="lg-busca"><span aria-hidden="true">${icone('search')}</span><input type="text" data-qd-busca enterkeyhint="done" maxlength="200" autocomplete="off" placeholder="${T('Buscar ou escrever o título')}" aria-label="${T('Buscar ou escrever o título')}"></div>
        <p class="visually-hidden" role="status" data-qd-conta></p><div data-qd-lista></div>`,
      aoMontar(dlg) {
        const campo = dlg.querySelector('[data-qd-busca]'), lista = dlg.querySelector('[data-qd-lista]'), conta = dlg.querySelector('[data-qd-conta]');
        const linha = (attr, ic, titulo, sub) => `<button type="button" class="qd-op" ${attr}><span class="lg-ic" aria-hidden="true">${icone(ic)}</span><span class="lg-op-txt"><span class="lg-nome">${esc(titulo)}</span>${sub ? `<span class="lg-sub">${esc(sub)}</span>` : ''}</span></button>`;
        const pintar = () => {
          const termo = campo.value.trim(), q = norm(termo), achadas = q ? todas.filter(o => o.busca.includes(q)) : todas;
          lista.innerHTML = `${termo ? `<div class="grupo">${linha('data-qd-criar', 'plus', App.t(TIPOS[t].criar, { nome: App.u.curto(termo, 60) }), '')}</div>` : `<p class="lg-resto">${T('Escreva um título para criar, ou escolha abaixo.')}</p>`}
            ${achadas.length ? `<div class="grupo qd-ops">${achadas.slice(0, POR_VEZ).map(o => linha(`data-qd-id="${esc(o.id)}"`, o.icone, o.nome, [jaTem.has(o.id) && App.t('Já está no quadro'), o.sub].filter(Boolean).join(' · '))).join('')}</div>` : termo ? `<p class="lg-resto">${T('Nada com esse nome ainda.')}</p>` : ''}
            ${achadas.length > POR_VEZ ? `<p class="lg-resto">${T('Mostrando {n} de {total}. Use a busca para achar o resto.', { n: POR_VEZ, total: achadas.length })}</p>` : ''}`;
          conta.textContent = q ? pl(achadas.length, 'resultado', 'resultados') : '';
        };
        const usar = id => { dlg.close(); pronto(id); };
        const criar = () => { const titulo = campo.value.trim(); if (titulo) usar(criarAlvo(t, titulo)); };
        campo.addEventListener('input', pintar);
        campo.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); criar(); } });
        lista.addEventListener('click', ev => {
          const b = ev.target.closest('.qd-op');
          if (!b) return;
          if ('qdCriar' in b.dataset) criar(); else usar(b.dataset.qdId);
        });
        pintar();
        if (!App.u.movel()) campo.focus();
      }
    });
  }

  function lerUrl(txt) {
    const t = txt.trim();
    return t ? App.u.urlWeb(/^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : 'https://' + t) : '';
  }
  function pedirLink(c, pronto) {
    App.folha({
      titulo: App.t(c ? 'Editar link' : 'Novo link'), salvar: App.t(c ? 'Salvar' : 'Adicionar'), classe: 'folha-edicao',
      html: `<div class="grupo"><label class="campo"><span>${T('Endereço')}</span><input type="text" name="url" inputmode="url" autocapitalize="off" spellcheck="false" autocomplete="off" maxlength="${App.u.QUADRO.URL_MAX}" value="${esc(c ? c.url : '')}"></label>
        <label class="campo"><span>${T('Nome do link')}</span><input type="text" name="nome" maxlength="200" autocomplete="off" value="${esc(c ? c.texto : '')}"></label></div>`,
      aoMontar(dlg, f) {
        const validar = () => f.elements.url.setCustomValidity(lerUrl(f.elements.url.value) ? '' : App.t('Use um endereço da web, como exemplo.com.'));
        f.elements.url.addEventListener('input', validar);
        validar();
        if (!App.u.movel()) f.elements.url.focus();
      },
      aoSalvar(f) { pronto({ url: lerUrl(f.elements.url.value), texto: f.elements.nome.value.trim() }); }
    });
  }
  function pedirTexto({ titulo, rotulo: rot, valor, max, exige, salvar, pronto }) {
    App.folha({
      titulo, salvar, classe: 'folha-edicao',
      html: `<div class="grupo"><label class="campo"><span>${esc(rot)}</span><input type="text" name="valor" maxlength="${max}" autocomplete="off" value="${esc(valor)}"></label></div>`,
      aoMontar(dlg, f) {
        const campo = f.elements.valor;
        const validar = () => campo.setCustomValidity(!exige || campo.value.trim() ? '' : App.t('Escreva um nome.'));
        campo.addEventListener('input', validar);
        validar();
        if (!App.u.movel()) { campo.focus(); campo.select(); }
      },
      aoSalvar(f) { pronto(f.elements.valor.value.trim()); }
    });
  }

  App.quadrosCards = { TIPOS, LIGADOS, GRUPO, primeiraLinha, indice, alvo, nome, rotulo, html, abrir, restaurar, escolher, pedirLink, pedirTexto };
})();
