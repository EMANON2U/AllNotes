/* Monta rail, navbar, busca e Ajustes; inicia o roteador. Carrega por último. */
(function () {
  'use strict';
  const { esc, icone, hoje } = App.u;

  // ---------- Rail ----------
  const rail = document.getElementById('rail');
  let assinatura = '';

  function destinoJanela(j) {
    return j.visao === 'kanban' ? `#/janela/${j.id}/kanban` : `#/janela/${j.id}`;
  }
  function itemRail(href, nome, ico, ativo) {
    return `<a href="${href}" data-tip="${esc(nome)}" aria-label="${esc(nome)}"${ativo ? ' aria-current="page"' : ''}>${icone(ico)}</a>`;
  }
  function montarRail() {
    const r = App.rota || { visao: '', params: {} };
    const janelas = App.janelas();
    const sig = JSON.stringify([janelas.map(j => [j.id, j.nome, j.icone, j.visao]), r.hash]);
    if (sig === assinatura) return;
    assinatura = sig;
    const ativa = r.params && r.params.janelaId;
    const foco = document.activeElement && rail.contains(document.activeElement) ? document.activeElement.getAttribute('data-tip') : null;
    rail.innerHTML = `
      <div class="marca" aria-hidden="true">${icone('check')}</div>
      <div class="rail-grupo">
        ${itemRail('#/inicio', 'Início', 'inicio', r.visao === 'inicio')}
        ${janelas.map(j => itemRail(destinoJanela(j), j.nome, j.icone, ativa === j.id)).join('')}
        <button type="button" data-tip="Nova janela" aria-label="Nova janela" data-nova>${icone('plus')}</button>
      </div>
      <div class="rail-grupo rodape">
        ${itemRail('#/gastos', 'Gastos', 'gastos', r.visao === 'gastos')}
        ${itemRail('#/lixeira', 'Lixeira', 'lixeira', r.visao === 'lixeira')}
        ${itemRail('#/ajustes', 'Ajustes', 'ajustes', r.visao === 'ajustes')}
      </div>`;
    if (foco) { const alvo = [...rail.querySelectorAll('[data-tip]')].find(x => x.getAttribute('data-tip') === foco); if (alvo) alvo.focus(); }
  }
  rail.addEventListener('click', e => { if (e.target.closest('[data-nova]')) App.abrirJanela(null); });
  App.on('mudou', montarRail);
  App.on('rota', montarRail);

  // ---------- Navbar ----------
  const busca = document.getElementById('busca');
  busca.addEventListener('input', () => { App.busca = busca.value.trim(); App.emit('mudou'); });
  document.getElementById('btnNovo').addEventListener('click', () => {
    const r = App.rota;
    const j = r && r.params && r.params.janela;
    if (j && j.tipo === 'projetos') return App.abrirProjeto(null);
    App.abrirItem(null, { janelaId: j ? j.id : 'tarefas' });
  });
  document.getElementById('icoBusca').innerHTML = icone('search');
  document.getElementById('icoNovo').innerHTML = icone('plus');
  document.getElementById('logo').innerHTML = icone('check');

  // ---------- Ajustes ----------
  let confirmando = false;
  function desenharAjustes(el) {
    const e = App.estado;
    el.innerHTML = `
      <div class="cabeca"><div class="cabeca-txt"><h1 class="titulo-pagina">Ajustes</h1>
        <p class="subtitulo">${App.u.pl(App.ativos(e.itens).length, 'item', 'itens')} · ${App.u.pl(App.ativos(e.projetos).length, 'projeto', 'projetos')} · ${App.u.pl(App.janelas().length, 'janela', 'janelas')}</p></div></div>
      <div class="ajustes">
        <section class="cartao">
          <h2>Dados</h2>
          <p class="subtitulo">Tudo fica salvo neste navegador. Exporte um arquivo para guardar ou levar para outro lugar.</p>
          <div class="ajustes-acoes">
            <button type="button" class="botao" data-aj="exportar">Exportar</button>
            <button type="button" class="botao" data-aj="importar">Importar</button>
            ${confirmando
              ? '<span class="confirma">Voltar aos dados de exemplo? <button type="button" class="botao perigo" data-aj="sim">Restaurar</button><button type="button" class="botao" data-aj="nao">Cancelar</button></span>'
              : '<button type="button" class="botao perigo" data-aj="restaurar">Restaurar exemplo</button>'}
            <input type="file" accept="application/json,.json" hidden data-aj-arquivo>
          </div>
          <p class="aviso" role="status" data-aj-msg></p>
        </section>
      </div>`;
  }
  App.registrarVisao('ajustes', {
    titulo: 'Ajustes',
    render(el) {
      confirmando = false;
      const raiz = document.createElement('div');
      el.append(raiz);
      desenharAjustes(raiz);
      const msg = t => { const m = raiz.querySelector('[data-aj-msg]'); if (m) m.textContent = t; };
      raiz.addEventListener('click', ev => {
        const b = ev.target.closest('[data-aj]');
        if (!b) return;
        const a = b.dataset.aj;
        if (a === 'exportar') {
          const blob = new Blob([JSON.stringify(App.exportar(), null, 2)], { type: 'application/json' });
          const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `organizador-${hoje()}.json` });
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          App.toast('Arquivo exportado');
        } else if (a === 'importar') raiz.querySelector('[data-aj-arquivo]').click();
        else if (a === 'restaurar') { confirmando = true; desenharAjustes(raiz); raiz.querySelector('[data-aj="nao"]').focus(); }
        else if (a === 'nao') { confirmando = false; desenharAjustes(raiz); raiz.querySelector('[data-aj="restaurar"]').focus(); }
        else if (a === 'sim') { confirmando = false; App.restaurarExemplo(); App.toast('Exemplo restaurado'); }
      });
      raiz.addEventListener('change', async ev => {
        if (!ev.target.matches('[data-aj-arquivo]')) return;
        const f = ev.target.files[0];
        if (!f) return;
        try {
          const r = App.importar(JSON.parse(await f.text()));
          if (r.ok) App.toast('Importado');
          else msg(r.erro);
        } catch (err) { msg('Arquivo inválido.'); }
        ev.target.value = '';
      });
    }
  });

  App.iniciarRoteador();
})();
