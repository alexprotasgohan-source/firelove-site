/* PIX "copia e cola" estático (BR Code / EMV MPM do Banco Central) com CRC16-CCITT (0x1021, início 0xFFFF). */
(function (root) {
  var Pix = {};
  function sa(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function tlv(id, v) { v = String(v); return id + (v.length < 10 ? '0' : '') + v.length + v; }
  Pix.crc16 = function (str) {
    var crc = 0xFFFF;
    for (var i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return ('0000' + crc.toString(16).toUpperCase()).slice(-4);
  };
  Pix.TIPOS = { cpf: 'CPF/CNPJ', celular: 'Celular', email: 'E-mail', aleatoria: 'Chave aleatória' };
  /* Normaliza a chave como o Banco Central espera. Lança Error com mensagem amigável se inválida. */
  Pix.chave = function (tipo, k) {
    k = String(k || '').trim();
    if (tipo === 'cpf') { var d = k.replace(/\D/g, ''); if (d.length !== 11 && d.length !== 14) throw new Error('CPF deve ter 11 números e CNPJ 14.'); return d; }
    if (tipo === 'celular') { var f = k.replace(/\D/g, ''); if (f.length === 13 && f.indexOf('55') === 0) f = f.slice(2); if (f.length !== 11 && f.length !== 10) throw new Error('Celular com DDD, ex.: 92999999999.'); return '+55' + f; }
    if (tipo === 'email') { k = k.toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(k)) throw new Error('E-mail inválido.'); return k; }
    if (tipo === 'aleatoria') { k = k.toLowerCase(); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k)) throw new Error('Chave aleatória inválida (formato 8-4-4-4-12).'); return k; }
    throw new Error('Escolha o tipo da chave PIX.');
  };
  /* cfg: {tipo, chave, nome, cidade}; valor em reais; txid opcional (até 25 letras/números) */
  Pix.copiaECola = function (cfg, valor, txid) {
    var chave = Pix.chave(cfg.tipo, cfg.chave);
    var nome = sa(cfg.nome).replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 25) || 'LOJA';
    var cidade = sa(cfg.cidade).replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 15) || 'BRASIL';
    txid = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
    var s = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', chave)) + tlv('52', '0000') + tlv('53', '986') +
      (valor > 0 ? tlv('54', (Math.round(valor * 100) / 100).toFixed(2)) : '') + tlv('58', 'BR') + tlv('59', nome) + tlv('60', cidade) +
      tlv('62', tlv('05', txid)) + '6304';
    return s + Pix.crc16(s);
  };
  Pix.ok = function (cfg) { try { return !!(cfg && cfg.chave && Pix.chave(cfg.tipo, cfg.chave) && cfg.nome && cfg.cidade); } catch (e) { return false; } };
  root.Pix = Pix;
  if (typeof module !== 'undefined' && module.exports) module.exports = Pix;
})(typeof window !== 'undefined' ? window : globalThis);
