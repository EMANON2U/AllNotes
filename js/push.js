(function () {
  'use strict';
  const chave = String((App.CONFIG || {}).pushChavePublica || '').trim();
  if (!App.contaAtiva || !/^B[A-Za-z0-9_-]{86}$/.test(chave)) return;
  Object.assign(App.I18N.en, {
    'Avisar com o app fechado': 'Alert me when the app is closed',
    'Vale só neste aparelho. O aviso mostra o título do item, inclusive na tela bloqueada.': 'Applies only to this device. The alert shows the item title, even on the lock screen.',
    'Precisa de internet e pode atrasar alguns minutos. Uma mudança feita sem internet em outro aparelho só conta depois de sincronizar. “Adiar 10 min” só funciona com o app aberto.': 'Needs internet and may arrive a few minutes late. A change made offline on another device only counts after it syncs. “Snooze 10 min” only works with the app open.',
    'Este navegador não recebe avisos com o app fechado. No iPhone e no iPad, adicione o AllNotes à Tela de Início e abra por lá.': 'This browser cannot get alerts when the app is closed. On iPhone and iPad, add AllNotes to the Home Screen and open it from there.',
    'As notificações deste site estão bloqueadas. Libere nas permissões do navegador e tente de novo.': 'Notifications for this site are blocked. Allow them in the browser permissions and try again.',
    'Sem permissão, os avisos continuam desligados.': 'Without permission, alerts stay off.',
    'O serviço de avisos deste navegador não é aceito pelo AllNotes.': 'AllNotes does not accept the alert service this browser uses.',
    'Não foi possível ligar os avisos agora. Tente de novo em instantes.': 'Could not turn alerts on now. Try again in a moment.',
    'Avisos ligados neste aparelho': 'Alerts are on for this device', 'Avisos desligados neste aparelho': 'Alerts are off for this device'
  });

  const T = App.u.T, MARCA = 'organizador-push', PRAZO = 10000;
  const suportado = 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
  let cliente = null, uid = null, secao = null, ocupado = false, erro = '', fila = Promise.resolve();
  let pendente = (/^#lembrete=(.+)$/.exec(location.hash) || [])[1] || '';
  if (pendente) history.replaceState(null, '', location.pathname + location.search);
  try { pendente = decodeURIComponent(pendente); } catch (err) { pendente = ''; }

  const emFila = fn => (fila = fila.then(fn, fn));
  const prazo = (p, n) => Promise.race([p, new Promise(ok => setTimeout(ok, n, null))]);
  const lerMarca = () => { try { return JSON.parse(localStorage.getItem(MARCA)); } catch (err) { return null; } };
  const gravarMarca = m => { try { if (m) localStorage.setItem(MARCA, JSON.stringify(m)); else localStorage.removeItem(MARCA); } catch (err) {} };
  const ligado = () => { const m = lerMarca(); return suportado && !!m && !!uid && m.uid === uid && Notification.permission === 'granted'; };
  const tabela = () => cliente.from('push_inscricoes');
  const inscricao = async () => {
    const reg = suportado ? await navigator.serviceWorker.getRegistration() : null;
    return reg ? reg.pushManager.getSubscription() : null;
  };
  const cancelar = async sub => { if (sub) await sub.unsubscribe().catch(() => {}); };
  const apagarLinha = endpoint => tabela().delete().eq('user_id', uid).eq('endpoint', endpoint);

  const bytesDaChave = () => Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  function mesmaChave(sub) {
    const atual = sub.options && sub.options.applicationServerKey, nossa = bytesDaChave();
    return !atual || String(new Uint8Array(atual)) === String(nossa);
  }
  async function inscrever() {
    const reg = await prazo(navigator.serviceWorker.ready, PRAZO);
    if (!reg) throw new Error('sem service worker');
    const atual = await reg.pushManager.getSubscription();
    if (atual && mesmaChave(atual)) return atual;
    await cancelar(atual);
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytesDaChave() });
  }
  async function gravarLinha(sub) {
    const { endpoint, keys } = sub.toJSON();
    const { error } = await tabela().upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }, { onConflict: 'endpoint' });
    if (error) throw error;
    gravarMarca({ uid, endpoint });
  }

  async function ligar() {
    let sub = await inscrever();
    try {
      await gravarLinha(sub).catch(async err => {
        if (err.code !== '42501') throw err;
        await cancelar(sub);
        sub = await inscrever();
        await gravarLinha(sub);
      });
    } catch (err) {
      await cancelar(sub);
      throw err;
    }
  }
  async function desligar() {
    const m = lerMarca(), sub = await inscricao(), endpoint = sub ? sub.endpoint : m && m.endpoint;
    gravarMarca(null);
    await Promise.all([cancelar(sub), endpoint && cliente ? Promise.resolve(apagarLinha(endpoint)).catch(() => {}) : null]);
  }
  async function conferir() {
    const m = lerMarca();
    if (!m) return cancelar(await inscricao());
    if (m.uid !== uid) { gravarMarca(null); return cancelar(await inscricao()); }
    if (Notification.permission !== 'granted') return desligar();
    const sub = await inscrever();
    if (sub.endpoint !== m.endpoint) await apagarLinha(m.endpoint);
    return gravarLinha(sub);
  }

  function abrirItem(id) {
    const it = App.itens.achar(id);
    if (!it || it.excluidoEm || App.u.oculto(it) || document.querySelector('dialog[open]')) return false;
    App.abrirItem(it);
    return true;
  }
  const abrirPendente = () => { if (pendente && abrirItem(pendente)) pendente = ''; };

  function desenhar() {
    if (!secao || !secao.isConnected) return;
    secao.innerHTML = `<div class="aj-lista"><label class="aj-linha"><span class="aj-linha-txt"><span class="aj-rotulo">${T('Avisar com o app fechado')}</span>
      <span class="aj-dica">${T(suportado ? 'Vale só neste aparelho. O aviso mostra o título do item, inclusive na tela bloqueada.' : 'Este navegador não recebe avisos com o app fechado. No iPhone e no iPad, adicione o AllNotes à Tela de Início e abra por lá.')}</span></span>
      <span class="aj-ctl"><input type="checkbox" class="chave" role="switch" data-push${ligado() ? ' checked' : ''}${suportado && !ocupado ? '' : ' disabled'}></span></label></div>
      ${suportado ? `<p class="aj-grupo-desc">${T('Precisa de internet e pode atrasar alguns minutos. Uma mudança feita sem internet em outro aparelho só conta depois de sincronizar. “Adiar 10 min” só funciona com o app aberto.')}</p>` : ''}
      <p class="aviso" role="alert">${erro ? T(erro) : ''}</p>`;
  }

  async function trocar(on) {
    erro = '';
    ocupado = true;
    const permissao = on ? Notification.requestPermission() : null;
    desenhar();
    try {
      if (on && !cliente) erro = 'Sem conexão. Verifique a internet e tente de novo.';
      else if (on && await permissao !== 'granted') erro = Notification.permission === 'denied' ? 'As notificações deste site estão bloqueadas. Libere nas permissões do navegador e tente de novo.' : 'Sem permissão, os avisos continuam desligados.';
      else {
        await emFila(on ? ligar : desligar);
        App.toast(App.t(on ? 'Avisos ligados neste aparelho' : 'Avisos desligados neste aparelho'));
      }
    } catch (err) {
      console.warn('Falha nos avisos', err.code || err.name);
      erro = err.code === '23514' ? 'O serviço de avisos deste navegador não é aceito pelo AllNotes.'
        : App.u.erroDeRede(err) ? 'Sem conexão. Verifique a internet e tente de novo.' : 'Não foi possível ligar os avisos agora. Tente de novo em instantes.';
    }
    ocupado = false;
    desenhar();
    const c = secao && secao.querySelector('[data-push]');
    if (c && document.activeElement === document.body) c.focus();
  }

  if (suportado) navigator.serviceWorker.addEventListener('message', ev => {
    if (ev.data && ev.data.tipo === 'abrir-lembrete') abrirItem(String(ev.data.id));
  });

  App.push = {
    montarAjustes(el) {
      secao = el;
      erro = '';
      desenhar();
      el.addEventListener('change', ev => { if (ev.target.matches('[data-push]')) trocar(ev.target.checked); });
    },
    iniciar(sb, id) {
      cliente = sb;
      uid = id;
      if (suportado) emFila(conferir).catch(err => console.warn('Falha nos avisos', err.code || err.name)).then(desenhar);
      abrirPendente();
      pendente = '';
    },
    sair: () => (suportado ? prazo(emFila(desligar).catch(() => {}), 4000) : Promise.resolve()),
    soEste: (sb, id) => sb.from('push_inscricoes').delete().eq('user_id', id).neq('endpoint', (lerMarca() || {}).endpoint || ''),
    abrirPendente
  };
})();
