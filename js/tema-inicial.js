// Aplica o tema antes da primeira pintura. js/app.js reusa window.aplicarTema (App ainda não existe aqui).
// As cores de theme-color repetem --bg de css/base.css nos dois temas.
(function () {
  window.aplicarTema = function (tema) {
    var escuro = tema === 'escuro' || (tema !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-tema', escuro ? 'escuro' : 'claro');
    document.querySelector('meta[name="theme-color"]').setAttribute('content', escuro ? '#0D0E13' : '#F1F2F6');
    document.querySelector('meta[name="color-scheme"]').setAttribute('content', escuro ? 'dark' : 'light');
  };
  // Com conta os dados ficam em chave por usuário e a sessão ainda não foi lida: js/app.js guarda só o tema em 'organizador-tema'.
  var tema;
  try { tema = localStorage.getItem('organizador-tema') || JSON.parse(localStorage.getItem('organizador-v3')).prefs.tema; } catch (err) { /* sem dados: segue o sistema */ }
  window.aplicarTema(tema);
})();
