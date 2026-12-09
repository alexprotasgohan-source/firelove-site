/* FireLove 1.8.6 — avisos no celular (notificação do sistema), grátis e sem conta externa.
   - App aberto ou em segundo plano: a página recebe o aviso pelo Supabase Realtime e, se não estiver na tela, mostra a notificação
     do Android/PC/iPhone (Notification API via service worker).
   - App FECHADO: Web Push padrão (VAPID próprio do FireLove; chave pública em FL_CFG.vapid). O banco chama a Edge Function fl-push,
     que cifra e entrega pelo serviço de push do próprio navegador (Chrome/Edge/Firefox/Safari). iPhone: só com o FireLove
     adicionado à Tela de Início (iOS 16.4+). APK: o WebView do Android não tem Web Push nem permissão de notificação neste APK
     (precisa de APK novo) — lá o aviso aparece dentro do app (sino, contador e vibração). */
(function () {
  var A = {}, NAT = !!window.FLNative;
  var UA = navigator.userAgent || '';
  A.ios = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  A.standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var seguro = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  A.temNotif = !NAT && 'Notification' in window && seguro;
  A.temSW = !NAT && 'serviceWorker' in navigator && seguro;
  A.temPush = A.temSW && 'PushManager' in window && !!(window.FL_CFG && FL_CFG.vapid);
  A.apk = NAT;
  A.reg = null;
  A.permissao = function () { return A.temNotif ? Notification.permission : 'indisponivel'; };
  /* o que dá neste aparelho: 'ok' | 'ios-instalar' (iPhone no Safari: precisa adicionar à Tela de Início) | 'apk' | 'nao' */
  A.situacao = function () {
    if (NAT) return 'apk';
    if (A.ios && !A.standalone && !A.temPush) return 'ios-instalar';
    return A.temNotif ? 'ok' : 'nao';
  };
  function chave(b64) {
    var s = b64.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var r = atob(s), o = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o;
  }
  function b64u(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  A.iniciar = function (aoMsg) {
    if (!A.temSW) return Promise.resolve(null);
    try { navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.fl && aoMsg) aoMsg(e.data); }); } catch (e) {}
    return navigator.serviceWorker.register('sw.js').then(function (r) { A.reg = r; return r; }, function () { return null; });
  };
  function pronto() {
    if (!A.temSW) return Promise.resolve(null);
    return Promise.race([navigator.serviceWorker.ready, new Promise(function (res) { setTimeout(function () { res(A.reg); }, 4000); })]);
  }
  A.inscricao = function () {
    if (!A.temPush) return Promise.resolve(null);
    return pronto().then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription() : null; }).catch(function () { return null; });
  };
  A.pushAtivo = false;
  function salvar(sb, s) {
    var j = s.toJSON ? s.toJSON() : {}, k = j.keys || {};
    if (!k.p256dh && s.getKey) { k.p256dh = b64u(s.getKey('p256dh')); k.auth = b64u(s.getKey('auth')); }
    return sb.rpc('fl_push_salvar', { p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth, p_ua: UA.slice(0, 200) }).then(function (r) { A.pushAtivo = !r.error; return !r.error; });
  }
  /* liga (pede a permissão: chamar SÓ a partir de um toque do usuário) -> {perm, push} */
  A.ativar = function (sb) {
    if (!A.temNotif) return Promise.resolve({ perm: 'indisponivel', push: false });
    var pedir = Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
    return Promise.resolve(pedir).then(function (perm) {
      if (perm !== 'granted' || !A.temPush) return { perm: perm, push: false };
      return pronto().then(function (r) {
        if (!r || !r.pushManager) return { perm: perm, push: false };
        return r.pushManager.getSubscription().then(function (s) {
          return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave(FL_CFG.vapid) });
        }).then(function (s) { return salvar(sb, s).then(function (ok) { return { perm: perm, push: ok }; }); });
      }).catch(function (e) { return { perm: perm, push: false, erro: String(e && e.message || e) }; });
    });
  };
  /* ao entrar no app: se já tem permissão, garante que a inscrição está gravada para ESTA conta (troca de conta no mesmo aparelho) */
  A.sincronizar = function (sb, querPush) {
    if (!A.temPush || A.permissao() !== 'granted') { A.pushAtivo = false; return Promise.resolve(false); }
    if (!querPush) return A.desligarPush(sb).then(function () { return false; });
    return A.ativar(sb).then(function (r) { return r.push; });
  };
  A.desligarPush = function (sb) {
    return A.inscricao().then(function (s) {
      A.pushAtivo = false; if (!s) return false;
      return sb.rpc('fl_push_remover', { p_endpoint: s.endpoint }).then(function () { return s.unsubscribe(); }, function () { return s.unsubscribe(); });
    }).catch(function () { return false; });
  };
  /* sair da conta: este aparelho para de receber os avisos desta conta (a permissão continua para a próxima conta) */
  A.sair = function (sb) {
    return A.inscricao().then(function (s) { A.pushAtivo = false; if (s) return sb.rpc('fl_push_remover', { p_endpoint: s.endpoint }); }).catch(function () {});
  };
  /* notificação do sistema feita pela página (app aberto em segundo plano) */
  A.mostrar = function (titulo, texto, tag, id) {
    if (!A.temNotif || Notification.permission !== 'granted') return Promise.resolve(false);
    var op = { body: texto, tag: tag || 'fl', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: { id: id || null } };
    return pronto().then(function (r) {
      if (r && r.showNotification) return r.showNotification(titulo, op).then(function () { return true; });
      var n = new Notification(titulo, op); n.onclick = function () { try { window.focus(); } catch (e) {} if (A.aoAbrir) A.aoAbrir(id); n.close(); }; return true;
    }).catch(function () { return false; });
  };
  A.badge = function (n) { try { if (navigator.setAppBadge) { if (n > 0) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) {} };
  window.FLAvisos = A;
})();
