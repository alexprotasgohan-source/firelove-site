/* FireLove — núcleo: cliente Supabase, mídia (redução, envio, URLs assinadas), visualizador em tela cheia,
   câmera na página, OCR anti-números (tesseract.js local), "cobrir rosto" do editor (face-api.js local, carregado só quando usado),
   aviso de print/gravação e mensagens de erro. */
var FL = (function () {
  var D = {};
  function abs(p) { return new URL(p, location.href).href; }

  /* ---------- Regras de plano ---------- */
  D.isPremium = function (c, agora) {
    agora = agora ? new Date(agora) : new Date();
    return !!(c && c.status === 'aprovado' && c.premium_until && new Date(c.premium_until).getTime() > agora.getTime());
  };
  D.diasRestantes = function (c) {
    if (!c || !c.premium_until) return 0;
    var ms = new Date(c.premium_until).getTime() - Date.now();
    return ms > 0 ? Math.ceil(ms / 86400000) : 0;
  };
  D.estender = function (atual, dias) {
    var a = Date.now(), base = Math.max(a, atual ? new Date(atual).getTime() : a);
    return new Date(base + dias * 86400000);
  };
  D.idadeOk = function (n) { n = parseInt(n, 10); return n >= 18 && n <= 110; };
  /* 1.5: CPF (dígitos verificadores; recusa 000.000.000-00 e repetidos) — espelho de fl_cpf_valido no banco */
  D.cpfValido = function (v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (var t = 9; t < 11; t++) {
      var s = 0; for (var i = 0; i < t; i++) s += +d[i] * (t + 1 - i);
      var r = (s * 10) % 11; if (r === 10) r = 0;
      if (r !== +d[t]) return false;
    }
    return true;
  };
  D.mascararCPF = function (v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 11 ? '***.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-**' : '—'; };
  D.formatarCPF = function (v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 11 ? d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9) : d; };
  /* idade completa hoje (data de hoje em Brasília) */
  D.idadeEm = function (aa, mm, dd) {
    var h;
    try { h = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number); }
    catch (e) { var x = new Date(); h = [x.getFullYear(), x.getMonth() + 1, x.getDate()]; }
    var i = h[0] - aa; if (h[1] < mm || (h[1] === mm && h[2] < dd)) i--;
    return i;
  };
  D.estrela = function (c) { return D.isPremium(c) ? ' <span class="estrela" title="Premium">★</span>' : ''; };
  D.erro = function (e) {
    var m = String((e && (e.message || e.error_description || e.msg)) || e || '');
    var cp = m.match(/FL_CPF_[A-Z]+: ?([^\n]*)/); if (cp) return cp[1];
    if (/fl_cpf_cpf_key|duplicate key.*cpf/i.test(m)) return 'Este CPF já está cadastrado.';
    if (/FL_AUDIO/.test(m)) return 'Não consegui enviar o áudio. Tente de novo.';
    if (/FL_NUMERO_PROIBIDO/.test(m)) return Filtro.MSG;
    if (/FL_EMAIL_BANIDO|Database error saving new user/i.test(m)) return 'Este e-mail foi banido do FireLove e não pode ser usado.';
    if (/banned/i.test(m)) return 'Esta conta foi banida do FireLove.';
    var ct = m.match(/FL_(?:CURTIR|PUSH|POST|REACAO): ?([^\n]*)/); if (ct) return ct[1];   /* 1.8.6 */
    if (/FL_SO_PREMIUM/.test(m)) return 'Isso é exclusivo do Premium.';
    var mi = m.match(/FL_MIDIAS(?:_GRANDE)?: ?([^\n]*)/); if (mi) return mi[1].charAt(0).toUpperCase() + mi[1].slice(1) + '.';   /* 1.8.5 */
    if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/already registered|already been registered|User already/i.test(m)) return 'Este e-mail já tem cadastro. Use "Entrar".';
    if (/Password should be|weak.?password/i.test(m)) return 'Senha fraca: use pelo menos 6 caracteres.';
    if (/valid email|invalid.*email|email.*invalid/i.test(m)) return 'E-mail inválido.';
    if (/row-level security|permission denied|42501|violates row/i.test(m)) return 'Sem permissão para esta ação.';
    if (/Failed to fetch|NetworkError|network|Load failed/i.test(m)) return 'Sem conexão com a internet. Tente de novo.';
    if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
    if (/JWT|expired/i.test(m)) return 'Sua sessão expirou. Entre de novo.';
    if (/idade/i.test(m)) return 'Os dois precisam ter 18 anos ou mais.';
    if (/mime type|not supported/i.test(m)) return 'Formato de arquivo não aceito.';
    if (/exceeded the maximum allowed size|Payload too large|413/i.test(m)) return 'Arquivo grande demais (máximo 50 MB).';
    return m || 'Algo deu errado.';
  };

  /* ---------- Cliente ---------- */
  D.init = function (nomeApp) {
    D.app = nomeApp;   /* 1.9.5: ADM isento do filtro de números */
    if (D.sb) return D.sb;
    D.sb = window.supabase.createClient(FL_CFG.url, FL_CFG.key, {
      auth: { storage: window.SafeLS, storageKey: 'fl-auth-' + nomeApp, persistSession: true, autoRefreshToken: true, detectSessionInUrl: !NATIVE }
    });
    return D.sb;
  };

  /* ---------- 1.5: filtros automáticos liga/desliga (ADM › Ajustes; fl_settings). Os dois começam DESLIGADOS. ----------
     numeros: texto (chat, posts, comentários, bio, lives). fotos: borrar números por OCR + estimar idade (fotos, vídeos, live). */
  D.filtros = { numeros: false, fotos: false };
  D.setFiltros = function (cfg) { cfg = cfg || {}; D.filtros = { numeros: !!cfg.filtro_numeros, fotos: !!cfg.filtro_fotos }; };
  /* ---------- Filtro de texto (cliente; o banco confere de novo quando ligado) ---------- */
  D.textoOk = function (t, onde) {
    if (D.app === 'admin' || !D.filtros.numeros || !Filtro.temNumero(t)) return true;
    try { D.sb.rpc('fl_log_hit', { p_onde: onde || 'texto', p_trecho: String(t).slice(0, 300) }).then(function () {}); } catch (e) {}
    aviso(Filtro.MSG, '🚫 Números proibidos');
    return false;
  };

  /* ---------- Imagens ---------- */
  function carregarImg(src) {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Não consegui abrir esta imagem. Tente outra foto.')); }; i.src = src; });
  }
  D.reduzir = function (file, max, q) {
    max = max || 1280; q = q || 0.82;
    var url = URL.createObjectURL(file);
    return carregarImg(url).then(function (img) {
      var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('Não consegui ler a foto.')); }, 'image/jpeg', q); });
    }, function (e) { URL.revokeObjectURL(url); throw e; });
  };
  D.nomeArq = function (ext) { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + ext; };
  D.enviar = function (pasta, dono, blob, ext, tipo, progresso) {
    ext = ext || 'jpg'; tipo = tipo || 'image/jpeg';
    var p = pasta + '/' + dono + '/' + D.nomeArq(ext);
    return D.sb.storage.from(FL_CFG.bucket).upload(p, blob, { contentType: tipo, upsert: false, cacheControl: '3600' }).then(function (r) {
      if (r.error) throw r.error; return p;
    });
  };
  D.enviarFoto = function (pasta, dono, blob) { return D.enviar(pasta, dono, blob, 'jpg', 'image/jpeg'); };
  D.apagarArquivos = function (paths) {
    paths = (paths || []).filter(Boolean);
    if (!paths.length) return Promise.resolve();
    return D.sb.storage.from(FL_CFG.bucket).remove(paths).then(function () {}).catch(function () {});
  };
  /* Apaga tudo das pastas perfil|posts|chat/<dono> (pela API de Storage) */
  D.apagarPastas = function (dono) {
    return Promise.all(['perfil', 'posts', 'chat', 'tmp'].map(function (pa) {
      return D.sb.storage.from(FL_CFG.bucket).list(pa + '/' + dono, { limit: 1000 }).then(function (r) {
        return D.apagarArquivos((r.data || []).map(function (f) { return pa + '/' + dono + '/' + f.name; }));
      }).catch(function () {});
    }).concat([D.sb.storage.from('fl-revisao').list(dono, { limit: 1000 }).then(function (r) {   /* 1.4: originais em revisão de idade */
      var l = (r.data || []).map(function (f) { return dono + '/' + f.name; });
      return l.length ? D.sb.storage.from('fl-revisao').remove(l) : null;
    }).catch(function () {}), D.sb.storage.from('fl-audio').list(dono, { limit: 1000 }).then(function (r) {   /* 1.5: áudios do chat (<dono>/<outro>/arq) */
      return Promise.all((r.data || []).map(function (pa) {
        return D.sb.storage.from('fl-audio').list(dono + '/' + pa.name, { limit: 1000 }).then(function (r2) {
          var l = (r2.data || []).map(function (f) { return dono + '/' + pa.name + '/' + f.name; });
          if (l.length) return D.sb.storage.from('fl-audio').remove(l);
        });
      }));
    }).catch(function () {}), D.sb.storage.from('fl-comprovantes').list(dono, { limit: 1000 }).then(function (r) {   /* 1.2: comprovantes de PIX */
      var l = (r.data || []).map(function (f) { return dono + '/' + f.name; });
      return l.length ? D.sb.storage.from('fl-comprovantes').remove(l) : null;
    }).catch(function () {})]));
  };
  var cache = {};
  D.urls = function (paths) {
    paths = (paths || []).filter(Boolean);
    var agora = Date.now(), falta = paths.filter(function (p, i, a) { return a.indexOf(p) === i && (!cache[p] || cache[p].ate < agora); });
    var feito = falta.length ? D.sb.storage.from(FL_CFG.bucket).createSignedUrls(falta, 3600).then(function (r) {
      (r.data || []).forEach(function (x) { if (x.signedUrl) cache[x.path] = { url: x.signedUrl, ate: agora + 50 * 60000 }; });
    }).catch(function () {}) : Promise.resolve();
    return feito.then(function () { var m = {}; paths.forEach(function (p) { if (cache[p]) m[p] = cache[p].url; }); return m; });
  };
  /* Preenche <img data-foto> e <video data-video> com URL assinada; liga o visualizador em [data-ver] */
  D.preencher = function (el) {
    el = el || document;
    var imgs = U.$$('img[data-foto]', el).filter(function (i) { return i.dataset.ok !== '1'; });
    var vids = U.$$('video[data-video]', el).filter(function (i) { return i.dataset.ok !== '1'; });
    U.$$('[data-ver]', el).forEach(function (i) { if (!i.dataset.ligado) { i.dataset.ligado = '1'; i.onclick = function (ev) { ev.stopPropagation();
      /* 1.9.7: fotos do PERFIL (grupo .fotos com 2+): abre a tela cheia deslizando entre todas, começando na tocada */
      var g = i.parentNode && i.closest && i.closest('.fotos'), irm = g && !i.dataset.qc ? U.$$('img[data-ver]', g) : [];
      if (irm.length > 1) return D.verMidias(irm.map(function (x) { return { p: x.dataset.ver, t: 'foto' }; }), irm.indexOf(i), i.dataset.esp, false);
      D.verFoto(i.dataset.ver, i.dataset.esp, i.dataset.qc); }; } });
    D.espProteger(el);   /* 1.7.5: vídeos com a marca do espectador não entram na tela cheia nativa (que esconderia a marca) */
    D.ligarCarrossel(el);   /* 1.8.5: posts com várias mídias */
    if (!imgs.length && !vids.length) return Promise.resolve();
    return D.urls(imgs.map(function (i) { return i.dataset.foto; }).concat(vids.map(function (v) { return v.dataset.video; }))).then(function (m) {
      imgs.forEach(function (i) { if (m[i.dataset.foto]) { i.src = m[i.dataset.foto]; i.dataset.ok = '1'; } else i.classList.add('semfoto'); });
      vids.forEach(function (v) { if (m[v.dataset.video]) { v.src = m[v.dataset.video]; v.dataset.ok = '1'; } });
    });
  };
  /* Visualizador de foto em tela cheia com X para fechar */
  /* 1.8.8: na tela cheia de uma POSTAGEM, botão "❤️ N · Ver curtidas" (o número vem do contador da tela de baixo, sempre atual).
     O toque é tratado no app (clique em .lkn[data-qc] abre a lista de quem curtiu). */
  /* 1.9.0: REAÇÕES (estilo Facebook). Chave curta no banco (fl_post_likes.reacao / fl_comment_likes.reacao); nunca o emoji.
     Figurinhas próprias em SVG (react-*.svg, desenho do FireLove) para pênis, vagina, peitos e bunda (1.9.1: + 8 de sexo/oral). */
  D.REACOES = [{ k: 'amei', e: '❤️', l: 'Amei' }, { k: 'fogo', e: '🔥', l: 'Que fogo' }, { k: 'diabinho', e: '😈', l: 'Safadinho' }, { k: 'lingua', e: '👅', l: 'Delícia' },
    { k: 'lua', e: '🌚', l: 'Hmm' }, { k: 'penis', img: 'react-penis.svg', l: 'Pau duro' }, { k: 'vagina', img: 'react-vagina.svg', l: 'Perereca' },
    { k: 'peitos', img: 'react-peitos.svg', l: 'Peitos' }, { k: 'bunda', img: 'react-bunda.svg', l: 'Bunda' },
    /* 1.9.1: 2ª linha da barra — figurinhas de sexo para todos os tipos de casal (hétero, gay, lésbica) + oral; 💦 fecha a linha */
    { k: 'transa', img: 'react-transa.svg', l: 'Metendo', f: 2 }, { k: 'anal', img: 'react-anal.svg', l: 'Por trás', f: 2 },
    { k: 'gay', img: 'react-gay.svg', l: 'Pau com pau', f: 2 }, { k: 'lesbica', img: 'react-lesbica.svg', l: 'Tesourinha', f: 2 },
    { k: 'oral_ela', img: 'react-oral-ela.svg', l: 'Boquete', f: 2 }, { k: 'oral_gay', img: 'react-oral-gay.svg', l: 'Boquete gay', f: 2 },
    { k: 'oral_ele', img: 'react-oral-ele.svg', l: 'Chupando ela', f: 2 }, { k: 'oral_les', img: 'react-oral-les.svg', l: 'Lambendo ela', f: 2 },
    { k: 'molhado', e: '💦', l: 'Molhadinho', f: 2 }];
  /* chave desconhecida (versão mais nova do app gravou uma reação que esta ainda não conhece) = mostra como ❤️ (D.rx cai no 1º) */
  D.rx = function (k) { for (var i = 0; i < D.REACOES.length; i++) if (D.REACOES[i].k === k) return D.REACOES[i]; return D.REACOES[0]; };
  D.rxIcone = function (k, cls) {
    var r = D.rx(k);
    return r.img ? '<img class="rx-ic rx-svg' + (cls ? ' ' + cls : '') + '" src="' + r.img + '" alt="' + r.l + '" title="' + r.l + '" draggable="false">'
      : '<span class="rx-ic' + (cls ? ' ' + cls : '') + '" role="img" aria-label="' + r.l + '" title="' + r.l + '">' + r.e + '</span>';
  };
  D.rxTotal = function (c) { var n = 0; for (var k in (c || {})) n += +c[k] || 0; return n; };
  D.rxTop = function (c, max) {   /* as mais usadas (empate: ordem da barra) */
    return D.REACOES.filter(function (r) { return (c || {})[r.k] > 0; }).sort(function (a, b) { return (c[b.k] - c[a.k]) || (D.REACOES.indexOf(a) - D.REACOES.indexOf(b)); })
      .slice(0, max || 3).map(function (r) { return r.k; });
  };
  D.lkChip = function (post) {
    if (!post) return '';
    if (window.FLRX) return window.FLRX.visor(post);   /* 1.9.0: botão de reagir + "top 3 · N · Ver curtidas" */
    var c = document.querySelector('.lkn[data-qc="' + String(post).replace(/"/g, '') + '"]'), n = c ? (+c.textContent || 0) : null;
    return '<button type="button" class="visor-lk lkn" data-qc="' + U.esc(post) + '" aria-label="Ver quem curtiu">❤️ ' + (n == null ? '' : n + ' · ') + 'Ver curtidas</button>';
  };
  D.verFoto = function (path, dono, post) {   /* 1.7.5: dono = id de quem postou; se não for eu, a marca do espectador cobre a tela. 1.8.8: post = id (curtidas) */
    var v = document.createElement('div'); v.className = 'visor';
    v.innerHTML = '<button class="visor-x" aria-label="Fechar">✕</button><div class="visor-c"><span class="spin"></span></div>' + D.espHtml(dono, 'tela') + D.espAvisoHtml(dono) + D.lkChip(post);
    document.body.appendChild(v);
    var m = { el: v, fechar: function () { if (v.parentNode) v.parentNode.removeChild(v); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); } };
    MODAIS.push(m);
    U.$('.visor-x', v).onclick = m.fechar;
    v.addEventListener('click', function (e) { if (e.target === v || e.target.classList.contains('visor-c')) m.fechar(); });
    var src = /^(blob:|data:|https?:)/.test(path) ? Promise.resolve(path) : D.urls([path]).then(function (r) { return r[path]; });
    src.then(function (u) { if (!u) return m.fechar(); U.$('.visor-c', v).innerHTML = '<img src="' + u + '" alt="">'; });
    D.zoomLigar(v);
  };

  /* ---------- Câmera na própria página (fotos e selfie) ---------- */
  D.temCamera = function () { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
  D.abrirCamera = function (frente, audio) {
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: frente ? 'user' : 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: !!audio });
  };
  D.pararStream = function (s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} };
  D.erroCamera = function (e) {
    var n = (e && e.name) || '';
    if (/NotAllowed|Permission/i.test(n)) return 'A câmera ou o microfone foi bloqueado. ' + (IOS ? 'No iPhone: toque em "aA" na barra do Safari › Ajustes do Site › Câmera e Microfone = Permitir (ou Ajustes › Safari › Câmera/Microfone) e toque em Tentar de novo.' : 'Permita câmera e microfone para este site (cadeado 🔒 ao lado do endereço) e tente de novo.');   /* 1.8.6 */
    if (/NotFound|Overconstrained/i.test(n)) return 'Nenhuma câmera encontrada neste aparelho.';
    if (/NotReadable/i.test(n)) return 'A câmera está em uso por outro app.';
    if (!window.isSecureContext) return 'A câmera só funciona em página segura (https).';
    return 'Não consegui abrir a câmera e o microfone. Confira se a permissão está liberada para este site e se outro app (chamada, câmera) não está usando, e toque em Tentar de novo.';   /* 1.8.6 */
  };
  /* Tira uma foto: resolve Blob JPEG ou null */
  D.tirarFoto = function (frente) {
    if (!D.temCamera()) return escolherFoto(true).then(function (fs) { return fs[0] ? D.reduzir(fs[0]) : null; });
    return new Promise(function (res) {
      var stream = null, fr = !!frente;
      var m = modal('<div class="cam"><video playsinline autoplay muted></video></div><div class="row" style="margin-top:10px"><button class="s" id="cvira">🔄 Virar</button><button class="b" id="cfoto" style="margin:0">📸 Tirar foto</button></div>', { titulo: 'Câmera', fixo: true, aoFechar: function (b) { D.pararStream(stream); res(b || null); } });
      var vid = U.$('video', m.el);
      function liga() {
        D.pararStream(stream);
        D.abrirCamera(fr).then(function (s) { stream = s; vid.srcObject = s; vid.play().catch(function () {}); vid.classList.toggle('espelho', fr); })
          .catch(function (e) { m.fechar(null); aviso(D.erroCamera(e)); });
      }
      U.$('#cvira', m.el).onclick = function () { fr = !fr; liga(); };
      U.$('#cfoto', m.el).onclick = function () {
        if (!vid.videoWidth) return toast('Aguarde a câmera abrir.');
        var c = document.createElement('canvas'), k = Math.min(1, 1280 / Math.max(vid.videoWidth, vid.videoHeight));
        c.width = Math.round(vid.videoWidth * k); c.height = Math.round(vid.videoHeight * k);
        var g = c.getContext('2d'); if (fr) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(vid, 0, 0, c.width, c.height);
        c.toBlob(function (b) { m.fechar(b); }, 'image/jpeg', 0.85);
      };
      liga();
    });
  };

  /* ---------- OCR: bloqueia fotos/vídeos com números escritos ---------- */
  function script(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Falha ao carregar ' + src)); }; document.head.appendChild(s); });
  }
  var ocrW = null;
  D.ocrWorker = function () {
    if (ocrW) return ocrW;
    ocrW = (window.Tesseract ? Promise.resolve() : script('vendor/tesseract/tesseract.min.js')).then(function () {
      return Tesseract.createWorker('eng', 1, {
        workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/core/'),
        langPath: abs('vendor/tesseract/lang'), gzip: !NATIVE, /* no APK o aapt guarda o .traineddata sem gzip */ cacheMethod: 'none', workerBlobURL: false
      });
    }).catch(function (e) { ocrW = null; throw e; });
    return ocrW;
  };
  /* fonte: canvas. Retorna {digitos, forte, texto, words} (words = todas as palavras com bbox, para borrar) */
  function ocrCanvas(c) {
    return D.ocrWorker().then(function (w) { return w.recognize(c); }).then(function (r) {
      var ws = (r.data && r.data.words) || [], dig = 0, forte = 0, txt = [];
      ws.forEach(function (x) {
        if (x.confidence < 60) return;
        txt.push(x.text);
        var n = (x.text.match(/[0-9]/g) || []).length;
        dig += n; if (n >= 2 && x.confidence >= 70) forte += n;
      });
      return { digitos: dig, forte: forte, texto: txt.join(' '), words: ws };
    });
  }
  /* Bloqueia: 3+ dígitos lidos com confiança, ou uma palavra com 2+ dígitos, ou números por extenso.
     (1 dígito solto não bloqueia: o OCR às vezes "vê" um 1 ou 4 em texturas de fotos comuns.) */
  function avaliar(r) { return r.digitos >= 3 || r.forte >= 2 || Filtro.temNumero(r.texto.replace(/[0-9]/g, ' ')); }
  function canvasDe(fonte, w, h, girar) {
    var k = Math.min(1, 1600 / Math.max(w, h)), cw = Math.round(w * k), ch = Math.round(h * k);
    var c = document.createElement('canvas'); c.width = girar ? ch : cw; c.height = girar ? cw : ch;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (girar) { g.translate(c.width, 0); g.rotate(Math.PI / 2); }
    g.drawImage(fonte, 0, 0, cw, ch);
    return c;
  }
  /* true = foto tem número (bloquear). Duas leituras: normal e girada 90° */
  D.imagemTemNumero = function (blob) {
    var url = URL.createObjectURL(blob);
    return carregarImg(url).then(function (img) {
      URL.revokeObjectURL(url);
      var w = img.naturalWidth, h = img.naturalHeight;
      return ocrCanvas(canvasDe(img, w, h, false)).then(function (r1) {
        if (avaliar(r1)) return true;
        return ocrCanvas(canvasDe(img, w, h, true)).then(avaliar);
      });
    });
  };
  /* ---------- 1.3: borra números em fotos (em vez de recusar) ----------
     Lê a foto (normal + girada 90°), pixeliza cada palavra com dígito ou número por extenso, lê de novo o
     resultado e, se ainda der para ler números, borra mais forte; se mesmo assim sobrar, recusa como antes.
     Resolve {tem:false} (sem números) | {tem:true, ok:true, blob, n} (borrada) | {tem:true, ok:false} (recusar). */
  var RX_EXT = /^(zero|um|uma|dois|duas|tres|quatro|cinco|seis|meia|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezasseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|mil|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)$/;
  function suspeita(w) {
    var t = String(w.text || '');
    if (/[0-9]/.test(t) || Filtro.temNumero(t)) return true;
    var k = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
    return k.length > 1 && RX_EXT.test(k);
  }
  /* Lê c (normal e girada) e devolve {tem, caixas:[{x0,y0,x1,y1}] em coordenadas de c} */
  function lerCaixas(c) {
    var W = c.width, H = c.height, k = Math.min(1, 1600 / Math.max(W, H)), caixas = [];
    function junta(ws, girada) {
      ws.forEach(function (w) {
        if (!w.bbox || !suspeita(w)) return;
        var b = w.bbox, cx;
        if (b.x1 - b.x0 < 4 || b.y1 - b.y0 < 4) return;
        if (!girada) cx = { x0: b.x0 / k, y0: b.y0 / k, x1: b.x1 / k, y1: b.y1 / k };
        else { var cw = Math.round(H * k); cx = { x0: b.y0 / k, x1: b.y1 / k, y0: (cw - b.x1) / k, y1: (cw - b.x0) / k }; }   /* desfaz a rotação de 90° */
        /* forte = leitura confiável (borra já na 1ª passada); fracas só se a conferência ainda achar números */
        var nd = (String(w.text).match(/[0-9]/g) || []).length;
        cx.forte = (nd >= 2 && w.confidence >= 30) || (nd === 1 && w.confidence >= 85) || (nd === 0 && w.confidence >= 60);
        caixas.push(cx);
      });
    }
    return ocrCanvas(canvasDe(c, W, H, false)).then(function (r1) {
      junta(r1.words, false);
      return ocrCanvas(canvasDe(c, W, H, true)).then(function (r2) {
        junta(r2.words, true);
        return { tem: avaliar(r1) || avaliar(r2), caixas: caixas };
      });
    });
  }
  /* Pixeliza (mosaico forte) uma área retangular do canvas. forca 1 = normal, 2 = mais forte */
  function pixelizar(c, cx, forca) {
    var g = c.getContext('2d'), w0 = cx.x1 - cx.x0, h0 = cx.y1 - cx.y0, lado = Math.min(w0, h0);
    var pad = lado * (forca > 1 ? 0.5 : 0.25) + 4;
    var x = Math.max(0, Math.floor(cx.x0 - pad)), y = Math.max(0, Math.floor(cx.y0 - pad));
    var w = Math.min(c.width, Math.ceil(cx.x1 + pad)) - x, h = Math.min(c.height, Math.ceil(cx.y1 + pad)) - y;
    if (w < 2 || h < 2) return;
    var bloco = Math.max(6, Math.round(lado * (forca > 1 ? 0.9 : 0.5)));
    var pw = Math.max(1, Math.round(w / bloco)), ph = Math.max(1, Math.round(h / bloco));
    var t = document.createElement('canvas'); t.width = pw; t.height = ph;
    var tg = t.getContext('2d'); tg.imageSmoothingEnabled = true;
    /* reduz em etapas (média melhor que um salto só) */
    var m = document.createElement('canvas'); m.width = Math.max(pw, Math.round(w / 2)); m.height = Math.max(ph, Math.round(h / 2));
    m.getContext('2d').drawImage(c, x, y, w, h, 0, 0, m.width, m.height);
    tg.drawImage(m, 0, 0, pw, ph);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, pw, ph, x, y, w, h); g.restore();
  }
  D.borrarNumeros = function (blob) {
    var url = URL.createObjectURL(blob);
    return carregarImg(url).then(function (img) {
      URL.revokeObjectURL(url);
      var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      var todas = [];
      return lerCaixas(c).then(function (r) {
        if (!r.tem) return { tem: false };
        var fortes = r.caixas.filter(function (cx) { return cx.forte; });
        if (!fortes.length) fortes = r.caixas;
        if (!fortes.length) return { tem: true, ok: false };
        todas = fortes.slice();
        fortes.forEach(function (cx) { pixelizar(c, cx, 1); });
        return lerCaixas(c).then(function (r2) {          /* confere o resultado */
          if (!r2.tem) return { tem: true, ok: true };
          todas = todas.concat(r2.caixas, r.caixas);      /* 2ª passada: tudo que pareceu número, mais forte */
          todas.forEach(function (cx) { pixelizar(c, cx, 2); });
          return lerCaixas(c).then(function (r3) { return { tem: true, ok: !r3.tem }; });
        });
      }).then(function (res) {
        if (!res.tem || !res.ok) return res;
        return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok({ tem: true, ok: true, blob: b, n: todas.length }) : no(new Error('Não consegui gerar a foto.')); }, 'image/jpeg', 0.85); });
      });
    }, function (e) { URL.revokeObjectURL(url); throw e; });
  };
  /* Detecta rostos (só o detector leve) num canvas/imagem: [{x,y,width,height}] */
  var detOk = null;
  D.faceDetectorCarregar = function () {
    if (detOk) return detOk;
    detOk = (window.faceapi ? Promise.resolve() : script('vendor/face/face-api.js')).then(function () {
      if (faceapi.nets.tinyFaceDetector.isLoaded) return;
      return faceapi.nets.tinyFaceDetector.loadFromUri(abs('vendor/face/model'));
    }).catch(function (e) { detOk = null; throw e; });
    return detOk;
  };
  /* opções do detector (voltou em 06/12/2026: tinha saído junto com a selfie na 1.5.1 e o "Cobrir rosto" falhava com "OPC is not defined") */
  var OPC = function (tam) { return new faceapi.TinyFaceDetectorOptions({ inputSize: tam || 416, scoreThreshold: 0.4 }); };
  D.acharRostos = function (fonte) {
    return D.faceDetectorCarregar().then(function () {
      var tam = [608, 416, 320], i = 0;
      function tenta() {
        if (i >= tam.length) return [];
        return faceapi.detectAllFaces(fonte, OPC(tam[i++])).then(function (r) { return r.length ? r : tenta(); });
      }
      return tenta();
    }).then(function (r) { return r.map(function (d) { var b = d.box || d.detection.box; return { x: b.x, y: b.y, width: b.width, height: b.height }; }); });
  };

  /* ---------- 1.4: proibido fotos de crianças/menores ----------
     Estima a idade de cada rosto no aparelho (face-api ageGenderNet + landmarks tiny; nada sai do aparelho).
     Roda na foto e na foto espelhada e fica com a MENOR idade de cada rosto (mais conservador).
     Resultado: { status: 'ok' | 'revisao' | 'bloqueio', idade: menor idade estimada (ou null), rostos: n, motivo } */
  D.IDADE = { bloqueia: 16, revisa: 22, minRosto: 40 };
  D.MSG_MENOR = 'Não é permitido postar fotos de crianças ou menores de idade.';
  var idOk = null;
  D.idadeCarregar = function () {
    if (idOk) return idOk;
    idOk = (window.faceapi ? Promise.resolve() : script('vendor/face/face-api.js')).then(function () {
      var base = abs('vendor/face/model'), n = faceapi.nets, l = [];
      if (!n.tinyFaceDetector.isLoaded) l.push(n.tinyFaceDetector.loadFromUri(base));
      if (!n.faceLandmark68TinyNet.isLoaded) l.push(n.faceLandmark68TinyNet.loadFromUri(base));
      if (!n.ageGenderNet.isLoaded) l.push(n.ageGenderNet.loadFromUri(base));
      return Promise.all(l);
    }).catch(function (e) { idOk = null; throw e; });
    return idOk;
  };
  function paraCanvas(fonte) {
    if (fonte instanceof Blob) {
      var u = URL.createObjectURL(fonte);
      return carregarImg(u).then(function (img) { URL.revokeObjectURL(u); return paraCanvas(img); }, function (e) { URL.revokeObjectURL(u); throw e; });
    }
    var w = fonte.naturalWidth || fonte.videoWidth || fonte.width, h = fonte.naturalHeight || fonte.videoHeight || fonte.height;
    var k = Math.min(1, 1024 / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height);
    return Promise.resolve(c);
  }
  function idadesEm(c, tam) {
    var i = 0, usado = null;
    function tenta() {
      if (i >= tam.length) return Promise.resolve([]);
      usado = tam[i++];
      return faceapi.detectAllFaces(c, OPC(usado)).withFaceLandmarks(true).withAgeAndGender().then(function (r) { return r.length ? r : tenta(); });
    }
    return tenta().then(function (r) {
      var l = r.map(function (x) { var b = x.detection.box; return { x: b.x, y: b.y, w: b.width, h: b.height, s: x.detection.score, idade: x.age }; });
      l.tam = usado; return l;
    });
  }
  function iou(a, b) {
    var x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
    var i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1); return i / (a.w * a.h + b.w * b.h - i || 1);
  }
  D.avaliarIdades = function (rostos) {
    var cfg = D.IDADE, st = 'ok', menor = null, motivo = '';
    rostos.forEach(function (f) {
      if (menor === null || f.idade < menor) menor = f.idade;
      var certo = f.s >= 0.5 && Math.min(f.w, f.h) >= cfg.minRosto;
      if (f.idade < cfg.bloqueia) { if (certo) { st = 'bloqueio'; motivo = 'menor'; } else if (st !== 'bloqueio') { st = 'revisao'; motivo = 'menor-incerto'; } }
      else if (f.idade < cfg.revisa && st === 'ok') { st = 'revisao'; motivo = 'limite'; }
      else if (!certo && st === 'ok') { st = 'revisao'; motivo = 'rosto-pequeno'; }
    });
    return { status: st, idade: menor === null ? null : Math.round(menor * 10) / 10, rostos: rostos.length, motivo: motivo };
  };
  D.checarIdade = function (fonte) {
    return D.idadeCarregar().then(function () { return paraCanvas(fonte); }).then(function (c) {
      var m = document.createElement('canvas'); m.width = c.width; m.height = c.height;
      var g = m.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
      return idadesEm(c, [608, 416, 320]).then(function (a) {
        return idadesEm(m, a.length ? [a.tam] : [416]).then(function (b) {
          b.forEach(function (f) { f.x = c.width - f.x - f.w; });
          b.forEach(function (fb) {
            var par = null; a.forEach(function (fa) { if (!par && iou(fa, fb) > 0.3) par = fa; });
            if (par) { par.idade = Math.min(par.idade, fb.idade); par.s = Math.max(par.s, fb.s); } else a.push(fb);
          });
          return D.avaliarIdades(a);
        });
      });
    }).catch(function (e) { return { status: 'revisao', idade: null, rostos: 0, motivo: 'erro: ' + (e && e.message || e) }; });
  };
  /* junta dois resultados ficando com o pior */
  D.piorIdade = function () {
    var ord = { ok: 0, revisao: 1, bloqueio: 2 }, r = { status: 'ok', idade: null, rostos: 0, motivo: '' };
    [].slice.call(arguments).forEach(function (x) {
      if (!x) return;
      if (ord[x.status] > ord[r.status]) { r.status = x.status; r.motivo = x.motivo; }
      if (x.idade !== null && x.idade !== undefined && (r.idade === null || x.idade < r.idade)) r.idade = x.idade;
      r.rostos = Math.max(r.rostos, x.rostos || 0);
      if (!r.orig && x.orig) r.orig = x.orig;
    });
    return r;
  };

  /* Vídeo: lê duração e confere 4 quadros (10%, 35%, 60%, 85%) */
  D.infoVideo = function (file, _2) {
    return new Promise(function (res, rej) {
      var v = document.createElement('video'); v.preload = 'auto'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', '');
      var url = URL.createObjectURL(file); v.src = url;
      var t = setTimeout(function () { var e = new Error('Não consegui ler este vídeo neste aparelho. Use MP4 (H.264).'); e.tempo = true; rej(e); }, 20000);
      v.onloadedmetadata = function () { clearTimeout(t); res({ v: v, url: url, dur: v.duration, w: v.videoWidth, h: v.videoHeight }); };
      v.onerror = function () { clearTimeout(t); URL.revokeObjectURL(url); if (!_2) return setTimeout(function () { D.infoVideo(file, true).then(res, rej); }, 300);   /* 1.7.3: tenta 2x (decodificador às vezes falha na 1ª) */
        rej(new Error('Formato de vídeo não suportado neste aparelho. Use MP4 (H.264).')); };
    });
  };
  function quadro(v, tempo) {
    return new Promise(function (res, rej) {
      var feito = false, t = setTimeout(function () { if (!feito) rej(new Error('Não consegui ler um quadro do vídeo.')); }, 8000);
      v.onseeked = function () { feito = true; clearTimeout(t); setTimeout(function () { res(canvasDe(v, v.videoWidth, v.videoHeight, false)); }, 60); };
      v.currentTime = Math.max(0.05, tempo);
    });
  }
  D.videoTemNumero = function (info) {
    var marcas = [0.1, 0.35, 0.6, 0.85], i = 0;
    function prox() {
      if (i >= marcas.length) return Promise.resolve(false);
      return quadro(info.v, info.dur * marcas[i++]).then(ocrCanvas).then(function (r) { return avaliar(r) ? true : prox(); });
    }
    return prox();
  };
  /* 1.4: idade em 4 quadros do vídeo */
  D.videoIdade = function (info) {
    var marcas = [0.1, 0.35, 0.6, 0.85], i = 0, acc = null;
    function prox() {
      if (i >= marcas.length) return Promise.resolve(acc || { status: 'ok', idade: null, rostos: 0, motivo: '' });
      return quadro(info.v, info.dur * marcas[i++]).then(D.checarIdade).then(function (r) { acc = D.piorIdade(acc, r); return acc.status === 'bloqueio' ? acc : prox(); });
    }
    return prox();
  };
  D.capaVideo = function (info) {
    return quadro(info.v, Math.min(1, info.dur / 2)).then(function (c) { return new Promise(function (res) { c.toBlob(res, 'image/jpeg', 0.8); }); });
  };

  /* 1.5: a checagem de fala nos vídeos (vosk) foi REMOVIDA. Vídeos: até 60 s e 50 MB. */
  D.VIDEO_MAX_S = 60;
  D.VIDEO_MAX_B = 50 * 1024 * 1024;   /* limite do bucket fl-midia (plano grátis do Supabase) */

  /* 1.7.3: vídeo com mais de 60 s não é mais recusado: fica com os PRIMEIROS 60 s.
     1º) corte rápido sem recodificar (web/corte.js, MP4/MOV): milissegundos, mesmo arquivo/codec/qualidade;
         se 60 s passarem de 50 MB, corta mais cedo para caber. Confere se o resultado abre (infoVideo) antes de usar.
     2º) se não der (WebM, MP4 fragmentado...): plano B em tempo real (D.gravarCorte) no toque de Postar/Enviar.
     3º) se o aparelho não grava (sem MediaRecorder): mensagem antiga de "no máximo 60 segundos".
     Resolve {blob, info, dur, ms} ou null (null = use o plano B / mensagem). */
  /* solta o <video> escondido do infoVideo (libera o decodificador; iPhone/WebKit têm poucos ao mesmo tempo) */
  D.soltarVideo = function (info, revogar) {
    try { if (info && info.v) { info.v.removeAttribute('src'); info.v.load(); } } catch (e) {}
    if (revogar && info && info.url) URL.revokeObjectURL(info.url);
  };
  D.cortarVideo = function (file) {
    if (!window.Corte || !window.Blob) return Promise.resolve(null);
    var t0 = Date.now();
    return Corte.cortar(file, D.VIDEO_MAX_S, D.VIDEO_MAX_B).then(function (r) {
      if (!r || !r.blob || r.blob.size > D.VIDEO_MAX_B) return null;
      var b = r.blob; try { b = new File([r.blob], 'corte' + ((file.name || '').match(/\.\w+$/) || ['.mp4'])[0], { type: file.type || 'video/mp4' }); } catch (e) {}
      return D.infoVideo(b).then(function (info) {
        if (!(info.dur > 0.5) || info.dur > D.VIDEO_MAX_S + 0.5) { D.soltarVideo(info, true); return null; }
        return { blob: b, info: info, dur: r.dur, ms: Date.now() - t0, antes: file.size, depois: b.size };
      }, function (e) {
        /* aparelho lento demais para abrir em 20 s (não é erro de formato): confia no corte (já validado na estrutura) */
        if (!e || !e.tempo) throw e;
        var u = URL.createObjectURL(b), v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.src = u;
        return { blob: b, info: { v: v, url: u, dur: r.dur, w: 0, h: 0 }, dur: r.dur, ms: Date.now() - t0, antes: file.size, depois: b.size };
      });
    }).catch(function (e) { try { console.warn('corte rápido falhou:', e && e.message); } catch (x) {} return null; });
  };
  /* plano B: toca o vídeo escondido e grava canvas + áudio por até 60 s (tempo real). mp4 (H.264) quando o
     aparelho grava mp4 (iPhone/Chrome com H.264), senão webm. ~720p, ~2,2 Mbps. Precisa começar DENTRO do toque
     (som do iPhone). Retorna {p: Promise<{blob,ext,ctype,dur}>, cancelar()} ou null se não suportado. */
  D.mimeGravacao = function () {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return null;
    var chrome = /Chrome|Chromium|CriOS/.test(navigator.userAgent);
    var l = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus'].concat(chrome ? [] : ['video/mp4']).concat(['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']);
    for (var i = 0; i < l.length; i++) { try { if (MediaRecorder.isTypeSupported(l[i])) return l[i]; } catch (e) {} }
    return null;
  };
  D.gravarCorte = function (file, maxS, prog) {
    var mime = D.mimeGravacao(); if (!mime) return null;
    var cancelado = false, fim = null, url = URL.createObjectURL(file), v = document.createElement('video'), ac = null, dest = null, rec = null, raf = 0, tmo = 0;
    v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
    document.body.appendChild(v); v.src = url;
    try { var AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); dest = ac.createMediaStreamDestination(); ac.createMediaElementSource(v).connect(dest); if (ac.resume) ac.resume(); } catch (e) { ac = null; dest = null; }
    if (!ac) v.muted = true;
    var pp = v.play(); if (pp && pp.catch) pp.catch(function () {});
    function limpar() { cancelAnimationFrame(raf); clearInterval(tmo); try { v.pause(); } catch (e) {} if (v.parentNode) v.parentNode.removeChild(v); URL.revokeObjectURL(url); try { if (ac && ac.state !== 'closed') { var q = ac.close(); ac = null; if (q && q.catch) q.catch(function () {}); } } catch (e) {} }
    var p = new Promise(function (res, rej) {
      fim = function (e) { if (!e) return; limpar(); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (x) {} rej(e); };
      var ini = function () {
        if (cancelado) return;
        var W = v.videoWidth, H = v.videoHeight; if (!W || !H) return fim(new Error('Não consegui ler este vídeo.'));
        var k = Math.min(1, 1280 / Math.max(W, H), 720 / Math.min(W, H)), cw = Math.round(W * k / 2) * 2, ch = Math.round(H * k / 2) * 2;
        var c = document.createElement('canvas'); c.width = cw; c.height = ch; var g = c.getContext('2d');
        g.drawImage(v, 0, 0, cw, ch);
        var st = c.captureStream(30);
        if (dest) dest.stream.getAudioTracks().forEach(function (t) { st.addTrack(t); });
        var partes = [], ult = -1, parado = 0;
        try { rec = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: 2200000, audioBitsPerSecond: 128000 }); } catch (e) { return fim(new Error('Este aparelho não consegue preparar o vídeo.')); }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
        rec.onstop = function () {
          limpar(); if (cancelado) return;
          var tipo = mime.split(';')[0], b = new Blob(partes, { type: tipo });
          if (!b.size) return rej(new Error('A gravação do vídeo falhou.'));
          res({ blob: b, ext: tipo === 'video/webm' ? 'webm' : 'mp4', ctype: tipo, dur: Math.min(maxS, v.currentTime || maxS) });
        };
        var parar = function () { if (rec.state !== 'inactive') { try { rec.requestData(); } catch (e) {} rec.stop(); } };
        var desenha = function () {
          if (cancelado || rec.state === 'inactive') return;
          g.drawImage(v, 0, 0, cw, ch);
          var t = v.currentTime, tot = Math.min(maxS, v.duration || maxS);
          if (prog) prog(Math.min(1, t / tot));
          if (t >= maxS || v.ended) return parar();
          raf = requestAnimationFrame(desenha);
        };
        v.onended = function () { parar(); };
        tmo = setInterval(function () {   /* travou (tela apagou, app em segundo plano)? */
          if (v.currentTime === ult) { if (++parado >= 15) fim(new Error('O vídeo parou de tocar (a tela apagou?). Tente de novo com a tela ligada.')); } else { parado = 0; ult = v.currentTime; }
          if (v.paused && !v.ended && !cancelado) { var q = v.play(); if (q && q.catch) q.catch(function () {}); }
        }, 1000);
        rec.start(1000); raf = requestAnimationFrame(desenha);
      };
      if (v.readyState >= 1) ini(); else { v.onloadedmetadata = ini; v.onerror = function () { fim(new Error('Formato de vídeo não suportado neste aparelho.')); }; }
    });
    return { p: p, cancelar: function () { if (cancelado) return; cancelado = true; limpar(); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {} if (fim) fim(Object.assign(new Error('cancelado'), { cancelado: true })); } };
  };

  /* 1.5.1: verificação facial (selfie × fotos do perfil) REMOVIDA do cadastro e do login. face-api só para o "Cobrir rosto" do editor. */

  /* ---------- Print / gravação de tela ----------
     1.8 (pedido do dono): print e gravação de tela LIBERADOS em tudo. Sem bloqueio, sem aviso, sem registro.
     window.flCaptura continua existindo (vazia) porque o APK 1.8 (versionCode 4) ainda chama ao detectar print no Android 14+.
     O APK versionCode 5 tirou o FLAG_SECURE e a detecção. As marcas d'água do app (logo + @ de quem postou) continuam. */
  D.avisoCapturaTxt = '';
  D.plataformaCaptura = function () {
    if (NATIVE) return 'android';
    if (IOS) return 'ios-web';
    return /Android/i.test(navigator.userAgent) ? 'android-web' : 'web';
  };
  /* rótulo do ADM para registros ANTIGOS (antes da 1.8) */
  D.rotuloPlataforma = function (p) {
    if (p === 'android') return { txt: '🛡️ ANDROID — BLOQUEADO', cls: 'and' };
    if (p === 'ios-web') return { txt: '⚠️ IPHONE — SUSPEITA (NÃO CONFIRMADO)', cls: 'sus' };
    if (p === 'android-web') return { txt: '⚠️ ANDROID (NAVEGADOR) — SUSPEITA (NÃO CONFIRMADO)', cls: 'sus' };
    if (p === 'web') return { txt: '⚠️ WEB/PC — SUSPEITA (NÃO CONFIRMADO)', cls: 'sus' };
    return { txt: '❔ PLATAFORMA DESCONHECIDA', cls: 'unk' };
  };
  window.flCaptura = function () {};

  D.DESEJOS = ['Amizade', 'Conversa', 'Jantar a quatro', 'Viagens', 'Festas', 'Encontro casual', 'Troca de casais', 'Ménage', 'Exibicionismo', 'Voyeurismo', 'Massagem', 'Praia/Naturismo', 'Clube/Casa de swing', 'Só observar', 'Sem pressa'];
  D.PROCURA = ['Casal', 'Mulher', 'Homem', 'Amizade com casais', 'Grupo'];
  /* 1.6: casais E solteiros. [id, nome completo, nome curto (feed), ícone] */
  D.TIPOS = [['casal_mf', 'Casal (Ele e Ela)', 'Casal', '⚤'], ['casal_mm', 'Casal (Ele e Ele)', 'Casal', '⚣'], ['casal_ff', 'Casal (Ela e Ela)', 'Casal', '⚢'],
    ['homem', 'Homem', 'Homem', '♂'], ['mulher', 'Mulher', 'Mulher', '♀'], ['homem_trans', 'Homem Trans', 'Homem Trans', '⚧'], ['mulher_trans', 'Mulher Trans', 'Mulher Trans', '⚧'], ['nao_binario', 'Não-binário', 'Não-binário', '⚲']];
  D.ORIENTACOES = ['Hétero', 'Bissexual', 'Gay', 'Lésbica', 'Pansexual', 'Outra'];
  D.BUSCA = ['Casais', 'Homens', 'Mulheres', 'Homens Trans', 'Mulheres Trans', 'Não-binários'];
  /* filtros por tipo (Explorar / ADM): 'casal' = os 3 tipos de casal */
  D.GRUPOS = [['', 'Todos'], ['casal', 'Casais'], ['homem', 'Homens'], ['mulher', 'Mulheres'], ['homem_trans', 'Homens Trans'], ['mulher_trans', 'Mulheres Trans'], ['nao_binario', 'Não-binários']];
  D.filtrarTipo = function (q, g) { return !g ? q : g === 'casal' ? q.like('tipo', 'casal%') : q.eq('tipo', g); };
  D.tipoInfo = function (t) { var x = D.TIPOS.filter(function (a) { return a[0] === (t || 'casal_mf'); })[0] || D.TIPOS[0]; return { id: x[0], nome: x[1], curto: x[2], ic: x[3] }; };
  D.ehCasal = function (c) { return !c || !c.tipo || /^casal/.test(c.tipo); };
  D.idades = function (c) { return D.ehCasal(c) && c.idade2 ? c.idade1 + '/' + c.idade2 + ' anos' : c.idade1 + ' anos'; };
  D.pessoas = function (c) { return D.ehCasal(c) && c.nome2 ? U.esc(c.nome1) + ' ' + c.idade1 + ' & ' + U.esc(c.nome2) + ' ' + c.idade2 : U.esc(c.nome1) + ' ' + c.idade1; };
  var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  D.desde = function (d) { d = new Date(d); return 'Desde ' + MESES[d.getMonth()] + '/' + d.getFullYear(); };
  /* 1.8: online = app aberto nos últimos ~2 min (fl_ping a cada 60 s com o app na tela; o banco grava no máx. 1 a cada 45 s) */
  D.ONLINE_S = 150;
  D.estaOnline = function (c) { return !!(c && c.visto_em && (Date.now() - new Date(c.visto_em).getTime()) / 1000 < D.ONLINE_S); };
  D.onDot = function (c) { return D.estaOnline(c) ? '<i class="on-dot" title="Online agora" aria-label="Online agora"></i>' : ''; };
  D.online = function (c) {
    if (!c || !c.visto_em) return '';
    var s = (Date.now() - new Date(c.visto_em).getTime()) / 1000;
    return s < D.ONLINE_S ? 'Online agora' : 'Visto ' + (s < 86400 * 7 ? 'há ' + U.quando(c.visto_em) : 'em ' + U.data(c.visto_em));
  };
  /* 1.8.2: último online no topo do chat: "Hoje, 21:40" / "Ontem, 21:40" / "Segunda-feira, 21:40" (até 6 dias) / "05/11/2026, 21:40" */
  var DSEM = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  D.vistoUltimo = function (c, agora) {
    if (!c || !c.visto_em) return '';
    var d = new Date(c.visto_em), n = agora ? new Date(agora) : new Date();
    var hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    var dia = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
    var dd = Math.round((dia(n) - dia(d)) / 86400000);
    if (dd <= 0) return 'Hoje, ' + hm;
    if (dd === 1) return 'Ontem, ' + hm;
    if (dd < 7) return DSEM[d.getDay()] + ', ' + hm;
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + ', ' + hm;
  };
  /* "Tipo · Cidade/UF" (cabeçalho das postagens) */
  D.linhaTipo = function (c) { return U.esc(D.tipoInfo(c.tipo).curto) + (c.cidade ? ' · ' + U.esc(c.cidade) + '/' + U.esc(c.uf) : ''); };
  /* miniatura quadrada (grade "Fotos"): corta o centro, ~360 px, JPEG leve */
  D.miniatura = function (blob, lado) {
    lado = lado || 360;
    return new Promise(function (res) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(w, h), c = document.createElement('canvas');
        c.width = c.height = Math.min(lado, k);
        c.getContext('2d').drawImage(im, (w - k) / 2, (h - k) / 2, k, k, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); c.toBlob(function (b) { res(b); }, 'image/jpeg', 0.72);
      };
      im.onerror = function () { URL.revokeObjectURL(u); res(null); };
      im.src = u;
    });
  };

  /* 1.7 / 1.7.1: MARCA D'ÁGUA (como no d4swing): LOGO do FireLove + "@perfil" grandes na mesma diagonal (-40°), branco ~42%,
     sombra leve, grupo centralizado; + logo pequena "FireLove · firelove.com.br" no canto. Queimada na imagem no aparelho,
     antes do envio (feed e chat, inclusive temporárias). Liga/desliga em ADM › Ajustes (fl_settings.marca_dagua, padrão ligado).
     A logo é uma silhueta branca do ícone do app (tools/logo_marca.py gera e embute aqui como data URL: no iPhone o canvas
     nunca fica "tainted" e o overlay do APK não precisa de arquivo novo). Se a logo não carregar, sai só o texto (como na 1.7). */
  /* 1.7.3: logo COLORIDA (aprovada pelo dono) na marca d'água. Para voltar à silhueta branca da 1.7.1: MARCA_COLORIDA = false. */
  D.MARCA_COLORIDA = true;
  D.LOGO_MARCA_BRANCA = 'data:image/png;base64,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';
  D.LOGO_MARCA_COR = 'data:image/png;base64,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';   /* tools/logo_marca.py gera e embute aqui */
  D.LOGO_MARCA = D.MARCA_COLORIDA ? D.LOGO_MARCA_COR : D.LOGO_MARCA_BRANCA;
  var logoP = null;
  D.logoMarca = function () {
    if (logoP) return logoP;
    logoP = new Promise(function (res) {
      var im = new Image(), feito = false, fim = function (ok) { if (feito) return; feito = true; res(ok && im.naturalWidth > 0 ? im : null); };
      im.onload = function () { if (im.decode) im.decode().then(function () { fim(true); }, function () { fim(true); }); else fim(true); };
      im.onerror = function () { fim(false); };
      setTimeout(function () { fim(im.complete); }, 4000);
      if (!D.LOGO_MARCA) return fim(false);
      im.src = D.LOGO_MARCA;
    }).then(function (im) { if (!im) logoP = null; return im; });   /* falhou: tenta de novo na próxima foto */
    return logoP;
  };
  var escC = null;
  function logoEscuro(logo) {   /* contorno preto fino (anel) da logo, como o strokeText do @; canvas próprio a partir da data URL, nada fica "tainted" */
    if (escC) return escC;
    try { var w = logo.naturalWidth, h = logo.naturalHeight, d = Math.max(2, Math.round(h * 0.018)), c = document.createElement('canvas');
      c.width = w + 2 * d; c.height = h + 2 * d; var g = c.getContext('2d');
      [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d], [d, -d], [-d, d]].forEach(function (o) { g.drawImage(logo, d + o[0], d + o[1]); });
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-out'; g.drawImage(logo, d, d);   /* tira o miolo: só sobra a borda */
      c.flPad = d / h; escC = c; } catch (e) { escC = null; }
    return escC;
  }
  D._zerarLogo = function () { logoP = null; escC = null; };   /* testes */
  D.marcaOn = function (cfg) { return !cfg || cfg.marca_dagua !== false; };
  D.marcaDagua = function (blob, apelido) {
    if (!blob) return Promise.resolve(blob);
    return D.logoMarca().catch(function () { return null; }).then(function (logo) { return new Promise(function (res) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () {
        try {
          var W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
          var x = c.getContext('2d'); x.drawImage(im, 0, 0);
          var nome = '@' + String(apelido || 'FireLove').trim().replace(/\s+/g, '_');
          var ang = -40 * Math.PI / 180, ca = Math.cos(-ang), sa = Math.sin(-ang);
          var L = Math.min(0.86 * W / ca, 0.86 * H / sa, Math.hypot(W, H) * 0.8);   /* comprimento do grupo na diagonal */
          var fam = '"Helvetica Neue", Arial, "Segoe UI", sans-serif', fs = 100;
          var COR = D.MARCA_COLORIDA, ar = logo ? logo.naturalWidth / logo.naturalHeight : 0, LH = COR ? 1.0 : 0.92, GAP = COR ? 0.26 : 0.28;   /* logo com a altura do texto (em fs) */
          x.font = '800 ' + fs + 'px ' + fam; var tw = x.measureText(nome).width || 1;
          var larg = function (f, t) { return t + (logo ? f * (LH * ar + GAP) : 0); };
          fs = Math.max(14, Math.min(fs * L / larg(fs, tw), H * 0.2, W * 0.2));
          fs = Math.round(fs); x.font = '800 ' + fs + 'px ' + fam; tw = x.measureText(nome).width || 1;
          var tot = larg(fs, tw), x0 = -tot / 2;
          x.save(); x.translate(W / 2, H / 2); x.rotate(ang);
          x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = Math.max(2, fs * 0.08); x.shadowOffsetX = x.shadowOffsetY = Math.max(1, fs * 0.03);
          if (logo) {
            var lh = fs * LH, lw = lh * ar, ly = -lh / 2 - fs * 0.02;
            if (COR) {   /* 1.7.3: logo COLORIDA a ~80% + sombra escura fina; o @ continua branco 42% */
              x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = Math.max(1.5, fs * 0.045); x.shadowOffsetX = x.shadowOffsetY = Math.max(1, fs * 0.015);
              x.globalAlpha = 0.8; x.drawImage(logo, x0, ly, lw, lh); x.restore();
            } else {
              /* 1.7.1 (branca): contorno fino escuro como o strokeText do @ (cópia preta da logo, deslocada em volta), depois a logo branca */
              var esc = logoEscuro(logo);
              if (esc) { var pd = esc.flPad * lh; x.save(); x.shadowColor = 'transparent'; x.globalAlpha = 0.18; x.drawImage(esc, x0 - pd, ly - pd, lw + 2 * pd, lh + 2 * pd); x.restore(); }
              x.globalAlpha = 0.42; x.drawImage(logo, x0, ly, lw, lh); x.globalAlpha = 1;
            }
            x0 += lw + fs * GAP;
          }
          x.textAlign = 'left'; x.textBaseline = 'middle';
          x.fillStyle = 'rgba(255,255,255,.42)'; x.fillText(nome, x0, 0);
          x.shadowColor = 'transparent'; x.lineWidth = Math.max(1, fs * 0.02); x.strokeStyle = 'rgba(0,0,0,.18)'; x.strokeText(nome, x0, 0);
          x.restore();
          var fs2 = Math.max(12, Math.round(Math.min(W, H) * 0.032)), pad = Math.round(fs2 * 0.8), txt2 = 'FireLove · firelove.com.br';
          x.font = '700 ' + fs2 + 'px ' + fam; x.textAlign = 'right'; x.textBaseline = 'bottom';
          x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = Math.max(2, fs2 * 0.25);
          x.fillStyle = 'rgba(255,255,255,.78)'; x.fillText(txt2, W - pad, H - pad);
          if (logo) {
            var lh2 = fs2 * (COR ? 1.3 : 1.15), lw2 = lh2 * ar, tw2 = x.measureText(txt2).width;
            if (COR) { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = Math.max(1, fs2 * 0.12); x.shadowOffsetX = x.shadowOffsetY = 1; }
            x.globalAlpha = 0.78; x.drawImage(logo, W - pad - tw2 - fs2 * 0.35 - lw2, H - pad - fs2 * 0.98 - (lh2 - fs2) / 2, lw2, lh2); x.globalAlpha = 1;
          }
          URL.revokeObjectURL(u);
          c.toBlob(function (b) { if (b && blob.flIdade) b.flIdade = blob.flIdade; if (b) b.flLogo = !!logo; res(b || blob); }, 'image/jpeg', 0.9);
        } catch (e) { URL.revokeObjectURL(u); res(blob); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); res(blob); };
      im.src = u;
    }); });
  };
  /* sobreposição (vídeos): logo + @perfil na diagonal e logo pequena + FireLove no canto — só na tela, o arquivo não muda */
  D.marcaVideoHtml = function (apelido) {
    var cl = 'wm-logo' + (D.MARCA_COLORIDA ? ' cor' : ''), lg = D.LOGO_MARCA ? '<img class="' + cl + '" alt="" src="' + D.LOGO_MARCA + '">' : '';
    var nome = '@' + String(apelido || '').trim().replace(/\s+/g, '_');
    return '<span class="wm-txt">' + lg + '<span>' + nome.replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }) + '</span></span>' +
      '<span class="wm-site">' + (D.LOGO_MARCA ? '<img class="' + cl + '" alt="" src="' + D.LOGO_MARCA + '">' : '') + 'FireLove</span>';
  };
  /* ---------- 1.7.5: MARCA DO ESPECTADOR ----------
     Ao VER foto/vídeo/live de OUTRO perfil, por cima da mídia (só na tela; nada é gravado no arquivo) aparece o @ de QUEM ESTÁ
     VENDO + data/hora curta, repetido na diagonal e translúcido: qualquer print ou gravação de tela mostra quem printou.
     A marca do autor (logo + @ do autor) continua igual. O dono vendo a própria mídia não recebe esta marca.
     Liga/desliga: ADM › Ajustes (fl_settings.marca_espectador; 1.8: padrão DESLIGADO, pedido do dono). Desenho: um ladrilho PNG (canvas) gerado no
     aparelho e posto numa variável CSS (--esp-img) atualizada a cada minuto (a hora no ladrilho anda sozinha em todas as mídias).
     Overlay com pointer-events:none (não bloqueia toques). Não há detecção de print no iPhone: o aviso só diz que o @ aparece. */
  D.ESP = null;   /* {id, apelido} de quem está vendo; null = desligado (o painel ADM nunca liga) */
  D.ESP_AVISO = 'Seu @ aparece em qualquer print ou gravação. Vazou? A denúncia leva ao banimento.';
  var espTimer = null, espChave = '';
  D.espConfig = function (me, cfg) {
    var on = !!(me && me.id) && !!(cfg && cfg.marca_espectador === true);   /* 1.8: só liga se o ADM ligar */
    D.ESP = on ? { id: me.id, apelido: me.apelido } : null;
    var raiz = document.documentElement; raiz.classList.toggle('esp-on', on);
    if (!on) { if (espTimer) clearInterval(espTimer); espTimer = null; return; }
    espLadrilho(true);
    if (!espTimer) espTimer = setInterval(function () { espLadrilho(false); }, 20000);
  };
  D.espAtivo = function (dono) { return !!(D.ESP && dono && String(dono) !== String(D.ESP.id)); };
  D.espTexto = function () {
    var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
    return '@' + String((D.ESP && D.ESP.apelido) || '').trim().replace(/\s+/g, '_') + ' · ' + z(d.getDate()) + '/' + z(d.getMonth() + 1) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
  };
  function espLadrilho(forca) {
    if (!D.ESP) return;
    var txt = D.espTexto(); if (!forca && txt === espChave) return; espChave = txt;
    try {
      var k = 2, fs = 15, fam = '"Helvetica Neue", Arial, "Segoe UI", sans-serif', c = document.createElement('canvas'), x = c.getContext('2d');
      x.font = '700 ' + fs + 'px ' + fam; var tw = Math.ceil(x.measureText(txt).width);
      var W = Math.max(200, Math.round(tw * 0.92 + 70)), H = Math.round(W * 0.62);   /* 2 linhas defasadas por ladrilho (tijolo) */
      c.width = W * k; c.height = H * k; x = c.getContext('2d'); x.scale(k, k);
      x.font = '700 ' + fs + 'px ' + fam; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      [[W * 0.27, H * 0.27], [W * 0.77, H * 0.77]].forEach(function (p) {
        x.save(); x.translate(p[0], p[1]); x.rotate(-30 * Math.PI / 180);
        x.lineWidth = 2.2; x.strokeStyle = 'rgba(0,0,0,.20)'; x.strokeText(txt, 0, 0);
        x.fillStyle = 'rgba(255,255,255,.36)'; x.fillText(txt, 0, 0); x.restore();
      });
      var raiz = document.documentElement.style;
      raiz.setProperty('--esp-img', 'url("' + c.toDataURL('image/png') + '")');
      raiz.setProperty('--esp-w', W + 'px'); raiz.setProperty('--esp-h', H + 'px');
    } catch (e) {}
    U.$$('.esp-wm .esp-t').forEach(function (t) { t.textContent = txt; });   /* fallback de texto (sem canvas) */
  }
  /* overlay: cls 'tela' = cobre a tela toda (visualizadores em tela cheia) */
  D.espHtml = function (dono, cls) {
    if (!D.espAtivo(dono)) return '';
    return '<div class="esp-wm' + (cls ? ' ' + cls : '') + '" aria-hidden="true" data-esp-marca="1"><span class="esp-t">' + D.espTexto().replace(/[&<>"]/g, '') + '</span></div>';
  };
  D.espAvisoHtml = function () { return ''; };   /* 1.8: aviso "Seu @ aparece…" removido (marca do espectador desligada por padrão) */
  /* vídeo com a marca: tela cheia nativa esconderia o overlay -> trocamos pela nossa (caixa inteira em tela cheia, marca junto) */
  var IPHONE = /iPhone|iPod/.test(navigator.userAgent || '');
  function espCheia(box, abrir) {
    if (!box) return;
    if (abrir === undefined) abrir = !box.classList.contains('esp-cheia');
    var fe = document.fullscreenElement || document.webkitFullscreenElement;
    if (!abrir) {
      box.classList.remove('esp-cheia'); box.dataset.fsReal = ''; document.documentElement.classList.remove('esp-travar');
      if (fe === box) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) {} }
      var av = U.$('.esp-aviso', box); if (av) av.parentNode.removeChild(av);
      return;
    }
    box.classList.add('esp-cheia'); box.dataset.fsReal = ''; document.documentElement.classList.add('esp-travar');
    if (!IPHONE && !NATIVE) {   /* PC/Android web: tela cheia de verdade da CAIXA (vídeo + marcas); iPhone e APK: só CSS */
      var rf = box.requestFullscreen || box.webkitRequestFullscreen;
      if (rf) try { var pr = rf.call(box); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
  }
  D.espCheia = espCheia;
  var espDocOk = false;
  function espDoc() {
    if (espDocOk) return; espDocOk = true;
    var mudou = function () {
      var fe = document.fullscreenElement || document.webkitFullscreenElement;
      if (fe && fe.tagName === 'VIDEO' && fe.closest && fe.closest('.esp-box')) {   /* tela cheia nativa do vídeo: sai e usa a caixa */
        var box = fe.closest('.esp-box');
        try { var p = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (p && p.then) p.then(function () { espCheia(box, true); }, function () {}); else setTimeout(function () { espCheia(box, true); }, 60); } catch (e) {}
        return;
      }
      if (!fe) U.$$('.esp-box.esp-cheia').forEach(function (b) { if (b.dataset.fsReal === '1') { b.dataset.fsReal = ''; espCheia(b, false); } });
      else if (fe.classList && fe.classList.contains('esp-box')) fe.dataset.fsReal = '1';
    };
    document.addEventListener('fullscreenchange', mudou); document.addEventListener('webkitfullscreenchange', mudou);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') U.$$('.esp-box.esp-cheia').forEach(function (b) { espCheia(b, false); }); });
  }
  D.espProteger = function (el) {
    if (!D.ESP) return;
    espDoc();
    U.$$('.esp-box', el || document).forEach(function (box) {
      if (box.dataset.espOk || !U.$('.esp-wm', box)) return; box.dataset.espOk = '1';
      U.$$('video', box).forEach(function (v) {
        try { v.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback'); v.disablePictureInPicture = true; v.setAttribute('disablepictureinpicture', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); } catch (e) {}
        v.addEventListener('webkitbeginfullscreen', function () {   /* iPhone: botão de tela cheia do player nativo */
          setTimeout(function () { try { v.webkitExitFullscreen(); } catch (e) {} espCheia(box, true); }, 30);
        });
        v.addEventListener('dblclick', function (e) { e.preventDefault(); espCheia(box); });
      });
      var bt = U.$('.esp-full', box);
      if (bt) bt.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); espCheia(box); });
    });
  };
  /* ---------- 1.8.5: CARROSSEL (post com várias fotos/vídeos, estilo Instagram) ----------
     D.midiasDe(post) -> [{p, t:'foto'|'video'}] (post antigo de 1 mídia vira lista de 1).
     D.carHtml(slides, op) -> HTML: rolagem horizontal com "snap" (deslizar nativo no iPhone/Android/PC), bolinhas, contador "2/5",
     setas ‹ › (PC com mouse; somem no 1º/último). op.cls = classe extra ('tela' no visualizador em tela cheia).
     D.ligarCarrossel(el) (chamado pelo D.preencher): contador/bolinhas, setas, teclado (← → no PC quando o mouse está em cima),
     vídeo toca só no slide visível (ao chegar nele deslizando toca sem som; ao sair, pausa) e pausa quando o carrossel sai da tela.
     Toque numa foto ([data-car-ver]) abre D.verMidias (tela cheia do app, deslizando). */
  D.POST_MAX_ITENS = 10; D.POST_MAX_B = 100 * 1048576;   /* igual a fl_post_max_bytes() no banco */
  D.midiasDe = function (p) {
    if (!p) return [];
    if (p.midias && p.midias.length) return p.midias.filter(function (x) { return x && x.p; }).map(function (x) { return { p: x.p, t: x.t === 'video' ? 'video' : 'foto' }; });
    return p.midia ? [{ p: p.midia, t: p.tipo === 'video' ? 'video' : 'foto' }] : [];
  };
  D.carHtml = function (slides, op) {
    op = op || {}; var n = slides.length, i0 = Math.max(0, Math.min(n - 1, op.inicio || 0));
    return '<div class="car' + (op.cls ? ' ' + op.cls : '') + '" data-car="' + n + '" data-i0="' + i0 + '" role="region" aria-roledescription="carrossel" aria-label="' + n + ' fotos e vídeos">' +
      '<div class="car-v">' + slides.map(function (s, k) { return '<div class="car-s" data-k="' + k + '" aria-label="' + (k + 1) + ' de ' + n + '">' + s + '</div>'; }).join('') + '</div>' +
      '<span class="car-n" aria-live="polite">' + (i0 + 1) + '/' + n + '</span>' +
      '<button type="button" class="car-a car-ant" aria-label="Anterior">‹</button><button type="button" class="car-a car-prox" aria-label="Próxima">›</button>' +
      '<div class="car-dots" aria-hidden="true">' + slides.map(function (s, k) { return '<i' + (k === i0 ? ' class="on"' : '') + '></i>'; }).join('') + '</div></div>';
  };
  var carObs = null;
  function carPausar(car, menos) { U.$$('video', car).forEach(function (v) { if (v !== menos && !v.paused) try { v.pause(); } catch (e) {} }); }
  D.carIndice = function (car) { return car && car.flCar ? car.flCar.i : 0; };
  D.carIr = function (car, k, suave) {
    var v = U.$('.car-v', car); if (!v) return;
    var n = +car.dataset.car; k = Math.max(0, Math.min(n - 1, k));
    try { v.scrollTo({ left: k * v.clientWidth, behavior: suave === false ? 'auto' : 'smooth' }); } catch (e) { v.scrollLeft = k * v.clientWidth; }
  };
  D.ligarCarrossel = function (el) {
    U.$$('.car', el || document).forEach(function (car) {
      if (car.flCar) return;
      var v = U.$('.car-v', car), n = +car.dataset.car, st = car.flCar = { i: -1, mexeu: false };
      var cont = U.$('.car-n', car), dots = U.$$('.car-dots i', car), ant = U.$('.car-ant', car), prox = U.$('.car-prox', car);
      function marcar(k, doUsuario) {
        if (k === st.i) return;
        var antes = st.i; st.i = k;
        cont.textContent = (k + 1) + '/' + n;
        dots.forEach(function (d, j) { d.classList.toggle('on', j === k); });
        ant.hidden = k <= 0; prox.hidden = k >= n - 1;
        var sl = U.$$('.car-s', car), vid = sl[k] && U.$('video', sl[k]);
        carPausar(car, vid);
        if (vid && doUsuario && antes >= 0) { try { vid.muted = true; var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} }   /* chegou no vídeo deslizando: toca sem som */
        if (car.flAoMudar) car.flAoMudar(k);
      }
      var raf = 0;
      v.addEventListener('scroll', function () {
        if (raf) return;
        raf = requestAnimationFrame(function () { raf = 0; var w = v.clientWidth || 1; marcar(Math.max(0, Math.min(n - 1, Math.round(v.scrollLeft / w))), true); });
      }, { passive: true });
      ant.onclick = function (e) { e.stopPropagation(); D.carIr(car, st.i - 1); };
      prox.onclick = function (e) { e.stopPropagation(); D.carIr(car, st.i + 1); };
      car.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.stopPropagation(); D.carIr(car, st.i + 1); } else if (e.key === 'ArrowLeft') { e.stopPropagation(); D.carIr(car, st.i - 1); } });
      U.$$('video', car).forEach(function (vd) { vd.addEventListener('play', function () { carPausar(car, vd); }); });
      U.$$('[data-car-ver]', car).forEach(function (im) {
        im.addEventListener('click', function (e) { e.stopPropagation(); if (car.flVer) car.flVer(+im.dataset.carVer); });
      });
      var i0 = +car.dataset.i0 || 0;
      marcar(i0, false);
      if (i0) requestAnimationFrame(function () { D.carIr(car, i0, false); });
      if (window.IntersectionObserver) {
        if (!carObs) carObs = new IntersectionObserver(function (es) { es.forEach(function (x) { if (!x.isIntersecting) carPausar(x.target); }); }, { threshold: 0.2 });
        carObs.observe(car);
      }
    });
  };
  /* tela cheia do app com várias mídias (deslizar, contador, bolinhas); itens [{p|url, t}], dono = id de quem postou (marca do espectador),
     apelido = autor (marca d'água do vídeo, só na tela). Volta do Android/✕/Esc fecham. */
  D.verMidias = function (itens, inicio, dono, apelido, post) {   /* 1.8.8: post = id da postagem (botão de curtidas) */
    itens = (itens || []).filter(function (x) { return x && (x.p || x.url); });
    if (!itens.length) return;
    var v = document.createElement('div'); v.className = 'visor visor-car';
    var slides = itens.map(function (x, k) {
      var src = x.url ? ' src="' + x.url + '"' : '', dp = x.url ? '' : (x.t === 'video' ? ' data-video="' : ' data-foto="') + String(x.p).replace(/"/g, '') + '"';
      return x.t === 'video' ? '<div class="wm-v">' + '<video controls playsinline preload="metadata"' + src + dp + '></video>' + (D.marcaOn(D.CFG) && apelido !== false ? D.marcaVideoHtml(apelido) : '') + '</div>'
        : '<img alt=""' + src + dp + '>';
    });
    v.innerHTML = '<button class="visor-x" aria-label="Fechar">✕</button>' + D.carHtml(slides, { cls: 'tela', inicio: inicio || 0 }) + D.espHtml(dono, 'tela') + D.lkChip(post);
    document.body.appendChild(v);
    var tecla = function (e) { var c = U.$('.car', v); if (e.key === 'Escape') m.fechar(); else if (e.key === 'ArrowRight') D.carIr(c, D.carIndice(c) + 1); else if (e.key === 'ArrowLeft') D.carIr(c, D.carIndice(c) - 1); };
    var m = { el: v, fechar: function () { carPausar(v); if (v.parentNode) v.parentNode.removeChild(v); document.removeEventListener('keydown', tecla); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); } };
    MODAIS.push(m);
    document.addEventListener('keydown', tecla);
    U.$('.visor-x', v).onclick = m.fechar;
    D.preencher(v);
    D.zoomLigar(v);
    var cz = U.$('.car', v); if (cz) { var am = cz.flAoMudar; cz.flAoMudar = function (k) { if (v.flZoomZerar) v.flZoomZerar(); if (am) am(k); }; }
    return m;
  };
  /* 1.9.8: zoom com dois dedos (pinça), arrastar a foto ampliada e toque duplo (amplia/volta) no visualizador em tela cheia.
     Ampliada, o deslizar entre fotos fica travado; voltando ao tamanho normal, desliza de novo. */
  D.zoomLigar = function (box) {
    var im = null, s = 1, x = 0, y = 0, ini = null, ult = 0;
    function car() { return box.querySelector('.car-v'); }
    function aplicar(an) {
      if (!im) return;
      im.style.transition = an ? 'transform .2s' : 'none';
      im.style.transform = s > 1 ? 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')' : '';
      im.style.touchAction = s > 1 ? 'none' : '';
      var c = car(); if (c) c.style.overflowX = s > 1 ? 'hidden' : '';
    }
    function limitar() {
      if (!im) return; var w = im.clientWidth, h = im.clientHeight, mx = w * (s - 1) / 2, my = h * (s - 1) / 2;
      x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y));
    }
    function zerar() { if (im) { s = 1; x = 0; y = 0; aplicar(true); } }
    box.flZoomZerar = zerar;
    function dist(t) { var a = t[0], b = t[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1; }
    box.addEventListener('touchstart', function (e) {
      var alvo = e.target && e.target.tagName === 'IMG' ? e.target : null;
      if (!alvo) return;
      if (alvo !== im) { zerar(); im = alvo; }
      if (e.touches.length === 2) { ini = { d: dist(e.touches), s: s, x: x, y: y }; e.preventDefault(); }
      else if (e.touches.length === 1) {
        var t = e.touches[0], agora = Date.now();
        if (agora - ult < 300) { e.preventDefault(); if (s > 1) zerar(); else { s = 2.5; var r = im.getBoundingClientRect(); x = (r.left + r.width / 2 - t.clientX) * 1.5; y = (r.top + r.height / 2 - t.clientY) * 1.5; limitar(); aplicar(true); } ult = 0; return; }
        ult = agora;
        if (s > 1) ini = { px: t.clientX, py: t.clientY, x: x, y: y };
      }
    }, { passive: false });
    box.addEventListener('touchmove', function (e) {
      if (!im || !ini) return;
      if (e.touches.length === 2 && ini.d) { e.preventDefault(); s = Math.max(1, Math.min(5, ini.s * dist(e.touches) / ini.d)); if (s === 1) { x = 0; y = 0; } limitar(); aplicar(false); }
      else if (e.touches.length === 1 && s > 1 && ini.px != null) { e.preventDefault(); x = ini.x + e.touches[0].clientX - ini.px; y = ini.y + e.touches[0].clientY - ini.py; limitar(); aplicar(false); }
    }, { passive: false });
    box.addEventListener('touchend', function (e) {
      if (!im) return;
      if (e.touches.length === 1 && s > 1) { var t = e.touches[0]; ini = { px: t.clientX, py: t.clientY, x: x, y: y }; return; }
      if (!e.touches.length) { ini = null; if (s < 1.05) zerar(); }
    });
    box.addEventListener('wheel', function (e) {   /* PC: rodinha do mouse amplia */
      var alvo = e.target && e.target.tagName === 'IMG' ? e.target : null; if (!alvo) return;
      if (alvo !== im) { zerar(); im = alvo; }
      e.preventDefault(); s = Math.max(1, Math.min(5, s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); if (s === 1) { x = 0; y = 0; } limitar(); aplicar(false);
    }, { passive: false });
  };
  /* tempo restante de um post temporário: "23 h", "45 min", "6 d" */
  D.resta = function (ate) {
    var s = (new Date(ate).getTime() - Date.now()) / 1000; if (s <= 0) return 'expirando';
    if (s < 3600) return Math.max(1, Math.ceil(s / 60)) + ' min'; if (s < 86400) return Math.max(1, Math.round(s / 3600)) + ' h'; return Math.max(1, Math.round(s / 86400)) + ' d';   /* 1.7.1: arredonda (relógio do aparelho uns segundos atrás mostrava "2 h" num post de 1 h) */
  };
  D.MOTIVO_MENOR = 'Menor de idade (criança ou adolescente na foto ou no perfil)';
  D.MOTIVOS = ['Perfil falso', 'Conteúdo de outra pessoa / sem consentimento', 'Número de telefone / contato escondido', 'Assédio ou ofensa', D.MOTIVO_MENOR, 'Golpe / pede dinheiro', 'Print ou vazamento de conversa', 'Spam', 'Outro'];
  return D;
})();
