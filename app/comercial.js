/* FireLove — gerador do comercial no painel ADM ("🎬 Gerar comercial").
   Base pré-renderizada (vídeo do comercial v4 — rede social liberal para casais e solteiros +18, app 1.6 — até "Cadastro com CPF: só entram maiores de 18.", sem a cena de planos) + final desenhado em <canvas>
   com os planos e preços lidos do banco (fl_plans) na hora, falados com clipes pré-gravados (edge-tts pt-BR-FranciscaNeural +4%,
   a mesma voz do comercial). Grava com MediaRecorder (mp4 quando o navegador deixa, senão webm).
   Nunca mostra QR, chave ou nome do Pix. Também roda no Node só para calcular a fala/linha do tempo (testes). */
(function (root) {
'use strict';
var W0 = 1080, H0 = 1920;
var RED = '#e22428', FIRE = '#ff7a18', PINK = '#ff2e78', GOLD = '#f5b301', YEL = '#ffc43c', INK = '#16060c', WHITE = '#ffffff', WARM = '#ffcdaa';
var RAW = 'https://raw.githubusercontent.com/aleborges103-prog/ManuDesk/main/extras/firelove/comercial/';
var DEF_LINKS = { web: 'firelove.com.br/app', apk: 'firelove.com.br/FireLove.apk' };   // 1.8.4: domínio próprio (antes is.gd/fireloveapp e is.gd/fireloveapk)
var MAXP = 6;
var DIAS_NOME = { 1: 'diario', 7: 'semanal', 15: 'quinzenal', 30: 'mensal', 31: 'mensal', 60: 'bimestral', 90: 'trimestral', 120: 'quadrimestral', 180: 'semestral', 365: 'anual', 366: 'anual', 730: 'bienal' };

/* ---------------------------------------------------------------- utilidades */
function clamp(x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.max(a, Math.min(b, x)); }
function easeOut(x) { x = clamp(x); return 1 - Math.pow(1 - x, 3); }
function easeIn(x) { x = clamp(x); return x * x * x; }
function back(x) { x = clamp(x); var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
function cents(v) { return Math.round(Number(v || 0) * 100); }
function money(v) {
  var c = cents(v), r = Math.floor(c / 100), s = String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return 'R$ ' + s + ',' + ('0' + (c % 100)).slice(-2);
}
function semAcento(s) { return String(s || '').toLowerCase().normalize ? String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim() : String(s || '').toLowerCase().trim(); }

/* ---------------------------------------------------------------- fala dos preços (até R$ 9.999,99; abaixo de R$ 1 só centavos) */
function centenas(rr) {   // 1..999 reais em clipes, terminando em "reais"
  var h = Math.floor(rr / 100), x = rr % 100;
  if (h === 0) return [x === 1 ? 'r1x' : 'r' + x];
  if (x === 0) return ['h' + h + 'r'];
  return ['h' + h + 'e', x === 1 ? 'r1x' : 'r' + x];
}
function priceClips(price) {
  var c = cents(price), r = Math.floor(c / 100), ce = c % 100, out = [];
  if (!(c > 0)) return ['gratis'];
  if (r >= 10000) return ['e_tela'];
  if (r >= 1000) {
    var m = Math.floor(r / 1000), rest = r % 1000;
    if (rest === 0) out.push('m' + m + 'r');
    else if (rest < 100 || rest % 100 === 0) out = out.concat(['m' + m + 'e'], centenas(rest));
    else out = out.concat(['m' + m], centenas(rest));
  } else if (r >= 100) out = out.concat(centenas(r));
  else if (r > 0) out.push('r' + r);
  if (ce > 0) out.push((r > 0 ? 'c' : 'k') + ce);   // "e noventa centavos" / abaixo de R$ 1: "noventa e nove centavos"
  return out;
}
function nameClip(p, vox) {
  var C = vox.clips, n = semAcento(p.name).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (C['n_' + n]) return 'n_' + n;
  var ws = n.split(' ');
  for (var i = 0; i < ws.length; i++) if (ws[i] !== 'plano' && C['n_' + ws[i]]) return 'n_' + ws[i];
  return 'n_plano';
}
function normPlans(plans) {
  return (plans || []).filter(function (p) { return p && p.ativo !== false && (p.preco != null || p.price != null) && !isNaN(Number(p.preco != null ? p.preco : p.price)); })
    .map(function (p, i) { return { id: String(p.id || ''), name: String(p.nome || p.name || p.id || 'Plano'), dias: Number(p.dias) || 30, price: Number(p.preco != null ? p.preco : p.price), ordem: Number(p.ordem) || 0, i: i }; })
    .sort(function (a, b) { return a.ordem - b.ordem || a.dias - b.dias || a.i - b.i; }).slice(0, MAXP);
}
// Linha do tempo do final (s a partir do corte): eventos de áudio + deixas visuais + legendas
function schedule(plans, vox) {
  var C = vox.clips, T = vox.texts || {}, ev = [], subs = [], t, P = normPlans(plans);
  function d(k) { return C[k] ? C[k][1] : 0; }
  function say(k, at) { if (C[k]) ev.push({ t: at, k: k }); return at + d(k); }
  ev.push({ t: 0, k: 'sfx_whoosh', sfx: 1 });
  var a = 0.35; t = say('e_intro', a); subs.push({ a: a, b: t, txt: T.e_intro || 'O Premium é no Pix, sem renovação automática. Os planos:' }); t += 0.2;
  var cards = [], spoken = [];
  P.forEach(function (p) {
    cards.push(t); ev.push({ t: t, k: 'sfx_pop', sfx: 1 });
    var seq = [nameClip(p, vox)].concat(priceClips(p.price)); spoken.push(seq);
    var s0 = t;
    seq.forEach(function (k, j) { t = say(k, t + (j === 0 ? 0 : (j === 1 ? 0.08 : 0.02))); });
    subs.push({ a: s0, b: t + 0.25, txt: p.name + ': ' + (cents(p.price) > 0 ? money(p.price) : 'grátis') });
    t += 0.32;
  });
  var cta = t + 0.15; ev.push({ t: cta - 0.2, k: 'sfx_whoosh', sfx: 1 }); ev.push({ t: cta, k: 'sfx_impact', sfx: 1 });
  var inst = cta + 0.55; t = say('e_inst', inst); subs.push({ a: inst, b: t + 0.2, txt: T.e_inst || 'No Android, instala pelo APK. No iPhone, é só abrir o link.' });
  var slog = t + 0.35; t = say('e_slogan', slog); subs.push({ a: slog, b: t + 0.4, txt: T.e_slogan || 'FireLove. O fogo é de vocês. O segredo, também.' });
  var dur = t + 2.2;
  return { ev: ev, subs: subs, cards: cards, cta: cta, inst: inst, slog: slog, dur: Math.round(dur * 1000) / 1000, spoken: spoken, plans: P };
}

/* ---------------------------------------------------------------- desenho (coordenadas lógicas 1080x1920) */
var A = { bg: null, icon: null, fontOk: false };
var FA = '"FLAnton", Impact, "Arial Black", sans-serif', FM = '"FLMont", "Montserrat", Arial, sans-serif';
var cache = {};
var EMB = (function () { var s = 5, o = []; function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; } for (var i = 0; i < 46; i++) o.push([rnd() * W0, rnd() * H0, 2 + rnd() * 5, 25 + rnd() * 60, rnd() * 6.28]); return o; })();
function mkCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && !root.document) return new OffscreenCanvas(w, h);
  var c = root.document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function background(ctx, T) {
  if (A.bg) ctx.drawImage(A.bg, 0, 0, W0, H0);
  else { var g = ctx.createLinearGradient(0, 0, 0, H0); g.addColorStop(0, '#280616'); g.addColorStop(1, '#080206'); ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0); }
  for (var i = 0; i < EMB.length; i++) {   // brasas subindo (mesma fórmula do vídeo)
    var e = EMB[i], y = ((e[1] - T * e[3]) % (H0 + 40) + H0 + 40) % (H0 + 40) - 20, x = e[0] + Math.sin(T * 0.8 + e[4]) * 25;
    var a = clamp((140 + 100 * Math.sin(T * 3 + e[4])) / 255);
    ctx.fillStyle = 'rgba(255,' + Math.round(140 + 60 * Math.sin(e[4])) + ',40,' + a.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, e[2], 0, Math.PI * 2); ctx.fill();
  }
}
function putCenter(ctx, img, cx, cy, s, alpha) {
  if (!img || s <= 0.01 || alpha === 0) return;
  ctx.save(); ctx.translate(cx, cy); if (alpha != null) ctx.globalAlpha = clamp(alpha);
  ctx.scale(s, s); ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
}
function popAt(ctx, img, cx, cy, u, start, base) {
  var k = (u - start) / 0.4; if (k < 0) return;
  putCenter(ctx, img, cx, cy, (base || 1) * (0.9 + 0.1 * back(k)), clamp(k / 0.5));
}
function fitFont(g, txt, font, size, maxw, min) { g.font = font(size); while (g.measureText(txt).width > maxw && size > (min || 20)) { size -= 2; g.font = font(size); } return size; }
function header(kicker, title, sub) {
  var key = ['hdr', kicker, title, sub, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var h = (kicker ? 70 : 0) + 122 + (sub ? 62 : 0) + 30, c = mkCanvas(W0, h), g = c.getContext('2d'), y = 0;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (kicker) {
    g.font = '800 32px ' + FM; var tw = g.measureText(kicker).width + 54;
    g.fillStyle = PINK; rrect(g, (W0 - tw) / 2, 0, tw, 54, 27); g.fill(); g.fillStyle = WHITE; g.fillText(kicker, W0 / 2, 28); y = 70;
  }
  var fs = fitFont(g, title, function (s) { return s + 'px ' + FA; }, 104, 980, 50);
  g.textBaseline = 'top'; g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
  g.fillStyle = WHITE; g.fillText(title, W0 / 2, y + (104 - fs) / 2); y += 122;
  if (sub) { g.font = '700 38px ' + FM; g.fillStyle = WARM; g.fillText(sub, W0 / 2, y + 8); }
  cache[key] = c; return c;
}
function glowText(text, size, col, glow) {
  var key = ['gt', text, size, col, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var m = mkCanvas(4, 4).getContext('2d'); m.font = size + 'px ' + FA; var tw = Math.ceil(m.measureText(text).width) + 140, th = size + 160;
  var c = mkCanvas(tw, th), g = c.getContext('2d'); g.font = size + 'px ' + FA; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = glow || 'rgb(255,70,40)'; g.shadowBlur = 36; g.fillStyle = col; g.fillText(text, tw / 2, th / 2); g.fillText(text, tw / 2, th / 2);
  g.shadowBlur = 0; g.fillText(text, tw / 2, th / 2);
  cache[key] = c; return c;
}
function planSub(p) {
  var d = p.dias;
  if (d >= 60 && d % 30 === 0) return d + ' dias · ' + money(p.price / (d / 30)) + '/mês';
  if (d >= 360) return d + ' dias · ' + money(p.price / 12) + '/mês';
  return d === 1 ? '1 dia de Premium' : d + ' dias de Premium';
}
function priceCard(p, hot, h) {
  var key = ['card', p.name, p.dias, p.price, hot, h, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var w = 940, c = mkCanvas(w + 40, h + 44), g = c.getContext('2d'), x0 = 20, y0 = 16;
  g.fillStyle = 'rgba(0,0,0,0.45)'; rrect(g, x0 + 4, y0 + 14, w, h, 36); g.fill();
  g.fillStyle = hot ? '#fffaf0' : 'rgba(255,255,255,0.97)'; rrect(g, x0, y0, w, h, 36); g.fill();
  if (hot) { g.lineWidth = 9; g.strokeStyle = GOLD; rrect(g, x0 + 4, y0 + 4, w - 8, h - 8, 32); g.stroke(); }
  g.textBaseline = 'middle'; g.textAlign = 'left';
  var nm = String(p.name).toUpperCase(), big = h >= 190;
  fitFont(g, nm, function (s) { return s + 'px ' + FA; }, big ? 76 : 62, 430, 34); g.fillStyle = INK; g.fillText(nm, x0 + 44, y0 + h / 2 - (big ? 24 : 20));
  g.font = '700 ' + (big ? 31 : 27) + 'px ' + FM; g.fillStyle = '#7a5a60'; g.fillText(planSub(p), x0 + 46, y0 + h / 2 + (big ? 44 : 36));
  var pr = cents(p.price) > 0 ? money(p.price) : 'GRÁTIS';
  fitFont(g, pr, function (s) { return s + 'px ' + FA; }, big ? 112 : 92, 430, 44); g.textAlign = 'right'; g.fillStyle = RED; g.fillText(pr, x0 + w - 40, y0 + h / 2 + 2);
  cache[key] = c; return c;
}
function chip(text, col) {
  var key = ['chip', text, col, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var m = mkCanvas(4, 4).getContext('2d'), fs = 38; m.font = '800 ' + fs + 'px ' + FM; while (m.measureText(text).width > 900 && fs > 22) { fs -= 2; m.font = '800 ' + fs + 'px ' + FM; }
  var tw = m.measureText(text).width, w = Math.ceil(tw + 80), h = 92, c = mkCanvas(w + 40, h + 40), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.5)'; rrect(g, 22, 30, w, h, 46); g.fill();
  g.fillStyle = 'rgba(24,6,12,0.96)'; rrect(g, 20, 20, w, h, 46); g.fill(); g.lineWidth = 4; g.strokeStyle = col || FIRE; g.stroke();
  g.font = '800 ' + fs + 'px ' + FM; g.fillStyle = WHITE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 20 + w / 2, 20 + h / 2 + 1);
  cache[key] = c; return c;
}
// 1.8.4: os dois links usam o MESMO tamanho (o maior que faz o link mais comprido caber na caixa, 70 -> mín. 30 px)
function linkSize(urls) { var key = ['ls', urls.join('|'), A.fontOk].join('|'); if (cache[key]) return cache[key]; var g = mkCanvas(4, 4).getContext('2d'), s = 70; urls.forEach(function (u) { s = Math.min(s, fitFont(g, u, function (z) { return '900 ' + z + 'px ' + FM; }, 70, 900 - 60, 30)); }); cache[key] = s; return s; }
function linkCard(lab, url, hint, size) {
  var key = ['lc', lab, url, hint, size, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var w = 900, h = 200, c = mkCanvas(w + 40, h + 44), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.45)'; rrect(g, 24, 30, w, h, 38); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.98)'; rrect(g, 20, 20, w, h, 38); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 34px ' + FM; g.fillStyle = RED; g.fillText(lab, 20 + w / 2, 20 + 44);
  fitFont(g, url, function (s) { return '900 ' + s + 'px ' + FM; }, size || 70, w - 60, 30); g.fillStyle = INK; g.fillText(url, 20 + w / 2, 20 + 108);
  g.font = '600 28px ' + FM; g.fillStyle = '#6e5055'; g.fillText(hint, 20 + w / 2, 20 + 166);
  cache[key] = c; return c;
}
function badge18(big) {
  var key = ['b18', big, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var c, g;
  if (!big) {
    c = mkCanvas(110, 110); g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.beginPath(); g.arc(55, 55, 50, 0, 7); g.fill();
    g.fillStyle = RED; g.beginPath(); g.arc(55, 55, 43, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = WHITE; g.stroke();
    g.font = '900 34px ' + FM; g.fillStyle = WHITE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+18', 55, 57);
  } else {
    var txt = 'Casais e solteiros', m = mkCanvas(4, 4).getContext('2d'); m.font = '800 36px ' + FM; var tw = Math.ceil(m.measureText(txt).width) + 160;   // v4: "Casais e solteiros (+18)"
    c = mkCanvas(tw, 88); g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.65)'; rrect(g, 1, 1, tw - 2, 86, 43); g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.59)'; g.stroke();
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '800 36px ' + FM; g.fillStyle = WHITE; g.fillText(txt, 34, 45);
    g.fillStyle = RED; g.beginPath(); g.arc(tw - 48, 44, 34, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = WHITE; g.stroke();
    g.textAlign = 'center'; g.font = '900 26px ' + FM; g.fillStyle = WHITE; g.fillText('+18', tw - 48, 46);
  }
  cache[key] = c; return c;
}
function priceStrip(P) {   // faixa com todos os planos; quebra em 2 linhas quando não cabe com letra boa
  var key = 'strip|' + JSON.stringify(P) + '|' + A.fontOk; if (cache[key]) return cache[key];
  var parts = P.map(function (p) { return [p.name, cents(p.price) > 0 ? money(p.price) : 'grátis']; });
  var w = 1000, m = mkCanvas(4, 4).getContext('2d');
  function measure(row, fs) { m.font = '800 ' + fs + 'px ' + FM; var t = 0; row.forEach(function (q, i) { t += m.measureText(q[0] + ' ').width + m.measureText(q[1]).width + (i ? 56 : 0); }); return t; }
  function best(rows) { var fs = 40; while (fs > 18 && rows.some(function (r) { return measure(r, fs) > w - 70; })) fs -= 2; return fs; }
  var rows = [parts], fs = best(rows);
  if (fs < 32 && parts.length > 1) { var h2 = Math.ceil(parts.length / 2), r2 = [parts.slice(0, h2), parts.slice(h2)], f2 = best(r2); if (f2 > fs) { rows = r2; fs = f2; } }
  var lh = Math.ceil(fs * 1.55), h = Math.ceil(lh * rows.length + fs * 0.7), c = mkCanvas(w + 14, h + 16), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.4)'; rrect(g, 10, 14, w, h, 30); g.fill();
  g.fillStyle = 'rgba(24,6,12,0.95)'; rrect(g, 3, 3, w - 6, h - 6, 30); g.fill(); g.lineWidth = 3; g.strokeStyle = GOLD; g.stroke();
  g.textBaseline = 'middle'; g.font = '800 ' + fs + 'px ' + FM;
  rows.forEach(function (row, ri) {
    var x = (w - measure(row, fs)) / 2, y = fs * 0.35 + lh * ri + lh / 2 + 2; g.font = '800 ' + fs + 'px ' + FM;
    row.forEach(function (q, i) {
      if (i) { g.fillStyle = FIRE; g.fillText('•', x + 18, y); x += 56; }
      g.fillStyle = WHITE; g.fillText(q[0] + ' ', x, y); x += g.measureText(q[0] + ' ').width;
      g.fillStyle = YEL; g.fillText(q[1], x, y); x += g.measureText(q[1]).width;
    });
  });
  cache[key] = c; return c;
}
function smallText(txt, size, col) {
  var key = ['st', txt, size, col, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var c = mkCanvas(W0, size + 30), g = c.getContext('2d'); g.font = '600 ' + size + 'px ' + FM; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 8; g.shadowOffsetY = 3; g.fillStyle = col; g.fillText(txt, W0 / 2, (size + 30) / 2);
  cache[key] = c; return c;
}
function subtitleImg(txt) {   // legenda embaixo, no estilo do vídeo (caixa preta translúcida, texto branco com contorno)
  var key = ['sub', txt, A.fontOk].join('|'); if (cache[key]) return cache[key];
  var m = mkCanvas(4, 4).getContext('2d'), fs = 56; m.font = '800 ' + fs + 'px ' + FM;
  var words = txt.split(' '), lines = [txt];
  if (m.measureText(txt).width > 940) {
    var best = null;
    for (var k = 1; k < words.length; k++) { var l1 = words.slice(0, k).join(' '), l2 = words.slice(k).join(' '), mx = Math.max(m.measureText(l1).width, m.measureText(l2).width); if (!best || mx < best[0]) best = [mx, l1, l2]; }
    lines = [best[1], best[2]];
    while (best[0] > 960 && fs > 34) { fs -= 2; m.font = '800 ' + fs + 'px ' + FM; best[0] = Math.max(m.measureText(lines[0]).width, m.measureText(lines[1]).width); }
  }
  var lh = Math.round(fs * 1.25), maxw = Math.max.apply(null, lines.map(function (l) { return m.measureText(l).width; })), bw = Math.ceil(maxw + 68), bh = lh * lines.length + 34;
  var c = mkCanvas(bw, bh), g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.69)'; rrect(g, 0, 0, bw, bh, 26); g.fill();
  g.font = '800 ' + fs + 'px ' + FM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#000';
  lines.forEach(function (l, i) { var y = 17 + i * lh + lh / 2; g.strokeText(l, bw / 2, y); g.fillStyle = WHITE; g.fillText(l, bw / 2, y); });
  cache[key] = c; return c;
}
function iconImg(size) {
  var key = 'icon' + size; if (cache[key] || !A.icon) return cache[key] || null;
  var c = mkCanvas(size, size), g = c.getContext('2d'); rrect(g, 0, 0, size, size, size * 0.22); g.clip(); g.drawImage(A.icon, 0, 0, size, size);
  cache[key] = c; return c;
}
// quadro do final no instante u (s desde o corte); T = tempo absoluto do comercial (brasas contínuas)
function drawEnd(ctx, u, T, S, links) {
  links = links || DEF_LINKS; var P = S.plans, n = P.length;
  background(ctx, T);
  if (u < S.cta) {
    var outK = easeIn(clamp((u - (S.cta - 0.3)) / 0.3)), dx = -W0 * 1.1 * outK;
    var hd = header('PREMIUM', 'DIRETO NO PIX', 'sem renovação automática'), hk = clamp((u - 0.05) / 0.3);
    putCenter(ctx, hd, W0 / 2 + dx, 96 + hd.height / 2 - 18 * (1 - easeOut(hk)), 1, hk);
    var big = n <= 4, ch = big ? 200 : 158, gap = big ? 228 : 180, y0 = big ? 560 : 520;
    for (var i = 0; i < n; i++) {
      var st = S.cards[i] - 0.06, k = clamp((u - st) / 0.36); if (k <= 0) continue;
      var nextT = i + 1 < n ? S.cards[i + 1] : S.cta, hot = u >= S.cards[i] && u < nextT - 0.1;
      var x = W0 / 2 + (k < 1 ? W0 * (1 - back(k)) : 0) + dx, sc = hot ? 1.03 + 0.012 * Math.sin((u - S.cards[i]) * 8) : 1;
      putCenter(ctx, priceCard(P[i], hot, ch), x, y0 + i * gap, sc, 1);
    }
    var lastT = n ? S.cards[n - 1] + 0.5 : 1.2;
    if (u >= lastT) popAt(ctx, chip('Pagamento no Pix · sem renovação automática', GOLD), W0 / 2 + dx, Math.min(1560, y0 + n * gap + 10), u, lastT);
    putCenter(ctx, badge18(false), W0 - 78, 78, 1, 0.95);
  } else {
    var v = u - S.cta;
    putCenter(ctx, iconImg(240), W0 / 2, 250, Math.max(0.05, back(v / 0.5)), clamp(v / 0.3));
    putCenter(ctx, glowText('FireLove', 140, WHITE), W0 / 2, 450, 1.1 - 0.1 * easeOut((v - 0.15) / 0.4), clamp((v - 0.15) / 0.3));
    var w1 = S.slog - S.cta + 0.85;   // "O fogo é de vocês." acompanha a fala do slogan
    putCenter(ctx, glowText('O fogo é de vocês.', 84, YEL, PINK), W0 / 2, 600, 1, clamp((v - w1) / 0.3));
    putCenter(ctx, glowText('O segredo, também.', 84, WHITE, PINK), W0 / 2, 700, 1, clamp((v - w1 - 1.25) / 0.3));
    var li = S.inst - S.cta, lsz = linkSize([links.apk, links.web]);
    popAt(ctx, linkCard('ANDROID (APK)', links.apk, 'baixe e instale', lsz), W0 / 2, 900, v, li + 0.1);
    popAt(ctx, linkCard('iPHONE e PC', links.web, 'abra no Safari › Adicionar à Tela de Início', lsz), W0 / 2, 1130, v, li + 1.9);
    popAt(ctx, badge18(true), W0 / 2, 1320, v, 0.6);
    var ps = n ? priceStrip(P) : null; if (ps) popAt(ctx, ps, W0 / 2, 1405 + ps.height / 2, v, 0.9);
    putCenter(ctx, smallText('Planos Premium por Pix · Sem renovação automática', 30, '#ffd7c3'), W0 / 2, 1405 + (ps ? ps.height : 0) + 40, 1, clamp((v - 1.1) / 0.3));
  }
  for (var j = 0; j < S.subs.length; j++) {
    var sb = S.subs[j];
    if (u >= sb.a && u < sb.b) { var im = subtitleImg(sb.txt); putCenter(ctx, im, W0 / 2, 1752, 1, clamp((u - sb.a) / 0.12)); break; }
  }
  if (u > S.dur - 0.8) { ctx.fillStyle = 'rgba(0,0,0,' + clamp((u - (S.dur - 0.8)) / 0.8).toFixed(3) + ')'; ctx.fillRect(0, 0, W0, H0); }
}

/* ---------------------------------------------------------------- carregamento */
function assetBase() {
  if (root.FL_COMERCIAL_BASE) return root.FL_COMERCIAL_BASE;
  var l = root.location;
  if (l && /^https?:$/.test(l.protocol) && l.hostname !== 'firelove.local') return new URL('../comercial/', l.href).href;
  return RAW;   // APK (https://firelove.local/): busca no GitHub
}
function fetchBuf(url, onp) {
  return fetch(url, { cache: 'force-cache' }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status + ' em ' + url.split('/').pop());
    var tot = +r.headers.get('content-length') || 0;
    if (!onp || !r.body || !r.body.getReader) return r.arrayBuffer();
    var rd = r.body.getReader(), parts = [], got = 0;
    function pump() { return rd.read().then(function (x) { if (x.done) { var b = new Uint8Array(got), o = 0; parts.forEach(function (p) { b.set(p, o); o += p.length; }); return b.buffer; } parts.push(x.value); got += x.value.length; onp(got, tot); return pump(); }); }
    return pump();
  });
}
function loadImg(buf, type) {
  return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { bad(new Error('imagem')); }; im.src = URL.createObjectURL(new Blob([buf], { type: type })); });
}
var LOADED = null;
function pickBase(man) {
  var v = root.document.createElement('video'), forced = root.FL_COMERCIAL_FORCE;
  if (forced) return man.base[forced];
  if (man.base.mp4 && v.canPlayType('video/mp4; codecs="avc1.4D401F, mp4a.40.2"')) return man.base.mp4;
  if (man.base.webm && v.canPlayType('video/webm; codecs="vp9, opus"')) return man.base.webm;
  return man.base.mp4 || man.base.webm;
}
function load(onp) {
  if (LOADED) return LOADED;
  var base = assetBase(), prog = {}, report = function (k, frac, w) { prog[k] = [frac, w]; if (onp) { var a = 0, b = 0; Object.keys(prog).forEach(function (q) { a += prog[q][0] * prog[q][1]; b += prog[q][1]; }); onp(a / b); } };
  LOADED = fetch(base + 'manifest.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); }).then(function (man) {
    var bv = pickBase(man);
    var fonts = Promise.all([['FLAnton', man.fonts.anton, 'normal'], ['FLMont', man.fonts.mont, '100 900']].map(function (f) {
      return fetchBuf(base + f[1]).then(function (b) { var ff = new FontFace(f[0], b, { weight: f[2] }); return ff.load().then(function (x) { root.document.fonts.add(x); }); });
    })).then(function () { A.fontOk = true; }, function () { A.fontOk = false; });
    var imgs = Promise.all([fetchBuf(base + man.bg).then(function (b) { return loadImg(b, 'image/jpeg'); }), fetchBuf(base + man.icon).then(function (b) { return loadImg(b, 'image/png'); })]).then(function (r) { A.bg = r[0]; A.icon = r[1]; });
    var vox = Promise.all([fetch(base + man.voz.json).then(function (r) { return r.json(); }), fetchBuf(base + man.voz.mp3, function (g, t) { report('voz', t ? g / t : 0, 3); })]);
    var vid = fetchBuf(base + bv.file, function (g, t) { report('video', t ? g / t : 0, 10); }).then(function (b) { return URL.createObjectURL(new Blob([b], { type: bv.type })); });
    var bed = fetchBuf(base + man.bed, function (g, t) { report('bed', t ? g / t : 0, 1); });
    return Promise.all([fonts, imgs, vox, vid, bed]).then(function (r) {
      cache = {};
      return { man: man, vox: r[2][0], voxBuf: r[2][1], videoUrl: r[3], bedBuf: r[4], baseType: bv.type };
    });
  });
  LOADED.catch(function () { LOADED = null; });
  return LOADED;
}

/* ---------------------------------------------------------------- formato de saída */
var MIMES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1,opus',
  'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  if (root.FL_COMERCIAL_MIME) return root.FL_COMERCIAL_MIME;
  for (var i = 0; i < MIMES.length; i++) if (MediaRecorder.isTypeSupported(MIMES[i])) return MIMES[i];
  return '';
}
function supported() {
  var c = root.document && root.document.createElement('canvas');
  return !!(c && c.captureStream && typeof MediaRecorder !== 'undefined' && (root.AudioContext || root.webkitAudioContext) && root.fetch);
}
// WebM do MediaRecorder sai sem "Duration": injeta no Segment/Info para os players mostrarem o tempo
function fixWebmDuration(blob, ms) {
  var HEAD = Math.min(blob.size, 65536);
  return blob.slice(0, HEAD).arrayBuffer().then(function (ab) {
    var b = new Uint8Array(ab);
    function vlen(x) { for (var i = 0; i < 8; i++) if (x & (0x80 >> i)) return i + 1; return 0; }
    function readSize(p) { var l = vlen(b[p]), v = b[p] & (0xff >> l), unk = v === (0xff >> l); for (var i = 1; i < l; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) unk = false; } return { len: l, val: v, unk: unk }; }
    function readId(p) { var l = vlen(b[p]), v = 0; for (var i = 0; i < l; i++) v = v * 256 + b[p + i]; return { len: l, val: v }; }
    var p = 0, id = readId(p), sz = readSize(p + id.len); if (id.val !== 0x1A45DFA3) return blob;
    p += id.len + sz.len + sz.val;
    id = readId(p); if (id.val !== 0x18538067) return blob;
    var segSz = readSize(p + id.len), segSzPos = p + id.len; p += id.len + segSz.len;
    while (p < b.length - 12) {
      id = readId(p); sz = readSize(p + id.len);
      if (id.val === 0x1549A966) {
        var ps = p + id.len + sz.len, pe = ps + sz.val, q = ps;
        while (q < pe) { var i2 = readId(q), s2 = readSize(q + i2.len); if (i2.val === 0x4489) return blob; q += i2.len + s2.len + s2.val; }
        var dur = new Uint8Array(11); dur[0] = 0x44; dur[1] = 0x89; dur[2] = 0x88; new DataView(dur.buffer).setFloat64(3, ms);
        var newSize = sz.val + 11, hdr = new Uint8Array(id.len + 8); hdr.set(b.subarray(p, p + id.len)); hdr[id.len] = 0x01;
        for (var k = 0; k < 7; k++) hdr[id.len + 1 + k] = Math.floor(newSize / Math.pow(256, 6 - k)) % 256;
        var parts = [b.subarray(0, p), hdr, b.subarray(ps, pe), dur, b.subarray(pe), blob.slice(HEAD)];
        if (!segSz.unk) {
          var add = (hdr.length + 11) - (id.len + sz.len), nv = segSz.val + add, head = new Uint8Array(b.subarray(0, p)), l = segSz.len;
          for (var j = l - 1; j >= 0; j--) { head[segSzPos + j] = (j === 0 ? (0x80 >> (l - 1)) : 0) | (nv % 256); nv = Math.floor(nv / 256); }
          parts[0] = head;
        }
        return new Blob(parts, { type: blob.type });
      }
      if (sz.unk) break;
      p += id.len + sz.len + sz.val;
    }
    return blob;
  }).catch(function () { return blob; });
}

/* ---------------------------------------------------------------- gravação em tempo real */
function generate(opts) {
  opts = opts || {};
  var onp = opts.onProgress || function () { }, links = opts.links || DEF_LINKS, OW = opts.width || 720, OH = Math.round(OW * H0 / W0);
  if (!supported()) return Promise.reject(new Error('Este navegador não grava vídeo (sem MediaRecorder/canvas).'));
  var mime = pickMime();
  return load(function (f) { onp('Baixando o comercial…', f * 0.25); }).then(function (L) {
    var S = schedule(opts.plans, L.vox), baseDur = L.man.base_dur, total = baseDur + S.dur;
    if (!S.plans.length) throw new Error('Nenhum plano ativo para mostrar.');
    var AC = root.AudioContext || root.webkitAudioContext, ac = opts.audioContext || new AC();   // iPhone: o ADM cria/destrava no toque do botão
    return Promise.all([ac.resume(), ac.decodeAudioData(L.voxBuf.slice(0)), ac.decodeAudioData(L.bedBuf.slice(0))]).then(function (r) {
      var voxBuf = r[1], bedBuf = r[2];
      var cv = root.document.createElement('canvas'); cv.width = OW; cv.height = OH; var ctx = cv.getContext('2d');
      var video = opts.video || root.document.createElement('video'); video.src = L.videoUrl; video.muted = false; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto';
      var dest = ac.createMediaStreamDestination(), master = ac.createGain(), lim = ac.createDynamicsCompressor();
      lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.08;
      var post = ac.createGain(); post.gain.value = 0.877;   // o DynamicsCompressor do navegador soma ~+1,1 dB de "makeup gain": tira de volta
      master.connect(lim); lim.connect(post); post.connect(dest); if (opts.monitor) post.connect(ac.destination);
      var msrc = ac.createMediaElementSource(video); msrc.connect(master);
      var stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
      var ro = { videoBitsPerSecond: opts.vbps || 2200000, audioBitsPerSecond: 128000 }; if (mime) ro.mimeType = mime;
      var rec = new MediaRecorder(stream, ro), chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      var G = L.man.gain || {}, endStart = null, done = false, lastDraw = 0;
      function scheduleEnd(at) {
        endStart = at;
        var bed = ac.createBufferSource(), bg = ac.createGain(); bed.buffer = bedBuf; bed.loop = true; bed.connect(bg); bg.connect(master);
        var gb = G.bed || 1; bg.gain.setValueAtTime(gb, at);
        S.ev.forEach(function (e) {
          var c = L.vox.clips[e.k]; if (!c) return;
          var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = voxBuf; s.connect(g); g.connect(master);
          g.gain.value = e.sfx ? (G.sfx || 1) : (G.voice || 1);
          s.start(at + e.t, c[0], c[1] + 0.03);
          if (!e.sfx) { var a = at + e.t; bg.gain.setTargetAtTime(gb * (G.duck || 0.4), Math.max(at, a - 0.05), 0.04); bg.gain.setTargetAtTime(gb, a + c[1] + 0.05, 0.15); }
        });
        var fadeAt = at + S.dur - 1.6; bg.gain.setValueAtTime(gb, fadeAt); bg.gain.linearRampToValueAtTime(0.0001, at + S.dur);
        bed.start(at); bed.stop(at + S.dur + 0.1);
      }
      return new Promise(function (resolve, reject) {
        function draw() {
          if (done) return;
          var now = ac.currentTime; lastDraw = Date.now();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          if (endStart == null || now < endStart) {
            if (video.readyState >= 2) ctx.drawImage(video, 0, 0, OW, OH);
            var vt = video.currentTime || 0;
            if (endStart == null && (video.ended || vt >= baseDur - 0.25)) scheduleEnd(now + Math.max(0.02, baseDur - vt));
            onp('Gravando o vídeo…', 0.25 + 0.75 * clamp(vt / total));
          } else {
            var u = now - endStart; ctx.setTransform(OW / W0, 0, 0, OH / H0, 0, 0);
            drawEnd(ctx, Math.min(u, S.dur), baseDur + u, S, links);
            if (u < 0.3 && video.readyState >= 2) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - u / 0.3; ctx.drawImage(video, 0, 0, OW, OH); ctx.globalAlpha = 1; }
            onp('Gravando o vídeo…', 0.25 + 0.75 * clamp((baseDur + u) / total));
            if (u >= S.dur) { done = true; setTimeout(function () { rec.stop(); }, 150); return; }
          }
          root.requestAnimationFrame(draw);
        }
        var watchdog = setInterval(function () { if (done) { clearInterval(watchdog); return; } if (Date.now() - lastDraw > 120) draw(); }, 60);
        rec.onstop = function () {
          clearInterval(watchdog); try { video.pause(); } catch (e) { } try { ac.close(); } catch (e) { }
          var type = (rec.mimeType || mime || 'video/webm').split(';')[0], blob = new Blob(chunks, { type: type });
          var isWebm = /webm/.test(type), fin = isWebm ? fixWebmDuration(blob, total * 1000) : Promise.resolve(blob);
          fin.then(function (b) { onp('Pronto!', 1); resolve({ blob: b, type: type, ext: isWebm ? 'webm' : 'mp4', mime: rec.mimeType || mime, duration: total, schedule: S, width: OW, height: OH }); });
        };
        rec.onerror = function (e) { done = true; reject(new Error('Falha na gravação: ' + ((e && e.error && e.error.message) || 'erro'))); };
        video.onerror = function () { done = true; try { rec.stop(); } catch (e) { } reject(new Error('Não consegui tocar o vídeo base neste aparelho.')); };
        video.oncanplay = function () {
          video.oncanplay = null;
          ctx.drawImage(video, 0, 0, OW, OH);
          rec.start(1000);
          video.play().then(function () { root.requestAnimationFrame(draw); }, function (e) { done = true; try { rec.stop(); } catch (x) { } reject(new Error('O aparelho bloqueou o vídeo: ' + e.message)); });
        };
        video.load();
      });
    });
  });
}

var API = { versao: '1.8.4', schedule: schedule, priceClips: priceClips, nameClip: nameClip, normPlans: normPlans, drawEnd: drawEnd, background: background, load: load, generate: generate,
  pickMime: pickMime, supported: supported, fixWebmDuration: fixWebmDuration, money: money, assets: A, W: W0, H: H0, DEF_LINKS: DEF_LINKS,
  setAssets: function (o) { for (var k in o) A[k] = o[k]; cache = {}; } };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.FLComercial = API;
})(typeof window !== 'undefined' ? window : globalThis);
