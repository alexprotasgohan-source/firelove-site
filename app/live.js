/* FireLove — Lives (só Premium transmite e assiste).
   WebRTC grátis (P2P, sem servidor de mídia/TURN), sinalização pelo Supabase Realtime (canal privado "live:<id>",
   liberado só para Premium pelo banco) e STUN público.

   1.8 — PALCO + CASCATA:
   - Quem transmite pode convidar até 4 perfis online (Premium) para entrar AO VIVO junto (5 na tela, em grade).
     O convite é do banco (fl_live_convites + RPCs fl_live_convidar / fl_live_responder / fl_live_sair).
     Topologia em estrela no dono: cada convidado manda SÓ o próprio vídeo para o dono ("u" = up) e recebe do dono os
     outros participantes ("d" = down). Assim o celular do convidado envia 1 vídeo só.
   - Espectadores em ÁRVORE (cascata): o dono atende alguns direto (6 sozinho; menos com convidados) e os próximos são
     atendidos por espectadores já conectados, que repassam o que recebem (até 2 filhos cada, até 4 níveis).
     O dono é quem distribui as vagas (sabe a árvore). Caiu quem repassava? Os filhos voltam a pedir vaga ao dono.
   - Qualidade se ajusta sozinha: o envio total de cada aparelho fica perto de ~2,5 Mbps (dono) / ~1,6 Mbps (quem repassa),
     dividido pelo número de vídeos que ele manda (mínimo ~120 kbps por vídeo).
   - Mensagens: {t, from, to, k:'d'|'u', ...}. ICE vai em lotes (menos mensagens no Realtime). */
var Live = (function () {
  var L = {};
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  var MAX_PALCO = 5, DIR_SOLO = 6, MAXD = 4, S_MAX = 16, B_DONO = 2500000, B_REPASSE = 1600000, B_MIN = 120000, B_MAXV = 1200000;
  L.MAX_CONVIDADOS = MAX_PALCO - 1;
  /* 1.8.6: TURN opcional (fl_settings.live_ice = [{urls, username, credential}], ADM › Ajustes › Lives). Sem TURN, redes móveis/NAT
     "simétrico" podem não conectar. Não existe TURN público grátis sem conta (o openrelay.metered.ca saiu do ar). */
  var ICE_BASE = ICE.iceServers.slice();
  L.setIce = function (extra) {
    var ok = Array.isArray(extra) ? extra.filter(function (x) { return x && x.urls; }) : [];
    ICE.iceServers = ICE_BASE.concat(ok);
    return ok.length;
  };
  L.suportado = function () { return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
  L.atual = null;   /* sala aberta (uma por vez) */

  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  /* 1.8.6: CAUSA do "convidado não entra" (travava em "Abrindo câmera e microfone… / Conectando…"): o supabase-js devolve o MESMO
     canal quando já existe um com o mesmo nome. Quem estava ASSISTINDO e aceitava o convite reaproveitava o canal da sala antiga
     (já inscrito): o subscribe novo não fazia nada (nenhuma resposta, nenhum erro) e, 0,5 s depois, a sala antiga apagava esse canal.
     Agora qualquer canal antigo "live:<id>" é removido ANTES de criar o novo, e a sala antiga só remove o canal se ainda for o dela. */
  function canal(sb, id) {
    var topo = 'realtime:live:' + id;
    var velhos = (sb.getChannels ? sb.getChannels() : []).filter(function (c) { return c.topic === topo; });
    return Promise.all(velhos.map(function (c) { return Promise.resolve(sb.removeChannel(c)).catch(function () {}); })).then(function () { return sb.auth.getSession(); }).then(function (r) {
      if (r.data && r.data.session && sb.realtime && sb.realtime.setAuth) sb.realtime.setAuth(r.data.session.access_token);
      return sb.channel('live:' + id, { config: { private: true, broadcast: { self: false, ack: false } } });
    });
  }
  function vals(o) { return Object.keys(o).map(function (k) { return o[k]; }); }

  /* ---------------- tela ---------------- */
  function tela(o) {
    var el = document.createElement('div');
    el.className = 'live-tela papel-' + o.papel + (o.papel === 'viewer' && ssGet('fl-live-semcom') === '1' ? ' sem-com' : '');
    var bts = o.papel === 'host' ? '<button class="live-conv" aria-label="Convidar para a live" title="Convidar">👥</button><button class="live-masc" aria-label="Máscara" title="Máscara">🎭</button><button class="live-vira" aria-label="Virar câmera">🔄</button><button class="live-som" aria-label="Som" hidden>🔇</button>'
      : o.papel === 'guest' ? '<button class="live-masc" aria-label="Máscara" title="Máscara">🎭</button><button class="live-vira" aria-label="Virar câmera">🔄</button><button class="live-som" aria-label="Som">🔇</button><button class="live-sairp">🚪 Sair do palco</button>'
        : '<button class="live-som" aria-label="Ativar som">🔇 Som</button>' + (o.semOcultar ? '' : '<button class="live-ocm" aria-label="Ocultar comentários" title="Ocultar/mostrar comentários">🙈</button>');
    el.innerHTML = '<div class="live-grade n1"></div>' + (o.esp && window.FL && FL.espHtml ? FL.espHtml(o.esp) : '') +
      '<div class="live-topo"><span class="live-badge">● AO VIVO</span><span class="live-n">👁 0</span><b class="live-tit"></b><button class="live-x" aria-label="' + (o.papel === 'host' ? 'Encerrar live' : 'Fechar') + '">✕</button></div>' +
      '<div class="live-msgs"></div><div class="live-info"></div>' +
      '<div class="live-baixo"><input class="live-in" maxlength="200" placeholder="Comentar…"><button class="live-env" aria-label="Enviar">➤</button><button class="live-cor" aria-label="Mandar coração">❤️</button>' + bts + '</div>';
    U.$('.live-tit', el).textContent = o.titulo || '';
    document.body.appendChild(el);
    var m = { el: el, fechar: function () { if (el.parentNode) el.parentNode.removeChild(el); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); if (m.aoFechar) m.aoFechar(); } };
    MODAIS.push(m);
    U.$('.live-x', el).onclick = function () { if (m.voltar) m.voltar(); else m.fechar(); };
    var ocm = U.$('.live-ocm', el);
    if (ocm) {   /* 1.8: espectador oculta/mostra os comentários (só o vídeo); lembra na sessão */
      var pinta = function () { var s = el.classList.contains('sem-com'); ocm.textContent = s ? '💬' : '🙈'; ocm.setAttribute('aria-label', s ? 'Mostrar comentários' : 'Ocultar comentários'); ocm.title = ocm.getAttribute('aria-label'); };
      ocm.onclick = function () { var s = el.classList.toggle('sem-com'); ssSet('fl-live-semcom', s ? '1' : '0'); pinta(); };
      pinta();
    }
    return m;
  }
  function addMsg(m, nome, txt, premium) {
    var box = U.$('.live-msgs', m.el), d = document.createElement('div');
    d.innerHTML = '<b>' + U.esc(nome) + (premium ? ' <span class="estrela">★</span>' : '') + '</b> ' + U.esc(txt);
    box.appendChild(d); while (box.children.length > 30) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }
  function coracao(m) {
    var h = document.createElement('span'); h.className = 'live-coracao'; h.textContent = '❤️';
    h.style.right = (20 + Math.random() * 40) + 'px'; m.el.appendChild(h); setTimeout(function () { h.remove(); }, 2200);
  }
  function ligarComentarios(sb, m, enviarSinal, me, liveId) {
    var enviar = function () {
      var inp = U.$('.live-in', m.el), t = inp.value.trim(); if (!t) return;
      if (!FL.textoOk(t, 'live')) return;
      sb.from('fl_live_comments').insert({ live_id: liveId, user_id: me.id, texto: t }).select('texto').single().then(function (r) {
        if (r.error) return toast(FL.erro(r.error));
        var tt = (r.data && r.data.texto) || t;   /* texto já mascarado pelo servidor (1.7.6) */
        inp.value = ''; addMsg(m, me.apelido, tt, FL.isPremium(me));
        enviarSinal({ t: 'msg', nome: me.apelido, txt: tt, p: FL.isPremium(me) });
      });
    };
    U.$('.live-env', m.el).onclick = enviar;
    U.$('.live-in', m.el).onkeydown = function (e) { if (e.key === 'Enter') enviar(); };
    U.$('.live-cor', m.el).onclick = function () { coracao(m); enviarSinal({ t: 'cor' }); };
  }

  /* ---------------- sala (motor comum: dono, convidado, espectador) ----------------
     o = {papel, live, hostId, hostApelido, maxViewers, titulo, marca(bool), esp, repassar(bool), conv(id do convite)} */
  function sala(sb, me, o) {
    var papel = o.papel, hostId = o.hostId, live = o.live, sou = function (p) { return papel === p; };
    var m = tela({ papel: papel, titulo: o.titulo, esp: o.esp, semOcultar: !!o.admin });
    var info = U.$('.live-info', m.el), grade = U.$('.live-grade', m.el);
    var ch = null, fim = false, stream = null, frente = true, som = false, cruV = null, mproc = null, pan = null;   /* 1.9.3: cruV = câmera crua; mproc = máscara */
    var palco = [hostId], nomes = {}, sids = {}, convs = {}, nTotal = 0;
    nomes[hostId] = o.hostApelido || 'Live';
    var filhos = {};          /* pcs que EU sirvo (down): childId -> pc */
    var ups = {}, gStreams = {};   /* dono: vídeo que vem de cada convidado */
    var pai = null, paiPc = null, esperado = null, recebidos = {}, okEnviado = false;
    var upPc = null;          /* convidado: meu vídeo -> dono */
    var arv = {};             /* dono: árvore {id: {pai, d, ok, cap, n, guest, t}} */
    var tentJoin = 0, tJoin = null, tVia = null, tRefaz = null, noPalco = false, tEntrar = null;
    var repassa = !!o.repassar, falhasIce = 0, inscrito = false, tSub = null;
    var MSG_REDE = 'a conexão de vídeo não passa por esta rede (comum no 4G/5G de algumas operadoras e em Wi-Fi de empresa). Conectem os dois aparelhos a um Wi-Fi comum e toquem em Tentar de novo.';
    /* 1.8.6: mensagem clara + "Tentar de novo" (e opcional "Só assistir") na faixa de informação */
    function falha(msg, tentar, extra) {
      info.innerHTML = '<span>' + U.esc(msg) + '</span>' + (tentar ? '<button class="live-tenta" type="button">↻ Tentar de novo</button>' : '') + (extra ? '<button class="live-tenta b2" type="button">' + U.esc(extra.txt) + '</button>' : '');
      var bs = info.querySelectorAll('.live-tenta');
      if (tentar && bs[0]) bs[0].onclick = function () { info.textContent = ''; tentar(); };
      if (extra && bs[tentar ? 1 : 0]) bs[tentar ? 1 : 0].onclick = function () { info.textContent = ''; extra.fn(); };
      m.erro = msg;
    }
    m.sala = { estado: function () { return { papel: papel, palco: palco.slice(), filhos: Object.keys(filhos), pai: pai, arv: JSON.parse(JSON.stringify(arv)), recebidos: Object.keys(recebidos).length, nTotal: nTotal }; } };

    /* ---- sinal (ICE em lotes) ---- */
    function sinal(p) { p.from = me.id; if (ch && !fim) ch.send({ type: 'broadcast', event: 'sinal', payload: p }); }
    function sinalFim(p) { p.from = me.id; if (ch) ch.send({ type: 'broadcast', event: 'sinal', payload: p }); }
    var iceFila = {};
    function iceEnviar(to, k, c) {
      var ch2 = to + '|' + k, f = iceFila[ch2];
      if (!f) { f = iceFila[ch2] = { cs: [], t: setTimeout(function () { delete iceFila[ch2]; sinal({ t: 'ice', to: to, k: k, cs: f.cs }); }, 250) }; }
      f.cs.push(c);
    }
    function addIce(pc, p) { (p.cs || (p.c ? [p.c] : [])).forEach(function (c) { pc.addIceCandidate(c).catch(function () {}); }); }

    /* ---- qualidade ---- */
    function ajustarQualidade() {
      var snds = [];
      vals(filhos).forEach(function (pc) { try { pc.getSenders().forEach(function (s) { if (s.track && s.track.kind === 'video') snds.push(s); }); } catch (e) {} });
      if (!snds.length) return;
      var B = sou('host') ? B_DONO : B_REPASSE, r = Math.max(B_MIN, Math.min(B_MAXV, Math.floor(B / snds.length)));
      var local = stream && stream.getVideoTracks()[0];
      snds.forEach(function (s) {
        try {
          var pr = s.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}];
          pr.encodings[0].maxBitrate = r;
          if (s.track === local) pr.encodings[0].scaleResolutionDownBy = r < 450000 ? 2 : 1;
          var x = s.setParameters(pr); if (x && x.catch) x.catch(function () {});
        } catch (e) {}
      });
      m.sala.kbps = Math.round(r / 1000);
    }
    function upQualidade() {
      if (!upPc) return;
      upPc.getSenders().forEach(function (s) {
        if (!s.track || s.track.kind !== 'video') return;
        try { var pr = s.getParameters(); if (!pr.encodings || !pr.encodings.length) pr.encodings = [{}]; pr.encodings[0].maxBitrate = 700000; pr.encodings[0].scaleResolutionDownBy = 2; var x = s.setParameters(pr); if (x && x.catch) x.catch(function () {}); } catch (e) {}
      });
    }

    /* ---- tiles ---- */
    function streamDe(id) {
      if (id === me.id) return stream;
      if (sou('host')) return gStreams[id] || null;
      var sid = sids[id];
      if (sid && recebidos[sid]) return recebidos[sid];
      return null;
    }
    function desenhar() {
      var lista = palco.slice(), atrib = {}, usados = {};
      lista.forEach(function (id) { var s = streamDe(id); if (s) { atrib[id] = s; usados[s.id] = 1; } });
      var sobra = vals(recebidos).filter(function (s) { return !usados[s.id]; });
      lista.forEach(function (id) { if (!atrib[id] && id !== me.id && sobra.length) atrib[id] = sobra.shift(); });   /* sem mapa ainda: na ordem */
      U.$$('.lt', grade).forEach(function (t) { if (lista.indexOf(t.dataset.pub) < 0) t.parentNode.removeChild(t); });
      lista.forEach(function (id, i) {
        var t = U.$('.lt[data-pub="' + id + '"]', grade);
        if (!t) {
          t = document.createElement('div'); t.className = 'lt'; t.dataset.pub = id;
          var eu = id === me.id;
          t.innerHTML = '<video playsinline autoplay muted' + (eu ? ' class="espelho"' : '') + '></video>' +
            (o.marca && window.FL && FL.marcaVideoHtml ? '<div class="wm-v live-wm' + (eu ? ' leve' : '') + '" aria-hidden="true">' + FL.marcaVideoHtml(nomes[id] || '') + '</div>' : '') +
            '<span class="lt-nome"></span>' + (sou('host') && id !== hostId ? '<button class="lt-rm" data-rm="' + id + '">✕ Remover</button>' : '');
          var rm = U.$('.lt-rm', t); if (rm) rm.onclick = function () { remover(id); };
        }
        if (grade.children[i] !== t) grade.insertBefore(t, grade.children[i] || null);
        U.$('.lt-nome', t).textContent = (id === me.id ? 'Você' : '@' + String(nomes[id] || '').trim().replace(/\s+/g, '_')) + (id === hostId && lista.length > 1 ? ' · dono' : '');
        var v = U.$('video', t), s = atrib[id] || null;
        if (v.srcObject !== s) { v.srcObject = s; if (s) v.play().catch(function () {}); }
        v.muted = id === me.id || !som;
        if (id === me.id) v.classList.toggle('espelho', frente);
        t.classList.toggle('sem-video', !s);
      });
      grade.className = 'live-grade n' + Math.max(1, lista.length);
      m.el.classList.toggle('multi', lista.length > 1);
      var bs = U.$('.live-som', m.el); if (bs && sou('host')) bs.hidden = lista.length < 2;
    }
    function ligarSom() {
      var bs = U.$('.live-som', m.el); if (!bs) return;
      bs.onclick = function () {
        som = !som;
        U.$$('.lt video', grade).forEach(function (v) { var t = v.closest('.lt'); if (t && t.dataset.pub !== me.id) { v.muted = !som; v.play().catch(function () {}); } });
        bs.textContent = som ? (sou('viewer') ? '🔊 Som' : '🔊') : (sou('viewer') ? '🔇 Som' : '🔇');
      };
    }
    function contar() {
      var n = sou('host') ? Object.keys(arv).filter(function (k) { return !arv[k].guest; }).length : nTotal;
      U.$('.live-n', m.el).textContent = '👁 ' + n + (sou('host') ? '/' + o.maxViewers : '');
      if (sou('host') && live && n > (live.pico || 0)) { live.pico = n; sb.from('fl_lives').update({ pico: n }).eq('id', live.id).then(function () {}); }
    }

    /* ---- servir filhos (down) ---- */
    function fontes(excl) {
      var l = [], ex = excl && sids[excl];
      if (stream) l.push(stream);
      (sou('host') ? vals(gStreams) : vals(recebidos)).forEach(function (s) { if (s && s.id !== ex && l.indexOf(s) < 0) l.push(s); });
      return l;
    }
    function fecharFilho(id) { var pc = filhos[id]; if (pc) { delete filhos[id]; try { pc.close(); } catch (e) {} } }
    function criarFilho(id) {
      fecharFilho(id);
      var fs = fontes(id); if (!fs.length && !sou('host')) return false;
      var pc = new RTCPeerConnection(ICE); filhos[id] = pc;
      fs.forEach(function (s) { s.getTracks().forEach(function (t) { if (t.readyState !== 'ended') pc.addTrack(t, s); }); });
      pc.onicecandidate = function (e) { if (e.candidate) iceEnviar(id, 'd', e.candidate.toJSON()); };
      pc.onconnectionstatechange = function () {
        if (/failed|closed|disconnected/.test(pc.connectionState)) setTimeout(function () {
          if (filhos[id] === pc && /failed|closed|disconnected/.test(pc.connectionState)) { fecharFilho(id); if (sou('host')) removerNo(id, true); else sinal({ t: 'caiu', to: hostId, id: id }); ajustarQualidade(); }
        }, 5000);
      };
      pc.createOffer().then(function (of) { return pc.setLocalDescription(of); }).then(function () { if (filhos[id] === pc) sinal({ t: 'offer', k: 'd', to: id, sdp: pc.localDescription.toJSON() }); }).catch(function () {});
      return true;
    }
    function refazerFilhos() {   /* o que eu repasso mudou (entrou/saiu alguém do palco): renegocia com todos os filhos */
      clearTimeout(tRefaz);
      tRefaz = setTimeout(function () { Object.keys(filhos).forEach(function (id) { criarFilho(id); }); setTimeout(ajustarQualidade, 1500); }, 700);
    }

    /* ---- dono: árvore de espectadores ---- */
    function nPalco() { return palco.length; }
    function diretosMax() { var s = nPalco(), DS = L.DIR_TESTE || DIR_SOLO; return s === 1 ? DS : Math.max(1, Math.min(DS, Math.floor((S_MAX - (s - 1) * (s - 1)) / s))); }
    function capRepasse(d) { return d >= MAXD ? 0 : nPalco() <= 2 ? 2 : 1; }
    function nViewers() { return Object.keys(arv).filter(function (k) { return !arv[k].guest; }).length; }
    function removerNo(id, caiu) {
      var n = arv[id]; if (!n) return;
      delete arv[id];
      if (n.pai && n.pai !== hostId && arv[n.pai]) arv[n.pai].n = Math.max(0, arv[n.pai].n - 1);
      Object.keys(arv).forEach(function (k) { if (arv[k].pai === id) delete arv[k]; });   /* os filhos dele voltam a pedir vaga sozinhos */
      fecharFilho(id);
      contar(); ajustarQualidade();
      if (n.guest && caiu) tirarDoPalco(id, false);
    }
    function pedirVaga(from, evita) {
      if (palco.indexOf(from) >= 0) return;   /* convidado: entra por "entrar" */
      if (arv[from]) removerNo(from);
      if (nViewers() >= o.maxViewers) return sinal({ t: 'cheio', to: from });
      var dir = Object.keys(arv).filter(function (k) { return arv[k].pai === hostId && !arv[k].guest; }).length;
      anunciarDepois();
      if (dir < diretosMax()) { arv[from] = { pai: hostId, d: 1, ok: false, cap: 0, n: 0, t: Date.now() }; criarFilho(from); contar(); return; }
      var cand = Object.keys(arv).filter(function (k) { var x = arv[k]; return x.ok && k !== evita && x.n < x.cap && x.d < MAXD; })
        .sort(function (a, b) { return arv[a].d - arv[b].d || arv[a].n - arv[b].n; });
      if (!cand.length) return sinal({ t: 'cheio', to: from });
      var r = cand[0]; arv[r].n++;
      arv[from] = { pai: r, d: arv[r].d + 1, ok: false, cap: 0, n: 0, t: Date.now() };
      sinal({ t: 'via', to: from, pai: r });
      contar();
    }
    var tLimpa = null;
    function limparPendentes() {   /* vaga dada e nunca confirmada em 25 s = libera */
      Object.keys(arv).forEach(function (k) { var x = arv[k]; if (!x.ok && !x.guest && Date.now() - x.t > 25000) removerNo(k); });
    }
    var tAnun = null;
    function anunciarDepois() { clearTimeout(tAnun); tAnun = setTimeout(anunciarPalco, 1500); }   /* quem acabou de entrar recebe nomes/mapa */
    function anunciarPalco() {
      if (!sou('host')) return; clearTimeout(tAnun);
      var ns = {}, ss = {}; palco.forEach(function (id) { ns[id] = nomes[id] || ''; if (sids[id]) ss[id] = sids[id]; });
      sinal({ t: 'palco', ids: palco.slice(), nomes: ns, sids: ss, n: nViewers() });
    }
    function tirarDoPalco(id, avisar) {
      var i = palco.indexOf(id); if (i < 0) return;
      palco.splice(i, 1);
      if (ups[id]) { try { ups[id].close(); } catch (e) {} delete ups[id]; }
      delete gStreams[id]; delete sids[id];
      if (arv[id]) { var n = arv[id]; delete arv[id]; Object.keys(arv).forEach(function (k) { if (arv[k].pai === id) delete arv[k]; }); }
      fecharFilho(id);
      if (avisar) sinal({ t: 'remover', to: id });
      desenhar(); refazerFilhos(); anunciarPalco(); contar();
      if (L.aoMudarPalco) try { L.aoMudarPalco(); } catch (e) {}
    }
    function remover(id) {
      dlgMarca({ titulo: 'Remover da live', msg: 'Tirar ' + (nomes[id] || 'este perfil') + ' da live? A câmera dele sai da tela.', ok: 'Remover', cancelar: 'Cancelar' }).then(function (ok) {
        if (!ok) return;
        if (convs[id]) sb.rpc('fl_live_sair', { p_conv: convs[id] }).then(function () {});
        tirarDoPalco(id, true);
      });
    }
    function aceitarConvidado(p) {
      if (palco.indexOf(p.from) >= 0) { anunciarPalco(); return; }
      if (nPalco() >= MAX_PALCO) return sinal({ t: 'palcocheio', to: p.from });
      sb.from('fl_live_convites').select('id,convidado_id,status').eq('id', p.conv).maybeSingle().then(function (r) {
        var c = r.data;
        if (!c || c.convidado_id !== p.from || c.status !== 'aceito' || fim) return sinal({ t: 'remover', to: p.from });
        if (palco.indexOf(p.from) >= 0) return anunciarPalco();
        if (nPalco() >= MAX_PALCO) return sinal({ t: 'palcocheio', to: p.from });
        if (arv[p.from]) removerNo(p.from);
        palco.push(p.from); nomes[p.from] = p.ap || ''; convs[p.from] = c.id; if (p.sid) sids[p.from] = p.sid;
        arv[p.from] = { pai: hostId, d: 1, ok: false, cap: 0, n: 0, guest: true, t: Date.now() };
        criarFilho(p.from);
        desenhar(); anunciarPalco(); contar();
        if (L.aoMudarPalco) try { L.aoMudarPalco(); } catch (e) {}
      });
    }

    /* ---- lado filho (espectador / convidado / quem repassa) ---- */
    function pedirAoDono(evita) {
      if (fim || sou('host')) return;
      esperado = hostId; clearTimeout(tJoin); clearTimeout(tVia);
      sinal({ t: 'join', to: hostId, evita: evita || null });
      tJoin = setTimeout(function () {
        if (paiPc || fim) return;
        if (++tentJoin > 8) { falha('Quem transmite não respondeu. A live pode ter acabado ou a internet dele caiu.', function () { tentJoin = 0; pedirAoDono(); }); return; }
        pedirAoDono(evita);
      }, 4000);
    }
    function perdiPai(motivo) {
      if (paiPc) { try { paiPc.close(); } catch (e) {} }
      paiPc = null; pai = null; recebidos = {}; okEnviado = false;
      if (Object.keys(filhos).length) { sinal({ t: 'perdi' }); Object.keys(filhos).forEach(fecharFilho); }
      desenhar();
      if (!fim) { info.textContent = motivo || 'Reconectando…'; tentJoin = 0; setTimeout(function () { pedirAoDono(); }, 400 + Math.random() * 1600); }
    }
    function receberOferta(p) {
      if (sou('host')) return;
      if (p.from !== esperado && p.from !== hostId) return;
      clearTimeout(tJoin); clearTimeout(tVia);
      if (paiPc) { try { paiPc.close(); } catch (e) {} }
      var pc = new RTCPeerConnection(ICE); paiPc = pc; pai = p.from; recebidos = {}; okEnviado = false;
      pc.ontrack = function (e) {
        var s = e.streams && e.streams[0]; if (!s || paiPc !== pc) return;
        recebidos[s.id] = s; info.textContent = '';
        desenhar(); if (Object.keys(filhos).length) refazerFilhos();
        if (!okEnviado && pc.connectionState === 'connected') { okEnviado = true; sinal({ t: 'ok', to: hostId, pai: pai, cap: repassa && !noPalco ? 2 : 0 }); }
      };
      pc.onicecandidate = function (e) { if (e.candidate) iceEnviar(p.from, 'd', e.candidate.toJSON()); };
      pc.onconnectionstatechange = function () {
        if (paiPc !== pc) return;
        if (pc.connectionState === 'connected' && !okEnviado) { okEnviado = true; falhasIce = 0; info.textContent = ''; sinal({ t: 'ok', to: hostId, pai: pai, cap: repassa && !noPalco ? 2 : 0 }); }
        if (/failed|disconnected/.test(pc.connectionState)) setTimeout(function () {
          if (paiPc !== pc || !/failed|disconnected|closed/.test(pc.connectionState)) return;
          var semNada = pc.connectionState === 'failed' && !Object.keys(recebidos).length;
          if (semNada && ++falhasIce >= 3) {   /* 1.8.6: 3 tentativas sem imagem = a rede não deixa passar (sem TURN) */
            try { pc.close(); } catch (e) {} paiPc = null; pai = null; desenhar();
            return falha(MSG_REDE, function () { falhasIce = 0; tentJoin = 0; pedirAoDono(); });
          }
          perdiPai(semNada ? 'Não deu para conectar o vídeo (a rede bloqueou). Tentando de novo…' : 'Reconectando…');
        }, 5000);
      };
      pc.setRemoteDescription(p.sdp).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { if (paiPc === pc) sinal({ t: 'answer', k: 'd', to: p.from, sdp: pc.localDescription.toJSON() }); }).catch(function () {});
    }
    function pedidoDeFilho(p) {   /* alguém (indicado pelo dono) pede para EU repassar */
      if (sou('host')) return;
      var cap = repassa && !noPalco ? 2 : noPalco ? 1 : 0;
      if (!paiPc || !Object.keys(recebidos).length || Object.keys(filhos).length >= cap) return sinal({ t: 'naoda', to: p.from });
      if (!criarFilho(p.from)) sinal({ t: 'naoda', to: p.from });
    }

    /* ---- convidado: meu vídeo sobe para o dono ---- */
    function subirVideo() {
      if (upPc || !stream || fim) return;
      var pc = new RTCPeerConnection(ICE); upPc = pc;
      stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      pc.onicecandidate = function (e) { if (e.candidate) iceEnviar(hostId, 'u', e.candidate.toJSON()); };
      pc.onconnectionstatechange = function () {
        if (upPc !== pc) return;
        if (pc.connectionState === 'connected') { info.textContent = ''; upQualidade(); }
        if (pc.connectionState === 'failed') falha('Seu vídeo não chegou a quem transmite: ' + MSG_REDE, function () { if (upPc) { try { upPc.close(); } catch (e) {} upPc = null; } subirVideo(); });
      };
      pc.createOffer().then(function (of) { return pc.setLocalDescription(of); }).then(function () { sinal({ t: 'offer', k: 'u', to: hostId, sdp: pc.localDescription.toJSON() }); }).catch(function () {});
    }
    function deixarPalco(motivo) {   /* convidado volta a ser espectador */
      if (!sou('guest')) return;
      noPalco = false; papel = 'viewer'; clearInterval(tEntrar);
      if (upPc) { try { upPc.close(); } catch (e) {} upPc = null; }
      pararCam();
      var i = palco.indexOf(me.id); if (i >= 0) palco.splice(i, 1);
      m.el.classList.remove('papel-guest'); m.el.classList.add('papel-viewer');
      var vb = U.$('.live-vira', m.el); if (vb) vb.remove(); var mk = U.$('.live-masc', m.el); if (mk) mk.remove(); if (pan) { pan.remove(); pan = null; }
      var sp = U.$('.live-sairp', m.el); if (sp) sp.remove();
      desenhar();
      if (motivo) toast(motivo);
      perdiPai('Você saiu do palco. Continuando como espectador…');
    }

    /* ---- mensagens ---- */
    function aoSinal(msg) {
      var p = msg.payload || {}; if (fim) return;
      var pM = p.to === me.id, t = p.t;
      if (t === 'msg') return addMsg(m, p.nome, p.txt, p.p);
      if (t === 'cor') return coracao(m);
      if (t === 'fim' && p.from === hostId) return acabou();
      if (sou('host')) {
        if (t === 'join' && (p.to === hostId || !p.to)) pedirVaga(p.from, p.evita);
        else if (t === 'answer' && pM && p.k === 'd' && filhos[p.from]) filhos[p.from].setRemoteDescription(p.sdp).then(function () { setTimeout(ajustarQualidade, 300); }).catch(function () {});
        else if (t === 'ice' && pM && p.k === 'd' && filhos[p.from]) addIce(filhos[p.from], p);
        else if (t === 'ice' && pM && p.k === 'u' && ups[p.from]) addIce(ups[p.from], p);
        else if (t === 'ok' && pM && arv[p.from]) { var x = arv[p.from]; x.ok = true; x.cap = x.guest ? capRepasse(1) && 1 : Math.min(p.cap || 0, capRepasse(x.d)); }
        else if (t === 'caiu' && pM) removerNo(p.id);
        else if ((t === 'leave' || t === 'perdi') && arv[p.from]) { if (t === 'perdi') { Object.keys(arv).forEach(function (k) { if (arv[k].pai === p.from) delete arv[k]; }); arv[p.from].n = 0; } else removerNo(p.from); }
        else if (t === 'entrar' && pM) aceitarConvidado(p);
        else if (t === 'saiPalco' && palco.indexOf(p.from) >= 0) tirarDoPalco(p.from, false);
        else if (t === 'offer' && pM && p.k === 'u' && palco.indexOf(p.from) >= 0) {
          if (ups[p.from]) { try { ups[p.from].close(); } catch (e) {} }
          var g = p.from, pc = new RTCPeerConnection(ICE); ups[g] = pc;
          pc.ontrack = function (e) { var s = e.streams && e.streams[0]; if (!s || ups[g] !== pc) return; gStreams[g] = s; sids[g] = s.id; desenhar(); refazerFilhos(); anunciarPalco(); };
          pc.onicecandidate = function (e) { if (e.candidate) iceEnviar(g, 'u', e.candidate.toJSON()); };
          pc.onconnectionstatechange = function () { if (ups[g] === pc && /failed|closed/.test(pc.connectionState)) setTimeout(function () { if (ups[g] === pc && /failed|closed|disconnected/.test(pc.connectionState)) tirarDoPalco(g, true); }, 8000); };
          pc.setRemoteDescription(p.sdp).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
            .then(function () { sinal({ t: 'answer', k: 'u', to: g, sdp: pc.localDescription.toJSON() }); }).catch(function () {});
        }
        return;
      }
      /* espectador / convidado */
      if (t === 'offer' && pM && p.k === 'd') receberOferta(p);
      else if (t === 'answer' && pM && p.k === 'u' && upPc) upPc.setRemoteDescription(p.sdp).then(function () { setTimeout(upQualidade, 300); }).catch(function () {});
      else if (t === 'answer' && pM && p.k === 'd' && filhos[p.from]) filhos[p.from].setRemoteDescription(p.sdp).then(function () { setTimeout(ajustarQualidade, 300); }).catch(function () {});
      else if (t === 'ice' && pM && p.k === 'd') { if (filhos[p.from]) addIce(filhos[p.from], p); else if (paiPc && p.from === pai) addIce(paiPc, p); }
      else if (t === 'ice' && pM && p.k === 'u' && upPc) addIce(upPc, p);
      else if (t === 'join' && pM) pedidoDeFilho(p);
      else if (t === 'via' && pM && !noPalco) {
        esperado = p.pai; clearTimeout(tJoin); clearTimeout(tVia);
        sinal({ t: 'join', to: p.pai });
        tVia = setTimeout(function () { if (!paiPc) pedirAoDono(p.pai); }, 6000);
      }
      else if (t === 'naoda' && pM && !paiPc) pedirAoDono(p.from);
      else if (t === 'cheio' && pM) { clearTimeout(tJoin); info.textContent = 'Live lotada no momento (limite de espectadores). Tente daqui a pouco.'; }
      else if ((t === 'leave' || t === 'perdi') && p.from === pai && pai !== hostId) perdiPai();
      else if (t === 'leave' && p.from === hostId) acabou();
      else if (t === 'inicio' && !paiPc) { tentJoin = 0; pedirAoDono(); }
      else if (t === 'palco' && p.from === hostId) {
        palco = (p.ids || [hostId]).slice(0, MAX_PALCO); nomes = p.nomes || nomes; sids = p.sids || {}; nTotal = p.n || 0;
        if (sou('guest')) {
          if (palco.indexOf(me.id) >= 0) { if (!noPalco) { noPalco = true; clearInterval(tEntrar); info.textContent = ''; } subirVideo(); }
          else if (noPalco) deixarPalco('Você saiu do palco.');
        }
        desenhar(); contar();
      }
      else if (t === 'remover' && pM && sou('guest')) deixarPalco('Quem transmite tirou você do palco.');
      else if (t === 'palcocheio' && pM && sou('guest')) { sb.rpc('fl_live_sair', { p_conv: o.conv }).then(function () {}); deixarPalco('O palco já tem ' + MAX_PALCO + ' pessoas. Você continua assistindo.'); }
    }
    function acabou() {
      if (fim) return;
      info.textContent = 'A live terminou.';
      sair(true);
    }
    function sair(semAviso) {
      if (fim) return; fim = true;
      clearTimeout(tJoin); clearTimeout(tVia); clearInterval(tEntrar); clearInterval(tLimpa);
      if (sou('host')) {
        sinalFim({ t: 'fim' });
        if (live) sb.from('fl_lives').update({ status: 'encerrada', ended_at: new Date().toISOString() }).eq('id', live.id).then(function () {});
      } else {
        if (sou('guest') && o.conv) sb.rpc('fl_live_sair', { p_conv: o.conv }).then(function () {}, function () {});
        if (sou('guest') && noPalco) sinalFim({ t: 'saiPalco' });
        sinalFim({ t: 'leave' });
      }
      Object.keys(filhos).forEach(fecharFilho);
      vals(ups).forEach(function (pc) { try { pc.close(); } catch (e) {} });
      if (paiPc) try { paiPc.close(); } catch (e) {}
      if (upPc) try { upPc.close(); } catch (e) {}
      pararCam();
      var chV = ch; setTimeout(function () { if (chV && (!sb.getChannels || sb.getChannels().indexOf(chV) >= 0)) sb.removeChannel(chV); }, 500);   /* 1.8.6 */
      if (L.atual === m) L.atual = null;
      if (sou('host') && L.aoEncerrar) try { L.aoEncerrar(); } catch (e) {}
    }
    m.aoFechar = function () { sair(); };
    window.addEventListener('pagehide', function () { sair(); });
    if (sou('host')) {
      /* 1.8: confirmar antes de encerrar (✕ e Voltar do Android), no estilo da caixa da marca */
      m.voltar = function () {
        if (m.perguntando) return; m.perguntando = true;
        dlgMarca({ titulo: 'Encerrar live', msg: 'Você quer mesmo encerrar a live?', ok: 'Encerrar', cancelar: 'Continuar' }).then(function (ok) { m.perguntando = false; if (ok) m.fechar(); });
      };
    }

    /* ---- câmera (dono e convidado) ---- */
    function pararCam() { if (mproc) { mproc.parar(); mproc = null; } if (cruV) cruV.stop(); cruV = null; FL.pararStream(stream); stream = null; }
    function trocarFaixa(velha, nova) {   /* 1.9.3: troca a trilha nos envios (replaceTrack, sem renegociar) e dentro do MESMO stream (mantém o id do mapa do palco) */
      var pcs = vals(filhos); if (upPc) pcs.push(upPc);
      pcs.forEach(function (pc) { try { pc.getSenders().forEach(function (snd) { if (snd.track === velha) { var x = snd.replaceTrack(nova); if (x && x.catch) x.catch(function () {}); } }); } catch (e) {} });
      if (stream && velha !== nova) { stream.removeTrack(velha); stream.addTrack(nova); }
      var v = U.$('.lt[data-pub="' + me.id + '"] video', grade); if (v && stream) { v.srcObject = null; v.srcObject = stream; v.play().catch(function () {}); }
    }
    function ligarCamera() {
      return FL.abrirCamera(frente, true).then(function (s) {
        if (!stream) { stream = s; cruV = s.getVideoTracks()[0] || null; desenhar(); return window.FLMascara && FLMascara.ligada ? mascara(true) : null; }
        s.getTracks().forEach(function (nt) {
          var vel = stream.getTracks().filter(function (t) { return t.kind === nt.kind; })[0];
          if (nt.kind === 'video') { var cv = cruV; cruV = nt; if (mproc) { mproc.fonte(nt); if (cv) cv.stop(); return; } }
          if (vel) { trocarFaixa(vel, nt); vel.stop(); } else stream.addTrack(nt);
        });
        desenhar();
      });
    }
    /* 1.9.3: 🎭 máscara — liga/desliga/troca a qualquer momento sem reiniciar a live */
    function mascara(on) {
      if (!window.FLMascara || !stream || !cruV) return Promise.resolve();
      if (!on) { if (mproc) { var p0 = mproc; mproc = null; trocarFaixa(p0.track, cruV); p0.parar(); } return Promise.resolve(); }
      if (mproc) return Promise.resolve();
      var info0 = info.textContent; info.textContent = 'Carregando máscara…';
      var lento = function () { FLMascara.ligada = false; if (pan) pan.pinta(); mascara(false); toast('Seu aparelho ficou lento com a máscara. Seguimos com a câmera normal.'); };
      return FLMascara.processar(cruV, { espelho: function () { return frente; }, lento: lento }).then(function (p) {
        if (info.textContent === 'Carregando máscara…') info.textContent = info0;
        if (fim || !stream || mproc || !FLMascara.ligada) return p.parar();
        mproc = p; trocarFaixa(cruV, p.track);
      }).catch(function () {
        if (info.textContent === 'Carregando máscara…') info.textContent = info0;
        FLMascara.ligada = false; if (pan) pan.pinta(); toast('Máscara indisponível neste aparelho. Seguimos com a câmera normal.');
      });
    }
    var mb = U.$('.live-masc', m.el);
    if (mb && !window.FLMascara) mb.remove();
    else if (mb) mb.onclick = function () {
      if (!pan) { pan = FLMascara.seletor(function (on) { mascara(on); }); pan.classList.add('msk-live'); m.el.appendChild(pan); return; }
      pan.hidden = !pan.hidden;
    };
    m.mascara = {
      ligar: mascara,
      estado: function () {
        var l = []; vals(filhos).concat(upPc ? [upPc] : []).forEach(function (pc) { pc.getSenders().forEach(function (x) { if (x.track && x.track.kind === 'video') l.push(mproc && x.track === mproc.track ? 'mascara' : x.track === cruV ? 'camera' : 'outro'); }); });
        return { on: !!mproc, fps: mproc ? mproc.fps : 0, faces: mproc ? mproc.faces : 0, desenhos: mproc ? mproc.desenhos : 0, envio: l, streamVideo: stream && stream.getVideoTracks()[0] ? (mproc && stream.getVideoTracks()[0] === mproc.track ? 'mascara' : 'camera') : null };
      }
    };
    var vb = U.$('.live-vira', m.el);
    if (vb) vb.onclick = function () { frente = !frente; ligarCamera().catch(function (e) { toast(FL.erroCamera(e)); }); };
    ligarSom();
    var sp = U.$('.live-sairp', m.el);
    if (sp) sp.onclick = function () {
      sb.rpc('fl_live_sair', { p_conv: o.conv }).then(function () {});
      sinal({ t: 'saiPalco' });
      deixarPalco('Você saiu do palco.');
    };

    /* ---- conectar ---- */
    function conectar() {
      return canal(sb, live.id).then(function (c) {
        ch = c;
        ch.on('broadcast', { event: 'sinal' }, aoSinal);
        var meu = ch; inscrito = false; clearTimeout(tSub);
        var refazer = function () { if (fim) return; clearInterval(tEntrar); var v = ch; ch = null; Promise.resolve(v ? sb.removeChannel(v) : null).catch(function () {}).then(function () { if (!fim) conectar(); }); };
        tSub = setTimeout(function () { if (!inscrito && ch === meu && !fim) falha('Não conseguimos conectar à live (internet lenta ou instável).', refazer); }, 15000);   /* 1.8.6 */
        ch.subscribe(function (st) {
          if (ch !== meu) return;
          if (st === 'SUBSCRIBED') {
            clearTimeout(tSub);
            if (inscrito) { if (sou('host')) anunciarPalco(); else if (!paiPc && !noPalco) pedirAoDono(); return; }   /* reconectou sozinho */
            inscrito = true; if (m.erro) { m.erro = null; info.textContent = ''; }
            if (sou('host')) {
              info.textContent = 'Você está AO VIVO. Até ' + o.maxViewers + ' espectadores. Toque 👥 para chamar alguém online para a live.';
              sinal({ t: 'inicio' }); anunciarPalco(); setTimeout(function () { if (!fim && /AO VIVO/.test(info.textContent)) info.textContent = ''; }, 7000);
              tLimpa = setInterval(limparPendentes, 10000);
            } else if (sou('guest')) {
              info.textContent = 'Entrando no palco…';
              var ent = function () { if (!noPalco && !fim) sinal({ t: 'entrar', to: hostId, conv: o.conv, sid: stream ? stream.id : null, ap: me.apelido }); };
              esperado = hostId;   /* o dono abre o vídeo "down" para o convidado quando aceita o "entrar" */
              ent(); var k = 0; tEntrar = setInterval(function () { if (noPalco || ++k > 6) { clearInterval(tEntrar); if (!noPalco && !fim) { sb.rpc('fl_live_sair', { p_conv: o.conv }).then(function () {}, function () {}); deixarPalco('Quem transmite não confirmou sua entrada no palco (o convite pode ter sido cancelado). Você continua assistindo.'); } return; } ent(); }, 3000);
            } else { pedirAoDono(); }
          } else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && !inscrito) {
            clearTimeout(tSub);
            falha(st === 'TIMED_OUT' ? 'A conexão com a live demorou demais (internet lenta).' : sou('host') ? 'Falha na conexão da live.' : 'Não deu para entrar na live: ela pode ter acabado, ou o seu Premium venceu, ou a internet caiu.', refazer);
          }
        });
        ligarComentarios(sb, m, sinal, me, live.id);
      });
    }
    m.iniciar = function () {
      if (sou('viewer')) { info.textContent = 'Conectando à live…'; desenhar(); return conectar(); }
      info.textContent = 'Abrindo câmera e microfone…';
      var tCam;   /* 1.8.6: o pedido de permissão do iPhone pode ficar parado: limite de 25 s */
      var cam = Promise.race([ligarCamera(), new Promise(function (_, rej) { tCam = setTimeout(function () { var e = new Error('tempo'); e.name = 'FLTempo'; rej(e); }, 25000); })]);
      return cam.then(function () {
        clearTimeout(tCam); if (fim) return pararCam();
        if (sou('guest')) noPalco = false;
        desenhar();
        if (sou('host') && !live) {
          info.textContent = 'Iniciando a live…';
          return sb.from('fl_lives').insert({ user_id: me.id, titulo: o.titulo0 || null }).select().single().then(function (r) { if (r.error) throw r.error; live = r.data; m.live = live; return conectar(); });
        }
        return conectar();
      }).catch(function (e) {
        clearTimeout(tCam); if (fim) return;
        pararCam();
        var msg = e && e.name === 'FLTempo' ? 'A câmera e o microfone não abriram. ' + (window.IOS || /iPhone|iPad/.test(navigator.userAgent) ? 'No iPhone: toque em "aA" na barra do Safari › Ajustes do Site › Câmera e Microfone = Permitir (ou Ajustes › Safari).' : 'Permita câmera e microfone para este site.')
          : e && e.name ? FL.erroCamera(e) : FL.erro(e);
        if (sou('guest')) falha(msg, function () { m.iniciar(); }, { txt: '👀 Só assistir', fn: function () { sb.rpc('fl_live_sair', { p_conv: o.conv }).then(function () {}, function () {}); deixarPalco(null); conectar(); } });
        else falha(msg, function () { m.iniciar(); });
      });
    };
    m.palco = function () { return palco.slice(); };
    m.nomes = function () { return nomes; };
    m.remover = remover;
    L.atual = m;
    return m;
  }

  /* ---------- Transmitir ---------- */
  L.transmitir = function (sb, me, titulo, maxViewers, op) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    if (L.atual) try { L.atual.fechar(); } catch (e) {}
    op = op || {};
    var m = sala(sb, me, { papel: 'host', live: null, hostId: me.id, hostApelido: me.apelido, maxViewers: maxViewers || 6, titulo: titulo, titulo0: titulo, marca: !!op.marca });
    m.iniciar();
    var bc = U.$('.live-conv', m.el);
    if (bc) bc.onclick = function () { if (!m.live) return toast('Aguarde a live começar.'); if (op.convidar) op.convidar(m); };
    return m;
  };
  /* ---------- Assistir ---------- */
  L.assistir = function (sb, me, live, autor, op) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    if (L.atual) try { L.atual.fechar(); } catch (e) {}
    var m = sala(sb, me, { papel: 'viewer', live: live, hostId: live.user_id, hostApelido: autor ? autor.apelido : 'Live', titulo: (autor ? autor.apelido : 'Live') + (live.titulo ? ' · ' + live.titulo : ''),
      marca: !!(op && op.marca), esp: op && op.esp || null, repassar: !!(op && op.repassar !== false), admin: !op });   /* ADM (sem op): não repassa */
    m.iniciar();
    return m;
  };
  /* ---------- Entrar como convidado (1.8) ---------- */
  L.convidado = function (sb, me, live, autor, conv, op) {
    if (!L.suportado()) return aviso('Este aparelho/navegador não suporta lives.');
    if (L.atual) try { L.atual.fechar(); } catch (e) {}
    op = op || {};
    var m = sala(sb, me, { papel: 'guest', live: live, hostId: live.user_id, hostApelido: autor ? autor.apelido : 'Live', titulo: (autor ? autor.apelido : 'Live') + (live.titulo ? ' · ' + live.titulo : ''), marca: !!op.marca, conv: conv, repassar: true });
    m.iniciar();
    return m;
  };
  return L;
})();
