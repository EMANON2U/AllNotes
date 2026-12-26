import functools, http.server, pathlib, sys, threading, unittest
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(sys.argv.pop(1) if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else __file__).resolve()
if RAIZ.is_file():
    RAIZ = RAIZ.parents[1]


class Quieto(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *a):
        pass


class App(unittest.TestCase):
    @classmethod
    def subir(cls, porta):
        cls.srv = http.server.ThreadingHTTPServer(('127.0.0.1', porta), functools.partial(Quieto, directory=str(RAIZ)))
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def setUpClass(cls):
        cls.subir(0)
        cls.base = f'http://127.0.0.1:{cls.srv.server_port}/'
        cls.pw = sync_playwright().start()
        cls.nav = cls.pw.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.nav.close()
        cls.pw.stop()
        cls.srv.shutdown()

    def abrir(self, largura):
        ctx = self.nav.new_context(viewport={'width': largura, 'height': 844}, locale='pt-BR')
        self.addCleanup(ctx.close)
        pg = ctx.new_page()
        self.erros = []
        pg.on('pageerror', lambda e: self.erros.append(str(e)))
        pg.route('**/js/config.js*', lambda r: r.fulfill(body='window.App={};App.CONFIG={};', content_type='text/javascript'))
        pg.route('**/dados.local.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
        pg.route(lambda u: not u.startswith(self.base), lambda r: r.abort())
        pg.goto(self.base + 'index.html')
        return pg

    def test_telas_abrem(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            for rota in ('inicio', 'calendario', 'gastos', 'notas', 'vault', 'ajustes', 'lixeira'):
                with self.subTest(largura=largura, rota=rota):
                    pg.evaluate('r => location.hash = "#/" + r', rota)
                    pg.wait_for_timeout(200)
                    self.assertTrue(pg.locator('#view h1').count())
                    self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            self.assertEqual(self.erros, [])

    def test_tarefa_nova_sobrevive_ao_recarregar(self):
        pg = self.abrir(390)
        pg.locator('#abas a', has_text='Tarefas').click()
        pg.click('#btnFab')
        pg.fill('dialog[open] input[name=titulo]', 'tarefa de teste')
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(600)
        pg.reload()
        self.assertIn('tarefa de teste', pg.evaluate('localStorage.getItem("organizador-v3")'))
        self.assertEqual(self.erros, [])

    def test_modulo_desligado_some_e_volta(self):
        pg = self.abrir(1440)
        pg.evaluate('App.modulos.definir("gastos", false)')
        pg.evaluate('location.hash = "#/gastos"')
        pg.wait_for_timeout(300)
        self.assertTrue(pg.evaluate('location.hash').startswith('#/inicio'))
        pg.evaluate('App.modulos.definir("gastos", true); location.hash = "#/gastos"')
        pg.wait_for_timeout(300)
        self.assertEqual(pg.evaluate('location.hash'), '#/gastos')
        self.assertEqual(self.erros, [])

    def test_paginas_legais(self):
        for arquivo in ('termos.html', 'privacidade.html'):
            with self.subTest(arquivo=arquivo):
                pg = self.abrir(390)
                pg.goto(self.base + arquivo)
                self.assertEqual(pg.locator('h1').count(), 1)
                self.assertTrue(pg.locator('meta[name=description]').count())
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))

    def test_abre_sem_internet(self):
        ctx = self.nav.new_context(viewport={'width': 390, 'height': 844}, locale='pt-BR')
        self.addCleanup(ctx.close)
        ctx.route('**/js/config.js*', lambda r: r.fulfill(body='window.App={};App.CONFIG={};', content_type='text/javascript'))
        pg = ctx.new_page()
        pg.goto(self.base + 'index.html')
        pg.evaluate('navigator.serviceWorker.ready.then(() => true)')
        pg.reload()
        pg.wait_for_selector('#view h1')
        ctx.set_offline(True)
        self.srv.shutdown()
        self.srv.server_close()
        try:
            pg.reload()
            pg.wait_for_selector('#view h1', timeout=5000)
        finally:
            type(self).subir(self.srv.server_port)


if __name__ == '__main__':
    unittest.main()
