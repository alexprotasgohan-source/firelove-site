/* FireLove — Painel do administrador (APK Android e web/iPhone). Só contas em fl_admins. */
(function () {
  var sb = FL.init('admin');
  var S = { tab: /^#(inicio|casais|conteudo|denuncias|seguranca|pagamentos|planos|ajustes)$/.test(location.hash) ? location.hash.slice(1) : 'inicio', filtroCasais: 'todos', busca: '', filtroPag: 'abertos', filtroDen: 'aberta', conteudo: 'posts', seg: 'prints', emails: {} };
  var root = document.createElement('div'); root.id = 'root'; document.body.appendChild(root);
  var app = function (h) { root.innerHTML = h; };
  var ABAS = [['inicio', '📊', 'Início'], ['casais', '💞', 'Perfis'], ['conteudo', '📰', 'Conteúdo'], ['denuncias', '⚠️', 'Denúncias'], ['seguranca', '🛡️', 'Segurança'], ['pagamentos', '💰', 'Pagam.'], ['planos', '👑', 'Planos'], ['ajustes', '⚙️', 'Ajustes']];
  window.voltarTela = function () { if (S.tab !== 'inicio' && S.logado) { abrir('inicio'); return true; } return false; };
  var carreg = '<div class="vazio"><span class="spin"></span></div>';
  var falha = function (mn) { return function (e) { if (mn) mn.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; }; };

  /* ================= ACESSO ================= */
  function telaAcesso() {
    S.logado = false; RENDER.tab = null; document.body.classList.remove('comtabs');
    app('<div class="hero"><div class="logo"><img src="icon-admin-192.png" class="logo-img" alt=""><h1>FireLove</h1><p>Painel do administrador</p></div><div class="card"><h3>Entrar</h3><label>E-mail</label><input id="ae" type="email" autocomplete="username"><label>Senha</label><input id="as" type="password" autocomplete="current-password"><button class="b" id="aok">Entrar</button><button class="lnk" id="aes" style="color:var(--c)">Esqueci / criar minha senha</button></div></div>');
    U.$('#aok').onclick = function () {
      carregando(true, 'Entrando...');
      sb.auth.signInWithPassword({ email: U.$('#ae').value.trim(), password: U.$('#as').value }).then(function (r) {
        if (r.error) throw r.error; carregando(false); entrarPainel();
      }).catch(function (x) { carregando(false); aviso(FL.erro(x)); });
    };
    U.$('#as').onkeydown = function (ev) { if (ev.key === 'Enter') U.$('#aok').click(); };
    U.$('#aes').onclick = function () {
      var e = U.$('#ae').value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return aviso('Digite seu e-mail de administrador no campo E-mail.');
      var destino = location.protocol === 'https:' && !/firelove\.local/.test(location.host) ? location.href.split('#')[0].split('?')[0] : FL_CFG.adminUrl;
      sb.auth.resetPasswordForEmail(e, { redirectTo: destino }).then(function (r) {
        if (r.error) return aviso(FL.erro(r.error));
        aviso('Enviamos um link para ' + e + '. Abra o e-mail NESTE aparelho, toque no link e crie sua senha. (Veja também o Spam.)');
      });
    };
  }
  function entrarPainel() {
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session; if (!s) return telaAcesso();
      S.user = s.user; sb._uid = s.user.id;
      return sb.rpc('fl_is_admin').then(function (x) {
        if (x.data !== true) { sb.auth.signOut(); aviso('Esta conta não é de administrador.'); return telaAcesso(); }
        S.logado = true; vigiarPagamentos(); ativarAvisosAparelho(); vigiarSite();
        return sb.from('fl_settings').select('filtro_numeros,filtro_fotos').eq('id', 1).maybeSingle().then(function (c) { FL.setFiltros(c.data); }, function () {}).then(function () { abrir(S.tab); });
      });
    }).catch(function (e) { aviso(FL.erro(e)); telaAcesso(); });
  }
  /* 1.8.7: redesenhar a MESMA aba (↻, alerta de pagamento/revisão/print, toque em notificação) não volta mais ao topo:
     guarda a rolagem e a altura antigas e devolve a posição quando o conteúdo novo chega. */
  var RENDER = { tab: null };
  function guardarRolagem(mn, y, h) {
    if (!y) return;
    mn.style.minHeight = h + 'px'; window.scrollTo(0, y);
    var fim = false, acabar = function () { if (fim) return; fim = true; ob.disconnect(); setTimeout(function () { if (!mn.isConnected) return; mn.style.minHeight = ''; }, 400); };
    var ob = new MutationObserver(function () { if (!U.$('.vazio .spin', mn)) { window.scrollTo(0, Math.min(y, document.documentElement.scrollHeight)); acabar(); } });
    ob.observe(mn, { childList: true }); setTimeout(acabar, 8000);
  }
  function casca(titulo, corpo) {
    var mesma = RENDER.tab === S.tab && U.$('#mn'), y0 = mesma ? window.scrollY : 0, h0 = mesma ? U.$('#mn').offsetHeight : 0;
    RENDER.tab = S.tab;
    document.body.classList.add('comtabs');
    app('<header><h1>' + U.esc(titulo) + '</h1><button id="hr">↻</button></header><main id="mn">' + corpo + '</main><nav class="tabs rolar">' +
      ABAS.map(function (a) { return '<button data-aba="' + a[0] + '" class="' + (S.tab === a[0] ? 'on' : '') + '"><b>' + a[1] + '</b>' + a[2] + '</button>'; }).join('') + '</nav>');
    U.$$('[data-aba]').forEach(function (b) { b.onclick = function () { abrir(b.dataset.aba); }; });
    U.$('#hr').onclick = function () { abrir(S.tab); };
    window.FL_TELA = 'admin-' + S.tab;
    var mn = U.$('#mn'); if (mesma) guardarRolagem(mn, y0, h0); else window.scrollTo(0, 0);
    return mn;
  }
  function abrir(t) { S.tab = t; ({ inicio: abaInicio, casais: abaCasais, conteudo: abaConteudo, denuncias: abaDenuncias, seguranca: abaSeguranca, pagamentos: abaPagamentos, planos: abaPlanos, ajustes: abaAjustes }[t] || abaInicio)(); }
  function chips(lista, atual, attr) { return '<div class="wrap" style="margin-bottom:12px">' + lista.map(function (f) { return '<button class="chip' + (atual === f[0] ? ' on' : '') + '" data-' + attr + '="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>'; }
  /* mapa id -> perfil (+e-mail) */
  function perfis(ids) {
    ids = ids.filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    if (!ids.length) return Promise.resolve({});
    return Promise.all([sb.from('fl_profiles').select('*').in('id', ids), sb.from('fl_accounts').select('id,email').in('id', ids)]).then(function (rs) {
      var mp = {}; (rs[1].data || []).forEach(function (a) { S.emails[a.id] = a.email; });
      (rs[0].data || []).forEach(function (c) { c.email = S.emails[c.id]; mp[c.id] = c; });
      ids.forEach(function (id) { if (!mp[id] && S.emails[id]) mp[id] = { id: id, apelido: '(sem perfil)', email: S.emails[id], fotos: [], desejos: [], procurando: [] }; });
      return mp;
    });
  }
  var nm = function (mp, id) { return id && mp[id] ? U.esc(mp[id].apelido) + FL.estrela(mp[id]) : '<i>conta excluída</i>'; };

  /* ================= INÍCIO ================= */
  /* 1.8.7: a aba é desenhada UMA vez; depois só os números mudam no lugar (a cada 60 s com a aba na tela, ao voltar para o app e no ↻),
     sem trocar os cards, sem piscar e sem mexer na rolagem. */
  var INI = { timer: null, busy: false };
  var INI_BOX = [['casais', 'perfis', 'casais:todos'], ['pendentes', 'aguardando aprovação', 'casais:pendente'], ['premium', 'Premium ativos', 'casais:premium'], ['bloqueados', 'bloqueados', 'casais:bloqueado'],
    ['banidos', 'e-mails banidos', 'seguranca:banidos'], ['sem_cpf', 'sem CPF (pedido no próximo acesso)', 'casais:semcpf'], ['cpfs_banidos', 'CPFs banidos', 'seguranca:cpfs'],
    ['pag_aguardando', 'pagamentos em aberto', 'pagamentos'], ['revisao', 'em revisão', 'conteudo:revisao'], ['denuncias_abertas', 'denúncias abertas', 'denuncias'], ['receita_mes', 'recebido no mês', '', 1], ['receita_total', 'recebido no total', '', 1], ['convite_premios', '🎁 ganhos por convite (R$ 0, fora do faturamento)', ''], ['cupom_pagos', '🏷️ pagos com cupom (valor real)', 'planos'],
    ['posts', 'postagens', 'conteudo:posts'], ['comentarios', 'comentários', 'conteudo:comentarios'], ['lives_agora', 'lives agora', 'conteudo:lives'], ['curtidas', 'curtidas', ''], ['seguidores', 'seguidas', ''], ['mensagens', 'mensagens', '']];
  function iniValor(s, b) { var v = s[b[0]]; return b[3] ? U.money(v || 0) : (v == null ? 0 : v); }
  function iniTexto(el, v) { if (el && el.textContent !== String(v)) el.textContent = v; }
  function buscarInicio() {
    return Promise.all([sb.rpc('fl_stats'), sb.from('fl_settings').select('pix_chave').eq('id', 1).single(), contarSitePend().catch(function () { return 0; }), contarPrints7d().catch(function () { return null; })]).then(function (rs) {
      if (rs[0].error) throw rs[0].error;
      return { s: rs[0].data || {}, c: rs[1].data || {}, site: rs[2], pr: rs[3] };
    });
  }
  /* banners do topo: mudar a altura deles empurraria a tela; a rolagem é compensada pelo card que está no meio da tela */
  function semPular(fn) {
    var y = window.innerHeight / 2, el = document.elementFromPoint(window.innerWidth / 2, y), a = el && el.closest ? el.closest('.card,.banner') : null, t0 = a ? a.getBoundingClientRect().top : 0;
    fn();
    if (a && a.isConnected && window.scrollY > 0) { var d = a.getBoundingClientRect().top - t0; if (Math.abs(d) > 0.5) window.scrollBy(0, d); }
  }
  function iniBanners(mn, D) {
    var html = function (id, h) { var d = U.$('#' + id, mn); if (d && d.dataset.h !== h) { d.dataset.h = h; d.innerHTML = h; } };
    html('iniPix', !D.c.pix_chave ? '<div class="banner e">⚠️ Cadastre sua chave PIX em Ajustes para os perfis poderem pagar.</div>' : '');
    html('sitepend', D.site ? '<div class="banner e" style="cursor:pointer">🌐 ' + D.site + ' comentário(s) do site aguardando aprovação — toque para ver.</div>' : '');
    html('iniRev', D.s.revisao ? '<div class="banner e" style="cursor:pointer">🧒 ' + D.s.revisao + ' item(ns) antigos aguardando revisão — toque para revisar.</div>' : '');
  }
  function iniPrints(mn, k) {
    var d = U.$('#prsplit', mn); if (!d || !k) return;
    iniTexto(U.$('[data-pk="and"]', d), k.and); iniTexto(U.$('[data-pk="sus"]', d), k.sus);
    var u = U.$('#prUnk', d); if (u) { u.hidden = !k.unk; iniTexto(U.$('[data-pk="unk"]', d), k.unk); }
  }
  function iniAtualizar(mn, D) {
    semPular(function () {
      iniBanners(mn, D);
      INI_BOX.forEach(function (b) { iniTexto(U.$('[data-k="' + b[0] + '"]', mn), iniValor(D.s, b)); });
      iniTexto(U.$('[data-k="prints_7d"]', mn), D.s.prints_7d || 0); iniTexto(U.$('[data-k="filtro_7d"]', mn), D.s.filtro_7d || 0);
      iniPrints(mn, D.pr);
    });
  }
  /* silencioso: só números (timer, volta ao app, ↻ na própria aba). Se a aba ainda não está desenhada, desenha. */
  function atualizarInicio() {
    var mn = U.$('#mn'); if (S.tab !== 'inicio' || !mn || !U.$('#iniStat', mn)) return Promise.resolve(false);
    if (INI.busy) return Promise.resolve(false); INI.busy = true;
    return buscarInicio().then(function (D) { if (S.tab === 'inicio' && U.$('#iniStat', mn)) iniAtualizar(mn, D); return true; }).catch(function () { return false; }).then(function (r) { INI.busy = false; return r; });
  }
  function vigiarInicio() {
    if (INI.timer) return;
    INI.timer = setInterval(function () { if (S.logado && S.tab === 'inicio' && !document.hidden && !document.querySelector('.mdl')) atualizarInicio(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && S.logado && S.tab === 'inicio') atualizarInicio(); });
  }
  function abaInicio() {
    if (S.tab === 'inicio' && RENDER.tab === 'inicio' && U.$('#iniStat')) { atualizarInicio().then(function (ok) { if (ok) toast('Números atualizados.'); }); return; }
    var mn = casca('FireLove · Admin', carreg);
    vigiarInicio();
    buscarInicio().then(function (D) {
      var box = function (k, n, t, go) { return '<div class="card"' + (go ? ' data-go="' + go + '" style="cursor:pointer"' : '') + '><b data-k="' + k + '">' + n + '</b><span class="mu sm">' + t + '</span></div>'; };
      mn.innerHTML = '<div id="iniPix"></div><div id="sitepend"></div><div id="iniRev" data-go="conteudo:revisao"></div>' +
        '<div class="stat" id="iniStat">' + INI_BOX.map(function (b) { return box(b[0], iniValor(D.s, b), b[1], b[2]); }).join('') +
        '<div class="card larga prints" data-go="seguranca:prints" style="cursor:pointer" id="prsplit">' +
          '<div class="pr-top"><b data-k="prints_7d">' + (D.s.prints_7d || 0) + '</b><span class="mu sm">tentativas de print (7 dias)</span></div>' +
          '<div class="pr-plats"><div class="plat2 and"><b data-pk="and">' + (D.pr ? D.pr.and : '…') + '</b><span>🛡️ Android<br>bloqueado</span></div>' +
          '<div class="plat2 sus"><b data-pk="sus">' + (D.pr ? D.pr.sus : '…') + '</b><span>⚠️ iPhone/Web<br>suspeita (não confirmado)</span></div>' +
          '<div class="plat2 unk" id="prUnk"' + (D.pr && D.pr.unk ? '' : ' hidden') + '><b data-pk="unk">' + (D.pr ? D.pr.unk : 0) + '</b><span>❔ plataforma<br>desconhecida</span></div></div>' +
          '<div class="mu sm pr-nota">Histórico: desde a 1.8 print e gravação são liberados e o app não registra mais.</div></div>' +
        '<div class="card larga filtro" data-go="seguranca:filtro" style="cursor:pointer"><b data-k="filtro_7d">' + (D.s.filtro_7d || 0) + '</b><span class="mu sm">registros do filtro (7 dias)</span></div>' +
        '</div>' + '<div id="convAdm"></div>' + cardSite() + cardComercial() + cardLinks();
      iniBanners(mn, D);
      ligarLinks(mn); ligarComercial(mn); ligarSite(mn); cardConvites(U.$('#convAdm', mn));
      U.$('#sitepend', mn).onclick = function () { if (!this.innerHTML) return; S.conteudo = 'site'; S.siteF = 'pend'; abrir('conteudo'); };
      U.$$('[data-go]', mn).forEach(function (d) {
        if (!d.dataset.go) return;
        d.onclick = function () { if (d.id === 'iniRev' && !d.innerHTML) return; var p = d.dataset.go.split(':'); if (p[0] === 'casais' && p[1]) S.filtroCasais = p[1]; if (p[0] === 'conteudo' && p[1]) S.conteudo = p[1]; if (p[0] === 'seguranca' && p[1]) S.seg = p[1]; abrir(p[0]); };
      });
    }).catch(falha(mn));
  }

  function contarPrints7d() {
    return sb.from('fl_screen_events').select('plataforma').gt('created_at', new Date(Date.now() - 7 * 864e5).toISOString()).limit(5000).then(function (r) {
      if (r.error) throw r.error; var k = { and: 0, sus: 0, unk: 0 };
      (r.data || []).forEach(function (x) { k[FL.rotuloPlataforma(x.plataforma).cls]++; });
      return k;
    });
  }

  /* ================= GERAR COMERCIAL (base pronta + final com os planos/preços do banco; grava no aparelho) ================= */
  var COM = { blob: null, url: null, name: '', type: '' };
  function cardComercial() {
    return '<div class="card" id="cCom" style="margin-top:12px"><b>🎬 Gerar comercial</b>' +
      '<p class="mu sm" style="margin:6px 0 10px">Vídeo vertical (~1 min) do FireLove (segurança, privacidade, editor, lives) com os <b>planos e valores da aba Planos</b> falados e na tela<span id="comPr"></span>, e os links firelove.com.br/app (iPhone e PC) e firelove.com.br/FireLove.apk (Android). Não mostra QR, chave nem nome do Pix. Grava em tempo real: deixe esta tela aberta até terminar.</p>' +
      '<div id="comPrecos" style="margin:0 0 12px;padding:10px;border:1px solid var(--bd);border-radius:12px"><span class="mu sm">Carregando os planos…</span></div>' +
      (NATIVE ? '<div class="banner i" style="margin-bottom:10px">📱 No app do ADM o Android não deixa salvar nem compartilhar vídeo. Para baixar ou mandar no WhatsApp, gere pelo navegador: toque em <b>🌐 Abrir no navegador</b> e entre com sua conta.</div>' : '') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="s p" id="btnCom">🎬 Gerar comercial</button>' + (NATIVE ? '<button class="s" id="btnComNav">🌐 Abrir no navegador</button>' : '') + '</div>' +
      '<div id="comRun" style="display:none;margin-top:10px"><div style="height:10px;border-radius:6px;background:var(--bd);overflow:hidden"><i id="comBar" style="display:block;height:100%;width:0;background:var(--c);transition:width .3s"></i></div><div class="mu sm" id="comSt" style="margin-top:6px"></div></div>' +
      '<video id="comVid" controls playsinline preload="metadata" style="display:none;width:100%;max-height:70vh;margin-top:10px;border-radius:12px;background:#000"></video>' +
      '<div id="comActs" style="display:none;gap:6px;flex-wrap:wrap;margin-top:10px"><button class="s p" id="btnComDl">⬇️ Baixar vídeo</button><button class="s" id="btnComSh">↗️ Compartilhar</button><button class="s" id="btnComWa">💬 Enviar no WhatsApp</button></div></div>';
  }
  /* O APK do ADM 1.8 (versionCode 4) não traz comercial.js embutido e o atualizador não baixava o arquivo (hash igual ao do índice embutido):
     window.FLComercial ficava vazio. Se faltar, busca o mesmo arquivo publicado no GitHub Pages antes de desistir. */
  var GER_P = null;
  function carregarGerador() {
    if (window.FLComercial) return Promise.resolve(window.FLComercial);
    if (GER_P) return GER_P;
    var urls = [FL_CFG.appUrl + 'comercial.js', 'https://cdn.jsdelivr.net/gh/aleborges103-prog/ManuDesk@main/extras/firelove/web/comercial.js'];
    GER_P = urls.reduce(function (pr, u) {
      return pr.then(function () {
        if (window.FLComercial) return;
        return new Promise(function (ok) { var sc = document.createElement('script'); sc.src = u + '?t=' + Math.floor(Date.now() / 6e4); sc.onload = sc.onerror = function () { ok(); }; document.head.appendChild(sc); });
      });
    }, Promise.resolve()).then(function () { GER_P = null; if (!window.FLComercial) throw new Error('O gerador não carregou (comercial.js). Confira a internet e toque em ↻.'); return window.FLComercial; });
    return GER_P;
  }
  /* valores do comercial = os da aba 👑 Planos (fl_plans, ativos), lidos do servidor na hora de mostrar e de novo na hora de gerar */
  function buscarPlanosCom() {
    return sb.from('fl_plans').select('*').eq('ativo', true).order('ordem').then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function desenharValores(mn, plans) {
    var box = U.$('#comPrecos', mn); if (!box) return;
    box.innerHTML = '<b style="font-size:15px">💲 Valores que vão no vídeo</b>' +
      (plans.length ? plans.map(function (p) { return '<div style="display:flex;justify-content:space-between;gap:8px;margin:6px 0"><span>' + U.esc(p.nome) + '</span><b>' + U.esc(U.money(p.preco)) + '</b></div>'; }).join('')
        : '<div class="mu sm" style="margin:6px 0">Nenhum plano ativo.</div>') +
      '<div class="mu sm" style="margin:4px 0 8px">São os valores da aba 👑 Planos (os mesmos cobrados no app). A voz fala até R$ 9.999,99.</div>' +
      '<button class="s" id="btnComEditar">✏️ Editar valores</button>';
    U.$('#btnComEditar', mn).onclick = function () { abrir('planos'); };
  }
  function ligarComercial(mn) {
    var $ = function (id) { return U.$('#' + id, mn); };
    buscarPlanosCom().then(function (pl) { desenharValores(mn, pl); }).catch(function (e) { var bx = $('comPrecos'); if (bx) bx.innerHTML = '<span class="mu sm">Não carreguei os planos: ' + U.esc(FL.erro(e)) + '</span>'; });
    carregarGerador().catch(function () {});
    function show(msg, f) { var r = $('comRun'); if (!r) return; r.style.display = ''; $('comSt').textContent = msg; if (f != null) $('comBar').style.width = Math.round(clamp01(f) * 100) + '%'; }
    function clamp01(x) { return Math.max(0, Math.min(1, x)); }
    if ($('btnComNav')) $('btnComNav').onclick = function () { abrirUrl(FL_CFG.adminUrl + '#inicio'); };
    if (COM.blob) { var v0 = $('comVid'); v0.src = COM.url; v0.style.display = ''; $('comActs').style.display = 'flex'; }
    $('btnCom').onclick = function () {
      var b = this;
      if (window.FLComercial && !FLComercial.supported()) return aviso('Este aparelho/navegador não grava vídeo. Tente no Chrome (Android/PC) ou no Safari atualizado (iPhone).');
      b.disabled = true; $('comActs').style.display = 'none'; show('Buscando os planos e valores atuais…', 0.02);
      // iPhone/Safari: áudio e vídeo só tocam se forem destravados dentro do toque
      var AC = window.AudioContext || window.webkitAudioContext, ac = null, vid = document.createElement('video');
      try { ac = new AC(); ac.resume(); } catch (e) { ac = null; }
      try { vid.playsInline = true; vid.setAttribute('playsinline', ''); var pp = vid.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) { }
      carregarGerador().then(function () {
        if (!FLComercial.supported()) throw new Error('Este aparelho/navegador não grava vídeo. Tente no Chrome (Android/PC) ou no Safari atualizado (iPhone).');
        return buscarPlanosCom();   // sempre do servidor, na hora (sem cache)
      }).then(function (plans) {
        desenharValores(mn, plans);
        if (!plans.length) throw new Error('Nenhum plano ativo em Planos.');
        var P = FLComercial.normPlans(plans); $('comPr').textContent = ' (' + P.map(function (p) { return p.name + ' ' + FLComercial.money(p.price); }).join(' · ') + ')';
        return FLComercial.generate({ plans: plans, audioContext: ac, video: vid, onProgress: function (m, f) { show(m, f); } });
      }).then(function (r) {
        if (COM.url) URL.revokeObjectURL(COM.url);
        var d = new Date(), z = function (n) { return ('0' + n).slice(-2); }, stamp = d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes());
        COM = { blob: r.blob, url: URL.createObjectURL(r.blob), name: 'comercial-firelove-' + stamp + '.' + r.ext, type: r.type, ext: r.ext };
        window.FL_LAST_COMERCIAL = { blob: r.blob, type: r.type, ext: r.ext, mime: r.mime, duration: r.duration, spoken: r.schedule.spoken, plans: r.schedule.plans, subs: r.schedule.subs, width: r.width, height: r.height };
        var v = $('comVid'); if (v) { v.src = COM.url; v.style.display = ''; $('comActs').style.display = 'flex'; }
        show('Pronto! ' + Math.round(r.duration) + ' s · ' + r.ext.toUpperCase() + ' · ' + (r.blob.size / 1048576).toFixed(1) + ' MB', 1);
      }).catch(function (e) { show('Não deu: ' + FL.erro(e), 0); }).then(function () { b.disabled = false; });
    };
    function nativo() { aviso('No app do ADM o Android não deixa salvar nem compartilhar vídeo. Toque em 🌐 Abrir no navegador, entre com sua conta e gere o comercial lá: no navegador o vídeo pode ser baixado e enviado no WhatsApp.'); }
    function baixar() {
      if (NATIVE) return nativo();
      var a = document.createElement('a'); a.href = COM.url; a.download = COM.name; document.body.appendChild(a); a.click(); a.remove(); toast('Baixando ' + COM.name);
    }
    function arquivo() { try { return new File([COM.blob], COM.name, { type: COM.type }); } catch (e) { return null; } }
    $('btnComDl').onclick = function () { if (NATIVE) return nativo(); if (COM.blob) baixar(); };
    $('btnComSh').onclick = function () {
      if (NATIVE) return nativo(); if (!COM.blob) return;
      var f = arquivo();
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: 'FireLove' }).catch(function () {});
      toast('Este navegador não compartilha arquivos: baixando o vídeo.'); baixar();
    };
    $('btnComWa').onclick = function () {
      if (NATIVE) return nativo(); if (!COM.blob) return;
      var f = arquivo();
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: 'FireLove', text: MSG_DIV }).catch(function () {});
      baixar(); setTimeout(function () { aviso('O vídeo foi baixado. Agora vamos abrir o WhatsApp com a mensagem: anexe o vídeo baixado (📎 › Galeria/Arquivos).').then(function () { abrirUrl('https://wa.me/?text=' + encodeURIComponent(MSG_DIV)); }); }, 600);
    };
  }

  /* ================= 1.9.4: PROMOÇÃO DE CONVITES =================
     Conta só convidado APROVADO (não banido, não mesma pessoa/CPF, não mesmo aparelho). Ciclo: cada meta cumprida = 1 prêmio e a
     contagem recomeça. Prêmio fica em fl_convite_premios (R$ 0, origem convite): nunca entra em fl_payments/faturamento. */
  var CV_ST = { contou: '✅ contou', aguardando: '⏳ aguardando aprovação', bloqueado: '⛔ não conta (bloqueado/banido)', aparelho: '📵 não conta (mesmo aparelho)' };
  function cardConvites(box) {
    if (!box) return;
    sb.rpc('fl_adm_convites').then(function (r) {
      if (r.error || !box.isConnected) return;
      var D = r.data, c = D.cfg || {};
      box.innerHTML = '<div class="card conv-adm" style="margin-top:12px"><b>🎁 Promoção de convites</b>' +
        '<label style="display:flex;gap:6px;margin-top:8px;color:var(--tx)"><input type="checkbox" id="cvon"' + (c.on ? ' checked' : '') + '>Promoção ligada</label>' +
        '<div class="row"><div><label>Convites para ganhar</label><input id="cvmeta" type="number" min="1" max="100" value="' + c.meta + '"></div><div><label>Meses de Premium</label><input id="cvmes" type="number" min="1" max="24" value="' + c.meses + '"></div></div>' +
        '<div class="wrap" style="margin-top:8px"><button class="chip' + (c.auto ? ' on' : '') + '" data-cvm="1">⚡ Liberar automático</button><button class="chip' + (c.auto ? '' : ' on') + '" data-cvm="0">✋ Eu libero</button></div>' +
        '<button class="s p" id="cvsv" style="margin-top:8px">Salvar promoção</button>' +
        '<p class="mu sm">Conta só quando o convidado é aprovado. Cada meta cumprida dá um prêmio e a contagem recomeça. Prêmios saem com R$ 0 e não entram no faturamento. 🎁 Ganhos por convite: <b id="cvgan">' + D.ganhos + '</b></p>' +
        (D.pendentes.length ? '<div class="banner w" style="margin-top:8px"><b>Aguardando você liberar</b>' + D.pendentes.map(function (p) {
          return '<div class="between cv-it"><span>' + U.esc(p.apelido) + ' conseguiu ' + p.qtd + (p.qtd > 1 ? ' convites' : ' convite') + ' (' + p.meses + (p.meses > 1 ? ' meses' : ' mês') + ' de Premium)</span><span class="row" style="flex:0 0 auto"><button class="s p" data-cvl="' + p.id + '">Liberar</button><button class="s r" data-cvr="' + p.id + '">Recusar</button></span></div>';
        }).join('') + '</div>' : '') +
        '<div style="margin-top:8px"><b class="sm">Quem mais convidou</b>' + (D.top.length ? D.top.map(function (t, i) {
          return '<details class="cv-it"><summary><b>' + (i + 1) + '. ' + U.esc(t.apelido) + '</b> · ' + t.validos + ' contaram de ' + t.total + (t.premios ? ' · 🎁 ' + t.premios + (t.premios > 1 ? ' prêmios' : ' prêmio') : '') + '</summary><div class="cv-sub">' +
            t.convidados.map(function (x) { return '<span>@' + U.esc(x.apelido) + ' — ' + (CV_ST[x.st] || x.st) + '</span>'; }).join('') + '</div></details>';
        }).join('') : '<div class="mu sm">Ninguém entrou por convite ainda.</div>') + '</div></div>';
      var auto = !!c.auto;
      U.$$('[data-cvm]', box).forEach(function (b) { b.onclick = function () { auto = b.dataset.cvm === '1'; U.$$('[data-cvm]', box).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      U.$('#cvsv', box).onclick = function () {
        var m = parseInt(U.$('#cvmeta', box).value, 10), ms = parseInt(U.$('#cvmes', box).value, 10);
        if (!(m >= 1 && m <= 100) || !(ms >= 1 && ms <= 24)) return aviso('Convites: 1 a 100. Meses: 1 a 24.');
        sb.rpc('fl_adm_convite_cfg', { p_on: U.$('#cvon', box).checked, p_meta: m, p_meses: ms, p_auto: auto }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Promoção salva.'); cardConvites(box); });
      };
      var decidir = function (id, lib) { sb.rpc('fl_adm_convite_decidir', { p_id: id, p_liberar: lib }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast(lib ? 'Premium liberado e perfil avisado.' : 'Prêmio recusado.'); cardConvites(box); }); };
      U.$$('[data-cvl]', box).forEach(function (b) { b.onclick = function () { decidir(b.dataset.cvl, true); }; });
      U.$$('[data-cvr]', box).forEach(function (b) { b.onclick = function () { dlg('Recusar este prêmio? Os convites desta meta não contam de novo.', 'Recusar', true).then(function (ok) { if (ok) decidir(b.dataset.cvr, false); }); }; });
    });
  }

  /* ================= 1.9.4: CUPONS DE DESCONTO (aba Planos) ================= */
  function cardCupons(box) {
    if (!box) return;
    sb.rpc('fl_adm_cupons').then(function (r) {
      if (r.error || !box.isConnected) return;
      var l = r.data || [];
      box.innerHTML = '<div class="card" style="margin-top:12px"><b>🏷️ Cupons</b>' +
        '<div class="row" style="margin-top:8px"><div><label>Código</label><input id="cuc" placeholder="NATAL" style="text-transform:uppercase"></div><div style="flex:0 0 90px"><label>Tipo</label><select id="cut"><option value="pct">%</option><option value="valor">R$</option></select></div><div style="flex:0 0 100px"><label>Desconto</label><input id="cuv" inputmode="decimal" placeholder="10"></div></div>' +
        '<div class="row"><div><label>Máx. usos (opcional)</label><input id="cum" type="number" min="1"></div><div><label>Válido até (opcional)</label><input id="cud" type="date"></div></div>' +
        '<button class="s p" id="cuok" style="margin-top:8px">➕ Criar cupom</button>' +
        (l.length ? l.map(function (c) {
          return '<div class="between cv-it" data-cu="' + c.id + '"><div><b>' + U.esc(c.codigo) + '</b> · ' + (c.tipo === 'pct' ? Number(c.valor) + '%' : U.money(c.valor)) + (c.ativo ? '' : ' <span class="tag g">desligado</span>') +
            '<div class="mu sm">' + c.usos + ' uso(s) pago(s)' + (c.max_usos ? ' de ' + c.max_usos : '') + (c.desconto_total > 0 ? ' · ' + U.money(c.desconto_total) + ' de desconto' : '') + (c.validade ? ' · até ' + c.validade.split('-').reverse().join('/') : '') + '</div></div>' +
            '<span class="row" style="flex:0 0 auto"><button class="s" data-cua>' + (c.ativo ? 'Desligar' : 'Ligar') + '</button><button class="s r" data-cux>Apagar</button></span></div>';
        }).join('') : '<p class="mu sm">Nenhum cupom ainda.</p>') + '<p class="mu sm">O preço nunca fica abaixo de R$ 0 (cupom de 100% libera o Premium na hora). Um cupom por compra. O faturamento conta o valor realmente pago.</p></div>';
      U.$('#cuok', box).onclick = function () {
        var d = { codigo: U.$('#cuc', box).value.trim().toUpperCase(), tipo: U.$('#cut', box).value, valor: precoBR(U.$('#cuv', box).value), max_usos: parseInt(U.$('#cum', box).value, 10) || null, validade: U.$('#cud', box).value || null, ativo: true };
        if (!/^[A-Z0-9_-]{3,20}$/.test(d.codigo)) return aviso('Código: 3 a 20 letras/números, sem espaço.');
        if (!(d.valor > 0) || (d.tipo === 'pct' && d.valor > 100)) return aviso('Desconto inválido (% até 100).');
        sb.from('fl_cupons').insert(d).then(function (x) { if (x.error) return aviso(/duplicate|unique/i.test(x.error.message) ? 'Já existe um cupom com esse código.' : FL.erro(x.error)); toast('Cupom criado.'); cardCupons(box); });
      };
      U.$$('[data-cu]', box).forEach(function (el) {
        var c = l.filter(function (x) { return x.id === el.dataset.cu; })[0];
        U.$('[data-cua]', el).onclick = function () { sb.from('fl_cupons').update({ ativo: !c.ativo }).eq('id', c.id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); cardCupons(box); }); };
        U.$('[data-cux]', el).onclick = function () { dlg('Apagar o cupom ' + c.codigo + '? Pedidos antigos continuam com o cupom anotado.', 'Apagar', true).then(function (ok) { if (ok) sb.from('fl_cupons').delete().eq('id', c.id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); cardCupons(box); }); }); };
      });
    });
  }

  /* ================= SITE DO FIRELOVE (Página pública) ================= */
  var SITE_URL = 'https://firelove.com.br';   /* link do site (domínio do dono): trocar só aqui */
  var MSG_SITE = 'Conheça o FireLove 🔥 a rede social liberal para casais e solteiros +18. Veja como funciona e deixe seu comentário: ' + SITE_URL;
  function cardSite() {
    return '<div class="card" style="margin-top:12px"><b>🌐 Site do FireLove</b><div class="mu sm" style="word-break:break-all;margin-top:4px">' + U.esc(SITE_URL) + '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="s" id="stcp">📋 Copiar link</button><button class="s" id="stsh">↗️ Compartilhar</button>' +
      '<button class="s p" id="stwa">💬 Enviar no WhatsApp</button><button class="s" id="stab">🔗 Abrir</button><button class="s" id="stcm">💬 Comentários do site</button></div></div>';
  }
  function ligarSite(mn) {
    U.$('#stcp', mn).onclick = function () { copiar(SITE_URL, 'Link copiado!'); };
    U.$('#stwa', mn).onclick = function () { abrirUrl('https://wa.me/?text=' + encodeURIComponent(MSG_SITE)); };
    U.$('#stab', mn).onclick = function () { abrirUrl(SITE_URL); };
    U.$('#stsh', mn).onclick = function () {
      if (navigator.share) navigator.share({ title: 'FireLove', text: MSG_SITE }).catch(function () {});
      else copiar(MSG_SITE, 'Seu navegador não compartilha direto: mensagem copiada.');
    };
    U.$('#stcm', mn).onclick = function () { S.conteudo = 'site'; abrir('conteudo'); };
  }
  function contarSitePend() {
    return sb.from('fl_site_comentarios').select('id', { count: 'exact', head: true }).eq('aprovado', false).then(function (r) { if (r.error) throw r.error; return r.count || 0; });
  }
  /* comentários do site: lista com Aprovar / Ocultar / Apagar */
  function abaSite(el) {
    var f = S.siteF || 'pend';
    el.innerHTML = chips([['pend', '⏳ Aguardando'], ['ok', '✅ Aprovados'], ['todos', 'Todos']], f, 'sf') + '<div id="slst">' + carreg + '</div>';
    U.$$('[data-sf]', el).forEach(function (b) { b.onclick = function () { S.siteF = b.dataset.sf; abaSite(el); }; });
    var box = U.$('#slst', el);
    var q = sb.from('fl_site_comentarios').select('id,nome,texto,created_at,aprovado,aprovado_em').order('created_at', { ascending: false }).limit(200);
    if (f === 'pend') q = q.eq('aprovado', false); else if (f === 'ok') q = q.eq('aprovado', true);
    q.then(function (r) {
      if (r.error) throw r.error; var l = r.data || [];
      box.innerHTML = '<div class="banner i">Comentários enviados na página pública do FireLove (' + U.esc(SITE_URL) + '). Só aparecem no site depois de ✅ Aprovar. Links, e-mails e telefones já são recusados no envio.</div>' +
        (l.length ? l.map(function (c) {
          return '<div class="card"><div class="between"><b>' + U.esc(c.nome) + '</b><span class="mu sm">' + U.dataHora(c.created_at) + '</span></div>' +
            '<p class="ptx" style="white-space:pre-wrap">' + U.esc(c.texto) + '</p>' +
            '<div class="between"><span class="mu sm">' + (c.aprovado ? '✅ No site desde ' + U.dataHora(c.aprovado_em) : '⏳ Aguardando aprovação') + '</span><div class="row" style="flex:0 0 auto">' +
            (c.aprovado ? '<button class="s" data-sa="0" data-id="' + c.id + '">🙈 Ocultar</button>' : '<button class="s p" data-sa="1" data-id="' + c.id + '">✅ Aprovar</button>') +
            '<button class="s r" data-sd="' + c.id + '">🗑️ Apagar</button></div></div></div>';
        }).join('') : '<div class="vazio">' + (f === 'pend' ? 'Nenhum comentário aguardando.' : 'Nenhum comentário.') + '</div>');
      U.$$('[data-sa]', box).forEach(function (b) { b.onclick = function () {
        b.disabled = true;
        sb.from('fl_site_comentarios').update({ aprovado: b.dataset.sa === '1' }).eq('id', b.dataset.id).then(function (x) { if (x.error) { b.disabled = false; return aviso(FL.erro(x.error)); } toast(b.dataset.sa === '1' ? 'Aprovado: já aparece no site.' : 'Ocultado do site.'); abaConteudo(); });
      }; });
      U.$$('[data-sd]', box).forEach(function (b) { b.onclick = function () {
        dlg('Apagar este comentário do site para sempre?', 'Apagar', true).then(function (ok) { if (!ok) return;
          sb.from('fl_site_comentarios').delete().eq('id', b.dataset.sd).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Comentário apagado.'); abaConteudo(); }); });
      }; });
    }).catch(falha(box));
  }
  /* aviso com o painel aberto: confere a cada 60 s se chegou comentário novo no site */
  var sitePendAnt = null, siteTimer = null;
  function vigiarSite() {
    if (siteTimer) return;
    var f = function () { if (!S.logado) return; contarSitePend().then(function (n) {
      if (sitePendAnt !== null && n > sitePendAnt) toast('🌐 Novo comentário no site aguardando aprovação (' + n + ').');
      sitePendAnt = n; var c = U.$('[data-c="site"]'); if (c) c.innerHTML = '🌐 Site' + (n ? ' (' + n + ')' : '');
    }).catch(function () {}); };
    f(); siteTimer = setInterval(f, 60000);
  }

  /* ================= LINKS PARA DIVULGAR ================= */
  var LINKS = [
    ['and', '🤖 App para Android (baixar APK)', 'https://is.gd/fireloveapk'],
    ['ios', '🍎 App para iPhone e PC (abrir no navegador)', 'https://is.gd/fireloveapp'],
    ['aand', '🛠️ Painel ADM Android (APK)', 'https://is.gd/fireloveadmapk'],
    ['aios', '🛠️ Painel ADM iPhone e PC', 'https://is.gd/fireloveadm']
  ];
  var MSG_DIV = 'Conheça o FireLove 🔥😈 a rede social liberal para casais e solteiros +18.\n\n🤖 Android: https://is.gd/fireloveapk\n🍎 iPhone e PC: https://is.gd/fireloveapp\n\nNo iPhone, abra no Safari e toque em Compartilhar → Adicionar à Tela de Início.';
  function abrirUrl(u) { if (NATIVE && FLNative.abrir) FLNative.abrir(u); else window.open(u, '_blank'); }
  function cardLinks() {
    var h = '<div class="card" style="margin-top:12px"><b>📲 Links do app para enviar e baixar</b>';
    LINKS.forEach(function (l, i) {
      if (i === 2) h += '<div class="mu sm" style="margin-top:10px">Só para você (administrador):</div>';
      h += '<div style="margin-top:8px"><div class="sm">' + l[1] + '</div><div class="mu sm" style="word-break:break-all">' + l[2] + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><button class="s" data-lk="cp" data-u="' + l[2] + '">Copiar</button>' +
        '<button class="s" data-lk="ab" data-u="' + l[2] + '">' + (l[0].indexOf('and') >= 0 ? 'Baixar' : 'Abrir') + '</button></div></div>';
    });
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><button class="s p" id="lkwa">💬 Enviar no WhatsApp</button><button class="s" id="lksh">↗️ Compartilhar</button><button class="s" id="lkcp">📋 Copiar mensagem</button></div></div>';
    return h;
  }
  function ligarLinks(mn) {
    U.$$('[data-lk]', mn).forEach(function (b) { b.onclick = function () { if (b.dataset.lk === 'cp') copiar(b.dataset.u, 'Link copiado!'); else abrirUrl(b.dataset.u); }; });
    U.$('#lkwa', mn).onclick = function () { abrirUrl('https://wa.me/?text=' + encodeURIComponent(MSG_DIV)); };
    U.$('#lkcp', mn).onclick = function () { copiar(MSG_DIV, 'Mensagem copiada!'); };
    U.$('#lksh', mn).onclick = function () {
      if (navigator.share) navigator.share({ title: 'FireLove', text: MSG_DIV }).catch(function () {});
      else abrirUrl('https://wa.me/?text=' + encodeURIComponent(MSG_DIV));
    };
  }

  /* ================= PERFIS (casais e solteiros; a aba continua com id 'casais') ================= */
  var FILT = [['todos', 'Todos'], ['pendente', 'Pendentes'], ['aprovado', 'Aprovados'], ['bloqueado', 'Bloqueados'], ['premium', 'Premium'], ['semcpf', 'Sem CPF']];
  function abaCasais() {
    var mn = casca('Perfis', '<div class="card"><div class="row"><input id="bq" placeholder="Buscar nome, e-mail, cidade ou CPF" value="' + U.esc(S.busca) + '"><button class="s p" id="bn" style="flex:0 0 auto">➕ Adicionar</button></div><div style="margin-top:10px">' +
      chips(FILT, S.filtroCasais, 'f') + '</div><div style="margin-top:8px" id="ftp">' + chips(FL.GRUPOS.map(function (g) { return [g[0] || 'todos', g[0] ? g[1] : 'Todos os tipos']; }), S.filtroTipo || 'todos', 'tp') + '</div></div><div id="lst">' + carreg + '</div>');
    U.$$('[data-f]', mn).forEach(function (b) { b.onclick = function () { S.filtroCasais = b.dataset.f; abaCasais(); }; });
    U.$$('[data-tp]', mn).forEach(function (b) { b.onclick = function () { S.filtroTipo = b.dataset.tp === 'todos' ? '' : b.dataset.tp; abaCasais(); }; });
    var t; U.$('#bq').oninput = function () { clearTimeout(t); t = setTimeout(function () { S.busca = U.$('#bq').value.trim(); listar(); }, 350); };
    U.$('#bn').onclick = adicionarCasal;
    listar();
  }
  function listar() {
    var tk = S.lstTk = (S.lstTk || 0) + 1;   /* 1.7: só a busca/filtro mais recente desenha (a lista "Todos" lenta sobrescrevia o filtro) */
    var q = sb.from('fl_profiles').select('*').order('created_at', { ascending: false }).limit(300);
    if (S.filtroCasais === 'premium') q = q.gt('premium_until', new Date().toISOString());
    else if (S.filtroCasais !== 'todos') q = q.eq('status', S.filtroCasais);
    var b = S.busca.replace(/[%_,()]/g, '');
    var dig = b.replace(/\D/g, ''), soCpf = dig.length === 11 && /^[\d.\-\s]+$/.test(b);
    var porEmail = b ? sb.from('fl_accounts').select('id').ilike('email', '%' + b + '%').limit(50) : Promise.resolve({ data: [] });
    var porCpf = dig.length >= 6 && /^[\d.\-\s]+$/.test(b) ? sb.from('fl_cpf').select('user_id').like('cpf', '%' + dig + '%').limit(50) : Promise.resolve({ data: [] });
    var semCpf = S.filtroCasais === 'semcpf' ? sb.from('fl_cpf').select('user_id').limit(5000).then(function (r) { S.comCpf = (r.data || []).map(function (x) { return x.user_id; }); }) : Promise.resolve();
    semCpf.then(function () {
      if (S.filtroCasais === 'semcpf') q = sb.from('fl_profiles').select('*').order('created_at', { ascending: false }).limit(300).not('id', 'in', '(' + (S.comCpf || []).concat(['00000000-0000-0000-0000-000000000000']).join(',') + ')');
      q = FL.filtrarTipo(q, S.filtroTipo);   /* 1.6: filtro por tipo de perfil */
      return Promise.all([porEmail, porCpf]);
    }).then(function (rr) {
      var re = rr[0], ids = (re.data || []).map(function (x) { return x.id; }).concat((rr[1].data || []).map(function (x) { return x.user_id; }));
      if (soCpf) { q = q.in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']); return q; }
      if (b) q = q.or('apelido.ilike.%' + b + '%,nome1.ilike.%' + b + '%,nome2.ilike.%' + b + '%,cidade.ilike.%' + b + '%' + (ids.length ? ',id.in.(' + ids.join(',') + ')' : ''));
      return q;
    }).then(function (r) {
      if (r.error) throw r.error;
      var l = r.data || [];
      return Promise.all([perfis(l.map(function (c) { return c.id; })), l.length ? sb.from('fl_cpf').select('user_id,cpf,nascimento').in('user_id', l.map(function (c) { return c.id; })) : { data: [] }]).then(function (rs2) {
        var cp = {}; ((rs2[1] || {}).data || []).forEach(function (x) { cp[x.user_id] = x; });
        l.forEach(function (c) { c.email = S.emails[c.id]; c.cpf = cp[c.id] || null; });
        var el = U.$('#lst'); if (!el || tk !== S.lstTk) return;
        el.innerHTML = l.length ? '<div class="lista2">' + l.map(cardCasal).join('') + '</div>' : '<div class="vazio">Nenhum perfil.</div>';
        FL.preencher(el);
        U.$$('[data-ac]', el).forEach(function (bt) { bt.onclick = function () { acao(bt.dataset.ac, l.filter(function (c) { return c.id === bt.dataset.id; })[0]); }; });
      });
    }).catch(falha(U.$('#lst')));
  }
  function tagStatus(c) { return { pendente: '<span class="tag w">Pendente</span>', aprovado: '<span class="tag ok">Aprovado</span>', bloqueado: '<span class="tag e">Bloqueado</span>' }[c.status] || ''; }
  function cardCasal(c) {
    var b = function (ac, txt, cl) { return '<button class="s ' + (cl || '') + '" data-ac="' + ac + '" data-id="' + c.id + '">' + txt + '</button>'; };
    return '<div class="card"><div class="row" style="align-items:flex-start">' + (c.fotos[0] ? '<img class="av" data-foto="' + U.esc(c.fotos[0]) + '" style="flex:0 0 52px">' : '<div class="av semfoto" style="flex:0 0 52px"></div>') +
      '<div style="flex:1;min-width:0"><div class="between"><b>' + U.esc(c.apelido) + FL.estrela(c) + '</b>' + tagStatus(c) + '</div><div class="sm tipo-adm" data-tipo="' + U.esc(c.tipo || 'casal_mf') + '">' + FL.tipoInfo(c.tipo).ic + ' ' + U.esc(FL.tipoInfo(c.tipo).nome) + (c.tipo_ok ? '' : ' <span class="mu">(não confirmado)</span>') + '</div><div class="mu sm">' + FL.pessoas(c) + ' · ' + U.esc(c.cidade) + '/' + U.esc(c.uf) + '</div>' +
      '<div class="mu sm">' + U.esc(c.email || '') + ' · desde ' + U.data(c.created_at) + (c.criado_por_admin ? ' · adicionado pelo admin' : '') + '</div>' +
      '<div class="mu sm">🪪 CPF: ' + (c.cpf ? '<span class="cpf-m" id="cpf_' + c.id + '">' + FL.mascararCPF(c.cpf.cpf) + '</span> <button class="lnk" data-ac="cpfver" data-id="' + c.id + '" style="padding:0 4px">👁️ mostrar</button>' : '<b style="color:#b35c00">não informado</b> (pedido no próximo acesso)') + '</div>' +
      (c.premium_until && new Date(c.premium_until) > new Date() ? '<span class="tag ouro">★ Premium até ' + U.data(c.premium_until) + (c.status !== 'aprovado' ? ' (vale após aprovar)' : '') + '</span>' : '<span class="tag g">Free</span>') + '</div></div>' +
      '<div class="wrap" style="margin-top:10px">' + b('ver', '👁️ Ver') + (c.status !== 'aprovado' ? b('aprovar', '✓ Aprovar', 'g') : '') + (c.status !== 'bloqueado' ? b('bloquear', '🚫 Bloquear', 'r') : b('desbloquear', '↩️ Desbloquear')) +
      b('msg', '✉️ Enviar mensagem') + b('banir', '⛔ Banir', 'r') + b('premium', '★ Premium') + b('senha', '🔑 Senha') + b('excluir', '🗑️ Excluir', 'r') + '</div></div>';
  }
  function upd(c, d, msg) {
    return sb.from('fl_profiles').update(d).eq('id', c.id).then(function (r) { if (r.error) throw r.error; toast(msg); listar(); }).catch(function (e) { aviso(FL.erro(e)); });
  }
  function banir(c, depois) {
    perguntar('⛔ Banir ' + (c.apelido || c.email), [{ id: 'm', rotulo: 'Motivo (fica registrado)', valor: 'Violação dos termos' }], 'Banir para sempre').then(function (v) {
      if (!v) return;
      sb.rpc('fl_admin_ban', { p_user: c.id, p_motivo: v.m || null }).then(function (r) {
        if (r.error) return aviso(FL.erro(r.error));
        toast('Banido. O e-mail ' + (c.email || '') + ' nunca mais entra nem se cadastra.'); (depois || listar)();
      });
    });
  }
  function acao(ac, c) {
    if (ac === 'msg') return enviarMensagem(c);
    if (!c) return;
    if (ac === 'ver') return verCasal(c);
    if (ac === 'aprovar') return upd(c, { status: 'aprovado' }, 'Perfil aprovado.');
    if (ac === 'desbloquear') return upd(c, { status: 'aprovado' }, 'Perfil desbloqueado.');
    if (ac === 'cpfver') {
      var sp = U.$('#cpf_' + c.id); if (!sp || !c.cpf) return;
      var bv = U.$('[data-ac="cpfver"][data-id="' + c.id + '"]');
      if (sp.dataset.aberto === '1') { sp.textContent = FL.mascararCPF(c.cpf.cpf); sp.dataset.aberto = ''; if (bv) bv.textContent = '👁️ mostrar'; return; }
      sp.textContent = FL.formatarCPF(c.cpf.cpf) + ' · nasc. ' + c.cpf.nascimento.split('-').reverse().join('/'); sp.dataset.aberto = '1'; if (bv) bv.textContent = '🙈 ocultar'; return;
    }
    if (ac === 'bloquear') return dlg('Bloquear ' + c.apelido + '? O perfil não consegue mais usar o app (o e-mail NÃO é banido; para isso use Banir).', 'Bloquear', true).then(function (ok) { if (ok) upd(c, { status: 'bloqueado' }, 'Perfil bloqueado.'); });
    if (ac === 'banir') return banir(c);
    if (ac === 'premium') return premium(c);
    if (ac === 'senha') return perguntar('Nova senha para ' + c.apelido, [{ id: 's', rotulo: 'Nova senha (mínimo 6)', tipo: 'text' }], 'Trocar senha').then(function (r) {
      if (!r) return;
      sb.rpc('fl_admin_set_password', { p_user: c.id, p_senha: r.s }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); aviso('Senha trocada. Passe a nova senha para a pessoa/casal pessoalmente.'); });
    });
    if (ac === 'excluir') return dlg('Excluir ' + c.apelido + ' (' + (c.email || '') + ')?\n\nApaga perfil, fotos, vídeos, postagens, curtidas e conversas. Não dá para desfazer. (Excluir NÃO bane o e-mail.)', 'Excluir', true).then(function (ok) {
      if (!ok) return;
      carregando(true, 'Excluindo...');
      FL.apagarPastas(c.id).then(function () { return sb.rpc('fl_admin_delete_user', { p_id: c.id }); }).then(function (r) {
        carregando(false); if (r.error) throw r.error; toast('Perfil excluído.'); listar();
      }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
    });
  }
  function premium(c) {
    var m = modal('<p class="mu">' + (c.premium_until && new Date(c.premium_until) > new Date() ? 'Premium atual até <b>' + U.dataHora(c.premium_until) + '</b>.' : 'Sem Premium ativo.') + '</p>' +
      '<label>Dar dias de Premium (soma ao que falta)</label><div class="row"><input id="pd" type="number" min="1" value="30"><button class="s p" id="pda" style="flex:0 0 auto">Dar dias</button></div>' +
      '<label>Ou definir a data de fim</label><div class="row"><input id="pdt" type="date"><button class="s p" id="pdd" style="flex:0 0 auto">Definir</button></div>' +
      '<button class="b b3" id="prt">Retirar Premium</button>', { titulo: '★ Premium · ' + c.apelido });
    var set = function (ate, msg) { sb.rpc('fl_admin_set_premium', { p_user: c.id, p_until: ate }).then(function (r) { if (r.error) return aviso(FL.erro(r.error)); m.fechar(); toast(msg); listar(); }); };
    U.$('#pda', m.el).onclick = function () { var d = parseInt(U.$('#pd', m.el).value, 10); if (!(d > 0)) return toast('Digite os dias.'); set(FL.estender(c.premium_until, d).toISOString(), d + ' dias de Premium dados.'); };
    U.$('#pdd', m.el).onclick = function () { var v = U.$('#pdt', m.el).value; if (!v) return toast('Escolha a data.'); set(new Date(v + 'T23:59:59').toISOString(), 'Premium definido até ' + v.split('-').reverse().join('/') + '.'); };
    U.$('#prt', m.el).onclick = function () { dlg('Retirar o Premium de ' + c.apelido + '?', 'Retirar', true).then(function (ok) { if (ok) set(null, 'Premium retirado.'); }); };
  }
  /* 1.8.5: post com várias mídias -> o ADM vê TODOS os itens de uma vez (numerados), para moderar cada um */
  function midiaHTML(p) {
    var ms = FL.midiasDe(p);
    if (ms.length > 1) return '<div class="adm-ms"><div class="mu sm">🖼️ ' + ms.length + ' fotos/vídeos nesta postagem (carrossel):</div>' + ms.map(function (x, k) { return '<div class="adm-mi"><span class="nk">' + (k + 1) + '/' + ms.length + '</span>' + (x.t === 'video' ? '<video data-video="' + U.esc(x.p) + '" controls playsinline preload="metadata"></video>' : '<img data-foto="' + U.esc(x.p) + '" data-ver="' + U.esc(x.p) + '">') + '</div>'; }).join('') + '</div>';
    return midia1(p);
  }
  function arquivosPost(p) { return [p.midia, p.thumb].concat(FL.midiasDe(p).map(function (x) { return x.p; })); }
  function midia1(p) { return !p.midia ? '' : p.tipo === 'video' ? '<video data-video="' + U.esc(p.midia) + '" controls playsinline preload="metadata" class="pmid"></video>' : '<img class="pmid" data-foto="' + U.esc(p.midia) + '" data-ver="' + U.esc(p.midia) + '">'; }
  function verCasal(c) {
    var m = modal(carreg, { titulo: c.apelido });
    Promise.all([sb.from('fl_posts').select('*').eq('user_id', c.id).order('created_at', { ascending: false }).limit(50), sb.rpc('fl_follow_info', { p_user: c.id })]).then(function (rs) {
      var ps = rs[0].data || [], fi = rs[1].data || {};
      U.$('.mdl-b', m.el).innerHTML = (c.fotos.length ? '<div class="fotos" style="margin:0">' + c.fotos.map(function (f) { return '<img data-foto="' + U.esc(f) + '" data-ver="' + U.esc(f) + '" style="height:220px">'; }).join('') + '</div>' : '<p class="mu">Sem fotos.</p>') +
        '<p>' + tagStatus(c) + ' <span class="mu sm">' + U.esc(c.email || '') + '</span></p><p class="mu">' + FL.tipoInfo(c.tipo).ic + ' ' + U.esc(FL.tipoInfo(c.tipo).nome) + (c.orientacao ? ' · ' + U.esc(c.orientacao) : '') + '<br>' + FL.pessoas(c) + ' · ' + U.esc(c.cidade) + '/' + U.esc(c.uf) + (c.busca && c.busca.length ? '<br>🔍 Busca ' + c.busca.map(U.esc).join(', ') : '') + '</p>' +
        '<p class="mu sm">' + (fi.seguidores || 0) + ' seguidores · ' + (fi.seguindo || 0) + ' seguindo</p>' +
        (c.bio ? '<p style="white-space:pre-wrap">' + U.esc(c.bio) + '</p>' : '') + '<div class="wrap">' + c.desejos.map(function (d) { return '<span class="tag">' + U.esc(d) + '</span>'; }).join('') + c.procurando.map(function (d) { return '<span class="tag g">' + U.esc(d) + '</span>'; }).join('') + '</div>' +
        (c.desejos_txt ? '<p class="mu" style="white-space:pre-wrap">' + U.esc(c.desejos_txt) + '</p>' : '') +
        '<h4>Postagens (' + ps.length + ')</h4>' + (ps.length ? ps.map(function (p) { return '<div class="post"><div class="between"><span class="mu sm">' + U.dataHora(p.created_at) + ' · ' + (p.visibilidade === 'seguidos' ? '👥' : '🌎') + '</span><button class="s r" data-dp="' + p.id + '">Apagar</button></div>' + (p.texto ? '<p>' + U.esc(p.texto) + '</p>' : '') + midiaHTML(p) + '</div>'; }).join('') : '<p class="mu">Nenhuma.</p>') +
        '<p class="mu sm">Termos aceitos em ' + U.dataHora(c.aceite_termos_at) + '</p>';
      FL.preencher(m.el);
      U.$$('[data-dp]', m.el).forEach(function (b) { b.onclick = function () { apagarPost(ps.filter(function (x) { return x.id === b.dataset.dp; })[0], function () { m.fechar(); verCasal(c); }); }; });
    });
  }
  function apagarPost(p, depois) {
    dlg('Apagar esta postagem (e seus comentários)?', 'Apagar', true).then(function (ok) {
      if (!ok) return;
      sb.from('fl_posts').delete().eq('id', p.id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); FL.apagarArquivos(arquivosPost(p)); toast('Postagem apagada.'); depois(); });
    });
  }
  /* Adicionar perfil (casal ou solteiro): cria o login com um cliente separado (não mexe na sessão do admin) e o perfil já aprovado */
  function adicionarCasal() {
    var ch = function (lista, nome) { return '<div class="wrap" data-grupo="' + nome + '">' + lista.map(function (d) { return '<button type="button" class="chip" data-v="' + U.esc(d) + '">' + U.esc(d) + '</button>'; }).join('') + '</div>'; };
    var fotos = [];
    var m = modal('<label>E-mail</label><input id="n_e" type="email"><label>Senha provisória (mínimo 6)</label><input id="n_s" type="text">' +
      '<label>Tipo de perfil</label><select id="n_tp">' + FL.TIPOS.map(function (t) { return '<option value="' + t[0] + '">' + t[3] + ' ' + t[1] + '</option>'; }).join('') + '</select>' +
      '<label>Orientação</label><select id="n_or"><option value=""></option>' + FL.ORIENTACOES.map(function (o) { return '<option>' + o + '</option>'; }).join('') + '</select>' +
      '<label>Nome do perfil</label><input id="n_ap" maxlength="40"><div class="row"><div><label>Nome 1</label><input id="n_n1"></div><div style="flex:0 0 80px"><label>Idade</label><input id="n_i1" type="number"></div></div>' +
      '<div class="row" id="n_p2"><div><label>Nome 2</label><input id="n_n2"></div><div style="flex:0 0 80px"><label>Idade</label><input id="n_i2" type="number"></div></div>' +
      '<div class="row"><div><label>Cidade</label><input id="n_c"></div><div style="flex:0 0 90px"><label>UF</label><select id="n_uf"><option></option>' + UFS.map(function (u) { return '<option>' + u + '</option>'; }).join('') + '</select></div></div>' +
      '<label>Bio</label><textarea id="n_b"></textarea><label>Desejos</label>' + ch(FL.DESEJOS, 'desejos') + '<label>Busca</label>' + ch(FL.BUSCA, 'busca') +
      '<label>Fotos</label><div class="miniat" id="n_f"></div><div class="row" style="margin-top:8px"><button class="s" id="n_cam">📷 Câmera</button><button class="s" id="n_gal">🖼️ Galeria</button></div>' +
      '<label style="display:flex;gap:4px;color:var(--tx)"><input type="checkbox" id="n_18"><span>Confirmei que a pessoa (ou as duas do casal) tem 18 anos ou mais e aceitou os termos.</span></label>' +
      '<button class="b" id="n_ok">Adicionar perfil (já aprovado)</button>', { titulo: 'Adicionar perfil', fixo: true });
    U.$('#n_tp', m.el).onchange = function () { U.$('#n_p2', m.el).hidden = !/^casal/.test(U.$('#n_tp', m.el).value); };
    U.$$('.chip', m.el).forEach(function (b) { b.onclick = function () { b.classList.toggle('on'); }; });
    var des = function () { U.$('#n_f', m.el).innerHTML = fotos.map(function (f, i) { return '<div class="m"><img src="' + f.url + '"><button data-r="' + i + '">✕</button></div>'; }).join(''); U.$$('[data-r]', m.el).forEach(function (b) { b.onclick = function () { fotos.splice(+b.dataset.r, 1); des(); }; }); };
    var add = function (bs) { bs.slice(0, 6 - fotos.length).forEach(function (b) { if (b) fotos.push({ blob: b, url: URL.createObjectURL(b) }); }); des(); };
    U.$('#n_cam', m.el).onclick = function () { FL.tirarFoto(false).then(function (b) { add([b]); }); };
    U.$('#n_gal', m.el).onclick = function () { escolherFoto(false, true).then(function (fs) { return Promise.all(fs.map(function (f) { return FL.reduzir(f); })); }).then(add).catch(function (e) { aviso(FL.erro(e)); }); };
    U.$('#n_ok', m.el).onclick = function () {
      var g = function (i) { return U.$('#' + i, m.el).value.trim(); };
      var email = g('n_e').toLowerCase(), senha = U.$('#n_s', m.el).value;
      var d = { apelido: g('n_ap'), nome1: g('n_n1'), idade1: parseInt(g('n_i1'), 10), nome2: g('n_n2'), idade2: parseInt(g('n_i2'), 10), cidade: g('n_c'), uf: g('n_uf'), bio: g('n_b'),
        desejos: U.$$('[data-grupo="desejos"] .chip.on', m.el).map(function (b) { return b.dataset.v; }), busca: U.$$('[data-grupo="busca"] .chip.on', m.el).map(function (b) { return b.dataset.v; }),
        tipo: U.$('#n_tp', m.el).value, orientacao: U.$('#n_or', m.el).value || null, tipo_ok: true, status: 'aprovado', criado_por_admin: true };
      var casal = /^casal/.test(d.tipo); if (!casal) { d.nome2 = null; d.idade2 = null; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return aviso('E-mail inválido.');
      if (senha.length < 6) return aviso('Senha provisória com pelo menos 6 caracteres.');
      if (d.apelido.length < 2 || !d.nome1 || (casal && !d.nome2)) return aviso(casal ? 'Preencha nome do perfil e os dois nomes.' : 'Preencha nome do perfil e o nome.');
      if (!FL.idadeOk(d.idade1) || (casal && !FL.idadeOk(d.idade2))) return aviso(casal ? 'Os dois precisam ter 18 anos ou mais.' : 'Precisa ter 18 anos ou mais.');
      if (!d.cidade || !d.uf) return aviso('Informe cidade e UF.');
      if (FL.filtros.numeros && Filtro.temNumero([d.apelido, d.nome1, d.nome2 || '', d.cidade, d.bio].join(' \n '))) return aviso(Filtro.MSG);
      if (!U.$('#n_18', m.el).checked) return aviso('Confirme a maioridade e o aceite dos termos.');
      carregando(true, 'Criando a conta...');
      var tmp = window.supabase.createClient(FL_CFG.url, FL_CFG.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'fl-tmp-' + Date.now() } });
      tmp.auth.signUp({ email: email, password: senha }).then(function (r) {
        if (r.error) throw r.error;
        if (!r.data.user || (r.data.user.identities && !r.data.user.identities.length)) throw new Error('Este e-mail já tem cadastro.');
        d.id = r.data.user.id;
        tmp.auth.signOut().catch(function () {});
        return sb.from('fl_profiles').insert(d).then(function (y) {
          if (y.error) throw y.error;
          return Promise.all(fotos.map(function (f) { return FL.enviarFoto('perfil', d.id, f.blob); }));
        }).then(function (ps) { return ps.length ? sb.from('fl_profiles').update({ fotos: ps }).eq('id', d.id) : null; });
      }).then(function () { carregando(false); m.fechar(); aviso('Perfil adicionado e aprovado. Passe o e-mail e a senha provisória pessoalmente.'); S.filtroCasais = 'todos'; abrir('casais'); })
        .catch(function (e) { carregando(false); aviso(FL.erro(e)); });
    };
  }

  /* ================= CONTEÚDO (posts, comentários, lives) ================= */
  function abaConteudo() {
    var mn = casca('Conteúdo', chips([['revisao', '🧒 Revisão'], ['feed', '🗞️ Feed'], ['posts', '📰 Postagens'], ['comentarios', '💬 Comentários'], ['lives', '🔴 Lives'], ['site', '🌐 Site' + (sitePendAnt ? ' (' + sitePendAnt + ')' : '')]], S.conteudo, 'c') + '<div id="lst">' + carreg + '</div>');
    U.$$('[data-c]', mn).forEach(function (b) { b.onclick = function () { S.conteudo = b.dataset.c; abaConteudo(); }; });
    var el = U.$('#lst');
    if (S.conteudo === 'revisao') return abaRevisao(el);
    if (S.conteudo === 'site') return abaSite(el);
    if (S.conteudo === 'feed') return abaFeedAdm(el);
    if (S.conteudo === 'posts') {
      carregarCfgAdm().catch(function () {}).then(function () { return sb.from('fl_posts').select('*,fl_comments(count),fl_post_likes(count)').order('created_at', { ascending: false }).limit(100); }).then(function (r) {   /* 1.8.9: nome oficial */
        if (r.error) throw r.error; var l = r.data || [];
        return perfis(l.map(function (p) { return p.user_id; })).then(function (mp) {
          el.innerHTML = l.length ? l.map(function (p) {
            return '<div class="card post"><div class="between"><b>' + (p.oficial ? U.esc(admNome()) + ' ' + SELO_OF : nm(mp, p.user_id)) + '</b><span class="mu sm">' + U.dataHora(p.created_at) + ' · ' + (p.visibilidade === 'seguidos' ? '👥 só seguidos' : '🌎 todos') + '</span></div>' + (p.revisao === 'pendente' ? '<span class="tag w">⏳ Aguardando revisão</span>' : p.revisao === 'rejeitada' ? '<span class="tag e">🚫 Recusada</span>' : '') + (p.texto ? '<p class="ptx">' + U.esc(p.texto) + '</p>' : '') + midiaHTML(p) +
              '<div class="between"><span class="mu sm">❤️ ' + ((p.fl_post_likes[0] || {}).count || 0) + ' · 💬 ' + ((p.fl_comments[0] || {}).count || 0) + '</span><div class="row" style="flex:0 0 auto"><button class="s r" data-dp="' + p.id + '">🗑️ Apagar</button>' + (p.oficial ? '' : '<button class="s r" data-bn="' + p.user_id + '">⛔ Banir autor</button>') + '</div></div></div>';
          }).join('') : '<div class="vazio">Nenhuma postagem.</div>';
          FL.preencher(el);
          U.$$('[data-dp]', el).forEach(function (b) { b.onclick = function () { apagarPost(l.filter(function (x) { return x.id === b.dataset.dp; })[0], abaConteudo); }; });
          U.$$('[data-bn]', el).forEach(function (b) { b.onclick = function () { banir(mp[b.dataset.bn] || { id: b.dataset.bn }, abaConteudo); }; });
        });
      }).catch(falha(el));
    } else if (S.conteudo === 'comentarios') {
      carregarCfgAdm().catch(function () {}).then(function () { return sb.from('fl_comments').select('*').order('created_at', { ascending: false }).limit(200); }).then(function (r) {   /* 1.8.8: nome oficial */
        if (r.error) throw r.error; var l = r.data || [];
        return perfis(l.map(function (p) { return p.user_id; })).then(function (mp) {
          el.innerHTML = l.length ? '<div class="card">' + l.map(function (c) {
            if (c.oficial) return '<div class="com com-of"><div class="cb"><b>' + U.esc(admNome()) + ' ' + SELO_OF + '</b> ' + U.esc(c.texto) + '<div class="mu sm">' + U.dataHora(c.created_at) + ' · <a href="#" data-dc="' + c.id + '">apagar</a></div></div></div>';
            return '<div class="com"><div class="cb"><b>' + nm(mp, c.user_id) + '</b> ' + U.esc(c.texto) + '<div class="mu sm">' + U.dataHora(c.created_at) + ' · <a href="#" data-dc="' + c.id + '">apagar</a> · <a href="#" data-bn="' + c.user_id + '">banir autor</a></div></div></div>';
          }).join('') + '</div>' : '<div class="vazio">Nenhum comentário.</div>';
          U.$$('[data-dc]', el).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); sb.from('fl_comments').delete().eq('id', a.dataset.dc).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Comentário apagado.'); abaConteudo(); }); }; });
          U.$$('[data-bn]', el).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); banir(mp[a.dataset.bn] || { id: a.dataset.bn }, abaConteudo); }; });
        });
      }).catch(falha(el));
    } else {
      sb.from('fl_lives').select('*').order('started_at', { ascending: false }).limit(100).then(function (r) {
        if (r.error) throw r.error; var l = r.data || [];
        return perfis(l.map(function (p) { return p.user_id; })).then(function (mp) {
          el.innerHTML = '<div class="banner i">Lives são P2P (o vídeo vai direto de quem transmite para quem assiste). O admin pode assistir uma live ao vivo e encerrá-la; vídeo de live não é gravado.</div>' + (l.length ? l.map(function (x) {
            return '<div class="card"><div class="between"><b>' + nm(mp, x.user_id) + '</b>' + (x.status === 'ao_vivo' ? '<span class="live-badge">● AO VIVO</span>' : '<span class="tag g">' + x.status + '</span>') + '</div><div class="mu sm">' + U.esc(x.titulo || '') + ' · início ' + U.dataHora(x.started_at) + (x.ended_at ? ' · fim ' + U.dataHora(x.ended_at) : '') + ' · pico ' + x.pico + ' espectadores</div>' +
              '<div class="wrap" style="margin-top:8px">' + (x.status === 'ao_vivo' ? '<button class="s" data-as="' + x.id + '">👁️ Assistir</button><button class="s r" data-en="' + x.id + '">⏹ Encerrar</button>' : '') + '<button class="s" data-lc="' + x.id + '">💬 Comentários</button><button class="s r" data-bn="' + x.user_id + '">⛔ Banir autor</button></div></div>';
          }).join('') : '<div class="vazio">Nenhuma live ainda.</div>');
          var por = function (id) { return l.filter(function (x) { return x.id === id; })[0]; };
          U.$$('[data-as]', el).forEach(function (b) { b.onclick = function () { var x = por(b.dataset.as); Live.assistir(sb, { id: S.user.id, apelido: 'Admin', status: 'aprovado' }, x, mp[x.user_id]); }; });
          U.$$('[data-en]', el).forEach(function (b) { b.onclick = function () { dlg('Encerrar esta live? (marca como removida; os espectadores param de receber assim que quem transmite for desconectado)', 'Encerrar', true).then(function (ok) { if (ok) sb.from('fl_lives').update({ status: 'removida', ended_at: new Date().toISOString() }).eq('id', b.dataset.en).then(function () { var ch = sb.channel('live:' + b.dataset.en, { config: { private: true } }); ch.subscribe(function (st) { if (st === 'SUBSCRIBED') { ch.send({ type: 'broadcast', event: 'sinal', payload: { t: 'fim' } }); setTimeout(function () { sb.removeChannel(ch); }, 800); } }); toast('Live encerrada.'); abaConteudo(); }); }); }; });
          U.$$('[data-lc]', el).forEach(function (b) { b.onclick = function () { sb.from('fl_live_comments').select('*').eq('live_id', b.dataset.lc).order('created_at').limit(300).then(function (rc) { var cs = rc.data || []; perfis(cs.map(function (c) { return c.user_id; })).then(function (m2) { modal(cs.length ? cs.map(function (c) { return '<p><b>' + nm(m2, c.user_id) + '</b> ' + U.esc(c.texto) + ' <span class="mu sm">' + U.hora(c.created_at) + '</span></p>'; }).join('') : '<p class="mu">Sem comentários (são apagados após 2 dias).</p>', { titulo: 'Comentários da live' }); }); }); }; });
          U.$$('[data-bn]', el).forEach(function (b) { b.onclick = function () { banir(mp[b.dataset.bn] || { id: b.dataset.bn }, abaConteudo); }; });
        });
      }).catch(falha(el));
    }
  }

  /* ================= REVISÃO DE IDADE (1.4) =================
     Postagens e fotos do chat que a verificação de idade no aparelho marcou como duvidosas (ou que vieram de app
     antigo sem a verificação) + fotos de perfil marcadas (denúncia automática 'idade-auto'). */
  function abaRevisao(el) {
    Promise.all([
      sb.from('fl_posts').select('*').eq('revisao', 'pendente').order('created_at', { ascending: true }).limit(100),
      sb.from('fl_messages').select('id,from_id,to_id,foto,texto,idade_est,revisao_orig,midia_tipo,revisao_motivo,created_at').eq('revisao', 'pendente').order('created_at', { ascending: true }).limit(100),
      sb.from('fl_reports').select('*').eq('contexto', 'idade-auto').eq('status', 'aberta').order('created_at', { ascending: true }).limit(100),
      sb.from('fl_profiles').select('*').in('idade_status', ['revisao', 'menor']).neq('status', 'bloqueado').order('idade_checked_at', { ascending: true }).limit(100)
    ]).then(function (rs) {
      rs.forEach(function (r) { if (r.error) throw r.error; });
      var ps = rs[0].data || [], ms = rs[1].data || [], fs = rs[2].data || [], cs = rs[3].data || [], ids = [];
      ps.forEach(function (p) { ids.push(p.user_id); }); ms.forEach(function (m) { ids.push(m.from_id, m.to_id); }); fs.forEach(function (f) { ids.push(f.target); });
      return perfis(ids).then(function (mp) {
        var idade = function (x) { return x != null ? ' · idade estimada <b>' + Math.round(x) + '</b>' : ' · <b>idade não estimada</b>'; };
        var orig = function (x) { return x.revisao_orig ? '<div class="mu sm" style="margin-top:8px">🔍 <b>Original (antes da edição)</b> — só o ADM vê; apagada ao decidir:</div><img class="pmid" data-orig="' + U.esc(x.revisao_orig) + '">' + '<div class="mu sm" style="margin-top:8px">Como foi publicada:</div>' : ''; };
        var motivo = function (x) { return x.revisao_motivo ? ' · <b style="color:#b35c00">' + U.esc(x.revisao_motivo) + '</b>' : ''; };
        var bts = function (t, id, autor, rot) { return '<div class="acoes"><button class="s g" data-ok="' + t + ':' + id + '">✓ ' + (rot || 'Aprovar') + '</button><button class="s r" data-no="' + t + ':' + id + '">✕ Recusar</button><button class="s r" data-bn="' + autor + '">⛔ Banir</button></div>'; };
        var h = '<div class="banner i">Imagens e vídeos que a verificação automática (no aparelho de quem postou) não conseguiu confirmar: idade (só adultos) ou, nos vídeos, áudio pouco claro para conferir números falados (ou app antigo sem essa checagem). Até a aprovação, só o autor vê. Recusar apaga a imagem. Fotos com criança/menor clara já são recusadas no aparelho.</div>';
        h += cs.map(function (c) {
          return '<div class="card post rev-card"><div class="between"><b>🪪 ' + U.esc(c.apelido) + '</b><span class="mu sm">' + U.dataHora(c.idade_checked_at) + '</span></div><div class="mu sm">Conta pausada pela <b>selfie de idade</b> (ECA Digital)' + idade(c.idade_est) + (c.idade_status === 'menor' ? ' · <b style="color:#c0281e">aparelho apontou MENOR</b>' : '') + ' · declararam ' + U.esc(c.nome1) + ' ' + c.idade1 + ' & ' + U.esc(c.nome2) + ' ' + c.idade2 + '</div>' +
            (c.idade_selfie ? '<div class="mu sm" style="margin-top:8px">🔍 Selfie (privada, apagada ao decidir):</div><img class="pmid" data-orig="' + U.esc(c.idade_selfie) + '">' : '<p class="mu sm">Sem selfie guardada.</p>') +
            (c.fotos && c.fotos.length ? '<div class="fotos" style="margin:8px 0">' + c.fotos.map(function (f) { return '<img data-foto="' + U.esc(f) + '" data-ver="' + U.esc(f) + '" style="height:120px">'; }).join('') + '</div>' : '') +
            '<div class="acoes"><button class="s g" data-ok="conta:' + c.id + '">✓ São adultos</button><button class="s r" data-no="conta:' + c.id + '">✕ Menor — bloquear</button><button class="s r" data-bn="' + c.id + '">⛔ Banir</button></div></div>';
        }).join('');
        h += ps.map(function (p) {
          return '<div class="card post rev-card"><div class="between"><b>📰 ' + nm(mp, p.user_id) + '</b><span class="mu sm">' + U.dataHora(p.created_at) + '</span></div><div class="mu sm">Postagem' + (p.tipo === 'video' ? ' (🎬 vídeo)' : '') + idade(p.idade_est) + motivo(p) + '</div>' + (p.texto ? '<p class="ptx">' + U.esc(p.texto) + '</p>' : '') + orig(p) + midiaHTML(p) + bts('post', p.id, p.user_id) + '</div>';
        }).join('');
        h += ms.map(function (m) {
          return '<div class="card post rev-card"><div class="between"><b>💬 ' + nm(mp, m.from_id) + '</b><span class="mu sm">' + U.dataHora(m.created_at) + '</span></div><div class="mu sm">' + (m.midia_tipo === 'video' ? '🎬 Vídeo' : 'Foto') + ' no chat para ' + nm(mp, m.to_id) + idade(m.idade_est) + motivo(m) + '</div>' + orig(m) + (m.midia_tipo === 'video' ? '<video class="pmid" data-video="' + U.esc(m.foto) + '" controls playsinline preload="metadata"></video>' : '<img class="pmid" data-foto="' + U.esc(m.foto) + '" data-ver="' + U.esc(m.foto) + '">') + bts('chat', m.id, m.from_id) + '</div>';
        }).join('');
        h += fs.map(function (f) {
          return '<div class="card post rev-card"><div class="between"><b>👤 ' + nm(mp, f.target) + '</b><span class="mu sm">' + U.dataHora(f.created_at) + '</span></div><div class="mu sm">Foto do perfil · ' + U.esc(f.detalhe || '') + '</div>' + (f.midia ? '<img class="pmid" data-foto="' + U.esc(f.midia) + '" data-ver="' + U.esc(f.midia) + '">' : '') + bts('perfil', f.id, f.target, 'Foto ok') + '</div>';
        }).join('');
        cs.forEach(function (c) { mp[c.id] = mp[c.id] || c; });
        el.innerHTML = h + (ps.length + ms.length + fs.length + cs.length ? '' : '<div class="vazio">Nada aguardando revisão. ✓</div>');
        FL.preencher(el);
        var origs = U.$$('[data-orig]', el).map(function (i) { return i.dataset.orig; });
        if (origs.length) sb.storage.from('fl-revisao').createSignedUrls(origs, 3600).then(function (r) {
          (r.data || []).forEach(function (u) { U.$$('[data-orig]', el).forEach(function (i) { if (i.dataset.orig === u.path && u.signedUrl) i.src = u.signedUrl; }); });
        });
        var acha = function (t, id) { return (t === 'post' ? ps : t === 'chat' ? ms : t === 'conta' ? cs : fs).filter(function (x) { return x.id === id; })[0]; };
        var decidir = function (k, aprovar) {
          var t = k.split(':')[0], id = k.split(':')[1], x = acha(t, id); if (!x) return;
          var feito;
          if (t === 'conta') {
            feito = sb.rpc('fl_admin_idade', { p_user: id, p_aprovar: aprovar }).then(function (r) {
              if (r.error) throw r.error;
              if (x.idade_selfie) return sb.storage.from('fl-revisao').remove([x.idade_selfie]).then(function () {}, function () {});
            });
          } else if (t === 'perfil') {
            var c = mp[x.target];
            feito = (aprovar || !c || !x.midia ? Promise.resolve() : sb.from('fl_profiles').update({ fotos: (c.fotos || []).filter(function (f) { return f !== x.midia; }) }).eq('id', c.id).then(function (r) { if (r.error) throw r.error; return FL.apagarArquivos([x.midia]); }))
              .then(function () { return sb.from('fl_reports').update({ status: 'resolvida', detalhe: (x.detalhe || '') + (aprovar ? ' [ADM: foto aprovada]' : ' [ADM: foto removida]') }).eq('id', x.id); });
          } else {
            feito = sb.rpc('fl_admin_revisar', { p_tipo: t, p_id: id, p_aprovar: aprovar }).then(function (r) {
              if (r.error) throw r.error;
              if (x.revisao_orig) sb.storage.from('fl-revisao').remove([x.revisao_orig]).then(function () {}, function () {});
              if (!aprovar) return FL.apagarArquivos(t === 'post' ? arquivosPost(x) : [x.foto]);
            });
          }
          feito.then(function () { toast(t === 'conta' ? (aprovar ? 'Conta liberada.' : 'Conta bloqueada (use Banir para bloquear o e-mail).') : aprovar ? 'Aprovada.' : 'Recusada e imagem apagada.'); abaConteudo(); }).catch(function (e) { aviso(FL.erro(e)); });
        };
        U.$$('[data-ok]', el).forEach(function (b) { b.onclick = function () { decidir(b.dataset.ok, true); }; });
        U.$$('[data-no]', el).forEach(function (b) { b.onclick = function () { if (b.dataset.no.indexOf('conta:') === 0) return dlg('Marcar como MENOR e bloquear esta conta? A selfie é apagada. Para impedir novo cadastro com o e-mail, use também Banir.', 'Bloquear', true).then(function (ok) { if (ok) decidir(b.dataset.no, false); }); dlg('Recusar esta imagem? Ela é apagada e o autor vê "não aprovada". Se for criança/menor, considere também Banir.', 'Recusar', true).then(function (ok) { if (ok) decidir(b.dataset.no, false); }); }; });
        U.$$('[data-bn]', el).forEach(function (b) { b.onclick = function () { banir(mp[b.dataset.bn] || { id: b.dataset.bn }, abaConteudo); }; });
      });
    }).catch(falha(el));
  }
  /* aviso no painel aberto quando chega item novo para revisão (mesmo som/notificação dos pagamentos) */
  var REV_VISTOS = null;
  function conferirRevisao() {
    return Promise.all([
      sb.from('fl_posts').select('id').eq('revisao', 'pendente').limit(200),
      sb.from('fl_messages').select('id').eq('revisao', 'pendente').limit(200),
      sb.from('fl_reports').select('id').eq('contexto', 'idade-auto').eq('status', 'aberta').limit(200),
      sb.from('fl_profiles').select('id').eq('idade_status', 'revisao').limit(200)
    ]).then(function (rs) {
      var ids = [].concat.apply([], rs.map(function (r) { return (r.data || []).map(function (x) { return x.id; }); }));
      var primeira = REV_VISTOS === null; if (primeira) REV_VISTOS = {};
      var novos = ids.filter(function (id) { return !REV_VISTOS[id]; });
      ids.forEach(function (id) { REV_VISTOS[id] = 1; });
      if (primeira || !novos.length) return;
      var txt = '🧒 ' + novos.length + ' imagem(ns) nova(s) para revisão de idade';
      tocarSom();
      if (NATIVE) { try { FLNative.alerta(); } catch (e) {} }   /* (a notificação nativa do APK abre Pagamentos; aqui só som + faixa) */
      try { if (!NATIVE && window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('FireLove Admin', { body: txt, icon: 'icon-admin-192.png' }); } catch (e) {}
      var b = document.createElement('div');
      b.className = 'alerta-pag'; b.innerHTML = '<b>' + U.esc(txt) + '</b><span class="mu sm">Toque para revisar</span>';
      b.onclick = function () { b.remove(); S.conteudo = 'revisao'; abrir('conteudo'); };
      document.body.appendChild(b); setTimeout(function () { if (b.parentNode) b.remove(); }, 20000);
      if (S.tab === 'conteudo' && S.conteudo === 'revisao' && !document.querySelector('.mdl')) abaConteudo();
    }).catch(function () {});
  }

  /* ================= DENÚNCIAS ================= */
  function abaDenuncias() {
    var mn = casca('Denúncias', chips([['aberta', 'Abertas'], ['resolvida', 'Resolvidas'], ['todas', 'Todas']], S.filtroDen, 'f') + '<div id="lst">' + carreg + '</div>');
    U.$$('[data-f]', mn).forEach(function (b) { b.onclick = function () { S.filtroDen = b.dataset.f; abaDenuncias(); }; });
    var q = sb.from('fl_reports').select('*').order('created_at', { ascending: false }).limit(200);
    if (S.filtroDen !== 'todas') q = q.eq('status', S.filtroDen);
    q.then(function (r) {
      if (r.error) throw r.error;
      var l = r.data || [], ids = [];
      l.forEach(function (x) { ids.push(x.reporter, x.target); });
      return perfis(ids).then(function (mp) {
        U.$('#lst').innerHTML = l.length ? '<div class="lista2">' + l.map(function (d) {
          var alvo = mp[d.target];
          var menor = /menor de idade/i.test(d.motivo);
          return '<div class="card"' + (menor ? ' style="border-color:#e0281e"' : '') + '><div class="between"><b>' + (menor ? '🧒 ' : '') + U.esc(d.motivo) + '</b><span class="tag ' + (d.status === 'aberta' ? 'w' : 'ok') + '">' + d.status + '</span></div><div class="mu sm">' + U.dataHora(d.created_at) + ' · em ' + U.esc(d.contexto) + '</div>' +
            '<p style="margin:8px 0">Denunciado: <b>' + nm(mp, d.target) + '</b>' + (alvo ? ' ' + tagStatus(alvo) + ' <span class="mu sm">' + U.esc(alvo.email || '') + '</span>' : '') + '<br><span class="mu sm">Por: ' + nm(mp, d.reporter) + '</span></p>' + (d.detalhe ? '<p class="mu" style="white-space:pre-wrap">' + U.esc(d.detalhe) + '</p>' : '') +
            '<div id="ref_' + d.id + '"></div><div class="wrap">' + (alvo ? '<button class="s" data-v="' + d.id + '">👁️ Ver perfil</button>' + (d.contexto === 'post' && d.ref_id ? '<button class="s" data-vp="' + d.id + '">📰 Ver postagem</button>' : '') + (d.contexto === 'chat' && d.reporter ? '<button class="s" data-vc="' + d.id + '">💬 Ver conversa</button>' : '') + (alvo.status !== 'bloqueado' ? '<button class="s r" data-b="' + d.id + '">🚫 Bloquear</button>' : '') + '<button class="s r" data-ban="' + d.id + '">⛔ Banir</button>' : '') +
            (d.status === 'aberta' ? '<button class="s g" data-r="' + d.id + '">✓ Resolvida</button>' : '') + '<button class="s r" data-x="' + d.id + '">🗑️</button></div></div>';
        }).join('') + '</div>' : '<div class="vazio">Nenhuma denúncia.</div>';
        var por = function (id) { return l.filter(function (x) { return x.id === id; })[0]; };
        var resolver = function (id) { return sb.from('fl_reports').update({ status: 'resolvida' }).eq('id', id); };
        FL.preencher(U.$('#lst'));
        U.$$('[data-v]').forEach(function (b) { b.onclick = function () { verCasal(mp[por(b.dataset.v).target]); }; });
        U.$$('[data-vp]').forEach(function (b) {
          b.onclick = function () {
            var d = por(b.dataset.vp), box = U.$('#ref_' + d.id);
            sb.from('fl_posts').select('*').eq('id', d.ref_id).maybeSingle().then(function (x) {
              var p = x.data; if (!p) { box.innerHTML = '<p class="mu sm">Postagem já apagada.</p>'; return; }
              box.innerHTML = '<div class="post">' + (p.texto ? '<p>' + U.esc(p.texto) + '</p>' : '') + midiaHTML(p) + '<button class="s r" id="ap_' + d.id + '">🗑️ Apagar postagem</button></div>';
              FL.preencher(box);
              U.$('#ap_' + d.id).onclick = function () { apagarPost(p, function () { resolver(d.id).then(abaDenuncias); }); };
            });
          };
        });
        U.$$('[data-vc]').forEach(function (b) { b.onclick = function () { var d = por(b.dataset.vc); verConversa(d.reporter, d.target, mp); }; });
        U.$$('[data-b]').forEach(function (b) { b.onclick = function () { var c = mp[por(b.dataset.b).target]; dlg('Bloquear ' + c.apelido + '?', 'Bloquear', true).then(function (ok) { if (ok) sb.from('fl_profiles').update({ status: 'bloqueado' }).eq('id', c.id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); resolver(b.dataset.b).then(function () { toast('Casal bloqueado.'); abaDenuncias(); }); }); }); }; });
        U.$$('[data-ban]').forEach(function (b) { b.onclick = function () { var d = por(b.dataset.ban); banir(mp[d.target], function () { resolver(d.id).then(abaDenuncias); }); }; });
        U.$$('[data-r]').forEach(function (b) { b.onclick = function () { resolver(b.dataset.r).then(function () { toast('Marcada como resolvida.'); abaDenuncias(); }); }; });
        U.$$('[data-x]').forEach(function (b) { b.onclick = function () { dlg('Apagar esta denúncia?', 'Apagar', true).then(function (ok) { if (ok) sb.from('fl_reports').delete().eq('id', b.dataset.x).then(function () { abaDenuncias(); }); }); }; });
      });
    }).catch(falha(U.$('#lst')));
  }

  /* ================= 1.5: CPFs banidos (CPF banido não cadastra; banir uma conta também bane o CPF dela) ================= */
  function abaCpfs(el) {
    sb.from('fl_banned_cpfs').select('*').order('created_at', { ascending: false }).limit(500).then(function (r) {
      if (r.error) throw r.error; var l = r.data || [];
      el.innerHTML = '<div class="card"><div class="row"><input id="bcpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"><button class="s r" id="bcb" style="flex:0 0 auto">⛔ Banir CPF</button></div><p class="mu sm">CPF banido não consegue criar conta nem ser usado em conta antiga. Se houver uma conta com esse CPF, ela também é banida (com o e-mail). Banir um casal em Casais já bane o CPF dele.</p></div>' +
        (l.length ? '<div class="card">' + l.map(function (b) { return '<div class="between" style="padding:8px 0;border-top:1px solid var(--bd)"><div><b class="cpf-m" data-cm="' + b.cpf + '">' + FL.mascararCPF(b.cpf) + '</b> <button class="lnk" data-cv="' + b.cpf + '" style="padding:0 4px">👁️</button><div class="mu sm">' + U.dataHora(b.created_at) + (b.motivo ? ' · ' + U.esc(b.motivo) : '') + '</div></div><button class="s" data-ucpf="' + b.cpf + '">Desbanir</button></div>'; }).join('') + '</div>' : '<div class="vazio">Nenhum CPF banido.</div>');
      var inp = U.$('#bcpf');
      inp.oninput = function () { var d = inp.value.replace(/\D/g, '').slice(0, 11); inp.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2'); };
      U.$('#bcb').onclick = function () {
        var d = inp.value.replace(/\D/g, '');
        if (d.length !== 11) return aviso('Digite os 11 números do CPF.');
        perguntar('⛔ Banir CPF ' + FL.formatarCPF(d), [{ id: 'm', rotulo: 'Motivo (fica registrado)', valor: 'Violação dos termos' }], 'Banir CPF').then(function (v) {
          if (!v) return;
          sb.rpc('fl_admin_ban_cpf', { p_cpf: d, p_motivo: v.m || null }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast(x.data ? 'CPF banido (' + x.data + ' conta banida).' : 'CPF banido.'); abaSeguranca(); });
        });
      };
      U.$$('[data-cv]', el).forEach(function (b) { b.onclick = function () { var s2 = U.$('[data-cm="' + b.dataset.cv + '"]', el); s2.textContent = s2.textContent.indexOf('*') >= 0 ? FL.formatarCPF(b.dataset.cv) : FL.mascararCPF(b.dataset.cv); }; });
      U.$$('[data-ucpf]', el).forEach(function (b) { b.onclick = function () { dlg('Desbanir este CPF? Ele volta a poder ser cadastrado. (A conta banida continua banida: para ela use Desbanir em E-mails banidos.)', 'Desbanir').then(function (ok) { if (ok) sb.rpc('fl_admin_unban_cpf', { p_cpf: b.dataset.ucpf }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('CPF desbanido.'); abaSeguranca(); }); }); }; });
    }).catch(falha(el));
  }

  /* 1.5: conversa denunciada (textos, fotos, vídeos e ÁUDIOS) — o ADM lê/ouve pelas regras do banco (fl_is_admin) */
  function verConversa(a, b, mp) {
    var m = modal('<div class="vazio"><span class="spin"></span></div>', { titulo: 'Conversa denunciada' });
    sb.from('fl_messages').select('*').or('and(from_id.eq.' + a + ',to_id.eq.' + b + '),and(from_id.eq.' + b + ',to_id.eq.' + a + ')').order('created_at', { ascending: true }).limit(500).then(function (r) {
      if (r.error) throw r.error;
      var l = r.data || [], box = U.$('.mdl-b', m.el);
      box.innerHTML = '<p class="mu sm">Entre <b>' + nm(mp, a) + '</b> (quem denunciou, à direita) e <b>' + nm(mp, b) + '</b>. ' + l.length + ' mensagem(ns).</p><div class="chat" style="padding-bottom:10px">' + (l.length ? l.map(function (x) {
        var fot = !x.foto ? '' : x.midia_tipo === 'video' ? '<video data-video="' + U.esc(x.foto) + '" controls playsinline preload="metadata" style="max-width:100%;border-radius:10px"></video>' : '<img data-foto="' + U.esc(x.foto) + '" data-ver="' + U.esc(x.foto) + '">';
        if (x.apagada_em) return '<div class="bal apagada' + (x.from_id === a ? ' eu' : '') + '"><i>🚫 Mensagem apagada ' + (x.apagada_por && x.apagada_por !== x.from_id ? 'pela administração' : 'por quem enviou') + ' em ' + U.dataHora(x.apagada_em) + '</i><small>' + U.dataHora(x.created_at) + '</small></div>';
        if (x.temporaria) fot = '<button class="s" data-admtmp="' + x.id + '">⏱ ' + (x.midia_tipo === 'video' ? 'Vídeo' : 'Foto') + ' temporária · ' + (x.vista_em ? 'aberta ' + U.dataHora(x.vista_em) : 'não aberta') + ' — ver</button>';
        var oc = x.oculta_de && x.oculta_de.length ? '<span class="mu sm"> · 🙈 escondida por ' + x.oculta_de.length + '</span>' : '';
        return '<div class="bal' + (x.from_id === a ? ' eu' : '') + (x.audio ? ' com-aud' : '') + '">' + oc + fot + (x.audio ? FLAudio.bolha(x.audio, x.audio_ms) : '') + (x.texto ? U.esc(x.texto) : '') + '<small>' + U.dataHora(x.created_at) + '</small></div>';
      }).join('') : '<div class="vazio">Sem mensagens (podem ter sido apagadas com a conta).</div>') + '</div>';
      FL.preencher(box); FLAudio.preencher(sb, box);
      U.$$('[data-admtmp]', box).forEach(function (b) { b.onclick = function () {   /* ADM vê a temporária enquanto o arquivo existir (sem marcar como aberta) */
        sb.rpc('fl_abrir_temp', { p_id: b.dataset.admtmp }).then(function (r) { if (r.error) return aviso(/FL_TEMP_VISTA/.test(r.error.message || '') ? 'Já foi aberta e o arquivo foi apagado.' : FL.erro(r.error)); if (r.data.tipo === 'video') { var mv = modal('<video data-video="' + U.esc(r.data.path) + '" controls playsinline style="width:100%"></video>', { titulo: 'Vídeo temporário' }); FL.preencher(mv.el); } else FL.verFoto(r.data.path); });
      }; });
    }).catch(function (e) { U.$('.mdl-b', m.el).innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }

  /* ================= SEGURANÇA (prints, filtro de números, banidos) ================= */
  function abaSeguranca() {
    var mn = casca('Segurança', chips([['prints', '📵 Prints/gravações'], ['filtro', '🔢 Filtro (números/idade)'], ['suporte', '✉️ Suporte'], ['banidos', '⛔ E-mails banidos'], ['cpfs', '🪪 CPFs banidos']], S.seg, 's') + '<div id="lst">' + carreg + '</div>');
    U.$$('[data-s]', mn).forEach(function (b) { b.onclick = function () { S.seg = b.dataset.s; abaSeguranca(); }; });
    var el = U.$('#lst');
    if (S.seg === 'suporte') return abaSuporte(el);
    if (S.seg === 'cpfs') return abaCpfs(el);
    if (S.seg === 'banidos') {
      sb.from('fl_banned_emails').select('*').order('created_at', { ascending: false }).limit(500).then(function (r) {
        if (r.error) throw r.error; var l = r.data || [];
        el.innerHTML = '<div class="card"><div class="row"><input id="be" type="email" placeholder="Banir um e-mail manualmente"><button class="s r" id="bb" style="flex:0 0 auto">⛔ Banir</button></div><p class="mu sm">E-mail banido não consegue criar conta nem entrar.</p></div>' +
          (l.length ? '<div class="card">' + l.map(function (b) { return '<div class="between" style="padding:8px 0;border-top:1px solid var(--bd)"><div><b>' + U.esc(b.email) + '</b><div class="mu sm">' + U.dataHora(b.created_at) + (b.motivo ? ' · ' + U.esc(b.motivo) : '') + '</div></div><button class="s" data-ub="' + U.esc(b.email) + '">Desbanir</button></div>'; }).join('') + '</div>' : '<div class="vazio">Nenhum e-mail banido.</div>');
        U.$('#bb').onclick = function () { var e = U.$('#be').value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return aviso('E-mail inválido.'); dlg('Banir ' + e + ' para sempre?', 'Banir', true).then(function (ok) { if (ok) sb.rpc('fl_admin_ban_email', { p_email: e, p_motivo: 'banido manualmente' }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Banido.'); abaSeguranca(); }); }); };
        U.$$('[data-ub]', el).forEach(function (b) { b.onclick = function () { dlg('Desbanir ' + b.dataset.ub + '? A conta (se ainda existir) volta a entrar e é reaprovada.', 'Desbanir').then(function (ok) { if (ok) sb.rpc('fl_admin_unban', { p_email: b.dataset.ub }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Desbanido.'); abaSeguranca(); }); }); }; });
      }).catch(falha(el));
      return;
    }
    var tabela = S.seg === 'prints' ? 'fl_screen_events' : 'fl_filter_hits', prints = S.seg === 'prints';
    sb.from(tabela).select('*').order('created_at', { ascending: false }).limit(300).then(function (r) {
      if (r.error) throw r.error; var l = r.data || [], cont = {};
      var ultPlat = {};
      l.forEach(function (x) { cont[x.user_id] = (cont[x.user_id] || 0) + 1; if (!(x.user_id in ultPlat)) ultPlat[x.user_id] = x.plataforma; });
      return perfis(l.map(function (x) { return x.user_id; })).then(function (mp) {
        var ems = Object.keys(mp).map(function (id) { return (mp[id].email || '').toLowerCase(); }).filter(Boolean);
        return (prints && ems.length ? sb.from('fl_banned_emails').select('email').in('email', ems) : Promise.resolve({ data: [] })).then(function (rb) {
        var ban = {}; (rb.data || []).forEach(function (b) { ban[b.email] = 1; });
        var banido = function (id) { return !!(mp[id] && mp[id].email && ban[mp[id].email.toLowerCase()]); };
        var temPerfil = function (id) { return mp[id] && mp[id].apelido !== '(sem perfil)'; };
        /* Bloquear (temporário) / Desbloquear / Banir (permanente): iguais para IPHONE e ANDROID; só o ADM decide */
        var botoesAdm = function (id) {
          if (!prints || !mp[id]) return '';
          if (banido(id)) return ' <span class="tag e">⛔ BANIDO</span>';
          return (temPerfil(id) ? (mp[id].status === 'bloqueado' ? ' <span class="tag e">🚫 BLOQUEADO</span> <button class="s" data-dbq="' + id + '">↩️ Desbloquear</button>' : ' <button class="s r" data-bq="' + id + '">🚫 Bloquear</button>') : '') +
            ' <button class="s r" data-bn="' + id + '">⛔ Banir</button>';
        };
        var top = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a]; }).slice(0, 10);
        el.innerHTML = (prints ? '<div class="banner i">📸 <b>1.8: print e gravação de tela LIBERADOS.</b> O app não bloqueia, não avisa e não registra mais; a lista abaixo é só o histórico de antes.</div><div class="banner i">🛡️ <b>ANDROID — BLOQUEADO</b>: no app Android a tela fica preta (FLAG_SECURE) e o app registra o print (Android 14+) e a gravação (Android 15+).<br>⚠️ <b>IPHONE / NAVEGADOR — SUSPEITA (NÃO CONFIRMADO)</b>: lá não dá para bloquear nem detectar com certeza (no PC só atalhos de print do teclado); o print pode ter acontecido ou não.<br>Nada é bloqueado ou banido automaticamente: só o ADM decide.</div>' : '<div class="banner i">Tentativas de publicar números (texto, fotos ou vídeos) e imagens com crianças/menores (linhas "idade-…") barradas no aparelho. O banco também bloqueia números por conta própria.</div>') +
          (top.length ? '<div class="card"><h3>Quem mais tentou</h3>' + top.map(function (id) { return '<div class="between" style="padding:6px 0;flex-wrap:wrap;gap:6px"><span>' + nm(mp, id) + ' <span class="mu sm">' + U.esc((mp[id] || {}).email || '') + '</span></span><span><b>' + cont[id] + '</b>× ' + (temPerfil(id) ? '<button class="s" data-msg="' + id + '" data-tp="' + (prints ? (ultPlat[id] === 'ios-web' ? 'print_iphone' : 'print') : 'livre') + '">✉️ Enviar mensagem</button> ' : '') + (prints ? botoesAdm(id) : '<button class="s r" data-bn="' + id + '">⛔ Banir</button>') + '</span></div>'; }).join('') + '</div>' : '') +
          (l.length ? '<div class="card">' + l.map(function (x) {
            var rot = prints ? FL.rotuloPlataforma(x.plataforma) : null;
            return '<div class="seg-item" style="padding:8px 0;border-top:1px solid var(--bd)">' + (rot ? '<div class="plat ' + rot.cls + '">' + U.esc(rot.txt) + '</div>' : '') + '<b>' + nm(mp, x.user_id) + '</b> <span class="mu sm">' + U.dataHora(x.created_at) + '</span><br><span class="sm">' + (prints ? (x.tipo === 'gravacao' ? '🎥 Gravação de tela' : '📸 Print') + (x.tela ? ' · tela: ' + U.esc(x.tela) : '') : U.esc(x.onde) + ': <code>' + U.esc(x.trecho || '') + '</code>') + '</span><div class="wrap" style="margin-top:6px">' + (temPerfil(x.user_id) ? '<button class="s" data-msg="' + x.user_id + '" data-tp="' + (prints ? (x.plataforma === 'ios-web' ? 'print_iphone' : 'print') : 'livre') + '">✉️ Enviar mensagem</button>' : '') + botoesAdm(x.user_id) + '</div></div>';
          }).join('') + '</div>' : '<div class="vazio">Nada registrado.</div>');
        U.$$('[data-bn]', el).forEach(function (b) { b.onclick = function () { banir(mp[b.dataset.bn] || { id: b.dataset.bn }, abaSeguranca); }; });
        U.$$('[data-bq]', el).forEach(function (b) { b.onclick = function () { bloquearConta(mp[b.dataset.bq], true); }; });
        U.$$('[data-dbq]', el).forEach(function (b) { b.onclick = function () { bloquearConta(mp[b.dataset.dbq], false); }; });
        U.$$('[data-msg]', el).forEach(function (b) { b.onclick = function () { enviarMensagem(mp[b.dataset.msg], b.dataset.tp || (prints ? 'print' : 'livre')); }; });
        });
      });
    }).catch(falha(el));
  }
  /* bloqueio temporário (reversível) pelo servidor: fl_admin_bloquear só aceita ADM */
  function bloquearConta(c, bloquear) {
    if (!c) return;
    var nome = c.apelido || c.email || 'esta conta';
    dlg(bloquear ? 'Bloquear ' + nome + '? Suspensão temporária: o perfil não consegue usar o app até vocês desbloquearem. O e-mail NÃO é banido.' : 'Desbloquear ' + nome + '? O perfil volta a usar o app.', bloquear ? 'Bloquear' : 'Desbloquear', bloquear).then(function (ok) {
      if (!ok) return;
      sb.rpc('fl_admin_bloquear', { p_user: c.id, p_bloquear: bloquear }).then(function (r) {
        if (r.error) return aviso(FL.erro(r.error));
        toast(bloquear ? 'Conta bloqueada.' : 'Conta desbloqueada.'); abaSeguranca();
      });
    });
  }

  /* ================= FIRELOVE SUPORTE (1.4): mensagens oficiais para o perfil ================= */
  var MODELOS = {
    print_iphone: 'Aviso: identificamos uma possível tentativa de print ou gravação de tela no seu iPhone. Lembramos que é proibido registrar o conteúdo de outros perfis. Se repetir, sua conta pode ser bloqueada.',
    print: '⚠️ Aviso: detectamos tentativa de print/gravação de tela na conta de vocês. Isso é proibido no FireLove (Termos, item 5) para proteger a privacidade dos outros perfis. A tentativa ficou registrada. Se acontecer de novo, a conta pode ser banida.',
    ultimo: '⛔ Último aviso antes do banimento: registramos novas violações das regras do FireLove na conta de vocês. Na próxima violação, a conta será banida e o e-mail bloqueado para sempre.',
    livre: ''
  };
  function enviarMensagem(c, modelo) {
    if (!c || !c.id) return aviso('Perfil não encontrado.');
    modelo = MODELOS.hasOwnProperty(modelo) ? modelo : 'print';
    var m = modal('<div id="shist" class="sup-hist"><span class="spin"></span></div>' +
      '<label>Modelo</label><div class="wrap" id="smod">' + [['print', '📵 Aviso de print/gravação'], ['print_iphone', '📱 Suspeita no iPhone'], ['ultimo', '⛔ Último aviso'], ['livre', '✍️ Texto livre']].map(function (x) { return '<button class="chip' + (x[0] === modelo ? ' on' : '') + '" data-md="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<label>Mensagem (o perfil vê como <b>FireLove Suporte ✔ OFICIAL</b>, com aviso na próxima abertura do app até tocar "Li e entendi")</label><textarea id="stx" maxlength="2000" style="min-height:130px">' + U.esc(MODELOS[modelo]) + '</textarea>' +
      '<button class="b" id="senv">✉️ Enviar</button>', { titulo: 'Mensagem para ' + (c.apelido || 'perfil') });
    var hist = function () {
      sb.from('fl_support_msgs').select('*').eq('user_id', c.id).order('created_at', { ascending: false }).limit(20).then(function (r) {
        var l = (r.data || []).reverse(), box = U.$('#shist', m.el); if (!box) return;
        box.innerHTML = l.length ? l.map(function (x) {
          return '<div class="sup-msg' + (x.de_adm ? '' : ' resp') + '"><b class="sm">' + (x.de_adm ? '🔥 Suporte' : '💬 ' + U.esc(c.apelido || 'Perfil')) + '</b><p>' + U.esc(x.texto) + '</p><span class="mu sm">' + U.dataHora(x.created_at) + (x.de_adm ? (x.lida_em ? ' · ✓ Li e entendi em ' + U.dataHora(x.lida_em) : ' · ainda não confirmou') : '') + '</span></div>';
        }).join('') : '<p class="mu sm">Nenhuma mensagem com este perfil ainda.</p>';
        var resp = l.filter(function (x) { return !x.de_adm && !x.lida_em; }).map(function (x) { return x.id; });
        if (resp.length) sb.from('fl_support_msgs').update({ lida_em: new Date().toISOString() }).in('id', resp).then(function () {});
      });
    };
    hist();
    U.$$('[data-md]', m.el).forEach(function (b) { b.onclick = function () { U.$$('[data-md]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); U.$('#stx', m.el).value = MODELOS[b.dataset.md]; m.modelo = b.dataset.md; U.$('#stx', m.el).focus(); }; });
    m.modelo = modelo;
    U.$('#senv', m.el).onclick = function () {
      var t = U.$('#stx', m.el).value.trim(); if (!t) return toast('Escreva a mensagem.');
      U.$('#senv', m.el).disabled = true;
      sb.from('fl_support_msgs').insert({ user_id: c.id, de_adm: true, modelo: m.modelo, texto: t }).then(function (r) {
        U.$('#senv', m.el).disabled = false;
        if (r.error) return aviso(FL.erro(r.error));
        toast('Mensagem enviada ao perfil.'); U.$('#stx', m.el).value = ''; hist();
      });
    };
  }
  /* lista de conversas do Suporte (respostas dos casais em destaque) */
  function abaSuporte(el) {
    sb.from('fl_support_msgs').select('id,user_id,de_adm,texto,lida_em,created_at').order('created_at', { ascending: false }).limit(300).then(function (r) {
      if (r.error) throw r.error;
      var por = {}, ordem = [];
      (r.data || []).forEach(function (x) { if (!por[x.user_id]) { por[x.user_id] = { ult: x, resp: 0, pend: 0 }; ordem.push(x.user_id); } if (!x.de_adm && !x.lida_em) por[x.user_id].resp++; if (x.de_adm && !x.lida_em) por[x.user_id].pend++; });
      return perfis(ordem).then(function (mp) {
        el.innerHTML = '<div class="banner i">Mensagens oficiais "FireLove Suporte". Para mandar uma nova, use ✉️ em Perfis, Prints/gravações ou Filtro. Os perfis podem responder.</div>' +
          (ordem.length ? '<div class="card">' + ordem.map(function (id) {
            var o = por[id];
            return '<div class="between" style="padding:8px 0;border-top:1px solid var(--bd);cursor:pointer" data-sup="' + id + '"><div style="min-width:0"><b>' + nm(mp, id) + '</b>' + (o.resp ? ' <span class="tag e">' + o.resp + ' resposta(s) nova(s)</span>' : '') + (o.pend ? ' <span class="tag w">não confirmou</span>' : '') +
              '<div class="mu sm" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (o.ult.de_adm ? 'Suporte: ' : 'Perfil: ') + U.esc(o.ult.texto) + '</div></div><span class="mu sm">' + U.quando(o.ult.created_at) + '</span></div>';
          }).join('') + '</div>' : '<div class="vazio">Nenhuma mensagem enviada ainda.</div>');
        U.$$('[data-sup]', el).forEach(function (d) { d.onclick = function () { enviarMensagem(mp[d.dataset.sup] || { id: d.dataset.sup }, 'livre'); }; });
      });
    }).catch(falha(el));
  }
  /* aviso no painel aberto: tentativa nova de print/gravação, com o rótulo da plataforma (só aviso; nada automático) */
  var PR_VISTOS = null;
  function conferirPrints() {
    return sb.from('fl_screen_events').select('id,user_id,tipo,plataforma').gt('created_at', new Date(Date.now() - 864e5).toISOString()).order('created_at', { ascending: false }).limit(200).then(function (r) {
      var l = r.data || [], primeira = PR_VISTOS === null; if (primeira) PR_VISTOS = {};
      var novos = l.filter(function (x) { return !PR_VISTOS[x.id]; }); l.forEach(function (x) { PR_VISTOS[x.id] = 1; });
      if (primeira || !novos.length) return;
      var rot = FL.rotuloPlataforma(novos[0].plataforma);
      var txt = (novos[0].tipo === 'gravacao' ? '🎥 Gravação de tela' : '📸 Print') + ' — ' + rot.txt + (novos.length > 1 ? ' (+' + (novos.length - 1) + ')' : '');
      tocarSom(); if (NATIVE) { try { FLNative.alerta(); } catch (e) {} }
      try { if (!NATIVE && window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('FireLove Admin', { body: txt, icon: 'icon-admin-192.png' }); } catch (e) {}
      var b = document.createElement('div'); b.className = 'alerta-pag pr-' + rot.cls; b.innerHTML = '<b>' + U.esc(txt) + '</b><span class="mu sm">Tentativa registrada — toque para ver em Segurança (o ADM decide)</span>';
      b.onclick = function () { b.remove(); S.seg = 'prints'; abrir('seguranca'); };
      document.body.appendChild(b); setTimeout(function () { if (b.parentNode) b.remove(); }, 20000);
      if (S.tab === 'seguranca' && S.seg === 'prints' && !document.querySelector('.mdl')) abaSeguranca();
    }).catch(function () {});
  }
  var SUP_VISTOS = null;
  function conferirSuporte() {
    return sb.from('fl_support_msgs').select('id,user_id').eq('de_adm', false).is('lida_em', null).limit(200).then(function (r) {
      var ids = (r.data || []).map(function (x) { return x.id; }), primeira = SUP_VISTOS === null; if (primeira) SUP_VISTOS = {};
      var novos = ids.filter(function (id) { return !SUP_VISTOS[id]; }); ids.forEach(function (id) { SUP_VISTOS[id] = 1; });
      if (primeira || !novos.length) return;
      tocarSom(); if (NATIVE) { try { FLNative.alerta(); } catch (e) {} }
      var b = document.createElement('div'); b.className = 'alerta-pag'; b.innerHTML = '<b>✉️ ' + novos.length + ' resposta(s) nova(s) ao Suporte</b><span class="mu sm">Toque para ver</span>';
      b.onclick = function () { b.remove(); S.seg = 'suporte'; abrir('seguranca'); };
      document.body.appendChild(b); setTimeout(function () { if (b.parentNode) b.remove(); }, 20000);
    }).catch(function () {});
  }

  /* ================= PAGAMENTOS ================= */
  var NOMEPG = { pendente: 'Gerado (não pago)', aguardando: 'Cliente disse que pagou', pago: 'Pago', cancelado: 'Cancelado', estornado: 'Estornado' };
  function abaPagamentos() {
    var mn = casca('Pagamentos', '<div class="card">' + chips([['abertos', 'Em aberto'], ['aguardando', 'Disseram que pagaram'], ['pago', 'Pagos'], ['cancelado', 'Cancelados/estornados'], ['todos', 'Todos']], S.filtroPag, 'f') +
      '<input id="bq" placeholder="Buscar perfil ou código do pedido"></div><div id="lst">' + carreg + '</div>');
    U.$$('[data-f]', mn).forEach(function (b) { b.onclick = function () { S.filtroPag = b.dataset.f; abaPagamentos(); }; });
    var q = sb.from('fl_payments').select('*').order('created_at', { ascending: false }).limit(300);
    if (S.filtroPag === 'abertos') q = q.in('status', ['pendente', 'aguardando']);
    else if (S.filtroPag === 'cancelado') q = q.in('status', ['cancelado', 'estornado']);
    else if (S.filtroPag !== 'todos') q = q.eq('status', S.filtroPag);
    q.then(function (r) {
      if (r.error) throw r.error;
      var todos = r.data || [];
      var desenhar = function () {
        var b = (U.$('#bq').value || '').trim().toLowerCase();
        var l = todos.filter(function (p) { return !b || (p.apelido || '').toLowerCase().indexOf(b) >= 0 || (p.txid || '').toLowerCase().indexOf(b) >= 0; });
        U.$('#lst').innerHTML = l.length ? '<div class="lista2">' + l.map(function (p) {
          var tg = { pendente: 'g', aguardando: 'w', pago: 'ok', cancelado: 'g', estornado: 'e' }[p.status];
          return '<div class="card"><div class="between"><b>' + U.esc(p.apelido || 'perfil excluído') + '</b><span class="tag ' + tg + '">' + NOMEPG[p.status] + '</span></div>' +
            '<div>' + U.esc(p.plano_nome) + ' · <b>' + U.money(p.valor) + '</b> · ' + p.dias + ' dias</div><div class="mu sm">Pedido ' + U.esc(p.txid) + ' · ' + (p.metodo === 'cupom' ? 'cupom 100%' : 'PIX manual') + '</div>' + (p.cupom ? '<div class="mu sm">🏷️ Cupom ' + U.esc(p.cupom) + ': ' + U.money(p.valor_original) + ' − ' + U.money(p.desconto) + ' = <b>' + U.money(p.valor) + '</b> (valor real)</div>' : '') +
            '<div class="mu sm">Criado ' + U.dataHora(p.created_at) + (p.informado_em ? ' · avisou pagamento ' + U.dataHora(p.informado_em) : '') + (p.comprovante_em ? ' · 📎 comprovante ' + U.dataHora(p.comprovante_em) : '') + (p.pago_em ? ' · pago ' + U.dataHora(p.pago_em) : '') + '</div>' + (p.obs ? '<div class="mu sm">' + U.esc(p.obs) + '</div>' : '') +
            '<div class="wrap" style="margin-top:8px">' + (p.status === 'pendente' || p.status === 'aguardando' ? '<button class="s p" data-ok="' + p.id + '">✓ Confirmar pagamento</button><button class="s" data-cn="' + p.id + '">Cancelar</button>' : '') +
            (p.status === 'pago' ? '<button class="s r" data-es="' + p.id + '">Estornar</button>' : '') +
            (p.comprovante ? '<button class="s" data-cv="' + p.id + '">📎 Ver comprovante</button>' : '') + '</div></div>';
        }).join('') + '</div>' : '<div class="vazio">Nenhum pagamento.</div>';
        var pg = function (id) { return todos.filter(function (x) { return x.id === id; })[0]; };
        U.$$('[data-ok]').forEach(function (bt) { bt.onclick = function () { var p = pg(bt.dataset.ok); dlg('Confirmar ' + U.money(p.valor) + ' de ' + (p.apelido || '') + '?\n\nConfira no seu banco se o PIX (pedido ' + p.txid + ') caiu. O Premium de ' + p.dias + ' dias é liberado na hora.', 'Confirmar e liberar').then(function (ok) { if (ok) sb.rpc('fl_confirm_payment', { p_id: p.id }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Pago! Premium liberado.'); abaPagamentos(); }); }); }; });
        U.$$('[data-cn]').forEach(function (bt) { bt.onclick = function () { dlg('Cancelar este pedido?', 'Cancelar pedido', true, 'Voltar').then(function (ok) { if (ok) sb.rpc('fl_cancel_payment', { p_id: bt.dataset.cn, p_estornar: false }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); abaPagamentos(); }); }); }; });
        U.$$('[data-cv]').forEach(function (bt) { bt.onclick = function () { verComprovante(pg(bt.dataset.cv)); }; });
        U.$$('[data-es]').forEach(function (bt) { bt.onclick = function () { var p = pg(bt.dataset.es); dlg('Marcar como estornado? Os ' + p.dias + ' dias de Premium deste pagamento são retirados. (A devolução do dinheiro você faz no seu banco.)', 'Estornar', true, 'Voltar').then(function (ok) { if (ok) sb.rpc('fl_cancel_payment', { p_id: p.id, p_estornar: true }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); abaPagamentos(); }); }); }; });
      };
      U.$('#bq').oninput = desenhar; desenhar();
    }).catch(falha(U.$('#lst')));
  }

  function verComprovante(p) {
    if (!p || !p.comprovante) return;
    carregando(true, 'Abrindo comprovante...');
    sb.storage.from('fl-comprovantes').createSignedUrl(p.comprovante, 600).then(function (r) {
      carregando(false);
      if (r.error) throw r.error;
      var url = r.data.signedUrl, pdf = /\.pdf$/i.test(p.comprovante);
      var m = modal('<p class="mu sm" style="margin:0 0 8px">' + U.esc(p.apelido || '') + ' · ' + U.esc(p.plano_nome) + ' · ' + U.money(p.valor) + ' · pedido ' + U.esc(p.txid) + '<br>Enviado ' + U.dataHora(p.comprovante_em) + '</p>' +
        (pdf ? '<button class="b" id="cvp">📄 Abrir PDF</button>' : '<img src="' + U.esc(url) + '" style="width:100%;border-radius:10px;background:#fff">'), { titulo: '📎 Comprovante' });
      if (pdf) U.$('#cvp', m.el).onclick = function () { if (NATIVE && FLNative.abrir) FLNative.abrir(url); else window.open(url, '_blank'); };
    }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
  }

  /* ================= AVISO DE PAGAMENTO NOVO =================
     Painel aberto (APK, web, iPhone): Supabase Realtime (UPDATE em fl_payments com status 'aguardando') + conferência
     a cada 60 s. Mostra alerta na tela + som; no APK também notificação do Android (FLNative.notificar).
     APK fechado: PagamentosJob nativo a cada ~15 min (token de aparelho registrado abaixo). */
  var VISTOS = {}, somCtx = null, vigiando = false;
  try { VISTOS = JSON.parse(SafeLS.getItem('fl-adm-vistos') || '{}') || {}; } catch (e) { VISTOS = {}; }
  function marcarVisto(id) {
    VISTOS[id] = Date.now();
    var ks = Object.keys(VISTOS); if (ks.length > 200) ks.sort(function (a, b) { return VISTOS[a] - VISTOS[b]; }).slice(0, ks.length - 200).forEach(function (k) { delete VISTOS[k]; });
    SafeLS.setItem('fl-adm-vistos', JSON.stringify(VISTOS));
  }
  function destravarSom() { try { if (!somCtx) { var C = window.AudioContext || window.webkitAudioContext; if (C) somCtx = new C(); } if (somCtx && somCtx.state === 'suspended') somCtx.resume(); } catch (e) {} }
  ['touchstart', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, destravarSom, { passive: true }); });
  function tocarSom() {
    destravarSom(); if (!somCtx) return;
    try {
      [[880, 0], [1175, 0.18], [1568, 0.36]].forEach(function (n) {
        var o = somCtx.createOscillator(), g = somCtx.createGain(), t = somCtx.currentTime + n[1];
        o.type = 'sine'; o.frequency.value = n[0]; o.connect(g); g.connect(somCtx.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.start(t); o.stop(t + 0.32);
      });
    } catch (e) {}
  }
  function textoPagamento(p) { return '💰 Novo pagamento: ' + (p.apelido || 'perfil') + ' – ' + U.money(p.valor) + ' (' + (p.plano_nome || '') + ')'; }
  function novoPagamento(p, silencioso) {
    if (!p || !p.id || p.status !== 'aguardando' || VISTOS[p.id]) return;
    marcarVisto(p.id);
    if (silencioso) return;
    var txt = textoPagamento(p);
    tocarSom();
    if (NATIVE) { try { FLNative.alerta(); } catch (e) {} try { if (FLNative.notificar) FLNative.notificar(p.id, 'FireLove Admin', txt); } catch (e) {} }
    else if (navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) {} }
    try { if (!NATIVE && window.Notification && Notification.permission === 'granted' && document.hidden) new Notification('FireLove Admin', { body: txt, icon: 'icon-admin-192.png' }); } catch (e) {}
    var b = document.createElement('div');
    b.className = 'alerta-pag'; b.innerHTML = '<b>' + U.esc(txt) + '</b><span class="mu sm">Toque para ver em Pagamentos</span>';
    b.onclick = function () { b.remove(); S.filtroPag = 'aguardando'; abrir('pagamentos'); };
    document.body.appendChild(b); setTimeout(function () { if (b.parentNode) b.remove(); }, 20000);
    if (S.tab === 'pagamentos' && !document.querySelector('.mdl')) abaPagamentos();
  }
  function conferirPagamentos(silencioso) {
    return sb.from('fl_payments').select('id,apelido,plano_nome,valor,status,informado_em').eq('status', 'aguardando')
      .gt('informado_em', new Date(Date.now() - 3 * 864e5).toISOString()).order('informado_em', { ascending: true }).limit(50)
      .then(function (r) { (r.data || []).forEach(function (p) { novoPagamento(p, silencioso); }); });
  }
  function vigiarPagamentos() {
    if (vigiando) return; vigiando = true;
    var primeira = !SafeLS.getItem('fl-adm-vistos');
    conferirPagamentos(primeira).catch(function () {}).then(function () {   // 1ª vez neste aparelho: o que já estava aguardando não toca
      SafeLS.setItem('fl-adm-vistos', JSON.stringify(VISTOS));
      sb.channel('fl-adm-pagamentos').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'fl_payments', filter: 'status=eq.aguardando' },
        function (ev) { novoPagamento(ev.new); }).subscribe();
      setInterval(function () { if (S.logado) { conferirPagamentos(false); conferirRevisao(); conferirSuporte(); conferirPrints(); } }, 60000);
      conferirRevisao(); conferirSuporte(); conferirPrints();
      document.addEventListener('visibilitychange', function () { if (!document.hidden && S.logado) conferirPagamentos(false); });
    });
  }
  window.flAbrirAba = function (t) { if (S.logado) { if (t === 'pagamentos') S.filtroPag = 'aguardando'; abrir(t); } else S.tab = t; };
  window.flNotifMudou = function () { if (S.tab === 'ajustes') abaAjustes(); };
  function avisosInfo() { try { return JSON.parse(FLNative.avisosInfo()); } catch (e) { return null; } }
  /* APK admin: registra este celular para a checagem com o app fechado (token próprio, não o login) */
  function ativarAvisosAparelho(forcar) {
    if (!NATIVE || !FLNative.avisosAtivar) return Promise.resolve(false);
    if (!forcar && FLNative.avisosToken()) return Promise.resolve(true);
    return sb.rpc('fl_admin_device_register', { p_nome: 'Android ' + (FLNative.versao ? FLNative.versao() : '') }).then(function (r) {
      if (r.error || !r.data) return false;
      FLNative.avisosAtivar(r.data, FL_CFG.url, FL_CFG.key); return true;
    });
  }
  function desativarAvisosAparelho() {
    if (!NATIVE || !FLNative.avisosToken) return Promise.resolve();
    var t = FLNative.avisosToken(); FLNative.avisosDesativar();
    return t ? sb.rpc('fl_admin_device_revoke', { p_token: t }).then(function () {}, function () {}) : Promise.resolve();
  }
  /* 1.8.6: avisos dos perfis (sino + celular). fl_settings.avisos_celular (popup/notificação do sistema), avisos_push (com o app
     fechado, Web Push grátis via Edge Function fl-push) e avisos_off (tipos desligados para todos; cada perfil também escolhe os seus). */
  var AV_TIPOS_ADM = [['mensagem', '💬 Mensagem nova no chat'], ['curtida', '❤️ Curtida em foto/vídeo/postagem'], ['comentario', '💭 Comentário na postagem'], ['curtida_com', '👍 Curtida no comentário'],
    ['resposta', '↩️ Resposta a comentário'], ['mencao', '@ Marcação com @'], ['seguidor', '👥 Novo seguidor'], ['curtida_perfil', '💘 Curtida no perfil']];
  function cardAvisosPerfis(c) {
    var off = c.avisos_off || [];
    return '<div class="card"><h3>🔔 Avisos para os perfis</h3><p class="mu sm">O sino 🔔 do app mostra mensagens, curtidas, comentários, respostas, marcações e novos seguidores (agrupados, sem repetir, nunca de quem está bloqueado). Cada perfil também liga/desliga os seus no sino › ⚙️ Ajustes.</p>' +
      AV_TIPOS_ADM.map(function (t) { return '<label style="display:flex;color:var(--tx)"><input type="checkbox" data-avt="' + t[0] + '"' + (off.indexOf(t[0]) < 0 ? ' checked' : '') + '>' + t[1] + '</label>'; }).join('') +
      '<label style="display:flex;color:var(--tx);margin-top:10px"><input type="checkbox" id="avcel"' + (c.avisos_celular !== false ? ' checked' : '') + '>Aviso na tela do celular/computador (notificação do sistema)</label>' +
      '<label style="display:flex;color:var(--tx)"><input type="checkbox" id="avpush"' + (c.avisos_push !== false ? ' checked' : '') + '>Também com o app FECHADO (Web Push grátis)</label>' +
      '<p class="mu sm">Funciona no Chrome/Edge/Firefox (Android e PC) e no iPhone com o FireLove na Tela de Início (iOS 16.4+), depois que o perfil toca em "Ativar avisos". No APK Android os avisos aparecem dentro do app (sino, contador, vibração); notificação na barra do Android pelo APK precisa de um APK novo.</p></div>';
  }
  function ligarAvisosPerfis(c) {
    var salvar = function (campo, val, el, voltar) {
      var o = {}; o[campo] = val;
      sb.from('fl_settings').update(o).eq('id', 1).then(function (x) { if (x.error) { voltar(); return aviso(FL.erro(x.error)); } c[campo] = val; toast('Avisos atualizados.'); });
    };
    U.$$('[data-avt]').forEach(function (el) {
      el.onchange = function () {
        var off = (c.avisos_off || []).filter(function (x) { return x !== el.dataset.avt; }); if (!el.checked) off.push(el.dataset.avt);
        salvar('avisos_off', off, el, function () { el.checked = !el.checked; });
      };
    });
    U.$('#avcel').onchange = function () { var el = this; salvar('avisos_celular', el.checked, el, function () { el.checked = !el.checked; }); };
    U.$('#avpush').onchange = function () { var el = this; salvar('avisos_push', el.checked, el, function () { el.checked = !el.checked; }); };
  }
  function cardAvisos() {
    if (NATIVE && FLNative.avisosInfo) {
      var i = avisosInfo() || {};
      return '<div class="card"><h3>🔔 Avisos de pagamento neste celular</h3>' +
        '<p>' + (i.ativo ? (i.permitido ? '<span class="tag ok">Ligado</span>' : '<span class="tag e">Notificações bloqueadas no Android</span>') : '<span class="tag w">Desligado</span>') + '</p>' +
        '<p class="mu sm">Com o painel aberto o aviso é na hora. Com o app fechado o Android confere a cada ~15 min (economia de bateria pode atrasar mais; se o aviso não vier, tire o FireLove Admin da otimização de bateria).' + (i.ultima ? ' Última conferência: ' + U.dataHora(i.ultima) + '.' : '') + '</p>' +
        (i.ativo && !i.permitido ? '<button class="b" id="avp">Permitir notificações</button>' : '') +
        (i.ativo ? '<button class="b b2" id="avt">Testar aviso</button><button class="b b3" id="avd">Desligar avisos</button>' : '<button class="b" id="ava">Ligar avisos</button>') + '</div>';
    }
    return '<div class="card"><h3>🔔 Avisos de pagamento</h3><p class="mu sm">Com este painel aberto, quando um perfil tocar em "Já paguei" aparece um alerta na tela com som. Com o painel fechado não há aviso no iPhone/navegador — para isso use o APK do painel no Android.</p><button class="b b2" id="avs">🔊 Testar som</button>' +
      (window.Notification && Notification.permission === 'default' ? '<button class="b" id="avn">Permitir notificações deste navegador</button>' : '') + '</div>';
  }
  function ligarCardAvisos() {
    var on = function (id, fn) { var e = U.$(id); if (e) e.onclick = fn; };
    on('#avp', function () { FLNative.pedirNotificacoes(); });
    on('#avt', function () { FLNative.testarAviso(); toast('Aviso de teste enviado.'); });
    on('#ava', function () { ativarAvisosAparelho(true).then(function (ok) { if (!ok) return aviso('Não consegui ligar os avisos agora.'); if (!(avisosInfo() || {}).permitido) FLNative.pedirNotificacoes(); toast('Avisos ligados.'); abaAjustes(); }); });
    on('#avd', function () { desativarAvisosAparelho().then(function () { toast('Avisos desligados.'); abaAjustes(); }); });
    on('#avs', function () { tocarSom(); });
    on('#avn', function () { Notification.requestPermission().then(function () { abaAjustes(); }); });
  }
  function soDigitosWhats(v) {
    var d = String(v || '').replace(/[^0-9]/g, '');
    if (!d) return '';
    if (d.length === 10 || d.length === 11) d = '55' + d;   // DDD + número: Brasil
    return d;
  }

  /* ================= PLANOS ================= */
  /* "29,90", "1.234,56", "29.90" -> número (antes "29.90" virava 2990) */
  function precoBR(t) { t = String(t || '').replace(/R\$|\s/g, ''); if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); else if (!/^\d+\.\d{1,2}$/.test(t)) t = t.replace(/\./g, ''); return /^\d+(\.\d{1,2})?$/.test(t) ? parseFloat(t) : NaN; }
  function abaPlanos() {
    var mn = casca('Planos', carreg);
    sb.from('fl_plans').select('*').order('ordem').then(function (r) {
      if (r.error) throw r.error;
      var l = r.data || [];
      mn.innerHTML = '<div class="banner i">Os perfis veem só os planos ativos. Alterar preço não muda pedidos já gerados. Os valores salvos aqui são os que vão no 🎬 comercial.</div>' + l.map(function (p) {
        return '<div class="card" data-p="' + U.esc(p.id) + '"><div class="row"><div><label>Nome</label><input class="pn" value="' + U.esc(p.nome) + '"></div><div style="flex:0 0 90px"><label>Dias</label><input class="pd" type="number" value="' + p.dias + '"></div><div style="flex:0 0 110px"><label>Preço R$</label><input class="pp" inputmode="decimal" value="' + Number(p.preco).toFixed(2).replace('.', ',') + '"></div></div>' +
          '<div class="between" style="margin-top:10px"><label style="display:flex;margin:0;color:var(--tx)"><input type="checkbox" class="pa"' + (p.ativo ? ' checked' : '') + '>Ativo</label><div class="row" style="flex:0 0 auto"><button class="s r" data-del>Excluir</button><button class="s p" data-sv>Salvar</button></div></div></div>';
      }).join('') + '<button class="b b2" id="pnv">➕ Novo plano</button><div id="cupAdm"></div>';
      cardCupons(U.$('#cupAdm', mn));
      U.$$('[data-p]', mn).forEach(function (el) {
        var id = el.dataset.p;
        U.$('[data-sv]', el).onclick = function () {
          var d = { nome: U.$('.pn', el).value.trim(), dias: parseInt(U.$('.pd', el).value, 10), preco: precoBR(U.$('.pp', el).value), ativo: U.$('.pa', el).checked };
          if (!d.nome || !(d.dias > 0) || !(d.preco > 0)) return aviso('Preencha nome, dias e preço.');
          sb.from('fl_plans').update(d).eq('id', id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Plano salvo.'); abaPlanos(); });
        };
        U.$('[data-del]', el).onclick = function () { dlg('Excluir este plano? (Para só esconder, desmarque "Ativo".)', 'Excluir', true).then(function (ok) { if (ok) sb.from('fl_plans').delete().eq('id', id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); abaPlanos(); }); }); };
      });
      U.$('#pnv').onclick = function () {
        perguntar('Novo plano', [{ id: 'n', rotulo: 'Nome (ex.: Semestral)' }, { id: 'd', rotulo: 'Dias', tipo: 'number' }, { id: 'p', rotulo: 'Preço R$ (ex.: 35,90)' }], 'Criar').then(function (v) {
          if (!v) return; var d = { id: 'p' + Date.now().toString(36), nome: v.n.trim(), dias: parseInt(v.d, 10), preco: precoBR(v.p), ativo: true, ordem: l.length + 1 };
          if (!d.nome || !(d.dias > 0) || !(d.preco > 0)) return aviso('Preencha nome, dias e preço.');
          sb.from('fl_plans').insert(d).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); abaPlanos(); });
        });
      };
    }).catch(falha(mn));
  }

  /* ================= AJUSTES ================= */

  /* ================= 1.8.8: FEED DO ADM + COMENTÁRIOS OFICIAIS =================
     Postagens mais recentes de todos os perfis (como a aba "Todos" do app; o RLS do ADM mostra todas, menos temporárias vencidas),
     com fotos/carrossel/vídeo. O ADM lê os comentários e comenta/responde como identidade OFICIAL (RPC fl_adm_comentar:
     nome e foto de Ajustes › "Comentários oficiais"). No app esse nome/foto não abre perfil nenhum. */
  var SELO_OF = '<span class="selo-of mini">✔ OFICIAL</span>';
  function admNome() { var n = ((S.cfgAdm || {}).adm_nome || '').trim(); return n || 'FireLove Suporte'; }
  function admFoto() { var f = (S.cfgAdm || {}).adm_foto; return f && /^https:\/\//.test(f) ? f : 'adm-avatar.jpg'; }
  function admAvatar(cls) { return '<img class="' + (cls || 'av') + ' av-of" alt="" src="' + U.esc(admFoto()) + '" onerror="this.onerror=null;this.src=\'adm-avatar.jpg\'">'; }
  function carregarCfgAdm() { return sb.from('fl_settings').select('adm_nome,adm_foto').eq('id', 1).single().then(function (r) { S.cfgAdm = r.data || {}; return S.cfgAdm; }); }
  function abaFeedAdm(el) {
    var lim = S.feedAdmLim || 20;
    Promise.all([carregarCfgAdm(), sb.from('fl_posts').select('id,user_id,oficial,texto,midia,midias,thumb,tipo,visibilidade,revisao,created_at,expira_em,autor:fl_profiles!fl_posts_user_id_fkey(id,apelido,fotos,premium_until,status,tipo,cidade,uf),fl_comments(count),fl_post_likes(count)').order('created_at', { ascending: false }).limit(lim)]).then(function (rs) {
      var r = rs[1]; if (r.error) throw r.error;
      var l = (r.data || []).filter(function (p) { if (p.oficial) p.autor = { id: null, apelido: admNome(), fotos: [], oficial: true }; return p.autor; });
      el.innerHTML = cardNovaOficial() + '<div class="banner i">Feed de todos os perfis (mais recentes). Seus comentários aparecem no app como <b>' + U.esc(admNome()) + ' ' + SELO_OF + '</b>, com a foto de Ajustes › Comentários oficiais. O nome e a foto não abrem perfil. Quem recebe o comentário ou a resposta ganha o aviso no sino. Números viram * (mesma regra dos perfis).</div>' +
        (l.length ? l.map(cardFeedAdm).join('') + (l.length >= lim ? '<button class="b b2" id="fdmais">Carregar mais</button>' : '') : '<div class="vazio">Nenhuma postagem.</div>');
      FL.preencher(el);
      ligarNovaOficial(el, function () { abaFeedAdm(el); });
      l.forEach(function (p) {
        var pc = U.$('.post[data-p="' + p.id + '"]', el); if (!pc) return;
        if (p.oficial) ligarOficialAcoes(pc, p, function () { abaFeedAdm(el); });
        U.$$('.car', pc).forEach(function (car) { car.flVer = function (k) { FL.verMidias(FL.midiasDe(p), k, null, p.oficial ? false : p.autor.apelido); }; });
        var bc = U.$('[data-fc]', pc), box = U.$('.coms', pc);
        bc.onclick = function () { if (box.innerHTML) { box.innerHTML = ''; return; } comentariosAdm(box, p, function (n) { U.$('span', bc).textContent = n; }); };
      });
      if (U.$('#fdmais', el)) U.$('#fdmais', el).onclick = function () { S.feedAdmLim = lim + 20; abaFeedAdm(el); };
    }).catch(falha(el));
  }
  function cardFeedAdm(p) {
    var a = p.autor, ms = FL.midiasDe(p), nl = (p.fl_post_likes[0] || {}).count || 0, nc = (p.fl_comments[0] || {}).count || 0, midia = '';
    if (ms.length > 1) midia = FL.carHtml(ms.map(function (x, k) { return x.t === 'video' ? '<video data-video="' + U.esc(x.p) + '" controls playsinline preload="metadata" class="car-m"></video>' : '<img class="car-m" alt="" data-foto="' + U.esc(x.p) + '" data-car-ver="' + k + '">'; }), { cls: 'pm' });
    else if (p.midia) midia = p.tipo === 'video' ? '<video data-video="' + U.esc(p.midia) + '" controls playsinline preload="metadata" class="pmid"></video>' : '<img class="pmid" alt="" data-foto="' + U.esc(p.midia) + '" data-ver="' + U.esc(p.midia) + '">';
    var av = p.oficial ? admAvatar('av') : a.fotos && a.fotos[0] ? '<img class="av" alt="" data-foto="' + U.esc(a.fotos[0]) + '">' : '<div class="av semfoto"></div>';
    return '<div class="card post' + (p.oficial ? ' post-of' : '') + '" data-p="' + p.id + '"><div class="ph">' + av + '<div class="t"><b' + (p.oficial ? ' class="nome-of">' + U.esc(admNome()) + ' ' + SELO_OF : '>' + U.esc(a.apelido) + FL.estrela(a)) + '</b><span class="ptipo">' + (p.oficial ? 'Postagem oficial · aparece na aba Todos' : FL.linhaTipo(a)) + '</span><span class="mu sm">' + U.dataHora(p.created_at) + ' · ' + (p.visibilidade === 'seguidos' ? '👥 só seguidos' : '🌎 todos') + '</span></div></div>' +
      (p.revisao === 'pendente' ? '<span class="tag w">⏳ Aguardando revisão</span>' : p.revisao === 'rejeitada' ? '<span class="tag e">🚫 Recusada</span>' : '') + (p.expira_em ? '<div class="tmp-tag">⏱ Temporária · some em ' + FL.resta(p.expira_em) + '</div>' : '') +
      (p.texto ? '<p class="ptx">' + U.esc(p.texto) + '</p>' : '') + midia +
      '<div class="pacoes"><button disabled>❤️ <span>' + nl + '</span></button><button data-fc="' + p.id + '">💬 <span>' + nc + '</span> comentário' + (nc === 1 ? '' : 's') + '</button></div>' +
      (p.oficial ? '<div class="wrap" style="margin-top:6px"><button class="s" data-oe="' + p.id + '">✏️ Editar texto</button><button class="s r" data-od="' + p.id + '">🗑️ Apagar postagem</button></div>' : '') + '<div class="coms"></div></div>';
  }
  function comentariosAdm(box, p, atualizarN, foco) {
    box.innerHTML = '<span class="spin"></span>';
    sb.from('fl_comments').select('id,user_id,texto,created_at,parent_id,oficial,autor:fl_profiles!fl_comments_user_id_fkey(id,apelido,fotos,premium_until),fl_comment_likes(count)').eq('post_id', p.id).order('created_at').limit(300).then(function (r) {
      if (r.error) throw r.error;
      var l = (r.data || []).filter(function (c) { return c.oficial || c.autor; });
      atualizarN(l.length);
      var vis = {}, filhos = {}, topo = [];
      l.forEach(function (c) { vis[c.id] = c; });
      l.forEach(function (c) { if (c.parent_id && vis[c.parent_id]) (filhos[c.parent_id] = filhos[c.parent_id] || []).push(c); else topo.push(c); });
      var nome = function (c) { return c.oficial ? admNome() : c.autor.apelido; };
      var um = function (c, resp) {
        var nk = (c.fl_comment_likes && c.fl_comment_likes[0] || {}).count || 0;
        var av = c.oficial ? admAvatar('av mini') : c.autor.fotos && c.autor.fotos[0] ? '<img class="av mini" alt="" data-foto="' + U.esc(c.autor.fotos[0]) + '">' : '<div class="av mini semfoto"></div>';
        return '<div class="com' + (resp ? ' resp' : '') + (c.oficial ? ' com-of' : '') + '" data-cid="' + c.id + '">' + av + '<div class="cb"><b>' + U.esc(nome(c)) + (c.oficial ? ' ' + SELO_OF : FL.estrela(c.autor)) + '</b> ' + U.esc(c.texto) +
          '<div class="mu sm">' + U.dataHora(c.created_at) + (nk ? ' · ❤️ ' + nk : '') + ' · <a href="#" data-rc="' + c.id + '">Responder</a> · <a href="#" data-dc="' + c.id + '">apagar</a></div></div></div>';
      };
      box.innerHTML = (topo.length ? topo.map(function (c) { var fs = filhos[c.id] || []; return um(c, false) + (fs.length ? '<div class="com-resps">' + fs.map(function (f) { return um(f, true); }).join('') + '</div>' : ''); }).join('') : '<p class="mu sm">Nenhum comentário ainda.</p>') +
        '<div class="cresp-faixa" hidden><span></span><button type="button" class="lnk" aria-label="Cancelar resposta">✕</button></div>' +
        '<div class="adm-com-id">' + admAvatar('av mini') + '<span>Comentando como <b>' + U.esc(admNome()) + '</b> ' + SELO_OF + '</span></div>' +
        '<div class="row cin"><input placeholder="Comentar como ' + U.esc(admNome()) + '…" maxlength="1000" autocapitalize="sentences"><button class="s p">Enviar</button></div>';
      FL.preencher(box);
      var inp = U.$('.cin input', box), bt = U.$('.cin button', box), fx = U.$('.cresp-faixa', box), pai = null;
      var cancelar = function () { pai = null; fx.hidden = true; inp.placeholder = 'Comentar como ' + admNome() + '…'; };
      U.$('button', fx).onclick = function () { if (pai && pai.tk && inp.value.indexOf(pai.tk) === 0) inp.value = inp.value.slice(pai.tk.length); cancelar(); inp.focus(); };
      U.$$('[data-rc]', box).forEach(function (a) {
        a.onclick = function (e) {
          e.preventDefault(); var c = vis[a.dataset.rc]; if (!c) return;
          var tk = c.oficial ? '' : '@' + String(c.autor.apelido || '').trim().replace(/\s+/g, '_') + ' ';
          pai = { id: c.parent_id && vis[c.parent_id] ? c.parent_id : c.id, tk: tk };
          U.$('span', fx).textContent = '↩ Respondendo a ' + nome(c); fx.hidden = false;
          inp.value = tk + inp.value.replace(/^@\S+\s/, ''); inp.placeholder = 'Escreva a resposta…';
          try { inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); inp.scrollIntoView({ block: 'center' }); } catch (er) {}
        };
      });
      U.$$('[data-dc]', box).forEach(function (a) {
        a.onclick = function (e) { e.preventDefault(); dlg('Apagar este comentário? (as respostas dele também somem)', 'Apagar', true).then(function (ok) { if (ok) sb.from('fl_comments').delete().eq('id', a.dataset.dc).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Comentário apagado.'); comentariosAdm(box, p, atualizarN); }); }); };
      });
      var env = function () {
        var t = inp.value.trim(); if (!t) return;
        bt.disabled = true;
        sb.rpc('fl_adm_comentar', { p_post: p.id, p_texto: t, p_parent: pai ? pai.id : null }).then(function (x) {
          bt.disabled = false; if (x.error) return aviso(FL.erro(x.error));
          toast(pai ? 'Resposta oficial publicada.' : 'Comentário oficial publicado.');
          comentariosAdm(box, p, atualizarN, x.data && x.data.id);
        });
      };
      bt.onclick = env; inp.onkeydown = function (e) { if (e.key === 'Enter') env(); };
      if (foco) { var fe = U.$('[data-cid="' + foco + '"]', box); if (fe) { try { fe.scrollIntoView({ block: 'center' }); } catch (er) {} fe.classList.add('pisca'); setTimeout(function () { fe.classList.remove('pisca'); }, 1600); } }
    }).catch(falha(box));
  }
  /* ================= 1.8.9: POSTAGEM OFICIAL DO ADM =================
     "Nova postagem oficial": texto + até 10 fotos/vídeos (mesmos limites do carrossel: vídeo até 60 s e 50 MB, total 100 MB).
     Arquivos em fl-midia/posts/oficial/ (sem marca d'água de @). Publica pela RPC fl_adm_postar (só ADM). No app aparece só na aba
     "Todos", com o nome/foto oficiais (Ajustes › Comentários oficiais), nome azul e ✔ OFICIAL; nome/foto não abrem nada. */
  var OF_ITENS = [];
  function cardNovaOficial() {
    return '<div class="card" id="nof"><h3>📣 Nova postagem oficial</h3><p class="mu sm">Aparece para todos os perfis (Free e Premium) na aba <b>Todos</b> do feed, como <b>' + U.esc(admNome()) + '</b> ' + SELO_OF + '. Todos podem curtir, comentar e responder. Números viram * (mesma regra dos perfis).</p>' +
      '<textarea id="noft" rows="4" maxlength="3000" placeholder="Escreva a postagem (ex.: boas-vindas ao FireLove)…"></textarea>' +
      '<div class="nof-lst" id="nofl"></div><div class="between" style="margin-top:8px"><button class="s" id="nofa">🖼️ Fotos/vídeos</button><span class="mu sm" id="nofn"></span></div>' +
      '<button class="b" id="nofp">Publicar postagem oficial</button></div>';
  }
  function ligarNovaOficial(el, depois) {
    var lst = U.$('#nofl', el), cont = U.$('#nofn', el);
    function desenhar() {
      cont.textContent = OF_ITENS.length ? OF_ITENS.length + '/10 · ' + (OF_ITENS.reduce(function (a, x) { return a + x.blob.size; }, 0) / 1048576).toFixed(1) + ' MB' : 'até 10 · 100 MB no total';
      OF_ITENS.forEach(function (x) { if (!x.url) x.url = URL.createObjectURL(x.blob); });
      lst.innerHTML = OF_ITENS.map(function (x, k) {
        return '<div class="nof-i">' + (x.t === 'video' ? '<video src="' + x.url + '" muted playsinline preload="metadata"></video><span class="nof-v">▶</span>' : '<img alt="" src="' + x.url + '">') +
          '<span class="nk">' + (k + 1) + '</span><button class="nof-x" data-ox="' + k + '" aria-label="Tirar">✕</button>' + (k > 0 ? '<button class="nof-m" data-om="' + k + '" aria-label="Mover para a esquerda">‹</button>' : '') + '</div>';
      }).join('');
      U.$$('[data-ox]', lst).forEach(function (b) { b.onclick = function () { var x = OF_ITENS.splice(+b.dataset.ox, 1)[0]; if (x && x.url) URL.revokeObjectURL(x.url); desenhar(); }; });
      U.$$('[data-om]', lst).forEach(function (b) { b.onclick = function () { var k = +b.dataset.om, t = OF_ITENS[k]; OF_ITENS[k] = OF_ITENS[k - 1]; OF_ITENS[k - 1] = t; desenhar(); }; });
    }
    desenhar();
    U.$('#nofa', el).onclick = function () {
      escolherFoto(false, true, true).then(function (fs) {
        if (!fs || !fs.length) return;
        var vagas = 10 - OF_ITENS.length;
        if (fs.length > vagas) { toast('No máximo 10 fotos/vídeos por postagem.'); fs = fs.slice(0, Math.max(0, vagas)); }
        carregando(true, 'Preparando...');
        var seq = Promise.resolve();
        fs.forEach(function (f) {
          seq = seq.then(function () {
            var vid = /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '');
            if (!vid) return FL.reduzir(f, 1600, 0.85).then(function (b) { OF_ITENS.push({ t: 'foto', blob: b }); });
            if (f.size > FL.VIDEO_MAX_B) throw new Error('Vídeo grande demais (máx. 50 MB cada).');
            return FL.infoVideo(f).then(function (info) {
              var d = info.dur; FL.soltarVideo(info, true);
              if (!(d > 0) || d > FL.VIDEO_MAX_S + 0.5) throw new Error('Vídeo com mais de 60 segundos. Corte antes de escolher.');
              var ext = (/\.(\w+)$/.exec(f.name || '') || [0, 'mp4'])[1].toLowerCase(); if (ext === 'm4v') ext = 'mp4';
              OF_ITENS.push({ t: 'video', blob: f, ext: ext, mime: f.type || (ext === 'webm' ? 'video/webm' : ext === 'mov' ? 'video/quicktime' : 'video/mp4') });
            });
          });
        });
        seq.then(function () { carregando(false); desenhar(); }, function (e) { carregando(false); desenhar(); aviso(FL.erro(e)); });
      });
    };
    U.$('#nofp', el).onclick = function () {
      var t = U.$('#noft', el).value.trim(), itens = OF_ITENS.slice(), tot = itens.reduce(function (a, x) { return a + x.blob.size; }, 0);
      if (!t && !itens.length) return aviso('Escreva o texto ou escolha fotos/vídeos.');
      if (tot > FL.POST_MAX_B) return aviso('A postagem passou de 100 MB somando as fotos e vídeos.');
      dlg('Publicar esta postagem oficial para todos os perfis?', 'Publicar').then(function (ok) {
        if (!ok) return;
        var subidos = [], caminhos = [], thumb = null, i = 0;
        carregando(true, 'Enviando...');
        var seq = Promise.resolve();
        itens.forEach(function (x) {
          seq = seq.then(function () {
            i++; if (itens.length > 1) carregando(true, 'Enviando ' + i + ' de ' + itens.length + '...');
            return FL.enviar('posts', 'oficial', x.blob, x.t === 'foto' ? 'jpg' : x.ext, x.t === 'foto' ? 'image/jpeg' : x.mime).then(function (p) { subidos.push(p); caminhos.push({ p: p, t: x.t }); });
          });
        });
        seq.then(function () {
          if (!itens.length || itens[0].t !== 'foto') return;
          return FL.miniatura(itens[0].blob).then(function (tb) { return tb ? FL.enviar('posts', 'oficial', tb, 'jpg', 'image/jpeg') : null; }).catch(function () { return null; }).then(function (p) { if (p) { thumb = p; subidos.push(p); } });
        }).then(function () {
          return sb.rpc('fl_adm_postar', { p_texto: t || null, p_midias: caminhos.length ? caminhos : null, p_thumb: thumb });
        }).then(function (x) {
          if (x.error) throw x.error;
          carregando(false); OF_ITENS.forEach(function (y) { if (y.url) URL.revokeObjectURL(y.url); }); OF_ITENS = [];
          toast('Postagem oficial publicada.'); depois();
        }).catch(function (e) { carregando(false); FL.apagarArquivos(subidos); aviso(FL.erro(e)); });
      });
    };
  }
  function ligarOficialAcoes(pc, p, depois) {
    var be = U.$('[data-oe]', pc), bd = U.$('[data-od]', pc);
    if (be) be.onclick = function () {
      var m = modal('<textarea id="oet" rows="6" maxlength="3000">' + U.esc(p.texto || '') + '</textarea><button class="b" id="oes">Salvar</button>', { titulo: 'Editar postagem oficial' });
      U.$('#oes', m.el).onclick = function () {
        sb.rpc('fl_adm_post_editar', { p_post: p.id, p_texto: U.$('#oet', m.el).value }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); m.fechar(); toast('Postagem oficial atualizada.'); depois(); });
      };
    };
    if (bd) bd.onclick = function () {
      dlg('Apagar esta postagem oficial? Curtidas e comentários dela também somem.', 'Apagar', true).then(function (ok) {
        if (!ok) return;
        sb.from('fl_posts').delete().eq('id', p.id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); FL.apagarArquivos(arquivosPost(p)); toast('Postagem oficial apagada.'); depois(); });
      });
    };
  }
  /* Ajustes › Comentários oficiais: nome + foto (bucket público fl-publico; padrão = adm-avatar.jpg que vai com o app) */
  function cardAdmOficial(c) {
    S.cfgAdm = { adm_nome: c.adm_nome, adm_foto: c.adm_foto };
    return '<div class="card" id="admof"><h3>💬 Comentários oficiais do ADM</h3><p class="mu sm">É assim que seus comentários no Conteúdo › 🗞️ Feed aparecem no app, com o selo ' + SELO_OF + '. Ninguém consegue abrir este nome/foto como perfil. Os perfis não podem usar nomes com FireLove/Suporte/Admin/Oficial.</p>' +
      '<label>Nome</label><div class="row"><input id="aon" maxlength="40" value="' + U.esc(admNome()) + '"><button class="s p" id="aons" style="flex:0 0 auto">Salvar</button></div>' +
      '<label>Foto do ADM nos comentários</label><div class="adm-foto-prev">' + admAvatar('av adm-prev') + '<div><div class="mu sm" id="aofi">' + (c.adm_foto ? 'Foto enviada por você.' : 'Foto padrão do FireLove.') + '</div>' +
      '<div class="wrap" style="margin-top:6px"><button class="s" id="aofs">📷 Trocar foto</button>' + (c.adm_foto ? '<button class="s" id="aofp">↩️ Voltar à padrão</button>' : '') + '</div></div></div></div>';
  }
  function ligarAdmOficial(c) {
    U.$('#aons').onclick = function () {
      var n = U.$('#aon').value.trim().replace(/\s+/g, ' ');
      if (n.length < 2) return aviso('O nome precisa ter pelo menos 2 letras.');
      sb.from('fl_settings').update({ adm_nome: n, updated_at: new Date().toISOString() }).eq('id', 1).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Nome dos comentários oficiais salvo.'); abaAjustes(); });
    };
    var antigo = c.adm_foto && c.adm_foto.split('/object/public/fl-publico/')[1];
    var trocar = function (url) {
      return sb.from('fl_settings').update({ adm_foto: url, updated_at: new Date().toISOString() }).eq('id', 1).then(function (x) {
        if (x.error) throw x.error;
        if (antigo) sb.storage.from('fl-publico').remove([antigo]).then(function () {}, function () {});
      });
    };
    U.$('#aofs').onclick = function () {
      escolherFoto(false).then(function (fs) {
        var f = fs && (fs[0] || fs); if (!f || !f.size) return;
        carregando(true, 'Enviando foto...');
        FL.miniatura(f, 400).then(function (b) {
          var path = 'adm/foto-' + Date.now().toString(36) + '.jpg';
          return sb.storage.from('fl-publico').upload(path, b, { contentType: 'image/jpeg', upsert: false }).then(function (u) {
            if (u.error) throw u.error;
            return trocar(sb.storage.from('fl-publico').getPublicUrl(path).data.publicUrl);
          });
        }).then(function () { carregando(false); toast('Foto dos comentários oficiais trocada.'); abaAjustes(); })
          .catch(function (e) { carregando(false); aviso(FL.erro(e)); });
      });
    };
    if (U.$('#aofp')) U.$('#aofp').onclick = function () { trocar(null).then(function () { toast('Voltou à foto padrão.'); abaAjustes(); }, function (e) { aviso(FL.erro(e)); }); };
  }
  function abaAjustes() {
    var mn = casca('Ajustes', carreg);
    sb.from('fl_settings').select('*').eq('id', 1).single().then(function (r) {
      if (r.error) throw r.error;
      var c = r.data;
      mn.innerHTML = '<div class="lista2"><div class="card"><h3>💠 Sua chave PIX (recebimento)</h3><p class="mu sm">Usada para gerar o PIX copia e cola dos planos. Você confirma cada pagamento em Pagamentos.</p>' +
        '<label>Tipo da chave</label><select id="pt">' + Object.keys(Pix.TIPOS).map(function (k) { return '<option value="' + k + '"' + (c.pix_tipo === k ? ' selected' : '') + '>' + Pix.TIPOS[k] + '</option>'; }).join('') + '</select>' +
        '<label>Chave PIX</label><input id="pk" value="' + U.esc(c.pix_chave || '') + '"><label>Nome do recebedor (como no banco)</label><input id="pn" maxlength="25" value="' + U.esc(c.pix_nome || '') + '"><label>Cidade</label><input id="pc" maxlength="15" value="' + U.esc(c.pix_cidade || '') + '">' +
        '<button class="b" id="psv">Salvar PIX</button><button class="b b2" id="pts">Gerar PIX de teste (R$ 1,00)</button></div>' +
        '<div class="card"><h3>📲 WhatsApp para comprovantes</h3><p class="mu sm">Depois do "Já paguei", o perfil vê o botão "Enviar comprovante no WhatsApp" que abre a conversa com este número. Use DDD + número (DDI 55 é colocado sozinho). Deixe vazio para esconder o botão.</p>' +
        '<label>WhatsApp (com DDD)</label><input id="wz" inputmode="tel" placeholder="(92) 99999-9999" value="' + U.esc(c.whatsapp ? '+' + c.whatsapp : '') + '">' +
        '<div class="row"><button class="b" id="wzs">Salvar WhatsApp</button>' + (c.whatsapp ? '<button class="b b2" id="wzt">Testar link</button>' : '') + '</div></div>' +
        cardAvisos() +
        '<div class="card"><h3>🧰 Filtros automáticos</h3><p class="mu sm">Desligados = tudo publica normalmente. Ligue só se quiser voltar a bloquear automaticamente. Vale para o app (iPhone, Android e PC) e para o servidor.</p>' +
        '<label style="display:flex;color:var(--tx)"><input type="checkbox" id="fnum"' + (c.filtro_numeros ? ' checked' : '') + '>Filtro de números (texto: chat, postagens, comentários, bio e lives)</label>' +
        '<label style="display:flex;color:var(--tx)"><input type="checkbox" id="ffot"' + (c.filtro_fotos ? ' checked' : '') + '>Filtro de fotos (números/crianças: borra números e estima idade em fotos, vídeos e lives; dúvida vai para Revisão)</label></div>' +
        '<div class="card"><h3>🔏 Marca d\'água</h3><label style="display:flex;color:var(--tx)"><input type="checkbox" id="mdg"' + (c.marca_dagua !== false ? ' checked' : '') + '>Marca d\'água nas fotos</label><p class="mu sm">Ligada: as fotos postadas no feed e enviadas no chat saem com "@perfil" grande na diagonal e "FireLove · is.gd/fireloveapp" no canto (gravado na própria foto, no aparelho, antes de enviar). Vídeos mostram o "@perfil" por cima no app (não fica gravado no arquivo). Vale para fotos novas.</p>' +
          '<label style="display:flex;color:var(--tx);margin-top:10px"><input type="checkbox" id="mesp"' + (c.marca_espectador === true ? ' checked' : '') + '>Marca de quem está vendo</label><p class="mu sm"><b>1.8: desligada por padrão (print e gravação de tela liberados).</b> Ligada: quando alguém vê foto, vídeo ou live de OUTRO perfil (feed, perfil, fotos, chat, temporária, tela cheia), o app mostra por cima o <b>@ de quem está vendo</b> + data/hora, repetido na diagonal e translúcido. Só na tela (não muda o arquivo); o dono vendo a própria mídia não vê. Qualquer print ou gravação mostra quem printou.</p></div>' +
        cardAvisosPerfis(c) + cardAdmOficial(c) +
        '<div class="card"><h3>✅ Aprovação de novos perfis</h3><label style="display:flex;color:var(--tx)"><input type="checkbox" id="aa"' + (c.auto_aprovar ? ' checked' : '') + '>Aprovar automaticamente quem cadastrar CPF válido (18+)</label><p class="mu sm">Desligado: o casal fica "pendente" até você aprovar em Casais. Não há selfie nem reconhecimento facial.</p></div>' +
        '<div class="card"><h3>🔴 Lives</h3><label>Máximo de espectadores por live</label><div class="row"><input id="lm" type="number" min="1" max="30" value="' + (c.live_max || 6) + '"><button class="s p" id="lms" style="flex:0 0 auto">Salvar</button></div><p class="mu sm">Sem servidor pago, cada espectador recebe o vídeo direto do celular de quem transmite. 1.8: a qualidade se ajusta sozinha ao número de espectadores e convidados (o envio total do celular fica perto de 3 Mbps). Até 6 fica bom em Wi-Fi/4G; 10–15 só com Wi-Fi bom e imagem menor; acima disso tende a travar. Padrão: 6. Com convidados ao vivo (até 4), cada um também envia para todos os espectadores.</p><label style="margin-top:12px">Servidor TURN (opcional, 1.8.6)</label><textarea id="lturn" rows="3" placeholder="[{&quot;urls&quot;:&quot;turn:…:3478&quot;,&quot;username&quot;:&quot;…&quot;,&quot;credential&quot;:&quot;…&quot;}]" style="font-family:monospace;font-size:12px">' + U.esc(c.live_ice ? JSON.stringify(c.live_ice) : '') + '</textarea><button class="s p" id="lturns">Salvar TURN</button><p class="mu sm">Sem TURN o vídeo vai direto entre os celulares (grátis). Em algumas redes 4G/5G e Wi-Fi de empresa a conexão direta é bloqueada e a live fica em "Conectando…". Um TURN repassa o vídeo nesses casos, mas não existe TURN público grátis sem conta: crie uma conta grátis num provedor (ex.: Metered, ExpressTURN ou Cloudflare) e cole aqui o que ele der. Vazio = desligado.</p></div>' +
        '<div class="card"><h3>🔐 Sua conta</h3><p class="mu">' + U.esc(S.user.email) + ' · FireLove ' + U.esc(FL_CFG.versao) + '</p><button class="b b2" id="ts">Trocar senha</button><button class="b b3" id="sa">Sair</button></div></div>';
      ligarAdmOficial(c);   /* 1.8.8 */
      U.$('#psv').onclick = function () {
        var t = U.$('#pt').value, k, n = U.$('#pn').value.trim(), ci = U.$('#pc').value.trim();
        try { k = Pix.chave(t, U.$('#pk').value); } catch (e) { return aviso(e.message); }
        if (!n || !ci) return aviso('Preencha o nome do recebedor e a cidade.');
        sb.from('fl_settings').update({ pix_tipo: t, pix_chave: k, pix_nome: n, pix_cidade: ci, updated_at: new Date().toISOString() }).eq('id', 1).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('PIX salvo.'); abaAjustes(); });
      };
      U.$('#pts').onclick = function () {
        var cfg = { tipo: U.$('#pt').value, chave: U.$('#pk').value, nome: U.$('#pn').value, cidade: U.$('#pc').value }, cc;
        try { cc = Pix.copiaECola(cfg, 1, 'TESTE' + Date.now().toString(36).toUpperCase()); } catch (e) { return aviso(e.message); }
        var q = qrcode(0, 'M'); q.addData(cc); q.make();
        var m = modal('<p class="mu sm">Pague R$ 1,00 com o app do banco para conferir que cai na sua conta.</p><div class="qr"><img src="' + q.createDataURL(6, 2) + '"></div><div class="cc-txt">' + U.esc(cc) + '</div><button class="b" id="cp">📋 Copiar</button>', { titulo: 'PIX de teste' });
        U.$('#cp', m.el).onclick = function () { copiar(cc); };
      };
      U.$('#wzs').onclick = function () {
        var d = soDigitosWhats(U.$('#wz').value);
        if (d && !/^[0-9]{12,15}$/.test(d)) return aviso('Número inválido. Digite DDD + número, ex.: (92) 99999-9999.');
        sb.from('fl_settings').update({ whatsapp: d || null, updated_at: new Date().toISOString() }).eq('id', 1).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast(d ? 'WhatsApp salvo.' : 'WhatsApp removido.'); abaAjustes(); });
      };
      if (U.$('#wzt')) U.$('#wzt').onclick = function () { var u = 'https://wa.me/' + c.whatsapp + '?text=' + encodeURIComponent('Teste do FireLove (comprovantes)'); if (NATIVE && FLNative.abrir) FLNative.abrir(u); else window.open(u, '_blank'); };
      ligarCardAvisos();
      U.$('#aa').onchange = function () { sb.from('fl_settings').update({ auto_aprovar: U.$('#aa').checked }).eq('id', 1).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Salvo.'); }); };
      var salvarFiltro = function (campo, el) { var d = {}; d[campo] = el.checked; sb.from('fl_settings').update(d).eq('id', 1).then(function (x) { if (x.error) { el.checked = !el.checked; return aviso(FL.erro(x.error)); } FL.filtros[campo === 'filtro_numeros' ? 'numeros' : 'fotos'] = el.checked; toast(el.checked ? 'Filtro ligado.' : 'Filtro desligado.'); }); };
      ligarAvisosPerfis(c);   /* 1.8.6 */
      U.$('#lturns').onclick = function () {
        var t = U.$('#lturn').value.trim(), v = null;
        if (t) { try { v = JSON.parse(t); if (!Array.isArray(v)) v = [v]; if (!v.every(function (x) { return x && x.urls; })) throw 0; } catch (e) { return aviso('Formato inválido. Use: [{"urls":"turn:servidor:3478","username":"…","credential":"…"}]'); } }
        sb.from('fl_settings').update({ live_ice: v }).eq('id', 1).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast(v ? 'TURN salvo: vale para as próximas lives.' : 'TURN desligado.'); });
      };
      U.$('#mesp').onchange = function () { var el = U.$('#mesp'); sb.from('fl_settings').update({ marca_espectador: el.checked }).eq('id', 1).then(function (x) { if (x.error) { el.checked = !el.checked; return aviso(FL.erro(x.error)); } toast(el.checked ? 'Marca de quem está vendo ligada.' : 'Marca de quem está vendo desligada.'); }); };
      U.$('#mdg').onchange = function () { var el = U.$('#mdg'); sb.from('fl_settings').update({ marca_dagua: el.checked }).eq('id', 1).then(function (x) { if (x.error) { el.checked = !el.checked; return aviso(FL.erro(x.error)); } toast(el.checked ? 'Marca d\'água ligada.' : 'Marca d\'água desligada.'); }); };
      U.$('#fnum').onchange = function () { salvarFiltro('filtro_numeros', U.$('#fnum')); };
      U.$('#ffot').onchange = function () { salvarFiltro('filtro_fotos', U.$('#ffot')); };
      U.$('#lms').onclick = function () { var v = parseInt(U.$('#lm').value, 10); if (!(v >= 1 && v <= 30)) return aviso('Use de 1 a 30.'); if (v > 10) aviso('Acima de 10 espectadores: o app baixa a qualidade do vídeo sozinho para caber na internet de quem transmite (cada espectador recebe o vídeo direto do celular). Em 4G a live pode travar; recomende Wi-Fi bom.'); sb.from('fl_settings').update({ live_max: v }).eq('id', 1).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Salvo.'); }); };
      U.$('#ts').onclick = novaSenha;
      U.$('#sa').onclick = function () { dlgMarca({ titulo: 'Sair do painel', msg: 'Tem certeza que quer sair? Os avisos de pagamento neste celular também param.', ok: 'Sair', icone: 'icon-admin-192.png' }).then(function (ok) { if (ok) desativarAvisosAparelho().then(function () { return sb.auth.signOut(); }).finally(function () { location.reload(); }); }); };
    }).catch(falha(mn));
  }
  function novaSenha() {
    perguntar('Criar nova senha', [{ id: 'a', rotulo: 'Nova senha (mínimo 8)', tipo: 'password' }, { id: 'b', rotulo: 'Repetir nova senha', tipo: 'password' }], 'Salvar').then(function (v) {
      if (!v) return; if (v.a.length < 8) return aviso('Use pelo menos 8 caracteres.').then(novaSenha); if (v.a !== v.b) return aviso('As senhas não conferem.').then(novaSenha);
      sb.auth.updateUser({ password: v.a }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Senha salva.'); entrarPainel(); });
    });
  }

  window.FL_ADMIN = { S: S };
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') setTimeout(novaSenha, 300); });
  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) entrarPainel(); else telaAcesso(); }).catch(telaAcesso);
})();
/* APK: avisa o atualizador que esta versão do painel abriu sem erro (senão ele volta para a versão instalada) */
/* 1.8 (APK versionCode 4+): Voltar no Android sem tela para voltar -> o shell chama window.flPerguntarSair(). Mostra a caixa da marca
   (dlgMarca) e, se confirmar, FLNative.sair() fecha o app. Sem a ponte nova (APK antigo/navegador) devolve false e o shell usa a caixa nativa. */
window.flPerguntarSair = function () {
  try { if (!window.FLNative || typeof FLNative.sair !== 'function') return false; } catch (e) { return false; }
  if (document.querySelector('.ov-marca')) return true;   /* já aberta */
  dlgMarca({ titulo: 'Sair do painel', msg: 'Você quer mesmo sair do painel do FireLove?', ok: 'Sair', cancelar: 'Cancelar', icone: 'icon-admin-192.png' }).then(function (ok) { if (ok) try { FLNative.sair(); } catch (e) {} });
  return true;
};
try { if (window.FLNative && FLNative.pronto) FLNative.pronto(); } catch (e) {}
