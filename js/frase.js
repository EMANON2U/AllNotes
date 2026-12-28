(function () {
  'use strict';

  const INI = '(?<![\\p{L}\\p{N}/:])', FIM = '(?![\\p{L}\\p{N}/:])';
  const re = fonte => new RegExp(INI + fonte + FIM, 'iu');
  const SEMANA = ['domingo|sunday', 'segunda|monday', 'ter[çc]a|tuesday', 'quarta|wednesday', 'quinta|thursday', 'sexta|friday', 's[áa]bado|saturday'];
  const ANTES_SEMANA = '(?:(?:na|no|nesta|neste|pr[óo]xim[ao]|on|next)\\s+)';
  const FIM_FRASE = '(?=\\s*(?:$|[,.;!?]|(?:[àa]s\\s+|at\\s+)?\\d))';

  const NOME = '(?<!(?<![\\p{L}])(?:de|da|do)\\s+)';
  const DURACAO = '(?<!(?<![\\p{L}])(?:de|por|durante|em|cada)\\s+)';
  const PERIODO = '(?:\\s+(?:da|de)\\s+(manh[ãa]|tarde|noite|madrugada))?';
  const RELATIVAS = [[re('depois de amanh[ãa]'), 2], [re(NOME + '(?:amanh[ãa]|tomorrow)'), 1], [re(NOME + '(?:hoje|today)'), 0]];
  const DIA_MES = re('((?:no|em|para|pra|on)\\s+(?:o\\s+)?(?:dia\\s+)?|dia\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?');
  const DIA_SO = re('(?:(?:no|em|para)\\s+)?dia\\s+(\\d{1,2})');
  const NUMERADO = '(?:dia|sala|quarto|mesa|loja|andar|apto|bloco|turma|fase|etapa|cap[íi]tulo|n[ºo°]\\.?|n[úu]mero|room|table|gate)\\s+';
  const HORA_SO = '(?:[01]?\\d|2[0-4])', ATE_HORA = '\\s*(?:-|–|às|as|até|ate|to)\\s*\\d{1,2}\\s*(?:h|:\\d{2})';
  const VARIOS = [/(?<![\p{L}])(?:tod[oa]s?|cada|every)(?![\p{L}])/iu,
    new RegExp(`(?<![\\p{L}\\d/:.])${HORA_SO}\\s*(?:h\\d{2}|:\\d{2}\\s*(?:hs?)?|hs?)${ATE_HORA}`, 'iu'),
    new RegExp(`(?<![\\p{L}\\d/:.]|(?<!\\p{L})${NUMERADO})${HORA_SO}${ATE_HORA}`, 'iu'),
    /(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo|monday|friday)(?:-feira)?\s+(?:a|à|até|ate|to)\s+(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo|sunday|saturday)/iu];

  const comPeriodo = (h, p) => (p && /tarde|noite/i.test(p) && h < 12 ? h + 12 : h);
  const solta = (marcada, h) => !!marcada || h >= 6;
  const HORAS = [
    [re('(?:(?:[àa]s|at)\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*([ap])\\.?m\\.?'), m => [Number(m[1]) % 12 + (/p/i.test(m[3]) ? 12 : 0), Number(m[2] || 0), Number(m[1]) <= 12]],
    [re(DURACAO + '((?:[àa]s|at)\\s+)?(\\d{1,2})[:h](\\d{2})\\s*(?:h|min)?' + PERIODO), m => { const h = comPeriodo(Number(m[2]), m[4]); return [h, Number(m[3]), solta(m[1] || m[4], h)]; }],
    [re(DURACAO + '((?:[àa]s|at)\\s+)?(\\d{1,2})\\s*(h|hs|horas)' + PERIODO), m => { const h = comPeriodo(Number(m[2]), m[4]); return [h, 0, m[3].toLowerCase() === 'horas' ? !!(m[1] || m[4]) : solta(m[1] || m[4], h)]; }],
    [re('[àa]s\\s+(\\d{1,2})' + PERIODO), m => [comPeriodo(Number(m[1]), m[2]), 0, true]],
    [re('at\\s+(\\d{1,2})(?=\\s*$)'), m => [Number(m[1]), 0, true]],
    [re('(?:ao\\s+)?meio[- ]dia(?:\\s+e\\s+meia)?'), m => [12, /meia/i.test(m[0]) ? 30 : 0, true]]
  ];

  const dataReal = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d ? App.u.iso(x) : null; };
  const semTrecho = (texto, m) => `${texto.slice(0, m.index)} ${texto.slice(m.index + m[0].length)}`;

  function acharData(texto, hoje, ordem) {
    for (const [r, n] of RELATIVAS) { const m = r.exec(texto); if (m) return { data: App.u.somarDias(hoje, n), texto: semTrecho(texto, m) }; }
    const [ha, hm, hd] = hoje.split('-').map(Number);
    const dm = DIA_MES.exec(texto);
    if (dm && (dm[1] || dm[4] || (dm[2].length === 2 && dm[3].length === 2))) {
      const [d, mes] = ordem === 'mdy' ? [Number(dm[3]), Number(dm[2])] : [Number(dm[2]), Number(dm[3])];
      let data = dm[4] ? dataReal(Number(dm[4]), mes, d) : null;
      for (let a = ha; !dm[4] && !data && a <= ha + 8; a++) { const x = dataReal(a, mes, d); if (x && x >= hoje) data = x; }
      if (data) return { data, texto: semTrecho(texto, dm) };
    }
    const so = DIA_SO.exec(texto);
    if (so) for (let k = 0; k < 12; k++) {
      const base = new Date(ha, hm - 1 + k, 1), data = dataReal(base.getFullYear(), base.getMonth() + 1, Number(so[1]));
      if (data && data >= hoje) return { data, texto: semTrecho(texto, so) };
    }
    const semana = new Date(ha, hm - 1, hd).getDay();
    for (let i = 0; i < 7; i++) {
      const nome = `(?:${SEMANA[i]})`, feira = '(?:\\s*-?\\s*feira)', depois = '(?:\\s+que\\s+vem)';
      const formas = [`${ANTES_SEMANA}${nome}${feira}?${depois}?`, `${NOME}${nome}${feira}${depois}?`, `${NOME}${nome}${depois}`,
        `${NOME}${nome}${i === 0 || i === 6 ? '' : FIM_FRASE}`];
      for (const f of formas) {
        const m = re(f).exec(texto);
        if (m) return { data: App.u.somarDias(hoje, (i - semana + 7) % 7 || 7), texto: semTrecho(texto, m) };
      }
    }
    return { data: null, texto };
  }

  function acharHora(texto) {
    for (const [r, ler] of HORAS) {
      const m = r.exec(texto);
      if (!m) continue;
      const [h, min, vale] = ler(m);
      if (vale && h < 24 && min < 60) return { hora: `${App.u.pad(h)}:${App.u.pad(min)}`, texto: semTrecho(texto, m) };
    }
    return { hora: null, texto };
  }

  function ler(texto, hoje, ordem) {
    const limpo = String(texto ?? '').normalize('NFC').trim();
    if (VARIOS.some(r => r.test(limpo))) return null;
    const d = acharData(limpo, hoje, ordem);
    const h = acharHora(d.texto);
    if (!d.data && !h.hora) return null;
    const titulo = h.texto.replace(/[(\[]\s*[)\]]/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,.;!?])/g, '$1')
      .replace(/(?:\s+(?:[àa]s|at|na|no|em|para|pra|dia|on))+\s*$/iu, '')
      .replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, '').trim();
    if (!titulo) return null;
    return { titulo: titulo.charAt(0).toLocaleUpperCase('pt-BR') + titulo.slice(1), data: d.data, hora: h.hora };
  }

  App.frase = { ler };
})();
