/* FireLove — utilidades de tela (app, painel admin, web/iPhone).
   Sem alert/confirm/prompt: tudo em caixas dentro da página (funciona no WebView e em iframe). */
var NATIVE = typeof FLNative !== 'undefined';
/* iPhone/iPad, inclusive iPadOS e Safari em "versão para computador" (UA de Mac, mas com tela de toque) */
var IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || ((/Macintosh/.test(navigator.userAgent) || navigator.platform === 'MacIntel') && navigator.maxTouchPoints > 1);
var U = {
  esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
  $: function (sel, el) { return (el || document).querySelector(sel); },
  $$: function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); },
  money: function (v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); },
  data: function (d) { if (!d) return ''; d = new Date(d); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); },
  dataHora: function (d) { if (!d) return ''; d = new Date(d); return U.data(d) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); },
  hora: function (d) { d = new Date(d); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); },
  quando: function (d) {
    var s = (Date.now() - new Date(d).getTime()) / 1000;
    if (s < 60) return 'agora'; if (s < 3600) return Math.floor(s / 60) + ' min'; if (s < 86400) return Math.floor(s / 3600) + ' h';
    if (s < 7 * 86400) return Math.floor(s / 86400) + ' d'; return U.data(d);
  },
  on: function (sel, ev, fn, el) { U.$$(sel, el).forEach(function (x) { x.addEventListener(ev, fn); }); }
};
var UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

function toast(m) {
  if (NATIVE && FLNative.toast) { try { return FLNative.toast(String(m)); } catch (e) {} }
  var t = document.createElement('div'); t.className = 'toast'; t.textContent = m;
  document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 3500);
}
/* Pilha de janelas (modais) — o botão Voltar do Android fecha a de cima */
var MODAIS = [];
function modal(html, opts) {
  opts = opts || {};
  var o = document.createElement('div'); o.className = 'ov' + (opts.cheia ? ' cheia' : '');
  o.innerHTML = '<div class="mdl">' + (opts.titulo ? '<div class="mdl-h"><b>' + U.esc(opts.titulo) + '</b><button class="x" data-fechar>✕</button></div>' : '') + '<div class="mdl-b">' + html + '</div></div>';
  document.body.appendChild(o);
  var m = { el: o, fechar: function (v) { if (o.parentNode) o.parentNode.removeChild(o); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1); if (opts.aoFechar) opts.aoFechar(v); } };
  MODAIS.push(m);
  U.on('[data-fechar]', 'click', function () { m.fechar(); }, o);
  if (!opts.fixo) o.addEventListener('click', function (e) { if (e.target === o) m.fechar(); });
  return m;
}
/* Confirmação: resolve true/false */
function dlg(msg, okTxt, perigo, cancTxt) {
  return new Promise(function (res) {
    var m = modal('<p class="dlg-msg">' + U.esc(msg) + '</p><div class="row"><button class="s" data-n>' + U.esc(cancTxt || 'Cancelar') + '</button><button class="s ' + (perigo ? 'r' : 'p') + '" data-s><b>' + U.esc(okTxt || 'OK') + '</b></button></div>', { aoFechar: function (v) { res(!!v); } });
    U.$('[data-n]', m.el).onclick = function () { m.fechar(false); };
    U.$('[data-s]', m.el).onclick = function () { m.fechar(true); };
  });
}
/* 1.7.3: confirmação "com a cara do FireLove" (logo/chama no topo, título, texto, Cancelar + botão da marca).
   Fecha em Cancelar, no fundo escuro ou com Esc. o = {titulo, msg, ok, cancelar, icone}. Resolve true/false. */
function dlgMarca(o) {
  o = o || {};
  return new Promise(function (res) {
    var ic = o.icone || 'icon-192.png', esc;
    var m = modal('<div class="dlg-marca" role="alertdialog" aria-modal="true" aria-labelledby="dmt"><div class="dm-top"><img class="dm-logo" src="' + U.esc(ic) + '" alt="FireLove" onerror="this.outerHTML=\'<span class=&quot;dm-fogo&quot;>🔥</span>\'"><h3 id="dmt">' + U.esc(o.titulo || 'FireLove') + '</h3></div>' +
      '<p class="dm-msg">' + U.esc(o.msg || '') + '</p><div class="row dm-bt"><button class="s" data-n>' + U.esc(o.cancelar || 'Cancelar') + '</button><button class="s p" data-s><b>' + U.esc(o.ok || 'OK') + '</b></button></div></div>',
      { fixo: !!o.fixo, aoFechar: function (v) { document.removeEventListener('keydown', esc, true); res(v === true); } });
    m.el.classList.add('ov-marca');
    esc = function (e) { if ((e.key === 'Escape' || e.key === 'Esc') && !o.fixo) { e.preventDefault(); e.stopPropagation(); m.fechar(false); } };
    document.addEventListener('keydown', esc, true);
    U.$('[data-n]', m.el).onclick = function () { m.fechar(false); };
    U.$('[data-s]', m.el).onclick = function () { m.fechar(true); };
    setTimeout(function () { try { U.$('[data-n]', m.el).focus({ preventScroll: true }); } catch (e) {} }, 30);
  });
}
/* Aviso simples (substitui alert) */
function aviso(msg, titulo) {
  return new Promise(function (res) {
    var m = modal((titulo ? '<h3 style="margin:0 0 8px">' + U.esc(titulo) + '</h3>' : '') + '<p class="dlg-msg">' + U.esc(msg) + '</p><button class="b" data-s>OK</button>', { aoFechar: function () { res(); } });
    U.$('[data-s]', m.el).onclick = function () { m.fechar(); };
  });
}
/* Pergunta com campos: campos=[{id,rotulo,tipo,valor,opcoes}] -> objeto ou null */
function perguntar(titulo, campos, okTxt) {
  return new Promise(function (res) {
    var h = campos.map(function (c) {
      var inp = c.tipo === 'textarea' ? '<textarea id="pq_' + c.id + '">' + U.esc(c.valor || '') + '</textarea>'
        : c.tipo === 'select' ? '<select id="pq_' + c.id + '">' + c.opcoes.map(function (o) { return '<option value="' + U.esc(o[0]) + '"' + (o[0] === c.valor ? ' selected' : '') + '>' + U.esc(o[1]) + '</option>'; }).join('') + '</select>'
        : '<input id="pq_' + c.id + '" type="' + (c.tipo || 'text') + '" value="' + U.esc(c.valor || '') + '"' + (c.ph ? ' placeholder="' + U.esc(c.ph) + '"' : '') + '>';
      return '<label>' + U.esc(c.rotulo) + '</label>' + inp;
    }).join('');
    var m = modal(h + '<div class="row" style="margin-top:14px"><button class="s" data-n>Cancelar</button><button class="s p" data-s><b>' + U.esc(okTxt || 'OK') + '</b></button></div>', { titulo: titulo, aoFechar: function (v) { res(v || null); } });
    U.$('[data-n]', m.el).onclick = function () { m.fechar(null); };
    U.$('[data-s]', m.el).onclick = function () { var r = {}; campos.forEach(function (c) { r[c.id] = U.$('#pq_' + c.id, m.el).value; }); m.fechar(r); };
  });
}
function carregando(on, txt) {
  var e = document.getElementById('carreg');
  if (!on) { if (e) e.parentNode.removeChild(e); return; }
  if (!e) { e = document.createElement('div'); e.id = 'carreg'; document.body.appendChild(e); }
  e.innerHTML = '<div><span class="spin"></span><p>' + U.esc(txt || 'Aguarde...') + '</p></div>';
}
function copiar(txt, okMsg) {
  if (NATIVE && FLNative.copiar) { try { if (FLNative.copiar(String(txt))) return toast(okMsg || 'Copiado!'); } catch (e) {} }
  function velho() {
    try {
      var ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta); ta.select(); var ok = document.execCommand && document.execCommand('copy'); document.body.removeChild(ta);
      if (ok) return toast(okMsg || 'Copiado!');
    } catch (e) {}
    var m = modal('<p>Selecione e copie:</p><textarea readonly style="min-height:90px;font-size:13px">' + U.esc(txt) + '</textarea><button class="b" data-fechar>Fechar</button>');
    try { U.$('textarea', m.el).select(); } catch (e) {}
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast(okMsg || 'Copiado!'); }, velho);
    else velho();
  } catch (e) { velho(); }
}
/* Escolher foto/vídeo da galeria (ou câmera nativa como reserva). video=true aceita vídeos também. */
function escolherFoto(camera, multiplo, video) {
  return new Promise(function (res) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = video ? 'image/*,video/mp4,video/quicktime,video/webm,video/*' : 'image/*';
    if (camera) i.setAttribute('capture', 'environment');
    if (multiplo && !camera) i.multiple = true;
    i.style.display = 'none'; document.body.appendChild(i);
    i.onchange = function () {
      var fs = Array.prototype.slice.call(i.files || []).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name) || (video && (/^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name))); });
      if (i.files && i.files.length && !fs.length) toast(video ? 'Escolha uma foto ou vídeo.' : 'Escolha uma imagem (foto).');
      document.body.removeChild(i); res(fs);
    };
    i.click();
  });
}
/* Botão Voltar do Android: fecha modal, depois volta tela */
window.voltar = function () {
  if (document.getElementById('carreg')) return true;
  if (MODAIS.length) { var t = MODAIS[MODAIS.length - 1]; if (t.voltar) t.voltar(); else t.fechar(); return true; }   /* 1.8: a live pergunta antes de encerrar */
  if (window.voltarTela) return window.voltarTela();
  return false;
};
