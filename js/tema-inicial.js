(function () {
  if (/\.pages\.dev$/.test(location.hostname)) {
    location.replace('https://notes.emanon.com.br' + location.pathname + location.search + location.hash);
    return;
  }
  if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    try { window.top.location = window.self.location; } catch (err) {}
    try { window.stop(); } catch (err) {}
    return;
  }
  window.aplicarTema = function (tema) {
    var escuro = tema === 'escuro' || (tema !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-tema', escuro ? 'escuro' : 'claro');
    document.querySelector('meta[name="theme-color"]').setAttribute('content', escuro ? '#141413' : '#f8f6f2');
    document.querySelector('meta[name="color-scheme"]').setAttribute('content', escuro ? 'dark' : 'light');
  };
  var tema;
  try { tema = localStorage.getItem('organizador-tema') || JSON.parse(localStorage.getItem('organizador-v3')).prefs.tema; } catch (err) {}
  window.aplicarTema(tema);
})();
