(function () {
  'use strict';
  const A = App.quadros, PILHA_MAX = 100;
  const VIVO = r => !!r && !r.excluidoEm;
  const FORA = ['id', 'criadoEm', 'atualizadoEm', 'excluidoEm'];
  const pilhas = new Map();

  function aplicar(op, lado) {
    const voltam = [], saem = [], lote = [];
    for (const m of op) {
      const r = A.buscar(m.id);
      if (!r) continue;
      if (!m[lado].vivo) { if (VIVO(r)) saem.push(m.id); continue; }
      if (!VIVO(r)) voltam.push(m.id);
      lote.push({ id: m.id, patch: m[lado].campos });
    }
    if (voltam.length) A.recuperar(voltam);
    if (lote.length) A.atualizarLote(lote);
    if (saem.length) A.remover(saem);
    App.salvarAgora();
  }

  function de(dono, aoMudar) {
    if (!pilhas.has(dono)) pilhas.set(dono, { feitos: [], desfeitos: [] });
    const { feitos, desfeitos } = pilhas.get(dono);
    const copia = () => new Map(App.estado.quadros.filter(r => A.quadroDe(r.id) === dono && r.id !== dono).map(r => [r.id, { ...r }]));
    function acao(fn) {
      const antes = copia(), saida = fn(), depois = copia(), mudancas = [];
      for (const [id, d] of depois) {
        const a = antes.get(id), campos = a ? Object.keys(d).filter(k => !FORA.includes(k) && a[k] !== d[k]) : [];
        if (a && VIVO(a) === VIVO(d) && !campos.length) continue;
        const lado = r => Object.fromEntries(campos.map(k => [k, r[k]]));
        mudancas.push({ id, antes: { vivo: VIVO(a), campos: a ? lado(a) : {} }, depois: { vivo: VIVO(d), campos: lado(d) } });
      }
      if (mudancas.length) {
        feitos.push(mudancas);
        if (feitos.length > PILHA_MAX) feitos.shift();
        desfeitos.length = 0;
        aoMudar();
      }
      return { saida, op: mudancas };
    }
    function passar(origem, destino, lado, op) {
      const i = op ? origem.indexOf(op) : origem.length - 1;
      if (i < 0) return false;
      const [m] = origem.splice(i, 1);
      destino.push(m);
      aplicar(m, lado);
      aoMudar();
      return true;
    }
    return { acao, desfazer: op => passar(feitos, desfeitos, 'antes', op), refazer: () => passar(desfeitos, feitos, 'depois'), temDesfazer: () => feitos.length > 0, temRefazer: () => desfeitos.length > 0 };
  }

  App.quadrosHistorico = { de };
})();
