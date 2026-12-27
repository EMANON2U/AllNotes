(function () {
  'use strict';
  const q = new URLSearchParams(location.search);
  const campos = ['titulo', 'texto', 'url'];
  if (q.get('nova') !== 'tarefa' && !campos.some(k => q.has(k))) return;
  const [titulo, texto, url] = campos.map(k => (q.get(k) || '').trim().slice(0, 2000));
  const primeira = (titulo || texto || url).split('\n')[0].slice(0, 200);
  const notas = [texto, url].filter(x => x && x !== primeira).join('\n');
  try { localStorage.setItem('organizador-chegada', JSON.stringify({ titulo: primeira, notas, em: Date.now() })); } catch (err) { return; }
  for (const k of ['nova', ...campos]) q.delete(k);
  const resto = q.toString();
  history.replaceState(null, '', location.pathname + (resto ? '?' + resto : '') + location.hash);
})();
