import base64, datetime, fnmatch, functools, http.server, io, json, pathlib, re, shutil, subprocess, sys, threading, time, unittest, urllib.parse, zipfile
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
      getSession: async () => ({ data: { session: localStorage.getItem('teste-sem-sessao') ? null : { user } }, error: null }),
      getUser: async () => navigator.onLine ? { data: { user }, error: null } : { data: null, error: { status: 0, message: 'Failed to fetch' } },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: async () => ({ error: null })
    },
    rpc: async () => ({ error: null }),
    from: () => ({ select: () => consulta([]), upsert: linhas => consulta(linhas) })
  };
} };
"""

SUPABASE_NUVEM = SUPABASE_FALSO + """
const criarSemNuvem = window.supabase.createClient;
window.supabase.createClient = () => {
  const c = criarSemNuvem();
  const pedir = async corpo => {
    try {
      const r = await fetch('/nuvem', { method: 'POST', body: JSON.stringify(corpo) });
      return await r.json();
    } catch (err) { return { data: null, error: { message: 'Failed to fetch' }, status: 0 }; }
  };
  c.from = () => {
    const f = { eq: {}, in: null, gte: null, limit: 1000 };
    const q = {
      select: () => q, order: () => q,
      eq: (k, v) => { f.eq[k] = v; return q; }, in: (k, v) => { f.in = v; return q; },
      gte: (k, v) => { f.gte = v; return q; }, limit: n => { f.limit = n; return q; },
      then: (ok, ruim) => pedir({ ler: f }).then(ok, ruim)
    };
    const mudar = linha => { const c = { tipo: null, id: null }, r = { eq: (k, v) => { c[k] = v; return r; }, select: () => pedir({ gravar: [{ ...linha, tipo: c.tipo, id: c.id }], se: c.recebido_em }) }; return r; };
    return { select: () => q, update: mudar, upsert: (linhas, opc) => ({ select: () => pedir({ gravar: linhas, novas: !!opc.ignoreDuplicates }) }) };
  };
  return c;
};
"""
TIPOS_DO_BANCO = {'item', 'projeto', 'janela', 'categorias', 'prefs', 'painel', 'perfil', 'vaultmeta', 'vault', 'pasta', 'nota'}


class Banco:
    def __init__(self):
        self.linhas, self.trava, self.relogio, self.gravadas = {}, threading.Lock(), 0, 0
        self.gravar([{'tipo': 'prefs', 'id': 'geral', 'dados': {'tourVisto': True}, 'atualizado_em': '2026-01-01T00:00:00.000Z', 'apagado': False}])

    def agora(self):
        self.relogio += 1
        return (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(microseconds=self.relogio)).isoformat(timespec='microseconds')

    def quando(self, s):
        return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))

    def atender(self, pedido):
        with self.trava:
            return self.ler(pedido['ler']) if 'ler' in pedido else self.gravar(pedido['gravar'], pedido.get('se'), pedido.get('novas'))

    def ler(self, f):
        achadas = [l for l in self.linhas.values() if all(l[k] == v for k, v in f['eq'].items()) and (f['in'] is None or l['id'] in f['in'])
                   and (not f['gte'] or self.quando(l['recebido_em']) >= self.quando(f['gte']))]
        achadas.sort(key=lambda l: (l['recebido_em'], l['tipo'], l['id']))
        return {'data': achadas[:f['limit']], 'error': None, 'status': 200}

    def gravar(self, linhas, se=None, novas=False):
        if any(l['tipo'] not in TIPOS_DO_BANCO for l in linhas):
            return {'data': None, 'error': {'code': '23514', 'message': 'registros_tipo_valido'}, 'status': 400}
        if any(l['apagado'] and l['dados'] for l in linhas):
            return {'data': None, 'error': {'code': '23514', 'message': 'registros_lapide_vazia'}, 'status': 400}
        voltam = []
        self.gravadas += len(linhas)
        agora = datetime.datetime.now(datetime.timezone.utc)
        for l in linhas:
            if self.quando(l['atualizado_em']) > agora + datetime.timedelta(minutes=5):
                l = {**l, 'atualizado_em': agora.isoformat(timespec='milliseconds')}
            k, antes = (l['tipo'], l['id']), self.linhas.get((l['tipo'], l['id']))
            if antes and novas or se and (not antes or antes['recebido_em'] != se):
                continue
            if antes and self.quando(l['atualizado_em']) < self.quando(antes['atualizado_em']):
                continue
            self.linhas[k] = {'user_id': '00000000-0000-4000-8000-000000000001', **l, 'recebido_em': self.agora()}
            voltam.append({c: l[c] for c in ('tipo', 'id', 'atualizado_em')})
        return {'data': voltam, 'error': None, 'status': 200}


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

    def do_POST(self):
        corpo = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.responder(200, json.dumps(self.server.banco.atender(corpo)), 'application/json')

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
            return self.responder(200, SUPABASE_PUSH if srv.push else SUPABASE_NUVEM if srv.banco else SUPABASE_FALSO, js)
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
    def __init__(self, conta=False, redireciona=True, push=False, banco=None):
        super().__init__(('127.0.0.1', 0), Nuvem)
        self.conta, self.redireciona, self.push, self.banco = conta or push or bool(banco), redireciona, push, banco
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

    def abrir(self, largura, **opc):
        ctx = self.nav.new_context(viewport={'width': largura, 'height': 844}, locale='pt-BR', service_workers='block', **opc)
        self.addCleanup(ctx.close)
        pg = ctx.new_page()
        self.erros = []
        pg.on('pageerror', lambda e: self.erros.append(str(e)))
        pg.route('**/js/config.js*', lambda r: r.fulfill(body=CONFIG_LOCAL, content_type='text/javascript'))
        pg.route('**/dados.local.js', lambda r: r.fulfill(body='', content_type='text/javascript'))
        pg.route(lambda u: not u.startswith(self.base), lambda r: r.abort())
        pg.goto(self.base + 'index.html')
        return pg

    def folha_modelos(self, pg):
        pg.wait_for_selector('.visao-notas')
        pg.evaluate('App.notas.nova()')
        self.menu_modelos(pg, 'Ver todos os modelos')

    def menu_modelos(self, pg, nome):
        pg.wait_for_selector('.visao-nota .ed-area', state='attached')
        pg.wait_for_timeout(500)
        pg.locator('[data-ed=modelos]').scroll_into_view_if_needed()
        pg.wait_for_timeout(300)
        pg.click('[data-ed=modelos]')
        pg.locator('.menu-app').get_by_role('menuitem', name=nome, exact=True).click()
        if nome == 'Ver todos os modelos':
            pg.wait_for_selector('.folha-modelos .mo-linha')

    def test_notas_alterna_entre_so_notas_e_por_pastas(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate('location.hash = "#/notas"')
                pg.wait_for_selector('.visao-notas .vazio')
                self.assertEqual(pg.locator('.nt-pasta, [data-acao=nova-pasta]').count(), 0)
                pg.evaluate('''() => { const a = App.pastas.criar({ nome: 'Casa' }); App.notas.criar({ titulo: 'dentro', pastaId: a.id }); App.notas.criar({ titulo: 'solta' }); App.emit('mudou'); }''')
                pg.wait_for_selector('.nt-linha')
                self.assertEqual([pg.locator('.nt-linha').count(), pg.locator('.nt-pasta').count()], [2, 0])
                self.assertEqual(pg.inner_text('.cabeca .subtitulo'), '2 notas')
                pg.click('[data-acao=visao]')
                pg.wait_for_selector('.nt-pasta')
                self.assertEqual(pg.locator('.nt-linha .nt-tit-txt').all_inner_texts(), ['solta'])
                self.assertEqual(pg.get_attribute('[data-acao=visao]', 'title'), 'Ver: Só notas')
                self.assertEqual(pg.evaluate('document.activeElement.dataset.acao'), 'visao')
                for alvo in pg.locator('.cabeca-ctl button, .nt-pasta a, .nt-pasta button').all():
                    self.assertGreaterEqual(alvo.bounding_box()['height'], 44 if largura == 390 else 40)
                pg.wait_for_timeout(100)
                pg.reload()
                pg.wait_for_selector('.nt-pasta')
                self.assertTrue(pg.evaluate("App.registros.paraEnvio('prefs', App.estado.prefs).notasPorPastas"))
                pg.click('.nt-pasta [data-acao=menu-pasta]')
                self.assertEqual(pg.locator('.menu-app [role=menuitem]', has_text='Excluir pasta').count(), 1)
                pg.keyboard.press('Escape')
                pg.click('.nt-pasta a')
                pg.wait_for_selector('.nt-pasta-topo')
                self.assertEqual(pg.locator('.nt-linha .nt-tit-txt').all_inner_texts(), ['dentro'])
                pg.evaluate('location.hash = "#/notas"')
                pg.click('[data-acao=nova-pasta]')
                pg.fill('dialog[open] [name=nome]', 'Trabalho')
                pg.click('dialog[open] [type=submit]')
                pg.wait_for_function('document.querySelectorAll(".nt-pasta").length === 2')
                pg.evaluate('App.busca = "dentro"; App.emit("mudou")')
                pg.wait_for_function('document.querySelectorAll(".nt-pasta").length === 0 && document.querySelectorAll(".nt-linha").length === 1')
                pg.evaluate('App.limparBusca(); App.emit("mudou")')
                pg.click('[data-acao=visao]')
                pg.wait_for_function('!document.querySelector(".nt-pasta") && !document.querySelector("[data-acao=nova-pasta]")')
                self.assertFalse(pg.evaluate('"notasPorPastas" in App.estado.prefs'))
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_modelos_aparecem_em_todo_caminho_de_nota_nova(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pasta = pg.evaluate("App.pastas.criar({ nome: 'Casa' }).id")
                item = pg.evaluate("App.itens.criar({ titulo: 'Consulta' }).id")
                botao = pg.locator('[data-ed=modelos]')
                opcoes = pg.locator('.menu-app [role=menuitem]')
                for rota in ('#/notas/nova', f'#/notas/nova/{pasta}', f'#/notas/nova/item/{item}'):
                    pg.evaluate('location.hash = "#/notas"')
                    pg.wait_for_selector('.visao-notas')
                    pg.evaluate('h => { location.hash = h; }', rota)
                    pg.wait_for_timeout(500)
                    botao.click()
                    self.assertEqual(opcoes.count(), 6)
                    pg.keyboard.press('Escape')
                pg.evaluate('location.hash = "#/notas"')
                pg.wait_for_selector('.visao-notas')
                pg.evaluate('document.activeElement.blur()')
                pg.keyboard.press('n')
                self.assertGreaterEqual(round(botao.bounding_box()['height'], 2), 44)
                pg.click('.ed-area')
                pg.keyboard.type('a')
                botao.scroll_into_view_if_needed()
                pg.wait_for_timeout(300)
                botao.click()
                opcoes.first.wait_for()
                self.assertEqual(opcoes.all_inner_texts(), ['Ver todos os modelos', 'Salvar como modelo'])
                pg.keyboard.press('Escape')
                pg.click('.ed-area')
                pg.keyboard.press('Backspace')
                pg.wait_for_timeout(800)
                pg.evaluate('h => { location.hash = h; }', f'#/notas/nova/{pasta}')
                self.esperar(pg, '!!App.rota.params.pastaId')
                antes = pg.evaluate('App.estado.notas.length')
                self.menu_modelos(pg, 'Viagem')
                self.esperar(pg, '!!App.rota.params.notaId')
                self.assertEqual(pg.evaluate('App.estado.notas.length'), antes + 1)
                nota = pg.evaluate('App.estado.notas.at(-1)')
                self.assertEqual([nota['titulo'], nota['pastaId']], ['Viagem', pasta])
                self.assertIn('## Mala', nota['texto'])
                pg.get_by_role('button', name='Desfazer', exact=True).last.click()
                self.assertEqual([pg.input_value('.nt-titulo'), pg.input_value('.nt-texto')], ['', ''])
                pg.fill('.nt-titulo', 'Meu título')
                self.menu_modelos(pg, 'Mercado')
                self.esperar(pg, 'document.querySelector(".nt-texto").value !== ""')
                self.assertEqual(pg.input_value('.nt-titulo'), 'Meu título')
                nid = pg.evaluate('App.estado.notas.at(-1).id')
                pg.evaluate('location.hash = "#/notas"')
                pg.wait_for_selector('.visao-notas')
                pg.evaluate('id => { location.hash = App.u.rotaNota(id); }', nid)
                pg.wait_for_selector('.visao-nota .ed-l')
                self.assertEqual(botao.count(), 1)
                pg.evaluate('location.hash = "#/notas"')
                pg.wait_for_selector('.visao-notas')
                pg.evaluate('h => { location.hash = h; }', f'#/notas/nova/item/{item}')
                self.menu_modelos(pg, 'Reunião')
                self.esperar(pg, "App.estado.notas.at(-1).titulo === 'Reunião'")
                self.assertEqual(pg.evaluate('App.estado.notas.at(-1).ligacoes'), [{'t': 'item', 'id': item}])
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_modelo_de_nota_pronto_e_proprio(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate('location.hash = "#/notas"')
                self.folha_modelos(pg)
                pg.click('dialog[open] [data-id=p-mercado] [data-mo=usar]')
                pg.wait_for_selector('dialog', state='detached')
                pg.wait_for_selector('.visao-nota .nt-titulo')
                self.assertEqual(pg.input_value('.nt-titulo'), 'Mercado')
                self.assertIn('## Hortifrúti\n- [ ] ', pg.input_value('.nt-texto'))
                pg.fill('.nt-titulo', 'Feira de sábado')
                pg.click('[data-ed=modo]')
                pg.fill('.nt-texto', '- [ ] banana <b>x</b>')
                pg.click('[data-ed=modo]')
                self.menu_modelos(pg, 'Salvar como modelo')
                pg.evaluate('location.hash = "#/notas"')
                pg.wait_for_selector('.nt-linha')
                self.assertEqual(pg.locator('.nt-linha').count(), 1)
                self.assertEqual(pg.evaluate('App.notas.ativas().length'), 1)
                self.folha_modelos(pg)
                meu = pg.locator('dialog[open] .mo-linha', has_text='Feira de sábado')
                meu.locator('[data-mo=usar]').click()
                pg.wait_for_selector('dialog', state='detached')
                pg.wait_for_selector('.visao-nota .nt-titulo')
                self.assertEqual(pg.input_value('.nt-texto'), '- [ ] banana <b>x</b>')
                self.assertEqual(pg.evaluate('App.notas.ativas().length'), 2)
                pg.evaluate('location.hash = "#/notas"')
                self.folha_modelos(pg)
                meu.locator('[data-mo=editar]').click()
                pg.wait_for_selector('dialog', state='detached')
                pg.wait_for_selector('.visao-nota .nt-titulo')
                self.assertTrue(pg.locator('.nt-onde-campo').is_hidden())
                self.assertEqual(pg.locator('[data-ed=modelos]').count(), 0)
                pg.click('.ed-area')
                pg.keyboard.press('Control+a')
                pg.keyboard.type('mudado')
                pg.evaluate('location.hash = "#/notas"')
                self.folha_modelos(pg)
                self.assertEqual(pg.evaluate('App.estado.notas.filter(n => n.modelo).map(n => n.texto)'), ['- [ ] mudado'])
                meu.locator('[data-mo=excluir]').click()
                meu.wait_for(state='detached')
                pg.locator('.toast-acao').last.click()
                meu.wait_for()
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    AMOSTRAS = [
        '', ' ', '\n', '\n\n\n', 'uma linha', 'linha com espaço no fim  \noutra\t', '  recuo\n\ttab', 'fim com quebra\n',
        '# Título\n## Sub\n### Três\n###### Seis', '#hashtag\n#', '## Fechado ##', '# C#', '**negrito** e *itálico* e ~~riscado~~ e `código`',
        '__negrito__ e _itálico_ e ***os dois*** e **_misto_**', 'snake_case_nome e 2*3*4 e a * b * c', '**não fecha', '\\*barra\\*', '**a *b* c** d*e*f',
        '- um\n- dois\n- três', '* um\n+ dois', '1. um\n2. dois\n10) dez', '1. um\n1. um\n1. um', '- [ ] fazer\n- [x] feito\n- [X] Feito\n- [ ] ', '-  dois espaços\n-\n- ',
        '- pai\n  - filho\n    - neto\n  1. num\n- [ ] caixa\n  - [x] dentro\n    texto solto', '\t- tab\n\t\t- tab tab', '> citação\n> outra\n>> dupla\n> - item\n> # título', '>sem espaço',
        '---\n***\n___', 'a\n---\nb', '> ---', '```\ncódigo **cru**\n  - recuo\n```', '```js\nlet a = 1;\n```\ndepois', '~~~\n```\n~~~', '```\nsem fechar\n- [ ] x', '> ```\n> cod\n> ```\nfora',
        '- item\n  ```\n  cod\n  ```', '| a | b |\n|---|:-:|\n| 1 | **2** |', '![imagem](https://exemplo.com/a.png)', '[link](https://exemplo.com/a_b*c?x=1&y=2) fim', '[a [b] c](https://exemplo.com)',
        'https://exemplo.com/a_b_c. E mailto:a@b.co, fim', '[https://exemplo.com](https://exemplo.com)', '[**forte** e _fraco_](https://exemplo.com)', '**[x](https://exemplo.com)**', '[ruim](javascript:alert(1))',
        '<b>html</b> & &amp; <script>alert(1)</script>', '<img src=x onerror=alert(1)>', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'antes\nhttps://youtu.be/dQw4w9WgXcQ\ndepois', '> https://vimeo.com/123',
        'nbsp\u00a0aqui e emoji \U0001f468\u200d\U0001f469 e \u202e rtl', '`a` `` b `` ```c```', '** a ** e * b *', '*a***b**', '**a***b*', '~~a **b~~ c**', '=====\nTítulo setext', '[^1]: nota\n: definição', 'dois  espaços   três',
    ]

    def nota(self, pg, texto, titulo='n'):
        pg.evaluate('''([titulo, texto]) => { document.querySelector(".nt-texto")?.classList.add("velha"); const n = App.notas.criar({ titulo, texto }); App.salvarAgora(); location.hash = App.u.rotaNota(n.id); }''', [titulo, texto])
        pg.wait_for_function('t => { const c = document.querySelector(".nt-texto:not(.velha)"); return c && c.value === t; }', arg=texto)
        return pg.locator('.ed-area')

    def salvo(self, pg):
        pg.evaluate('dispatchEvent(new Event("pagehide"))')
        return pg.evaluate('App.estado.notas[App.estado.notas.length - 1].texto')

    def selecionar(self, pg, termo):
        pg.evaluate('''termo => {
          const area = document.querySelector('.ed-area'); area.focus();
          const anda = document.createTreeWalker(area, NodeFilter.SHOW_TEXT); let n;
          while ((n = anda.nextNode())) { const i = n.data.indexOf(termo); if (i >= 0) { getSelection().setBaseAndExtent(n, i, n, i + termo.length); return; } }
          throw new Error('sem ' + termo);
        }''', termo)

    def colar(self, pg, tipos):
        pg.evaluate('''tipos => { const d = new DataTransfer(); for (const t in tipos) d.setData(t, tipos[t]);
          document.querySelector('.ed-area').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }''', tipos)

    def test_editor_visual_ida_e_volta_sem_mudar_o_texto(self):
        pg = self.abrir(1440)
        for texto in self.AMOSTRAS + ['\n'.join(self.AMOSTRAS), '\n\n'.join(reversed(self.AMOSTRAS))]:
            with self.subTest(texto=texto[:60]):
                area = self.nota(pg, texto)
                antes = pg.evaluate('JSON.stringify(App.estado.notas)')
                self.assertTrue(area.is_visible())
                area.focus()
                pg.keyboard.press('Control+End')
                pg.keyboard.press('ArrowUp')
                pg.keyboard.press('Control+Home')
                pg.click('[data-ed=modo]')
                self.assertEqual(pg.input_value('.nt-texto'), texto)
                pg.click('[data-ed=modo]')
                pg.evaluate('location.hash = "#/notas"')
                pg.wait_for_selector('.visao-notas')
                self.assertEqual(pg.evaluate('JSON.stringify(App.estado.notas)'), antes)
        self.assertEqual(self.erros, [])

    def test_editor_visual_editar_uma_linha_nao_mexe_nas_outras(self):
        pg = self.abrir(1440)
        for texto in self.AMOSTRAS:
            with self.subTest(texto=texto[:60]):
                area = self.nota(pg, 'começo\n' + texto + '\n\nfim')
                area.focus()
                pg.keyboard.press('Control+Home')
                pg.keyboard.press('End')
                pg.keyboard.type(' novo')
                self.selecionar(pg, 'começo')
                pg.keyboard.press('Control+b')
                self.assertEqual(self.salvo(pg), '**começo** novo\n' + texto + '\n\nfim')
                for _ in range(6):
                    pg.keyboard.press('Control+z')
                self.assertEqual(self.salvo(pg), 'começo\n' + texto + '\n\nfim')
        self.assertEqual(self.erros, [])

    def test_editor_visual_toda_linha_aguenta_edicao(self):
        pg = self.abrir(1440)
        for texto in self.AMOSTRAS:
            with self.subTest(texto=texto[:60]):
                self.nota(pg, texto)
                for i in range(pg.locator('.ed-area > .ed-l').count()):
                    pg.evaluate('''i => { const el = document.querySelectorAll('.ed-area > .ed-l')[i]; document.querySelector('.ed-area').focus();
                      const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }''', i)
                    visto = pg.evaluate('i => document.querySelectorAll(".ed-area > .ed-l")[i].textContent', i)
                    pg.keyboard.type('Zq')
                    self.assertEqual(pg.evaluate('i => document.querySelectorAll(".ed-area > .ed-l")[i].textContent', i), visto + 'Zq')
                    pg.keyboard.press('Backspace')
                    pg.keyboard.press('Backspace')
                letras = lambda t: re.sub(r'[\s*_~`]', '', t)
                self.assertEqual(letras(self.salvo(pg)), letras(texto))
        self.assertEqual(self.erros, [])

    def test_editor_visual_barra_e_atalhos(self):
        for largura in (390, 768, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                area = self.nota(pg, 'arroz\nfeijão\ncafé')
                botao = lambda b: pg.locator(f'[data-edb={b}]')
                area.focus()
                botao('h1').wait_for()
                pg.keyboard.press('Shift+Tab')
                pg.keyboard.press('ArrowRight')
                self.assertEqual(pg.evaluate('document.activeElement.dataset.edb'), 'h2')
                area.focus()
                self.selecionar(pg, 'arroz')
                botao('b').click()
                self.assertEqual(botao('b').get_attribute('aria-pressed'), 'true')
                botao('i').click()
                self.assertEqual(self.salvo(pg), '**_arroz_**\nfeijão\ncafé')
                botao('b').click()
                botao('i').click()
                self.assertEqual(self.salvo(pg), 'arroz\nfeijão\ncafé')
                for b, pre in (('h1', '# '), ('h2', '## '), ('ul', '- '), ('ol', '1. '), ('task', '- [ ] ')):
                    botao(b).click()
                    self.assertEqual(self.salvo(pg), pre + 'arroz\nfeijão\ncafé')
                    self.assertEqual(botao(b).get_attribute('aria-pressed'), 'true')
                    self.assertEqual(pg.locator('.ed-barra [aria-pressed=true]').count(), 1)
                botao('task').click()
                self.assertEqual(self.salvo(pg), 'arroz\nfeijão\ncafé')
                pg.keyboard.press('Control+a')
                botao('ol').click()
                self.assertEqual(self.salvo(pg), '1. arroz\n2. feijão\n3. café')
                pg.keyboard.press('Control+Shift+Digit8')
                self.assertEqual(self.salvo(pg), '- arroz\n- feijão\n- café')
                pg.keyboard.press('Control+b')
                self.assertEqual(self.salvo(pg), '- **arroz**\n- **feijão**\n- **café**')
                botao('desfazer').click()
                botao('desfazer').click()
                self.assertEqual(self.salvo(pg), '1. arroz\n2. feijão\n3. café')
                pg.keyboard.press('Control+Shift+z')
                self.assertEqual(self.salvo(pg), '- arroz\n- feijão\n- café')
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_editor_visual_digitar_listas_negrito_e_caixas(self):
        pg = self.abrir(1440)
        area = self.nota(pg, '')
        area.focus()
        pg.keyboard.press('Control+Alt+Digit1')
        pg.keyboard.type('Compras')
        pg.keyboard.press('Enter')
        pg.keyboard.press('Control+Shift+Digit9')
        pg.keyboard.type('leite')
        pg.keyboard.press('Enter')
        pg.keyboard.type('pão ')
        pg.keyboard.press('Control+i')
        pg.keyboard.type('fresco')
        pg.keyboard.press('Control+i')
        pg.keyboard.type(' hoje')
        pg.keyboard.press('Enter')
        pg.keyboard.press('Enter')
        pg.keyboard.type('1. um')
        pg.keyboard.press('Enter')
        pg.keyboard.type('dois')
        self.assertEqual(self.salvo(pg), '# Compras\n- [ ] leite\n- [ ] pão *fresco* hoje\n1. um\n2. dois')
        caixa = pg.locator('.ed-l[data-t=task]').first
        caixa.click(position={'x': 10, 'y': 12})
        self.assertEqual(self.salvo(pg).split('\n')[1], '- [x] leite')
        self.assertIn('Tarefa concluída', pg.inner_text('[data-caixa]'))
        self.selecionar(pg, 'leite')
        pg.keyboard.press('Control+Enter')
        self.assertEqual(self.salvo(pg).split('\n')[1], '- [ ] leite')
        self.assertEqual(self.erros, [])

    def test_editor_visual_enter_e_apagar_entre_linhas(self):
        pg = self.abrir(1440)
        area = self.nota(pg, '__um__ dois\n```\ncod\n```\n1. a\n2. b\n3. c')
        self.selecionar(pg, ' dois')
        pg.keyboard.press('ArrowLeft')
        pg.keyboard.press('Enter')
        self.assertEqual(self.salvo(pg), '**um**\n dois\n```\ncod\n```\n1. a\n2. b\n3. c')
        pg.keyboard.press('Backspace')
        self.assertEqual(self.salvo(pg), '**um** dois\n```\ncod\n```\n1. a\n2. b\n3. c')
        self.selecionar(pg, 'a')
        pg.keyboard.press('ArrowRight')
        pg.keyboard.press('Enter')
        pg.keyboard.type('novo')
        self.assertTrue(self.salvo(pg).endswith('1. a\n2. novo\n3. b\n4. c'))
        pg.keyboard.press('Home')
        pg.keyboard.press('Backspace')
        self.assertTrue(self.salvo(pg).endswith('1. a\nnovo\n1. b\n2. c'))
        self.selecionar(pg, 'a')
        pg.keyboard.press('ArrowLeft')
        pg.keyboard.press('Backspace')
        pg.keyboard.press('Backspace')
        self.assertIn('```\ncod\n```', self.salvo(pg))
        pg.keyboard.press('Backspace')
        self.assertEqual(self.salvo(pg), '**um** dois\na\nnovo\n1. b\n2. c')
        pg.keyboard.press('Control+z')
        self.assertIn('```\ncod\n```', self.salvo(pg))
        pg.keyboard.press('Control+a')
        pg.keyboard.type('x')
        self.assertEqual(self.salvo(pg), 'x')
        pg.keyboard.press('Control+z')
        pg.keyboard.press('Control+z')
        self.assertIn('**um** dois\n```\ncod\n```', self.salvo(pg))
        self.assertEqual(self.erros, [])

    def test_editor_visual_colar_html_e_limpo(self):
        pg = self.abrir(1440)
        area = self.nota(pg, '')
        pg.evaluate('window.__xss = 0')
        ruim = ('<meta charset="utf-8"><style>p{color:red}</style><h2 onclick="__xss=1"><b>Lista</b></h2><script>__xss=1</script>'
                '<p style="color:red">Oi <b>forte</b> e <span style="font-style:italic">leve</span> <a href="javascript:__xss=1">ruim</a> <a href="https://exemplo.com/a(b)">bom</a></p>'
                '<img src=x onerror="__xss=1"><svg onload="__xss=1"><a href="https://x.co">s</a></svg><iframe srcdoc="<script>parent.__xss=1</script>"></iframe>'
                '<ul><li><p>um</p><ul><li>dentro</li></ul></li><li><input type="checkbox" checked>feito</li></ul><ol><li>a</li><li>b</li></ol>'
                '<table><tr><td>x</td><td>y</td></tr></table><pre>cod\n  x</pre>&lt;img src=x onerror=__xss=1&gt;')
        area.focus()
        self.colar(pg, {'text/html': ruim, 'text/plain': 'x'})
        self.assertEqual(self.salvo(pg), '## Lista\n\nOi **forte** e *leve* ruim [bom](https://exemplo.com/a%28b%29)\n\n- um\n  - dentro\n- [x] feito\n\n1. a\n2. b\n\nx | y\n\n```\ncod\n  x\n```\n\n<img src=x onerror=__xss=1>')
        self.assertEqual(pg.locator('.ed-area :is(script, img, iframe, style, svg:not(.md-video svg), [onclick], [onerror], [onload])').count(), 0)
        self.colar(pg, {'text/x-allnotes': '<img src=x onerror=__xss=1> [z](javascript:__xss=1)'})
        self.colar(pg, {'text/html': '<b><img src=x onerror=__xss=1>' + '<div>' * 20000, 'text/plain': 'fundo'})
        pg.wait_for_timeout(200)
        self.assertEqual(pg.evaluate('__xss'), 0)
        self.assertEqual(pg.locator('.ed-area :is(script, img, iframe)').count(), 0)
        hrefs = pg.eval_on_selector_all('.ed-area a', 'v => v.map(a => a.getAttribute("href"))')
        self.assertTrue(all(h.startswith('https://') for h in hrefs), hrefs)
        self.assertEqual(self.erros, [])

    def test_editor_visual_copiar_e_colar_por_dentro(self):
        pg = self.abrir(1440)
        texto = '## Lista\n- [x] **pão** e [link](https://exemplo.com)\n```\ncod\n  recuo\n```\n1. fim'
        area = self.nota(pg, texto)
        area.focus()
        pg.keyboard.press('Control+a')
        dados = pg.evaluate('''() => { const d = new DataTransfer(); document.querySelector('.ed-area').dispatchEvent(new ClipboardEvent('cut', { clipboardData: d, bubbles: true, cancelable: true }));
          return Object.fromEntries([...d.types].map(t => [t, d.getData(t)])); }''')
        self.assertEqual(self.salvo(pg), '')
        self.assertEqual(dados['text/plain'].split('\n')[:2], ['Lista', '- [x] pão e link'])
        self.colar(pg, dados)
        self.assertEqual(self.salvo(pg), texto)
        pg.evaluate('location.hash = "#/notas"')
        area = self.nota(pg, '- [ ] ')
        area.focus()
        self.colar(pg, {'text/plain': 'leite\r\npão\ncafé'})
        self.assertEqual(self.salvo(pg), '- [ ] leite\n- [ ] pão\n- [ ] café')
        self.assertEqual(self.erros, [])

    def test_editor_visual_link(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                self.nota(pg, 'veja o site hoje\nhttps://exemplo.com')
                self.selecionar(pg, 'site')
                pg.click('[data-edb=a]')
                for ruim in ('javascript:alert(1)', 'semponto', 'data:text/html,x', ' '):
                    pg.fill('dialog[open] [name=url]', ruim)
                    pg.click('dialog[open] [type=submit]')
                    self.assertEqual(pg.locator('dialog[open]').count(), 1)
                pg.fill('dialog[open] [name=url]', 'exemplo.com.br/a?b=1&c=2')
                pg.click('dialog[open] [type=submit]')
                pg.wait_for_selector('dialog', state='detached')
                self.assertEqual(self.salvo(pg), 'veja o [site](https://exemplo.com.br/a?b=1&c=2) hoje\nhttps://exemplo.com')
                pg.wait_for_function('document.activeElement.classList.contains("ed-area")')
                pg.keyboard.type('!')
                self.selecionar(pg, 'site')
                pg.click('[data-edb=a]')
                self.assertEqual(pg.input_value('dialog[open] [name=url]'), 'https://exemplo.com.br/a?b=1&c=2')
                pg.click('dialog[open] [data-tirar]')
                pg.wait_for_selector('dialog', state='detached')
                self.assertIn('veja o site', self.salvo(pg))
                self.assertNotIn('](', self.salvo(pg))
                self.assertEqual(self.erros, [])

    def test_editor_visual_nota_enorme_fica_em_texto_e_limite_segura(self):
        pg = self.abrir(1440)
        enorme = 'x' * 20001 + '\n**a**'
        self.nota(pg, enorme)
        self.assertTrue(pg.locator('.nt-texto').is_visible())
        self.assertTrue(pg.locator('[data-grande]').is_visible())
        self.assertFalse(pg.locator('[data-ed=modo]').is_visible())
        pg.evaluate('location.hash = "#/notas"')
        cheia = '\n'.join(['y' * 190] * 1036)
        area = self.nota(pg, cheia)
        self.assertTrue(area.is_visible())
        area.focus()
        self.colar(pg, {'text/plain': 'z' * 5000})
        self.assertIn('não coube', pg.inner_text('[data-erro]'))
        self.assertEqual(self.salvo(pg), cheia)
        self.assertEqual(self.erros, [])

    def test_editor_visual_html_estranho_do_navegador_vira_linhas(self):
        pg = self.abrir(1440)
        area = self.nota(pg, '- [x] __um__\n```\ncod\n```\ndois')
        area.focus()
        pg.evaluate('''() => { const a = document.querySelector('.ed-area'), l = a.querySelectorAll('.ed-l');
          l[0].insertAdjacentHTML('beforeend', '<div>tres<br>quatro</div>'); a.append('solto'); a.insertAdjacentHTML('beforeend', '<p><b>cinco</b></p>');
          a.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); }''')
        self.assertEqual(self.salvo(pg), '- [x] **um**\ntres\nquatro\n```\ncod\n```\ndois\nsolto\n**cinco**')
        pg.evaluate('''() => { const a = document.querySelector('.ed-area'); a.innerHTML = ''; a.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' })); }''')
        self.assertEqual(self.salvo(pg), '')
        pg.keyboard.press('Control+z')
        self.assertEqual(self.salvo(pg), '- [x] __um__\n```\ncod\n```\ndois')
        self.assertEqual(self.erros, [])

    def test_editor_visual_nao_apaga_nem_troca_o_que_a_pessoa_nao_pediu(self):
        pg = self.abrir(1440)
        def caso(texto, linha, fim, teclas):
            self.nota(pg, texto)
            pg.evaluate('''([i, fim]) => { const a = document.querySelector('.ed-area'), el = a.children[i]; a.focus();
              const r = document.createRange(); r.selectNodeContents(el); r.collapse(!fim); getSelection().removeAllRanges(); getSelection().addRange(r); }''', [linha, fim])
            for t in teclas:
                pg.keyboard.press(t)
            return self.salvo(pg)
        cod = '```\nsenha\n```'
        self.assertEqual(caso(f'antes\n{cod}\n\nfim', 2, False, ['Backspace']), f'antes\n{cod}\nfim')
        self.assertEqual(caso(f'antes\n\n{cod}\nfim', 1, False, ['Delete']), f'antes\n{cod}\nfim')
        self.assertEqual(caso(f'a\n{cod}\nb', 2, False, ['Backspace']), f'a\n{cod}\nb')
        self.assertEqual(caso(f'a\n{cod}\nb', 2, False, ['Backspace', 'Backspace']), 'a\nb')
        self.assertEqual(caso(f'a\n{cod}\nb', 0, True, ['Delete', 'ArrowLeft', 'End', 'Delete']), f'a\n{cod}\nb')
        self.assertEqual(caso(cod, 0, False, ['Delete']), cod)
        self.assertEqual(caso('topo\n```\nmeio\nfim', 3, True, ['Backspace']), 'topo\n```\nmeio\nfi')
        self.assertEqual(caso('a\nb\n5. x\n6. y', 0, True, ['Delete']), 'ab\n5. x\n6. y')
        self.assertEqual(caso('1998. nasci\n2004. escola\n2016. fim', 0, True, ['Enter']), '1998. nasci\n1999. \n2004. escola\n2016. fim')
        self.assertEqual(caso('1. a\n1. b\n1. c', 0, True, ['Enter']), '1. a\n1. \n1. b\n1. c')
        self.assertEqual(caso('1. a\n2. b\n3. c\n4. d', 1, False, ['Shift+ArrowDown', 'Delete']), '1. a\n2. c\n3. d')
        self.assertEqual(caso('1. a\n2. b\n3. c', 0, False, ['Enter']), '1. \n2. a\n3. b\n4. c')
        self.assertEqual(self.erros, [])

    def test_editor_visual_colar_linhas_no_comeco_nao_mexe_na_linha(self):
        pg = self.abrir(1440)
        def caso(texto, linha, tipos):
            self.nota(pg, texto).focus()
            pg.evaluate('i => getSelection().collapse(document.querySelector(".ed-area").children[i].firstChild, 0)', linha)
            self.colar(pg, tipos)
            r = self.salvo(pg)
            pg.keyboard.press('Control+z')
            self.assertEqual(self.salvo(pg), texto)
            return r
        meu = lambda md: {'text/x-allnotes': md}
        self.assertEqual(caso('- [ ] pão\n- [x] café', 1, meu('- [x] leite\n')), '- [ ] pão\n- [x] leite\n- [x] café')
        self.assertEqual(caso('- [x] pão', 0, meu('- [ ] a\n- [x] b')), '- [ ] a\n- [x] b\n- [x] pão')
        self.assertEqual(caso('## Título', 0, meu('um texto\n')), 'um texto\n## Título')
        self.assertEqual(caso('- [x] pão', 0, meu('```\nx\n```')), '```\nx\n```\n- [x] pão')
        self.assertEqual(caso('- pão', 0, meu('---')), '---\n- pão')
        self.assertEqual(caso('um texto', 0, meu('- [ ] a\n- [ ] b')), '- [ ] a\n- [ ] b\num texto')
        self.assertEqual(caso('- [x] pão', 0, {'text/html': '<ul><li>a</li><li>b</li></ul>'}), '- a\n- b\n- [x] pão')
        self.assertEqual(caso('- [x] pão', 0, {'text/html': '<p>a</p>', 'text/plain': 'a'}), '- [x] apão')
        self.assertEqual(caso('## Título', 0, {'text/html': '<h2>Outro</h2><p>corpo</p>'}), '## Outro\n\ncorpo\n## Título')
        self.assertEqual(caso('## Título', 0, {'text/html': '<meta name="allnotes" content="um texto&#10;"><p>um texto</p>'}), 'um texto\n## Título')
        self.assertEqual(caso('- [x] pão', 0, {'text/plain': 'leite\novos\n'}), '- [ ] leite\n- [ ] ovos\n- [x] pão')
        self.assertEqual(caso('- [x] pão', 0, {'text/plain': 'leite '}), '- [x] leite pão')
        self.assertEqual(caso('1. a\n2. b\n3. c', 1, {'text/plain': 'x\ny'}), '1. a\n2. x\n3. y\n4. b\n5. c')
        self.assertEqual(caso('1998. a\n2004. b', 1, meu('2001. x\n')), '1998. a\n2001. x\n2004. b')
        self.assertEqual(caso('um\ndois', 1, meu('a\nb')), 'um\na\nbdois')
        self.assertEqual(self.erros, [])

    def test_editor_visual_backspace_no_bloco_nao_sai_da_nota(self):
        pg = self.abrir(1440)
        self.nota(pg, 'outra')
        for tecla in ('Backspace', 'Delete'):
            self.nota(pg, 'a\n```\nx\n```\nb').focus()
            rota = pg.evaluate('location.hash')
            pg.evaluate('getSelection().collapse(document.querySelector(".ed-bloco code").firstChild, 0)')
            pg.keyboard.press(tecla)
            self.assertEqual(self.salvo(pg), 'a\n```\nx\n```\nb')
            self.assertEqual(pg.locator('.ed-escolhido').count(), 1)
            pg.keyboard.press(tecla)
            self.assertEqual(self.salvo(pg), 'a\n\nb')
            self.assertEqual(pg.evaluate('location.hash'), rota)
        self.assertEqual(self.erros, [])

    def test_editor_visual_caixa_em_selecao_mista_guarda_a_feita(self):
        pg = self.abrir(1440)
        self.nota(pg, '- [x] feito\n- [ ] falta\nnovo').focus()
        pg.keyboard.press('Control+a')
        pg.click('[data-edb=task]')
        self.assertEqual(self.salvo(pg), '- [x] feito\n- [ ] falta\n- [ ] novo')
        self.assertEqual(self.erros, [])

    def test_editor_visual_negrito_liga_e_desliga_em_linha_com_simbolos(self):
        pg = self.abrir(1440)
        for texto in ('[https://exemplo.com](https://exemplo.com)', 'ver [a [b] c](https://exemplo.com)', '- [x] [https://a.com](https://a.com)'):
            pre = '- [x] ' if texto.startswith('- [x] ') else ''
            for botao, sinal in (('b', '**'), ('i', '*')):
                with self.subTest(texto=texto, botao=botao):
                    self.nota(pg, texto).focus()
                    pg.keyboard.press('Control+a')
                    for vez in range(4):
                        pg.click(f'[data-edb={botao}]')
                        ligado = vez % 2 == 0
                        self.assertEqual(self.salvo(pg), pre + sinal + texto[len(pre):] + sinal if ligado else texto)
                        self.assertEqual(pg.get_attribute(f'[data-edb={botao}]', 'aria-pressed'), 'true' if ligado else 'false')
        self.nota(pg, '**[https://a.com](https://a.com)**\noutra').focus()
        pg.keyboard.press('Control+a')
        pg.click('[data-edb=b]')
        self.assertEqual(self.salvo(pg), '**[https://a.com](https://a.com)**\n**outra**')
        pg.click('[data-edb=b]')
        self.assertEqual(self.salvo(pg), '[https://a.com](https://a.com)\noutra')
        self.assertEqual(self.erros, [])

    def test_editor_visual_barra_cabe_no_celular(self):
        for largura in (375, 390):
            pg = self.abrir(largura)
            self.nota(pg, 'oi').focus()
            pg.locator('[data-edb=h1]').wait_for()
            pg.wait_for_function('() => !document.getAnimations().length')
            m = pg.evaluate('''() => { const b = document.querySelector('.ed-barra'), r = [...b.children].map(x => x.getBoundingClientRect());
              return [b.scrollWidth <= b.clientWidth, r[0].left >= 0, r.at(-1).right <= innerWidth, Math.min(...r.map(x => x.width)) >= 40, Math.min(...r.map(x => x.height)) >= 44]; }''')
            self.assertEqual(m, [True] * 5)

    def test_editor_visual_colar_guarda_simbolos_e_quebras(self):
        pg = self.abrir(1440)
        for colado in ('- 5 graus', '# 12', '2. lugar', '> maior'):
            self.nota(pg, 'temp: ').focus()
            pg.keyboard.press('Control+End')
            self.colar(pg, {'text/plain': colado})
            self.assertEqual(self.salvo(pg), 'temp: ' + colado)
        for html, certo in (('<div style="white-space:pre-wrap">um  dois\ntrês\n\nquatro</div>', 'um  dois\ntrês\n\nquatro'),
                            ('<div style="white-space:pre"><div>def f():</div><div><span>    return 1</span></div></div>', 'def f():\n    return 1'),
                            ('<pre>a\n```\nb</pre>', '~~~\na\n```\nb\n~~~'), ('<div>a</div><div><br></div><div>b</div>', 'a\n\nb')):
            self.nota(pg, '').focus()
            self.colar(pg, {'text/html': html, 'text/plain': 'x'})
            self.assertEqual(self.salvo(pg), certo)
        self.assertEqual(self.erros, [])

    def test_modelos_prontos_em_grupos_e_fileira_curta(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate('location.hash = "#/notas"')
                self.folha_modelos(pg)
                self.assertEqual(pg.locator('.folha-modelos .mo-linha').count(), 15)
                self.assertEqual(pg.locator('.folha-modelos .ghead').count(), 5)
                ids = pg.eval_on_selector_all('.folha-modelos .mo-linha', 'v => v.map(x => x.dataset.id)')
                self.assertEqual(len(set(ids)), 15)
                pg.click('.folha-modelos [data-fechar]')
                pg.wait_for_selector('dialog', state='detached')
                for i in ids:
                    pg.evaluate('location.hash = "#/notas"')
                    self.folha_modelos(pg)
                    pg.click(f'.folha-modelos [data-id={i}] .mo-usar')
                    pg.wait_for_selector('dialog', state='detached')
                    pg.wait_for_function('App.rota.params.notaId === App.estado.notas[App.estado.notas.length - 1].id && !!document.querySelector(".visao-nota .ed-l")')
                    self.assertEqual(pg.locator('.ed-l[data-t=p]', has_text='#').count(), 0)
                pg.evaluate('''for (let i = 0; i < 9; i++) App.notas.criar({ titulo: 'Meu ' + i, texto: '', modelo: { tipo: 'tarefa', subtarefas: ['a'], categoria: '', subcategoria: '', prioridade: 'nenhuma' } })''')
                pg.evaluate('location.hash = "#/janela/tarefas"')
                pg.wait_for_function('App.rota.visao === "lista"')
                pg.evaluate('App.criarAqui.fazer()')
                pg.click('dialog[open] [data-modelos-gerir]')
                self.assertEqual(pg.locator('.folha-modelos .mo-linha').count(), 22)
                pg.click('.folha-modelos [data-id=p-prova] .mo-usar')
                self.assertEqual(pg.input_value('dialog.folha:not(.folha-modelos) [name=titulo]'), 'Estudar para prova')
                self.assertEqual(self.erros, [])

    def modelo_de_tarefa(self, pg, nome):
        pg.click('dialog[open] [data-modelos-gerir]')
        pg.locator('.folha-modelos .mo-usar', has_text=nome).first.click()
        pg.wait_for_selector('.folha-modelos', state='detached')

    def test_modelo_de_tarefa_salvar_criar_editar_e_excluir(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
                self.modelo_de_tarefa(pg, 'Mercado')
                self.modelo_de_tarefa(pg, 'Viagem')
                self.assertEqual(pg.input_value('dialog[open] input[name=titulo]'), 'Viagem')
                subs = pg.input_value('dialog[open] textarea[name=subtarefas]').split('\n')
                self.assertEqual(len(subs), 5)
                self.assertIn('Fazer a mala', subs)
                for alvo in pg.locator('dialog[open] .mo-fileira button').all():
                    self.assertGreaterEqual(alvo.bounding_box()['height'], 44)
                pg.keyboard.press('Escape')
                pg.click('dialog[open] [data-descartar]')
                pg.wait_for_selector('dialog', state='detached')
                pg.evaluate('''App.itens.criar({ titulo: 'Churrasco', notas: 'na casa da Ana', prioridade: 'alta', subtarefas: [{ t: 'carvão', feito: true }, { t: 'gelo', feito: false }] })''')
                pg.evaluate("App.abrirItem(App.itens.tarefas().find(i => i.titulo === 'Churrasco'))")
                self.assertEqual(pg.locator('dialog[open] .mo-fileira').count(), 0)
                pg.click('dialog[open] [data-salvar-modelo]')
                pg.keyboard.press('Escape')
                pg.wait_for_selector('dialog', state='detached')
                pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
                self.modelo_de_tarefa(pg, 'Churrasco')
                pg.click('dialog[open] button[type=submit]')
                pg.wait_for_selector('dialog', state='detached')
                nova = pg.evaluate('App.itens.tarefas().at(-1)')
                self.assertEqual([nova['titulo'], nova['notas'], nova['prioridade']], ['Churrasco', 'na casa da Ana', 'alta'])
                self.assertEqual(nova['subtarefas'], [{'t': 'carvão', 'feito': False}, {'t': 'gelo', 'feito': False}])
                pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
                pg.click('dialog[open] [data-modelos-gerir]')
                pg.click('.folha-modelos [data-mo=editar]')
                pg.locator('dialog[open] input[name=nome]').fill('Churrasco de domingo')
                pg.locator('dialog[open] input[name=nome]').press('Enter')
                pg.locator('.folha-modelos .mo-usar', has_text='Churrasco de domingo').wait_for()
                pg.click('.folha-modelos [data-mo=excluir]')
                pg.locator('.folha-modelos .mo-dica').wait_for()
                pg.click('.folha-modelos [data-fechar]')
                pg.wait_for_selector('.folha-modelos', state='detached')
                self.assertEqual(pg.locator('dialog[open] [data-modelo], .mo-fileira [data-modelo]').count(), 0)
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_modelo_sobrevive_a_validacao_e_ao_recarregar(self):
        pg = self.abrir(390)
        bom = pg.evaluate('''App.registros.validar('nota', { id: 'n1', titulo: 'x', texto: '', modelo: { tipo: 'tarefa', subtarefas: ['a', 2, '', 'b'.repeat(900)], categoria: 5, prioridade: 'urgente', intruso: 1 } }).modelo''')
        self.assertEqual(bom, {'tipo': 'tarefa', 'subtarefas': ['a', 'b' * 500], 'categoria': '', 'subcategoria': '', 'prioridade': 'nenhuma'})
        for ruim in ('"nota"', '{ tipo: "outro" }', 'null', '[]'):
            self.assertNotIn('modelo', pg.evaluate(f"App.registros.validar('nota', {{ id: 'n1', titulo: 'x', modelo: {ruim} }})"))
        pg.evaluate('''App.notas.criar({ titulo: 'guardado', texto: 't', modelo: { tipo: 'nota' } })''')
        pg.wait_for_timeout(100)
        pg.reload()
        pg.wait_for_selector('#view h1')
        self.assertEqual(pg.evaluate("App.estado.notas.map(n => [n.titulo, n.modelo])"), [['guardado', {'tipo': 'nota'}]])
        self.assertEqual(pg.evaluate("App.registros.paraEnvio('nota', App.estado.notas[0]).modelo"), {'tipo': 'nota'})
        self.assertEqual(pg.evaluate('App.notas.ativas().length'), 0)

    def test_telas_abrem(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            for rota in ('inicio', 'calendario', 'gastos', 'notas', 'habitos', 'quadros', 'vault', 'ajustes', 'lixeira'):
                with self.subTest(largura=largura, rota=rota):
                    pg.evaluate('r => location.hash = "#/" + r', rota)
                    pg.wait_for_timeout(200)
                    self.assertEqual(pg.evaluate('App.rota.visao'), rota)
                    self.assertTrue(pg.locator('#view h1').count())
                    self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            self.assertEqual(self.erros, [])

    AREAS = [('janela/tarefas', '.tarefa', 'itens'), ('janela/projetos', '.cartao-projeto[data-id]', 'projetos'), ('gastos', '.gs-linha', 'itens'),
             ('notas', '.nt-linha', 'notas'), ('habitos', '.hab', 'habitos'), ('quadros', '.qd-linha', 'quadros')]

    def semear_lote(self, pg):
        pg.evaluate("""() => { const h = App.u.hoje();
          App.estado.itens = []; App.estado.projetos = []; App.estado.notas = []; App.estado.habitos = []; App.estado.quadros = [];
          ['alfa um', 'alfa dois', 'beta um', 'beta dois'].forEach(n => {
            App.itens.criar({ titulo: n, data: h, valorMin: 10, valorMax: 10 }); App.projetos.criar({ nome: n }); App.notas.criar({ titulo: n });
            App.habitos.criar({ nome: n, dias: [0, 1, 2, 3, 4, 5, 6] }); App.quadros.criar({ nome: n }); });
          App.estado.prefs.tourVisto = true; App.salvarAgora(); }""")

    def vivos(self, pg, colecao):
        return pg.evaluate("c => App.estado[c].filter(x => !x.excluidoEm && !x.modelo).map(x => x.titulo || x.nome).sort()", colecao)

    def ir_area(self, pg, rota, alvo):
        pg.evaluate('r => { location.hash = "#/" + r; }', rota)
        pg.wait_for_selector(alvo)
        pg.wait_for_timeout(700)

    def pelo_menu(self, pg, alvo, rotulo):
        alvo.evaluate('e => e.scrollIntoView({ block: "center", behavior: "instant" })')
        pg.wait_for_timeout(300)
        alvo.click(button='right', position={'x': 30, 'y': 12})
        pg.locator('.menu-app [role=menuitem]', has_text=rotulo).first.click()

    def selecionar_tudo(self, pg):
        pg.wait_for_selector('.sel-barra')
        if pg.locator('[data-sel=mais]').count():
            pg.click('[data-sel=mais]')
            pg.locator('.menu-app [role=menuitem]', has_text='Selecionar tudo').click()
            pg.wait_for_timeout(50)
        else:
            pg.click('[data-sel=tudo]')

    def escolher(self, pg, rotulo):
        pg.locator('.menu-app [role=menuitem]').filter(has_text=re.compile('^' + re.escape(rotulo) + '$')).click()
        pg.wait_for_timeout(50)

    def marcar_dois(self, pg, alvo, um, outro):
        pg.wait_for_timeout(1500)
        pg.evaluate('s => document.querySelectorAll(s).forEach(e => e.style.contentVisibility = "visible")', alvo)
        self.pelo_menu(pg, pg.locator(alvo, has_text=um), 'Selecionar vários')
        pg.locator(alvo, has_text=outro).click(position={'x': 60, 'y': 12})

    def test_lote_de_tarefas_muda_categoria_data_prioridade_valor_e_duplica(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                self.semear_lote(pg)
                self.ir_area(pg, 'janela/tarefas', '.tarefa')
                campo = lambda nome: pg.evaluate("k => App.itens.tarefas().filter(i => ['alfa um', 'beta um'].includes(i.titulo)).map(i => i[k] ?? null)", nome)
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                self.assertEqual(pg.locator('.sel-barra [data-nome]').all_inner_texts(), ['Categoria', 'Data', 'Concluir'])
                for b in pg.locator('.sel-barra button').all():
                    caixa = b.bounding_box()
                    self.assertGreaterEqual(caixa['height'], 44)
                    self.assertLessEqual(caixa['x'] + caixa['width'], largura)
                pg.click('[data-sel=mais]')
                self.assertEqual(pg.locator('.menu-app [role=menuitem]').all_inner_texts(),
                                 ['Mover para amanhã', 'Prioridade', 'Mover para projeto', 'Duplicar', 'Copiar', 'Mudar valor', 'Selecionar tudo'])
                pid = pg.evaluate("App.projetos.criar({ nome: 'Obra' }).id")
                self.escolher(pg, 'Mover para projeto')
                self.escolher(pg, 'Obra')
                self.assertEqual(campo('projetoId'), [pid, pid])
                pg.locator('.toast-acao').last.click()
                self.assertEqual(campo('projetoId'), [None, None])
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                pg.click('[data-sel=mais]')
                self.escolher(pg, 'Prioridade')
                self.escolher(pg, 'Alta')
                self.assertEqual(campo('prioridade'), ['alta', 'alta'])
                self.assertEqual(pg.locator('.sel-barra').count(), 0)
                pg.locator('.toast-acao').last.click()
                self.assertEqual(campo('prioridade'), ['nenhuma', 'nenhuma'])
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                pg.click('[data-nome=categoria]')
                nome = pg.evaluate("App.categorias.nomes().filter(Boolean)[0]")
                self.escolher(pg, nome)
                self.assertEqual(campo('categoria'), [nome, nome])
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                pg.click('[data-sel=mais]')
                self.escolher(pg, 'Mudar valor')
                pg.locator('dialog[open] .aj-seg-op', has_text='Somar').click()
                pg.fill('dialog[open] [name=valor]', '5,50')
                pg.click('dialog[open] [type=submit]')
                self.esperar(pg, '!document.querySelector("dialog[open]")')
                self.assertEqual(campo('valorMin'), [15.5, 15.5])
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                pg.click('[data-nome=data]')
                self.escolher(pg, 'Sem data')
                self.assertEqual(campo('data'), [None, None])
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                pg.click('[data-sel=mais]')
                self.escolher(pg, 'Duplicar')
                self.assertEqual(self.vivos(pg, 'itens').count('alfa um'), 2)
                pg.locator('.toast-acao').last.click()
                self.assertEqual(self.vivos(pg, 'itens'), ['alfa dois', 'alfa um', 'beta dois', 'beta um'])
                self.marcar_dois(pg, '.tarefa', 'alfa um', 'beta um')
                pg.click('[data-nome=concluir]')
                self.assertEqual(campo('feito'), [True, True])
                pg.wait_for_timeout(400)
                self.assertLess(float(pg.locator('.tarefa.feita').first.evaluate('e => getComputedStyle(e).opacity')), 0.7)
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_lote_de_projetos_muda_coluna_cor_e_duplica(self):
        pg = self.abrir(1440)
        self.semear_lote(pg)
        self.ir_area(pg, 'janela/projetos', '.cartao-projeto[data-id]')
        alvo = '.cartao-projeto[data-id]'
        campo = lambda nome: pg.evaluate("k => App.ativos(App.estado.projetos).filter(p => ['alfa um', 'beta um'].includes(p.nome)).map(p => p[k])", nome)
        self.marcar_dois(pg, alvo, 'alfa um', 'beta um')
        self.assertEqual(pg.locator('.sel-barra [data-nome]').all_inner_texts(), ['Coluna', 'Cor', 'Duplicar'])
        ultima = pg.evaluate("(() => { const j = App.janela('projetos'), c = j.colunas.at(-1); return [c.id, App.u.nomeColuna(j, c)]; })()")
        pg.click('[data-nome=coluna]')
        self.escolher(pg, ultima[1])
        self.assertEqual(campo('coluna'), [ultima[0], ultima[0]])
        self.marcar_dois(pg, alvo, 'alfa um', 'beta um')
        pg.click('[data-nome=cor]')
        self.escolher(pg, 'Rosa')
        self.assertEqual(campo('cor'), ['pink', 'pink'])
        self.marcar_dois(pg, alvo, 'alfa um', 'beta um')
        pg.click('[data-nome=duplicar]')
        self.assertEqual(len(self.vivos(pg, 'projetos')), 6)
        self.assertEqual(self.erros, [])

    def test_calendario_escolhe_mes_e_ano_em_seletores_separados(self):
        for largura in (320, 390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate('location.hash = "#/calendario"')
                pg.wait_for_selector('[data-cal=sel-mes]')
                ano = pg.evaluate('new Date().getFullYear()')
                caixas = [b.bounding_box() for b in pg.locator('.cal-sel, .cal-nav .cal-bt:not(.cal-arq)').all()]
                for i, a in enumerate(caixas):
                    self.assertGreaterEqual(round(a['height']), 44)
                    for b in caixas[i + 1:]:
                        self.assertFalse(a['x'] < b['x'] + b['width'] and b['x'] < a['x'] + a['width'] and a['y'] < b['y'] + b['height'] and b['y'] < a['y'] + a['height'])
                pg.click('[data-cal=sel-mes]')
                pg.click('[data-cal=sel-ano]')
                self.assertEqual(pg.locator('.cal-painel:visible').count(), 2)
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                pg.click('[data-cal=mes][data-v="2"]')
                self.assertEqual(pg.locator('.cal-painel:visible').count(), 1)
                pg.click(f'[data-cal=ano][data-v="{ano + 1}"]')
                self.assertEqual(pg.locator('.cal-painel:visible').count(), 0)
                self.assertEqual(pg.get_attribute('.visao-calendario h1', 'aria-label'), f'Março {ano + 1}')
                self.assertEqual(pg.evaluate('document.activeElement.dataset.cal'), 'sel-ano')
                pg.click('[data-cal=sel-mes]')
                pg.keyboard.press('Escape')
                self.assertEqual(pg.locator('.cal-painel:visible').count(), 0)
                pg.click('[data-cal=sel-ano]')
                pg.click('.cal-semana', position={'x': 5, 'y': 5})
                self.assertEqual(pg.locator('.cal-painel:visible').count(), 0)
                pg.click('[data-cal=hoje]')
                self.assertTrue(pg.get_attribute('.visao-calendario h1', 'aria-label').endswith(str(ano)))
                self.assertEqual(self.erros, [])

    def test_ordem_fica_num_icone_ao_lado_dos_filtros_e_datas_em_negrito(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("App.estado.itens = []; App.itens.criar({ titulo: 'zebra' }); App.itens.criar({ titulo: 'abelha' }); App.itens.criar({ titulo: 'com data', data: App.u.hoje() }); App.estado.prefs.tourVisto = true; App.salvarAgora()")
                self.ir_area(pg, 'janela/tarefas', '.tarefa')
                botao = pg.locator('.filtros-caixa [data-acao=ord-menu]')
                self.assertEqual(botao.get_attribute('aria-label'), 'Ordem: Manual')
                self.assertEqual(pg.locator('.grupo-lista [data-acao=ord-menu]').count(), 0)
                botao.click()
                pg.locator('[data-acao=ord-sd][data-ord=az]').click()
                self.esperar(pg, '[...document.querySelectorAll(".tarefa .titulo")].map(t => t.textContent).join() === "com data,abelha,zebra"')
                self.assertEqual(botao.get_attribute('aria-label'), 'Ordem: A–Z')
                self.assertEqual(pg.locator('.tarefa .quando').first.evaluate('e => getComputedStyle(e).fontWeight'), '600')
                self.assertEqual(self.erros, [])

    def test_lote_apaga_so_o_marcado_e_um_desfazer_restaura(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            self.semear_lote(pg)
            todos = ['alfa dois', 'alfa um', 'beta dois', 'beta um']
            for rota, alvo, colecao in self.AREAS:
                with self.subTest(largura=largura, area=rota):
                    self.ir_area(pg, rota, alvo)
                    um = pg.locator(alvo, has_text='alfa um')
                    self.pelo_menu(pg, um, 'Selecionar vários')
                    self.assertEqual(pg.inner_text('.sel-n'), '1 selecionado')
                    pg.locator(alvo, has_text='beta um').click(position={'x': 60, 'y': 12})
                    self.assertEqual(pg.inner_text('.sel-n'), '2 selecionados')
                    self.assertEqual(pg.locator('.sel-on').count(), 2)
                    self.assertEqual(pg.locator('dialog[open]').count(), 0)
                    for b in pg.locator('.sel-barra button').all():
                        self.assertGreaterEqual(b.bounding_box()['height'], 44)
                    pg.click('[data-sel=excluir]')
                    self.assertEqual(self.vivos(pg, colecao), ['alfa dois', 'beta dois'])
                    self.assertEqual(pg.locator('.sel-barra, .sel-item, .sel-caixa').count(), 0)
                    self.assertEqual(pg.locator('.toast-acao').count(), 1)
                    self.assertIn('2 itens excluídos', pg.inner_text('#toast'))
                    pg.click('.toast-acao')
                    self.assertEqual(self.vivos(pg, colecao), todos)
                    pg.wait_for_function('!document.querySelector(".toast")')
            self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            self.assertEqual(self.erros, [])

    def test_lote_barra_cabe_na_tela_e_o_menu_da_selecao_tem_icones(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            self.semear_lote(pg)
            for rota, alvo, _ in self.AREAS:
                with self.subTest(largura=largura, area=rota):
                    self.ir_area(pg, rota, alvo)
                    pg.evaluate('a => document.querySelector(a).scrollIntoView({ block: "center", behavior: "instant" })', alvo)
                    pg.wait_for_timeout(300)
                    self.pelo_menu(pg, pg.locator(alvo).first, 'Selecionar vários')
                    pg.wait_for_selector('.sel-barra')
                    for b in pg.locator('.sel-barra button').all():
                        caixa = b.bounding_box()
                        self.assertGreaterEqual(round(caixa['height'], 2), 44)
                        self.assertTrue(caixa['x'] >= 0 and caixa['x'] + caixa['width'] <= largura, b.inner_text())
                    if largura == 1440:
                        pg.locator(alvo).first.click(button='right', position={'x': 30, 'y': 12})
                        itens = pg.locator('.menu-app [role=menuitem]')
                        itens.first.wait_for()
                        self.assertEqual([i.inner_text() for i in itens.all() if not i.locator('svg').count()], [])
                        pg.keyboard.press('Escape')
                    pg.keyboard.press('Escape')
                    pg.wait_for_selector('.sel-barra', state='detached')
            self.assertEqual(self.erros, [])

    def test_lote_com_busca_e_filtro_so_pega_o_que_esta_na_tela(self):
        pg = self.abrir(1440)
        self.semear_lote(pg)
        for rota, alvo, colecao in (self.AREAS[0], self.AREAS[2], self.AREAS[3]):
            with self.subTest(area=rota):
                self.ir_area(pg, rota, alvo)
                self.pelo_menu(pg, pg.locator(alvo, has_text='beta um'), 'Selecionar vários')
                pg.wait_for_selector('.sel-n')
                pg.evaluate('App.busca = "alfa"; App.emit("mudou")')
                pg.wait_for_function('s => document.querySelectorAll(s).length === 2', arg=alvo)
                pg.wait_for_function('document.querySelector(".sel-n").textContent === "0 selecionados"')
                self.assertTrue(pg.locator('[data-sel=excluir]').is_disabled())
                self.selecionar_tudo(pg)
                self.assertEqual(pg.inner_text('.sel-n'), '2 selecionados')
                pg.keyboard.press('Delete')
                self.assertEqual(self.vivos(pg, colecao), ['beta dois', 'beta um'])
                pg.locator('.toast-acao').last.click()
                self.assertEqual(len(self.vivos(pg, colecao)), 4)
                pg.evaluate('App.limparBusca(); App.emit("mudou")')
                pg.wait_for_function('!document.querySelector(".toast")')
        self.ir_area(pg, 'gastos', '.gs-linha')
        pg.evaluate('App.estado.itens[0].pago = true; App.salvar()')
        pg.click('[data-f=pagos]') if pg.locator('[data-f=pagos]').count() else None
        pg.wait_for_timeout(700)
        visiveis = pg.locator('.gs-linha').count()
        self.pelo_menu(pg, pg.locator('.gs-linha').first, 'Selecionar vários')
        self.selecionar_tudo(pg)
        pg.click('[data-sel=excluir]')
        self.assertEqual(len(self.vivos(pg, 'itens')), 4 - visiveis)
        self.assertEqual(self.erros, [])

    def test_lote_selecionar_tudo_alcanca_o_que_esta_em_mostrar_mais(self):
        pg = self.abrir(1440)
        pg.evaluate("App.estado.notas = []; for (let i = 0; i < 70; i++) App.notas.criar({ titulo: 'n' + i }); App.pastas.criar({ nome: 'Casa' }); App.estado.prefs.notasPorPastas = true; App.salvarAgora()")
        self.ir_area(pg, 'notas', '.nt-linha')
        self.pelo_menu(pg, pg.locator('.nt-linha').first, 'Selecionar vários')
        self.selecionar_tudo(pg)
        self.assertEqual(pg.inner_text('.sel-n'), '70 selecionados')
        pg.click('[data-sel=excluir]')
        self.assertEqual([len(self.vivos(pg, 'notas')), len(self.vivos(pg, 'pastas'))], [0, 1])
        pg.click('.toast-acao')
        self.assertEqual(len(self.vivos(pg, 'notas')), 70)

    def test_lote_na_lixeira_restaura_e_apaga_com_confirmacao(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                self.semear_lote(pg)
                pg.evaluate("['itens', 'notas'].forEach(c => App.estado[c].forEach(x => { x.excluidoEm = App.u.agora(); })); App.salvarAgora()")
                self.ir_area(pg, 'lixeira', '.lx-linha')
                self.pelo_menu(pg, pg.locator('.lx-linha', has_text='alfa um').first, 'Selecionar vários')
                pg.wait_for_selector('.sel-barra')
                self.assertFalse(pg.locator('.lx-linha .lx-acoes').first.is_visible())
                pg.locator('.lx-linha', has_text='beta um').first.click()
                pg.click('[data-sel=restaurar]')
                self.assertEqual(self.vivos(pg, 'itens'), ['alfa um', 'beta um'])
                self.assertEqual(self.vivos(pg, 'notas'), [])
                pg.wait_for_timeout(700)
                self.pelo_menu(pg, pg.locator('.lx-linha').nth(0), 'Selecionar vários')
                pg.locator('.lx-linha').nth(1).click()
                antes = pg.evaluate('App.estado.itens.length + App.estado.notas.length')
                pg.click('[data-sel=apagar]')
                self.assertIn('Não dá para desfazer', pg.inner_text('.sel-aviso'))
                self.assertEqual(pg.evaluate('document.activeElement.dataset.sel'), 'apagar-nao')
                pg.keyboard.press('Escape')
                self.assertEqual(pg.evaluate('App.estado.itens.length + App.estado.notas.length'), antes)
                pg.click('[data-sel=apagar]')
                pg.click('[data-sel=apagar-sim]')
                self.assertEqual(pg.evaluate('App.estado.itens.length + App.estado.notas.length'), antes - 2)
                self.assertEqual(self.erros, [])

    def test_lote_pelo_teclado(self):
        pg = self.abrir(1440)
        self.semear_lote(pg)
        for rota, alvo, colecao in self.AREAS:
            with self.subTest(area=rota):
                self.ir_area(pg, rota, alvo)
                primeiro = pg.locator(alvo).first
                foco = primeiro if rota in ('janela/projetos',) else primeiro.locator('.linha, a, button').first
                foco.focus()
                pg.keyboard.press('Shift+F10')
                pg.locator('.menu-app [role=menuitem]', has_text='Selecionar vários').focus()
                pg.keyboard.press('Enter')
                pg.wait_for_selector('.sel-barra')
                self.assertEqual(pg.evaluate('document.activeElement.getAttribute("aria-checked")'), 'true')
                pg.keyboard.press(' ')
                self.assertEqual(pg.inner_text('.sel-n'), '0 selecionados')
                pg.keyboard.press('Enter')
                self.assertEqual(pg.inner_text('.sel-n'), '1 selecionado')
                pg.keyboard.press('Control+a')
                self.assertEqual(pg.inner_text('.sel-n'), '4 selecionados')
                pg.keyboard.press('Escape')
                self.assertEqual(pg.locator('.sel-barra, .sel-item, [role=checkbox][aria-checked]:not(input)').count(), 0)
                self.assertEqual(len(self.vivos(pg, colecao)), 4)
        self.assertEqual(self.erros, [])

    def test_lote_no_toque_longo(self):
        pg = self.abrir(390, has_touch=True, is_mobile=True)
        self.semear_lote(pg)
        cdp = pg.context.new_cdp_session(pg)
        def tocar(alvo, ms):
            alvo.evaluate('e => e.scrollIntoView({ block: "center", behavior: "instant" })')
            pg.wait_for_timeout(300)
            c = alvo.bounding_box()
            ponto = {'x': c['x'] + 60, 'y': c['y'] + 14}
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [ponto]})
            pg.wait_for_timeout(ms)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        for rota, alvo, colecao in self.AREAS:
            with self.subTest(area=rota):
                self.ir_area(pg, rota, alvo)
                tocar(pg.locator(alvo).nth(0), 800)
                pg.locator('.menu-app [role=menuitem]', has_text='Selecionar vários').tap()
                pg.wait_for_selector('.sel-barra')
                pg.wait_for_timeout(900)
                tocar(pg.locator(alvo).nth(1), 60)
                pg.wait_for_function('document.querySelector(".sel-n").textContent === "2 selecionados"')
                tocar(pg.locator(alvo).nth(1), 800)
                pg.wait_for_function('document.querySelector(".sel-n").textContent === "1 selecionado"')
                self.assertEqual(pg.locator('.menu-app, dialog[open]').count(), 0)
                pg.locator('[data-sel=sair]').tap()
                self.assertEqual(pg.locator('.sel-barra').count(), 0)
        self.assertEqual(self.erros, [])

    def test_menu_de_projeto_habito_gasto_e_lixeira(self):
        pg = self.abrir(1440)
        self.semear_lote(pg)
        def itens(rota, alvo):
            self.ir_area(pg, rota, alvo)
            pg.locator(alvo, has_text='alfa um').evaluate('e => e.scrollIntoView({ block: "center", behavior: "instant" })')
            pg.wait_for_timeout(300)
            pg.locator(alvo, has_text='alfa um').click(button='right', position={'x': 30, 'y': 12})
            nomes = [t.split('\n')[0] for t in pg.locator('.menu-app [role=menuitem]').all_inner_texts()]
            pg.keyboard.press('Escape')
            return nomes
        self.assertEqual(itens('janela/projetos', '.cartao-projeto[data-id]'), ['Abrir', 'Editar projeto', 'Selecionar vários', 'Excluir'])
        self.assertEqual(itens('habitos', '.hab'), ['Compacto', 'Editar hábito', 'Selecionar vários', 'Excluir hábito'])
        self.assertIn('Marcar como pago', itens('gastos', '.gs-linha'))
        pg.evaluate("App.estado.itens.forEach(x => { x.excluidoEm = App.u.agora(); }); App.salvarAgora()")
        self.assertEqual(itens('lixeira', '.lx-linha'), ['Restaurar', 'Selecionar vários', 'Excluir para sempre'])
        self.assertEqual(self.erros, [])

    def test_menu_lateral_em_grupos(self):
        pg = self.abrir(1440)
        ler = """() => [...document.querySelectorAll('#rail .rail-grupo:not([data-grupo=criar])')].map(g => [g.querySelector('[data-abre] .rot').textContent,
          [...g.querySelectorAll('.rail-menu .rot')].map(x => x.textContent)])"""
        pg.evaluate("App.janelas.criar({ nome: 'Estudos' })")
        self.esperar(pg, 'document.querySelector("#rail").textContent.includes("Estudos")')
        self.assertEqual(pg.evaluate(ler), [['Planejar', ['Calendário', 'Tarefas', 'Projetos', 'Hábitos', 'Estudos', 'Nova janela']], ['Anotar', ['Notas', 'Quadros', 'Vault']],
                                            ['Dinheiro', ['Gastos', 'Limites por mês']]])
        pg.evaluate("['gastos', 'notas', 'quadros', 'vault'].forEach(m => App.modulos.definir(m, false))")
        self.esperar(pg, '!document.querySelector("#rail [data-chave=gastos]")')
        self.assertEqual([g[0] for g in pg.evaluate(ler)], ['Planejar'])
        pg.evaluate("['gastos', 'notas', 'quadros', 'vault'].forEach(m => App.modulos.definir(m, true)); App.estado.prefs.idioma = 'en'; App.salvar()")
        self.esperar(pg, 'document.querySelector("#rail").textContent.includes("Capture")')
        self.assertEqual([g[0] for g in pg.evaluate(ler)], ['Plan', 'Capture', 'Money'])
        pg.set_viewport_size({'width': 1440, 'height': 480})
        pg.locator('#rail [data-chave=ajustes]').click()
        self.esperar(pg, 'location.hash.startsWith("#/ajustes")')
        movel = self.abrir(390)
        movel.click('[data-aba-mais]')
        self.assertEqual(movel.locator('.mais-grupo .rail-rotulo').all_inner_texts(), ['Planejar', 'Anotar', 'Dinheiro'])
        self.assertEqual(self.erros, [])

    def test_casca_pilula_embaixo_com_menus_que_sobem(self):
        for largura, altura in ((1920, 1080), (1440, 900), (800, 700)):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.set_viewport_size({'width': largura, 'height': altura})
                pg.wait_for_selector('#rail [data-abre=planejar]')
                caixa = pg.locator('#rail').bounding_box()
                self.assertLess(abs(caixa['x'] + caixa['width'] / 2 - largura / 2), 10)
                self.assertGreater(caixa['y'], altura - 110)
                nomes = pg.evaluate("[...document.querySelectorAll('#rail > .rail-item, #rail > .rail-grupo > .rail-item')].map(e => [e.textContent.trim(), !!e.querySelector('svg')])")
                self.assertEqual(nomes, [['Início', True], ['Planejar', True], ['Anotar', True], ['Dinheiro', True], ['Lixeira', True], ['Ajustes', True]])
                pg.click('#rail [data-abre=planejar]')
                self.assertTrue(pg.locator('#railMenu-planejar').is_visible())
                self.assertLess(pg.locator('#railMenu-planejar').bounding_box()['y'], caixa['y'])
                pg.click('#rail [data-abre=anotar]')
                self.assertEqual(pg.locator('.rail-menu:visible').count(), 1)
                pg.keyboard.press('Escape')
                self.assertEqual(pg.locator('.rail-menu:visible').count(), 0)
                pg.focus('#rail [data-abre=anotar]')
                pg.keyboard.press('Enter')
                self.assertEqual(pg.evaluate('document.activeElement.dataset.chave'), 'notas')
                pg.keyboard.press('ArrowDown')
                self.assertEqual(pg.evaluate('document.activeElement.dataset.chave'), 'quadros')
                pg.keyboard.press('Enter')
                self.esperar(pg, 'location.hash === "#/quadros"')
                self.assertEqual(pg.locator('.rail-menu:visible').count(), 0)
                pg.wait_for_selector('#rail [data-abre=anotar][aria-current=true]')
                pg.click('#rail [data-abre=planejar]')
                pg.click('#rail [data-chave=calendario]', button='right')
                self.assertEqual(pg.locator('.menu-app [role=menuitem]', has_text='Desativar').count(), 1)
                pg.keyboard.press('Escape')
                pg.mouse.click(5, altura // 2)
                self.assertEqual(pg.locator('.rail-menu:visible').count(), 0)
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_casca_botao_criar_abre_a_lista(self):
        pg = self.abrir(1440)
        pg.click('#rail [data-nova-item]')
        self.assertEqual(pg.locator('#railMenu-criar .rot').all_inner_texts(), ['Tarefa', 'Compromisso', 'Gasto', 'Nota', 'Projeto', 'Hábito', 'Quadro'])
        pg.click('#railMenu-criar [data-criar=tarefa]')
        pg.wait_for_selector('dialog[open] input[name=titulo]')
        pg.keyboard.press('Escape')
        self.esperar(pg, '!document.querySelector("dialog[open]")')
        pg.click('#rail [data-nova-item]')
        pg.click('#railMenu-criar [data-criar=nota]')
        pg.wait_for_selector('.visao-nota')
        pg.evaluate("App.modulos.definir('quadros', false)")
        pg.click('#rail [data-nova-item]')
        self.assertEqual(pg.locator('#railMenu-criar [data-criar=quadro]').count(), 0)
        self.assertEqual(self.erros, [])

    def test_casca_busca_voltar_e_troca_de_visao(self):
        pg = self.abrir(1440)
        pg.wait_for_selector('#rail')
        lupa = pg.locator('#btnBusca').bounding_box()
        self.assertLess(lupa['x'], 80)
        self.assertFalse(pg.locator('#busca').is_visible())
        pg.keyboard.press('/')
        pg.wait_for_selector('#busca', state='visible')
        pg.wait_for_timeout(250)
        pg.evaluate('document.activeElement.blur()')
        pg.wait_for_selector('#busca', state='hidden')
        pg.evaluate("location.hash = '#/calendario/' + App.u.hoje()")
        pg.wait_for_selector('.dia-volta')
        pg.wait_for_timeout(300)
        volta = pg.locator('.dia-volta').bounding_box()
        self.assertLess(volta['x'], 80)
        self.assertGreater(volta['y'], lupa['y'] + lupa['height'] - 1)
        pg.evaluate("location.hash = '#/janela/tarefas'")
        pg.wait_for_selector('.botao-visao')
        self.assertEqual(pg.locator('.alterna').count(), 0)
        self.assertEqual(pg.get_attribute('.botao-visao', 'title'), 'Ver: Kanban')
        pg.click('.botao-visao')
        pg.wait_for_selector('.botao-visao[title="Ver: Lista"]')
        self.assertEqual(pg.get_attribute('.botao-visao', 'title'), 'Ver: Lista')
        caixa = pg.locator('.botao-visao').bounding_box()
        self.assertEqual(round(caixa['width']), round(caixa['height']))
        pg.click('.tarefa, .kb-cartao', button='right') if pg.locator('.kb-cartao').count() else pg.click('.kb-col', button='right')
        self.assertEqual(pg.locator('.menu-app-i').count(), pg.locator('.menu-app-ic svg').count())
        pg.keyboard.press('Escape')
        pg.evaluate("location.hash = '#/ajustes?secao=novidades'")
        pg.wait_for_selector('.aj-voltar', state='visible')
        pg.click('.aj-voltar')
        pg.wait_for_selector('.aj-menu', state='visible')
        self.assertEqual(self.erros, [])

    def test_campo_fica_perto_do_rotulo(self):
        for largura, idioma in ((390, 'pt'), (390, 'en'), (1440, 'pt'), (1440, 'en')):
            with self.subTest(largura=largura, idioma=idioma):
                pg = self.abrir(largura)
                pg.evaluate("i => { App.estado.prefs.idioma = i; App.salvarAgora(); }", idioma)
                for abre in ('App.abrirProjeto(null)', 'App.abrirJanela(null)', 'App.abrirItem(null, { janelaId: "tarefas" })'):
                    pg.evaluate(abre)
                    pg.wait_for_selector('dialog[open] .campo')
                    pg.wait_for_timeout(400)
                    vaos = pg.evaluate("""[...document.querySelectorAll('dialog[open] .campo:not(.pilha):not(.rot-oculto)')].filter(c => c.offsetParent && !c.closest('.campos-par')).map(c => {
                      const r = c.querySelector(':scope > span'), v = c.querySelector(':scope > input:not([type=checkbox]):not([type=radio]):not([type=hidden]), :scope > select');
                      if (!r || !v) return 0;
                      const t = document.createRange(); t.selectNodeContents(r);
                      return v.getBoundingClientRect().left - t.getBoundingClientRect().right; })""")
                    self.assertTrue(all(v <= 14 for v in vaos), vaos)
                    pg.keyboard.press('Escape')
                    pg.wait_for_selector('dialog', state='detached')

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

    def test_linha_fora_da_tela_nao_encolhe_ao_perder_o_foco(self):
        pg = self.abrir(390)
        pg.evaluate("() => { for (let i = 0; i < 40; i++) App.itens.criar({ titulo: 'tarefa ' + i, categoria: 'Casa', data: App.u.hoje() }); App.emit('mudou'); }")
        pg.evaluate("location.hash = '#/janela/tarefas'")
        pg.wait_for_selector('li.tarefa')
        ultima = pg.locator('li.tarefa').last
        ultima.scroll_into_view_if_needed()
        ultima.locator('[tabindex="0"], button').first.focus()
        pg.wait_for_timeout(300)
        altura = ultima.bounding_box()['height']
        pg.evaluate('scrollTo(0, 0)')
        pg.wait_for_timeout(300)
        pg.evaluate('document.activeElement.blur()')
        pg.wait_for_timeout(300)
        self.assertEqual(ultima.evaluate('l => l.getBoundingClientRect().height'), altura)
        self.assertEqual(self.erros, [])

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
            'Consulta dia 3 às 14:00': ['Consulta', '2027-01-03', '14:00'], 'Prova 05/01 às 8h': ['Prova', '2027-01-05', '08:00'],
            'Reunião sala 2 às 15h': ['Reunião sala 2', None, '15:00'], 'voo 1234 às 15h': ['Voo 1234', None, '15:00'],
            'Plantão das 9 às 11h': None, 'Plantão 9 às 11h': None, 'Plantão 9-11h': None, 'aula 14h30 às 15h30': None, 'aula 9:00 to 11:00': None,
            'Consulta dia 3 das 14 às 15h': None, 'Consulta dia 3 14:00-15:00': None,
            'ler 1/2 livro': None, 'versão 2.5 do app': None, 'amanhã': None,
        }
        for texto, esperado in casos.items():
            with self.subTest(texto=texto):
                r = pg.evaluate('t => App.frase.ler(t, "2026-12-27", "dmy")', texto)
                self.assertEqual(r and [r['titulo'], r['data'], r['hora']], esperado)

    def test_frase_com_lugar_antes_do_intervalo_fica_como_texto(self):
        pg = self.abrir(390)
        casos = {
            'Abrir loja 8h às 18h': None, 'Limpar quarto 14h às 16h': None, 'Turno do dia 8h às 18h': None, 'Vestir mesa 10h-11h': None,
            'Reunião sala 14:00 às 15:00': None, 'Reunião sala 3 14h às 16h': None, 'Reunião 9 às 11h': None,
            'Consulta dia 3 às 14:00': ['Consulta', '2027-01-03', '14:00'], 'Reunião sala 2 às 15h': ['Reunião sala 2', None, '15:00'],
            'Prova 05/01 às 8h': ['Prova', '2027-01-05', '08:00'],
        }
        for texto, esperado in casos.items():
            with self.subTest(texto=texto):
                r = pg.evaluate('t => App.frase.ler(t, "2026-12-27", "dmy")', texto)
                self.assertEqual(r and [r['titulo'], r['data'], r['hora']], esperado)

    def test_ics_guarda_a_repeticao_e_o_intervalo_da_tarefa(self):
        pg = self.abrir(390)
        r = pg.evaluate("""() => {
          const casos = [['diaria', 1, '2026-12-20'], ['diaria', 3, '2026-12-20'], ['semanal', 1, '2026-12-20'], ['semanal', 2, '2026-12-20'],
            ['mensal', 2, '2026-01-31'], ['mensal', 1, '2026-12-20'], ['anual', 1, '2026-12-20'], ['anual', 4, '2024-02-29']];
          App.estado.itens = [];
          casos.forEach(([freq, intervalo, data], i) => App.itens.criar({ id: 'r' + i, titulo: 'r' + i, data, recorrencia: { freq, intervalo } }));
          App.itens.criar({ id: 'rc', tipo: 'compromisso', titulo: 'rc', data: '2026-12-20', recorrencia: { freq: 'mensal', intervalo: 1 } });
          const texto = App.agendaIcs.escrever(App.estado.itens);
          App.estado.itens = [];
          const ev = (regra, tarefa) => {
            const l = App.agendaIcs.ler(['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:x@y', 'DTSTART;VALUE=DATE:20261220', 'SUMMARY:x', 'RRULE:' + regra, ...(tarefa ? ['X-ALLNOTES-TIPO:tarefa'] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\\r\\n'));
            const rec = l.itens[0].recorrencia;
            return [rec ? rec.freq + rec.intervalo : null, l.conta.umaVez];
          };
          return {
            regras: Object.fromEntries(texto.split('END:VEVENT').map(b => [(/UID:(\\w+)@/.exec(b) || [])[1], (/RRULE:(.*)/.exec(b) || ['', ''])[1].trim()]).filter(x => x[0])),
            volta: Object.fromEntries(App.agendaIcs.ler(texto).itens.map(i => [i.id, i.recorrencia && i.recorrencia.freq + i.recorrencia.intervalo])),
            recusas: ['FREQ=DAILY;COUNT=3', 'FREQ=DAILY;INTERVAL=0', 'FREQ=DAILY;INTERVAL=1000', 'FREQ=DAILY;BYMONTHDAY=20', 'FREQ=WEEKLY;BYDAY=MO,WE', 'FREQ=HOURLY'].map(x => ev(x, true)),
            compromisso: ['FREQ=DAILY', 'FREQ=WEEKLY', 'FREQ=MONTHLY;INTERVAL=2', 'FREQ=MONTHLY;INTERVAL=1'].map(x => ev(x, false))
          };
        }""")
        self.assertEqual(r['regras'], {'r0': 'FREQ=DAILY', 'r1': 'FREQ=DAILY;INTERVAL=3', 'r2': 'FREQ=WEEKLY', 'r3': 'FREQ=WEEKLY;INTERVAL=2',
            'r4': 'FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=28,29,30,31;BYSETPOS=-1', 'r5': 'FREQ=MONTHLY', 'r6': 'FREQ=YEARLY',
            'r7': 'FREQ=YEARLY;INTERVAL=4;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1', 'rc': 'FREQ=MONTHLY'})
        self.assertEqual(r['volta'], {'r0': 'diaria1', 'r1': 'diaria3', 'r2': 'semanal1', 'r3': 'semanal2', 'r4': 'mensal2', 'r5': 'mensal1', 'r6': 'anual1', 'r7': 'anual4', 'rc': 'mensal1'})
        self.assertEqual(r['recusas'], [[None, 1]] * 6)
        self.assertEqual(r['compromisso'], [[None, 1]] * 3 + [['mensal1', 0]])
        self.assertEqual(self.erros, [])

    def test_lembrete_sem_data_ganha_o_dia_em_que_toca(self):
        pg = self.abrir(390, timezone_id='America/Sao_Paulo')
        pg.clock.set_fixed_time(datetime.datetime(2026, 12, 28, 15, 0, tzinfo=datetime.timezone.utc))
        self.assertEqual(pg.evaluate('new Date().getHours()'), 12)
        pg.evaluate('App.estado.itens = []; App.salvar()')
        for titulo, hora in (('mais tarde', '18:00'), ('ja passou', '09:00'), ('sem aviso', '')):
            pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
            pg.fill('dialog[open] input[name=titulo]', titulo)
            if hora:
                pg.evaluate("document.querySelector('dialog[open] [data-chip=lembrete]').click()")
                pg.fill('dialog[open] input[name=lembrete]', hora)
            pg.click('dialog[open] [type=submit]')
            pg.wait_for_selector('dialog', state='detached')
        self.assertEqual(pg.evaluate("Object.fromEntries(App.itens.tarefas().map(i => [i.titulo, [i.data, i.lembrete]]))"),
            {'mais tarde': ['2026-12-28', '18:00'], 'ja passou': ['2026-12-29', '09:00'], 'sem aviso': [None, None]})
        self.assertEqual(self.erros, [])

    def test_filtro_de_categoria_que_sumiu_volta_para_todas(self):
        for largura in (390, 1440):
            for mudar in ("App.categorias.renomear('Feira', 'Mercado')", "App.categorias.remover('Feira')"):
                for gasto in (False, True):
                    with self.subTest(largura=largura, mudar=mudar, gasto=gasto):
                        pg = self.abrir(largura)
                        pg.evaluate("""gasto => { App.estado.itens = []; App.categorias.criar('Feira'); if (gasto) App.categoriasGasto.garantir('Feira');
                          App.itens.criar({ titulo: 'banana', categoria: 'Feira' }); App.itens.criar({ titulo: 'outra' }); location.hash = '#/janela/tarefas'; }""", gasto)
                        pg.locator('.visao-lista').wait_for()
                        pg.evaluate("document.querySelector('.lista-cat[data-cat=Feira]').click()")
                        self.assertEqual(pg.locator('li.tarefa').count(), 1)
                        pg.evaluate(f"{mudar}; location.hash = '#/ajustes'")
                        pg.locator('[data-aj-sec]').first.wait_for(state='attached')
                        pg.evaluate("location.hash = '#/janela/tarefas'")
                        pg.locator('.visao-lista').wait_for()
                        self.assertEqual(pg.locator('li.tarefa').count(), 2)
                        self.assertIsNone(pg.evaluate("App.opcNovo('tarefas').categoria"))
                        self.assertEqual(self.erros, [])

    def test_salvar_categoria_continua_na_secao(self):
        for largura in (390, 1440):
            for acao in ('data-cat-acao', 'data-gcat-acao'):
                with self.subTest(largura=largura, acao=acao):
                    pg = self.abrir(largura)
                    pg.evaluate("location.hash = '#/ajustes'")
                    pg.click('[data-aj-sec=categorias]')
                    passos = pg.evaluate('history.length')
                    for abrir, nome in ((f'[{acao}=nova]', 'Feira'), (f'[{acao}=editar][data-cat=Feira]', 'Hortifruti')):
                        pg.click(abrir)
                        pg.fill('dialog[open] input[name=nome]', nome)
                        pg.click('dialog[open] [type=submit]')
                        pg.wait_for_selector('dialog', state='detached')
                        self.assertTrue(pg.locator(f'[{acao}=editar][data-cat={nome}]').is_visible())
                    self.assertEqual(pg.evaluate('history.length'), passos)
                    self.assertEqual(self.erros, [])

    def test_ultima_subtarefa_conclui_com_desfazer(self):
        for largura in (390, 1440):
            for rec in (None, {'freq': 'diaria', 'intervalo': 1}):
                with self.subTest(largura=largura, rec=rec):
                    pg = self.abrir(largura)
                    pg.evaluate("""rec => { App.estado.itens = []; App.itens.criar({ id: 'tsub', titulo: 'mala', data: App.u.hoje(), recorrencia: rec, subtarefas: [{ t: 'a', feito: true }, { t: 'b', feito: false }] }); location.hash = '#/janela/tarefas'; }""", rec)
                    pg.click('li.tarefa[data-id=tsub] [data-acao=abrir]')
                    pg.click('li.tarefa[data-id=tsub] [data-acao=sub][data-n="1"]')
                    self.assertTrue(pg.evaluate("App.itens.achar('tsub').feito"))
                    pg.locator('.toast', has_text='Concluída').get_by_role('button', name='Desfazer').click()
                    self.assertEqual(pg.evaluate("(i => [i.feito, i.subtarefas.map(s => s.feito), i.recorrencia])(App.itens.achar('tsub'))"), [False, [True, False], rec])
                    self.assertEqual(pg.evaluate('App.itens.tarefas().length'), 1)
                    self.assertEqual(self.erros, [])

    def test_nova_categoria_sem_nome_nao_salva(self):
        pg = self.abrir(390)
        pg.evaluate('App.estado.itens = []; App.salvar()')
        pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
        pg.fill('dialog[open] input[name=titulo]', 'com categoria')
        pg.evaluate("document.querySelector('dialog[open] [data-chip=lista]').click()")
        pg.select_option('dialog[open] select[name=categoria]', '__nova')
        for vazio in ('', '   '):
            pg.fill('dialog[open] input[name=novaLista]', vazio)
            pg.click('dialog[open] [type=submit]')
            pg.locator('dialog[open]', has_text='Escreva um nome.').wait_for()
            self.assertEqual(pg.evaluate('App.itens.tarefas().length'), 0)
        pg.fill('dialog[open] input[name=novaLista]', 'Feira')
        pg.click('dialog[open] [type=submit]')
        pg.wait_for_selector('dialog', state='detached')
        self.assertEqual(pg.evaluate('App.itens.tarefas().map(i => i.categoria)'), ['Feira'])
        pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
        pg.fill('dialog[open] input[name=titulo]', 'sem categoria')
        pg.evaluate("document.querySelector('dialog[open] [data-chip=lista]').click()")
        pg.select_option('dialog[open] select[name=categoria]', '__nova')
        pg.select_option('dialog[open] select[name=categoria]', '')
        pg.click('dialog[open] [type=submit]')
        pg.wait_for_selector('dialog', state='detached')
        self.assertEqual(self.erros, [])

    def test_valor_da_tarefa_tem_o_mesmo_teto_do_gasto(self):
        pg = self.abrir(390)
        for campo, chip in (('valorMin', 'valor'), ('valorMax', 'valor'), ('valorPago', 'pagamento')):
            with self.subTest(campo=campo):
                antes = pg.evaluate('App.itens.tarefas().length')
                pg.evaluate('App.abrirItem(null, { janelaId: "tarefas" })')
                pg.fill('dialog[open] input[name=titulo]', campo)
                pg.evaluate("c => document.querySelector(`dialog[open] [data-chip=${c}]`).click()", chip)
                if campo == 'valorPago':
                    pg.evaluate("document.querySelector('dialog[open] input[name=pago]').click()")
                pg.fill(f'dialog[open] input[name={campo}]', '10000000')
                pg.click('dialog[open] [type=submit]')
                pg.wait_for_timeout(400)
                self.assertEqual(pg.evaluate('App.itens.tarefas().length'), antes)
                pg.fill(f'dialog[open] input[name={campo}]', '9999999')
                pg.click('dialog[open] [type=submit]')
                pg.wait_for_selector('dialog', state='detached')
                self.assertEqual(pg.evaluate('c => App.itens.tarefas().find(i => i.titulo === c)[c]', campo), 9999999)
        self.assertEqual(self.erros, [])

    def test_linha_com_muitos_espacos_nao_trava_a_importacao(self):
        pg = self.abrir(1440)
        pg.evaluate("App.estado.itens = []; App.salvar(); App.importador.abrir()")
        zip_ = io.BytesIO()
        with zipfile.ZipFile(zip_, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr('.obsidian/app.json', '{}')
            z.writestr('c/a.md', '- [ ] pagar #conta/luz #casa  \n- [ ] #so etiqueta\n' + ('- [ ] a' + ' ' * 19900 + 'b\n') * 40)
        inicio = time.monotonic()
        pg.set_input_files('dialog[open] [data-imp-file]', {'name': 'cofre.zip', 'mimeType': 'application/zip', 'buffer': zip_.getvalue()})
        pg.wait_for_function("() => [...document.querySelectorAll('dialog[open] button')].some(b => /^Importar/.test(b.textContent.trim()) && !b.disabled)", timeout=60000)
        self.assertLess(time.monotonic() - inicio, 4)
        pg.evaluate("[...document.querySelectorAll('dialog[open] button')].find(b => /^Importar/.test(b.textContent.trim()) && !b.disabled).click()")
        pg.wait_for_function('() => App.itens.tarefas().length > 0')
        titulos = pg.evaluate('App.itens.tarefas().map(i => i.titulo)')
        self.assertIn('pagar', titulos)
        self.assertIn('#so etiqueta', titulos)
        self.assertEqual(self.erros, [])

    def test_pasta_de_rede_nao_vira_comando(self):
        pg = self.abrir(390)
        for local, gera in (('\\\\10.0.0.9\\share', False), ('//servidor/pasta', False), ('  \\/servidor', False), ('C:\\Projetos\\App', True), ('/home/eu/app', True)):
            with self.subTest(local=local):
                pg.evaluate("local => App.detalheProjeto(App.projetos.criar({ nome: 'rede', local }))", local)
                folha = pg.locator('dialog[open]')
                folha.wait_for()
                self.assertEqual('claude --continue' in folha.inner_text(), gera)
                self.assertEqual('Pasta de rede: o comando não é gerado.' in folha.inner_text(), not gera)
                self.assertEqual(folha.locator('[data-copiar]').count(), 2 if gera else 1)
                pg.evaluate("document.querySelector('dialog[open]').close()")
                pg.wait_for_selector('dialog', state='detached')
        self.assertEqual(self.erros, [])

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
            self.assertEqual(pg.locator('dialog').count(), 0)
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

    def test_limite_de_categoria_avisa_perto_e_acima(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            pg.evaluate('''() => {
              App.categoriasGasto.criar('Feira');
              App.itens.criar({ tipo: 'gasto', titulo: 'banca', categoria: 'Feira', data: App.u.hoje(), valorPago: 50 });
              App.itens.criar({ titulo: 'a pagar', categoria: 'Feira', data: App.u.hoje(), valorMin: 900, valorMax: 900, pago: false });
              location.hash = '#/gastos';
            }''')
            linha = pg.locator('.gs-cat[data-cat=Feira]')
            pg.click('[data-acao=limites]')
            campo = pg.locator('dialog[open] .campo', has_text='Feira').locator('input')
            salvar = pg.locator('dialog[open]').get_by_role('button', name='Salvar')
            campo.fill('abc')
            salvar.click()
            self.assertEqual(pg.locator('dialog[open] .campo-erro').count(), 1)
            campo.fill('100')
            salvar.click()
            pg.wait_for_selector('dialog', state='detached')
            self.esperar(pg, "document.querySelector('.gs-cat[data-cat=Feira] .gs-lim')")
            self.assertIn('restam R$ 50', linha.inner_text())
            for frase, estado, aviso, texto in (('30 feira', 'perto', 'Perto do limite', 'restam R$ 20'),
                                                ('20 feira', 'atingido', 'Limite atingido', 'atingido'),
                                                ('5 feira', 'acima', 'Limite estourado', 'Passou R$ 5 do limite')):
                pg.fill('.gr-campo', frase)
                pg.press('.gr-campo', 'Enter')
                self.esperar(pg, f"document.querySelector('.gs-cat.{estado}[data-cat=Feira]')")
                self.assertIn(aviso, pg.locator('dialog.folha-alerta[open]').inner_text())
                pg.locator('dialog[open]').get_by_role('button', name='Entendi').click()
                pg.wait_for_selector('dialog', state='detached')
                self.assertIn(texto, linha.inner_text())
            self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            for seletor in ('[data-acao=limites]', '.gs-cat[data-cat=Feira]'):
                if largura == 390:
                    self.assertGreaterEqual(pg.locator(seletor).bounding_box()['height'], 44)
            pg.click('[data-acao=mes-antes]')
            self.assertIn('restam R$ 100', linha.inner_text())
            pg.click('[data-acao=limites]')
            campo.fill('')
            salvar.click()
            self.esperar(pg, "!document.querySelector('.gs-lim')")
            self.assertIsNone(pg.evaluate("App.categoriasGasto.mapa().Feira.limite ?? null"))
            self.assertEqual(self.erros, [])

    def test_gasto_novo_so_mostra_aviso_curto_com_desfazer(self):
        for largura, rota in ((390, 'gastos'), (1440, 'inicio')):
            with self.subTest(largura=largura, rota=rota):
                pg = self.abrir(largura)
                pg.evaluate('r => location.hash = "#/" + r', rota)
                if rota == 'inicio':
                    pg.click('.hj-anota [data-modo=gasto]')
                antes = pg.evaluate('App.estado.itens.length')
                for frase, parte in (('900 <b>aluguel</b> amanhã', 'R$ 900,00 a pagar'), ('25 padaria', 'R$ 25,00 lançado')):
                    pg.fill('.gr-campo', frase)
                    pg.press('.gr-campo', 'Enter')
                    aviso = pg.locator('.toast', has_text=parte)
                    aviso.wait_for()
                    self.assertEqual(pg.locator('dialog').count(), 0)
                    self.assertEqual(pg.evaluate('App.estado.itens.length'), antes + 1)
                    aviso.get_by_role('button', name='Desfazer').click()
                    self.assertEqual(pg.evaluate('App.estado.itens.length'), antes)
                    self.assertEqual(pg.input_value('.gr-campo'), frase)
                pg.evaluate('location.hash = "#/ajustes"')
                pg.click('[data-aj-sec=gastos]')
                self.assertEqual(pg.locator('[data-aj-gasto-msg]').count(), 0)
                self.assertTrue(pg.locator('[data-aj-gasto-alerta]').is_checked())
                self.assertEqual(self.erros, [])

    def test_alerta_de_80_por_cento_em_todos_os_caminhos_e_da_para_desligar(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("""() => {
                  App.categoriasGasto.criar('Feira');
                  App.categoriasGasto.atualizar('Feira', { limite: 100 });
                  App.itens.criar({ tipo: 'gasto', titulo: 'banca', categoria: 'Feira', data: App.u.hoje(), valorPago: 50 });
                  App.itens.criar({ id: 'tconta', titulo: 'conta', categoria: 'Feira', data: App.u.hoje(), valorMin: 5, valorMax: 5, pago: false });
                  location.hash = '#/gastos';
                }""")
                alerta = pg.locator('dialog.folha-alerta[open]')
                fechou = lambda: pg.wait_for_selector('dialog', state='detached')
                def anotar(frase):
                    pg.fill('.gr-campo', frase)
                    pg.press('.gr-campo', 'Enter')
                anotar('20 feira')
                pg.locator('.toast', has_text='R$ 20').wait_for()
                pg.wait_for_timeout(200)
                self.assertEqual(alerta.count(), 0)
                anotar('10 feira')
                alerta.wait_for()
                pg.wait_for_timeout(400)
                self.assertIn('R$ 80,00 de R$ 100,00', alerta.inner_text())
                self.assertTrue(pg.evaluate("(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })(document.querySelector('dialog[open] .folha-pe .forte'))"))
                self.assertEqual(alerta.locator('.folha-pe button').all_inner_texts(), ['Ver os gastos', 'Entendi', 'Não quero ver este aviso'])
                self.assertEqual(pg.evaluate('document.activeElement.textContent'), 'Entendi')
                self.assertFalse(pg.evaluate("(d => d.scrollWidth > d.clientWidth)(document.querySelector('dialog[open]'))"))
                for b in alerta.locator('.folha-pe button').all():
                    self.assertGreaterEqual(b.bounding_box()['height'], 40)
                alerta.get_by_role('button', name='Entendi').click()
                fechou()
                anotar('30 feira')
                alerta.wait_for()
                if largura == 390:
                    pg.wait_for_timeout(400)
                    self.assertTrue(pg.evaluate("(() => { const d = document.querySelector('dialog.folha-alerta[open]').getBoundingClientRect(); const t = [...document.querySelectorAll('.toast')]; return t.length > 0 && t.every(x => x.getBoundingClientRect().bottom <= d.top); })()"))
                self.assertIn('Limite estourado', alerta.inner_text())
                self.assertEqual(alerta.locator('.folha-pe button').all_inner_texts(), ['Ver os gastos', 'Subir o limite', 'Entendi', 'Não quero ver este aviso'])
                pg.keyboard.press('Escape')
                fechou()
                self.assertTrue(pg.evaluate('App.gastoRapido.alertaLigado()'))
                pg.locator('.gs-linha[data-id=tconta] [data-acao=pago]').click()
                alerta.wait_for()
                alerta.get_by_role('button', name='Entendi').click()
                fechou()
                pg.locator('.gs-linha', has_text='banca').locator('.gs-abrir').click()
                pg.fill('dialog[open] input[name=descricao]', 'banca nova')
                pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
                fechou()
                pg.wait_for_timeout(200)
                self.assertEqual(alerta.count(), 0)
                pg.locator('.gs-linha', has_text='banca nova').locator('.gs-abrir').click()
                pg.fill('dialog[open] input[name=valor]', '60')
                pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
                alerta.wait_for()
                alerta.get_by_role('button', name='Não quero ver este aviso').click()
                fechou()
                pg.locator('.toast', has_text='abra Ajustes e toque em Gastos').wait_for()
                anotar('1 feira')
                pg.wait_for_timeout(300)
                self.assertEqual(alerta.count(), 0)
                self.assertEqual(pg.evaluate("App.registros.paraEnvio('prefs', App.estado.prefs).gastoAlerta80"), False)
                self.assertEqual(pg.evaluate("App.registros.validar('prefs', { gastoAlerta80: false }).gastoAlerta80"), False)
                pg.wait_for_timeout(300)
                pg.reload()
                pg.evaluate('location.hash = "#/ajustes"')
                pg.click('[data-aj-sec=gastos]')
                chave = pg.locator('[data-aj-gasto-alerta]')
                self.assertFalse(chave.is_checked())
                chave.check()
                self.assertFalse(pg.evaluate("'gastoAlerta80' in App.estado.prefs"))
                pg.evaluate('location.hash = "#/inicio"')
                pg.click('.hj-anota [data-modo=gasto]')
                anotar('2 feira')
                alerta.wait_for()
                self.assertEqual(self.erros, [])

    def test_calendario_exporta_e_importa_ics(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura, accept_downloads=True)
                pg.evaluate("""() => {
                  App.estado.itens = [];
                  App.itens.criar({ id: 'tum', titulo: 'Pagar, luz; já', notas: 'linha 1\\nlinha 2 ' + 'ç'.repeat(120), data: '2026-12-20', hora: '09:30' });
                  App.itens.criar({ id: 'tdois', tipo: 'compromisso', titulo: 'Viagem', data: '2026-12-21', dataFim: '2026-12-23', local: 'Santos' });
                  App.itens.criar({ id: 'ttres', tipo: 'compromisso', titulo: 'Aluguel', data: '2026-01-31', hora: '22:00', horaFim: '01:00', recorrencia: { freq: 'mensal', intervalo: 1 } });
                  App.salvar();
                  location.hash = '#/calendario';
                }""")
                botao = pg.get_by_role('button', name='Importar ou exportar')
                caixa = botao.bounding_box()
                self.assertGreaterEqual(round(min(caixa['width'], caixa['height']), 2), 40)
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                pg.wait_for_timeout(500)
                botao.click()
                with pg.expect_download() as baixado:
                    pg.get_by_role('menuitem', name='Exportar em .ics').click()
                arquivo = pathlib.Path(baixado.value.path()).read_bytes()
                self.assertTrue(all(len(l) <= 75 for l in arquivo.split(b'\r\n')))
                antes = pg.evaluate('JSON.stringify(App.estado.itens.map(i => [i.id, i.tipo, i.titulo, i.notas, i.data, i.hora, i.dataFim || null, i.horaFim || null, i.local || "", i.recorrencia && i.recorrencia.freq]).sort())')
                def importar(conteudo):
                    botao.click()
                    with pg.expect_file_chooser() as escolha:
                        pg.get_by_role('menuitem', name='Importar arquivo .ics').click()
                    escolha.value.set_files({'name': 'a.ics', 'mimeType': 'text/calendar', 'buffer': conteudo})
                folha = pg.locator('dialog.folha-ics[open]')
                def fechar():
                    folha.get_by_role('button', name='Fechar', exact=True).click()
                    pg.wait_for_selector('dialog', state='detached')
                importar(arquivo)
                folha.wait_for()
                self.assertIn('Entraram: 0', folha.inner_text())
                self.assertIn('Já estavam aqui: 3', folha.inner_text())
                fechar()
                pg.evaluate('App.estado.itens = []; App.salvar()')
                importar(arquivo)
                folha.wait_for()
                self.assertIn('Entraram: 3', folha.inner_text())
                fechar()
                self.assertEqual(pg.evaluate('JSON.stringify(App.estado.itens.map(i => [i.id, i.tipo, i.titulo, i.notas, i.data, i.hora, i.dataFim || null, i.horaFim || null, i.local || "", i.recorrencia && i.recorrencia.freq]).sort())'), antes)
                hostil = '\r\n'.join(['BEGIN:VCALENDAR',
                  'BEGIN:VEVENT', 'UID:a@x', 'DTSTART:20261224T120000Z', 'DTEND:20261224T130000Z', 'SUMMARY:<img src=x onerror="window.furou=1">', 'BEGIN:VALARM', 'SUMMARY:alarme', 'END:VALARM', 'END:VEVENT',
                  'BEGIN:VEVENT', 'UID:a@x', 'DTSTART:20261224T120000Z', 'SUMMARY:de novo', 'END:VEVENT',
                  'BEGIN:VEVENT', 'UID:b@x', 'DTSTART;VALUE=DATE:20261225', 'DTEND;VALUE=DATE:20261226', 'RRULE:FREQ=WEEKLY;COUNT=3', 'SUMMARY:semanal', 'END:VEVENT',
                  'BEGIN:VEVENT', 'UID:c@x', 'DTSTART:20261226T100000', 'STATUS:CANCELLED', 'END:VEVENT',
                  'BEGIN:VEVENT', 'UID:d@x', 'SUMMARY:sem data', 'END:VEVENT',
                  'BEGIN:VEVENT', 'UID:__proto__', 'DTSTART;TZID="Fuso Inventado":20261227T080000', 'DURATION:PT90M', 'SUMMARY:fuso', 'END:VEVENT',
                  'BEGIN:VTODO', 'UID:e@x', 'DUE;VALUE=DATE:20261228', 'SUMMARY:a fazer', 'END:VTODO', 'END:VCALENDAR']).encode()
                total = pg.evaluate('App.estado.itens.length')
                importar(hostil)
                folha.wait_for()
                texto = folha.inner_text()
                for parte in ('Entraram: 4', 'Já estavam aqui: 1', 'Cancelados: 1', 'Sem data: 1', 'só a primeira data entrou: 1'):
                    self.assertIn(parte, texto)
                self.assertEqual(pg.evaluate('App.estado.itens.length'), total + 4)
                self.assertEqual(pg.evaluate("App.estado.itens.find(i => i.titulo === 'fuso').horaFim"), '09:30')
                self.assertEqual(pg.evaluate("App.estado.itens.find(i => i.titulo === 'a fazer').tipo"), 'tarefa')
                folha.get_by_role('button', name='Desfazer importação').click()
                pg.wait_for_selector('dialog', state='detached')
                self.assertEqual(pg.evaluate('App.estado.itens.length'), total)
                importar(hostil)
                folha.wait_for()
                fechar()
                pg.locator('.toast', has_text='Itens importados do calendário: 4').get_by_role('button', name='Desfazer').click()
                self.assertEqual(pg.evaluate('App.estado.itens.length'), total)
                self.assertIsNone(pg.evaluate('window.furou ?? null'))
                muitos = 'BEGIN:VCALENDAR\r\n' + ''.join(f'BEGIN:VEVENT\r\nUID:m{n}@x\r\nDTSTART;VALUE=DATE:20270101\r\nEND:VEVENT\r\n' for n in range(2003)) + 'END:VCALENDAR'
                self.assertEqual(pg.evaluate('t => { const r = App.agendaIcs.ler(t); return [r.itens.length, r.conta.sobra]; }', muitos), [2000, 3])
                importar(b'x' * (5 * 1024 * 1024 + 1))
                pg.locator('.toast', has_text='passa de 5 MB').wait_for()
                importar(b'ola')
                pg.locator('.toast', has_text='não é um calendário').wait_for()
                self.assertEqual(self.erros, [])

    def test_lixeira_diz_o_que_era_e_onde_estava(self):
        pg = self.abrir(390)
        pg.evaluate('''() => {
          const f = App.pastas.criar({ nome: 'Trabalho' }), g = App.pastas.criar({ nome: 'Velha' });
          const j = App.janelas.criar({ nome: 'Reforma' }), p = App.projetos.criar({ nome: 'Site' });
          const n = [App.notas.criar({ titulo: 'ata', pastaId: f.id }), App.notas.criar({ titulo: 'solta' }), App.notas.criar({ titulo: 'antiga', pastaId: g.id }),
            App.notas.criar({ titulo: 'mdnota', modelo: { tipo: 'nota' } }), App.notas.criar({ titulo: 'mdtarefa', modelo: { tipo: 'tarefa', subtarefas: ['a'] } })];
          const i = [App.itens.criar({ titulo: 'pintar', janelaId: j.id, categoria: 'Casa', projetoId: p.id, valorMin: 80, valorMax: 80 }),
            App.itens.criar({ tipo: 'compromisso', titulo: 'dentista', data: App.u.hoje(), local: 'Centro' }),
            App.itens.criar({ tipo: 'gasto', titulo: 'banca', categoria: 'Feira', data: '2026-12-20', valorPago: 5 }),
            App.itens.criar({ tipo: 'gasto', titulo: 'avulso', data: '2026-12-20', valorPago: 5 })];
          const h = App.habitos.criar({ nome: 'Ler', dias: [1] });
          n.forEach(x => App.notas.excluir(x.id));
          i.forEach(x => App.itens.excluir(x.id));
          App.habitos.excluir(h.id); App.pastas.excluir(g.id); App.projetos.excluir(p.id); App.janelas.excluir(j.id);
          location.hash = '#/lixeira';
        }''')
        pg.wait_for_selector('.lx-linha')
        lidas = dict(pg.evaluate("[...document.querySelectorAll('.lx-linha')].map(l => [l.querySelector('.lx-titulo').textContent.split(' · ')[0], l.querySelector('.lx-origem').textContent])"))
        self.assertEqual(lidas, {
            'ata': 'Nota · Pasta: Trabalho', 'solta': 'Nota · Sem pasta', 'antiga': 'Nota · Pasta: Velha (na Lixeira)',
            'mdnota': 'Modelo de nota', 'mdtarefa': 'Modelo de tarefa',
            'pintar': 'Tarefa · Janela: Reforma (na Lixeira) · Projeto: Site (na Lixeira) · Categoria: Casa · A pagar: R$ 80',
            'dentista': 'Compromisso · Local: Centro', 'banca': 'Gasto · Categoria: Feira · Data: 20/12/2026', 'avulso': 'Gasto · Sem categoria · Data: 20/12/2026',
            'Ler': 'Hábito', 'Velha': 'Pasta de notas', 'Site': 'Projeto', 'Reforma': 'Janela'})
        self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
        self.assertEqual(self.erros, [])

    def test_limite_acompanha_renomear_excluir_e_importar(self):
        pg = self.abrir(1440)
        r = pg.evaluate('''() => {
          const g = App.categoriasGasto, ler = n => (g.mapa()[n] || {}).limite ?? null;
          g.criar('Feira');
          g.atualizar('Feira', { limite: 250.5 });
          g.atualizar('Feira', { cor: 'red' });
          g.renomear('Feira', 'Hortifruti');
          const renomeada = ler('Hortifruti');
          const foto = App.categorias.foto();
          g.remover('Hortifruti');
          g.criar('Hortifruti');
          const recriada = ler('Hortifruti');
          App.categorias.restaurar(foto);
          const limpo = [-1, '9', 1e12, 10.005].map((v, i) => { App.categoriasGasto.criar('s' + i); App.estado.prefs['limite:s' + i] = v; return ler('s' + i); });
          App.salvarAgora();
          return { renomeada, recriada, voltou: ler('Hortifruti'), limpo, antigo: App.registros.validar('prefs', App.estado.prefs)['limite:Hortifruti'] };
        }''')
        self.assertEqual(r, {'renomeada': 250.5, 'recriada': None, 'voltou': 250.5, 'limpo': [None, None, None, 10.01], 'antigo': 250.5})
        pg.reload()
        pg.wait_for_selector('#view h1')
        self.assertEqual(pg.evaluate("App.categoriasGasto.mapa().Hortifruti.limite"), 250.5)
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
        pg.click('#rail [data-abre=dinheiro]')
        link.click()
        self.esperar(pg, "App.rota.visao === 'gastos'")
        pg.click('#rail [data-abre=dinheiro]')
        link.click(button='right')
        pg.locator('.menu-app').get_by_text('Desativar').click()
        pg.locator('dialog[open]').get_by_role('button', name='Desativar').click()
        link.wait_for(state='detached')
        self.esperar(pg, 'location.hash === "#/inicio"')
        self.assertEqual(self.erros, [])

    def test_habito_criado_e_marcado_no_inicio_e_na_tela(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            pg.evaluate('location.hash = "#/habitos"')
            pg.click('.visao-habitos [data-hab-novo]')
            pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
            self.assertIn('Escreva um nome.', pg.inner_text('dialog[open]'))
            pg.fill('dialog[open] input[name=nome]', 'Beber água')
            for caixa in pg.locator('dialog[open] input[name=dia]').all():
                caixa.uncheck()
            pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
            self.assertIn('Escolha pelo menos um dia.', pg.inner_text('dialog[open]'))
            for caixa in pg.locator('dialog[open] input[name=dia]').all():
                self.assertGreaterEqual(caixa.bounding_box()['height'], 44)
                caixa.check()
            pg.locator('dialog[open]').get_by_role('button', name='Salvar').click()
            pg.wait_for_selector('dialog', state='detached')
            self.assertEqual(pg.locator('.hab .hab-hoje').count(), 0)
            self.assertNotIn('Marcar hoje', pg.inner_text('.visao-habitos'))
            pg.locator('.hab .hab-cel.hoje').click()
            pg.locator('.hab .hab-seq').get_by_text('Sequência: 1 dia').wait_for()
            ontem = pg.evaluate('App.u.somarDias(App.u.hoje(), -1)')
            pg.locator(f'.hab .hab-cel[data-data="{ontem}"]').click()
            pg.locator('.hab .hab-seq').get_by_text('Sequência: 2 dias').wait_for()
            self.assertEqual(pg.evaluate('document.activeElement.dataset.data'), ontem)
            pg.keyboard.press('ArrowLeft')
            self.assertEqual(pg.evaluate('document.activeElement.dataset.data'), pg.evaluate('App.u.somarDias(App.u.hoje(), -2)'))
            for alvo in ('.hab [data-hab-editar]', '.hab .hab-cel.hoje'):
                caixa = pg.locator(alvo).bounding_box()
                self.assertGreaterEqual(min(caixa['width'], caixa['height']), 44, alvo)
            self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
            pg.evaluate('location.hash = "#/inicio"')
            botao = pg.locator('.hj-habitos .hab-hoje')
            self.assertEqual(botao.get_attribute('aria-pressed'), 'true')
            botao.click()
            self.esperar(pg, "document.querySelector('.hj-habitos .hab-hoje').getAttribute('aria-pressed') === 'false'")
            self.assertIn('Sequência: 1 dia', botao.inner_text())
            pg.reload()
            pg.wait_for_selector('.hj-habitos .hab-hoje[aria-pressed=false]')
            self.assertEqual(self.erros, [])

    def test_sequencia_respeita_os_dias_e_a_mudanca_deles(self):
        pg = self.abrir(390)
        r = pg.evaluate("""() => {
          const d = n => App.u.somarDias(App.u.hoje(), n), semana = n => App.u.parse(d(n)).getDay();
          const h = App.habitos.criar({ nome: 'Correr', dias: [semana(0), semana(-2), semana(-4)] });
          const marcar = (...ns) => ns.forEach(n => App.habitos.marcar(h.id, d(n), true));
          marcar(-23, -21, -18, -16, -14, -4, -2);
          const antes = App.habitos.sequencia(h);
          marcar(0);
          const comHoje = App.habitos.sequencia(h);
          marcar(-3);
          const foraDoDia = App.habitos.sequencia(h);
          marcar(1);
          const futuro = App.habitos.marcado(h.id, d(1));
          h.criadoEm = new Date(Date.now() - 40 * 864e5).toISOString();
          App.habitos.atualizar(h.id, { nome: 'Correr', dias: [0, 1, 2, 3, 4, 5, 6] });
          return { antes, comHoje, foraDoDia, futuro, depois: App.habitos.sequencia(h), agenda: h.agenda.length };
        }""")
        self.assertEqual(r['antes'], {'atual': 2, 'melhor': 5})
        self.assertEqual(r['comHoje'], {'atual': 3, 'melhor': 5})
        self.assertEqual(r['foraDoDia'], r['comHoje'])
        self.assertFalse(r['futuro'])
        self.assertEqual(r['agenda'], 2)
        self.assertEqual(r['depois']['melhor'], 5)
        self.assertEqual(self.erros, [])

    def test_sequencia_sem_frase_de_motivo(self):
        pg = self.abrir(390)
        pg.evaluate("""() => { App.habitos.criar({ nome: 'Ler', dias: [0, 1, 2, 3, 4, 5, 6] }); location.hash = '#/habitos'; }""")
        dia = lambda n: pg.evaluate('n => App.u.somarDias(App.u.hoje(), n)', n)
        clicar = lambda n: pg.locator(f'.hab-cel[data-data="{dia(n)}"]').click()
        seq = pg.locator('.hab-seq strong')
        for passo, texto in ((-3, 'Sequência: 0 dias'), (-1, 'Sequência: 1 dia'), (-2, 'Sequência: 3 dias'), (0, 'Sequência: 4 dias')):
            clicar(passo)
            self.assertEqual(seq.inner_text(), texto)
            self.assertNotIn('faltou marcar', pg.inner_text('.visao-habitos'))
        self.assertEqual(self.erros, [])

    def test_tamanho_de_cada_habito_no_menu_dele(self):
        for largura, opc in ((390, {'has_touch': True, 'is_mobile': True}), (1440, {})):
            with self.subTest(largura=largura):
                pg = self.abrir(largura, **opc)
                pg.evaluate("""() => { for (const nome of ['Ler', 'Correr']) App.habitos.criar({ nome, dias: [0, 1, 2, 3, 4, 5, 6] }); location.hash = '#/habitos'; }""")
                ler, correr = pg.locator('.hab', has_text='Ler'), pg.locator('.hab', has_text='Correr')
                self.assertEqual(pg.locator('[data-hab-visao]').count(), 0)
                self.assertEqual(ler.locator('.hab-cel').count(), 35)
                ler.locator('h2').scroll_into_view_if_needed()
                pg.wait_for_timeout(500)
                ler.locator('h2').click(button='right')
                self.assertEqual(pg.locator('.menu-app [role=menuitem]').all_inner_texts(), ['Compacto', 'Editar hábito', 'Selecionar vários', 'Excluir hábito'])
                pg.get_by_role('menuitem', name='Compacto').click()
                self.esperar(pg, "document.querySelectorAll('.hab.compacto').length === 1")
                self.assertEqual([ler.locator('.hab-cel').count(), correr.locator('.hab-cel').count()], [7, 35])
                self.esperar(pg, "(document.activeElement.dataset.foco || '').endsWith(':editar')")
                caixa = ler.locator('.hab-cel.hoje').bounding_box()
                self.assertGreaterEqual(min(caixa['width'], caixa['height']), 44)
                ler.locator('.hab-cel.hoje').click()
                ler.locator('.hab-topo').get_by_text('Sequência: 1 dia').wait_for()
                pg.wait_for_timeout(300)
                pg.reload()
                pg.wait_for_selector('.hab.compacto')
                self.assertEqual(ler.locator('.hab-cel.hoje').get_attribute('aria-pressed'), 'true')
                ler.locator('.hab-cel.hoje').focus()
                pg.keyboard.press('Shift+F10')
                pg.get_by_role('menuitem', name='Completo').wait_for()
                self.assertEqual(pg.locator('.menu-app').count(), 1)
                pg.keyboard.press('Enter')
                self.esperar(pg, "!document.querySelector('.hab.compacto')")
                if largura == 390:
                    r = correr.locator('h2').bounding_box()
                    cdp = pg.context.new_cdp_session(pg)
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': r['x'] + 5, 'y': r['y'] + 5}]})
                    pg.wait_for_timeout(800)
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                    pg.get_by_role('menuitem', name='Compacto').click()
                    self.esperar(pg, "document.querySelectorAll('.hab.compacto').length === 1")
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_quem_usava_compacto_continua_compacto(self):
        pg = self.abrir(390)
        pg.evaluate("""() => { const h = App.habitos.criar({ nome: 'Ler', dias: [0, 1, 2, 3, 4, 5, 6] });
          App.habitos.criar({ nome: 'Correr', dias: [0, 1, 2, 3, 4, 5, 6] });
          App.estado.prefs.habitosCompacto = true; App.estado.prefs['habitoCompacto:' + h.id] = false; App.salvar(); location.hash = '#/habitos'; }""")
        self.esperar(pg, "document.querySelectorAll('.hab').length === 2 && document.querySelectorAll('.hab.compacto').length === 1")
        pg.wait_for_timeout(300)
        pg.reload()
        self.esperar(pg, "document.querySelectorAll('.hab.compacto').length === 1")
        r = pg.evaluate("App.registros.validar('prefs', App.estado.prefs)")
        self.assertEqual(sorted(v for k, v in r.items() if k.startswith('habito')), [False, True])
        self.assertEqual(self.erros, [])

    def test_semana_comeca_no_domingo_nos_dois_idiomas(self):
        pg = self.abrir(1440)
        pg.evaluate("App.habitos.criar({ nome: 'Ler', dias: [0, 1, 2, 3, 4, 5, 6] })")
        for idioma, domingo in (('pt', 'dom'), ('en', 'sun')):
            pg.evaluate('i => { App.estado.prefs.idioma = i; App.salvar(); }', idioma)
            for rota, alvo in (('inicio', '.hj-d'), ('calendario', '.cal-semana span'), ('habitos', '.hab-sem')):
                pg.evaluate('r => { location.hash = "#/" + r; }', rota)
                self.esperar(pg, f"(document.querySelector('{alvo}')?.textContent || '').trim().toLowerCase().startsWith('{domingo}')")
            self.assertEqual(pg.evaluate("App.u.parse(document.querySelector('.hab-cel').dataset.data).getDay()"), 0)
            pg.evaluate('App.habitos.abrir(null)')
            self.assertEqual(pg.locator('dialog[open] [name=dia]').first.get_attribute('value'), '0')
            pg.keyboard.press('Escape')
            pg.wait_for_selector('dialog', state='detached')
            pg.evaluate('location.hash = "#/calendario"')
            pg.wait_for_selector('.cal-dia')
            self.assertEqual(pg.evaluate("App.u.parse(document.querySelector('.cal-dia').dataset.dia).getDay()"), 0)
        self.assertEqual(self.erros, [])

    def test_texto_digitado_comeca_a_esquerda(self):
        pg = self.abrir(390)
        for abrir in ('App.habitos.abrir(null)', 'App.abrirProjeto(null)', "App.abrirItem(null, { tipo: 'compromisso' })"):
            pg.evaluate(f'() => {{ {abrir}; }}')
            pg.locator('dialog[open]').wait_for()
            direita = pg.evaluate("""() => [...document.querySelectorAll('dialog[open] .campo input:not([type=checkbox]):not([type=radio])')]
              .filter(i => !['left', 'start'].includes(getComputedStyle(i).textAlign)).map(i => i.name)""")
            self.assertEqual(direita, [], abrir)
            pg.keyboard.press('Escape')
            pg.wait_for_selector('dialog', state='detached')
        self.assertEqual(self.erros, [])

    def test_habito_excluido_restaurado_e_apagado_de_vez(self):
        pg = self.abrir(1440)
        pg.evaluate("""() => {
          const h = App.habitos.criar({ nome: 'Ler', dias: [0, 1, 2, 3, 4, 5, 6] });
          App.habitos.marcar(h.id, App.u.hoje(), true);
          location.hash = '#/habitos';
        }""")
        pg.click('.hab [data-hab-editar]')
        pg.click('dialog[open] [data-hab-excluir]')
        pg.locator('.visao-habitos .vazio').wait_for()
        pg.evaluate('location.hash = "#/lixeira"')
        pg.locator('.lx-linha', has_text='Ler').get_by_role('button', name='Restaurar').click()
        self.esperar(pg, 'App.habitos.ativos().length === 1')
        self.assertEqual(pg.evaluate('App.habitos.sequencia(App.habitos.ativos()[0]).atual'), 1)
        pg.evaluate('App.habitos.excluir(App.habitos.ativos()[0].id)')
        linha = pg.locator('.lx-linha', has_text='Ler')
        linha.get_by_role('button', name='Excluir para sempre').click()
        linha.get_by_role('button', name='Excluir para sempre').click()
        self.esperar(pg, 'App.estado.habitos.length === 0')
        self.assertEqual(self.erros, [])

    def test_habitos_sincronizam_por_dia_e_entram_no_arquivo(self):
        pg = self.abrir(390)
        r = pg.evaluate("""() => {
          const h = App.habitos.criar({ nome: 'Alongar', dias: [0, 1, 2, 3, 4, 5, 6] });
          const ontem = App.u.somarDias(App.u.hoje(), -1), hoje = App.u.hoje(), t = new Date(Date.now() + 1000).toISOString();
          App.habitos.marcar(h.id, hoje, true);
          App.registros.aplicar([{ tipo: 'painel', id: h.id + '~' + ontem, t, dados: App.registros.validar('painel', { id: h.id + '~' + ontem, feito: true }) }]);
          const chaves = [...App.registros.mapa().keys()].filter(k => k.startsWith('painel:'));
          const antigo = App.registros.validar('painel', { blocos: [] });
          const arquivo = App.exportar();
          arquivo.habitos.push({ id: 'h<x', agenda: [{ de: '', dias: [1] }] }, { id: 'hruim', nome: 'x', agenda: [{ de: '', dias: [9] }] }, { id: h.id + '~2026-02-30', feito: true });
          const pronto = App.prepararImportacao(arquivo);
          const semHabitos = App.exportar();
          delete semHabitos.habitos;
          App.aplicarImportacao(App.prepararImportacao(semHabitos));
          return { id: h.id, chaves, antigo, seq: App.habitos.sequencia(App.habitos.ativos()[0]), resumo: pronto.resumo.habitos, descartados: pronto.resumo.descartados, ficaram: App.estado.habitos.length };
        }""")
        self.assertEqual(len(r['chaves']), 3, r)
        self.assertIsNone(r['antigo'])
        self.assertEqual(r['seq'], {'atual': 2, 'melhor': 2})
        self.assertEqual(r['resumo'], {'apaga': 0, 'mantem': 1, 'novos': 0})
        self.assertEqual(r['descartados'], 3)
        self.assertEqual(r['ficaram'], 3)
        self.assertEqual(self.erros, [])

    def test_habitos_desligados_somem_do_inicio_e_a_barra_nao_muda(self):
        pg = self.abrir(390)
        barra = pg.locator('#abas a').all_inner_texts()
        self.assertNotIn('Hábitos', barra)
        pg.evaluate("App.habitos.criar({ nome: 'Ler', dias: [0, 1, 2, 3, 4, 5, 6] })")
        pg.locator('.hj-habitos .hab-hoje').wait_for()
        pg.click('#abas [data-aba-mais]')
        pg.locator('dialog[open] a[data-chave=habitos]').click()
        pg.locator('.visao-habitos .hab').wait_for()
        pg.evaluate('App.modulos.definir("habitos", false); location.hash = "#/inicio"')
        pg.locator('.hj-habitos').wait_for(state='hidden')
        pg.evaluate('location.hash = "#/habitos"')
        self.esperar(pg, 'location.hash === "#/inicio"')
        self.assertEqual(self.erros, [])

    def aparelho(self, srv, locale='pt-BR'):
        ctx = self.nav.new_context(viewport={'width': 390, 'height': 844}, locale=locale, service_workers='block')
        self.addCleanup(ctx.close)
        return ctx, self.aba(srv, ctx)

    def aba(self, srv, ctx):
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: self.erros.append(str(e)))
        pg.goto(srv.base)
        pg.wait_for_function("document.querySelector('#view h1') || document.querySelector('#contaTela input[name=aceite]')")
        if pg.locator('#contaTela input[name=aceite]').count():
            pg.check('#contaTela input[name=aceite]')
            pg.click('#contaTela button[type=submit]')
        pg.wait_for_selector('#view h1')
        self.sincronizar(pg)
        return pg

    def sincronizar(self, pg):
        self.assertTrue(pg.evaluate('App.sync.puxarAgora()'))
        self.assertEqual(pg.evaluate('App.sync.situacao()'), 'sincronizado')

    def nuvem(self):
        self.erros = []
        banco = Banco()
        return banco, self.servir(banco=banco)

    CRIAR_QUADRO = """() => {
      const q = App.quadros.criar({ nome: 'Mapa' });
      const [a, b] = App.quadros.criarCards(q.id, [{ t: 'texto', texto: 'um', x: 10, y: 20 }, { t: 'link', url: 'https://exemplo.com/a', x: -300.6, y: 5, w: 200, h: 90, cor: 'blue' }]);
      const s = App.quadros.criarSeta(q.id, { de: a.id, para: b.id, ladoDe: 'direita', ladoPara: 'cima', rotulo: 'leva a', traco: 'tracejado', pontas: 'ambas' });
      return { q: q.id, a: a.id, b: b.id, s: s.id };
    }"""
    SEM_DATAS = "id => { const { criadoEm, atualizadoEm, ...r } = App.quadros.buscar(id) || {}; return r; }"

    def test_quadro_vai_e_volta_pela_nuvem_como_painel(self):
        banco, srv = self.nuvem()
        _, um = self.aparelho(srv)
        habito = um.evaluate("App.habitos.criar({ nome: 'Ler', dias: [1] }).id")
        ids = um.evaluate(self.CRIAR_QUADRO)
        self.sincronizar(um)
        self.assertFalse(um.evaluate('App.sync.temPendencias()'))
        self.assertEqual({t for t, _ in banco.linhas if t in ('quadro', 'painel')}, {'painel'})
        self.assertEqual({i for t, i in banco.linhas if t == 'painel'}, {habito, *ids.values()})
        _, dois = self.aparelho(srv)
        for i in ids.values():
            self.assertEqual(dois.evaluate(self.SEM_DATAS, i), um.evaluate(self.SEM_DATAS, i))
        self.assertEqual(dois.evaluate(self.SEM_DATAS, ids['b']), {'id': ids['b'], 'excluidoEm': None, 't': 'link', 'ref': None, 'texto': '', 'url': 'https://exemplo.com/a', 'x': -301, 'y': 5, 'w': 200, 'h': 90, 'z': 2, 'cor': 'blue'})
        self.assertEqual(dois.evaluate('App.habitos.ativos().length'), 1)
        dois.evaluate('q => { App.quadros.excluir(q); location.hash = "#/lixeira"; }', ids['q'])
        linha = dois.locator('.lx-linha', has_text='Mapa')
        self.assertEqual(linha.locator('.lx-origem').inner_text(), 'Quadro · 2 cards · 1 seta')
        linha.get_by_role('button', name='Excluir para sempre').click()
        linha.get_by_role('button', name='Excluir para sempre').click()
        self.esperar(dois, 'App.estado.quadros.length === 0')
        self.sincronizar(dois)
        self.sincronizar(um)
        self.assertEqual(um.evaluate('App.estado.quadros.length'), 0)
        self.assertTrue(all(banco.linhas['painel', i]['apagado'] for i in ids.values()))
        self.assertFalse(banco.linhas['painel', habito]['apagado'])
        self.assertEqual(self.erros, [])

    def test_quadro_em_dois_aparelhos(self):
        banco, srv = self.nuvem()
        ctx1, um = self.aparelho(srv)
        ids = um.evaluate(self.CRIAR_QUADRO)
        self.sincronizar(um)
        ctx2, dois = self.aparelho(srv)
        mover = '([id, x]) => { App.quadros.mover([{ id, x, y: 1 }]); App.salvarAgora(); }'
        lugar = 'ids => ids.map(id => App.quadros.buscar(id).x)'
        ctx1.set_offline(True)
        ctx2.set_offline(True)
        um.evaluate(mover, [ids['a'], 111])
        dois.evaluate(mover, [ids['b'], 222])
        for ctx, pg in ((ctx1, um), (ctx2, dois), (ctx1, um)):
            ctx.set_offline(False)
            self.sincronizar(pg)
        for pg in (um, dois):
            self.assertEqual(pg.evaluate(lugar, [ids['a'], ids['b']]), [111, 222])
        um.evaluate(mover, [ids['a'], 5])
        um.wait_for_timeout(20)
        dois.evaluate(mover, [ids['a'], 6])
        for pg in (dois, um, dois):
            self.sincronizar(pg)
        self.assertEqual([pg.evaluate(lugar, [ids['a']]) for pg in (um, dois)], [[6], [6]])
        saem = um.evaluate('id => App.quadros.remover([id])', ids['a'])
        self.assertEqual(set(saem), {ids['a'], ids['s']})
        for pg in (um, dois):
            self.sincronizar(pg)
        self.assertEqual(dois.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 1, 'setas': 0})
        um.evaluate('ids => App.quadros.recuperar(ids)', saem)
        for pg in (um, dois):
            self.sincronizar(pg)
        self.assertEqual(dois.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 2, 'setas': 1})
        self.assertEqual(self.erros, [])

    def test_duas_abas_mexem_no_mesmo_quadro(self):
        banco, srv = self.nuvem()
        ctx, um = self.aparelho(srv)
        ids = um.evaluate(self.CRIAR_QUADRO)
        dois = self.aba(srv, ctx)
        um.evaluate('id => App.quadros.mover([{ id, x: 70, y: 1 }])', ids['a'])
        self.esperar(dois, f"App.quadros.buscar('{ids['a']}').x === 70")
        dois.evaluate('id => App.quadros.remover([id])', ids['b'])
        self.esperar(um, f"App.quadros.contagem('{ids['q']}').cards === 1")
        um.evaluate('id => App.quadros.mover([{ id, x: 71, y: 1 }])', ids['a'])
        self.esperar(dois, f"App.quadros.buscar('{ids['a']}').x === 71")
        self.assertEqual(dois.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 1, 'setas': 0})
        escritas = 'window.__n = 0; addEventListener("storage", e => { if (e.key === App.registros.chave()) window.__n++; });'
        um.evaluate(escritas)
        dois.evaluate(escritas)
        um.wait_for_timeout(1500)
        self.assertEqual([um.evaluate('__n'), dois.evaluate('__n')], [0, 0])
        self.assertEqual(self.erros, [])

    def test_relogio_adiantado_nao_faz_duas_abas_reenviarem_sem_parar(self):
        banco, srv = self.nuvem()
        ctx = self.nav.new_context(viewport={'width': 390, 'height': 844}, locale='pt-BR', service_workers='block')
        self.addCleanup(ctx.close)
        ctx.add_init_script("""const Certa = Date; window.Date = class extends Certa {
          constructor(...a) { if (a.length) super(...a); else super(Certa.now() + 36e5); }
          static now() { return Certa.now() + 36e5; } };""")
        um, dois = self.aba(srv, ctx), self.aba(srv, ctx)
        ids = um.evaluate(self.CRIAR_QUADRO)
        um.wait_for_timeout(4000)
        self.assertIn(('painel', ids['a']), banco.linhas)
        antes = banco.gravadas
        um.wait_for_timeout(7000)
        self.assertEqual(banco.gravadas, antes)
        self.assertEqual(dois.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 2, 'setas': 1})
        self.assertEqual(self.erros, [])

    def test_aba_antiga_nao_apaga_os_quadros(self):
        banco, srv = self.nuvem()
        ctx, pg = self.aparelho(srv)
        velha = ctx.new_page()
        velha.goto(srv.base + 'termos.html')
        chave = pg.evaluate('App.registros.chave()')
        gravar = """([chave, mudar]) => { const e = JSON.parse(localStorage.getItem(chave)), m = JSON.parse(localStorage.getItem(chave + ':sync'));
          if (mudar === 'sem') { delete e.quadros; delete e.quadrosSelo; } else { e.quadros = window.velhos.quadros; e.quadrosSelo = window.velhos.quadrosSelo; }
          e.itens.push({ ...e.itens[0], id: 't-' + mudar, titulo: mudar });
          m.pendentes = m.pendentes.filter(k => !k.startsWith('quadro:'));
          localStorage.setItem(chave, JSON.stringify(e)); localStorage.setItem(chave + ':sync', JSON.stringify(m)); }"""
        pg.evaluate("App.itens.criar({ titulo: 'base' })")
        ids = pg.evaluate(self.CRIAR_QUADRO)
        pg.evaluate('App.salvarAgora()')
        velha.evaluate('chave => { window.velhos = JSON.parse(localStorage.getItem(chave)); }', chave)
        pg.evaluate('id => { App.quadros.mover([{ id, x: 555, y: 5 }]); App.salvarAgora(); }', ids['a'])
        for modo in ('sem', 'passado'):
            with self.subTest(modo=modo):
                velha.evaluate(gravar, [chave, modo])
                self.esperar(pg, f"App.itens.achar('t-{modo}') !== null")
                self.assertEqual(pg.evaluate('id => App.quadros.buscar(id).x', ids['a']), 555)
                self.assertEqual(pg.evaluate("chave => JSON.parse(localStorage.getItem(chave)).quadros.find(c => c.x === 555).x", chave), 555)
        self.sincronizar(pg)
        self.assertEqual(banco.linhas['painel', ids['a']]['dados']['x'], 555)
        self.assertEqual(banco.linhas['painel', ids['s']]['apagado'], False)
        pg.close()
        velha.evaluate(gravar, [chave, 'sem'])
        pg = self.aba(srv, ctx)
        self.assertEqual(pg.evaluate('id => App.quadros.buscar(id).x', ids['a']), 555)
        banco.gravar([{'tipo': 'painel', 'id': 'qoutro', 'dados': {'id': 'qoutro', 'nome': 'Outro'}, 'atualizado_em': '2026-12-01T00:00:00.000Z', 'apagado': False}])
        banco.linhas['painel', 'qoutro']['recebido_em'] = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=1)).isoformat(timespec='microseconds')
        velha.evaluate("chave => { const m = JSON.parse(localStorage.getItem(chave + ':sync')); m.cursor = new Date(Date.now() + 36e5).toISOString(); localStorage.setItem(chave + ':sync', JSON.stringify(m)); }", chave)
        self.sincronizar(pg)
        self.assertEqual(pg.evaluate("App.quadros.achar('qoutro')?.nome"), 'Outro')
        self.assertFalse(any(l['apagado'] for l in banco.linhas.values()))
        self.assertEqual(self.erros, [])

    def velho_sem_internet(self, srv, ctx, mudar):
        fora = ctx.new_page()
        fora.goto(srv.base + 'termos.html')
        fora.evaluate(mudar, '00000000-0000-4000-8000-000000000001')
        fora.route('**/nuvem', lambda r: r.abort())
        fora.add_init_script("Object.defineProperty(navigator, 'onLine', { get: () => false })")
        fora.goto(srv.base)
        fora.wait_for_selector('#view h1')
        return fora

    def test_abrir_sem_internet_com_estado_velho_rele_depois(self):
        banco, srv = self.nuvem()
        ctx, pg = self.aparelho(srv)
        ids = pg.evaluate(self.CRIAR_QUADRO)
        self.sincronizar(pg)
        velho = pg.evaluate('localStorage.getItem(App.registros.chave())')
        pg.evaluate("id => App.quadros.atualizar(id, { texto: 'novo' })", ids['a'])
        self.sincronizar(pg)
        pg.close()
        semChave = "uid => { const k = 'organizador-v3:' + uid, e = JSON.parse(localStorage.getItem(k)); delete e.quadros; delete e.quadrosSelo; localStorage.setItem(k, JSON.stringify(e)); }"
        fora = self.velho_sem_internet(srv, ctx, semChave)
        self.assertEqual(fora.evaluate('App.estado.quadros.length'), 0)
        fora.close()
        pg = self.aba(srv, ctx)
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 2, 'setas': 1})
        pg.close()
        fora = self.velho_sem_internet(srv, ctx, "uid => localStorage.setItem('organizador-v3:' + uid, " + json.dumps(velho) + ")")
        self.assertEqual(fora.evaluate('id => App.quadros.buscar(id).texto', ids['a']), 'um')
        fora.evaluate('id => { App.quadros.mover([{ id, x: 77, y: 7 }]); App.salvarAgora(); }', ids['b'])
        fora.close()
        pg = self.aba(srv, ctx)
        self.assertEqual(pg.evaluate('ids => [App.quadros.buscar(ids.a).texto, App.quadros.buscar(ids.b).x]', ids), ['novo', 77])
        self.assertEqual(banco.linhas['painel', ids['a']]['dados']['texto'], 'novo')
        self.assertEqual(banco.linhas['painel', ids['b']]['dados']['x'], 77)
        self.assertEqual(self.erros, [])

    def test_exclusao_definitiva_vence_estado_velho(self):
        banco, srv = self.nuvem()
        ctx, pg = self.aparelho(srv)
        ids = pg.evaluate(self.CRIAR_QUADRO)
        self.sincronizar(pg)
        velho = pg.evaluate('localStorage.getItem(App.registros.chave())')
        pg.route('**/nuvem', lambda r: r.abort())
        pg.evaluate('() => { App.estado.quadros = []; App.salvar(); App.salvarAgora(); }')
        pg.close()
        self.velho_sem_internet(srv, ctx, "uid => localStorage.setItem('organizador-v3:' + uid, " + json.dumps(velho) + ")").close()
        pg = self.aba(srv, ctx)
        self.assertEqual(pg.evaluate('App.estado.quadros.length'), 0)
        self.assertTrue(all(banco.linhas['painel', i]['apagado'] for i in ids.values()))
        self.assertFalse(pg.evaluate('App.sync.temPendencias()'))
        self.assertEqual(self.erros, [])

    def test_aba_parada_nao_perde_card_que_nao_subiu(self):
        banco, srv = self.nuvem()
        ctx, pg = self.aparelho(srv)
        ids = pg.evaluate(self.CRIAR_QUADRO)
        self.sincronizar(pg)
        pg.route('**/nuvem', lambda r: r.abort())
        novo = pg.evaluate("ids => { App.quadros.mover([{ id: ids.a, x: 88, y: 8 }]); const c = App.quadros.criarCard(ids.q, { t: 'texto', texto: 'so aqui' }); App.salvarAgora(); return c.id; }", ids)
        r = pg.evaluate("""([ids, novo]) => {
          const k = App.registros.chave(), e = JSON.parse(localStorage.getItem(k)), pend = new Set(['quadro:' + novo]);
          e.quadros = e.quadros.filter(r => r.id !== novo && r.id !== ids.s);
          Object.assign(e.quadros.find(r => r.id === ids.a), { x: 1, atualizadoEm: '2026-01-01T00:00:00.000Z' });
          e.quadrosSelo += 1000;
          localStorage.setItem(k, JSON.stringify(e));
          App.registros.recarregar(pend);
          const disco = JSON.parse(localStorage.getItem(k)).quadros;
          return [App.quadros.buscar(ids.a).x, !!App.quadros.buscar(novo), !!App.quadros.buscar(ids.s), disco.find(r => r.id === ids.a).x, disco.some(r => r.id === novo)];
        }""", [ids, novo])
        self.assertEqual(r, [88, True, False, 88, True])
        pg.unroute('**/nuvem')
        self.sincronizar(pg)
        self.assertEqual(banco.linhas['painel', ids['a']]['dados']['x'], 88)
        self.assertIn(('painel', novo), banco.linhas)
        self.assertEqual(self.erros, [])

    def test_tipo_novo_rele_a_conta_uma_vez(self):
        banco, srv = self.nuvem()
        ctx, pg = self.aparelho(srv)
        banco.gravar([{'tipo': 'painel', 'id': 'qantes', 'dados': {'id': 'qantes', 'nome': 'Antes'}, 'atualizado_em': '2026-12-01T00:00:00.000Z', 'apagado': False}])
        banco.linhas['painel', 'qantes']['recebido_em'] = '2026-12-01T00:00:00.000000+00:00'
        self.sincronizar(pg)
        self.assertIsNone(pg.evaluate("App.quadros.achar('qantes')"))
        banco.gravar([{'tipo': 'painel', 'id': 'qtrocado', 'dados': {'id': 'q1~c1', 't': 'texto'}, 'atualizado_em': '2026-12-01T00:00:00.000Z', 'apagado': False}])
        self.sincronizar(pg)
        self.assertEqual(pg.evaluate('App.estado.quadros.length'), 0)
        pg.evaluate("""() => { const k = App.registros.chave() + ':sync', m = JSON.parse(localStorage.getItem(k)); delete m.quadros; m.tipos = App.registros.TIPOS.filter(t => t !== 'quadro').join(); localStorage.setItem(k, JSON.stringify(m)); }""")
        pg.close()
        pg = self.aba(srv, ctx)
        self.assertEqual(pg.evaluate("App.quadros.achar('qantes')?.nome"), 'Antes')
        self.assertIsNotNone(pg.evaluate("JSON.parse(localStorage.getItem(App.registros.chave() + ':sync')).quadros.cursor"))
        self.assertEqual(self.erros, [])

    RETRATO = """() => ({ limites: Object.fromEntries(Object.entries(App.estado.prefs).filter(([k]) => k.startsWith('limite:'))), tema: App.estado.prefs.tema,
      cats: Object.fromEntries(Object.entries(App.estado.categorias).map(([n, c]) => [n, [c.cor, c.subs, c.gasto ? c.gasto.cor : null]])), nome: App.estado.perfil.nome, palavras: App.estado.prefs.gastoPalavras || {} })"""

    def par_ligado(self, preparo=''):
        banco, srv = self.nuvem()
        ctx1, um = self.aparelho(srv)
        um.evaluate('() => { ' + preparo + '; App.salvar(); App.salvarAgora(); }')
        self.sincronizar(um)
        ctx2, dois = self.aparelho(srv)
        return banco, (ctx1, um), (ctx2, dois)

    def mexer(self, pg, js):
        pg.evaluate('() => { ' + js + '; App.salvar(); App.salvarAgora(); }')
        pg.wait_for_timeout(5)

    def assentar_par(self, *paginas):
        for pg in paginas:
            pg.context.set_offline(False)
        for pg in (*paginas, *paginas):
            self.sincronizar(pg)
        retratos = [pg.evaluate(self.RETRATO) for pg in paginas]
        self.assertEqual(retratos[0], retratos[1])
        for pg in paginas:
            self.assertFalse(pg.evaluate('App.sync.temPendencias()'))
            self.assertIsNone(pg.evaluate('App.estado.bases ?? null'))
        self.assertEqual(self.erros, [])
        return retratos[0]

    def test_ajustes_de_dois_aparelhos_se_somam(self):
        for sem_rede in (False, True):
            with self.subTest(sem_rede=sem_rede):
                banco, (c1, um), (c2, dois) = self.par_ligado("App.categoriasGasto.criar('Mercado')")
                if sem_rede:
                    c1.set_offline(True)
                    c2.set_offline(True)
                self.mexer(um, "App.categoriasGasto.atualizar('Mercado', { limite: 100 }); App.categorias.criar('Pets', { cor: '#aa00bb' }); App.estado.perfil.nome = 'Ana'")
                if not sem_rede:
                    self.assertTrue(um.evaluate('App.sync.enviarAgora()'))
                self.mexer(dois, "App.estado.prefs.tema = 'escuro'; App.categorias.criar('Viagem', { cor: '#00aabb' })")
                if not sem_rede:
                    self.assertTrue(dois.evaluate('App.sync.enviarAgora()'))
                r = self.assentar_par(dois, um) if sem_rede else self.assentar_par(um, dois)
                self.assertEqual([r['limites'], r['tema'], r['nome']], [{'limite:Mercado': 100}, 'escuro', 'Ana'])
                self.assertEqual([r['cats']['Pets'][0], r['cats']['Viagem'][0]], ['#aa00bb', '#00aabb'])
                self.assertEqual(banco.linhas['prefs', 'geral']['dados']['limite:Mercado'], 100)
                self.assertNotIn('visao', banco.linhas['prefs', 'geral']['dados'])

    def test_ajustes_juntos_respeitam_o_que_foi_apagado(self):
        preparo = "App.categoriasGasto.criar('Mercado'); App.categoriasGasto.criar('Lazer'); App.categoriasGasto.atualizar('Mercado', { limite: 100 }); App.categoriasGasto.atualizar('Lazer', { limite: 50 }); App.categorias.garantir('Casa', 'Luz'); App.categorias.garantir('Casa', 'Água'); App.estado.prefs.notasPorPastas = true"
        banco, (c1, um), (c2, dois) = self.par_ligado(preparo)
        c1.set_offline(True)
        c2.set_offline(True)
        self.mexer(um, "App.categoriasGasto.atualizar('Mercado', { limite: null }); App.categorias.remover('Carro'); App.categorias.remover('Pessoas'); App.estado.categorias.Casa.subs = ['Água', 'Gás']; App.categoriasGasto.atualizar('Lazer', { limite: 60 })")
        self.mexer(dois, "delete App.estado.prefs.notasPorPastas; App.categorias.garantir('Casa', 'Internet'); App.categorias.atualizar('Pessoas', { cor: 'teal' }); App.categoriasGasto.atualizar('Lazer', { limite: 70 })")
        r = self.assentar_par(um, dois)
        self.assertEqual(r['limites'], {'limite:Lazer': 70})
        self.assertNotIn('Carro', r['cats'])
        self.assertEqual(r['cats']['Pessoas'][0], 'teal')
        self.assertEqual(sorted(r['cats']['Casa'][1]), ['Gás', 'Internet', 'Água'])
        self.assertFalse(um.evaluate("'notasPorPastas' in App.estado.prefs"))
        self.mexer(um, "App.categoriasGasto.atualizar('Lazer', { limite: null })")
        self.assertEqual(self.assentar_par(um, dois)['limites'], {})

    def test_categoria_apagada_nao_volta_quando_o_outro_so_reordena(self):
        preparo = "App.categoriasGasto.garantir('Mercado')"
        banco, (c1, um), (c2, dois) = self.par_ligado(preparo)
        c1.set_offline(True)
        c2.set_offline(True)
        self.mexer(um, "App.categorias.remover('Trabalho'); App.categorias.remover('Saúde'); App.categoriasGasto.remover('Mercado')")
        self.mexer(dois, "App.categorias.mover('Trabalho', 0); App.categorias.atualizar('Saúde', { cor: 'teal' }); App.categoriasGasto.mover('Mercado', 99)")
        r = self.assentar_par(um, dois)
        self.assertNotIn('Trabalho', r['cats'])
        self.assertNotIn('Trabalho', banco.linhas['categorias', 'geral']['dados'])
        self.assertEqual(r['cats']['Saúde'][0], 'teal')
        for pg in (um, dois):
            self.assertNotIn('Mercado', pg.evaluate('App.categoriasGasto.nomes()'))

    def test_ajustes_de_tres_aparelhos_em_rodadas(self):
        banco, (c1, um), (c2, dois) = self.par_ligado("App.categoriasGasto.criar('Mercado')")
        c3, tres = self.aparelho(type('S', (), {'base': um.evaluate('location.origin') + '/'}))
        for c in (c1, c2, c3):
            c.set_offline(True)
        self.mexer(um, "App.estado.prefs['limite:Mercado'] = 10")
        self.mexer(dois, "App.estado.prefs['limite:Casa'] = 20; App.estado.prefs.tema = 'claro'")
        self.mexer(tres, "App.estado.prefs['limite:Lazer'] = 30; App.estado.prefs.tema = 'escuro'")
        for c, pg in ((c3, tres), (c1, um), (c2, dois)):
            c.set_offline(False)
            self.sincronizar(pg)
            self.mexer(pg, "App.estado.prefs.gastoPalavras = { ...App.estado.prefs.gastoPalavras, ['p' + Object.keys(App.estado.prefs.gastoPalavras || {}).length + 'x']: 'Mercado' }")
            self.sincronizar(pg)
        for pg in (tres, um, dois):
            self.sincronizar(pg)
        r = [pg.evaluate(self.RETRATO) for pg in (um, dois, tres)]
        self.assertEqual(r[0], r[1])
        self.assertEqual(r[1], r[2])
        self.assertEqual(r[0]['limites'], {'limite:Mercado': 10, 'limite:Casa': 20, 'limite:Lazer': 30})
        self.assertEqual(r[0]['tema'], 'escuro')
        self.assertEqual(len(r[0]['palavras']), 3)
        antes = banco.gravadas
        um.wait_for_timeout(2500)
        for pg in (tres, um, dois):
            self.sincronizar(pg)
        self.assertEqual(banco.gravadas, antes)

    def test_ajustes_sobem_mesmo_com_resposta_perdida_ou_sem_copia_da_ultima(self):
        banco, (c1, um), (c2, dois) = self.par_ligado("App.categoriasGasto.criar('Mercado')")
        um.evaluate("""() => { const de = window.fetch; window.__perder = 1; window.fetch = async (u, o) => { const r = await de(u, o); if (window.__perder && o.body.includes('"gravar"')) { window.__perder = 0; throw new TypeError('Failed to fetch'); } return r; }; }""")
        self.mexer(um, "App.estado.prefs.tema = 'escuro'; App.estado.prefs['limite:Mercado'] = 10")
        self.assertFalse(um.evaluate('App.sync.enviarAgora()'))
        self.assertEqual(banco.linhas['prefs', 'geral']['dados']['tema'], 'escuro')
        self.mexer(um, "App.estado.prefs.tema = 'auto'")
        r = self.assentar_par(um, dois)
        self.assertEqual([r['tema'], r['limites']], ['auto', {'limite:Mercado': 10}])
        c1.set_offline(True)
        self.mexer(um, "App.estado.prefs.tema = 'claro'; delete App.estado.bases")
        self.mexer(dois, "App.estado.prefs['limite:Casa'] = 5; App.estado.prefs.formatoHora = '12'")
        self.sincronizar(dois)
        r = self.assentar_par(um, dois)
        self.assertEqual([r['tema'], r['limites']], ['claro', {'limite:Mercado': 10, 'limite:Casa': 5}])
        self.assertEqual(um.evaluate('App.estado.prefs.formatoHora'), '12')

    def test_ajustes_enviados_ao_mesmo_tempo_nao_se_atropelam(self):
        banco, (c1, um), (c2, dois) = self.par_ligado("App.categoriasGasto.criar('Mercado')")
        self.mexer(um, "App.estado.prefs.tema = 'escuro'")
        dois.evaluate("""() => { const de = window.fetch; window.__segura = new Promise(r => { window.__soltar = r; }); window.fetch = async (u, o) => { if (o.body.includes('"gravar"')) { window.__chegou = 1; await window.__segura; } return de(u, o); }; }""")
        self.mexer(dois, "App.estado.prefs['limite:Mercado'] = 7")
        dois.evaluate('() => { window.__fim = App.sync.enviarAgora(); }')
        self.esperar(dois, 'window.__chegou')
        self.assertTrue(um.evaluate('App.sync.enviarAgora()'))
        dois.evaluate('window.__soltar()')
        self.assertTrue(dois.evaluate('window.__fim'))
        r = self.assentar_par(um, dois)
        self.assertEqual([r['tema'], r['limites']], ['escuro', {'limite:Mercado': 7}])

    def test_ajuste_apagado_na_nuvem_nao_leva_a_edicao_daqui(self):
        banco, (c1, um), (c2, dois) = self.par_ligado()
        c1.set_offline(True)
        self.mexer(um, "App.categorias.criar('Pets', { cor: 'pink' })")
        banco.gravar([{'tipo': 'categorias', 'id': 'geral', 'dados': {}, 'atualizado_em': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds'), 'apagado': True}])
        r = self.assentar_par(um, dois)
        self.assertIn('Pets', r['cats'])
        self.assertIn('Casa', r['cats'])

    def test_ajuste_de_versao_antiga_do_app_nao_trava_a_juncao(self):
        banco, (c1, um), (c2, dois) = self.par_ligado("App.categoriasGasto.criar('Mercado')")
        c1.set_offline(True)
        self.mexer(um, "App.categoriasGasto.atualizar('Mercado', { limite: 100 })")
        linha = banco.linhas['prefs', 'geral']
        banco.gravar([{'tipo': 'prefs', 'id': 'geral', 'dados': {**linha['dados'], 'tema': 'claro', 'apCor': 'azul', 'novaChave': 1}, 'atualizado_em': (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(seconds=20)).isoformat(timespec='milliseconds'), 'apagado': False}])
        r = self.assentar_par(um, dois)
        self.assertEqual([r['tema'], r['limites']], ['claro', {'limite:Mercado': 100}])
        self.assertEqual({type(v) for k, v in banco.linhas['prefs', 'geral']['dados'].items() if k.startswith('limite:')}, {int})
        self.assertNotIn('bases', um.evaluate('JSON.stringify(App.exportar())'))

    def test_sem_conta_duas_abas_nao_se_sobrescrevem(self):
        self.erros = []
        srv = self.servir()
        ctx, a = self.contexto(service_workers='block')
        a.goto(srv.base)
        a.wait_for_selector('#view h1')
        ids = a.evaluate("""() => { const n = t => App.notas.criar({ titulo: t, texto: t }).id, t = x => App.itens.criar({ titulo: x }).id;
          const r = { nota: n('aberta'), outra: n('outra'), some: t('some'), fica: t('fica'), some2: t('some2') };
          App.categoriasGasto.criar('Mercado'); App.categoriasGasto.criar('Lazer'); App.categoriasGasto.atualizar('Lazer', { limite: 9 }); App.salvarAgora(); return r; }""")
        a.evaluate('id => { location.hash = App.u.rotaNota(id); }', ids['nota'])
        a.wait_for_selector('.visao-nota .ed-area')
        b = ctx.new_page()
        b.goto(srv.base)
        b.wait_for_selector('#view h1')
        b.evaluate("""ids => { App.notas.criar({ titulo: 'da outra aba', texto: 'b' }); App.notas.atualizar(ids.outra, { texto: 'mudada em b' }); App.itens.apagar(ids.some); App.itens.atualizar(ids.some2, { titulo: 'editada em b' });
          App.itens.atualizar(ids.fica, { titulo: 'mudada em b' }); App.categoriasGasto.atualizar('Mercado', { limite: 100 }); App.categoriasGasto.atualizar('Lazer', { limite: null }); App.salvarAgora(); }""", ids)
        a.click('.ed-area')
        a.keyboard.press('Control+End')
        a.keyboard.type(' e digitada')
        a.evaluate("ids => { App.itens.apagar(ids.some2); App.estado.prefs.tema = 'escuro'; App.salvar(); App.salvarAgora(); }", ids)
        a.wait_for_timeout(800)
        a.reload()
        a.wait_for_selector('#view h1, .visao-nota')
        r = a.evaluate("""ids => ({ notas: Object.fromEntries(App.estado.notas.map(n => [n.titulo, n.texto])), itens: [ids.some, ids.some2, ids.fica].map(i => App.itens.achar(i)?.titulo ?? null),
          prefs: [App.estado.prefs['limite:Mercado'], App.estado.prefs['limite:Lazer'] ?? null, App.estado.prefs.tema], vezes: App.estado.itens.length })""", ids)
        self.assertEqual([r['notas']['aberta'], r['notas']['da outra aba'], r['notas']['outra']], ['aberta e digitada', 'b', 'mudada em b'])
        self.assertEqual(r['itens'], [None, None, 'mudada em b'])
        self.assertEqual(r['prefs'], [100, None, 'escuro'])
        self.assertEqual(self.erros, [])

    def test_sem_conta_importar_com_outra_aba_aberta_troca_tudo(self):
        srv = self.servir()
        ctx, a = self.contexto(service_workers='block')
        a.goto(srv.base)
        a.wait_for_selector('#view h1')
        b = ctx.new_page()
        b.goto(srv.base)
        b.wait_for_selector('#view h1')
        a.evaluate("""() => { const p = App.prepararImportacao({ versao: 3, itens: [{ id: 'tnovo', titulo: 'do arquivo' }], projetos: [], janelas: [], categorias: {} }); App.aplicarImportacao(p); App.salvarAgora(); }""")
        b.evaluate("App.itens.criar({ id: 'tdepois', titulo: 'depois' }); App.salvarAgora()")
        self.assertEqual(sorted(b.evaluate("JSON.parse(localStorage.getItem('organizador-v3')).itens.map(i => i.id)")), ['tdepois', 'tnovo'])
        self.assertEqual(self.erros, [])

    def test_duas_abas_da_conta_somam_ajustes_e_respeitam_exclusao(self):
        banco, srv = self.nuvem()
        ctx, um = self.aparelho(srv)
        ids = um.evaluate("() => { App.categoriasGasto.criar('Mercado'); const r = ['x', 'y'].map(t => App.itens.criar({ titulo: t }).id); App.salvarAgora(); return r; }")
        self.sincronizar(um)
        dois = self.aba(srv, ctx)
        surda = "addEventListener('storage', ev => ev.stopImmediatePropagation(), true)"
        dois.close()
        dois = ctx.new_page()
        dois.on('pageerror', lambda e: self.erros.append(str(e)))
        dois.add_init_script(surda)
        dois.goto(srv.base)
        dois.wait_for_selector('#view h1')
        self.sincronizar(dois)
        self.mexer(um, "App.categoriasGasto.atualizar('Mercado', { limite: 100 }); App.itens.apagar('" + ids[0] + "')")
        self.sincronizar(um)
        self.mexer(dois, "App.estado.prefs.tema = 'escuro'; App.itens.apagar('" + ids[1] + "')")
        self.sincronizar(dois)
        self.sincronizar(um)
        for pg in (um, dois):
            self.assertEqual(pg.evaluate("[App.estado.prefs['limite:Mercado'], App.estado.prefs.tema, App.estado.itens.length, App.sync.temPendencias()]"), [100, 'escuro', 0, False])
        dados = banco.linhas['prefs', 'geral']['dados']
        self.assertEqual([dados['limite:Mercado'], dados['tema']], [100, 'escuro'])
        self.assertTrue(all(banco.linhas['item', i]['apagado'] for i in ids))
        self.assertEqual(self.erros, [])

    def test_sair_numa_aba_nao_deixa_a_outra_regravar_os_dados(self):
        for tentativa in range(3):
            with self.subTest(tentativa=tentativa):
                banco, srv = self.nuvem()
                ctx, um = self.aparelho(srv)
                nota = um.evaluate("(App.estado.prefs.novidadesVista = '2099-01-01', App.notas.criar({ titulo: 'segredo', texto: 'texto particular' }).id)")
                self.sincronizar(um)
                dois = self.aba(srv, ctx)
                dois.evaluate('id => { location.hash = App.u.rotaNota(id); }', nota)
                dois.click('.ed-area')
                um.evaluate("location.hash = '#/ajustes'")
                um.wait_for_selector('[data-conta=sair]', state='attached')
                dois.keyboard.type('mais')
                um.evaluate("localStorage.setItem('teste-sem-sessao', '1'); document.querySelector('[data-conta=sair]').click()")
                for pg in (um, dois):
                    pg.wait_for_selector('#contaTela input[name=email]')
                    pg.wait_for_timeout(200)
                guardado = um.evaluate('JSON.stringify({ ...localStorage })')
                self.assertNotIn('particular', guardado)
                self.assertNotIn('organizador-v3:', guardado)
                self.assertEqual(self.erros, [])

    def test_chave_da_conta_apagada_sem_aviso_recarrega_uma_vez(self):
        banco, srv = self.nuvem()
        ctx, pg = self.aparelho(srv)
        pg.evaluate("App.itens.criar({ titulo: 'ja estava na nuvem' })")
        self.sincronizar(pg)
        for linha in banco.linhas.values():
            linha['recebido_em'] = '2026-01-01T00:00:00.000000+00:00'
        cargas = []
        pg.on('load', lambda: cargas.append(1))
        with pg.expect_event('load', timeout=10000):
            pg.evaluate("""() => {
              const travar = App.vault.travar;
              App.vault.travar = (...a) => { sessionStorage.setItem('teste-travou', '1'); return travar(...a); };
              localStorage.removeItem(App.registros.chave());
              App.itens.criar({ titulo: 'depois de apagar' });
              App.salvarAgora();
            }""")
        pg.wait_for_selector('#view h1')
        self.assertEqual(pg.evaluate("sessionStorage.getItem('teste-travou')"), '1')
        self.sincronizar(pg)
        self.assertEqual(pg.evaluate('App.estado.itens.map(i => i.titulo)'), ['ja estava na nuvem'])
        pg.evaluate("App.itens.criar({ titulo: 'volta a gravar' })")
        self.sincronizar(pg)
        self.assertIn('volta a gravar', pg.evaluate('localStorage.getItem(App.registros.chave())'))
        self.assertIn('volta a gravar', [l['dados'].get('titulo') for (t, _), l in banco.linhas.items() if t == 'item'])
        pg.wait_for_timeout(1500)
        self.assertEqual(len(cargas), 1)
        self.assertEqual(self.erros, [])

    def test_quadros_de_antes_do_login_entram_na_conta(self):
        banco, srv = self.nuvem()
        ctx, pg = self.contexto(service_workers='block')
        pg.route('**/js/config.js*', lambda r: r.fulfill(body=CONFIG_LOCAL, content_type='text/javascript'))
        pg.goto(srv.base)
        pg.wait_for_selector('#view h1')
        ids = pg.evaluate(self.CRIAR_QUADRO)
        pg.evaluate('App.salvarAgora()')
        pg.unroute('**/js/config.js*')
        pg.reload()
        pg.wait_for_selector('#contaTela [data-sim]')
        self.assertEqual(pg.evaluate('App.estado.quadros.length'), 0)
        self.assertEqual(pg.locator('#contaTela .ct-amostra').inner_text(), 'Mapa')
        pg.click('#contaTela [data-sim]')
        self.esperar(pg, 'App.estado.quadros.length === 4')
        self.sincronizar(pg)
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 2, 'setas': 1})
        self.assertEqual({i for t, i in banco.linhas if t == 'painel'}, set(ids.values()))
        pg.evaluate("App.registros.abrir('00000000-0000-4000-8000-000000000002')")
        self.assertEqual(pg.evaluate('App.estado.quadros.length'), 0)
        pg.evaluate("App.registros.abrir('00000000-0000-4000-8000-000000000001')")
        self.assertEqual(pg.evaluate('App.estado.quadros.length'), 4)
        self.assertEqual(self.erros, [])

    def test_excluir_a_conta_apaga_a_copia_de_antes_do_login(self):
        copia = "localStorage.getItem('organizador-v3-anonimo-backup')"
        frase = 'antes de entrar também será apagada'
        for resposta, fica in (('sim', False), ('sim:00000000-0000-4000-8000-000000000001', False), ('sim:outra-conta', True)):
            with self.subTest(resposta=resposta):
                banco, srv = self.nuvem()
                ctx, pg = self.contexto(service_workers='block')
                pg.route('**/js/config.js*', lambda r: r.fulfill(body=CONFIG_LOCAL, content_type='text/javascript'))
                pg.goto(srv.base)
                pg.wait_for_selector('#view h1')
                pg.evaluate("App.itens.criar({ titulo: 'segredo de antes' }); App.salvarAgora()")
                pg.unroute('**/js/config.js*')
                pg.reload()
                pg.click('#contaTela [data-sim]')
                pg.wait_for_selector('#contaTela input[name=aceite]')
                pg.check('#contaTela input[name=aceite]')
                pg.click('#contaTela button[type=submit]')
                self.esperar(pg, "App.estado.itens.some(i => i.titulo === 'segredo de antes')")
                self.assertIn('segredo de antes', pg.evaluate(copia))
                self.assertIn(pg.evaluate("localStorage.getItem('organizador-v3-migracao')"), ('sim', 'sim:00000000-0000-4000-8000-000000000001'))
                pg.evaluate("r => { localStorage.setItem('organizador-v3-migracao', r); App.estado.prefs.novidadesVista = '2099-01-01'; App.salvar(); App.salvarAgora(); }", resposta)
                pg.reload()
                pg.wait_for_selector('#view h1')
                pg.evaluate("""App.ir('#/ajustes')""")
                pg.wait_for_selector('[data-conta=excluir]', state='attached')
                pg.evaluate("document.querySelector('[data-conta=excluir]').click()")
                self.assertEqual(frase in pg.locator('.ct-confirma').text_content(), not fica)
                pg.evaluate("""() => { const c = document.querySelector('[data-conta-confirma]'); c.value = 'teste@exemplo.com'; c.dispatchEvent(new Event('input', { bubbles: true }));
                    localStorage.setItem('teste-sem-sessao', '1'); document.querySelector('[data-conta="excluir-mesmo"]').click(); }""")
                pg.wait_for_selector('#contaTela input[name=email]')
                self.assertEqual(pg.evaluate(copia) is not None, fica)
                self.assertEqual(self.erros, [])

    def test_quadro_importa_exporta_duplica_e_sobrevive_ao_recarregar(self):
        pg = self.abrir(390)
        ids = pg.evaluate(self.CRIAR_QUADRO)
        r = pg.evaluate("""ids => {
          const arquivo = App.exportar(), sem = App.exportar();
          delete sem.quadros;
          App.aplicarImportacao(App.prepararImportacao(sem));
          const ficaram = App.estado.quadros.length;
          const copia = App.quadros.duplicar(ids.q), dela = App.quadros.cards(copia.id), setaDela = App.quadros.setas(copia.id)[0];
          App.quadros.remover([ids.a]);
          const pronto = App.prepararImportacao(arquivo), ok = App.aplicarImportacao(pronto).ok;
          App.salvarAgora();
          return { ficaram, selo: 'quadrosSelo' in arquivo, nome: copia.nome, ligada: dela.map(c => c.id).join() === [setaDela.de, setaDela.para].join(), quadros: pronto.resumo.quadros, cartoes: pronto.resumo.cartoes, ok, total: App.estado.quadros.length };
        }""", ids)
        self.assertEqual(r, {'ficaram': 4, 'selo': False, 'nome': 'Mapa (cópia)', 'ligada': True, 'quadros': {'apaga': 1, 'mantem': 1, 'novos': 0},
                             'cartoes': {'apaga': 3, 'mantem': 3, 'novos': 0}, 'ok': True, 'total': 4})
        pg.reload()
        pg.wait_for_selector('#view h1')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 2, 'setas': 1})
        self.assertEqual(self.erros, [])

    def test_quadro_recusa_conteudo_malicioso_e_respeita_limites(self):
        pg = self.abrir(390)
        ids = pg.evaluate(self.CRIAR_QUADRO)
        r = pg.evaluate("""ids => {
          const v = o => App.registros.validar('quadro', o), c = ids.q + '~cx', s = ids.q + '~sx';
          const recusados = [{ id: 'q"x' }, { id: 'q<x>' }, { id: 'hx' }, { id: 'q1~x1', t: 'texto' }, { id: 'q1~c1~c2', t: 'texto' }, { id: c, t: 'html' }, { id: c, t: '__proto__' }, { id: s, de: ids.a, para: ids.a },
            { id: s, de: ids.a, para: 'qoutro~c1' }, { id: s, de: '"><img>', para: ids.b }].map(v);
          const card = v({ id: c, t: 'link', url: 'javascript:alert(1)', texto: 'a'.repeat(5000), x: 1e99, y: 'NaN', w: -5, h: null, z: 1.6, cor: 'red;background:url(x)', extra: 1, excluidoEm: 'ontem' });
          const seta = v({ id: s, de: ids.a, para: ids.b, ladoDe: '"onload=1', traco: 'x', pontas: 'constructor', cor: '"' });
          const urls = ['data:text/html,x', 'file:///c:/x', 'mailto:a@b.c', '//x.com', ' java\\nscript:alert(1)', 'https://x.com/"><img>', 'HTTP://X.com'].map(App.u.urlWeb);
          const corte = v({ id: c, t: 'texto', texto: 'a'.repeat(1999) + '\\u{1F600}' + String.fromCharCode(0) }).texto.length;
          App.quadros.atualizar(ids.a, { x: NaN, y: undefined, texto: undefined, w: 'x' });
          const igual = App.quadros.buscar(ids.a);
          const A = App.quadros, antes = App.estado.quadros.length;
          const nada = [A.criarCard(ids.q, { t: 'link', url: 'javascript:1' }), A.criarCard(ids.q, { t: 'nota' }), A.criarCard('qnao', { t: 'texto' }), A.criarSeta(ids.q, { de: ids.a, para: 'q1~c1' })];
          A.atualizar(ids.b, { url: 'javascript:1', id: 'q9', excluidoEm: 'x', x: 9 });
          const link = A.buscar(ids.b);
          const cheio = A.criarCards(ids.q, Array.from({ length: 299 }, () => ({ t: 'texto' }))).length, cabe = A.criarCards(ids.q, Array.from({ length: 298 }, () => ({ t: 'texto' }))).length;
          const arquivo = App.exportar();
          arquivo.quadros.push(...Array.from({ length: 5000 }, (_, i) => ({ id: ids.q + '~cz' + i, t: 'texto' })), { id: 'q"', nome: 'x' }, { id: ids.a, t: 'texto', texto: 'repetido' });
          const p = App.prepararImportacao(arquivo);
          return { corte, igual: [igual.x, igual.y, igual.w, igual.texto], recusados, card, seta, urls, nada, sobrou: App.estado.quadros.length - antes, link: [link.url, link.x, link.excluidoEm], cheio, cabe, importados: p.novo.quadros.length, descartados: p.resumo.descartados };
        }""", ids)
        self.assertEqual(r['recusados'], [None] * 10)
        self.assertEqual(r['corte'], 1999)
        self.assertEqual(r['igual'], [10, 20, 240, 'um'])
        self.assertEqual({k: r['card'][k] for k in ('url', 'x', 'y', 'w', 'h', 'z', 'cor', 'excluidoEm')}, {'url': '', 'x': 1000000, 'y': 0, 'w': 40, 'h': 120, 'z': 2, 'cor': '', 'excluidoEm': None})
        self.assertEqual(len(r['card']['texto']), 2000)
        self.assertNotIn('extra', r['card'])
        self.assertEqual({k: r['seta'][k] for k in ('ladoDe', 'traco', 'pontas', 'cor')}, {'ladoDe': None, 'traco': 'cheio', 'pontas': 'fim', 'cor': ''})
        self.assertEqual(r['urls'], ['', '', '', '', '', 'https://x.com/%22%3E%3Cimg%3E', 'http://x.com/'])
        self.assertEqual(r['nada'], [None] * 4)
        self.assertEqual(r['link'], ['https://exemplo.com/a', 9, None])
        self.assertEqual([r['cheio'], r['cabe'], r['sobrou']], [0, 298, 298])
        self.assertEqual(r['importados'], 602)
        self.assertEqual(r['descartados'], 4702)
        self.assertEqual(self.erros, [])

    def test_quadro_na_lixeira_restaura_e_limpa_cards_antigos(self):
        pg = self.abrir(390)
        ids = pg.evaluate(self.CRIAR_QUADRO)
        pg.evaluate('q => { App.quadros.excluir(q); location.hash = "#/lixeira"; }', ids['q'])
        pg.locator('.lx-linha', has_text='Mapa').get_by_role('button', name='Restaurar').click()
        self.esperar(pg, 'App.quadros.ativos().length === 1')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', ids['q']), {'cards': 2, 'setas': 1})
        r = pg.evaluate("""ids => {
          App.quadros.remover([ids.a]);
          App.salvarAgora();
          const antes = App.lixeira.purgar();
          for (const r of App.estado.quadros) if (r.excluidoEm) r.excluidoEm = new Date(Date.now() - 31 * 864e5).toISOString();
          const n = App.lixeira.purgar();
          App.salvarAgora();
          return { antes, n, ficam: App.estado.quadros.map(r => r.id) };
        }""", ids)
        self.assertEqual(r, {'antes': 0, 'n': 2, 'ficam': [ids['q'], ids['b']]})
        self.assertEqual(self.erros, [])

    def quadro(self, largura=1440, cards=None, setas=(), **opc):
        pg = self.abrir(largura, **opc)
        cards = cards or [{'t': 'texto', 'texto': 'um', 'x': 0, 'y': 0, 'h': 64}, {'t': 'texto', 'texto': 'dois', 'x': 0, 'y': 200, 'h': 64}, {'t': 'texto', 'texto': 'tres', 'x': 0, 'y': 400, 'h': 64}]
        r = pg.evaluate("""([cards, setas]) => {
          const q = App.quadros.criar({ nome: 'Mapa' }), cs = App.quadros.criarCards(q.id, cards).map(c => c.id);
          const ss = setas.map(([de, para, o]) => App.quadros.criarSeta(q.id, { de: cs[de], para: cs[para], ...o }).id);
          App.salvarAgora();
          location.hash = '#/quadros/' + q.id;
          return { q: q.id, cards: cs, setas: ss };
        }""", [cards, list(setas)])
        pg.wait_for_selector('.qd-card')
        pg.wait_for_timeout(250)
        if largura > 720:
            pg.click('[data-qt=cem]')
            pg.wait_for_timeout(400)
        return pg, r

    def no_quadro(self, pg, id):
        return pg.evaluate("id => { const c = App.quadros.buscar(id); return c && !c.excluidoEm ? [c.x, c.y, c.w, c.h] : null; }", id)

    def meio(self, pg, id):
        c = pg.locator(f'.qd-card[data-id="{id}"]').bounding_box()
        return c['x'] + c['width'] / 2, c['y'] + c['height'] / 2

    def vista(self, pg):
        return pg.evaluate("() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.qd-mundo')).transform); return [m.e, m.f, m.a]; }")

    def arrastar(self, pg, de, para):
        pg.mouse.move(*de)
        pg.mouse.down()
        pg.mouse.move((de[0] + para[0]) / 2, (de[1] + para[1]) / 2, steps=4)
        pg.mouse.move(*para, steps=4)
        pg.wait_for_timeout(50)
        pg.mouse.up()

    def dedo(self, pg):
        cdp = pg.context.new_cdp_session(pg)

        def mandar(tipo, *pontos):
            cdp.send('Input.dispatchTouchEvent', {'type': tipo, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pontos)]})
            pg.wait_for_timeout(16)
        return mandar

    def test_quadros_lista_criar_renomear_duplicar_excluir(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                if largura == 390:
                    pg.click('#abas [data-chave=mais], #abas button:last-child')
                    pg.locator('.mais-item[data-chave=quadros]').click()
                else:
                    pg.click('#rail [data-abre=anotar]')
                    pg.click('#rail [data-chave=quadros]')
                pg.click('[data-ql=novo]')
                pg.fill('dialog[open] input[name=valor]', 'Viagem')
                pg.keyboard.press('Enter')
                pg.wait_for_selector('.qd-palco')
                self.assertRegex(pg.evaluate('location.hash'), r'^#/quadros/.+')
                pg.click('[data-qt=nome]')
                pg.fill('dialog[open] input[name=valor]', 'Viagem de julho')
                pg.keyboard.press('Enter')
                self.esperar(pg, "document.querySelector('.qd-nome').textContent === 'Viagem de julho'")
                pg.click('.qd-cabeca a')
                pg.click('[data-ql=menu]')
                pg.locator('.menu-app').get_by_text('Duplicar').click()
                self.esperar(pg, "document.querySelectorAll('.qd-linha').length === 2")
                pg.locator('.qd-abrir').first.click()
                pg.click('[data-qt=mais]')
                pg.locator('.menu-app').get_by_text('Excluir quadro').click()
                self.esperar(pg, "location.hash === '#/quadros' && document.querySelectorAll('.qd-linha').length === 1")
                pg.locator('.toast').get_by_text('Desfazer').click()
                self.esperar(pg, "document.querySelectorAll('.qd-linha').length === 2")
                self.assertEqual(self.erros, [])

    def test_quadros_rotas_e_modulo_desligado(self):
        pg, r = self.quadro()
        pg.evaluate("location.hash = '#/quadros/nao-existe'")
        self.esperar(pg, "location.hash === '#/quadros'")
        pg.evaluate('q => location.hash = "#/quadros/" + q', r['q'])
        pg.wait_for_selector('.qd-card')
        pg.evaluate("App.modulos.definir('quadros', false); App.ir('#/lixeira')")
        self.esperar(pg, "App.rota.visao === 'lixeira'")
        pg.evaluate('q => location.hash = "#/quadros/" + q', r['q'])
        self.esperar(pg, "location.hash.startsWith('#/inicio')")
        self.assertEqual(pg.locator('#rail [data-chave=quadros]').count(), 0)
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q).cards', r['q']), 3)
        pg.evaluate('q => { App.modulos.definir("quadros", true); location.hash = "#/quadros/" + q; }', r['q'])
        pg.wait_for_selector('.qd-card')
        pg.evaluate('q => App.quadros.excluir(q)', r['q'])
        self.esperar(pg, "location.hash === '#/quadros'")
        self.assertEqual(self.erros, [])

    def test_quadros_mouse_arrasta_redimensiona_e_desfaz(self):
        pg, r = self.quadro(setas=[(0, 1, {})])
        a = r['cards'][0]
        x, y = self.meio(pg, a)
        linha = "document.querySelector('.qd-seta .qd-seta-linha').getAttribute('d')"
        antes = pg.evaluate(linha)
        pg.mouse.move(x, y)
        pg.mouse.down()
        pg.mouse.move(x + 90, y + 30, steps=5)
        pg.wait_for_timeout(50)
        self.assertEqual(self.no_quadro(pg, a)[:2], [0, 0])
        self.assertNotEqual(pg.evaluate(linha), antes)
        pg.mouse.move(x + 120, y + 60, steps=3)
        pg.wait_for_timeout(50)
        pg.mouse.up()
        self.assertEqual(self.no_quadro(pg, a)[:2], [120, 60])
        c = pg.locator('.qd-canto').bounding_box()
        canto = (c['x'] + c['width'] / 2, c['y'] + c['height'] / 2)
        self.arrastar(pg, canto, (canto[0] + 50, canto[1] + 40))
        self.assertEqual(self.no_quadro(pg, a), [120, 60, 290, 104])
        pg.keyboard.press('Control+z')
        self.assertEqual(self.no_quadro(pg, a), [120, 60, 240, 64])
        pg.keyboard.press('Control+z')
        self.assertEqual(self.no_quadro(pg, a), [0, 0, 240, 64])
        self.assertTrue(pg.locator('[data-qt=desfazer]').is_disabled())
        pg.click('[data-qt=refazer]')
        pg.keyboard.press('Control+Shift+z')
        self.assertEqual(self.no_quadro(pg, a), [120, 60, 290, 104])
        pg.reload()
        pg.wait_for_selector('.qd-card')
        self.assertEqual(self.no_quadro(pg, a), [120, 60, 290, 104])
        self.assertEqual(self.erros, [])

    def test_quadros_mouse_seta_pela_alca_e_card_no_vazio(self):
        pg, r = self.quadro()
        a, b, _ = r['cards']
        pg.mouse.move(*self.meio(pg, a))
        alca = pg.locator('[data-marca=hover] [data-alca=direita]').bounding_box()
        ini = (alca['x'] + 14, alca['y'] + 14)
        self.arrastar(pg, ini, self.meio(pg, b))
        setas = 'q => App.quadros.setas(q).map(s => [s.de, s.para, s.ladoDe])'
        self.assertEqual(pg.evaluate(setas, r['q']), [[a, b, 'direita']])
        self.arrastar(pg, ini, (ini[0] + 200, ini[1] + 20))
        pg.keyboard.type('próximo passo')
        pg.keyboard.press('Control+Enter')
        novo = pg.evaluate("q => App.quadros.cards(q).find(c => c.texto === 'próximo passo')?.id", r['q'])
        self.assertIn([a, novo, 'direita'], pg.evaluate(setas, r['q']))
        pg.keyboard.press('Control+z')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 3, 'setas': 1})
        self.assertEqual(self.erros, [])

    def test_quadros_mouse_vista_zoom_e_texto_no_duplo_clique(self):
        pg, r = self.quadro()
        x, y = self.meio(pg, r['cards'][0])
        v = self.vista(pg)
        self.arrastar(pg, (x + 400, y + 100), (x + 460, y + 130))
        n = self.vista(pg)
        self.assertAlmostEqual(n[0] - v[0], 60, delta=8)
        self.assertAlmostEqual(n[1] - v[1], 30, delta=8)
        self.assertEqual(n[2], v[2])
        antes = self.meio(pg, r['cards'][0])
        pg.mouse.move(*antes)
        pg.mouse.wheel(0, -100)
        pg.wait_for_timeout(250)
        self.assertGreater(self.vista(pg)[2], n[2])
        for k in (0, 1):
            self.assertAlmostEqual(self.meio(pg, r['cards'][0])[k], antes[k], delta=1.5)
        pg.click('[data-qt=cem]')
        self.esperar(pg, "document.querySelector('[data-qd-pct]').textContent === '100%'")
        pg.click('[data-qt=tudo]')
        pg.wait_for_timeout(500)
        caixa = pg.locator('.qd-palco').bounding_box()
        for id in r['cards']:
            cx, cy = self.meio(pg, id)
            self.assertTrue(caixa['x'] < cx < caixa['x'] + caixa['width'] and caixa['y'] < cy < caixa['y'] + caixa['height'])
        pg.mouse.dblclick(caixa['x'] + 60, caixa['y'] + 60)
        pg.keyboard.type('# Ideia\n- [ ] ligar')
        pg.keyboard.press('Escape')
        self.assertEqual(pg.locator('.qd-card.qd-sel .md-h').inner_text(), 'Ideia')
        pg.mouse.dblclick(caixa['x'] + 60, caixa['y'] + caixa['height'] - 60)
        pg.keyboard.press('Escape')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q).cards', r['q']), 4)
        self.assertEqual(self.erros, [])

    def test_quadros_teclado_faz_tudo(self):
        pg, r = self.quadro()
        a, b, c = r['cards']
        foco = "document.activeElement.dataset.id || ''"
        pg.focus('.qd-palco')
        pg.keyboard.press('Tab')
        self.assertEqual(pg.evaluate(foco), a)
        pg.keyboard.press('ArrowRight')
        pg.keyboard.press('Shift+ArrowDown')
        pg.keyboard.press('Control+ArrowRight')
        self.esperar(pg, f"App.quadros.buscar('{a}').x === 10")
        self.assertEqual(self.no_quadro(pg, a), [10, 50, 250, 64])
        pg.keyboard.press('Control+z')
        self.assertEqual(self.no_quadro(pg, a), [0, 0, 240, 64])
        pg.keyboard.press('l')
        self.assertTrue(pg.locator('.qd-faixa').is_visible())
        pg.keyboard.press('Escape')
        self.assertFalse(pg.locator('.qd-faixa').is_visible())
        pg.keyboard.press('l')
        pg.keyboard.press('Tab')
        pg.keyboard.press('Enter')
        self.assertEqual(pg.evaluate('q => App.quadros.setas(q).map(s => [s.de, s.para])', r['q']), [[a, b]])
        pg.keyboard.press('Shift+Tab')
        seta = pg.evaluate(foco)
        self.assertEqual(seta, pg.evaluate('q => App.quadros.setas(q)[0].id', r['q']))
        self.assertIn('um', pg.evaluate("document.activeElement.getAttribute('aria-label')"))
        pg.keyboard.press('Enter')
        pg.fill('dialog[open] input[name=valor]', 'depois')
        pg.keyboard.press('Enter')
        self.esperar(pg, "document.querySelector('.qd-rot')?.textContent === 'depois'")
        self.esperar(pg, "!document.querySelector('dialog[open]')")
        pg.focus(f'.qd-card[data-id="{b}"]')
        pg.keyboard.press('Enter')
        pg.keyboard.type(' vezes')
        pg.keyboard.press('Escape')
        self.assertEqual(pg.evaluate('id => App.quadros.buscar(id).texto', b), 'dois vezes')
        self.assertEqual(pg.evaluate(foco), b)
        pg.keyboard.press('Delete')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 2, 'setas': 0})
        self.assertEqual(pg.evaluate(foco), c)
        pg.keyboard.press('Control+z')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 3, 'setas': 1})
        self.esperar(pg, "document.querySelector('[data-qd-voz]').textContent === 'Desfeito'")
        self.assertEqual(self.erros, [])

    def test_quadros_toque_um_dedo_move_segurar_ergue_dois_dao_zoom(self):
        pg, r = self.quadro(390, has_touch=True, is_mobile=True)
        dedo, a = self.dedo(pg), r['cards'][0]
        x, y = self.meio(pg, a)
        v = self.vista(pg)
        dedo('touchStart', (x, y))
        for i in range(1, 7):
            dedo('touchMove', (x, y + i * 10))
        dedo('touchEnd')
        n = self.vista(pg)
        self.assertGreater(n[1] - v[1], 30)
        self.assertEqual(self.no_quadro(pg, a)[:2], [0, 0])
        x, y = self.meio(pg, a)
        dedo('touchStart', (x, y))
        pg.wait_for_timeout(330)
        self.assertEqual(pg.locator('.qd-erguido').count(), 1)
        for i in range(1, 7):
            dedo('touchMove', (x + i * 5, y + i * 10))
        dedo('touchEnd')
        depois = self.no_quadro(pg, a)
        self.assertGreater(depois[1], 30)
        self.assertEqual(self.vista(pg), n)
        x, y = self.meio(pg, a)
        dedo('touchStart', (x, y))
        for i in range(1, 7):
            dedo('touchMove', (x, y - i * 10))
        dedo('touchEnd')
        self.assertLess(self.no_quadro(pg, a)[1], depois[1])
        dedo('touchStart', (150, 400), (240, 400))
        for i in range(1, 7):
            dedo('touchMove', (150 - i * 8, 400), (240 + i * 8, 400))
        dedo('touchEnd')
        self.assertGreater(self.vista(pg)[2], n[2] * 1.5)
        self.assertEqual(pg.evaluate('visualViewport.scale'), 1)
        self.assertEqual(self.erros, [])

    def test_quadros_toque_ligar_e_dois_toques_criam(self):
        pg, r = self.quadro(390, has_touch=True, is_mobile=True)
        a, b, _ = r['cards']
        pg.touchscreen.tap(*self.meio(pg, a))
        pg.locator('[data-qa=ligar]').tap()
        pg.touchscreen.tap(*self.meio(pg, b))
        self.assertEqual(pg.evaluate('q => App.quadros.setas(q).map(s => [s.de, s.para])', r['q']), [[a, b]])
        pg.wait_for_timeout(400)
        palco = pg.locator('.qd-palco').bounding_box()
        p = (palco['x'] + 40, palco['y'] + 40)
        pg.touchscreen.tap(*p)
        pg.touchscreen.tap(*p)
        pg.wait_for_selector('.qd-edit:focus')
        pg.keyboard.type('pelo dedo')
        pg.wait_for_timeout(400)
        pg.touchscreen.tap(palco['x'] + 20, palco['y'] + palco['height'] - 120)
        self.assertEqual(pg.evaluate("q => App.quadros.cards(q).filter(c => c.texto === 'pelo dedo').length", r['q']), 1)
        pequenos = pg.evaluate("[...document.querySelectorAll('.visao-quadro button, .visao-quadro a')].filter(e => e.offsetParent && !e.closest('.qd-card')).map(e => [e.dataset.qt || e.dataset.qa || e.dataset.qn, e.offsetWidth, e.offsetHeight]).filter(x => x[1] < 44 || x[2] < 44)")
        self.assertEqual(pequenos, [])
        self.assertEqual(self.erros, [])

    def test_quadros_travado_nao_muda_nada(self):
        pg, r = self.quadro(setas=[(0, 1, {})])
        pg.click('[data-qt=trava]')
        antes = pg.evaluate('q => JSON.stringify([App.quadros.cards(q), App.quadros.setas(q)])', r['q'])
        x, y = self.meio(pg, r['cards'][0])
        self.arrastar(pg, (x, y), (x + 80, y + 20))
        pg.mouse.dblclick(x + 350, y + 40)
        pg.mouse.dblclick(*self.meio(pg, r['cards'][0]))
        pg.keyboard.type('xl')
        for tecla in ('Delete', 'ArrowRight', 'Control+z', 'Enter'):
            pg.keyboard.press(tecla)
        pg.wait_for_timeout(600)
        self.assertEqual(pg.evaluate('q => JSON.stringify([App.quadros.cards(q), App.quadros.setas(q)])', r['q']), antes)
        self.assertEqual(pg.locator('.qd-edit').count(), 0)
        self.assertFalse(pg.locator('.qd-barra').is_visible())
        self.assertEqual(pg.locator('[data-qa=excluir], [data-qa=ligar], [data-qa=cor]').count(), 0)
        pg.click('[data-qt=faixa]')
        self.assertTrue(pg.locator('.qd-barra').is_visible())
        self.assertEqual(self.erros, [])

    def test_quadros_card_e_atalho_e_mostra_o_que_sumiu(self):
        pg = self.abrir(1440)
        r = pg.evaluate("""() => {
          const n = App.notas.criar({ titulo: 'Minha nota', texto: 'a' }), t = App.itens.criar({ titulo: 'Minha tarefa', janelaId: 'tarefas' }), p = App.projetos.criar({ nome: 'Meu projeto' }), q = App.quadros.criar({ nome: 'M' });
          const cs = App.quadros.criarCards(q.id, [{ t: 'nota', ref: n.id, x: 0, y: 0 }, { t: 'item', ref: t.id, x: 300, y: 0 }, { t: 'projeto', ref: p.id, x: 600, y: 0 }]).map(c => c.id);
          App.salvarAgora(); location.hash = '#/quadros/' + q.id;
          return { q: q.id, n: n.id, t: t.id, p: p.id, cs };
        }""")
        pg.wait_for_selector('.qd-card')
        pg.wait_for_timeout(250)
        card = lambda i: pg.locator(f'.qd-card[data-id="{r["cs"][i]}"]')
        card(1).dblclick()
        pg.fill('dialog[open] input[name=titulo]', 'Outro nome')
        pg.keyboard.press('Enter')
        self.esperar(pg, "document.querySelector('.qd-item .qd-tit').textContent === 'Outro nome'")
        pg.evaluate('([t, n]) => { App.itens.excluir(t); App.notas.excluir(n); }', [r['t'], r['n']])
        self.assertIn('Está na Lixeira', card(1).inner_text())
        card(1).locator('[data-qd=restaurar]').click()
        self.esperar(pg, f"!App.estado.itens.find(i => i.id === '{r['t']}').excluidoEm")
        self.assertNotIn('Lixeira', card(1).inner_text())
        pg.evaluate("n => { App.estado.notas = App.estado.notas.filter(x => x.id !== n); App.salvar(); App.salvarAgora(); }", r['n'])
        self.assertIn('apagado para sempre', card(0).inner_text())
        pg.evaluate("App.modulos.definir('projetos', false)")
        self.assertIn('está desligado', card(2).inner_text())
        self.assertNotIn('Meu projeto', card(2).inner_text())
        pg.evaluate("App.modulos.definir('projetos', true)")
        self.assertIn('Meu projeto', card(2).inner_text())
        pg.click('[data-qn=item]')
        pg.fill('[data-qd-busca]', 'Comprar tinta')
        pg.keyboard.press('Enter')
        self.esperar(pg, "App.estado.itens.some(i => i.titulo === 'Comprar tinta')")
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q).cards', r['q']), 4)
        pg.click('[data-qn=link]')
        pg.fill('dialog[open] input[name=url]', 'javascript:alert(1)')
        pg.keyboard.press('Enter')
        self.assertEqual(pg.locator('dialog[open]').count(), 1)
        pg.fill('dialog[open] input[name=url]', 'exemplo.com/a')
        pg.keyboard.press('Enter')
        self.esperar(pg, "document.querySelector('.qd-url')?.href === 'https://exemplo.com/a'")
        self.assertEqual(self.erros, [])

    def test_quadros_cor_duplicar_excluir_e_estilo_da_seta(self):
        pg, r = self.quadro(setas=[(0, 1, {})])
        a, seta = r['cards'][0], r['setas'][0]
        pg.locator(f'.qd-card[data-id="{a}"]').click()
        pg.click('[data-qa=cor]')
        pg.click('[data-qa="cor:green"]')
        self.assertEqual(pg.evaluate('id => App.quadros.buscar(id).cor', a), 'green')
        pg.click('[data-qa=voltar]')
        pg.click('[data-qa=duplicar]')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 4, 'setas': 1})
        meio = pg.evaluate("() => { const p = document.querySelector('.qd-seta .qd-seta-linha'), m = p.getPointAtLength(p.getTotalLength() / 2).matrixTransform(p.getScreenCTM()); return [m.x, m.y]; }")
        pg.mouse.click(*meio)
        pg.click('[data-qa=traco]')
        pg.click('[data-qa=pontas]')
        pg.click('[data-qa="ponta:ambas"]')
        self.assertEqual(pg.evaluate('id => { const s = App.quadros.buscar(id); return [s.traco, s.pontas]; }', seta), ['tracejado', 'ambas'])
        pg.locator(f'.qd-card[data-id="{a}"]').click(position={'x': 10, 'y': 10})
        pg.click('[data-qa=excluir]')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 3, 'setas': 0})
        pg.locator('.toast').get_by_text('Desfazer').click()
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 4, 'setas': 1})
        self.assertEqual(self.erros, [])

    def test_quadros_card_novo_procura_espaco_e_alca_some_em_card_pequeno(self):
        pg, r = self.quadro()
        for i in range(4):
            pg.click('[data-qn=texto]')
            pg.keyboard.type(f'novo {i}')
            pg.keyboard.press('Escape')
        self.assertEqual(pg.evaluate("""q => { const c = App.quadros.cards(q); return c.flatMap((a, i) => c.slice(i + 1).filter(b => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)).length; }""", r['q']), 0)
        pg.keyboard.press('Escape')
        for _ in range(8):
            pg.click('[data-qt=menos-zoom]')
        self.esperar(pg, "parseInt(document.querySelector('[data-qd-pct]').textContent) < 20 && !document.querySelector('.qd-em-voo')")
        antes = self.no_quadro(pg, r['cards'][0])
        x, y = self.meio(pg, r['cards'][0])
        self.arrastar(pg, (x, y), (x + 30, y - 20))
        self.assertGreater(self.no_quadro(pg, r['cards'][0])[0], antes[0])
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q)', r['q']), {'cards': 7, 'setas': 0})
        self.assertEqual(self.erros, [])

    def test_quadros_so_desenha_o_que_esta_perto(self):
        cards = [{'t': 'texto', 'texto': f'c{i}', 'x': (i % 20) * 300, 'y': (i // 20) * 150} for i in range(300)]
        setas = [(i, (i + k) % 300, {}) for i in range(300) for k in (1, 20)]
        pg, r = self.quadro(cards=cards, setas=setas)
        pg.click('[data-qt=cem]')
        self.esperar(pg, "document.querySelectorAll('.qd-card').length < 120")
        self.assertGreater(pg.locator('.qd-card').count(), 5)
        pg.click('[data-qt=tudo]')
        self.esperar(pg, "document.querySelectorAll('.qd-card').length === 300 && document.querySelectorAll('.qd-seta').length === 600")
        self.assertEqual(self.erros, [])

    def test_modulo_quadros_em_ajustes(self):
        pg = self.abrir(390)
        self.assertTrue(pg.evaluate("App.modulos.ligado('quadros')"))
        pg.evaluate("App.confirmarDesativar('quadros')")
        pg.locator('dialog[open]').get_by_role('button', name='Desativar').click()
        self.esperar(pg, "!App.modulos.ligado('quadros')")
        self.assertEqual(self.erros, [])

    GRUPO = [{'t': 'texto', 'texto': 'dentro', 'x': 40, 'y': 60, 'h': 64}, {'t': 'texto', 'texto': 'também', 'x': 40, 'y': 160, 'h': 64}, {'t': 'texto', 'texto': 'fora', 'x': 460, 'y': 60, 'h': 64}, {'t': 'grupo', 'texto': 'Compras', 'x': 0, 'y': 0, 'w': 360, 'h': 280}]

    def lugares(self, pg, ids):
        return [self.no_quadro(pg, i)[:2] for i in ids]

    def titulo_do_grupo(self, pg, id):
        c = pg.locator(f'.qd-card[data-id="{id}"] .qd-grupo-nome').bounding_box()
        return c['x'] + 30, c['y'] + c['height'] / 2

    def juntar(self, pg, ids):
        pg.keyboard.down('Shift')
        for i in ids:
            pg.mouse.click(*self.meio(pg, i))
        pg.keyboard.up('Shift')

    def selecao(self, pg):
        return set(pg.evaluate('[...App.quadroNucleo.b.sel]'))

    def test_quadros_grupo_leva_o_que_esta_dentro(self):
        pg, r = self.quadro(cards=self.GRUPO)
        a, b, fora, g = r['cards']
        x, y = self.titulo_do_grupo(pg, g)
        self.arrastar(pg, (x, y), (x + 80, y + 40))
        self.assertEqual(self.lugares(pg, r['cards']), [[120, 100], [120, 200], [460, 60], [80, 40]])
        pg.keyboard.press('Control+z')
        self.assertEqual(self.lugares(pg, r['cards']), [[40, 60], [40, 160], [460, 60], [0, 0]])
        pg.focus(f'.qd-card[data-id="{g}"]')
        for _ in range(12):
            pg.keyboard.press('Shift+ArrowRight')
        self.esperar(pg, f"App.quadros.buscar('{g}').x === 600")
        self.assertEqual(self.lugares(pg, r['cards']), [[640, 60], [640, 160], [460, 60], [600, 0]])
        pg.keyboard.press('Control+z')
        self.assertEqual(self.lugares(pg, r['cards']), [[40, 60], [40, 160], [460, 60], [0, 0]])
        pg.keyboard.press('Delete')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q).cards', r['q']), 3)
        self.assertEqual(self.erros, [])

    def test_quadros_grupo_no_toque(self):
        pg, r = self.quadro(390, cards=self.GRUPO, has_touch=True, is_mobile=True)
        dedo = self.dedo(pg)
        x, y = self.titulo_do_grupo(pg, r['cards'][3])
        dedo('touchStart', (x, y))
        pg.wait_for_timeout(330)
        for i in range(1, 9):
            dedo('touchMove', (x + i * 5, y + i * 10))
        dedo('touchEnd')
        depois = self.lugares(pg, r['cards'])
        dx, dy = depois[3]
        self.assertGreater(dy, 40)
        self.assertEqual(depois[:3], [[40 + dx, 60 + dy], [40 + dx, 160 + dy], [460, 60]])
        self.assertEqual(self.erros, [])

    def test_quadros_varios_no_mouse_caixa_agrupar_e_renomear(self):
        pg, r = self.quadro()
        a, b, c = r['cards']
        x, y = self.meio(pg, a)
        x2, y2 = self.meio(pg, b)
        antes = self.vista(pg)
        pg.keyboard.down('Shift')
        self.arrastar(pg, (x - 200, y - 60), (x2 + 200, y2 + 60))
        pg.keyboard.up('Shift')
        self.assertEqual(self.selecao(pg), {a, b})
        self.assertEqual(self.vista(pg), antes)
        self.juntar(pg, [c])
        self.assertEqual(self.selecao(pg), {a, b, c})
        self.juntar(pg, [c])
        self.assertEqual(self.selecao(pg), {a, b})
        x, y = self.meio(pg, a)
        self.arrastar(pg, (x, y), (x + 60, y))
        self.assertEqual(self.lugares(pg, [a, b, c]), [[60, 0], [60, 200], [0, 400]])
        pg.click('[data-qa=agrupar]')
        pg.fill('dialog[open] input[name=valor]', '<img src=x onerror=window.furou=1>')
        pg.keyboard.press('Enter')
        self.esperar(pg, 'App.quadroNucleo.b.cards.length === 4')
        g = pg.evaluate("App.quadroNucleo.b.cards.find(c => c.t === 'grupo')")
        self.assertTrue(g['x'] < 60 and g['y'] < 0 and g['x'] + g['w'] > 300 and 264 < g['y'] + g['h'] < 400)
        self.assertEqual(pg.locator('.qd-grupo-nome img').count(), 0)
        self.assertIsNone(pg.evaluate('window.furou || null'))
        pg.wait_for_selector('dialog', state='detached')
        pg.click('[data-qa=editar]')
        pg.fill('dialog[open] input[name=valor]', 'Janeiro')
        pg.keyboard.press('Enter')
        self.esperar(pg, "document.querySelector('.qd-grupo-nome').textContent.trim() === 'Janeiro'")
        self.assertEqual(self.erros, [])

    def test_quadros_varios_no_toque(self):
        pg, r = self.quadro(390, has_touch=True, is_mobile=True)
        a, b, c = r['cards']
        pg.locator('[data-qt=varios]').tap()
        pg.touchscreen.tap(*self.meio(pg, a))
        pg.touchscreen.tap(*self.meio(pg, b))
        self.assertEqual(self.selecao(pg), {a, b})
        for bt in pg.locator('.qd-acoes .qd-bt').all():
            caixa = bt.bounding_box()
            self.assertGreaterEqual(min(caixa['width'], caixa['height']), 44)
            self.assertTrue(bt.locator('span').is_visible())
        dedo, v = self.dedo(pg), self.vista(pg)
        x, y = self.meio(pg, c)
        dedo('touchStart', (x, y - 60))
        for i in range(1, 6):
            dedo('touchMove', (x, y - 60 - i * 10))
        pg.wait_for_timeout(120)
        dedo('touchEnd')
        self.assertNotEqual(self.vista(pg), v)
        self.assertEqual(self.selecao(pg), {a, b})
        pg.locator('[data-qa=excluir]').tap()
        self.esperar(pg, f"App.quadros.contagem('{r['q']}').cards === 1")
        pg.locator('.toast').get_by_text('Desfazer').tap()
        self.esperar(pg, f"App.quadros.contagem('{r['q']}').cards === 3")
        self.assertEqual(self.erros, [])

    def test_quadros_teclado_seleciona_alinha_e_agrupa(self):
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': str(i), 'x': x, 'y': y, 'w': 160, 'h': 64} for i, (x, y) in enumerate(((0, 0), (37, 90), (11, 300)))])
        pg.focus('.qd-palco')
        pg.keyboard.press('s')
        pg.keyboard.press('Tab')
        pg.keyboard.press(' ')
        pg.keyboard.press('Tab')
        pg.keyboard.press(' ')
        self.assertEqual(self.selecao(pg), set(r['cards'][:2]))
        pg.keyboard.press('Control+a')
        self.assertEqual(self.selecao(pg), set(r['cards']))
        pg.click('[data-qa=alinhar]')
        pg.click('[data-qa="alinhar:esquerda"]')
        self.assertEqual([p[0] for p in self.lugares(pg, r['cards'])], [0, 0, 0])
        pg.click('[data-qa="alinhar:vertical"]')
        self.assertEqual([p[1] for p in self.lugares(pg, r['cards'])], [0, 150, 300])
        pg.click('[data-qa="alinhar:direita"]')
        pg.keyboard.press('Control+z')
        pg.keyboard.press('Control+z')
        self.assertEqual(self.lugares(pg, r['cards']), [[0, 0], [37, 90], [11, 300]])
        pg.focus('.qd-palco')
        pg.keyboard.press('Control+a')
        pg.keyboard.press('g')
        pg.keyboard.press('Enter')
        self.esperar(pg, "App.quadroNucleo.b.cards.some(c => c.t === 'grupo')")
        self.assertEqual(self.erros, [])

    def test_quadros_alinhar_a_grade_fica_guardado(self):
        pg, r = self.quadro()
        a = r['cards'][0]
        pg.click('[data-qt=mais]')
        pg.locator('.menu-app').get_by_text('Alinhar à grade').click()
        x, y = self.meio(pg, a)
        self.arrastar(pg, (x, y), (x + 67, y + 31))
        self.assertEqual(self.no_quadro(pg, a)[:2], [72, 24])
        pg.reload()
        pg.wait_for_selector('.qd-card')
        pg.click('[data-qt=mais]')
        pg.locator('.menu-app').get_by_text('Soltar da grade').click()
        self.esperar(pg, "App.quadros.buscar(App.quadroNucleo.b.id).grade === false")
        self.assertEqual(self.erros, [])

    def test_quadros_copia_cola_e_duplica_com_as_setas(self):
        pg, r = self.quadro(setas=[(0, 1, {'rotulo': 'leva'}), (1, 2, {})])
        a, b, c = r['cards']
        conta = 'App.quadros.contagem(App.quadroNucleo.b.id)'
        self.juntar(pg, [a, b])
        pg.keyboard.press('Control+d')
        self.assertEqual(pg.evaluate(conta), {'cards': 5, 'setas': 3})
        novos = self.selecao(pg)
        self.assertTrue(len(novos) == 2 and not novos & {a, b})
        self.assertEqual(pg.evaluate("ids => App.quadroNucleo.b.setas.filter(s => ids.includes(s.de) && ids.includes(s.para)).map(s => s.rotulo)", list(novos)), ['leva'])
        pg.keyboard.press('Control+z')
        self.assertEqual(pg.evaluate(conta), {'cards': 3, 'setas': 2})
        pg.evaluate("() => App.quadroNucleo.selecionar(App.quadroNucleo.b.cards.slice(0, 2).map(c => c.id), true)")
        pg.keyboard.press('Control+x')
        self.assertEqual(pg.evaluate(conta), {'cards': 1, 'setas': 0})
        pg.focus('.qd-palco')
        pg.keyboard.press('Control+v')
        self.esperar(pg, conta + '.cards === 3')
        pg.wait_for_timeout(200)
        self.assertEqual(pg.evaluate(conta), {'cards': 3, 'setas': 1})
        outro = pg.evaluate("() => { const q = App.quadros.criar({ nome: 'Outro' }); App.salvarAgora(); location.hash = '#/quadros/' + q.id; return q.id; }")
        self.esperar(pg, f"App.quadroNucleo.b?.id === '{outro}'")
        pg.focus('.qd-palco')
        pg.keyboard.press('Control+v')
        self.esperar(pg, conta + '.cards === 2')
        self.assertEqual(self.erros, [])

    def test_quadros_cola_texto_e_link_de_fora(self):
        pg, r = self.quadro()
        colar = """txt => { const d = new DataTransfer(); d.setData('text/plain', txt); d.setData('text/html', '<img src=x onerror=window.furou=1>');
          document.querySelector('.qd-palco').focus(); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }"""
        ultimo = "() => { const c = App.quadroNucleo.b.cards.at(-1); return [c.t, c.texto, c.url]; }"
        for txt, quer in (('linha\r\n<b>dois</b>', ['texto', 'linha\n<b>dois</b>', '']), ('https://exemplo.com/a', ['link', '', 'https://exemplo.com/a']), ('javascript:alert(1)', ['texto', 'javascript:alert(1)', ''])):
            pg.evaluate(colar, txt)
            self.assertEqual(pg.evaluate(ultimo), quer)
            pg.keyboard.press('Escape')
        pg.evaluate(colar, 'x' * 6000)
        self.assertEqual(len(pg.evaluate(ultimo)[1]), 2000)
        self.assertIn('2000', pg.locator('.toast').last.inner_text().replace('.', ''))
        self.assertEqual(pg.locator('.qd-card img, .qd-card b').count(), 0)
        self.assertIsNone(pg.evaluate('window.furou || null'))
        self.assertEqual(self.erros, [])

    def test_quadros_texto_vira_nota_e_tarefa(self):
        texto = '# Viagem\nLevar [guia](https://exemplo.com/guia)\n- [ ] mala\n- [x] passagem'
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': texto, 'x': 0, 'y': 0}, {'t': 'texto', 'texto': texto, 'x': 0, 'y': 300}])
        a, b = r['cards']
        for id, rotulo in ((a, 'Virar nota'), (b, 'Virar tarefa')):
            pg.mouse.click(*self.meio(pg, id))
            pg.click('[data-qa=mais]')
            pg.locator('.menu-app').get_by_text(rotulo).click()
            self.esperar(pg, f"App.quadros.buscar('{id}').t !== 'texto'")
        nota, item = pg.evaluate("ids => { const [c, d] = ids.map(App.quadros.buscar); return [App.estado.notas.find(n => n.id === c.ref), App.itens.achar(d.ref)]; }", [a, b])
        self.assertEqual((nota['titulo'], nota['texto']), ('Viagem', texto.split('\n', 1)[1]))
        self.assertEqual((item['titulo'], item['notas'], [(s['t'], s['feito']) for s in item['subtarefas']]), ('Viagem', 'Levar [guia](https://exemplo.com/guia)', [('mala', False), ('passagem', True)]))
        pg.keyboard.press('Control+z')
        self.assertEqual(pg.evaluate('id => { const c = App.quadros.buscar(id); return [c.t, c.texto]; }', b), ['texto', texto])
        pg.keyboard.press('Control+Shift+z')
        self.assertEqual(pg.evaluate('id => App.quadros.buscar(id).t', b), 'item')
        self.assertEqual(self.erros, [])

    def caixas(self, pg, *seletores):
        return [pg.locator(s).bounding_box() for s in seletores]

    def dentro_do_mapa(self, pg):
        m, v = self.caixas(pg, '.qd-mapinha', '.qd-mapinha-vista')
        self.assertGreaterEqual(v['x'], m['x'])
        self.assertGreaterEqual(v['y'], m['y'])
        self.assertLessEqual(v['x'] + v['width'], m['x'] + m['width'] + .5)
        self.assertLessEqual(v['y'] + v['height'], m['y'] + m['height'] + .5)

    def test_quadros_redimensionar_com_shift_alt_e_ctrl(self):
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': 'um', 'x': 0, 'y': 0, 'w': 240, 'h': 120}, {'t': 'grupo', 'texto': 'G', 'x': 0, 'y': 240, 'w': 240, 'h': 120}])
        a, g = r['cards']

        def puxar(id, dx, dy, *teclas, meio=False):
            pg.evaluate("([id, l]) => App.quadros.atualizar(id, l)", [id, {'x': 0, 'y': 0 if id == a else 240, 'w': 240, 'h': 120}])
            pg.evaluate("id => App.quadroNucleo.selecionar([id])", id)
            c = pg.locator('[data-marca=sel] .qd-canto').bounding_box()
            x, y = c['x'] + c['width'] / 2, c['y'] + c['height'] / 2
            if not meio:
                for t in teclas:
                    pg.keyboard.down(t)
            pg.mouse.move(x, y)
            pg.mouse.down()
            pg.mouse.move(x + dx, y + dy, steps=5)
            if meio:
                for t in teclas:
                    pg.keyboard.down(t)
            pg.wait_for_timeout(60)
            pg.mouse.up()
            for t in teclas:
                pg.keyboard.up(t)
            return self.no_quadro(pg, id)

        self.assertEqual(puxar(a, 120, 12), [0, 0, 360, 132])
        for id, y in ((a, 0), (g, 240)):
            self.assertEqual(puxar(id, 120, 12, 'Shift'), [0, y, 360, 180])
            self.assertEqual(puxar(id, 48, 24, 'Alt'), [-48, y - 24, 336, 168])
            self.assertEqual(puxar(id, 48, 24, 'Shift', 'Alt'), [-48, y - 24, 336, 168])
        self.assertEqual(puxar(a, 120, 12, 'Shift', meio=True), [0, 0, 360, 180])
        pg.evaluate('App.quadroNucleo.alternarGrade()')
        self.assertEqual(puxar(a, 53, 17), [0, 0, 288, 144])
        self.assertEqual(puxar(a, 53, 17, 'Control'), [0, 0, 293, 137])
        self.assertEqual(self.erros, [])

    def test_quadros_mapa_moldura_cabe_e_arrasta(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg, r = self.quadro(largura, has_touch=largura == 390)
                if largura == 390:
                    pg.evaluate('App.quadroNucleo.alternarMapa()')
                pg.wait_for_selector('.qd-mapinha')
                self.dentro_do_mapa(pg)
                pg.evaluate('App.quadroNucleo.irPara({ x: 0, y: 0, z: .04 }, true)')
                self.dentro_do_mapa(pg)
                pg.evaluate('App.quadroNucleo.irPara({ x: -4000, y: -3000, z: 1 }, true)')
                self.dentro_do_mapa(pg)
                pg.evaluate('App.quadroNucleo.irPara({ x: 0, y: 0, z: 2 }, true)')
                m = pg.locator('.qd-mapinha').bounding_box()
                antes = self.vista(pg)
                pg.mouse.move(m['x'] + m['width'] / 2, m['y'] + m['height'] / 2)
                pg.mouse.down()
                primeiro = self.vista(pg)
                self.assertNotEqual(primeiro, antes)
                pg.mouse.move(m['x'] + m['width'] - 4, m['y'] + m['height'] - 4, steps=4)
                fim = self.vista(pg)
                self.assertLess(fim[0], primeiro[0])
                self.assertLess(fim[1], primeiro[1])
                self.dentro_do_mapa(pg)
                pg.mouse.up()
                self.dentro_do_mapa(pg)
                self.assertEqual(self.erros, [])

    def escolher_estilo(self, pg, grupo, opcao, x=900, y=300):
        pg.mouse.click(x, y, button='right')
        pg.locator('.menu-app-i', has_text=grupo).click()
        pg.locator('.menu-app-i', has_text=opcao).click()
        pg.locator('.menu-app').wait_for(state='detached')
        pg.wait_for_timeout(60)

    def test_quadros_estilo_pelo_botao_direito_fica_no_quadro(self):
        pg, r = self.quadro(setas=[(0, 1, {}), (1, 2, {})])
        linha = "document.querySelector('.qd-seta-linha[d^=M]:not(.qd-previa *)').getAttribute('d')"
        caminho = "[...document.querySelectorAll('.qd-seta .qd-seta-linha')].map(e => e.getAttribute('d'))"
        self.assertTrue(all('C' in d for d in pg.evaluate(caminho)))
        self.escolher_estilo(pg, 'Fundo do quadro', 'Grade')
        self.escolher_estilo(pg, 'Cor do fundo', 'Verde')
        self.escolher_estilo(pg, 'Estilo das setas', 'Reta')
        self.assertTrue(all('C' not in d and d.count('L') == 1 for d in pg.evaluate(caminho)))
        self.escolher_estilo(pg, 'Estilo das setas', 'Em ângulo')
        self.assertTrue(all('C' not in d and 'L' in d for d in pg.evaluate(caminho)))
        self.escolher_estilo(pg, 'Estilo das setas', 'Tracejada')
        self.assertEqual(pg.evaluate('q => App.quadros.setas(q).map(s => s.traco)', r['q']), ['tracejado', 'tracejado'])
        nova = pg.evaluate('([q, c]) => App.quadros.criarSeta(q, { de: c[0], para: c[2] }).traco', [r['q'], r['cards']])
        self.assertEqual(nova, 'tracejado')
        estilo = "q => { const x = App.quadros.achar(q); return [x.fundo, x.tom, x.seta, x.traco]; }"
        self.assertEqual(pg.evaluate(estilo, r['q']), ['grade', 'green', 'angulo', 'tracejado'])
        cor = "getComputedStyle(document.querySelector('.qd-palco')).backgroundColor"
        claro = pg.evaluate(cor)
        pg.evaluate("document.documentElement.dataset.tema = 'escuro'")
        self.assertNotEqual(pg.evaluate(cor), claro)
        copia = pg.evaluate('q => App.quadros.duplicar(q).id', r['q'])
        self.assertEqual(pg.evaluate(estilo, copia), ['grade', 'green', 'angulo', 'tracejado'])
        self.assertGreater(pg.evaluate('async q => (await App.quadrosFoto.gerar(q)).blob.size', r['q']), 100)
        self.assertEqual(pg.evaluate("q => Object.keys(App.quadrosCanvas.montar(q))", r['q']), ['nodes', 'edges'])
        pg.evaluate('App.salvarAgora()')
        pg.reload()
        pg.wait_for_selector('.qd-card')
        self.assertEqual(pg.evaluate(estilo, r['q']), ['grade', 'green', 'angulo', 'tracejado'])
        self.assertTrue(pg.evaluate("document.querySelector('.visao-quadro').classList.contains('qd-fundo-grade')"))
        pg.click('[data-qt=mais]')
        pg.locator('.menu-app-i', has_text='Voltar ao estilo padrão').click()
        self.esperar(pg, f"App.quadros.achar('{r['q']}').fundo === 'pontos'")
        self.assertEqual(pg.evaluate(estilo, r['q']), ['pontos', '', 'curva', 'cheio'])
        pg.click('[data-qt=trava]')
        pg.mouse.click(900, 300, button='right')
        self.assertEqual(pg.locator('.menu-app-i', has_text='Fundo do quadro').count(), 0)
        self.assertEqual(pg.locator('.menu-app-i', has_text='Ver tudo').count(), 1)
        self.assertEqual(self.erros, [])

    def test_quadros_estilo_importado_e_validado(self):
        pg, r = self.quadro(setas=[(0, 1, {'traco': 'tracejado'})])
        self.escolher_estilo(pg, 'Fundo do quadro', 'Liso')
        pg.click('[data-qt=mais]')
        pg.locator('.menu-app-i', has_text='Voltar ao estilo padrão').click()
        self.esperar(pg, f"App.quadros.achar('{r['q']}').fundo === 'pontos'")
        self.assertEqual(pg.evaluate('q => App.quadros.setas(q)[0].traco', r['q']), 'tracejado')
        ruim = {'id': 'qx', 'nome': 'n', 'fundo': '"><img>', 'tom': 'purple', 'seta': 5, 'traco': None, 'grade': 'sim', 'mapa': 1}
        r = pg.evaluate("o => App.registros.validar('quadro', o)", ruim)
        self.assertEqual([r[k] for k in ('fundo', 'tom', 'seta', 'traco', 'grade', 'mapa')], ['pontos', '', 'curva', 'cheio', False, False])
        self.assertNotIn('fundo', pg.evaluate("App.registros.validar('quadro', { id: 'qy', nome: 'n' })"))
        self.assertEqual(self.erros, [])

    def test_quadros_toque_longo_no_fundo_e_sem_barra_de_baixo(self):
        pg, r = self.quadro(390, has_touch=True, is_mobile=True)
        self.assertTrue(pg.locator('#abas').is_hidden())
        area = pg.locator('.visao-quadro').bounding_box()
        self.assertEqual(round(area['y'] + area['height']), 844)
        dedo = self.dedo(pg)
        antes = self.vista(pg)
        dedo('touchStart', (60, 560))
        pg.wait_for_timeout(700)
        dedo('touchEnd')
        pg.wait_for_timeout(100)
        self.assertEqual(pg.locator('.menu-app').count(), 1)
        self.assertEqual(self.vista(pg), antes)
        pg.locator('.menu-app-i', has_text='Fundo do quadro').tap()
        pg.locator('.menu-app-i', has_text='Liso').tap()
        self.esperar(pg, f"App.quadros.achar('{r['q']}').fundo === 'liso'")
        dedo('touchStart', (60, 560))
        for i in range(1, 7):
            dedo('touchMove', (60 + i * 10, 560))
        pg.wait_for_timeout(700)
        dedo('touchEnd')
        self.assertEqual(pg.locator('.menu-app').count(), 0)
        self.assertNotEqual(self.vista(pg), antes)
        pg.click('.qd-cabeca a.botao-icone')
        self.esperar(pg, "!document.querySelector('.visao-quadro')")
        self.assertTrue(pg.locator('#abas').is_visible())
        self.assertEqual(self.erros, [])

    def test_quadros_mapa_busca_e_ajuda(self):
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': 'padaria', 'x': 0, 'y': 0}, {'t': 'texto', 'texto': 'Pão de queijo', 'x': 3000, 'y': 2000}, {'t': 'texto', 'texto': 'pao frances', 'x': -3000, 'y': 1500}])
        m = pg.locator('.qd-mapinha').bounding_box()
        v = self.vista(pg)
        pg.mouse.click(m['x'] + m['width'] - 12, m['y'] + m['height'] - 12)
        self.assertLess(self.vista(pg)[0], v[0] - 500)
        pg.click('[data-qt=mais]')
        pg.locator('.menu-app').get_by_text('Esconder mapa').click()
        pg.locator('.qd-mapinha').wait_for(state='hidden')
        pg.focus('.qd-palco')
        pg.keyboard.press('Control+f')
        pg.keyboard.type('pao')
        self.esperar(pg, "document.querySelector('.qd-busca-conta').textContent === '1 de 2'")
        primeiro = self.selecao(pg)
        pg.keyboard.press('Enter')
        self.assertNotEqual(self.selecao(pg), primeiro)
        pg.keyboard.type('zzz')
        self.esperar(pg, "document.querySelector('.qd-busca-conta').textContent === 'Nada encontrado'")
        pg.keyboard.press('Escape')
        self.assertTrue(pg.locator('.qd-busca').is_hidden())
        pg.keyboard.press('?')
        pg.wait_for_selector('.qd-ajuda')
        self.assertEqual(pg.evaluate("document.querySelector('.qd-ajuda .folha-corpo, .qd-ajuda form')?.scrollTop || 0"), 0)
        self.assertEqual(pg.locator('.qd-ajuda section').count(), 3)
        self.assertEqual(self.erros, [])

    def test_quadros_apresentacao_segue_as_setas(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg, r = self.quadro(largura, setas=[(2, 0, {}), (0, 1, {})], has_touch=largura == 390)
                a, b, c = r['cards']
                antes, atual = self.vista(pg), 'App.quadroNucleo.b.apresenta?.id'
                if largura == 390:
                    pg.click('[data-qt=mais]')
                    pg.locator('.menu-app').get_by_text('Apresentar').click()
                else:
                    pg.click('[data-qt=apresentar]')
                self.esperar(pg, f"{atual} === '{c}'")
                pg.click('.qd-palestra [data-qp=depois]')
                self.assertEqual(pg.evaluate(atual), a)
                pg.keyboard.press('ArrowRight')
                pg.keyboard.press('ArrowRight')
                self.assertEqual(pg.evaluate(atual), b)
                self.assertEqual(pg.locator('.qd-palestra-conta').inner_text(), '3 de 3')
                pg.keyboard.press('Delete')
                self.assertEqual(pg.evaluate('q => App.quadros.contagem(q).cards', r['q']), 3)
                pg.click('[data-qp=sair]')
                self.assertIsNone(pg.evaluate(atual + ' || null'))
                self.assertEqual(self.vista(pg)[2], antes[2])
                self.assertEqual(self.erros, [])

    def test_quadros_modelos_nos_dois_idiomas(self):
        for idioma, nome in (('pt-BR', 'Fluxo de projeto'), ('en', 'Project flow')):
            with self.subTest(idioma=idioma):
                pg = self.abrir(390)
                pg.evaluate("i => { App.estado.prefs.idioma = i; App.salvar(); App.salvarAgora(); location.hash = '#/quadros'; }", idioma)
                pg.reload()
                pg.click('[data-ql=novo]')
                pg.click('.qd-modelo:has(input[value=fluxo])')
                pg.click('dialog[open] button[type=submit]')
                pg.wait_for_selector('.qd-card')
                self.assertEqual(pg.evaluate("App.quadros.ativos().map(q => [q.nome, App.quadros.contagem(q.id)])"), [[nome, {'cards': 5, 'setas': 5}]])
                for m in ('mental', 'semana', 'pros'):
                    self.assertGreater(pg.evaluate("m => { App.quadrosModelos.criar('', m); const q = App.quadros.ativos().at(-1); return Math.max(...App.quadros.ativos().map(x => App.quadros.contagem(x.id).cards)); }", m), 4)
                textos = pg.evaluate("App.estado.quadros.map(c => c.texto || '').join(' ')")
                self.assertEqual('Prazo' in textos, idioma == 'pt-BR')
                self.assertEqual('Deadline' in textos, idioma == 'en')
                self.assertEqual(self.erros, [])

    def test_quadros_exporta_png_sob_a_csp(self):
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': '# Oi\n- [x] feito', 'x': 0, 'y': 0}, {'t': 'link', 'url': 'https://exemplo.com/foto.png', 'texto': 'foto', 'x': 400, 'y': 0}, {'t': 'grupo', 'texto': 'G', 'x': -40, 'y': -60, 'w': 320, 'h': 240}], setas=[(0, 1, {'rotulo': 'vai'})])
        pg.click('[data-qt=mais]')
        with pg.expect_download() as d:
            pg.locator('.menu-app').get_by_text('Exportar imagem PNG').click()
        self.assertEqual(d.value.suggested_filename, 'Mapa.png')
        png = pathlib.Path(d.value.path()).read_bytes()
        self.assertEqual(png[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual((int.from_bytes(png[16:20], 'big'), int.from_bytes(png[20:24], 'big')), ((680 + 96) * 2, (240 + 96) * 2))
        self.assertGreater(len(png), 5000)
        self.assertEqual(pg.locator('.qd-estudio').count(), 0)
        enorme = pg.evaluate("async () => { const q = App.quadros.criar({ nome: 'L' }); App.quadros.criarCards(q.id, [{ t: 'texto', texto: 'a', x: -90000, y: -90000 }, { t: 'texto', texto: 'b', x: 90000, y: 90000 }]); const f = await App.quadrosFoto.gerar(q.id); return [f.blob.size > 100, f.escala < .1]; }")
        self.assertEqual(enorme, [True, True])
        self.assertEqual(self.erros, [])

    def test_quadros_canvas_vai_e_volta(self):
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': 'um **a**', 'x': -10, 'y': 5, 'w': 200, 'h': 90, 'cor': 'red'}, {'t': 'link', 'url': 'https://exemplo.com/a(b)', 'texto': 'Site [x] a\\b\\\\ [', 'x': 400, 'y': 0}, {'t': 'link', 'url': 'https://exemplo.com/', 'x': 400, 'y': 200}, {'t': 'link', 'url': 'https://exemplo.com/c?d=e', 'texto': 'n' * 300, 'x': 400, 'y': 400}, {'t': 'grupo', 'texto': 'G', 'x': -50, 'y': -50, 'w': 300, 'h': 200, 'cor': 'blue'}],
                         setas=[(0, 1, {'rotulo': 'vai', 'ladoDe': 'direita', 'ladoPara': 'esquerda', 'pontas': 'ambas', 'cor': 'green'}), (1, 2, {'pontas': 'nenhuma'})])
        pg.click('[data-qt=mais]')
        with pg.expect_download() as d:
            pg.locator('.menu-app').get_by_text('Exportar para o Obsidian').click()
        self.assertEqual(d.value.suggested_filename, 'Mapa.canvas')
        arquivo = json.loads(pathlib.Path(d.value.path()).read_text(encoding='utf-8'))
        self.assertEqual({n['type'] for n in arquivo['nodes']}, {'text', 'link', 'group'})
        self.assertEqual(arquivo['edges'][0]['fromEnd'], 'arrow')
        self.assertEqual(arquivo['edges'][1]['toEnd'], 'none')
        pg.evaluate("location.hash = '#/quadros'")
        with pg.expect_file_chooser() as escolha:
            pg.click('[data-ql=canvas]')
        escolha.value.set_files({'name': 'Volta.canvas', 'mimeType': 'application/json', 'buffer': json.dumps(arquivo).encode()})
        self.esperar(pg, "App.quadroNucleo.b && App.quadroNucleo.quadro().nome === 'Volta'")
        forma = "q => ({ cards: App.quadros.cards(q).map(c => [c.t, c.texto, c.url, c.x, c.y, c.w, c.h, c.t === 'grupo' ? '' : c.cor].join('|')).sort(), setas: App.quadros.setas(q).map(s => [s.rotulo, s.pontas, s.cor].join('|')).sort() })"
        ida, volta = pg.evaluate(forma, r['q']), pg.evaluate(forma, pg.evaluate('App.quadroNucleo.b.id'))
        self.assertEqual(ida['cards'], volta['cards'])
        self.assertEqual(ida['setas'], volta['setas'])
        antigos = ['[Site](https://exemplo.com/a%28b%29)', '[pasta c:\\a](https://exemplo.com/)', '[' + '\\' * 5000 + '](https://exemplo.com/', '[a](javascript:alert(1))', '[a](<https://exemplo.com/> x)']
        lidos = pg.evaluate("l => { const t = performance.now(); return [App.quadrosCanvas.ler(JSON.stringify({ nodes: l.map((text, i) => ({ id: 'n' + i, type: 'text', text, x: 0, y: i * 300, width: 200, height: 100 })) })).cards.map(c => [c.t, c.texto.slice(0, 40), c.url || '']), performance.now() - t < 500]; }", antigos)
        self.assertEqual(lidos, [[['link', 'Site', 'https://exemplo.com/a%28b%29'], ['link', 'pasta c:\\a', 'https://exemplo.com/'], ['texto', antigos[2][:40], ''], ['texto', antigos[3], ''], ['texto', antigos[4], '']], True])
        self.assertEqual(self.erros, [])

    def test_quadros_canvas_hostil(self):
        pg = self.abrir(390)
        pg.evaluate("location.hash = '#/quadros'")
        pg.wait_for_selector('.visao-quadros')

        def mandar(conteudo, nome='x.canvas'):
            dados = conteudo if isinstance(conteudo, bytes) else (conteudo if isinstance(conteudo, str) else json.dumps(conteudo)).encode()
            return pg.evaluate("async ([nome, b64]) => App.quadrosCanvas.importar(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], nome))", [nome, base64.b64encode(dados).decode()])
        no = lambda i, **k: {'id': i, 'type': 'text', 'text': i, 'x': 0, 'y': 0, 'width': 200, 'height': 80, **k}
        ruins = ['', '{', 'null', '[]', '"x"', '7', '{"a":1}', '{"nodes":{}}', '{"nodes":[],"edges":7}', '{"nodes":[]}', '{"nodes":[null,1,"a",[],{}]}', b'\xff\xfe\x00\x01', '[' * 200000, '{"nodes":[{"id":"a","type":"text","text":"x","x":1e999,"y":0,"width":9,"height":9}]}', ' ' * (2 * 1024 * 1024 + 1)]
        for ruim in ruins:
            with self.subTest(ruim=ruim[:30]):
                self.assertIsNone(mandar(ruim))
        self.assertEqual(pg.evaluate('App.estado.quadros.length'), 0)
        xss = '<img src=x onerror="window.furou=1"><script>window.furou=1</script><iframe src="javascript:window.furou=1"></iframe>[a](javascript:window.furou=1)'
        cru = json.dumps({'nodes': [
            no('a', text=xss, color='red;background:url(//mal.com)'), no('a'), no('b', type='link', url='javascript:window.furou=1'), no('c', type='link', url='https://exemplo.com/"onmouseover="window.furou=1'),
            no('d', type='group', label=xss, background='https://mal.com/f.png', x=10 ** 12, width=10 ** 9), no('e', type='file', file='../../etc/passwd'), no('f', type='mistério'), no('g', text='nulo\u0000\u202e'), no('h', text='[ok](javascript:alert(1))'),
            no('i', text='y' * 9000), no('constructor'), no('j', id=7), no('k', text={'a': 1})],
            'edges': [{'id': '1', 'fromNode': 'a', 'toNode': 'c', 'label': xss, 'fromSide': '__proto__', 'color': '#zzz'}, {'id': '2', 'fromNode': 'a', 'toNode': 'a'}, {'id': '3', 'fromNode': 'a', 'toNode': 'toString'}, {'id': '4', 'fromNode': 'constructor', 'toNode': 'c'}, None],
            '__trocar__': {'poluiu': 1}}).replace('__trocar__', '__proto__')
        id = mandar(cru, '<b>x</b>\u202e.canvas')
        pg.wait_for_selector('.qd-card')
        pg.wait_for_selector('.qd-importado')
        pg.wait_for_timeout(300)
        self.assertEqual(pg.evaluate('id => App.quadros.contagem(id)', id), {'cards': 9, 'setas': 2})
        relato = pg.locator('.qd-importado').inner_text()
        for quer in ('Cards com dados inválidos: 2', 'Links com endereço não aceito: 1', 'não conhece: 1', 'Setas sem uma das pontas ou com dados inválidos: 3', 'Imagens de fundo de grupo: 1', 'só com o nome: 1', 'Textos cortados'):
            self.assertIn(quer, relato)
        self.assertIsNone(pg.evaluate('window.furou || null'))
        self.assertIsNone(pg.evaluate('({}).poluiu || null'))
        self.assertEqual(pg.locator('.visao-quadro img, .visao-quadro iframe, .visao-quadro script, .visao-quadro [onerror], .visao-quadro [onmouseover], .visao-quadro a[href^="javascript"]').count(), 0)
        self.assertTrue(pg.evaluate("id => App.quadros.cards(id).every(c => App.registros.validar('quadro', c))", id))
        self.assertTrue(pg.evaluate("id => App.quadros.cards(id).every(c => Math.abs(c.x) <= App.u.QUADRO.POSICAO_MAX && c.w <= App.u.QUADRO.LADO_MAX && c.texto.length <= 2000)", id))
        pg.keyboard.press('Escape')
        muitos = {'nodes': [no(f'n{i}', x=i * 10) for i in range(450)], 'edges': [{'id': f'e{i}-{k}', 'fromNode': f'n{i}', 'toNode': f'n{(i + k) % 300}'} for i in range(300) for k in (1, 2, 3)]}
        id = mandar(muitos)
        self.assertEqual(pg.evaluate('id => App.quadros.contagem(id)', id), {'cards': 300, 'setas': 600})
        pg.wait_for_selector('.qd-importado')
        relato = pg.locator('.qd-importado').inner_text()
        self.assertIn('limite de 300 por quadro: 150', relato)
        self.assertIn('limite de 600 por quadro: 300', relato)
        self.assertEqual(self.erros, [])

    def test_quadros_travado_e_limite_nao_deixam_pela_metade(self):
        pg, r = self.quadro()
        pg.click('[data-qt=trava]')
        antes = pg.evaluate('JSON.stringify(App.quadros.cards(App.quadroNucleo.b.id))')
        pg.focus('.qd-palco')
        for tecla in ('Control+a', 'Control+d', 'g', 'Control+x', 'Control+v', 'Delete'):
            pg.keyboard.press(tecla)
        pg.wait_for_timeout(250)
        self.assertEqual(pg.locator('dialog[open]').count(), 0)
        self.assertEqual(pg.evaluate('JSON.stringify(App.quadros.cards(App.quadroNucleo.b.id))'), antes)
        pg.click('[data-qt=trava]')
        pg.evaluate('App.quadroNucleo.modoSelecao(false); App.quadroNucleo.selecionar([])')
        pg.evaluate("q => { App.quadros.criarCards(q, Array.from({ length: 296 }, (_, i) => ({ t: 'texto', texto: 'x', x: 5000 + i, y: 0 }))); App.salvarAgora(); }", r['q'])
        self.juntar(pg, r['cards'][:2])
        pg.keyboard.press('Control+d')
        self.assertEqual(pg.evaluate('q => App.quadros.contagem(q).cards', r['q']), 299)
        self.assertIn('300', pg.locator('.toast').last.inner_text())
        self.assertEqual(self.erros, [])

    def test_quadros_copia_de_grupo_nao_leva_os_cards_do_original(self):
        pg, r = self.quadro(cards=self.GRUPO)
        g = r['cards'][3]
        antes = self.lugares(pg, r['cards'])
        pg.evaluate("() => { document.addEventListener('copy', e => { e.clipboardData.setData('text/plain', 'texto velho'); e.preventDefault(); }, { once: true }); document.execCommand('copy'); }")
        for passos in (('Control+d',), ('Control+c', 'Control+v')):
            pg.focus(f'.qd-card[data-id="{g}"]')
            for tecla in passos:
                pg.keyboard.press(tecla)
            self.esperar(pg, "App.quadroNucleo.b.cards.length === 7")
            pg.wait_for_timeout(200)
            pg.evaluate("antigo => { const K = App.quadroNucleo, g = K.b.cards.find(c => c.t === 'grupo' && c.id !== antigo); K.modoSelecao(false); K.selecionar([g.id], true); }", g)
            pg.keyboard.press('Shift+ArrowDown')
            pg.wait_for_timeout(550)
            self.assertEqual(self.lugares(pg, r['cards']), antes)
            self.assertEqual(len(pg.evaluate("() => { const K = App.quadroNucleo; return K.comConteudo([...K.b.sel]); }")), 3)
            pg.keyboard.press('Control+x')
            self.assertEqual(self.lugares(pg, r['cards']), antes)
            self.assertEqual(pg.evaluate("App.quadroNucleo.b.cards.length"), 4)
        self.assertEqual(self.erros, [])

    def test_quadros_nao_perde_o_texto_que_estava_sendo_escrito(self):
        pg, r = self.quadro()
        a = r['cards'][0]
        pg.mouse.dblclick(*self.meio(pg, a))
        pg.keyboard.type(' e mais')
        pg.evaluate('id => App.quadros.remover([id])', a)
        self.esperar(pg, "App.quadroNucleo.b.cards.some(c => c.texto === 'um e mais')")
        self.assertIsNone(self.no_quadro(pg, a))
        pg.evaluate("q => App.quadros.criarCards(q, Array.from({ length: 297 }, (_, i) => ({ t: 'texto', texto: 'x', x: 5000 + i, y: 0 })))", r['q'])
        self.esperar(pg, 'App.quadroNucleo.b.cards.length === 300')
        pg.click('[data-qn=texto]')
        self.assertEqual(pg.locator('.qd-edit').count(), 0)
        self.assertIn('300', pg.locator('.toast').last.inner_text())
        self.assertEqual(self.erros, [])

    def test_quadros_dois_textos_seguidos_no_celular(self):
        pg, r = self.quadro(390, has_touch=True, is_mobile=True)
        for txt in ('primeiro', 'segundo'):
            pg.locator('[data-qn=texto]').tap()
            pg.locator('.qd-edit').wait_for()
            pg.keyboard.type(txt)
        pg.keyboard.press('Escape')
        self.assertEqual(pg.evaluate("App.quadroNucleo.b.cards.map(c => c.texto).filter(t => /primeiro|segundo/.test(t))"), ['primeiro', 'segundo'])
        self.assertEqual(self.erros, [])

    def test_quadros_mouse_solto_fora_do_quadro_nao_arrasta(self):
        pg, r = self.quadro()
        a = r['cards'][0]
        x, y = self.meio(pg, a)
        pg.mouse.move(x, y)
        pg.mouse.down()
        pg.mouse.move(300, 20)
        pg.mouse.up()
        pg.mouse.move(x + 200, y + 200, steps=4)
        pg.wait_for_timeout(100)
        self.assertEqual(self.meio(pg, a), (x, y))
        self.assertEqual(self.no_quadro(pg, a)[:2], [0, 0])
        self.assertEqual(pg.evaluate('App.quadroNucleo.b.solta.size'), 0)
        self.assertEqual(self.erros, [])

    def test_quadros_virar_nao_muda_o_titulo(self):
        casos = {'snake__case__name': 'snake__case__name', '2024. Ano bom': '2024. Ano bom', 'use `rm -rf` já': 'use `rm -rf` já', '**Fazer** hoje': 'Fazer hoje', '## Plano': 'Plano', '2**3**4': '2**3**4'}
        pg, r = self.quadro(cards=[{'t': 'texto', 'texto': t, 'x': 0, 'y': i * 100} for i, t in enumerate([*casos, '- [x] Comprar pão'])])
        pg.evaluate("ids => { App.quadroNucleo.virar(ids, 'item'); }", r['cards'])
        feitos = pg.evaluate("ids => ids.map(id => App.itens.achar(App.quadros.buscar(id).ref)).map(x => [x.titulo, x.feito])", r['cards'])
        self.assertEqual(feitos, [[t, False] for t in casos.values()] + [['Comprar pão', True]])
        self.assertEqual(self.erros, [])

    def test_gasto_janela_categoria_opcional_mais_e_excluir(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("location.hash = '#/gastos'")
                dlg = pg.locator('dialog.folha-gasto[open]')
                fechou = lambda: pg.wait_for_selector('dialog', state='detached')
                pg.click('[data-acao=novo-gasto]')
                self.assertEqual(dlg.locator('.gc-ficha[aria-pressed=true]').count(), 0)
                self.assertEqual(dlg.locator('[data-excluir]').count(), 0)
                primeira = dlg.locator('.gc-fichas .gc-ficha').first
                primeira.click()
                self.assertEqual(primeira.get_attribute('aria-pressed'), 'true')
                primeira.click()
                self.assertEqual(primeira.get_attribute('aria-pressed'), 'false')
                dlg.locator('input[name=valor]').fill('12')
                dlg.get_by_role('button', name='Salvar').click()
                fechou()
                self.assertEqual(pg.evaluate("App.estado.itens.filter(i => i.tipo === 'gasto').map(i => [i.titulo, i.categoria || '', i.valorPago])"), [['Gasto', '', 12]])
                pg.click('[data-acao=novo-gasto]')
                dlg.locator('[data-gc-mais]').click()
                self.assertEqual(dlg.locator('[data-gc-mais]').get_attribute('aria-expanded'), 'true')
                dlg.locator('.gc-busca').fill('Viagem longa')
                dlg.locator('[data-gc-nova]').click()
                dlg.locator('input[name=valor]').fill('8')
                dlg.locator('input[name=descricao]').fill('passagem')
                dlg.get_by_role('button', name='Salvar').click()
                fechou()
                self.assertIn(['passagem', 'Viagem longa'], pg.evaluate('App.estado.itens.map(i => [i.titulo, i.categoria])'))
                pg.locator('.gs-linha', has_text='passagem').locator('.gs-abrir').click()
                pg.wait_for_timeout(700)
                excluir = dlg.locator('.folha-pe [data-excluir]').bounding_box()
                salvar = dlg.locator('.folha-pe [type=submit]').bounding_box()
                self.assertLess(excluir['x'], salvar['x'])
                self.assertLess(abs(excluir['y'] + excluir['height'] / 2 - salvar['y'] - salvar['height'] / 2), 8)
                dlg.locator('[data-excluir]').click()
                fechou()
                self.assertEqual(pg.locator('.gs-linha', has_text='passagem').count(), 0)
                self.assertEqual(self.erros, [])

    def test_gastos_seletor_de_mes_e_ano_e_estilo_do_grafico(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("""() => { App.itens.criar({ tipo: 'gasto', titulo: 'pao', data: App.u.hoje(), valorPago: 9 });
                  location.hash = '#/gastos'; }""")
                ano = int(pg.evaluate('App.u.hoje()')[:4])
                pg.click('[data-acao=sel-ano]')
                pg.locator('.gs-pop').wait_for()
                pg.keyboard.press('Escape')
                self.assertEqual(pg.locator('.gs-pop').count(), 0)
                pg.click('[data-acao=sel-ano]')
                pg.locator('.gs-pop button', has_text=str(ano - 1)).click()
                self.assertEqual(pg.inner_text('[data-acao=sel-ano]'), str(ano - 1))
                pg.click('[data-acao=sel-mes]')
                pg.locator('.gs-pop button').first.click()
                self.assertEqual(pg.inner_text('[data-acao=sel-mes]'), 'Janeiro')
                pg.evaluate('App.salvarAgora()')
                pg.reload()
                pg.wait_for_selector('.gs-grafico')
                pg.wait_for_timeout(700)
                pg.click('[data-acao=estilo]')
                pg.locator('.menu-app [role=menuitem]', has_text='Área').click()
                pg.wait_for_selector('.gs-tracos .gs-area', state='attached')
                pg.evaluate('App.salvarAgora()')
                pg.reload()
                pg.wait_for_selector('.gs-tracos .gs-area', state='attached')
                self.assertEqual(pg.evaluate('App.estado.prefs.gastoGrafico'), 'area')
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_alerta_com_porcentagem_e_intensidade(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("""() => { App.categoriasGasto.criar('Feira'); App.categoriasGasto.atualizar('Feira', { limite: 100 });
                  location.hash = '#/ajustes'; }""")
                pg.click('[data-aj-sec=gastos]')
                pct = pg.locator('[data-aj-gasto-pct]')
                pct.fill('0')
                pct.blur()
                self.assertEqual(pct.input_value(), '80')
                pct.fill('50')
                pct.blur()
                pg.locator('.aj-gm-niveis label', has_text='Discreto').click()
                self.assertEqual(pg.evaluate("[App.estado.prefs.gastoAlertaPct, App.estado.prefs.gastoAlertaNivel]"), [50, 'discreto'])
                pg.evaluate("location.hash = '#/gastos'")
                pg.fill('.gr-campo', '55 feira')
                pg.press('.gr-campo', 'Enter')
                faixa = pg.locator('.gm-faixa')
                faixa.wait_for()
                self.assertIn('R$ 55,00 de R$ 100,00, 55%', faixa.inner_text())
                self.assertEqual(pg.locator('dialog').count(), 0)
                pg.mouse.move(0, 0)
                faixa.wait_for(state='detached', timeout=9000)
                pg.fill('.gr-campo', '60 feira')
                pg.press('.gr-campo', 'Enter')
                alerta = pg.locator('dialog.folha-alerta.forte-alerta[open]')
                alerta.wait_for()
                self.assertIn('R$ 15,00 acima.', alerta.inner_text())
                alerta.get_by_role('button', name='Subir o limite').click()
                pg.locator('dialog[open] input[data-pct]').wait_for()
                self.assertEqual(pg.input_value('dialog[open] input[data-pct]'), '50')
                pg.evaluate("Object.assign(App.estado.prefs, { gastoAlertaPct: 500, gastoAlertaNivel: 'x', gastoGrafico: 'y' }); App.salvar(); App.salvarAgora()")
                pg.reload()
                pg.wait_for_selector('#view h1')
                self.assertEqual(pg.evaluate("['gastoAlertaPct', 'gastoAlertaNivel', 'gastoGrafico'].filter(k => k in App.estado.prefs)"), [])
                self.assertEqual(self.erros, [])

    def test_lixeira_acoes_ficam_em_cima_da_lista(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("""() => { ['um', 'dois'].forEach(t => App.itens.excluir(App.itens.criar({ titulo: t }).id)); location.hash = '#/lixeira'; }""")
                pg.wait_for_selector('.lx-topo')
                self.assertEqual(pg.locator('.cabeca-ctl [data-acao=esvaziar]').count(), 0)
                self.assertEqual(pg.locator('.lx-topo button').count(), 2)
                self.assertLess(pg.locator('.lx-topo').bounding_box()['y'], pg.locator('.lx-linha').first.bounding_box()['y'])
                pg.click('.lx-topo [data-acao=selecionar]')
                pg.locator('.lx-linha').first.click()
                self.assertTrue(pg.evaluate("document.body.classList.contains('selecionando')"))
                self.assertFalse(pg.locator('.lx-topo').is_visible())
                self.assertEqual(self.erros, [])

    def test_gastos_lote_muda_categoria_e_valor_e_duplica(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.abrir(largura)
                pg.evaluate("""() => { ['a', 'b'].forEach((t, k) => App.itens.criar({ id: t, tipo: 'gasto', titulo: t, data: App.u.hoje(), valorPago: 10 * (k + 1) }));
                  location.hash = '#/gastos'; }""")
                pg.wait_for_selector('.gs-linha')
                estado = "App.ativos(App.estado.itens).filter(i => i.tipo === 'gasto').map(i => [i.titulo, i.categoria || '', i.valorPago]).sort()"
                def marcar():
                    pg.evaluate("App.selecao.iniciar('item', null)")
                    for i in ('a', 'b'):
                        pg.click(f'.gs-linha[data-id={i}]')
                marcar()
                pg.click('[data-sel="x:categoria"]')
                pg.locator('.menu-app [role=menuitem]', has_text='Mercado').click()
                self.esperar(pg, "App.ativos(App.estado.itens).filter(i => i.categoria === 'Mercado').length === 2")
                self.assertEqual(pg.evaluate(estado), [['a', 'Mercado', 10], ['b', 'Mercado', 20]])
                marcar()
                pg.click('[data-sel="x:valor"]')
                pg.locator('dialog[open] .aj-seg-op', has_text='Somar').click()
                pg.fill('dialog[open] input[name=valor]', '5')
                pg.click('dialog[open] [type=submit]')
                pg.wait_for_selector('dialog', state='detached')
                self.assertEqual(pg.evaluate(estado), [['a', 'Mercado', 15], ['b', 'Mercado', 25]])
                pg.locator('.toast', has_text='2 itens alterados').last.get_by_role('button', name='Desfazer').click()
                self.assertEqual(pg.evaluate(estado), [['a', 'Mercado', 10], ['b', 'Mercado', 20]])
                marcar()
                pg.click('[data-sel=mais]')
                pg.locator('.menu-app [role=menuitem]', has_text='Duplicar').click()
                self.esperar(pg, "App.ativos(App.estado.itens).filter(i => i.tipo === 'gasto').length === 4")
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_novidades_mostra_a_versao_1_3_por_categoria(self):
        for largura in (390, 1440):
            with self.subTest(largura=largura):
                pg = self.antigo(largura)
                modal = pg.locator('dialog.folha-novidades[open]')
                modal.wait_for()
                self.assertIn('Novidades da versão 1.3', modal.inner_text())
                modal.locator('[type=submit]').click()
                pg.wait_for_selector('.nov-versao')
                nova = pg.locator('.nov-versao').first.inner_text()
                for grupo in ('Interface e menus', 'Tarefas e calendário', 'Gastos', 'Lixeira', 'Sincronização', 'Segurança'):
                    self.assertIn(grupo.lower(), nova.lower())
                self.assertEqual(pg.locator('details.nov-versao[open]').count(), 0)
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                self.assertEqual(self.erros, [])

    def test_quadros_importar_sem_espaco_avisa(self):
        pg = self.abrir(1440)
        pg.evaluate("location.hash = '#/quadros'")
        pg.wait_for_selector('.visao-quadros')
        pg.evaluate("""async () => {
          Storage.prototype.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); };
          await App.quadrosCanvas.importar(new File([JSON.stringify({ nodes: [{ id: 'a', type: 'text', text: 'x', x: 0, y: 0, width: 200, height: 80 }] })], 'a.canvas'));
        }""")
        self.esperar(pg, "[...document.querySelectorAll('.toast')].some(t => /Sem espaço/.test(t.textContent))")
        self.assertEqual(pg.locator('.toast').get_by_text('Quadro importado').count(), 0)

    def test_quadros_abre_legivel_no_celular(self):
        pg, r = self.quadro(390, cards=[{'t': 'texto', 'texto': str(i), 'x': i * 900, 'y': i * 700} for i in range(6)], has_touch=True, is_mobile=True)
        self.assertGreaterEqual(self.vista(pg)[2], .9)
        self.assertGreater(pg.locator('.qd-card').count(), 0)
        pg.click('[data-qt=tudo]')
        pg.wait_for_timeout(600)
        self.assertLess(self.vista(pg)[2], .3)
        self.assertEqual(self.erros, [])

    def antigo(self, largura, prefs=''):
        pg = self.abrir(largura)
        self.assertEqual(pg.locator('dialog.folha-novidades').count(), 0)
        pg.evaluate('() => { delete App.estado.prefs.novidadesVista; ' + prefs + ' App.salvar(); App.salvarAgora(); }')
        pg.reload()
        pg.wait_for_selector('#view h1')
        return pg

    def test_novidades_nao_avisa_na_primeira_visita(self):
        pg = self.abrir(390)
        for _ in range(2):
            pg.wait_for_selector('#view h1')
            self.assertEqual(pg.locator('dialog.folha-novidades').count(), 0)
            pg.evaluate("App.itens.criar({ titulo: 'x' }); App.salvarAgora()")
            pg.reload()
        self.assertEqual(self.erros, [])

    def test_novidades_avisa_quem_ja_usava_uma_vez(self):
        for largura, botao in ((390, '.folha-pe [data-fechar]'), (1440, None)):
            with self.subTest(largura=largura):
                pg = self.antigo(largura)
                modal = pg.locator('dialog.folha-novidades[open]')
                modal.wait_for()
                self.assertFalse(pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
                if botao:
                    modal.locator(botao).click()
                else:
                    pg.keyboard.press('Escape')
                pg.wait_for_selector('dialog', state='detached')
                pg.evaluate('App.salvarAgora()')
                pg.reload()
                pg.wait_for_selector('#view h1')
                pg.wait_for_timeout(600)
                self.assertEqual(pg.locator('dialog[open]').count(), 0)
                self.assertEqual(self.erros, [])

    def test_novidades_espera_quem_esta_escrevendo(self):
        pg = self.abrir(390)
        pg.click('.hj-nota-campo')
        pg.evaluate('() => { delete App.estado.prefs.novidadesVista; App.salvar(); App.salvarAgora(); }')
        pg.wait_for_timeout(600)
        self.assertEqual(pg.locator('dialog[open]').count(), 0)
        pg.evaluate('() => { document.activeElement.blur(); App.emit("mudou"); }')
        pg.wait_for_selector('dialog.folha-novidades[open]')

    def test_novidades_cada_caixa_leva_ao_lugar(self):
        for idioma in ('pt', 'en'):
            with self.subTest(idioma=idioma):
                pg = self.antigo(390, f"App.estado.prefs.idioma = '{idioma}';")
                pg.click('dialog.folha-novidades [type=submit]')
                links = pg.locator('.nov-caixa .link')
                links.first.wait_for()
                self.assertEqual(pg.evaluate('App.rota.hash'), '#/ajustes')
                self.assertEqual(pg.locator('.nov-versao').count(), 3)
                abrir_antigas = "document.querySelectorAll('details.nov-versao').forEach(d => d.open = true)"
                pg.evaluate(abrir_antigas)
                pg.evaluate('App.salvarAgora()')
                visto = pg.evaluate("JSON.parse(localStorage.getItem('organizador-v3')).prefs.novidadesVista")
                self.assertRegex(visto, r'^\d{4}-\d{2}-\d{2}(\.\d)?$')
                self.assertEqual(links.count(), 7)
                for i in range(links.count()):
                    destino = links.nth(i).get_attribute('data-nov')
                    links.nth(i).click()
                    pg.wait_for_function('v => App.rota.visao === v', arg=destino)
                    pg.evaluate('App.ir("#/ajustes?secao=novidades")')
                    links.first.wait_for()
                    pg.evaluate(abrir_antigas)
                self.assertEqual(self.erros, [])

    def test_novidades_com_modulo_desligado_aponta_para_modulos(self):
        pg = self.antigo(390, 'App.modulos.definir("gastos", false);')
        pg.click('dialog.folha-novidades [type=submit]')
        pg.wait_for_selector('.nov-caixa')
        self.assertEqual(pg.locator('[data-nov=gastos]').count(), 0)
        pg.click('[data-nov=modulos]')
        pg.locator('[data-aj-modulo=gastos]').wait_for()
        self.assertEqual(self.erros, [])

    def test_novidades_importar_mantem_o_que_ja_foi_visto(self):
        pg = self.abrir(390)
        visto = pg.evaluate('App.estado.prefs.novidadesVista')
        for valor in (None, '2020-01-01', '<b>'):
            pg.evaluate("v => { const d = App.exportar(); if (v) d.prefs.novidadesVista = v; else delete d.prefs.novidadesVista; App.aplicarImportacao(App.prepararImportacao(d)); }", valor)
            self.assertEqual(pg.evaluate('App.estado.prefs.novidadesVista'), visto)

    def test_novidades_com_conta_nao_encontra_o_tour_nem_os_termos(self):
        for nova in (True, False):
            with self.subTest(nova=nova):
                srv = self.servir(conta=True)
                ctx, pg = self.contexto()
                pg.goto(srv.base)
                pg.wait_for_selector('#contaTela input[name=aceite]')
                if not nova:
                    pg.evaluate('App.estado.prefs.tourVisto = true; App.salvar(); App.salvarAgora()')
                self.assertEqual(pg.locator('dialog.folha-novidades').count(), 0)
                pg.check('#contaTela input[name=aceite]')
                pg.click('#contaTela button[type=submit]')
                if nova:
                    pg.wait_for_selector('dialog.tour[open]')
                    self.assertEqual(pg.locator('dialog.folha-novidades').count(), 0)
                    pg.click('dialog.tour [data-pular]')
                    pg.wait_for_selector('dialog.tour', state='detached')
                    pg.wait_for_timeout(300)
                    self.assertEqual(pg.locator('dialog.folha-novidades').count(), 0)
                    self.assertTrue(pg.evaluate('!!App.estado.prefs.novidadesVista'))
                else:
                    pg.wait_for_selector('dialog.folha-novidades[open]')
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
          App.habitos.criar({ nome: mau('hab'), dias: [0, 1, 2, 3, 4, 5, 6] });
          App.quadros.excluir(App.quadros.criar({ nome: mau('quad') }).id);
          const quadro = App.quadros.criar({ nome: mau('mapa') });
          App.itens.criar({ titulo: mau('tarefa'), notas: mau('obs'), data: hoje, categoria: mau('cat'), projetoId: projeto.id, noLista: true, noKanban: true });
          const item = App.itens.criar({ titulo: mau('item'), janelaId: janela.id, data: hoje });
          const apagada = App.itens.criar({ titulo: mau('apagada'), janelaId: janela.id });
          App.itens.excluir(apagada.id);
          const cards = App.quadros.criarCards(quadro.id, [
            { t: 'texto', texto: mau('livre') + '\\n# ' + mau('tit') + '\\n- [ ] ' + mau('caixa') + '\\n[x](javascript:window.invadiu=1) [y](https://a.com/"onmouseover="window.invadiu=1)', x: 0, y: 0 },
            { t: 'link', url: 'https://a.com/"><img data-invadiu src=x onerror="window.invadiu=1">', texto: mau('link'), x: 300, y: 0 }, { t: 'link', url: 'javascript:window.invadiu=1', texto: 'ruim', x: 300, y: 140 },
            { t: 'nota', ref: nota.id, x: 0, y: 200 }, { t: 'item', ref: item.id, x: 300, y: 260 }, { t: 'projeto', ref: projeto.id, x: 600, y: 0 }, { t: 'item', ref: apagada.id, x: 600, y: 200 }, { t: 'item', ref: mau('ref'), x: 600, y: 340 }]);
          App.quadros.criarSeta(quadro.id, { de: cards[0].id, para: cards[1].id, rotulo: mau('seta'), cor: '"><img data-invadiu>' });
          App.estado.perfil.nome = mau('eu');
          App.salvar();
          App.salvarAgora();
          return { quadro: quadro.id, janela: janela.id, pasta: pasta.id, nota: nota.id, item: item.id, hoje };
        }""")
        pg.reload()
        rotas = {'inicio': 'tarefa', 'calendario': None, 'calendario/' + ids['hoje']: 'tarefa', 'gastos': None, 'habitos': 'hab', 'notas': 'nota', 'notas/pasta/' + ids['pasta']: 'nota', 'notas/nota/' + ids['nota']: 'texto',
                 'janela/tarefas': 'tarefa', 'janela/tarefas/kanban': 'tarefa', 'janela/projetos': 'proj', 'janela/' + ids['janela']: 'item', 'ajustes': None, 'ajustes?secao=categorias': 'cat', 'lixeira': 'quad', 'quadros': 'mapa', 'quadros/' + ids['quadro']: 'livre'}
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
        self.assertTrue(pg.locator('[data-vault=esqueci]').is_hidden())
        self.abrir_vault(pg, 'senha errada de teste')
        self.esperar(pg, "document.querySelector('[data-vault-form=destravar] [data-vault-msg]').textContent.includes('Senha incorreta')", 20)
        esqueci = pg.locator('[data-vault=esqueci]')
        self.assertTrue(esqueci.is_visible())
        aviso, link, campo = pg.evaluate('''() => ['[data-vault-msg]', '[data-vault="esqueci"]', 'input[name=senha]']
            .map(s => document.querySelector('[data-vault-form=destravar] ' + s).getBoundingClientRect().toJSON())''')
        self.assertGreaterEqual(link['y'], campo['y'] + campo['height'] - 1)
        self.assertGreater(link['x'], aviso['x'])
        self.assertAlmostEqual(link['x'] + link['width'], campo['x'] + campo['width'], delta=2)
        esqueci.click()
        pg.wait_for_selector('[data-vault-form=apagar] input[name=palavra]')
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

    def test_restaurar_arquivo_nao_liga_o_google_nem_muda_o_tempo_do_vault(self):
        pg = self.abrir(1440)
        restaurar = """prefs => { const o = App.exportar(); o.prefs = { ...o.prefs, tema: 'escuro', ...prefs }; const p = App.prepararImportacao(o); return App.aplicarImportacao(p).ok; }"""
        ver = "[App.estado.prefs.gcal ?? null, App.estado.prefs.vaultMinutos ?? null, App.estado.prefs.tema]"
        doArquivo = {'gcal': {'ativo': True, 'calendario': 'outro@group.calendar.google.com'}, 'vaultMinutos': 30}
        self.assertTrue(pg.evaluate(restaurar, doArquivo))
        self.assertEqual(pg.evaluate(ver), [None, None, 'escuro'])
        pg.evaluate("App.estado.prefs.gcal = { ativo: false, calendario: 'meu@group.calendar.google.com' }; App.estado.prefs.vaultMinutos = 0; App.salvar(); App.salvarAgora()")
        for arquivo in (doArquivo, {'gcal': None, 'vaultMinutos': None}):
            self.assertTrue(pg.evaluate(restaurar, arquivo))
            self.assertEqual(pg.evaluate(ver), [{'ativo': False, 'calendario': 'meu@group.calendar.google.com'}, 0, 'escuro'])
        self.assertEqual(self.erros, [])

    def test_tarefa_sem_data_paga_conta_no_mes_do_pagamento(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            pg.evaluate("""() => { App.categoriasGasto.garantir('Moradia'); App.categoriasGasto.atualizar('Moradia', { limite: 1000 });
                App.itens.criar({ id: 'aluguel', titulo: 'aluguel', valorMin: 900, categoria: 'Moradia' });
                App.itens.criar({ id: 'antigo', titulo: 'antigo', valorMin: 70 });
                Object.assign(App.itens.achar('antigo'), { pago: true, valorPago: 70 }); App.salvar(); App.ir('#/gastos'); }""")
            pg.click('.gs-btn[data-id="aluguel"]')
            pg.wait_for_selector('dialog.folha-alerta')
            self.assertIn('900', pg.inner_text('dialog.folha-alerta'))
            pg.click('dialog.folha-alerta .folha-pe .forte')
            pg.wait_for_selector('dialog', state='detached')
            hoje = pg.evaluate('App.u.hoje()')
            self.assertEqual(pg.evaluate("(i => [i.data, i.pagoEm])(App.itens.achar('aluguel'))"), [None, hoje])
            self.assertIn('R$ 900', pg.inner_text('.gs-valor-total'))
            self.assertIn('R$ 900', pg.get_attribute(f'.gs-dia-col[data-dia="{hoje}"]', 'aria-label'))
            self.assertIn('R$ 900', pg.inner_text('.gs-cat[data-cat="Moradia"] .gs-cv'))
            self.assertEqual(pg.evaluate("App.categoriasGasto.situacao('Moradia', App.u.hoje().slice(0, 7)).estado"), 'perto')
            grupo = "id => document.querySelector(`.gs-linha[data-id=\"${id}\"]`).closest('.gs-grupo').querySelector('h3').textContent"
            self.assertEqual([pg.evaluate(grupo, 'aluguel'), pg.evaluate(grupo, 'antigo')], ['Hoje', 'Sem data'])
            pg.evaluate("App.itens.atualizar('aluguel', { titulo: 'aluguel de casa', pagoEm: '2025-01-31' }); App.salvarAgora()")
            pg.reload()
            pg.wait_for_selector('.gs-valor-total')
            self.assertNotIn('R$ 900', pg.inner_text('.gs-valor-total'))
            self.assertEqual(pg.locator('.gs-linha[data-id="aluguel"]').count(), 0)
            pg.evaluate("App.itens.atualizar('aluguel', { pago: false })")
            self.assertFalse(pg.evaluate("'pagoEm' in App.itens.achar('aluguel')"))
            self.assertEqual(pg.evaluate("App.itens.criar({ titulo: 'já paga', valorMin: 5, pago: true }).pagoEm"), hoje)
            pg.evaluate("App.itens.atualizar('antigo', { titulo: 'antigo editado' })")
            self.assertFalse(pg.evaluate("'pagoEm' in App.itens.achar('antigo')"))
            self.assertEqual(self.erros, [])
            pg.context.close()

    def test_categorias_padrao_nascem_no_idioma_so_na_primeira_vez(self):
        pt = ['Carro', 'Casa', 'Finanças', 'Pessoal', 'Pessoas', 'Saúde', 'Tecnologia', 'Trabalho']
        en = ['Car', 'Home', 'Finances', 'Personal', 'People', 'Health', 'Technology', 'Work']
        gasto = ['Groceries', 'Food', 'Bills', 'Subscriptions', 'Transport', 'Home', 'Health', 'Education', 'Shopping', 'Leisure']
        nomes = '[App.categorias.nomes(), App.categoriasGasto.nomes()]'
        banco, srv = self.nuvem()
        _, um = self.aparelho(srv, 'en-US')
        self.assertEqual(um.evaluate(nomes), [en, gasto])
        self.sincronizar(um)
        _, dois = self.aparelho(srv)
        self.assertEqual(dois.evaluate('App.categorias.nomes()'), en)
        r = um.evaluate("""() => {
            App.categorias.criar('Garden');
            App.categorias.redefinirPadrao();
            App.categoriasGasto.garantir('Food');
            App.categoriasGasto.remover('Bills');
            const faltava = App.categoriasGasto.restaurarPadrao();
            App.estado.prefs.idioma = 'pt';
            App.categorias.redefinirPadrao();
            return [App.categorias.nomes(), App.categoriasGasto.nomes().length, faltava, App.categoriasGasto.restaurarPadrao()];
        }""")
        self.assertEqual(r, [en, 10, 1, 0])
        self.sincronizar(um)
        self.sincronizar(dois)
        self.assertEqual(dois.evaluate('App.categorias.nomes()'), en)

        banco, srv = self.nuvem()
        _, um = self.aparelho(srv)
        self.assertEqual(um.evaluate('App.categorias.nomes()'), pt)
        self.sincronizar(um)
        _, dois = self.aparelho(srv, 'en-US')
        self.assertEqual(dois.evaluate("(App.categorias.redefinirPadrao(), App.categorias.nomes())"), pt)
        self.assertEqual(self.erros, [])

    def test_redefinir_segue_o_idioma_com_mais_nomes_padrao(self):
        pg = self.abrir(390)
        redefinir = """([nomes, idioma]) => {
          App.estado.prefs.idioma = idioma;
          App.estado.categorias = Object.fromEntries(nomes.map((n, ordem) => [n, { cor: 'gray', subs: [], ordem }]));
          App.categorias.redefinirPadrao();
          return App.categorias.nomes()[0];
        }"""
        for nomes, idioma, primeiro in ((['Car', 'Home', 'Work', 'Trabalho'], 'en', 'Car'), (['Car', 'Home', 'Trabalho'], 'pt', 'Car'),
                                        (['Carro', 'Casa', 'Work'], 'en', 'Carro'), (['Trabalho', 'Work'], 'en', 'Car'), (['Trabalho', 'Work'], 'pt', 'Carro'), (['Garden'], 'en', 'Car')):
            with self.subTest(nomes=nomes, idioma=idioma):
                self.assertEqual(pg.evaluate(redefinir, [nomes, idioma]), primeiro)

    def test_desfazer_anotacao_rapida_nunca_perde_o_texto(self):
        for largura in (390, 1440):
            pg = self.abrir(largura)
            for modo, lista in (('nota', 'notas'), ('tarefa', 'itens')):
                with self.subTest(largura=largura, modo=modo):
                    vivos = f"App.estado.{lista}.filter(x => JSON.stringify(x).includes('ideia importante')).map(x => !!x.excluidoEm)"
                    escrito = 'ideia importante\nsegunda linha'

                    def anotar():
                        pg.click(f'.hj-anota [data-modo={modo}]')
                        pg.fill('.hj-nota-campo', escrito)
                        pg.click('.hj-nota-enviar')
                        self.assertEqual(pg.input_value('.hj-nota-campo'), '')

                    def desfazer():
                        pg.locator('.toast-acao').last.click()
                        pg.wait_for_timeout(100)

                    anotar()
                    desfazer()
                    self.assertEqual([pg.input_value('.hj-nota-campo'), pg.evaluate(vivos)], [escrito, []])
                    anotar()
                    pg.fill('.hj-nota-campo', 'outra coisa')
                    desfazer()
                    self.assertEqual([pg.input_value('.hj-nota-campo'), pg.evaluate(vivos)], [escrito + '\noutra coisa', []])
                    anotar()
                    pg.click('.hj-anota [data-modo=gasto]')
                    desfazer()
                    self.assertTrue(pg.is_visible('.hj-nota-campo'))
                    self.assertEqual(pg.input_value('.hj-nota-campo'), escrito)
                    anotar()
                    pg.evaluate(f"(x => App.{lista}.atualizar(x.id, {{ titulo: 'ideia importante e editada' }}))(App.estado.{lista}.at(-1))")
                    desfazer()
                    self.assertEqual(pg.evaluate(vivos), [True])
                    pg.evaluate(f"App.estado.{lista} = App.estado.{lista}.filter(x => !x.excluidoEm); App.salvar()")
            self.assertEqual(self.erros, [])
            pg.context.close()

    def test_rascunho_da_anotacao_volta_ao_recarregar_e_sai_com_a_conta(self):
        rascunhos = "Object.keys(sessionStorage).filter(k => k.startsWith('organizador-rascunho')).length"
        pg = self.abrir(390)
        pg.fill('.hj-nota-campo', 'pensamento pela metade')
        pg.reload()
        pg.wait_for_selector('.hj-nota-campo')
        self.assertEqual(pg.input_value('.hj-nota-campo'), 'pensamento pela metade')
        pg.click('.hj-nota-enviar')
        self.assertEqual(pg.evaluate(rascunhos), 0)
        pg.context.close()
        _, srv = self.nuvem()
        _, pg = self.aparelho(srv)
        pg.evaluate("App.estado.prefs.novidadesVista = '2099-01-01'; App.salvar(); App.salvarAgora()")
        pg.fill('.hj-nota-campo', 'rascunho particular')
        pg.reload()
        pg.wait_for_selector('.hj-nota-campo')
        self.assertEqual(pg.input_value('.hj-nota-campo'), 'rascunho particular')
        pg.evaluate("App.registros.apagarLocal('00000000-0000-4000-8000-000000000001'); localStorage.setItem('teste-sem-sessao', '1')")
        pg.reload()
        pg.wait_for_selector('#contaTela input[name=email]')
        self.assertEqual(pg.evaluate(rascunhos), 0)
        self.assertEqual(self.erros, [])

    def test_recarregar_com_rascunho_do_vault_pede_confirmacao(self):
        srv = self.servir()
        _, pg = self.contexto()
        pg.goto(srv.base)
        self.criar_vault(pg)
        avisos, aceitar = [], [False]

        def responder(d):
            avisos.append(d.type)
            d.accept() if aceitar[0] else d.dismiss()
        pg.on('dialog', responder)
        pg.click('.vault-nota-titulo')
        campo = 'dialog[open] textarea[name=texto]'
        pg.wait_for_selector(campo)
        pg.click(campo)
        self.assertEqual(pg.input_value(campo), 'conteúdo sigiloso')
        pg.keyboard.press('End')
        pg.keyboard.type(' e mais')
        pg.evaluate('location.reload()')
        pg.wait_for_timeout(500)
        self.assertEqual(avisos, ['beforeunload'])
        self.assertEqual(pg.input_value(campo), 'conteúdo sigiloso e mais')
        pg.evaluate("document.querySelector('dialog[open] form').requestSubmit()")
        pg.wait_for_selector('dialog', state='detached')
        aceitar[0] = True
        pg.reload()
        pg.wait_for_selector('[data-vault-form=destravar]')
        self.assertEqual(avisos, ['beforeunload'])
        self.assertEqual(self.erros, [])

    def test_vault_recusa_nome_com_numero_e_aceita_frase(self):
        srv = self.servir()
        _, pg = self.contexto()
        pg.goto(srv.base)
        pg.evaluate('location.hash = "#/vault"')
        form = pg.locator('[data-vault-form=criar]')
        campo = form.locator('input[name=senha]')
        for senha in ('joaosilva1990', 'Mariaejose123', 'andrewlopes26', 'eu amo voce 1', 'João.Silva.1990', '1990 joao silva!', '19870423150319', 'joaosilva19901990'):
            with self.subTest(senha=senha):
                campo.fill(senha)
                self.assertEqual(form.locator('.vault-forca').get_attribute('data-nivel'), '1')
        campo.fill('joaosilva1990')
        form.locator('input[name=confirma]').fill('joaosilva1990')
        form.locator('input[name=ciente]').check()
        form.locator('button[type=submit]').click()
        self.assertIn('fácil de adivinhar', form.locator('[data-vault-msg]').inner_text())
        self.assertIsNone(pg.evaluate('App.estado.vault ?? null'))
        for senha in (self.SENHA, 'casa bola gato azul', 'kX9mQ2vRt7Lp', 'x7#Kd!p2Wq9z', 'cavalobateriagrampo'):
            with self.subTest(senha=senha):
                campo.fill(senha)
                self.assertIn(form.locator('.vault-forca').get_attribute('data-nivel'), ('2', '3'))
        self.assertEqual(self.erros, [])

    def test_vault_aceita_letras_sorteadas_e_recusa_nome_com_maiusculas(self):
        srv = self.servir()
        _, pg = self.contexto()
        pg.goto(srv.base)
        pg.evaluate('location.hash = "#/vault"')
        campo = pg.locator('[data-vault-form=criar] input[name=senha]')
        medidor = pg.locator('[data-vault-form=criar] .vault-forca')
        for senha in ('KxVbQzJwPtHm', 'QzJwPtHmKxVbRnL', 'hTgKwPzqRmYd', 'KxVbQzJwPt26'):
            with self.subTest(senha=senha):
                campo.fill(senha)
                self.assertIn(medidor.get_attribute('data-nivel'), ('2', '3'))
        for senha in ('JoaoSilva1990', 'JSilvaNeto1990', 'MariaDaSilva26', 'JoãoDeSá1990', 'JOAOSILVA1990', 'JohnSmith1990', 'Kx1990199026'):
            with self.subTest(senha=senha):
                campo.fill(senha)
                self.assertEqual(medidor.get_attribute('data-nivel'), '1')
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

    def test_tela_de_login_cancela_a_inscricao(self):
        ctx, pg = self.abrir_push()
        self.ajustes_push(pg).click()
        self.esperar(pg, "localStorage.getItem('teste-sub') !== null")
        pg.evaluate("localStorage.setItem('teste-sem-sessao', '1')")
        pg.reload()
        self.esperar(pg, "localStorage.getItem('teste-sub') === null && localStorage.getItem('organizador-push') === null")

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

    def test_habito_botao_de_tamanho_aparece_no_mouse_e_no_toque(self):
        for largura, opc in ((390, {'has_touch': True, 'is_mobile': True}), (1440, {})):
            with self.subTest(largura=largura):
                pg = self.abrir(largura, **opc)
                pg.evaluate("App.habitos.criar({ nome: 'Ler', dias: [0, 1, 2, 3, 4, 5, 6] }); location.hash = '#/habitos'")
                botao = pg.locator('[data-hab-tam]')
                botao.wait_for(state='attached')
                opacidade = lambda: botao.evaluate('b => getComputedStyle(b).opacity')
                self.assertEqual(opacidade(), '0')
                if largura == 390:
                    pg.locator('.hab h2').tap()
                else:
                    pg.locator('.hab h2').hover()
                self.esperar(pg, "getComputedStyle(document.querySelector('[data-hab-tam]')).opacity === '1'")
                self.assertGreaterEqual(min(botao.bounding_box()['width'], botao.bounding_box()['height']), 44)
                botao.click()
                pg.wait_for_selector('.hab.compacto')
                botao.click()
                pg.wait_for_selector('.hab:not(.compacto)')
                self.assertEqual(self.erros, [])

    def test_barra_de_formatacao_acompanha_a_linha(self):
        pg = self.abrir(1440)
        self.nota(pg, 'um').focus()
        pg.keyboard.press('Control+End')
        barra = pg.locator('.ed-barra')
        barra.wait_for()

        def medir():
            pg.wait_for_timeout(100)
            caret = pg.evaluate('() => getSelection().getRangeAt(0).getBoundingClientRect().bottom || getSelection().anchorNode.parentElement.getBoundingClientRect().bottom')
            return barra.bounding_box()['y'] - caret

        self.assertTrue(0 <= medir() <= 20)
        antes = barra.bounding_box()['y']
        for i in range(30):
            pg.keyboard.press('Enter')
            pg.keyboard.type('linha')
        self.assertTrue(0 <= medir() <= 20)
        caixa = barra.bounding_box()
        self.assertLessEqual(caixa['y'] + caixa['height'], 844)
        pg.keyboard.press('Control+Home')
        self.assertTrue(0 <= medir() <= 20)
        self.assertLess(barra.bounding_box()['y'], antes + 40)
        pg.click('.nt-titulo')
        barra.wait_for(state='hidden')
        self.assertEqual(self.erros, [])

    def test_lote_de_notas_habitos_e_quadros_faz_mais_que_apagar(self):
        pg = self.abrir(1440)
        pg.context.grant_permissions(['clipboard-read', 'clipboard-write'])
        pg.evaluate('''() => { App.pastas.criar({ nome: 'Casa' }); App.notas.criar({ titulo: 'um', texto: 'a' }); App.notas.criar({ titulo: 'dois', texto: 'b' }); location.hash = '#/notas'; }''')
        escolher = lambda seletor: (pg.locator(seletor).first.click(button='right'), pg.get_by_role('menuitem', name='Selecionar vários').click(), self.selecionar_tudo(pg))
        barra = lambda: pg.locator('.sel-acoes button').all_inner_texts()
        escolher('.nt-linha')
        self.assertEqual(barra(), ['Mover', 'Fixar', 'Copiar', 'Duplicar', 'Mais', ''])
        pg.click('[data-sel="x:mover"]')
        pg.get_by_role('menuitem', name='Casa').click()
        self.esperar(pg, "App.notas.ativas().every(n => n.pastaId)")
        escolher('.nt-linha')
        pg.click('[data-sel="x:fixar"]')
        self.esperar(pg, "App.notas.ativas().every(n => n.fixada)")
        escolher('.nt-linha')
        pg.click('[data-sel="x:copiar"]')
        self.esperar(pg, "!document.querySelector('.sel-barra')")
        self.assertIn('# um', pg.evaluate('navigator.clipboard.readText()'))
        escolher('.nt-linha')
        pg.click('[data-sel="x:duplicar"]')
        self.esperar(pg, "App.notas.ativas().length === 4")
        pg.evaluate('''() => { App.habitos.criar({ nome: 'Ler', dias: [1] }); App.habitos.criar({ nome: 'Correr', dias: [1] }); location.hash = '#/habitos'; }''')
        escolher('.hab h2')
        self.assertEqual(barra(), ['Marcar hoje', 'Dias da semana', 'Tamanho', 'Duplicar', 'Mais', ''])
        pg.click('[data-sel="x:dias"]')
        for d in (0, 2, 3, 4, 5, 6):
            pg.click(f'dialog[open] [name=dia][value="{d}"]')
        pg.click('dialog[open] [type=submit]')
        self.esperar(pg, "App.habitos.ativos().every(h => h.agenda.at(-1).dias.length === 7)")
        escolher('.hab h2')
        pg.click('[data-sel="x:marcar"]')
        self.esperar(pg, "App.habitos.ativos().every(h => App.habitos.marcado(h.id, App.u.hoje()))")
        escolher('.hab h2')
        pg.click('[data-sel="x:duplicar"]')
        self.esperar(pg, "App.habitos.ativos().length === 4")
        pg.evaluate('''() => { App.quadros.criar({ nome: 'Casa' }); location.hash = '#/quadros'; }''')
        escolher('.qd-linha')
        with pg.expect_download() as arquivo:
            pg.click('[data-sel="x:exportar"]')
        self.assertTrue(arquivo.value.suggested_filename.endswith('.canvas'))
        escolher('.qd-linha')
        pg.click('[data-sel="x:duplicar"]')
        self.esperar(pg, "App.quadros.ativos().length === 2")
        self.assertEqual(self.erros, [])


if __name__ == '__main__':
    unittest.main()
