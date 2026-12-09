/* FireLove 1.7.3 — CORTE RÁPIDO de vídeo (sem recodificar): fica só com os primeiros N segundos de um MP4/MOV
   (câmera do iPhone/Android). Lê só o índice (moov), reescreve as tabelas de amostras (stts/ctts/stsz/stsc/stco/
   stss/sdtp/sbgp/stps/elst) e monta o arquivo novo como Blob de PEDAÇOS do original (Blob.slice): nada é copiado
   para a memória, leva milissegundos mesmo com arquivo grande. O corte final é na última amostra que começa antes
   de N s (o início continua no quadro-chave 0, então não precisa de quadro-chave no fim).
   Não trata: MP4 fragmentado (moof), WebM, tabelas raras (subs/saiz/saio/padb/stdp/stz2) -> rejeita e o app usa o
   plano B (MediaRecorder em tempo real) ou a mensagem antiga. Também respeita um limite de bytes (50 MB do bucket):
   se os N s não couberem, corta mais cedo (retorna dur menor). Código próprio, sem biblioteca. */
var Corte = (function () {
  'use strict';
  var C = {};
  var CONT = { moov: 1, trak: 1, mdia: 1, minf: 1, stbl: 1, edts: 1 };

  function u32(d, o) { return d.getUint32(o); }
  function u64(d, o) { return d.getUint32(o) * 4294967296 + d.getUint32(o + 4); }
  function erro(m) { var e = new Error(m); e.corte = true; return e; }

  function ler(blob, a, b) {
    var s = blob.slice(a, b);
    if (s.arrayBuffer) return s.arrayBuffer();
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsArrayBuffer(s); });
  }

  /* caixas do nível de cima: [{type, off, size, hdr}] */
  function topo(blob) {
    var lista = [], off = 0, N = blob.size, passos = 0;
    function prox() {
      if (off >= N) return Promise.resolve(lista);
      if (++passos > 400) return Promise.reject(erro('muitas caixas'));
      return ler(blob, off, Math.min(N, off + 16)).then(function (ab) {
        if (ab.byteLength < 8) return lista;
        var d = new DataView(ab), size = u32(d, 0), type = String.fromCharCode(d.getUint8(4), d.getUint8(5), d.getUint8(6), d.getUint8(7)), hdr = 8;
        if (size === 1) { if (ab.byteLength < 16) throw erro('caixa truncada'); size = u64(d, 8); hdr = 16; }
        else if (size === 0) size = N - off;
        if (size < hdr) throw erro('caixa inválida ' + type);
        lista.push({ type: type, off: off, size: size, hdr: hdr });
        off += size; return prox();
      });
    }
    return prox();
  }

  /* árvore de caixas (só desce nos contêineres) */
  function parse(u8, a, b) {
    var out = [], d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), o = a;
    while (o + 8 <= b) {
      var size = u32(d, o), type = String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]), hdr = 8;
      if (size === 1) { size = u64(d, o + 8); hdr = 16; } else if (size === 0) size = b - o;
      if (size < hdr || o + size > b) throw erro('moov inválido (' + type + ')');
      var bx = { type: type };
      if (CONT[type]) bx.kids = parse(u8, o + hdr, o + size); else bx.data = u8.subarray(o + hdr, o + size);
      out.push(bx); o += size;
    }
    return out;
  }
  function tamanho(bx) { return 8 + (bx.kids ? bx.kids.reduce(function (s, k) { return s + tamanho(k); }, 0) : bx.data.length); }
  function escrever(bx, u8, o) {
    var n = tamanho(bx), d = new DataView(u8.buffer, u8.byteOffset);
    if (n > 0xFFFFFFFF) throw erro('caixa grande demais');
    d.setUint32(o, n); for (var i = 0; i < 4; i++) u8[o + 4 + i] = bx.type.charCodeAt(i);
    var p = o + 8;
    if (bx.kids) bx.kids.forEach(function (k) { p = escrever(k, u8, p); }); else { u8.set(bx.data, p); p += bx.data.length; }
    return p;
  }
  function filho(bx, t) { for (var i = 0; i < (bx.kids || []).length; i++) if (bx.kids[i].type === t) return bx.kids[i]; return null; }
  function filhos(bx, t) { return (bx.kids || []).filter(function (k) { return k.type === t; }); }
  function dv(data) { return new DataView(data.buffer, data.byteOffset, data.byteLength); }
  function novo(n) { var u = new Uint8Array(n); return { u: u, d: new DataView(u.buffer) }; }

  /* ---- leitura das tabelas ---- */
  function lerStts(data) { var d = dv(data), n = u32(d, 4), r = []; for (var i = 0; i < n; i++) r.push([u32(d, 8 + i * 8), u32(d, 12 + i * 8)]); return r; }
  function lerStsc(data) { var d = dv(data), n = u32(d, 4), r = []; for (var i = 0; i < n; i++) r.push([u32(d, 8 + i * 12), u32(d, 12 + i * 12), u32(d, 16 + i * 12)]); return r; }
  function lerCo(data, big) { var d = dv(data), n = u32(d, 4), r = new Array(n); for (var i = 0; i < n; i++) r[i] = big ? u64(d, 8 + i * 8) : u32(d, 8 + i * 4); return r; }
  function lerStsz(data) { var d = dv(data), uni = u32(d, 4), n = u32(d, 8); return { uni: uni, n: n, tam: function (i) { return uni || u32(d, 12 + i * 4); } }; }
  function lerLista32(data) { var d = dv(data), n = u32(d, 4), r = []; for (var i = 0; i < n; i++) r.push(u32(d, 8 + i * 4)); return r; }
  function versao(data) { return data[0]; }

  /* mdhd / mvhd / tkhd: timescale e duração */
  function tsDur(data, tk) {   /* tk: tkhd (sem timescale) */
    var d = dv(data), v = data[0];
    if (tk) return { dur: v === 1 ? u64(d, 28) : u32(d, 20), pos: v === 1 ? 28 : 20, big: v === 1 };
    return { ts: v === 1 ? u32(d, 20) : u32(d, 12), dur: v === 1 ? u64(d, 24) : u32(d, 16), pos: v === 1 ? 24 : 16, big: v === 1 };
  }
  function gravaDur(data, info, val) {
    var c = new Uint8Array(data), d = dv(c);
    if (info.big) { d.setUint32(info.pos, Math.floor(val / 4294967296)); d.setUint32(info.pos + 4, val >>> 0); } else d.setUint32(info.pos, Math.min(val, 0xFFFFFFFF) >>> 0);
    return c;
  }
  function lerElst(data) {
    var d = dv(data), v = data[0], n = u32(d, 4), r = [], o = 8;
    for (var i = 0; i < n; i++) {
      if (v === 1) { r.push({ dur: u64(d, o), mt: d.getInt32(o + 8) * 4294967296 + d.getUint32(o + 12), rate: u32(d, o + 16) }); o += 20; }
      else { r.push({ dur: u32(d, o), mt: d.getInt32(o + 4), rate: u32(d, o + 8) }); o += 12; }
    }
    return { v: v, e: r };
  }
  function gravaElst(el) {
    var v = el.v, n = novo(8 + el.e.length * (v === 1 ? 20 : 12)), o = 8; n.u[0] = v; n.d.setUint32(4, el.e.length);
    el.e.forEach(function (x) {
      if (v === 1) { n.d.setUint32(o, Math.floor(x.dur / 4294967296)); n.d.setUint32(o + 4, x.dur >>> 0); var mt = x.mt < 0 ? -1 : x.mt; n.d.setInt32(o + 8, mt < 0 ? -1 : Math.floor(mt / 4294967296)); n.d.setUint32(o + 12, mt < 0 ? 0xFFFFFFFF : mt >>> 0); n.d.setUint32(o + 16, x.rate); o += 20; }
      else { n.d.setUint32(o, x.dur >>> 0); n.d.setInt32(o + 4, x.mt); n.d.setUint32(o + 8, x.rate); o += 12; }
    });
    return n.u;
  }

  /* prepara uma faixa: tudo o que precisa para cortar em qualquer tempo */
  function faixa(trak, mvts) {
    var mdia = filho(trak, 'mdia'), minf = mdia && filho(mdia, 'minf'), stbl = minf && filho(minf, 'stbl');
    if (!stbl) throw erro('faixa sem stbl');
    stbl.kids.forEach(function (k) { if (/^(subs|saiz|saio|padb|stdp|stz2|stsh)$/.test(k.type)) throw erro('tabela não suportada: ' + k.type); });
    var mdhd = filho(mdia, 'mdhd'), md = tsDur(mdhd.data), co = filho(stbl, 'stco'), c64 = filho(stbl, 'co64');
    var stts = lerStts(filho(stbl, 'stts').data), stsz = lerStsz(filho(stbl, 'stsz').data), stsc = lerStsc(filho(stbl, 'stsc').data);
    var offs = lerCo((co || c64).data, !co), edts = filho(trak, 'edts'), elst = edts && filho(edts, 'elst') ? lerElst(filho(edts, 'elst').data) : null;
    /* amostras por chunk e descrição */
    var porChunk = new Array(offs.length), sdi = new Array(offs.length);
    for (var i = 0; i < stsc.length; i++) {
      var ini = stsc[i][0] - 1, fim = i + 1 < stsc.length ? stsc[i + 1][0] - 1 : offs.length;
      for (var c = ini; c < fim && c < offs.length; c++) { porChunk[c] = stsc[i][1]; sdi[c] = stsc[i][2]; }
    }
    for (c = 0; c < offs.length; c++) if (porChunk[c] == null) throw erro('stsc incompleto');
    /* início da mídia e atraso (edição vazia) do edit list */
    var mediaIni = 0, vazio = 0;
    if (elst) { for (i = 0; i < elst.e.length; i++) { if (elst.e[i].mt === -1) vazio += elst.e[i].dur; else { mediaIni = elst.e[i].mt; break; } } }
    return { trak: trak, stbl: stbl, mdhd: mdhd, md: md, ts: md.ts, stts: stts, stsz: stsz, stsc: stsc, offs: offs, big: !co, porChunk: porChunk, sdi: sdi, elst: elst, mediaIni: mediaIni, vazio: vazio, mvts: mvts };
  }

  /* quantas amostras cabem antes de "seg" segundos (tempo de apresentação do filme) e a duração delas */
  function contar(f, seg) {
    var lim = f.mediaIni + Math.round((seg - f.vazio / f.mvts) * f.ts), t = 0, n = 0;
    for (var i = 0; i < f.stts.length; i++) {
      var cnt = f.stts[i][0], dl = f.stts[i][1];
      if (dl === 0) { if (t < lim) n += cnt; continue; }
      var cabe = Math.max(0, Math.min(cnt, Math.ceil((lim - t) / dl)));
      n += cabe; t += cabe * dl;
      if (cabe < cnt) break;
    }
    n = Math.min(n, f.stsz.n);
    var dur = 0, k = n;
    for (i = 0; i < f.stts.length && k > 0; i++) { var q = Math.min(k, f.stts[i][0]); dur += q * f.stts[i][1]; k -= q; }
    return { n: n, dur: dur };
  }
  /* pedaços (chunks) mantidos: [{c, k, off, len}] */
  function pedacos(f, n) {
    var r = [], s = 0;
    for (var c = 0; c < f.offs.length && s < n; c++) {
      var k = Math.min(f.porChunk[c], n - s), len = 0;
      for (var j = 0; j < k; j++) len += f.stsz.tam(s + j);
      r.push({ c: c, k: k, off: f.offs[c], len: len }); s += k;
    }
    return r;
  }

  /* reescreve as tabelas da faixa para n amostras; novos offsets em ped[i].novo */
  function reescrever(f, n, dur, ped, durFilme) {
    var st = f.stbl, x, i, o;
    st.kids = st.kids.map(function (bx) {
      var t = bx.type, d0 = bx.data;
      if (t === 'stts') {
        var e = [], k = n; for (i = 0; i < f.stts.length && k > 0; i++) { var q = Math.min(k, f.stts[i][0]); e.push([q, f.stts[i][1]]); k -= q; }
        x = novo(8 + e.length * 8); x.d.setUint32(4, e.length); e.forEach(function (p, j) { x.d.setUint32(8 + j * 8, p[0]); x.d.setUint32(12 + j * 8, p[1]); });
        return { type: t, data: x.u };
      }
      if (t === 'ctts') {
        var dd = dv(d0), cn = u32(dd, 4), ce = [], kk = n;
        for (i = 0; i < cn && kk > 0; i++) { var qq = Math.min(kk, u32(dd, 8 + i * 8)); ce.push([qq, u32(dd, 12 + i * 8)]); kk -= qq; }
        x = novo(8 + ce.length * 8); x.u.set(d0.subarray(0, 4)); x.d.setUint32(4, ce.length); ce.forEach(function (p, j) { x.d.setUint32(8 + j * 8, p[0]); x.d.setUint32(12 + j * 8, p[1]); });
        return { type: t, data: x.u };
      }
      if (t === 'stsz') {
        if (f.stsz.uni) { x = novo(12); x.u.set(d0.subarray(0, 8)); x.d.setUint32(8, n); return { type: t, data: x.u }; }
        x = novo(12 + n * 4); x.u.set(d0.subarray(0, 8)); x.d.setUint32(8, n); x.u.set(d0.subarray(12, 12 + n * 4), 12);
        return { type: t, data: x.u };
      }
      if (t === 'stsc') {
        var se = []; ped.forEach(function (p, j) { var l = se[se.length - 1]; if (!l || l[1] !== p.k || l[2] !== f.sdi[p.c]) se.push([j + 1, p.k, f.sdi[p.c]]); });
        x = novo(8 + se.length * 12); x.d.setUint32(4, se.length); se.forEach(function (p, j) { x.d.setUint32(8 + j * 12, p[0]); x.d.setUint32(12 + j * 12, p[1]); x.d.setUint32(16 + j * 12, p[2]); });
        return { type: t, data: x.u };
      }
      if (t === 'stco' || t === 'co64') {
        var b = t === 'co64'; x = novo(8 + ped.length * (b ? 8 : 4)); x.d.setUint32(4, ped.length);
        ped.forEach(function (p, j) {
          if (b) { x.d.setUint32(8 + j * 8, Math.floor(p.novo / 4294967296)); x.d.setUint32(12 + j * 8, p.novo >>> 0); }
          else { if (p.novo > 0xFFFFFFFF) throw erro('offset > 4 GB'); x.d.setUint32(8 + j * 4, p.novo); }
        });
        return { type: t, data: x.u };
      }
      if (t === 'stss' || t === 'stps') {
        var l = lerLista32(d0).filter(function (s) { return s <= n; });
        x = novo(8 + l.length * 4); x.u.set(d0.subarray(0, 4)); x.d.setUint32(4, l.length); l.forEach(function (s, j) { x.d.setUint32(8 + j * 4, s); });
        return { type: t, data: x.u };
      }
      if (t === 'sdtp') return { type: t, data: d0.subarray(0, Math.min(d0.length, 4 + n)) };
      if (t === 'sbgp') {
        var dg = dv(d0), v = d0[0], h = v === 1 ? 12 : 8, gn = u32(dg, h), ge = [], gk = n;
        for (i = 0; i < gn && gk > 0; i++) { var gq = Math.min(gk, u32(dg, h + 4 + i * 8)); ge.push([gq, u32(dg, h + 8 + i * 8)]); gk -= gq; }
        x = novo(h + 4 + ge.length * 8); x.u.set(d0.subarray(0, h)); x.d.setUint32(h, ge.length); ge.forEach(function (p, j) { x.d.setUint32(h + 4 + j * 8, p[0]); x.d.setUint32(h + 8 + j * 8, p[1]); });
        return { type: t, data: x.u };
      }
      return bx;
    });
    f.mdhd.data = gravaDur(f.mdhd.data, f.md, dur);
    var tkhd = filho(f.trak, 'tkhd'), td = tsDur(tkhd.data, true), durTk = Math.round(dur / f.ts * f.mvts) + f.vazio;
    if (f.elst) {
      var resto = durFilme, el = { v: f.elst.v, e: [] };
      f.elst.e.forEach(function (e) { if (resto <= 0) return; var dd = Math.min(e.dur || resto, resto); el.e.push({ dur: dd, mt: e.mt, rate: e.rate }); resto -= dd; });
      if (!el.e.length) el.e.push({ dur: 0, mt: f.mediaIni, rate: 65536 });
      var tot = el.e.reduce(function (s, e) { return s + e.dur; }, 0);
      filho(f.trak, 'edts').kids = filho(f.trak, 'edts').kids.map(function (k) { return k.type === 'elst' ? { type: 'elst', data: gravaElst(el) } : k; });
      durTk = tot;
    } else durTk = Math.min(durTk, durFilme);
    tkhd.data = gravaDur(tkhd.data, td, durTk);
    return durTk;
  }

  /* corta "blob" (MP4/MOV) nos primeiros maxS segundos; maxBytes opcional. -> {blob, dur, cortou, bytes, ms} */
  C.cortar = function (blob, maxS, maxBytes) {
    var t0 = Date.now();
    return topo(blob).then(function (cx) {
      var moovB = cx.filter(function (b) { return b.type === 'moov'; })[0], ftyp = cx.filter(function (b) { return b.type === 'ftyp'; })[0];
      if (!moovB) throw erro('sem moov (não é MP4/MOV)');
      if (cx.some(function (b) { return b.type === 'moof'; })) throw erro('MP4 fragmentado');
      if (moovB.size > 64 * 1024 * 1024) throw erro('moov enorme');
      return Promise.all([ler(blob, moovB.off, moovB.off + moovB.size), ftyp ? ler(blob, ftyp.off, ftyp.off + ftyp.size) : null]).then(function (r) {
        var mu8 = new Uint8Array(r[0]), moov = parse(mu8, 0, mu8.length)[0];
        if (!moov || moov.type !== 'moov') throw erro('moov ilegível');
        var mvhd = filho(moov, 'mvhd'), mv = tsDur(mvhd.data);
        if (filho(moov, 'mvex')) throw erro('MP4 fragmentado (mvex)');
        var traks = filhos(moov, 'trak'); if (!traks.length) throw erro('sem faixas');
        var fs = traks.map(function (t) { return faixa(t, mv.ts); });
        var durOrig = mv.dur / mv.ts;
        /* acha o tempo: maxS ou menos, para caber em maxBytes */
        var plano = function (seg) {
          var tot = 0, pl = fs.map(function (f) { var c = contar(f, seg), p = pedacos(f, c.n); p.forEach(function (x) { tot += x.len; }); return { n: c.n, dur: c.dur, ped: p }; });
          return { seg: seg, pl: pl, bytes: tot };
        };
        var seg = Math.min(maxS, durOrig), P = plano(seg), i = 0;
        while (maxBytes && P.bytes > maxBytes - 2 * 1024 * 1024 && i++ < 8) { seg = Math.max(1, seg * (maxBytes - 2.5 * 1024 * 1024) / P.bytes); P = plano(seg); }
        if (maxBytes && P.bytes > maxBytes - 2 * 1024 * 1024) throw erro('não coube no limite de tamanho');
        if (!P.pl.some(function (p) { return p.n > 0; })) throw erro('nada para manter');
        /* ordem no arquivo novo = ordem original (mantém o entrelaçamento áudio/vídeo) */
        var todos = []; P.pl.forEach(function (p) { p.ped.forEach(function (x) { todos.push(x); }); });
        todos.sort(function (a, b) { return a.off - b.off; });
        var durFilme = Math.round(seg * mv.ts), maxTk = 0;
        /* 1ª passada só para saber o tamanho do moov (os offsets não mudam o tamanho) */
        todos.forEach(function (x) { x.novo = 0; });
        fs.forEach(function (f, j) { maxTk = Math.max(maxTk, reescrever(f, P.pl[j].n, P.pl[j].dur, P.pl[j].ped, durFilme)); });
        mvhd.data = gravaDur(mvhd.data, mv, Math.min(maxTk, durFilme) || durFilme);
        var ftypU = r[1] ? new Uint8Array(r[1]) : null, base = (ftypU ? ftypU.length : 0) + tamanho(moov), big = P.bytes + 8 > 0xFFFFFFFF;
        var pos = base + (big ? 16 : 8);
        todos.forEach(function (x) { x.novo = pos; pos += x.len; });
        /* 2ª passada: só troca os offsets (stco/co64) */
        fs.forEach(function (f, j) {
          var ped = P.pl[j].ped;
          f.stbl.kids = f.stbl.kids.map(function (bx) {
            if (bx.type !== 'stco' && bx.type !== 'co64') return bx;
            var b = bx.type === 'co64', x = novo(8 + ped.length * (b ? 8 : 4)); x.d.setUint32(4, ped.length);
            ped.forEach(function (p, k) { if (b) { x.d.setUint32(8 + k * 8, Math.floor(p.novo / 4294967296)); x.d.setUint32(12 + k * 8, p.novo >>> 0); } else { if (p.novo > 0xFFFFFFFF) throw erro('offset > 4 GB'); x.d.setUint32(8 + k * 4, p.novo); } });
            return { type: bx.type, data: x.u };
          });
        });
        var mo = new Uint8Array(tamanho(moov)); escrever(moov, mo, 0);
        var mh = novo(big ? 16 : 8); if (big) { mh.d.setUint32(0, 1); mh.d.setUint32(8, Math.floor((P.bytes + 16) / 4294967296)); mh.d.setUint32(12, (P.bytes + 16) >>> 0); } else mh.d.setUint32(0, P.bytes + 8);
        mh.u.set([109, 100, 97, 116], 4);
        var partes = [ftypU, mo, mh.u].filter(Boolean), ini = -1, fim = -1;
        todos.forEach(function (x) {   /* junta pedaços vizinhos num slice só */
          if (x.off === fim) { fim += x.len; return; }
          if (ini >= 0) partes.push(blob.slice(ini, fim));
          ini = x.off; fim = x.off + x.len;
        });
        if (ini >= 0) partes.push(blob.slice(ini, fim));
        var out = new Blob(partes, { type: blob.type || 'video/mp4' });
        return { blob: out, dur: seg, durOrig: durOrig, cortou: seg < durOrig - 0.01, bytes: out.size, ms: Date.now() - t0 };
      });
    });
  };
  return C;
})();
