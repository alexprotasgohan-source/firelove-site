/* Armazenamento seguro: usa localStorage/sessionStorage quando existem;
   se o navegador bloquear (ex.: iframe sandbox), guarda só na memória. */
(function () {
  function mk(kind) {
    var real = null;
    try { real = window[kind]; var t = '__t' + Math.random(); real.setItem(t, '1'); real.removeItem(t); } catch (e) { real = null; }
    var mem = {};
    return {
      ok: !!real,
      getItem: function (k) { if (real) { try { return real.getItem(k); } catch (e) {} } return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
      setItem: function (k, v) { v = String(v); mem[k] = v; if (real) { try { real.setItem(k, v); } catch (e) {} } },
      removeItem: function (k) { delete mem[k]; if (real) { try { real.removeItem(k); } catch (e) {} } },
      clear: function () { mem = {}; if (real) { try { real.clear(); } catch (e) {} } }
    };
  }
  window.SafeLS = mk('localStorage'); window.SafeSS = mk('sessionStorage');
})();
