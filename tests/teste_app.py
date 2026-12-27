import datetime, fnmatch, functools, http.server, json, pathlib, re, shutil, subprocess, sys, threading, time, unittest, urllib.parse
from playwright.sync_api import Error as ErroDoNavegador, sync_playwright

RAIZ = pathlib.Path(sys.argv.pop(1) if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else __file__).resolve()
if RAIZ.is_file():
    RAIZ = RAIZ.parents[1]


class Quieto(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def log_message(self, *a):
        pass

SEM_REDE = ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']
CONFIG_CONTA = "window.App={};App.CONFIG={supabaseUrl:'https://falso.invalid',supabaseAnonKey:'chave-falsa'};"
CONFIG_LOCAL = 'window.App={};App.CONFIG={};'
SUPABASE_FALSO = """
window.supabase = { createClient() {
  const user = { id: '00000000-0000-4000-8000-000000000001', email: 'teste@exemplo.com' };
  const consulta = data => {
    const q = {};
    for (const m of ['select', 'eq', 'order', 'limit', 'gte', 'in']) q[m] = () => q;
    q.then = (ok, ruim) => Promise.resolve({ data, error: null, status: 200 }).then(ok, ruim);
    return q;
  };
  return {
    auth: {
      storageKey: 'falso',
      getSession: async () => ({ data: { session: { user } }, error: null }),
      getUser: async () => navigator.onLine ? { data: { user }, error: null } : { data: null, error: { status: 0, message: 'Failed to fetch' } },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null })
    },
    from: () => ({ select: () => consulta([]), upsert: linhas => consulta(linhas) })
  };
} };
"""

CHAVE_PUSH = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'
CONFIG_PUSH = CONFIG_CONTA.replace("'};", "',pushChavePublica:'" + CHAVE_PUSH + "'};")
SUPABASE_PUSH = SUPABASE_FALSO + """
const criar = window.supabase.createClient;
window.supabase.createClient = () => {
  const c = criar(), de = c.from;
  c.from = tabela => {
    if (tabela !== 'push_inscricoes') return de(tabela);
    const anotar = p => localStorage.setItem('teste-push', JSON.stringify([...JSON.parse(localStorage.getItem('teste-push') || '[]'), p]));
    const consulta = p => {
      const q = {};
      for (const m of ['eq', 'neq']) q[m] = (k, v) => { p.push(m, k, v); return q; };
      q.then = (ok, ruim) => { anotar(p); return Promise.resolve({ error: window.__erroPush || null }).then(ok, ruim); };
      return q;
    };
    return { upsert: (linha, opc) => consulta(['upsert', linha, opc.onConflict]), delete: () => consulta(['delete']) };
  };
  return c;
};
"""
NAVEGADOR_PUSH = """
let sub = JSON.parse(localStorage.getItem('teste-sub') || 'null'), n = 0;
const montar = d => d && ({ endpoint: d, options: {}, toJSON: () => ({ endpoint: d, keys: { p256dh: 'p', auth: 'a' } }),
  unsubscribe: async () => { sub = null; localStorage.removeItem('teste-sub'); return true; } });
PushManager.prototype.getSubscription = async () => montar(sub);
PushManager.prototype.subscribe = async o => { window.__inscrever = o; sub = 'https://fcm.googleapis.com/fcm/send/' + Date.now() + n++; localStorage.setItem('teste-sub', JSON.stringify(sub)); return montar(sub); };
window.__permissao = localStorage.getItem('teste-permissao') || 'default'; window.__pedidos = 0;
Object.defineProperty(Notification, 'permission', { get: () => window.__permissao });
Notification.requestPermission = async () => { window.__pedidos++; window.__permissao = window.__resposta || 'granted'; localStorage.setItem('teste-permissao', window.__permissao); return window.__permissao; };
"""


def ler_cabecalhos():
    regras, atual = [], None
    for linha in (RAIZ / '_headers').read_text(encoding='utf-8').splitlines():
        if linha.startswith('/'):
            atual = (linha.strip(), [])
            regras.append(atual)
        elif linha.strip():
            atual[1].append(tuple(linha.strip().split(': ', 1)))
    return regras


class Nuvem(Quieto):
    def end_headers(self):
        caminho = urllib.parse.urlsplit(self.path).path
        for padrao, pares in self.server.cabecalhos:
            if fnmatch.fnmatch(caminho, padrao):
                for nome, valor in pares:
                    self.send_header(nome, valor)
        super().end_headers()

    def responder(self, status, corpo, tipo):
        corpo = corpo.encode() if isinstance(corpo, str) else corpo
        self.send_response(status)
        self.send_header('Content-Type', tipo)
        self.send_header('Content-Length', str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        srv = self.server
        srv.pedidos.append(self.path)
        partes = urllib.parse.urlsplit(self.path)
        caminho = partes.path
        if srv.modo == 'parado':
            srv.solto.wait(60)
            return
        if srv.modo == '503' or caminho in srv.quebrados:
            return self.responder(503, 'fora do ar', 'text/html')
        if srv.redireciona and caminho.endswith('.html'):
            destino = caminho[:-len('.html')]
            destino = destino[:-len('index')] if destino.endswith('/index') else destino
            self.send_response(308)
            self.send_header('Location', destino + ('?' + partes.query if partes.query else ''))
            self.send_header('Content-Length', '0')
            return self.end_headers()
        js = 'text/javascript'
        if caminho == '/js/config.js':
            return self.responder(200, CONFIG_PUSH if srv.push else CONFIG_CONTA if srv.conta else CONFIG_LOCAL, js)
        if caminho.startswith('/js/vendor/supabase-'):
            return self.responder(200, SUPABASE_PUSH if srv.push else SUPABASE_FALSO, js)
        if caminho == '/dados.local.js':
            return self.responder(200, '', js)
        arquivo = RAIZ / (caminho.lstrip('/') or 'index.html')
        if not arquivo.suffix and arquivo.with_suffix('.html').is_file():
            arquivo = arquivo.with_suffix('.html')
        if not arquivo.is_file():
            return self.responder(404, (RAIZ / '404.html').read_bytes(), 'text/html')
        self.responder(200, arquivo.read_bytes(), self.guess_type(str(arquivo)))


class Fila(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128


class Servidor(Fila):
    def __init__(self, conta=False, redireciona=True, push=False):
        super().__init__(('127.0.0.1', 0), Nuvem)
        self.conta, self.redireciona, self.push = conta or push, redireciona, push
        self.modo, self.quebrados, self.pedidos = 'ok', set(), []
        self.solto, self.no_ar = threading.Event(), True
        self.cabecalhos = ler_cabecalhos()
        self.base = f'http://127.0.0.1:{self.server_port}/'
        threading.Thread(target=self.serve_forever, daemon=True).start()

    def handle_error(self, *a):
        pass

    def parar(self):
        if self.no_ar:
            self.no_ar = False
            self.solto.set()
            self.shutdown()
            self.server_close()



class App(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = Fila(('127.0.0.1', 0), functools.partial(Quieto, directory=str(RAIZ)))
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.base = f'http://127.0.0.1:{cls.srv.server_port}/'
        cls.pw = sync_playwright().start()
        cls.nav = cls.pw.chromium.launch(args=SEM_REDE)

    @classmethod
    def tearDownClass(cls):
        cls.nav.close()
        cls.pw.stop()
        cls.srv.shutdown()

    def abrir(self, largura):
        ctx = self.nav.new_context(viewport={'width': largura, 'height': 844}, locale='pt-BR', service_workers='block')
        self.addCleanup(ctx.close)
        pg = ctx.new_page()
        self.erros = []
        pg.on('pageerror', lambda e: self.erros.append(str(e)))
        pg.route('**/js/config.js*', lambda r: r.fulfill(body=CONFIG_LOCAL, content_type='text/javascript'))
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
                    self.assertEqual(pg.evaluate('App.rota.visao'), rota)
                    self.assertTrue(pg.locator('#view h1').count())
                    self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            self.assertEqual(self.erros, [])

    def test_cada_traducao_tem_um_dono(self):
        pg = self.abrir(390)
        pg.add_init_script("""window.__chaves = []; const juntar = Object.assign; Object.assign = (alvo, ...fontes) => {
            if (alvo && window.App?.I18N && alvo === window.App.I18N.en) fontes.forEach(f => window.__chaves.push(...Object.keys(f)));
            return juntar(alvo, ...fontes); };""")
        pg.reload()
        pg.wait_for_selector('#view > *')
        chaves = pg.evaluate('window.__chaves')
        self.assertGreater(len(chaves), 900)
        self.assertEqual(sorted({c for c in chaves if chaves.count(c) > 1}), [])

    def test_tarefa_nova_sobrevive_ao_recarregar(self):
        pg = self.abrir(390)
        pg.locator('#abas a', has_text='Tarefas').click()
        pg.click('#btnFab')
        pg.fill('dialog[open] input[name=titulo]', 'tarefa de teste')
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(600)
        pg.reload()
        pg.locator('#view').get_by_text('tarefa de teste').wait_for()
        self.assertEqual(self.erros, [])

    def test_frase_vira_data_e_hora(self):
        pg = self.abrir(390)
        casos = {
            'dentista sexta 15h': ['Dentista', '2027-01-01', '15:00'],
            'reunião amanhã às 9': ['Reunião', '2026-12-28', '09:00'],
            'pagar luz 05/01': ['Pagar luz', '2027-01-05', None],
            'ligar para a Ana 10:30': ['Ligar para a Ana', None, '10:30'],
            'reunião às 3 da tarde': ['Reunião', None, '15:00'], 'reunião (amanhã)': ['Reunião', '2026-12-28', None],
            'filme de 1h30': None, 'treino por 1:30': None, 'correr 1h30': None, 'estudar 2h': None, 'dormir 8 horas': None, 'jejum 16 horas': None,
            'trocar pneu 3/4': None, 'parcela 2/12': None, 'capítulo 1/3': None, 'suporte 24/7': None, 'meet at 5 guys': None,
            'academia todo dia 5': None, 'reunião toda segunda': None, 'aula de sexta a domingo': None, 'reunião 14h-15h': None,
            'reunião das 14h às 15h': None, 'jornal de hoje': None, 'revisar capítulo da segunda': None,
            'entregar dia 3': ['Entregar', '2027-01-03', None],
            'call mom friday 3pm': ['Call mom', '2027-01-01', '15:00'],
            'almoço meio-dia e meia depois de amanhã': ['Almoço', '2026-12-29', '12:30'],
            'consulta na segunda': ['Consulta', '2026-12-28', None],
            'segunda via do boleto': None, 'curso de 2h': None, 'comprar 2 pães': None,
            'ler 1/2 livro': None, 'versão 2.5 do app': None, 'amanhã': None,
        }
        for texto, esperado in casos.items():
            with self.subTest(texto=texto):
                r = pg.evaluate('t => App.frase.ler(t, "2026-12-27", "dmy")', texto)
                self.assertEqual(r and [r['titulo'], r['data'], r['hora']], esperado)

    def test_tarefa_usa_a_frase_ou_mantem_como_texto(self):
        pg = self.abrir(390)
        for titulo, manter in (('dentista amanhã 15h', False), ('filme hoje 20h', True)):
            pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
            pg.fill('dialog[open] input[name=titulo]', titulo)
            self.assertTrue(pg.locator('dialog[open] [data-frase]').is_visible())
            if manter:
                pg.click('dialog[open] [data-frase-nao]')
            pg.keyboard.press('Enter')
            pg.wait_for_timeout(600)
        salvas = pg.evaluate('App.itens.tarefas().map(i => [i.titulo, i.data === App.u.somarDias(App.u.hoje(), 1), i.data, i.hora])')
        self.assertIn(['Dentista', True], [s[:2] for s in salvas])
        self.assertIn(['filme hoje 20h', False, None, None], salvas)
        self.assertEqual(self.erros, [])

    def test_frase_respeita_data_escolhida_e_vale_no_compromisso(self):
        pg = self.abrir(390)
        pg.evaluate('App.abrirItem(null, { janelaId: "tarefas", data: "2027-03-10" })')
        pg.fill('dialog[open] input[name=titulo]', 'reunião 15h')
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(600)
        pg.evaluate('App.abrirItem(null, { tipo: "compromisso" })')
        pg.fill('dialog[open] input[name=titulo]', 'médico 05/01 9h')
        pg.keyboard.press('Enter')
        pg.wait_for_timeout(600)
        salvas = pg.evaluate('App.ativos(App.estado.itens).map(i => [i.titulo, i.data, i.hora])')
        self.assertIn(['Reunião', '2027-03-10', '15:00'], salvas)
        self.assertTrue(any(s[0] == 'Médico' and s[1].endswith('-01-05') and s[2] == '09:00' for s in salvas), salvas)
        self.assertEqual(self.erros, [])

    def test_caixa_rapida_cria_tarefa_e_conta_a_pagar(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            amanha = pg.evaluate('App.u.somarDias(App.u.hoje(), 1)')
            pg.click('.hj-anota [data-modo=tarefa]')
            pg.fill('.hj-nota-campo', 'dentista amanhã 15h')
            self.assertIn('Vai salvar: Dentista', pg.inner_text('.hj-previa'))
            pg.click('.hj-nota-enviar')
            pg.click('.hj-anota [data-modo=nota]')
            pg.fill('.hj-nota-campo', 'reunião amanhã 9h')
            pg.click('.hj-previa [data-virar]')
            pg.click('.hj-anota [data-modo=gasto]')
            pg.fill('.gr-campo', 'aluguel 900 amanhã')
            pg.wait_for_timeout(400)
            self.assertIn('a pagar', pg.inner_text('.gr-previa'))
            pg.click('.gr-enviar')
            pg.wait_for_timeout(600)
            self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            salvas = pg.evaluate('App.ativos(App.estado.itens).map(i => [i.titulo, i.tipo, i.data, i.hora, i.valorMax ?? null, !!i.pago])')
            self.assertIn(['Dentista', 'tarefa', amanha, '15:00', None, False], salvas)
            self.assertIn(['Reunião', 'tarefa', amanha, '09:00', None, False], salvas)
            self.assertIn(['Aluguel', 'tarefa', amanha, None, 900, False], salvas)
            self.assertEqual(self.erros, [])

    def test_gasto_pago_nao_vira_conta_a_pagar(self):
        pg = self.abrir(1440)
        pg.click('.hj-anota [data-modo=gasto]')
        for frase in ('paguei aluguel 900 dia 1', 'museu do amanhã 40', 'pizza 1/4 30'):
            with self.subTest(frase=frase):
                pg.fill('.gr-campo', frase)
                pg.wait_for_timeout(400)
                previa = pg.inner_text('.gr-previa')
                self.assertTrue(previa)
                self.assertNotIn('a pagar', previa)
        pg.click('.hj-anota [data-modo=tarefa]')
        pg.fill('.hj-nota-campo', 'comprar\nleite\novos')
        pg.click('.hj-nota-enviar')
        pg.wait_for_timeout(600)
        self.assertIn(['comprar', 'comprar\nleite\novos'], pg.evaluate('App.itens.tarefas().map(i => [i.titulo, i.notas])'))
        self.assertEqual(self.erros, [])

    def test_compromisso_so_com_o_fim_salva_sem_inicio(self):
        pg = self.abrir(390)
        pg.evaluate('App.abrirItem(null, { tipo: "compromisso" })')
        pg.fill('dialog[open] input[name=titulo]', 'So o fim')
        fim = pg.evaluate('App.u.somarDias(App.u.hoje(), 3)')
        pg.fill('dialog[open] input[name=dataFim]', pg.evaluate('d => App.u.fmtData(d)', fim))
        pg.fill('dialog[open] input[name=horaFim]', '06:03')
        pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
        pg.wait_for_timeout(600)
        c = pg.evaluate('App.itens.compromissos().find(c => c.titulo === "So o fim")')
        self.assertEqual([c['data'], c['dataFim'], c['horaFim']], [pg.evaluate('App.u.hoje()'), fim, '06:03'])
        self.assertTrue(c['hora'])
        self.assertEqual(self.erros, [])

    def test_contagem_de_hoje_sem_data_final_some(self):
        pg = self.abrir(390)
        pg.evaluate('App.itens.criar({ tipo: "compromisso", titulo: "Hoje so", data: App.u.hoje(), contagem: true })')
        pg.wait_for_timeout(600)
        self.assertFalse(pg.locator('.hj-conta').is_visible())
        self.assertEqual(self.erros, [])

    def test_aviso_fecha_no_x_mesmo_com_folha_aberta(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
            pg.wait_for_timeout(500)
            pg.evaluate('App.toast("aviso de teste")')
            pg.locator('.toast-x').click(timeout=3000)
            pg.locator('.toast').wait_for(state='detached')
            pg.evaluate('App.toast("outro aviso")')
            pg.keyboard.press('Escape')
            pg.wait_for_selector('dialog[open]', state='detached')
            pg.locator('.toast-x').click(timeout=3000)
            pg.locator('.toast').wait_for(state='detached')
            self.assertEqual(self.erros, [])

    def test_aviso_sobrevive_a_folha_removida_sem_fechar(self):
        pg = self.abrir(1440)
        pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
        pg.wait_for_timeout(500)
        pg.evaluate('App.toast("com folha"); const d = document.querySelector("dialog[open]"); d.close(); d.remove()')
        pg.wait_for_timeout(500)
        pg.evaluate('App.toast("depois da folha")')
        pg.get_by_text('depois da folha').wait_for(timeout=3000)
        self.assertEqual(self.erros, [])

    def test_so_hora_final_antes_de_agora_comeca_a_meia_noite(self):
        pg = self.abrir(390)
        pg.evaluate('App.abrirItem(null, { tipo: "compromisso", data: App.u.somarDias(App.u.hoje(), 5) })')
        pg.fill('dialog[open] input[name=titulo]', 'Cedo')
        pg.fill('dialog[open] input[name=horaFim]', '00:01')
        pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
        pg.wait_for_timeout(600)
        self.assertEqual(pg.evaluate('(c => [c.hora, c.horaFim])(App.itens.compromissos().find(c => c.titulo === "Cedo"))'), ['00:00', '00:01'])
        self.assertEqual(self.erros, [])

    def test_contagem_comecada_conta_ate_a_data_final(self):
        pg = self.abrir(390)
        pg.evaluate('App.itens.criar({ tipo: "compromisso", titulo: "Fim", data: App.u.hoje(), dataFim: App.u.somarDias(App.u.hoje(), 4), hora: "14:53", horaFim: "12:59", contagem: true })')
        pg.locator('.hj-conta').get_by_text('Faltam 4 dias').wait_for()
        self.assertIn('até ', pg.inner_text('.hj-conta small'))
        self.assertEqual(self.erros, [])

    def test_contagem_sem_hora_usa_a_hora_da_criacao(self):
        pg = self.abrir(390)
        pg.evaluate('App.abrirItem(null, { tipo: "compromisso", data: App.u.somarDias(App.u.hoje(), 5) })')
        pg.fill('dialog[open] input[name=titulo]', 'Fim')
        pg.check('dialog[open] input[name=contagem]')
        pg.fill('dialog[open] input[name=horaFim]', '23:59')
        agora = pg.evaluate('new Date().getHours()')
        pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
        pg.wait_for_timeout(600)
        hora = pg.evaluate('App.itens.compromissos().find(c => c.titulo === "Fim").hora')
        self.assertEqual(int(hora[:2]), agora)
        self.assertEqual(self.erros, [])

    def test_atalho_e_compartilhar_abrem_tarefa_preenchida(self):
        pg = self.abrir(390)
        pg.goto(self.base + 'index.html?titulo=Artigo&url=https%3A%2F%2Fexemplo.com%2Fa')
        pg.wait_for_selector('dialog[open] input[name=titulo]')
        self.assertEqual(pg.input_value('dialog[open] input[name=titulo]'), 'Artigo')
        self.assertEqual(pg.input_value('dialog[open] textarea[name=notas]'), 'https://exemplo.com/a')
        self.assertNotIn('?', pg.evaluate('location.href'))
        self.assertFalse(pg.locator('dialog[open] [data-frase]').is_visible())
        pg.keyboard.press('Escape')
        self.assertTrue(pg.locator('dialog[open] input[name=titulo]').is_visible())
        pg.goto(self.base + 'index.html?nova=tarefa')
        pg.wait_for_selector('dialog[open] input[name=titulo]')
        self.assertEqual(pg.input_value('dialog[open] input[name=titulo]'), '')
        self.assertEqual(self.erros, [])

    def test_contagem_regressiva_no_inicio(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            pg.evaluate('App.itens.criar({ tipo: "compromisso", titulo: "Viagem", data: App.u.somarDias(App.u.hoje(), 12), contagem: true })')
            pg.locator('.hj-conta').get_by_text('Faltam 12 dias').wait_for()
            self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            pg.locator('.hj-conta button').click()
            self.assertTrue(pg.locator('dialog[open] input[name=contagem]').is_checked())
            self.assertEqual(self.erros, [])

    def test_modulo_desligado_some_e_volta(self):
        pg = self.abrir(1440)
        link = pg.locator('#rail [data-chave=gastos]')
        self.assertEqual(link.count(), 1)
        pg.evaluate('App.modulos.definir("gastos", false)')
        pg.evaluate('location.hash = "#/gastos"')
        pg.wait_for_timeout(300)
        self.assertTrue(pg.evaluate('location.hash').startswith('#/inicio'))
        self.assertEqual(link.count(), 0)
        pg.evaluate('App.modulos.definir("gastos", true); location.hash = "#/gastos"')
        pg.wait_for_timeout(300)
        self.assertEqual(pg.evaluate('location.hash'), '#/gastos')
        self.assertEqual(link.count(), 1)
        self.assertEqual(self.erros, [])

    def test_botao_direito_desativa_o_modulo(self):
        pg = self.abrir(1440)
        link = pg.locator('#rail [data-chave=gastos]')
        link.click()
        link.click(button='right')
        pg.locator('.menu-app').get_by_text('Desativar').click()
        pg.locator('dialog[open]').get_by_role('button', name='Desativar').click()
        link.wait_for(state='detached')
        self.esperar(pg, 'location.hash === "#/inicio"')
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
        srv = self.servir()
        ctx, pg = self.primeira_visita(srv)
        self.cair(srv, ctx)
        pg.reload()
        pg.wait_for_selector('#view h1', timeout=8000)
        self.assertEqual(self.erros, [])

    def test_versao_do_aceite_acompanha_as_paginas_legais(self):
        aceite = re.search(r"VERSAO_TERMOS = '(\d{4}-\d{2}-\d{2})", (RAIZ / 'js' / 'conta.js').read_text(encoding='utf-8')).group(1)
        for arquivo in ('termos.html', 'privacidade.html'):
            with self.subTest(arquivo=arquivo):
                texto = (RAIZ / arquivo).read_text(encoding='utf-8')
                pagina = datetime.datetime.strptime(re.search(r'Última atualização: (\d{2}/\d{2}/\d{4})', texto).group(1), '%d/%m/%Y')
                self.assertGreaterEqual(aceite, pagina.date().isoformat())

    def servir(self, **opc):
        srv = Servidor(**opc)
        self.addCleanup(srv.parar)
        return srv

    def contexto(self, **opc):
        ctx = self.nav.new_context(viewport={'width': 390, 'height': 844}, locale='pt-BR', **opc)
        self.addCleanup(ctx.close)
        pg = ctx.new_page()
        self.erros = []
        pg.on('pageerror', lambda e: self.erros.append(str(e)))
        return ctx, pg

    def esperar(self, pg, expressao, prazo=10):
        fim = time.monotonic() + prazo
        while not pg.evaluate(expressao):
            self.assertLess(time.monotonic(), fim, expressao)
            pg.wait_for_timeout(50)

    def primeira_visita(self, srv):
        ctx, pg = self.contexto()
        pg.goto(srv.base)
        if srv.conta:
            pg.check('#contaTela input[name=aceite]')
            pg.click('#contaTela button[type=submit]')
        pg.wait_for_selector('#view h1')
        pg.evaluate('navigator.serviceWorker.ready.then(() => true)')
        self.esperar(pg, '!!navigator.serviceWorker.controller')
        ctx.new_cdp_session(pg).send('Network.clearBrowserCache')
        return ctx, pg

    def cair(self, srv, ctx):
        srv.parar()
        ctx.set_offline(True)

    def conferir_app(self, pg):
        pg.wait_for_selector('#view h1', timeout=8000)
        self.assertTrue(pg.evaluate('App.contaAtiva && !!App.sync && !!App.cenaLogin && !!window.supabase'))
        self.assertEqual(pg.locator('#contaTela').count(), 0)
        self.assertEqual(self.erros, [])

    def test_primeira_visita_com_conta_e_depois_sem_internet(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        self.cair(srv, ctx)
        pg.goto(srv.base)
        self.conferir_app(pg)
        pg.goto(srv.base + 'index.html')
        self.conferir_app(pg)

    def test_paginas_legais_sem_internet(self):
        for redireciona in (True, False):
            srv = self.servir(conta=True, redireciona=redireciona)
            ctx, pg = self.primeira_visita(srv)
            self.cair(srv, ctx)
            for caminho, titulo in (('termos', 'Termos de Uso'), ('termos.html', 'Termos de Uso'), ('privacidade', 'Política de Privacidade'), ('privacidade.html?x=1', 'Política de Privacidade')):
                with self.subTest(caminho=caminho, redireciona=redireciona):
                    pg.goto(srv.base + caminho)
                    self.assertEqual(pg.locator('h1').first.inner_text(), titulo)
                    self.assertEqual(pg.locator('#view').count(), 0)
                    self.assertTrue(pg.evaluate('document.styleSheets[0].cssRules.length'))

    def test_endereco_desconhecido_sem_internet_nao_mostra_o_app(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        self.cair(srv, ctx)
        with self.assertRaisesRegex(ErroDoNavegador, 'net::ERR'):
            pg.goto(srv.base + 'nao-existe')
        self.assertEqual(pg.locator('#view').count(), 0)

    def test_paginas_legais_com_internet_seguem_o_redirecionamento(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        for caminho in ('termos', 'privacidade'):
            resposta = pg.goto(f'{srv.base}{caminho}.html')
            self.assertEqual(resposta.status, 200)
            self.assertEqual(pg.url, srv.base + caminho)
            self.assertEqual(pg.locator('h1').count(), 1)

    def test_servidor_com_erro_503_abre_do_cache(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        srv.modo = '503'
        for _ in range(2):
            pg.goto(srv.base)
            self.conferir_app(pg)
        pg.goto(srv.base + 'termos')
        self.assertEqual(pg.locator('h1').first.inner_text(), 'Termos de Uso')

    def test_servidor_que_nao_responde_abre_do_cache(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        srv.modo = 'parado'
        inicio = time.monotonic()
        pg.goto(srv.base, wait_until='commit', timeout=8000)
        self.conferir_app(pg)
        self.assertLess(time.monotonic() - inicio, 8)

    def test_codigo_de_login_nao_fica_no_cache(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        pg.goto(srv.base + '?code=segredo123')
        self.conferir_app(pg)
        pg.wait_for_timeout(800)
        guardados = pg.evaluate("""async () => {
          const l = [];
          for (const nome of await caches.keys()) {
            const c = await caches.open(nome);
            for (const p of await c.keys()) l.push(p.url, (await c.match(p)).url);
          }
          return l;
        }""")
        self.assertIn(srv.base, guardados)
        self.assertEqual([u for u in guardados if 'code' in u], [])
        self.cair(srv, ctx)
        pg.goto(srv.base + '?code=outro456')
        self.conferir_app(pg)

    def test_instalacao_falha_se_faltar_arquivo_obrigatorio(self):
        for quebrado in ('/js/cena-login.js', '/css/legal.css', '/js/kanban.js', '/privacidade'):
            with self.subTest(quebrado=quebrado):
                srv = self.servir()
                srv.quebrados.add(quebrado)
                ctx, pg = self.contexto()
                pg.goto(srv.base)
                prazo = time.monotonic() + 10
                while '/sw.js' not in srv.pedidos and time.monotonic() < prazo:
                    pg.wait_for_timeout(50)
                self.assertIn('/sw.js', srv.pedidos)
                pg.wait_for_timeout(300)
                self.esperar(pg, 'navigator.serviceWorker.getRegistration().then(r => !r || !r.installing)')
                self.assertFalse(pg.evaluate('navigator.serviceWorker.getRegistration().then(r => !!(r && r.active))'))
                self.assertEqual(pg.evaluate('caches.keys()'), [])

    def test_arquivo_com_versao_vem_do_cache_primeiro(self):
        srv = self.servir(conta=True)
        ctx, pg = self.primeira_visita(srv)
        for _ in range(2):
            self.assertEqual(pg.evaluate("fetch('js/menu.js?v=teste').then(r => r.status)"), 200)
            pg.wait_for_timeout(300)
            ctx.new_cdp_session(pg).send('Network.clearBrowserCache')
        self.assertEqual(srv.pedidos.count('/js/menu.js?v=teste'), 1)

    def test_csp_vale_com_rede_e_com_a_pagina_do_cache(self):
        srv = self.servir(conta=True)
        ctx, pg = self.contexto()
        injetar = "() => { const s = document.createElement('script'); s.textContent = 'window.invadiu = 1'; document.head.append(s); return window.invadiu === undefined; }"
        pg.goto(srv.base)
        self.assertTrue(pg.evaluate(injetar))
        ctx, pg = self.primeira_visita(srv)
        self.cair(srv, ctx)
        pg.goto(srv.base)
        self.assertTrue(pg.evaluate(injetar))

    def test_nomes_com_html_nao_executam(self):
        srv = self.servir()
        ctx, pg = self.contexto(bypass_csp=True, service_workers='block')
        pg.goto(srv.base)
        pg.wait_for_selector('#view h1')
        ids = pg.evaluate("""() => {
          const mau = n => `${n}"'><img data-invadiu src=x onerror="window.invadiu=1">`;
          const hoje = App.u.hoje();
          const janela = App.janelas.criar({ nome: mau('jan') });
          const projeto = App.projetos.criar({ nome: mau('proj') });
          const pasta = App.pastas.criar({ nome: mau('pasta') });
          const nota = App.notas.criar({ titulo: mau('nota'), texto: mau('texto') + ' [x](javascript:window.invadiu=1)', pastaId: pasta.id });
          App.categorias.criar(mau('cat'));
          App.categoriasGasto.criar(mau('catg'));
          App.itens.criar({ titulo: mau('tarefa'), notas: mau('obs'), data: hoje, categoria: mau('cat'), projetoId: projeto.id, noLista: true, noKanban: true });
          const item = App.itens.criar({ titulo: mau('item'), janelaId: janela.id, data: hoje });
          App.estado.perfil.nome = mau('eu');
          App.salvar();
          App.salvarAgora();
          return { janela: janela.id, pasta: pasta.id, nota: nota.id, item: item.id, hoje };
        }""")
        pg.reload()
        rotas = {'inicio': 'tarefa', 'calendario': None, 'calendario/' + ids['hoje']: 'tarefa', 'gastos': None, 'notas': 'nota', 'notas/pasta/' + ids['pasta']: 'nota', 'notas/nota/' + ids['nota']: 'texto',
                 'janela/tarefas': 'tarefa', 'janela/tarefas/kanban': 'tarefa', 'janela/projetos': 'proj', 'janela/' + ids['janela']: 'item', 'ajustes': None, 'ajustes?secao=categorias': 'cat', 'lixeira': None}
        for rota, visto in rotas.items():
            with self.subTest(rota=rota):
                pg.evaluate('r => location.hash = "#/" + r', rota)
                pg.wait_for_timeout(300)
                self.assertEqual(pg.locator('[data-invadiu]').count(), 0)
                self.assertEqual(pg.locator('a[href^="javascript:"]').count(), 0)
                self.assertIsNone(pg.evaluate('window.invadiu ?? null'))
                if visto:
                    self.assertIn(visto + '"\'><img', pg.evaluate("document.querySelector('#view').textContent + [...document.querySelectorAll('#view input, #view textarea')].map(c => c.value).join(' ')"))
        pg.evaluate('id => App.abrirItem(App.estado.itens.find(i => i.id === id))', ids['item'])
        pg.wait_for_selector('dialog[open]')
        pg.wait_for_timeout(300)
        self.assertEqual(pg.locator('[data-invadiu]').count(), 0)
        self.assertIsNone(pg.evaluate('window.invadiu ?? null'))
        pg.keyboard.press('Escape')
        pg.evaluate('id => App.itens.excluir(id)', ids['item'])
        pg.wait_for_timeout(300)
        self.assertEqual(pg.locator('[data-invadiu]').count(), 0)
        self.assertIsNone(pg.evaluate('window.invadiu ?? null'))
        self.assertEqual(self.erros, [])

    SENHA = 'girafa lenta come trovoada 47'

    def criar_vault(self, pg):
        pg.evaluate('location.hash = "#/vault"')
        form = pg.locator('[data-vault-form=criar]')
        form.locator('input[name=senha]').fill(self.SENHA)
        form.locator('input[name=confirma]').fill(self.SENHA)
        form.locator('input[name=ciente]').check()
        form.locator('button[type=submit]').click()
        pg.click('[data-vault=nova] >> nth=0', timeout=20000)
        pg.fill('dialog[open] input[name=titulo]', 'nota secreta')
        pg.fill('dialog[open] textarea[name=texto]', 'conteúdo sigiloso')
        pg.evaluate("document.querySelector('dialog[open] form').requestSubmit()")
        pg.wait_for_selector('.vault-nota-titulo')
        pg.wait_for_selector('dialog', state='detached')
        self.assertEqual(pg.locator('.vault-nota-titulo').inner_text(), 'nota secreta')

    def abrir_vault(self, pg, senha):
        pg.fill('[data-vault-form=destravar] input[name=senha]', senha)
        pg.click('[data-vault-form=destravar] button[type=submit]')

    def test_vault_cria_trava_e_recusa_senha_errada(self):
        srv = self.servir()
        ctx, pg = self.contexto()
        pg.goto(srv.base)
        self.criar_vault(pg)
        pg.click('[data-vault=travar]')
        pg.wait_for_selector('[data-vault-form=destravar]')
        self.assertFalse(pg.evaluate('App.vault.aberto()'))
        self.assertNotIn('nota secreta', pg.content())
        guardado = pg.evaluate('JSON.stringify({ ...localStorage })')
        for segredo in ('nota secreta', 'sigiloso', self.SENHA):
            self.assertNotIn(segredo, guardado)
        self.abrir_vault(pg, 'senha errada de teste')
        self.esperar(pg, "document.querySelector('[data-vault-form=destravar] [data-vault-msg]').textContent.includes('Não foi possível destravar')", 20)
        self.assertFalse(pg.evaluate('App.vault.aberto()'))
        self.assertEqual(pg.locator('.vault-nota-titulo').count(), 0)
        pg.reload()
        pg.wait_for_selector('[data-vault-form=destravar]')
        self.abrir_vault(pg, self.SENHA)
        pg.wait_for_selector('.vault-nota-titulo', timeout=20000)
        self.assertEqual(pg.locator('.vault-nota-titulo').inner_text(), 'nota secreta')
        self.assertEqual(self.erros, [])

    def test_backup_exporta_e_restaura(self):
        srv = self.servir()
        ctx, pg = self.contexto()
        pg.goto(srv.base)
        self.criar_vault(pg)
        pg.evaluate("""() => {
          App.itens.criar({ titulo: 'tarefa do backup', data: App.u.hoje() });
          App.notas.criar({ titulo: 'nota do backup', texto: 'texto guardado' });
        }""")
        pg.evaluate('location.hash = "#/ajustes"')
        pg.wait_for_selector('[data-aj=exportar]', state='attached')
        with pg.expect_download() as espera:
            pg.evaluate("document.querySelector('[data-aj=exportar]').click()")
        texto = pathlib.Path(espera.value.path()).read_text(encoding='utf-8')
        dados = json.loads(texto)
        self.assertIn('tarefa do backup', [i['titulo'] for i in dados['itens']])
        self.assertNotIn('nota secreta', texto)
        self.assertNotIn('sigiloso', texto)
        antes = pg.evaluate("['itens', 'projetos', 'notas', 'janelas'].map(c => App.estado[c].map(x => x.id).sort())")

        ctx, pg = self.contexto()
        pg.goto(srv.base)
        pg.evaluate("App.itens.criar({ titulo: 'só deste aparelho' })")
        pg.evaluate('location.hash = "#/ajustes"')
        pg.wait_for_selector('[data-aj-arquivo]', state='attached')
        pg.set_input_files('[data-aj-arquivo]', {'name': 'backup.json', 'mimeType': 'application/json', 'buffer': texto.encode()})
        pg.wait_for_selector('[data-aj=importar-sim]', state='attached')
        self.assertNotIn('tarefa do backup', pg.evaluate('JSON.stringify(App.estado.itens)'))
        pg.evaluate("document.querySelector('[data-aj=importar-sim]').click()")
        pg.reload()
        pg.wait_for_selector('#view h1')
        self.assertEqual(pg.evaluate("['itens', 'projetos', 'notas', 'janelas'].map(c => App.estado[c].map(x => x.id).sort())"), antes)
        self.assertEqual(pg.evaluate("App.estado.notas.find(n => n.titulo === 'nota do backup').texto"), 'texto guardado')
        self.assertNotIn('só deste aparelho', pg.evaluate('JSON.stringify(App.estado.itens)'))
        pg.evaluate('location.hash = "#/vault"')
        self.abrir_vault(pg, self.SENHA)
        pg.wait_for_selector('.vault-nota-titulo', timeout=20000)
        self.assertEqual(pg.locator('.vault-nota-titulo').inner_text(), 'nota secreta')
        self.assertEqual(self.erros, [])

    def test_worker_de_avisos(self):
        node = shutil.which('node')
        if not node:
            self.skipTest('node não está instalado')
        r = subprocess.run([node, '--test', str(RAIZ / 'tests' / 'teste_push.mjs')], capture_output=True, text=True, encoding='utf-8')
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_avisos_somem_sem_a_chave(self):
        for conta in (False, True):
            with self.subTest(conta=conta):
                srv = self.servir(conta=conta)
                ctx, pg = self.contexto()
                pg.goto(srv.base)
                self.esperar(pg, 'document.readyState === "complete"')
                self.assertEqual(pg.evaluate('typeof App.push'), 'undefined')
                if not conta:
                    pg.evaluate('location.hash = "#/ajustes"')
                    pg.wait_for_selector('[data-aj-novo=lembreteModo]', state='attached')
                    self.assertEqual(pg.locator('[data-aj-push], [data-push]').count(), 0)
                self.assertEqual(self.erros, [])

    def abrir_push(self, resposta='granted'):
        srv = self.servir(push=True)
        ctx, pg = self.contexto()
        ctx.add_init_script(NAVEGADOR_PUSH + f"window.__resposta = '{resposta}';")
        pg.goto(srv.base)
        pg.wait_for_selector('#contaTela input[name=aceite]')
        pg.evaluate('App.estado.prefs.tourVisto = true; App.salvar(); App.salvarAgora()')
        pg.locator('#contaTela input[name=aceite]').check()
        pg.click('#contaTela button[type=submit]')
        pg.wait_for_selector('#contaTela', state='detached')
        return ctx, pg

    def ajustes_push(self, pg):
        pg.evaluate("location.hash = '#/ajustes'")
        pg.wait_for_selector('[data-aj-sec=tarefas]')
        pg.click('[data-aj-sec=tarefas]')
        return pg.locator('[data-push]')

    def gravados(self, pg):
        return json.loads(pg.evaluate("localStorage.getItem('teste-push') || '[]'"))

    def test_avisos_ligam_so_com_o_clique_e_saem_com_a_conta(self):
        ctx, pg = self.abrir_push()
        chave = self.ajustes_push(pg)
        self.assertFalse(chave.is_checked())
        self.assertEqual(pg.evaluate('window.__pedidos'), 0)
        self.assertEqual(self.gravados(pg), [])
        self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
        chave.click()
        self.esperar(pg, "document.querySelector('[data-push]').checked && !document.querySelector('[data-push]').disabled")
        self.assertEqual(pg.evaluate('window.__pedidos'), 1)
        self.assertEqual(pg.evaluate('[window.__inscrever.userVisibleOnly, window.__inscrever.applicationServerKey.length]'), [True, 65])
        [[acao, linha, conflito]] = self.gravados(pg)
        self.assertEqual([acao, conflito, sorted(linha)], ['upsert', 'endpoint', ['auth', 'endpoint', 'fuso', 'p256dh']])
        pg.reload()
        self.esperar(pg, "JSON.parse(localStorage.getItem('teste-push')).length === 2")
        self.assertEqual(pg.evaluate('window.__pedidos'), 0)
        self.assertEqual(self.gravados(pg)[1][1]['endpoint'], linha['endpoint'])
        self.assertTrue(self.ajustes_push(pg).is_checked())
        pg.click('[data-aj-voltar]')
        pg.click('[data-aj-sec=conta]')
        pg.click('[data-conta=sair]')
        self.esperar(pg, "JSON.parse(localStorage.getItem('teste-push')).length === 3")
        pg.wait_for_selector('#contaTela input[name=aceite]')
        self.assertEqual(self.gravados(pg)[2], ['delete', 'eq', 'user_id', '00000000-0000-4000-8000-000000000001', 'eq', 'endpoint', linha['endpoint']])
        self.assertIsNone(pg.evaluate("localStorage.getItem('teste-sub')"))
        self.assertIsNone(pg.evaluate("localStorage.getItem('organizador-push')"))
        self.assertEqual(self.erros, [])

    def test_avisos_negados_ou_recusados_ficam_desligados(self):
        ctx, pg = self.abrir_push('denied')
        self.ajustes_push(pg).click()
        pg.locator('[data-aj-push] [role=alert]').get_by_text('bloqueadas').wait_for()
        self.assertFalse(pg.locator('[data-push]').is_checked())
        self.assertEqual(self.gravados(pg), [])
        ctx, pg = self.abrir_push()
        pg.evaluate("window.__erroPush = { code: '23514' }")
        self.ajustes_push(pg).click()
        pg.locator('[data-aj-push] [role=alert]').get_by_text('não é aceito').wait_for()
        self.assertFalse(pg.locator('[data-push]').is_checked())
        self.assertIsNone(pg.evaluate("localStorage.getItem('teste-sub')"))
        self.assertEqual(self.erros, [])

    def test_inscricao_de_outra_conta_e_cancelada(self):
        ctx, pg = self.abrir_push()
        pg.evaluate("localStorage.setItem('teste-sub', JSON.stringify('https://fcm.googleapis.com/velha')); localStorage.setItem('organizador-push', JSON.stringify({ uid: 'outra', endpoint: 'https://fcm.googleapis.com/velha' }))")
        pg.reload()
        self.esperar(pg, "localStorage.getItem('teste-sub') === null && localStorage.getItem('organizador-push') === null")
        self.assertEqual(self.gravados(pg), [])

    def test_service_worker_mostra_o_aviso_e_o_toque_abre_o_item(self):
        srv = self.servir()
        try:
            nav = self.pw.chromium.launch(args=SEM_REDE, channel='chromium')
        except ErroDoNavegador:
            self.skipTest('só o Chromium completo mostra notificações sem janela')
        self.addCleanup(nav.close)
        origem = srv.base.rstrip('/')
        ctx = nav.new_context(viewport={'width': 390, 'height': 844}, locale='pt-BR')
        ctx.grant_permissions(['notifications'], origin=origem)
        pg = ctx.new_page()
        cdp = ctx.new_cdp_session(pg)
        registros = []
        cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: registros.extend(e['registrations']))
        cdp.send('ServiceWorker.enable')
        pg.goto(srv.base)
        self.esperar(pg, '!!navigator.serviceWorker.controller')
        pg.wait_for_timeout(300)
        for dados in ('{"id":"i1","titulo":"Dentista","corpo":"10:00"}', '{"id":"i1","titulo":"Dentista","corpo":"10:00"}', 'isto não é json'):
            cdp.send('ServiceWorker.deliverPushMessage', {'origin': origem, 'registrationId': registros[-1]['registrationId'], 'data': dados})
        listar = "(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => [n.title, n.body, n.tag]).sort())()"
        fim = time.monotonic() + 10
        while len(pg.evaluate(listar)) < 2 and time.monotonic() < fim:
            pg.wait_for_timeout(100)
        self.assertEqual(pg.evaluate(listar), [['AllNotes', '', 'allnotes'], ['Dentista', '10:00', 'i1']])
        pg.evaluate("window.__recados = []; navigator.serviceWorker.addEventListener('message', e => window.__recados.push(e.data))")
        ctx.service_workers[0].evaluate("""async () => {
          const n = (await self.registration.getNotifications({ tag: 'i1' }))[0];
          self.dispatchEvent(new NotificationEvent('notificationclick', { notification: n }));
        }""")
        self.esperar(pg, 'window.__recados.length === 1')
        self.assertEqual(pg.evaluate('window.__recados[0]'), {'tipo': 'abrir-lembrete', 'id': 'i1'})

    def test_toque_no_aviso_abre_o_item(self):
        ctx, pg = self.abrir_push()
        pg.evaluate("App.itens.criar({ titulo: 'item do aviso', data: App.u.hoje() }); App.salvarAgora()")
        item = pg.evaluate("App.estado.itens.find(i => i.titulo === 'item do aviso').id")
        pg.evaluate("i => history.replaceState(null, '', '#lembrete=' + i)", item)
        pg.reload()
        pg.wait_for_selector('dialog[open] input[name=titulo]')
        self.assertEqual(pg.input_value('dialog[open] input[name=titulo]'), 'item do aviso')
        self.assertNotIn('lembrete', pg.url)
        self.assertEqual(self.erros, [])


if __name__ == '__main__':
    unittest.main()
