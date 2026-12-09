/* FireLove 1.5 — áudios no chat (estilo WhatsApp), só no aparelho + Supabase Storage (grátis).
   Gravar: segure o 🎤 (solte para enviar, deslize para a esquerda para cancelar). Toque rápido (ou quando o
   aparelho pede permissão do microfone no meio do toque, como no iPhone) = modo "travado": grava sem segurar,
   com 🗑️ Cancelar e ➤ Enviar. Máximo 2 min (envia sozinho ao chegar no limite).
   Formato: AAC/MP4 quando o navegador grava (Safari/iPhone e Chrome novo), senão WebM/Opus (Android/Chrome).
   Arquivo no bucket PRIVADO fl-audio em <remetente>/<destinatário>/<arquivo>: só os dois da conversa e o ADM leem
   (RLS em storage.objects); a reprodução usa URL assinada de 1 h. */
var FLAudio = (function () {
  var A = {};
  A.MAX_MS = 120000;
  A.MIN_MS = 700;
  A.BUCKET = 'fl-audio';
  A.suportado = function () { return !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
  A.mime = function () {
    var l = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    try { for (var i = 0; i < l.length; i++) if (MediaRecorder.isTypeSupported(l[i])) return l[i]; } catch (e) {}
    return '';
  };
  A.base = function (t) { t = String(t || '').split(';')[0].trim(); return t === 'audio/x-m4a' ? 'audio/mp4' : (t || 'audio/webm'); };
  A.ext = function (t) { t = A.base(t); return t === 'audio/mp4' ? 'm4a' : t === 'audio/aac' ? 'aac' : t === 'audio/ogg' ? 'ogg' : t === 'audio/mpeg' ? 'mp3' : 'webm'; };
  A.tempo = function (ms) { var s = Math.max(0, Math.round((ms || 0) / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  A.erroMic = function (e) {
    var n = (e && e.name) || '';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError')
      return 'Para gravar áudio, permita o uso do microfone.\n\n' + (IOS ? 'No iPhone: toque em "aA" (ou no cadeado) na barra do Safari › Ajustes do Site › Microfone › Permitir. Ou em Ajustes › Safari › Microfone.'
        : NATIVE ? 'No Android: Configurações › Apps › FireLove › Permissões › Microfone › Permitir.' : 'Toque no cadeado ao lado do endereço do site › Microfone › Permitir.');
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError') return 'Não encontramos um microfone neste aparelho.';
    if (n === 'NotReadableError') return 'O microfone está sendo usado por outro app. Feche o outro app e tente de novo.';
    return 'Não consegui usar o microfone (' + ((e && e.message) || n || 'erro') + ').';
  };

  /* ---------- gravador ligado ao botão 🎤 da barra do chat ----------
     opts: { barra: elemento .envio, botao: 🎤, enviar: function(blob, ms, tipo) -> Promise } */
  A.ligar = function (opts) {
    var bt = opts.botao, bar = opts.barra;
    var st = null;   /* {stream, rec, partes, t0, modo:'segurar'|'travado', x0, cancelado, timer, segurando} */
    var painel = document.createElement('div'); painel.className = 'grav'; painel.style.display = 'none';
    bar.insertBefore(painel, bt);
    function mostrar(on) {
      [].forEach.call(bar.children, function (c) { if (c !== painel && c !== bt) c.style.display = on ? 'none' : ''; });
      painel.style.display = on ? '' : 'none';
      bt.classList.toggle('on', !!on);
      if (!on) { bt.style.display = ''; painel.innerHTML = ''; }
    }
    function desenhar() {
      if (!st) return;
      var ms = st.t0 ? Date.now() - st.t0 : 0;
      if (st.modo === 'travado') {
        bt.style.display = 'none';
        if (!painel.querySelector('.grav-x')) {
          painel.innerHTML = '<button type="button" class="grav-x" aria-label="Cancelar">🗑️</button><span class="grav-dot"></span><b class="grav-t">0:00</b><span class="grav-d">Gravando…</span><button type="button" class="grav-ok" aria-label="Enviar">➤</button>';
          painel.querySelector('.grav-x').onclick = function () { parar(false); };
          painel.querySelector('.grav-ok').onclick = function () { parar(true); };
        }
      } else if (!painel.querySelector('.grav-d')) {
        painel.innerHTML = '<span class="grav-dot"></span><b class="grav-t">0:00</b><span class="grav-d">‹ Deslize para cancelar</span>';
      }
      var t = painel.querySelector('.grav-t'); if (t) t.textContent = st.t0 ? A.tempo(ms) : '…';
      if (st.t0 && ms >= A.MAX_MS) parar(true);
    }
    function limpar() {
      if (!st) return;
      clearInterval(st.timer);
      try { st.stream && st.stream.getTracks().forEach(function (k) { k.stop(); }); } catch (e) {}
      st = null; mostrar(false);
    }
    function parar(enviar) {
      if (!st || st.parando) return;
      st.parando = true;
      var s = st, ms = s.t0 ? Date.now() - s.t0 : 0;
      if (!s.rec || s.rec.state === 'inactive') { limpar(); return; }
      s.rec.onstop = function () {
        var tipo = A.base(s.rec.mimeType || s.tipo), blob = new Blob(s.partes, { type: tipo });
        limpar();
        if (!enviar) return;
        if (ms < A.MIN_MS || !blob.size) return toast('Segure o 🎤 para gravar um áudio.');
        opts.enviar(blob, Math.min(ms, A.MAX_MS), tipo);
      };
      try { s.rec.stop(); } catch (e) { limpar(); }
    }
    function comecar() {
      if (st) return;
      if (!A.suportado()) { aviso('Este navegador não grava áudio. Atualize o navegador (no iPhone: iOS 14.3 ou mais novo).'); return; }
      st = { partes: [], modo: 'segurar', segurando: true, tipo: A.mime() };
      var meu = st;
      mostrar(true); desenhar();
      st.timer = setInterval(desenhar, 200);
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
        if (st !== meu) { stream.getTracks().forEach(function (k) { k.stop(); }); return; }
        st.stream = stream;
        var o = { audioBitsPerSecond: 48000 }; if (st.tipo) o.mimeType = st.tipo;
        var rec; try { rec = new MediaRecorder(stream, o); } catch (e) { rec = new MediaRecorder(stream); }
        st.rec = rec;
        rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) meu.partes.push(ev.data); };
        rec.start(250);
        st.t0 = Date.now();
        if (!st.segurando) st.modo = 'travado';   /* soltou enquanto o aparelho pedia permissão: grava sem segurar */
        try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) {}
        desenhar();
      }).catch(function (e) { if (st === meu) limpar(); aviso(A.erroMic(e), '🎤 Microfone'); });
    }
    bt.addEventListener('pointerdown', function (ev) {
      if (st && st.modo === 'travado') return;
      ev.preventDefault();
      try { bt.setPointerCapture(ev.pointerId); } catch (e) {}
      comecar();
      if (st) { st.x0 = ev.clientX; st.down = Date.now(); }
    });
    bt.addEventListener('pointermove', function (ev) {
      if (!st || st.modo !== 'segurar' || !st.segurando) return;
      var dx = ev.clientX - st.x0;
      var d = painel.querySelector('.grav-d'); if (d) d.style.transform = 'translateX(' + Math.min(0, dx) + 'px)';
      if (dx < -90) { st.segurando = false; parar(false); toast('Áudio cancelado'); }
    });
    function soltar(cancelou) {
      if (!st || st.modo !== 'segurar' || !st.segurando) return;
      st.segurando = false;
      if (!st.t0) return;                                                    /* ainda abrindo o microfone: vira travado */
      if (cancelou || Date.now() - st.down < 600) { st.modo = 'travado'; desenhar(); return; }   /* toque rápido = travado */
      parar(true);
    }
    bt.addEventListener('pointerup', function () { soltar(false); });
    bt.addEventListener('pointercancel', function () { soltar(true); });
    bt.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
    return { cancelar: function () { if (st) parar(false); }, gravando: function () { return !!st; } };
  };

  /* ---------- envio: sobe o arquivo e grava a mensagem ---------- */
  A.enviar = function (sb, de, para, blob, ms, tipo, resp) {   /* 1.7.8: resp = id da mensagem citada (opcional) */
    var tp = A.base(tipo), p = de + '/' + para + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + A.ext(tp);
    return sb.storage.from(A.BUCKET).upload(p, blob, { contentType: tp, upsert: false, cacheControl: '3600' }).then(function (r) {
      if (r.error) throw r.error;
      var ins = { from_id: de, to_id: para, audio: p, audio_ms: Math.round(ms) }; if (resp) ins.reply_to = resp;
      return sb.from('fl_messages').insert(ins).then(function (x) {
        if (x.error) { sb.storage.from(A.BUCKET).remove([p]).then(function () {}, function () {}); throw x.error; }
        return p;
      });
    });
  };

  /* ---------- bolha de áudio ---------- */
  A.bolha = function (path, ms) {
    return '<div class="aud" data-audio="' + U.esc(path) + '" data-ms="' + (ms || 0) + '"><button type="button" class="aud-p" aria-label="Tocar">▶</button>' +
      '<div class="aud-bar"><i></i></div><span class="aud-t">' + A.tempo(ms) + '</span></div>';
  };
  var cache = {}, tocando = null;
  function urls(sb, paths) {
    var agora = Date.now(), falta = paths.filter(function (p, i, a) { return a.indexOf(p) === i && (!cache[p] || cache[p].ate < agora); });
    var f = falta.length ? sb.storage.from(A.BUCKET).createSignedUrls(falta, 3600).then(function (r) {
      (r.data || []).forEach(function (x) { if (x.signedUrl) cache[x.path] = { url: x.signedUrl, ate: agora + 50 * 60000 }; });
    }).catch(function () {}) : Promise.resolve();
    return f.then(function () { var m = {}; paths.forEach(function (p) { if (cache[p]) m[p] = cache[p].url; }); return m; });
  }
  /* liga as bolhas de um container (busca as URLs assinadas ANTES do toque: no iPhone o play precisa vir direto do toque) */
  A.preencher = function (sb, el) {
    var l = [].slice.call((el || document).querySelectorAll('.aud[data-audio]')).filter(function (d) { return d.dataset.ok !== '1'; });
    if (!l.length) return Promise.resolve();
    return urls(sb, l.map(function (d) { return d.dataset.audio; })).then(function (m) {
      l.forEach(function (d) {
        var u = m[d.dataset.audio], bt = d.querySelector('.aud-p'), bar = d.querySelector('.aud-bar'), fill = bar.querySelector('i'), tx = d.querySelector('.aud-t');
        var total = (+d.dataset.ms || 0) / 1000;
        d.dataset.ok = '1';
        if (!u) { d.classList.add('erro'); tx.textContent = 'indisponível'; bt.disabled = true; return; }
        var au = new Audio(); au.preload = 'none'; au.src = u; d._au = au;
        var dur = function () { return isFinite(au.duration) && au.duration > 0 ? au.duration : total; };
        var att = function () { var D = dur() || 1; fill.style.width = Math.min(100, au.currentTime / D * 100) + '%'; tx.textContent = A.tempo((au.paused && !au.currentTime ? D : au.currentTime) * 1000); };
        au.ontimeupdate = att;
        au.onplay = function () { bt.textContent = '⏸'; bt.setAttribute('aria-label', 'Pausar'); };
        au.onpause = function () { bt.textContent = '▶'; bt.setAttribute('aria-label', 'Tocar'); att(); };
        au.onended = function () { au.currentTime = 0; fill.style.width = '0%'; tx.textContent = A.tempo(dur() * 1000); };
        au.onerror = function () { d.classList.add('erro'); tx.textContent = 'não toca aqui'; bt.textContent = '▶'; };
        bt.onclick = function (ev) {
          ev.stopPropagation();
          if (au.paused) {
            if (tocando && tocando !== au) try { tocando.pause(); } catch (e) {}
            tocando = au;
            var pp = au.play(); if (pp && pp.catch) pp.catch(function () { d.classList.add('erro'); tx.textContent = 'não toca aqui'; });
          } else au.pause();
        };
        bar.onclick = function (ev) {
          ev.stopPropagation();
          var r = bar.getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
          try { au.currentTime = f * dur(); att(); } catch (e) {}
        };
      });
    });
  };
  A.ocupado = function () { return !!(tocando && !tocando.paused && !tocando.ended); };
  A.pararTudo = function () { if (tocando) try { tocando.pause(); } catch (e) {} tocando = null; };
  return A;
})();
