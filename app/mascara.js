/* FireLove 1.9.3 — 🎭 Máscara AR na live (no aparelho, grátis).
   MediaPipe Tasks Vision FaceLandmarker (WASM/GPU, jsDelivr + modelo do Google Storage), até 2 rostos.
   processar(trilhaCamera) devolve uma trilha de <canvas> (câmera + máscara desenhada) para a live trocar com replaceTrack.
   Máscaras desenhadas aqui (canvas), sem arte de terceiros. Rosto 1 = o da ESQUERDA na tela de quem transmite (prévia espelhada). */
var FLMascara = (function () {
  'use strict';
  var M = {};
  var VER = '0.10.35';
  M.CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VER;
  M.MODELO = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  M.LISTA = [['carnaval', '🎭', 'Carnaval'], ['safadinho', '😈', 'Safadinho'], ['heroi', '🦸', 'Super-herói'], ['heroina', '🦸‍♀️', 'Heroína'], ['vilao', '🦹', 'Vilão'], ['vila', '🦹‍♀️', 'Vilã']];
  M.SEGURA_MS = 2500;     /* perdeu o rosto: mantém a máscara no último lugar por 2,5 s, depois some */
  M.FPS_MIN = 10;
  var st = (function () { try { return JSON.parse(localStorage.getItem('fl-mascara') || 'null'); } catch (e) { return null; } })() || {};
  M.sel = Array.isArray(st.sel) && st.sel.length === 2 ? st.sel : ['carnaval', 'carnaval'];
  M.alvo = st.alvo || 'ambos';      /* ambos | 0 | 1 */
  M.ligada = false;                 /* começa desligada a cada abertura do app; a prévia liga para a live */
  function salvar() { try { localStorage.setItem('fl-mascara', JSON.stringify({ sel: M.sel, alvo: M.alvo })); } catch (e) {} }

  var pLm = null;
  M.carregar = function () {
    if (pLm) return pLm;
    var imp = new Function('u', 'return import(u)');
    var tempo = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('tempo')); }, 30000); });
    pLm = Promise.race([tempo, imp(M.CDN + '/vision_bundle.mjs').then(function (V) {
      return V.FilesetResolver.forVisionTasks(M.CDN + '/wasm').then(function (fs) {
        var op = function (dl) { return { baseOptions: { modelAssetPath: M.MODELO, delegate: dl }, runningMode: 'VIDEO', numFaces: 2, minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4, minTrackingConfidence: 0.4 }; };
        return V.FaceLandmarker.createFromOptions(fs, op('GPU')).catch(function () { return V.FaceLandmarker.createFromOptions(fs, op('CPU')); });
      });
    })]);
    pLm.catch(function () { pLm = null; });
    return pLm;
  };

  /* ---------- pose do rosto (pixels do canvas) ---------- */
  function pose(lm, W, H) {
    var a = lm[468] && lm.length > 473 ? lm[468] : lm[33], b = lm[468] && lm.length > 473 ? lm[473] : lm[263];
    var ax = a.x * W, ay = a.y * H, bx = b.x * W, by = b.y * H;
    if (lm.length <= 473) { var k = 0.7; var mx = (ax + bx) / 2, my = (ay + by) / 2; ax = mx + (ax - mx) * k; ay = my + (ay - my) * k; bx = mx + (bx - mx) * k; by = my + (by - my) * k; }
    return { x: (ax + bx) / 2, y: (ay + by) / 2, e: Math.hypot(bx - ax, by - ay), r: Math.atan2(by - ay, bx - ax) };
  }
  function suave(p, n, a) {
    if (!p) return n;
    var dr = n.r - p.r; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI;
    return { x: p.x + (n.x - p.x) * a, y: p.y + (n.y - p.y) * a, e: p.e + (n.e - p.e) * a, r: p.r + dr * a };
  }

  /* ---------- desenhos (unidade: distância entre os olhos = 100; olhos em (-50,0) e (50,0)) ---------- */
  function furos(c, rx, ry, inc) {
    [-50, 50].forEach(function (x) { c.moveTo(x + rx, 0); c.ellipse(x, 0, rx, ry, (x < 0 ? -1 : 1) * (inc || 0), 0, Math.PI * 2, true); });
  }
  function grad(c, y0, y1, c0, c1) { var g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }
  function domino(c, o) {   /* o: cor1, cor2, borda, pontas (felina), alto */
    var up = o.pontas ? 34 : 8, al = o.alto || 0;
    c.beginPath();
    c.moveTo(0, -30 - al);
    c.bezierCurveTo(45, -52 - al, 95, -48 - up - al, 125, -40 - up);
    c.bezierCurveTo(118, -5, 110, 28, 80, 38);
    c.bezierCurveTo(50, 46, 22, 30, 0, 18);
    c.bezierCurveTo(-22, 30, -50, 46, -80, 38);
    c.bezierCurveTo(-110, 28, -118, -5, -125, -40 - up);
    c.bezierCurveTo(-95, -48 - up - al, -45, -52 - al, 0, -30 - al);
    furos(c, 27, 17, o.pontas ? 0.25 : 0.1);
    c.fillStyle = grad(c, -60 - al, 45, o.cor1, o.cor2); c.fill('evenodd');
    c.lineWidth = 4; c.strokeStyle = o.borda; c.stroke();
  }
  function cilios(c, cor) {
    c.strokeStyle = cor; c.lineWidth = 3.5; c.lineCap = 'round';
    [-50, 50].forEach(function (x) {
      for (var i = 0; i < 5; i++) { var t = -Math.PI * (0.18 + i * 0.16), co = Math.cos(t), si = Math.sin(t);
        c.beginPath(); c.moveTo(x + 27 * co, 17 * si); c.lineTo(x + 42 * co, 31 * si - 3); c.stroke(); }
    });
  }
  function pena(c, x, y, ang, comp, cor) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-22, -comp * 0.3, -18, -comp * 0.8, 0, -comp); c.bezierCurveTo(18, -comp * 0.8, 22, -comp * 0.3, 0, 0);
    c.fillStyle = cor; c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -comp * 0.95); c.stroke();
    c.restore();
  }
  var DES = {
    carnaval: function (c) {
      pena(c, 95, -55, 0.35, 150, '#c2185b'); pena(c, 80, -60, 0.05, 175, '#7b1fa2'); pena(c, 110, -45, 0.7, 120, '#00897b');
      domino(c, { cor1: '#ffd54f', cor2: '#ff8f00', borda: '#6a1b9a', pontas: true, alto: 6 });
      c.fillStyle = '#e91e63'; [[-85, -30], [85, -30], [0, -26]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill(); });
      c.fillStyle = '#fff'; [[-100, 8], [100, 8], [-40, 30], [40, 30]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); });
    },
    safadinho: function (c) {
      c.fillStyle = '#8e24aa';
      [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * 70, -85); c.quadraticCurveTo(s * 135, -130, s * 120, -205); c.quadraticCurveTo(s * 105, -140, s * 30, -110); c.closePath(); c.fill(); });
      c.beginPath(); c.ellipse(0, 35, 150, 165, 0, 0, Math.PI * 2); c.fillStyle = grad(c, -130, 200, '#ab47bc', '#6a1b9a'); c.fill();
      c.lineWidth = 5; c.strokeStyle = '#4a148c'; c.stroke();
      c.strokeStyle = '#2b0a3d'; c.lineWidth = 10; c.lineCap = 'round';
      [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * 90, -45); c.lineTo(s * 20, -22); c.stroke(); });
      c.fillStyle = '#2b0a3d'; [-1, 1].forEach(function (s) { c.beginPath(); c.ellipse(s * 50, 5, 16, 20, 0, 0, 7); c.fill(); });
      c.beginPath(); c.moveTo(-85, 80); c.quadraticCurveTo(0, 175, 85, 80); c.quadraticCurveTo(0, 120, -85, 80); c.fillStyle = '#2b0a3d'; c.fill();
    },
    heroi: function (c) { domino(c, { cor1: '#e53935', cor2: '#8e0000', borda: '#2b0000' }); },
    heroina: function (c) { domino(c, { cor1: '#ff4fa3', cor2: '#ad1457', borda: '#4a0026', pontas: true }); cilios(c, '#1a0010'); },
    vilao: function (c) {
      var lado = [[0, -32], [55, -66], [138, -62], [124, 8], [82, 42], [32, 34], [0, 48]];
      c.beginPath(); lado.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
      for (var i = lado.length - 2; i > 0; i--) c.lineTo(-lado[i][0], lado[i][1]); c.closePath();
      [-1, 1].forEach(function (s) { c.moveTo(s * 18, -8); c.lineTo(s * 84, -30); c.lineTo(s * 76, 12); c.lineTo(s * 26, 10); c.closePath(); });
      c.fillStyle = grad(c, -70, 50, '#37474f', '#000'); c.fill('evenodd'); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#d50000'; c.stroke();
    },
    vila: function (c) {
      c.fillStyle = '#311b92';
      [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(s * 40, -50); c.lineTo(s * 85, -120); c.lineTo(s * 110, -45); c.closePath(); c.fill(); c.strokeStyle = '#ea80fc'; c.lineWidth = 3; c.stroke(); });
      domino(c, { cor1: '#4a148c', cor2: '#120024', borda: '#ea80fc', pontas: true, alto: 10 });
      cilios(c, '#000'); c.fillStyle = '#ff1744'; c.beginPath(); c.moveTo(0, -48); c.lineTo(9, -36); c.lineTo(0, -24); c.lineTo(-9, -36); c.closePath(); c.fill();
    }
  };
  M.desenhar = function (c, id, p) {
    var f = DES[id]; if (!f || !p || !(p.e > 4)) return;
    c.save(); c.translate(p.x, p.y); c.rotate(p.r); var k = p.e / 100; c.scale(k, k); f(c); c.restore();
  };

  /* ---------- processador: trilha da câmera -> trilha do canvas ---------- */
  M.processar = function (trilha, op) {
    op = op || {};
    return M.carregar().then(function (lmk) {
      var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.autoplay = true;
      v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.appendChild(v);
      var cv = document.createElement('canvas'); cv.width = 480; cv.height = 640;
      var c = cv.getContext('2d');
      var saida = cv.captureStream ? cv.captureStream(24) : null;
      if (!saida) { v.remove(); throw new Error('sem captureStream'); }
      var P = { track: saida.getVideoTracks()[0], canvas: cv, fps: 0, faces: 0, desenhos: 0 };
      var parado = false, tm = null, n = 0, pulo = 1, detMed = 0, poses = [null, null], vistos = [0, 0], ultTs = 0;
      var t0 = performance.now(), quadros = [], checado = false;
      function fonte(tr) { v.srcObject = new MediaStream([tr]); var x = v.play(); if (x && x.catch) x.catch(function () {}); }
      P.fonte = fonte; fonte(trilha);
      function tick() {
        if (parado) return;
        var a = performance.now();
        if (v.readyState >= 2 && v.videoWidth) {
          var vw = v.videoWidth, vh = v.videoHeight, k = Math.min(1, 640 / Math.max(vw, vh)), W = Math.round(vw * k) & ~1, H = Math.round(vh * k) & ~1;
          if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
          c.drawImage(v, 0, 0, W, H);
          if (n++ % pulo === 0) {
            var ts = Math.max(a, ultTs + 1); ultTs = ts;
            try {
              var r = lmk.detectForVideo(cv, ts), fl = (r && r.faceLandmarks) || [];
              var ps = fl.map(function (lm) { return pose(lm, W, H); });
              var esp = op.espelho ? op.espelho() : false;
              ps.sort(function (p, q) { return esp ? q.x - p.x : p.x - q.x; });   /* rosto 1 = esquerda na tela de quem transmite */
              if (ps.length === 1 && poses[1] && poses[0] && Math.hypot(ps[0].x - poses[1].x, ps[0].y - poses[1].y) < Math.hypot(ps[0].x - poses[0].x, ps[0].y - poses[0].y) && a - vistos[1] < M.SEGURA_MS) ps = [null, ps[0]];
              P.faces = fl.length;
              ps.forEach(function (p, i) { if (p && i < 2) { poses[i] = a - vistos[i] > M.SEGURA_MS ? p : suave(poses[i], p, 0.6); vistos[i] = a; } });
            } catch (e) { P.erro = String(e && e.message || e); }
            detMed = detMed * 0.8 + (performance.now() - a) * 0.2; pulo = detMed > 55 ? 2 : 1;
          }
          for (var i = 0; i < 2; i++) if (poses[i] && a - vistos[i] < M.SEGURA_MS) { M.desenhar(c, M.sel[i], poses[i]); P.desenhos++; }
          quadros.push(a); while (quadros.length && a - quadros[0] > 2000) quadros.shift();
          P.fps = quadros.length / 2;
          if (!checado && a - t0 > 4500) { checado = true; if (P.fps < M.FPS_MIN && op.lento) { try { op.lento(P.fps); } catch (e) {} } }
        }
        tm = setTimeout(tick, Math.max(4, 41 - (performance.now() - a)));
      }
      tick();
      P.parar = function () { parado = true; clearTimeout(tm); try { P.track.stop(); } catch (e) {} v.srcObject = null; v.remove(); };
      return P;
    });
  };

  /* ---------- seletor (linha horizontal) ---------- */
  M.seletor = function (onMuda) {
    var el = document.createElement('div'); el.className = 'msk-pan';
    function pinta() {
      var at = M.alvo === 'ambos' ? 0 : +M.alvo;
      el.innerHTML = '<div class="msk-alvo">' + [['ambos', '👥 Os dois'], ['0', 'Rosto 1 (esq.)'], ['1', 'Rosto 2 (dir.)']].map(function (x) { return '<button data-alvo="' + x[0] + '" class="' + (M.alvo === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="msk-row"><button data-m="" class="' + (!M.ligada ? 'on' : '') + '"><span>🚫</span>Sem</button>' +
        M.LISTA.map(function (x) { return '<button data-m="' + x[0] + '" class="' + (M.ligada && M.sel[at] === x[0] ? 'on' : '') + '"><span>' + x[1] + '</span>' + x[2] + '</button>'; }).join('') + '</div>';
      Array.prototype.forEach.call(el.querySelectorAll('[data-alvo]'), function (b) { b.onclick = function () { M.alvo = b.dataset.alvo; salvar(); pinta(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-m]'), function (b) {
        b.onclick = function () {
          var id = b.dataset.m;
          if (!id) M.ligada = false;
          else { M.ligada = true; if (M.alvo === 'ambos') M.sel = [id, id]; else M.sel[+M.alvo] = id; }
          salvar(); pinta(); if (onMuda) onMuda(M.ligada);
        };
      });
    }
    el.pinta = pinta; pinta();
    return el;
  };

  /* ---------- prévia antes de começar a live ---------- */
  M.previa = function (aoComecar) {
    var ov = document.createElement('div'); ov.className = 'msk-prev';
    ov.innerHTML = '<div class="msk-top"><b>🎭 Máscara — prévia</b><button class="msk-x" aria-label="Fechar">✕</button></div><div class="msk-vid"><video playsinline autoplay muted class="espelho"></video><div class="msk-info">Abrindo câmera…</div></div>' +
      '<div class="msk-ft"></div><button class="b msk-go">🔴 Começar a live</button>';
    document.body.appendChild(ov);
    var vid = ov.querySelector('video'), inf = ov.querySelector('.msk-info'), cam = null, pr = null, fim = false;
    function mostrar() { var s = pr ? new MediaStream([pr.track]) : cam; if (vid.srcObject !== s) { vid.srcObject = s; vid.play().catch(function () {}); } }
    function aplicar(on) {
      if (!cam || fim) return;
      if (!on) { if (pr) { pr.parar(); pr = null; } mostrar(); return; }
      if (pr) return;
      inf.textContent = 'Carregando máscara…';
      M.processar(cam.getVideoTracks()[0], { espelho: function () { return true; }, lento: function () { M.ligada = false; sel.pinta(); aplicar(false); inf.textContent = 'Seu aparelho ficou lento com a máscara. Seguimos com a câmera normal.'; } })
        .then(function (p) { if (fim || !M.ligada) return p.parar(); pr = p; inf.textContent = ''; mostrar(); })
        .catch(function () { M.ligada = false; sel.pinta(); inf.textContent = 'Máscara indisponível neste aparelho. A câmera normal continua.'; });
    }
    var sel = M.seletor(aplicar); ov.querySelector('.msk-ft').appendChild(sel);
    function fechar() { fim = true; if (pr) pr.parar(); pr = null; if (cam) cam.getTracks().forEach(function (t) { t.stop(); }); cam = null; ov.remove(); }
    ov.querySelector('.msk-x').onclick = fechar;
    ov.querySelector('.msk-go').onclick = function () { fechar(); if (aoComecar) aoComecar(); };
    M.prev = { fechar: fechar, proc: function () { return pr; } };
    (window.FL && FL.abrirCamera ? FL.abrirCamera(true, false) : navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })).then(function (s) {
      if (fim) return s.getTracks().forEach(function (t) { t.stop(); });
      cam = s; inf.textContent = ''; mostrar(); if (M.ligada) aplicar(true);
    }).catch(function () { inf.textContent = 'Não deu para abrir a câmera. Permita a câmera para este site.'; });
  };
  return M;
})();
