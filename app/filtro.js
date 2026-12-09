/* FireLove — filtro de números (ESPELHO EXATO de public.fl_tem_numero / fl_num_conta no banco, sql/05_seguranca_plataforma.sql).
   Regra (1.4.1): NENHUM número em chat, posts, comentários, bio, apelido, lives.
   1) Qualquer dígito bloqueia: 0-9 (também 9@2@9, 9.2.9, 9 2 9, 9-a-2), largura total ０-９, ①②, ❶, 𝟗 (matemáticos),
      sobrescritos/subscritos ²³¹⁴₉, keycap 9️⃣ e 🔟, romanos unicode Ⅻ, árabe/devanágari etc.
   2) Texto normalizado: minúsculas, sem acento, tudo que não é letra vira separador.
   3) Números por extenso: bloqueia SEQUÊNCIA de 2+ palavras-número ("nove dois", "dez e meia", "nove e dois"),
      ou 3+ palavras "fortes" na mesma mensagem. Palavras fracas (um, uma, meia, cem, mil) SOZINHAS passam
      ("um beijo", "comprei uma meia", "mil beijos"); par de fracas só bloqueia com um/meia ("um um", "meia um", "um meia").
   4) Letras soltas (n.o.v.e, n o v e, n-o-v-e): 3+ letras seguidas são juntadas; se contiver palavra-número forte, bloqueia.
   5) Palavras quebradas ("no ve do is", "se te oi to"): pedaços curtos (até 3 letras) seguidos são juntados; bloqueia se
      formarem 2+ palavras-número ("se te" sozinho = 1 palavra, passa). Palavras coladas ("novedois") também bloqueiam.
   6) Mensagens seguidas (chat): as do mesmo casal para o mesmo casal nos últimos 2 min + a nova somando 3+
      dígitos/palavras-número fortes (ou mensagens só com números) bloqueiam a nova (número picado em várias mensagens).
   "o"→"0" (leet) não precisa de regra: qualquer dígito já bloqueia. */
(function (root) {
  var FORTE = ['zero', 'dois', 'duas', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'catorze', 'quinze', 'dezesseis', 'dezasseis', 'dezessete', 'dezoito', 'dezenove', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  var FRACO = ['um', 'uma', 'meia', 'cem', 'mil'];
  var PAR_FRACO = ['um', 'meia'];
  var PALAVRAS = 'quatrocentos|seiscentos|setecentos|oitocentos|novecentos|quinhentos|trezentos|dezasseis|dezesseis|dezessete|cinquenta|duzentos|quarenta|catorze|quatorze|dezenove|noventa|sessenta|setenta|oitenta|dezoito|quatro|cinco|trinta|eleven|twelve|cento|treze|quinze|vinte|three|seven|eight|zero|dois|duas|tres|seis|meia|sete|oito|nove|onze|doze|four|five|nine|uma|dez|cem|mil|one|two|six|ten|um|e';
  var RX_ALL = new RegExp('^(' + PALAVRAS + ')+$');
  var RX_PAL = new RegExp('(' + PALAVRAS + ')', 'g');
  var RX_FORTE = /(zero|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quinze|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|one|two|three|four|five|six|seven|eight|nine)/;
  var RX_DIG, RX_DIG_G;
  try { RX_DIG_G = new RegExp('[\\p{N}\\u20E3\\u{1F51F}\\u{1F100}-\\u{1F10C}\\u3007]', 'gu'); }
  catch (e) { RX_DIG_G = /[0-9\uFF10-\uFF19\u00B2\u00B3\u00B9\u2070\u2074-\u2079\u2080-\u2089\u2460-\u249B\u24EA-\u24FF\u2776-\u2793\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u20E3\u3007]|\uD835[\uDFCE-\uDFFF]|\uD83D\uDD1F/g; }
  RX_DIG = new RegExp(RX_DIG_G.source, RX_DIG_G.flags.replace('g', ''));
  function semAcento(s) { return String(s).normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function nPal(s) { var m = s.match(RX_PAL) || []; return m.filter(function (x) { return x !== 'e'; }).length; }
  function tokens(t) { return semAcento(t).toLowerCase().replace(/[^a-z]+/g, ' ').split(' ').filter(Boolean); }
  /* junta 3+ letras soltas seguidas em '#run' */
  function juntar(toks) {
    var merged = [], run = '';
    function fecha() { if (run.length >= 3) merged.push('#' + run); else for (var i = 0; i < run.length; i++) merged.push(run[i]); run = ''; }
    toks.forEach(function (k) { if (k.length === 1) run += k; else { fecha(); merged.push(k); } });
    fecha();
    return merged;
  }
  /* pedaços curtos (<=3 letras) seguidos que juntos formam 2+ palavras-número ("no ve do is") */
  function quebradas(toks) {
    var run = [], achou = false;
    function fecha() {
      if (run.length >= 2) { var j = run.join(''); if (RX_ALL.test(j) && RX_FORTE.test(j) && nPal(j) >= 2) achou = true; }
      run = [];
    }
    toks.forEach(function (k) { if (k.length <= 3) run.push(k); else fecha(); });
    fecha();
    return achou;
  }
  function temNumero(t) {
    if (!t) return false;
    t = String(t);
    if (RX_DIG.test(t)) return true;
    var toks = tokens(t);
    if (quebradas(toks)) return true;
    var merged = juntar(toks);
    var forte = 0, seq = 0, seqForte = false, ant = '';
    for (var i = 0; i < merged.length; i++) {
      var k = merged[i];
      if (k[0] === '#') { if (RX_FORTE.test(k.slice(1))) return true; seq = 0; seqForte = false; ant = ''; continue; }
      if (k === 'e' && seq > 0) continue;
      if (FORTE.indexOf(k) >= 0) { forte++; seq++; seqForte = true; }
      else if (FRACO.indexOf(k) >= 0) {
        if (seq > 0 && PAR_FRACO.indexOf(k) >= 0 && PAR_FRACO.indexOf(ant) >= 0) return true;   /* um um / meia um / um meia */
        seq++;
      }
      else if (k.length >= 6 && RX_ALL.test(k) && RX_FORTE.test(k)) return true;
      else { seq = 0; seqForte = false; }
      ant = k;
      if ((seq >= 2 && seqForte) || seq >= 3) return true;
      if (forte >= 3) return true;
    }
    return false;
  }
  /* quanto "número" há numa mensagem (para o número picado em várias mensagens) */
  function contaNumero(t) {
    if (!t) return 0;
    t = String(t);
    var d = (t.match(RX_DIG_G) || []).length;
    var toks = tokens(t), merged = juntar(toks), n = 0, so = merged.length > 0;
    merged.forEach(function (k) {
      if (k[0] === '#') { var c = nPal(k.slice(1)); if (c && RX_FORTE.test(k.slice(1))) n += c; else so = false; return; }
      if (FORTE.indexOf(k) >= 0) n++;
      else if (FRACO.indexOf(k) >= 0 || k === 'e') { /* fraca: só conta se a mensagem for só números */ }
      else if (k.length >= 4 && RX_ALL.test(k) && RX_FORTE.test(k)) n += nPal(k);
      else if (toks.length > 0) so = false;
    });
    if (so) n += merged.filter(function (k) { return FRACO.indexOf(k) >= 0; }).length;
    return d + n;
  }
  /* recentes: textos do mesmo casal, na mesma conversa, nos últimos 2 min */
  function picado(recentes, novo) {
    var n = contaNumero(novo); if (!n) return false;
    (recentes || []).forEach(function (r) { n += contaNumero(r); });
    return n >= 3;
  }
  var Filtro = { temNumero: temNumero, contaNumero: contaNumero, picado: picado, JANELA_MS: 120000, MSG: 'Não é permitido enviar números no FireLove.' };
  root.Filtro = Filtro;
  if (typeof module !== 'undefined' && module.exports) module.exports = Filtro;
})(typeof window !== 'undefined' ? window : globalThis);
/* ===== 1.7.6: MÁSCARA (sempre ligada, independe do ADM): todo número vira "*" na hora =====
   ESPELHO EXATO de public.fl_mascarar (sql/12_v176.sql). Regra:
   a) keycap de dígito (dígito + FE0F opcional + U+20E3, ex. 1️⃣) -> um "*" (*️⃣ também vira "*": no teclado digitado aos pedaços o dígito já virou "*"; #️⃣ fica); cada caractere numérico Unicode
      (Nd+Nl+No: 0-9, ０-９, ¹²³⁰-⁹ ₀-₉, ①..⑳ ❶ ⓪, 𝟗, Ⅻ, árabe etc. + 🔟; classe gerada por tools/numclass.py) -> "*".
      UM dígito sozinho também ("tenho 2 filhos" -> "tenho * filhos"): sem exceção de tamanho.
   b) palavras-número: tokens de letras latinas; pedaços seguidos (até 6) que juntos formam só palavras-número contam
      ("no ve" = nove, "novedois" = 2). Sequência = blocos de palavras-número e/ou "*" (separados por qualquer coisa,
      "e" no meio vale); soma >= 3 -> as letras da sequência viram "*" ("nove dois três", "um 9 8"). "um beijo",
      "duas vezes", "vinte e nove" (2) ficam.
   c) leet: token de até 3 letras só de O/o/l/I ENTRE dois blocos de "*" numa sequência com 3+ "*" -> "*" ("*O*l**").
   O comprimento em unidades UTF-16 só muda em (a) com caracteres astrais/keycap; (b) e (c) preservam. */
(function (root) {
  var NUMC = '\\u{30}-\\u{39}\\u{B2}-\\u{B3}\\u{B9}\\u{BC}-\\u{BE}\\u{660}-\\u{669}\\u{6F0}-\\u{6F9}\\u{7C0}-\\u{7C9}\\u{966}-\\u{96F}\\u{9E6}-\\u{9EF}\\u{9F4}-\\u{9F9}\\u{A66}-\\u{A6F}\\u{AE6}-\\u{AEF}\\u{B66}-\\u{B6F}\\u{B72}-\\u{B77}\\u{BE6}-\\u{BF2}\\u{C66}-\\u{C6F}\\u{C78}-\\u{C7E}\\u{CE6}-\\u{CEF}\\u{D58}-\\u{D5E}\\u{D66}-\\u{D78}\\u{DE6}-\\u{DEF}\\u{E50}-\\u{E59}\\u{ED0}-\\u{ED9}\\u{F20}-\\u{F33}\\u{1040}-\\u{1049}\\u{1090}-\\u{1099}\\u{1369}-\\u{137C}\\u{16EE}-\\u{16F0}\\u{17E0}-\\u{17E9}\\u{17F0}-\\u{17F9}\\u{1810}-\\u{1819}\\u{1946}-\\u{194F}\\u{19D0}-\\u{19DA}\\u{1A80}-\\u{1A89}\\u{1A90}-\\u{1A99}\\u{1B50}-\\u{1B59}\\u{1BB0}-\\u{1BB9}\\u{1C40}-\\u{1C49}\\u{1C50}-\\u{1C59}\\u{2070}\\u{2074}-\\u{2079}\\u{2080}-\\u{2089}\\u{2150}-\\u{2182}\\u{2185}-\\u{2189}\\u{2460}-\\u{249B}\\u{24EA}-\\u{24FF}\\u{2776}-\\u{2793}\\u{2CFD}\\u{3007}\\u{3021}-\\u{3029}\\u{3038}-\\u{303A}\\u{3192}-\\u{3195}\\u{3220}-\\u{3229}\\u{3248}-\\u{324F}\\u{3251}-\\u{325F}\\u{3280}-\\u{3289}\\u{32B1}-\\u{32BF}\\u{A620}-\\u{A629}\\u{A6E6}-\\u{A6EF}\\u{A830}-\\u{A835}\\u{A8D0}-\\u{A8D9}\\u{A900}-\\u{A909}\\u{A9D0}-\\u{A9D9}\\u{A9F0}-\\u{A9F9}\\u{AA50}-\\u{AA59}\\u{ABF0}-\\u{ABF9}\\u{FF10}-\\u{FF19}\\u{10107}-\\u{10133}\\u{10140}-\\u{10178}\\u{1018A}-\\u{1018B}\\u{102E1}-\\u{102FB}\\u{10320}-\\u{10323}\\u{10341}\\u{1034A}\\u{103D1}-\\u{103D5}\\u{104A0}-\\u{104A9}\\u{10858}-\\u{1085F}\\u{10879}-\\u{1087F}\\u{108A7}-\\u{108AF}\\u{108FB}-\\u{108FF}\\u{10916}-\\u{1091B}\\u{109BC}-\\u{109BD}\\u{109C0}-\\u{109CF}\\u{109D2}-\\u{109FF}\\u{10A40}-\\u{10A48}\\u{10A7D}-\\u{10A7E}\\u{10A9D}-\\u{10A9F}\\u{10AEB}-\\u{10AEF}\\u{10B58}-\\u{10B5F}\\u{10B78}-\\u{10B7F}\\u{10BA9}-\\u{10BAF}\\u{10CFA}-\\u{10CFF}\\u{10D30}-\\u{10D39}\\u{10E60}-\\u{10E7E}\\u{10F1D}-\\u{10F26}\\u{10F51}-\\u{10F54}\\u{10FC5}-\\u{10FCB}\\u{11052}-\\u{1106F}\\u{110F0}-\\u{110F9}\\u{11136}-\\u{1113F}\\u{111D0}-\\u{111D9}\\u{111E1}-\\u{111F4}\\u{112F0}-\\u{112F9}\\u{11450}-\\u{11459}\\u{114D0}-\\u{114D9}\\u{11650}-\\u{11659}\\u{116C0}-\\u{116C9}\\u{11730}-\\u{1173B}\\u{118E0}-\\u{118F2}\\u{11950}-\\u{11959}\\u{11C50}-\\u{11C6C}\\u{11D50}-\\u{11D59}\\u{11DA0}-\\u{11DA9}\\u{11F50}-\\u{11F59}\\u{11FC0}-\\u{11FD4}\\u{12400}-\\u{1246E}\\u{16A60}-\\u{16A69}\\u{16AC0}-\\u{16AC9}\\u{16B50}-\\u{16B59}\\u{16B5B}-\\u{16B61}\\u{16E80}-\\u{16E96}\\u{1D2C0}-\\u{1D2D3}\\u{1D2E0}-\\u{1D2F3}\\u{1D360}-\\u{1D378}\\u{1D7CE}-\\u{1D7FF}\\u{1E140}-\\u{1E149}\\u{1E2F0}-\\u{1E2F9}\\u{1E4F0}-\\u{1E4F9}\\u{1E8C7}-\\u{1E8CF}\\u{1E950}-\\u{1E959}\\u{1EC71}-\\u{1ECAB}\\u{1ECAD}-\\u{1ECAF}\\u{1ECB1}-\\u{1ECB4}\\u{1ED01}-\\u{1ED2D}\\u{1ED2F}-\\u{1ED3D}\\u{1F100}-\\u{1F10C}\\u{1F51F}\\u{1FBF0}-\\u{1FBF9}';
  var RX_KEY, RX_NUM;
  try { RX_KEY = new RegExp('[' + NUMC + '*]\\uFE0F?\\u20E3', 'gu'); RX_NUM = new RegExp('[' + NUMC + ']', 'gu'); }
  catch (e) { RX_KEY = /[0-9*]\uFE0F?\u20E3/g; RX_NUM = /[0-9\uFF10-\uFF19\u00B2\u00B3\u00B9\u2070-\u2079\u2080-\u2089\u2150-\u218B\u2460-\u24FF\u2776-\u2793\u3007]|\uD835[\uDFCE-\uDFFF]|\uD83D\uDD1F/g; }
  var LET = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F\u0300-\u036F\uFF21-\uFF3A\uFF41-\uFF5A]/;
  var DE = 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇáàâãäéèêëíìîïóòôõöúùûüçÑñ', PARA = 'aaaaaeeeeiiiiooooouuuucaaaaaeeeeiiiiooooouuuucnn';
  function norm(t) {
    var o = '';
    for (var i = 0; i < t.length; i++) {
      var c = t[i], k = DE.indexOf(c), n = c.charCodeAt(0);
      if (k >= 0) c = PARA[k];
      else if (n >= 0xFF21 && n <= 0xFF3A) c = String.fromCharCode(n - 0xFF21 + 97);
      else if (n >= 0xFF41 && n <= 0xFF5A) c = String.fromCharCode(n - 0xFF41 + 97);
      else if (n >= 0x300 && n <= 0x36F) c = '';
      o += c;
    }
    return o.toLowerCase();
  }
  var PAL = 'quatrocentos|seiscentos|setecentos|oitocentos|novecentos|quinhentos|trezentos|dezasseis|dezesseis|dezessete|cinquenta|duzentos|quarenta|catorze|quatorze|dezenove|noventa|sessenta|setenta|oitenta|dezoito|quatro|cinco|trinta|eleven|twelve|cento|treze|quinze|vinte|three|seven|eight|zero|dois|duas|tres|seis|meia|sete|oito|nove|onze|doze|four|five|nine|uma|dez|cem|mil|one|two|six|ten|um|e';
  var RX_TODO = new RegExp('^(' + PAL + ')+$'), RX_UMA = new RegExp('(' + PAL + ')', 'g');
  function nPal(s) { var m = s.match(RX_UMA) || [], n = 0; for (var i = 0; i < m.length; i++) if (m[i] !== 'e') n++; return n; }
  function tokens(s) {   /* [{t:'L'|'S', a:início, b:fim(excl), n:norm}] */
    var out = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (c === '*') { var a = i; while (i < s.length && s[i] === '*') i++; out.push({ t: 'S', a: a, b: i }); }
      else if (LET.test(c)) { var b0 = i; while (i < s.length && LET.test(s[i])) i++; out.push({ t: 'L', a: b0, b: i, n: norm(s.slice(b0, i)) }); }
      else i++;
    }
    return out;
  }
  function estrela(arr, a, b) { for (var i = a; i < b; i++) arr[i] = '*'; }
  function mascarar(t) {
    if (t == null) return t;
    var s = String(t).replace(RX_KEY, '*').replace(RX_NUM, '*');
    var tk = tokens(s), arr = s.split(''), blocos = [], i = 0, j, k;
    /* blocos: S (count = nº de *), W (palavras-número, count), E ("e"), X (outra palavra) */
    while (i < tk.length) {
      if (tk[i].t === 'S') { blocos.push({ k: 'S', c: tk[i].b - tk[i].a, i0: i, i1: i }); i++; continue; }
      var achou = -1, cnt = 0;
      for (j = Math.min(i + 5, tk.length - 1); j >= i; j--) {
        var ok = true, cc = '';
        for (k = i; k <= j; k++) { if (tk[k].t !== 'L') { ok = false; break; } cc += tk[k].n; }
        if (!ok) continue;
        if (RX_TODO.test(cc)) { var np = nPal(cc); if (np > 0) { achou = j; cnt = np; break; } }
      }
      if (achou >= 0) { blocos.push({ k: 'W', c: cnt, i0: i, i1: achou }); i = achou + 1; }
      else { blocos.push({ k: tk[i].n === 'e' ? 'E' : 'X', c: 0, i0: i, i1: i }); i++; }
    }
    var seq = [];
    function fecha() {
      while (seq.length && seq[seq.length - 1].k === 'E') seq.pop();
      var soma = 0, temW = false;
      seq.forEach(function (b) { soma += b.c; if (b.k === 'W') temW = true; });
      if (soma >= 3 && temW) seq.forEach(function (b) { if (b.k !== 'S') for (var q = b.i0; q <= b.i1; q++) estrela(arr, tk[q].a, tk[q].b); });
      seq = [];
    }
    blocos.forEach(function (b) {
      if (b.k === 'X') fecha();
      else if (b.k === 'E') { if (seq.length) seq.push(b); }
      else seq.push(b);
    });
    fecha();
    s = arr.join('');
    /* leet O/o/l/I entre blocos de "*" */
    tk = tokens(s);
    function leet(x) { return x.t === 'L' && x.b - x.a <= 3 && /^[OolI]+$/.test(s.slice(x.a, x.b)); }
    i = 0;
    while (i < tk.length) {
      if (tk[i].t !== 'S') { i++; continue; }
      j = i; var est = tk[i].b - tk[i].a;
      while (j + 2 < tk.length && leet(tk[j + 1]) && tk[j + 2].t === 'S') { j += 2; est += tk[j].b - tk[j].a; }
      if (j > i && est >= 3) for (k = i + 1; k < j; k += 2) estrela(arr, tk[k].a, tk[k].b);
      i = j + 1;
    }
    return arr.join('');
  }
  root.Filtro.mascarar = mascarar;
  root.Filtro.MSG_MASCARA = 'Números não são permitidos no FireLove.';
  /* campo que PRECISA de número: type email/password/number/tel/date..., inputmode numeric/decimal/tel, data-num, readonly */
  function campoLivre(el) {
    if (!el || el.readOnly || el.disabled || el.hasAttribute('data-num')) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    var ty = (el.getAttribute('type') || 'text').toLowerCase(), im = (el.getAttribute('inputmode') || '').toLowerCase();
    if (ty !== 'text' && ty !== 'search') return false;
    if (im === 'numeric' || im === 'decimal' || im === 'tel' || im === 'email') return false;
    return true;
  }
  var ultAviso = 0;
  function aplicar(el, ev) {
    if (!campoLivre(el)) return;
    if (ev && ev.isComposing) return;   /* teclados com composição (CJK): aplica no compositionend */
    var v = el.value, m = mascarar(v);
    if (m === v) return;
    var foco = document.activeElement === el, p = null;
    try { p = el.selectionEnd; } catch (e) {}
    var np = (p == null) ? m.length : mascarar(v.slice(0, p)).length;
    /* (b)/(c) olham o contexto: o prefixo mascarado pode ter outro tamanho só por (a); garante dentro do texto */
    if (np > m.length) np = m.length;
    el.value = m;
    if (foco) try { el.setSelectionRange(np, np); } catch (e) {}
    if (Date.now() - ultAviso > 15000) {
      ultAviso = Date.now();
      try { var av = root.flAvisoNumero || (typeof toast === 'function' ? toast : null); if (av) av(root.Filtro.MSG_MASCARA); } catch (e) {}
    }
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}   /* contadores etc. veem o texto já mascarado */
  }
  var ligado = false;
  /* liga no documento inteiro (só o app do casal chama; o painel do ADM não, por causa de preços/configs) */
  root.Filtro.protegerCampos = function (doc) {
    if (ligado) return; ligado = true; doc = doc || document;
    var ocupado = false;
    function h(ev) { if (ocupado) return; ocupado = true; try { aplicar(ev.target, ev); } finally { ocupado = false; } }
    doc.addEventListener('input', h, true);
    doc.addEventListener('compositionend', h, true);
    doc.addEventListener('change', h, true);
    doc.addEventListener('focusin', h, true);
    doc.addEventListener('blur', h, true);
  };
  root.Filtro.campoLivre = campoLivre;
})(typeof window !== 'undefined' ? window : globalThis);
