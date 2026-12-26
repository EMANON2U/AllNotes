(function () {
  'use strict';

  Object.assign(App.I18N.en, {
    'Reproduzir vídeo do {nome}': 'Play {nome} video',
    'Tarefa concluída': 'Task done',
    'Tarefa pendente': 'Task not done',
    'Vídeo do {nome}': '{nome} video'
  });

  const { esc, T } = App.u;

  const A = '\u0001', B = '\u0002';
  const RE_MARCA = new RegExp(`${A}(\\d+)${B}`, 'g');

  const VIDEOS = [
    { prov: 'youtube', re: /^https?:\/\/(?:www\.|m\.)?youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})$/ },
    { prov: 'youtube', re: /^https?:\/\/(?:www\.)?youtu\.be\/([A-Za-z0-9_-]{11})(?:\?si=[A-Za-z0-9_-]{1,32})?$/ },
    { prov: 'youtube', re: /^https?:\/\/(?:www\.|m\.)?youtube\.com\/shorts\/([A-Za-z0-9_-]{11})$/ },
    { prov: 'vimeo', re: /^https?:\/\/(?:www\.)?vimeo\.com\/(\d{1,12})$/ }
  ];
  const NOME_PROV = { youtube: 'YouTube', vimeo: 'Vimeo' };
  const EMBED = {
    youtube: id => `https://www.youtube-nocookie.com/embed/${id}`,
    vimeo: id => `https://player.vimeo.com/video/${id}`
  };
  const ID_OK = { youtube: /^[A-Za-z0-9_-]{11}$/, vimeo: /^\d{1,12}$/ };

  const urlOk = u => /^(?:https?:\/\/|mailto:)[^\s\u0001\u0002]+$/i.test(u);
  const ancora = (u, rotulo) => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${rotulo}</a>`;

  const LINHA_LONGA = 20000;
  function inline(t) {
    if (t.length > LINHA_LONGA) return t;
    const guarda = [];
    const poe = h => { guarda.push(h); return `${A}${guarda.length - 1}${B}`; };
    const basico = s => s
      .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\w])__(?=\S)(.+?)(?<=\S)__(?![\w])/g, '$1<strong>$2</strong>')
      .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, '<del>$1</del>')
      .replace(/\*(?=[^\s*])(.+?)(?<=[^\s*])\*/g, '<em>$1</em>')
      .replace(/(^|[^\w])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\w])/g, '$1<em>$2</em>');
    let s = t.replace(/`([^`\n]+)`/g, (m, c) => poe(`<code>${c}</code>`));
    s = s.replace(/\[([^\]\n]+)\]\(((?:&amp;|[^\s)&])+)\)/g, (m, rot, u) => (urlOk(u) ? poe(ancora(u, basico(rot))) : m));
    s = s.replace(/(?:https?:\/\/|mailto:)(?:&amp;|[^\s&])+/gi, m => {
      const fim = (m.match(/[.,;:!?)\]]+$/) || [''])[0];
      const u = fim ? m.slice(0, -fim.length) : m;
      return urlOk(u) ? poe(ancora(u, u)) + fim : m;
    });
    s = basico(s);
    for (let n = 0; n < 4 && RE_MARCA.test(s); n++) s = s.replace(RE_MARCA, (m, i) => guarda[Number(i)]);
    RE_MARCA.lastIndex = 0;
    return s;
  }

  function achaVideo(linha) {
    let u = linha.trim();
    const md = u.match(/^\[[^\]\n]*\]\(((?:&amp;|[^\s)&])+)\)$/);
    if (md) u = md[1];
    for (const v of VIDEOS) {
      const m = u.match(v.re);
      if (m) return { prov: v.prov, id: m[1], url: u };
    }
    return null;
  }

  const PLAY = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M7 4.6v10.8a.6.6 0 0 0 .9.5l8.6-5.4a.6.6 0 0 0 0-1L7.9 4.1a.6.6 0 0 0-.9.5z"/></svg>';
  function cartao(v) {
    const nome = NOME_PROV[v.prov];
    return `<div class="md-video" data-prov="${v.prov}" data-vid="${v.id}">`
      + `<div class="md-video-card"><span class="md-video-nome">${esc(nome)}</span>`
      + `<button type="button" class="md-video-btn" aria-label="${T('Reproduzir vídeo do {nome}', { nome })}">${PLAY}</button></div>`
      + `<a class="md-video-link" href="${v.url}" target="_blank" rel="noopener noreferrer nofollow">${v.url}</a></div>`;
  }

  const RE_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const RE_FENCE = /^\s*(```|~~~)/;
  const RE_HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
  const RE_H = /^\s{0,3}(#{1,6})\s+(.*)$/;
  const RE_Q = /^\s{0,3}&gt;\s?(.*)$/;

  const RE_TAREFA = /^((?:\s{0,3}>\s?)*\s*(?:[-*+]|\d+[.)])\s+\[)( |x|X)(?=\]\s)/;
  function alternar(texto, n, on) {
    const linhas = String(texto).split('\n');
    if (!RE_TAREFA.test(linhas[n] || '')) return null;
    linhas[n] = linhas[n].replace(RE_TAREFA, (m, antes) => antes + (on ? 'x' : ' '));
    return linhas.join('\n');
  }

  function blocos(linhas, videos, nivel, nums) {
    const saida = [];
    let par = [];
    const fechaPar = () => { if (par.length) saida.push(`<p>${par.map(inline).join('<br>')}</p>`); par = []; };
    let i = 0;
    while (i < linhas.length) {
      const l = linhas[i];
      if (!l.trim()) { fechaPar(); i++; continue; }
      if (l.length > LINHA_LONGA) { par.push(l); i++; continue; }
      if (RE_FENCE.test(l)) {
        fechaPar();
        const marca = l.trim().slice(0, 3);
        const cod = [];
        i++;
        while (i < linhas.length && linhas[i].trim().slice(0, 3) !== marca) cod.push(linhas[i++]);
        i++;
        saida.push(`<pre class="md-code"><code>${cod.join('\n')}</code></pre>`);
        continue;
      }
      const h = l.trimEnd().match(RE_H);
      if (h) { fechaPar(); saida.push(`<div class="md-h md-h${h[1].length}" role="heading" aria-level="${Math.min(6, h[1].length + 2)}">${inline(h[2].replace(/(?<!#)#+$/, '').trimEnd())}</div>`); i++; continue; }
      if (RE_HR.test(l)) { fechaPar(); saida.push('<hr>'); i++; continue; }
      if (RE_Q.test(l) && nivel < 6) {
        fechaPar();
        const q = [], ini = i;
        while (i < linhas.length && RE_Q.test(linhas[i])) q.push(linhas[i++].match(RE_Q)[1]);
        saida.push(`<blockquote>${blocos(q, videos, nivel + 1, nums && nums.slice(ini, i))}</blockquote>`);
        continue;
      }
      if (RE_ITEM.test(l) && nivel < 6) {
        fechaPar();
        const base = l.match(RE_ITEM)[1].length;
        const ord = /\d/.test(l.match(RE_ITEM)[2]);
        const itens = [];
        while (i < linhas.length) {
          const m = linhas[i].match(RE_ITEM);
          if (!m || m[1].length !== base || /\d/.test(m[2]) !== ord) break;
          const sub = [], n = nums && nums[i];
          i++;
          const ini = i;
          while (i < linhas.length && linhas[i].trim() && (linhas[i].match(/^\s*/)[0].length > base)) sub.push(linhas[i++].slice(Math.min(linhas[i - 1].match(/^\s*/)[0].length, base + 2)));
          itens.push({ t: m[3], sub, n, nums: nums && nums.slice(ini, i) });
        }
        const tag = ord ? 'ol' : 'ul';
        saida.push(`<${tag}>${itens.map(it => {
          const tk = it.t.match(/^\[( |x|X)\]\s+(.*)$/);
          const corpo = (tk ? tk[2] : it.t);
          const viva = tk && nums ? ` data-md-linha="${it.n}" aria-label="${corpo.replace(/[*_~`]/g, '')}"` : ` disabled aria-label="${T(tk && tk[1] !== ' ' ? 'Tarefa concluída' : 'Tarefa pendente')}"`;
          const caixa = tk ? `<input type="checkbox"${viva}${tk[1] === ' ' ? '' : ' checked'}> ` : '';
          return `<li${tk ? ' class="md-task"' : ''}>${caixa}${inline(corpo)}${it.sub.length ? blocos(it.sub, videos, nivel + 1, it.nums) : ''}</li>`;
        }).join('')}</${tag}>`);
        continue;
      }
      const v = videos ? achaVideo(l) : null;
      if (v) { fechaPar(); saida.push(cartao(v)); i++; continue; }
      par.push(l);
      i++;
    }
    fechaPar();
    return saida.join('');
  }

  function html(texto, opc) {
    const videos = !opc || opc.videos !== false;
    const t = esc(String(texto == null ? '' : texto).replace(/[\u0001\u0002]/g, '').replace(/\r\n?/g, '\n'));
    const linhas = t.split('\n');
    return blocos(linhas, videos, 0, opc && opc.marcar ? linhas.map((l, i) => i) : null);
  }

  document.addEventListener('click', ev => {
    const btn = ev.target.closest && ev.target.closest('.md-video-btn');
    if (!btn) return;
    const box = btn.closest('.md-video');
    const prov = box && box.dataset.prov, id = box && box.dataset.vid;
    if (!prov || !Object.hasOwn(EMBED, prov) || !ID_OK[prov].test(id || '')) return;
    ev.preventDefault();
    ev.stopPropagation();
    const f = document.createElement('iframe');
    f.src = EMBED[prov](id);
    f.title = App.t('Vídeo do {nome}', { nome: NOME_PROV[prov] });
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
    f.setAttribute('allowfullscreen', '');
    f.className = 'md-video-frame';
    box.querySelector('.md-video-card').replaceWith(f);
  }, true);

  const RE_LISTA = /^((?:\s{0,3}>\s?)*\s*)([-*+]|(\d+)([.)]))(\s+)(\[[ xX]\]\s+)?(.*)$/;
  function continuar(texto, pos) {
    const ini = texto.lastIndexOf('\n', pos - 1) + 1, quebra = texto.indexOf('\n', pos), fim = quebra < 0 ? texto.length : quebra;
    const linha = texto.slice(ini, fim), m = linha.match(RE_LISTA);
    if (!m || RE_HR.test(linha) || pos < fim - m[7].length) return null;
    let cerca = '';
    for (const l of texto.slice(0, ini).split('\n')) {
      const t = l.trim().slice(0, 3);
      if (cerca ? t === cerca : RE_FENCE.test(l)) cerca = cerca ? '' : t;
    }
    if (cerca) return null;
    if (!m[7].trim()) return { apagar: [ini, fim] };
    return { inserir: `\n${m[1]}${m[3] ? Number(m[3]) + 1 + m[4] : m[2]}${m[5]}${m[6] ? '[ ] ' : ''}` };
  }

  App.md = { html, alternar, continuar };
})();
