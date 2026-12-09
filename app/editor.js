/* FireLove 1.3 — editor de foto antes de postar/enviar: pincel, figurinhas (emoji e desenhos próprios em vetor),
   "cobrir rosto" automático (face-api local) e borrar. Tudo acontece no aparelho; só a foto final (JPEG) sai.
   Editor.abrir(blob) -> Promise<Blob|null> (null = cancelou). Toque (iPhone/Android) e mouse (PC). */
var Editor = (function () {
  var CORES = ['#ffffff', '#111111', '#e0281e', '#ff7a18', '#f2c14e', '#1c8a55', '#1e6fe0', '#c03ad8'];
  var TAMS = [[6, 'P'], [14, 'M'], [28, 'G'], [56, 'GG']];   /* em px da foto a cada 1000 px do maior lado */
  var EMOJIS = ['😈', '🔥', '❤️', '💋', '😘', '😍', '🥰', '😎', '🙈', '😜', '🍑', '🍒', '🌶️', '💦', '⭐', '✨', '👑', '🌹', '🦋', '🎉', '💜', '🖤', '👅', '😇'];
  /* Figurinhas desenhadas aqui mesmo (vetor 100×100, sem arte de terceiros) */
  var VET = {
    mascara: { nome: 'Máscara', p: [
      ['M6 38 C6 26 22 22 34 26 C42 29 46 34 50 34 C54 34 58 29 66 26 C78 22 94 26 94 38 C94 56 80 66 66 62 C58 60 54 52 50 52 C46 52 42 60 34 62 C20 66 6 56 6 38 Z', '#141414'],
      ['M24 42 C24 36 34 34 40 40 C36 46 28 48 24 42 Z M76 42 C76 36 66 34 60 40 C64 46 72 48 76 42 Z', '#f2c14e'],
      ['M8 36 C14 30 22 28 30 30 L30 33 C22 32 14 34 8 39 Z M92 36 C86 30 78 28 70 30 L70 33 C78 32 86 34 92 39 Z', '#d99a1e']] },
    coracao: { nome: 'Coração', p: [['M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 20 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88 Z', '#e0281e']] },
    chama: { nome: 'Chama', p: [['M50 96 C26 96 12 80 12 62 C12 44 26 36 30 20 C38 30 40 38 40 46 C46 38 50 24 48 4 C68 16 88 38 88 62 C88 80 74 96 50 96 Z', '#ff7a18'], ['M50 94 C38 94 30 86 30 76 C30 64 40 58 44 48 C50 56 52 62 52 68 C56 64 58 58 58 52 C66 60 70 68 70 76 C70 86 62 94 50 94 Z', '#f2c14e']] },
    estrela: { nome: 'Estrela', p: [['M50 4 L62 36 L96 38 L69 59 L79 92 L50 73 L21 92 L31 59 L4 38 L38 36 Z', '#f2c14e']] },
    tarja: { nome: 'Tarja', p: [['M2 36 L98 36 L98 64 L2 64 Z', '#111111']] }
  };
  var ROSTO = [['😈', 'emoji'], ['🔥', 'emoji'], ['❤️', 'emoji'], ['mascara', 'vet'], ['🙈', 'emoji'], ['borrar', 'borrar']];
  var FONTE = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","EmojiOne Color",sans-serif';
  var pathCache = {};
  function path(d) { return pathCache[d] || (pathCache[d] = new Path2D(d)); }
  function svgVet(id, px) {
    return '<svg viewBox="0 0 100 100" width="' + px + '" height="' + px + '">' + VET[id].p.map(function (q) { return '<path d="' + q[0] + '" fill="' + q[1] + '"/>'; }).join('') + '</svg>';
  }

  function abrir(blob) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(blob), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); aviso('Não consegui abrir esta imagem. Tente outra foto.'); resolve(null); };
      img.onload = function () { URL.revokeObjectURL(url); montar(img, resolve); };
      img.src = url;
    });
  }

  function montar(img, resolve) {
    /* foto base (máx. 1280 px) */
    var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    var W = Math.max(1, Math.round(img.naturalWidth * k)), H = Math.max(1, Math.round(img.naturalHeight * k)), M = Math.max(W, H);
    var base = document.createElement('canvas'); base.width = W; base.height = H;
    var bg = base.getContext('2d'); bg.fillStyle = '#fff'; bg.fillRect(0, 0, W, H); bg.drawImage(img, 0, 0, W, H);

    var st = { tracos: [], figs: [], sel: null, ferr: 'pincel', cor: CORES[2], tam: 1, rosto: 0 };
    var hist = [];
    function foto() { return { tracos: st.tracos.slice(), figs: st.figs.map(function (f) { var c = {}; for (var x in f) c[x] = f[x]; return c; }) }; }
    function salvar() { hist.push(foto()); if (hist.length > 40) hist.shift(); }
    function desfazer() {
      if (!hist.length) return toast('Nada para desfazer.');
      var h = hist.pop(); st.tracos = h.tracos; st.figs = h.figs; st.sel = null; painel(); pedir();
    }

    var el = document.createElement('div'); el.className = 'ed';
    el.innerHTML =
      '<div class="ed-top"><button class="ed-bt" data-edx aria-label="Cancelar">✕</button><b>Editar foto</b><button class="ed-bt" data-edu aria-label="Desfazer">↩️</button><button class="ed-ok" data-edok>Pronto ✓</button></div>' +
      '<div class="ed-palco"><canvas></canvas></div>' +
      '<div class="ed-baixo"><div class="ed-pn"></div>' +
      '<div class="ed-abas"><button data-f="pincel">🖌️<span>Pincel</span></button><button data-f="figs">😀<span>Figurinhas</span></button><button data-f="rosto">🙈<span>Cobrir rosto</span></button></div></div>';
    document.body.appendChild(el);
    var cv = U.$('canvas', el), palco = U.$('.ed-palco', el), pn = U.$('.ed-pn', el), g = cv.getContext('2d');
    var esc = 1, dpr = Math.min(2, window.devicePixelRatio || 1);
    var fechado = false;
    var m = { el: el, fechar: function () { fim(null); } };
    MODAIS.push(m);
    function fim(v) {
      if (fechado) return; fechado = true;
      window.removeEventListener('resize', ajustar); window.removeEventListener('mousemove', mMove); window.removeEventListener('mouseup', mUp);
      if (el.parentNode) el.parentNode.removeChild(el);
      var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1);
      resolve(v);
    }

    /* ---------- desenho ---------- */
    var pixCache = {};
    function pixelada(b) {
      b = Math.max(4, Math.round(b / 2) * 2);
      if (pixCache[b]) return pixCache[b];
      var ks = Object.keys(pixCache); if (ks.length > 3) delete pixCache[ks[0]];
      var pw = Math.max(1, Math.round(W / b)), ph = Math.max(1, Math.round(H / b));
      var mid = document.createElement('canvas'); mid.width = Math.max(pw, Math.round(W / 2)); mid.height = Math.max(ph, Math.round(H / 2));
      mid.getContext('2d').drawImage(base, 0, 0, mid.width, mid.height);
      var t = document.createElement('canvas'); t.width = pw; t.height = ph; t.getContext('2d').drawImage(mid, 0, 0, pw, ph);
      var o = document.createElement('canvas'); o.width = W; o.height = H;
      var og = o.getContext('2d'); og.imageSmoothingEnabled = false; og.drawImage(t, 0, 0, pw, ph, 0, 0, W, H);
      return (pixCache[b] = o);
    }
    function desenharFig(c, f, s, exportar) {
      c.save(); c.translate(f.x * s, f.y * s); c.rotate(f.rot);
      var t = f.tam * s;
      if (f.tipo === 'emoji') {
        c.font = Math.round(t * 0.86) + 'px ' + FONTE; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(f.v, 0, t * 0.04);
      } else if (f.tipo === 'vet') {
        c.scale(t / 100, t / 100); c.translate(-50, -50);
        VET[f.v].p.forEach(function (q) { c.fillStyle = q[1]; c.fill(path(q[0])); });
      } else if (f.tipo === 'borrar') {
        c.beginPath(); c.scale(1, 1.25); c.arc(0, 0, t / 2, 0, Math.PI * 2); c.scale(1, 0.8); c.clip();
        c.rotate(-f.rot); c.translate(-f.x * s, -f.y * s);
        c.drawImage(pixelada(f.tam / 7), 0, 0, W * s, H * s);
      }
      c.restore();
      if (!exportar && f === st.sel) {
        c.save(); c.translate(f.x * s, f.y * s); c.rotate(f.rot);
        var r = t / 2 * (f.tipo === 'borrar' ? 1.25 : 1) + 6;
        c.lineWidth = 2; c.setLineDash([7, 5]); c.strokeStyle = '#fff'; c.strokeRect(-t / 2 - 6, -r, t + 12, r * 2);
        c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineDashOffset = 6; c.strokeRect(-t / 2 - 6, -r, t + 12, r * 2);
        c.restore();
      }
    }
    function desenharTraco(c, tr, s) {
      var p = tr.p; if (!p.length) return;
      c.save(); c.strokeStyle = tr.cor; c.fillStyle = tr.cor; c.lineWidth = tr.w * s; c.lineCap = 'round'; c.lineJoin = 'round';
      if (p.length === 1) { c.beginPath(); c.arc(p[0][0] * s, p[0][1] * s, tr.w * s / 2, 0, Math.PI * 2); c.fill(); c.restore(); return; }
      c.beginPath(); c.moveTo(p[0][0] * s, p[0][1] * s);
      for (var i = 1; i < p.length - 1; i++) { var mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; c.quadraticCurveTo(p[i][0] * s, p[i][1] * s, mx * s, my * s); }
      c.lineTo(p[p.length - 1][0] * s, p[p.length - 1][1] * s); c.stroke(); c.restore();
    }
    function render(c, s, exportar) {
      c.drawImage(base, 0, 0, W * s, H * s);
      st.tracos.forEach(function (tr) { desenharTraco(c, tr, s); });
      if (atual) desenharTraco(c, atual, s);
      st.figs.forEach(function (f) { desenharFig(c, f, s, exportar); });
    }
    var pend = false;
    function pedir() { if (pend) return; pend = true; (window.requestAnimationFrame || setTimeout)(function () { pend = false; if (!fechado) render(g, esc, false); }); }
    function ajustar() {
      var r = palco.getBoundingClientRect(), aw = Math.max(50, r.width - 8), ah = Math.max(50, r.height - 8);
      var z = Math.min(aw / W, ah / H), cw = Math.floor(W * z), ch = Math.floor(H * z);
      cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); esc = cv.width / W;
      render(g, esc, false);
    }

    /* ---------- painéis ---------- */
    function painel() {
      U.$$('[data-f]', el).forEach(function (b) { b.classList.toggle('on', b.dataset.f === st.ferr); });
      var h = '';
      if (st.ferr === 'pincel') {
        h = '<div class="ed-lin">' + CORES.map(function (c) { return '<button class="ed-cor' + (c === st.cor ? ' on' : '') + '" data-cor="' + c + '" style="background:' + c + '" aria-label="Cor"></button>'; }).join('') + '</div>' +
          '<div class="ed-lin">' + TAMS.map(function (t, i) { return '<button class="ed-tam' + (i === st.tam ? ' on' : '') + '" data-tam="' + i + '"><i style="width:' + (6 + i * 5) + 'px;height:' + (6 + i * 5) + 'px;background:' + st.cor + '"></i>' + t[1] + '</button>'; }).join('') +
          '<button class="ed-ac" data-limpar>🗑️ Limpar</button></div><p class="ed-dica">Pinte com o dedo (ou o mouse) sobre a foto, por exemplo por cima do rosto.</p>';
      } else if (st.ferr === 'figs') {
        h = '<div class="ed-lin ed-rol">' + EMOJIS.map(function (e) { return '<button class="ed-fg" data-em="' + e + '">' + e + '</button>'; }).join('') +
          Object.keys(VET).map(function (id) { return '<button class="ed-fg" data-vet="' + id + '" title="' + VET[id].nome + '">' + svgVet(id, 30) + '</button>'; }).join('') +
          '<button class="ed-fg ed-bz" data-bz title="Borrar">▦</button></div>' + controles();
      } else {
        h = '<div class="ed-lin">' + ROSTO.map(function (r, i) { return '<button class="ed-fg' + (i === st.rosto ? ' on' : '') + '" data-ro="' + i + '">' + (r[1] === 'emoji' ? r[0] : r[1] === 'vet' ? svgVet(r[0], 30) : '▦') + '</button>'; }).join('') + '</div>' +
          '<button class="ed-go" data-cobrir>🙈 Achar rostos e cobrir</button><p class="ed-dica" data-rmsg>Procura os rostos na foto e coloca a figurinha escolhida (▦ = borrar) em cada um. Depois dá para mover, aumentar ou girar.</p>' + (st.sel ? controles() : '');
      }
      pn.innerHTML = h;
      ligarPainel();
    }
    function controles() {
      var f = st.sel;
      if (!f) return '<p class="ed-dica">Toque numa figurinha para adicionar. Arraste para mover; com 2 dedos, aumenta e gira.</p>';
      return '<div class="ed-ctl"><label>Tamanho<input type="range" data-rt min="' + Math.round(M * 0.04) + '" max="' + Math.round(M * 1.2) + '" value="' + Math.round(f.tam) + '"></label>' +
        '<label>Girar<input type="range" data-rr min="-180" max="180" value="' + Math.round(f.rot * 180 / Math.PI) + '"></label>' +
        '<button class="ed-ac r" data-del>🗑️ Remover</button></div>';
    }
    function ligarPainel() {
      U.$$('[data-cor]', pn).forEach(function (b) { b.onclick = function () { st.cor = b.dataset.cor; painel(); }; });
      U.$$('[data-tam]', pn).forEach(function (b) { b.onclick = function () { st.tam = +b.dataset.tam; painel(); }; });
      var lp = U.$('[data-limpar]', pn); if (lp) lp.onclick = function () { if (!st.tracos.length) return; salvar(); st.tracos = []; pedir(); };
      U.$$('[data-em]', pn).forEach(function (b) { b.onclick = function () { add('emoji', b.dataset.em); }; });
      U.$$('[data-vet]', pn).forEach(function (b) { b.onclick = function () { add('vet', b.dataset.vet); }; });
      var bz = U.$('[data-bz]', pn); if (bz) bz.onclick = function () { add('borrar', ''); };
      U.$$('[data-ro]', pn).forEach(function (b) { b.onclick = function () { st.rosto = +b.dataset.ro; painel(); }; });
      var co = U.$('[data-cobrir]', pn); if (co) co.onclick = cobrir;
      var rt = U.$('[data-rt]', pn), rr = U.$('[data-rr]', pn), del = U.$('[data-del]', pn);
      if (rt) {
        var sv = function () { if (!rt._s) { salvar(); rt._s = rr._s = 1; } };
        rt.oninput = function () { if (!st.sel) return; sv(); st.sel.tam = +rt.value; pedir(); };
        rr.oninput = function () { if (!st.sel) return; sv(); st.sel.rot = +rr.value * Math.PI / 180; pedir(); };
        rt.onchange = rr.onchange = function () { rt._s = rr._s = 0; };
      }
      if (del) del.onclick = function () { if (!st.sel) return; salvar(); st.figs.splice(st.figs.indexOf(st.sel), 1); st.sel = null; painel(); pedir(); };
    }
    function add(tipo, v) {
      salvar();
      var f = { tipo: tipo, v: v, x: W / 2, y: H / 2, tam: Math.round(M * (tipo === 'borrar' ? 0.3 : 0.22)), rot: 0 };
      st.figs.push(f); st.sel = f; painel(); pedir();
    }
    function cobrir() {
      var msg = U.$('[data-rmsg]', pn), bt = U.$('[data-cobrir]', pn);
      bt.disabled = true; msg.innerHTML = '<span class="spin" style="width:16px;height:16px;vertical-align:middle"></span> Procurando rostos…';
      FL.acharRostos(base).then(function (rs) {
        if (fechado) return;
        bt.disabled = false;
        if (!rs.length) { msg.textContent = 'Não encontrei rostos nesta foto. Use as figurinhas ou o pincel para cobrir à mão.'; return; }
        salvar();
        var r = ROSTO[st.rosto], ult = null;
        rs.forEach(function (b) {
          var lado = Math.max(b.width, b.height), f = { tipo: r[1], v: r[0], rot: 0, x: b.x + b.width / 2, y: b.y + b.height / 2 };
          if (r[1] === 'vet') { f.tam = b.width * 1.35; f.y = b.y + b.height * 0.36; }
          else if (r[1] === 'borrar') { f.tam = lado * 1.2; f.y = b.y + b.height * 0.42; }
          else { f.tam = lado * 1.6; f.y = b.y + b.height * 0.42; }
          st.figs.push(f); ult = f;
        });
        st.sel = ult; painel(); pedir();
        var m2 = U.$('[data-rmsg]', pn); if (m2) m2.textContent = (rs.length === 1 ? '1 rosto coberto.' : rs.length + ' rostos cobertos.') + ' Confira e ajuste se precisar.';
      }).catch(function (e) {
        if (fechado) return; bt.disabled = false;
        msg.textContent = 'Não consegui procurar rostos neste aparelho (' + FL.erro(e) + '). Use as figurinhas ou o pincel.';
      });
    }

    /* ---------- toque / mouse ---------- */
    var atual = null, arr = null, pinca = null;
    function ponto(cx, cy) { var r = cv.getBoundingClientRect(); return [(cx - r.left) * W / r.width, (cy - r.top) * H / r.height]; }
    function acerta(p) {
      for (var i = st.figs.length - 1; i >= 0; i--) {
        var f = st.figs[i], dx = p[0] - f.x, dy = p[1] - f.y, c = Math.cos(-f.rot), s = Math.sin(-f.rot);
        var lx = dx * c - dy * s, ly = dx * s + dy * c, rx = f.tam / 2 + M * 0.02, ry = rx * (f.tipo === 'borrar' ? 1.25 : 1);
        if (Math.abs(lx) <= rx && Math.abs(ly) <= ry) return f;
      }
      return null;
    }
    function inicio(p) {
      if (st.ferr === 'pincel') { atual = { cor: st.cor, w: TAMS[st.tam][0] * M / 1000, p: [p] }; pedir(); return; }
      var f = acerta(p);
      if (f !== st.sel) { st.sel = f; painel(); }
      if (f) { salvar(); arr = { f: f, dx: p[0] - f.x, dy: p[1] - f.y }; }
      pedir();
    }
    function move(p) {
      if (atual) { var u = atual.p[atual.p.length - 1]; if (Math.abs(u[0] - p[0]) + Math.abs(u[1] - p[1]) > 1) { atual.p.push(p); pedir(); } return; }
      if (arr) { arr.f.x = Math.max(0, Math.min(W, p[0] - arr.dx)); arr.f.y = Math.max(0, Math.min(H, p[1] - arr.dy)); pedir(); }
    }
    function sincCtl() {   /* sliders acompanham arrastar/pinça */
      var rt = U.$('[data-rt]', pn), rr = U.$('[data-rr]', pn);
      if (rt && st.sel) { rt.value = Math.round(st.sel.tam); rr.value = Math.round(((st.sel.rot * 180 / Math.PI + 540) % 360) - 180); }
    }
    function fimToque() {
      if (atual) { salvar(); st.tracos.push(atual); atual = null; pedir(); }
      if (arr) { arr = null; painel(); }
    }
    function dist(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }
    function ang(a, b) { return Math.atan2(b[1] - a[1], b[0] - a[0]); }
    cv.addEventListener('touchstart', function (e) {
      e.preventDefault();
      var t = e.touches;
      if (t.length >= 2) {
        if (atual) { atual = null; pedir(); }   /* 2 dedos no pincel: cancela o traço */
        arr = null;
        if (st.ferr !== 'pincel' && st.sel) {
          var a = ponto(t[0].clientX, t[0].clientY), b = ponto(t[1].clientX, t[1].clientY);
          if (!pinca) salvar();
          pinca = { f: st.sel, d0: Math.max(10, dist(a, b)), a0: ang(a, b), tam0: st.sel.tam, rot0: st.sel.rot };
        }
        return;
      }
      if (t.length === 1 && !pinca) inicio(ponto(t[0].clientX, t[0].clientY));
    }, { passive: false });
    cv.addEventListener('touchmove', function (e) {
      e.preventDefault();
      var t = e.touches;
      if (pinca && t.length >= 2) {
        var a = ponto(t[0].clientX, t[0].clientY), b = ponto(t[1].clientX, t[1].clientY);
        pinca.f.tam = Math.max(M * 0.03, Math.min(M * 1.5, pinca.tam0 * dist(a, b) / pinca.d0));
        pinca.f.rot = pinca.rot0 + ang(a, b) - pinca.a0; sincCtl(); pedir(); return;
      }
      if (t.length === 1 && !pinca) move(ponto(t[0].clientX, t[0].clientY));
    }, { passive: false });
    function tEnd(e) {
      e.preventDefault();
      if (pinca) { if (e.touches.length < 2) { pinca = null; if (!e.touches.length) painel(); } return; }
      if (!e.touches.length) fimToque();
    }
    cv.addEventListener('touchend', tEnd, { passive: false });
    cv.addEventListener('touchcancel', tEnd, { passive: false });
    el.addEventListener('gesturestart', function (e) { e.preventDefault(); });   /* iPhone: sem zoom da página */
    var mouse = false;
    cv.addEventListener('mousedown', function (e) { if (e.button) return; mouse = true; e.preventDefault(); inicio(ponto(e.clientX, e.clientY)); });
    function mMove(e) { if (mouse) move(ponto(e.clientX, e.clientY)); }
    function mUp() { if (mouse) { mouse = false; fimToque(); } }
    window.addEventListener('mousemove', mMove); window.addEventListener('mouseup', mUp);
    cv.addEventListener('wheel', function (e) {   /* PC: roda do mouse aumenta/diminui a figurinha */
      if (!st.sel || st.ferr === 'pincel') return; e.preventDefault();
      st.sel.tam = Math.max(M * 0.03, Math.min(M * 1.5, st.sel.tam * (e.deltaY < 0 ? 1.08 : 0.92))); sincCtl(); pedir();
    }, { passive: false });

    /* ---------- botões ---------- */
    U.$$('[data-f]', el).forEach(function (b) { b.onclick = function () { st.ferr = b.dataset.f; if (st.ferr === 'pincel') st.sel = null; painel(); pedir(); }; });
    U.$('[data-edu]', el).onclick = desfazer;
    U.$('[data-edx]', el).onclick = function () {
      if (!st.tracos.length && !st.figs.length) return fim(null);
      dlg('Descartar as edições e não usar esta foto?', 'Descartar', true, 'Continuar editando').then(function (ok) { if (ok) fim(null); });
    };
    U.$('[data-edok]', el).onclick = function () {
      var bt = this; bt.disabled = true;
      var out = document.createElement('canvas'); out.width = W; out.height = H;
      var og = out.getContext('2d'); og.fillStyle = '#fff'; og.fillRect(0, 0, W, H);
      render(og, 1, true);
      try {
        out.toBlob(function (b) { bt.disabled = false; if (!b) return aviso('Não consegui gerar a foto. Tente de novo.'); fim(b); }, 'image/jpeg', 0.85);
      } catch (e) { bt.disabled = false; aviso('Não consegui gerar a foto (' + FL.erro(e) + ').'); }
    };
    window.addEventListener('resize', ajustar);
    painel();
    ajustar();
    setTimeout(ajustar, 60);   /* iPhone: barra de endereço muda a altura logo depois */
  }

  return { abrir: abrir };
})();
