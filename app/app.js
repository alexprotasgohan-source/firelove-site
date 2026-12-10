/* FireLove — rede social liberal para casais e solteiros +18 (APK Android e versão web/iPhone). */
(function () {
  var sb = FL.init('app');
  try { Filtro.protegerCampos(document); } catch (e) {}   /* 1.7.6: todo número digitado/colado em texto livre vira "*" na hora */
  var S = { user: null, me: null, cfg: null, tab: 'feed', pilha: [], filtro: { cidade: '', uf: '' }, naoLidas: 0, canal: null, poll: null, chatCom: null, feedLim: 20 };
  var root = document.createElement('div'); root.id = 'root'; document.body.appendChild(root);
  var app = function (h) { root.innerHTML = h; };
  var LOGO = '<img src="icon-192.png" alt="" class="logo-img">';
  /* 1.9.4: link de convite (?convite=CODIGO) — guardado no aparelho até a conta nova existir (sobrevive ao cadastro/aprovação) */
  try { var mcv = /[?&]convite=([A-Za-z-]{3,40})(?:&|#|$)/.exec(location.search); if (mcv) SafeLS.setItem('fl-convite', mcv[1].toUpperCase()); } catch (e) {}
  var CONV_DE = ''; try { var mde = /[?&]de=([^&#]+)/.exec(location.search); if (mde) CONV_DE = decodeURIComponent(mde[1]).replace(/[0-9]/g, '').slice(0, 40); } catch (e) {}
  function registrarConvite() {
    try {
      var uids = JSON.parse(SafeLS.getItem('fl-uids') || '[]'); if (uids.indexOf(S.me.id) < 0) { uids.push(S.me.id); SafeLS.setItem('fl-uids', JSON.stringify(uids.slice(-20))); }
      var c = SafeLS.getItem('fl-convite'); if (!c) return;
      sb.rpc('fl_convite_registrar', { p_codigo: c, p_aparelho: uids.filter(function (u) { return u !== S.me.id; }) }).then(function (r) { if (!r.error) SafeLS.removeItem('fl-convite'); });
    } catch (e) {}
  }

  function termosHTML() {
    return '<div class="termos">' +
      '<h4>1. Só para maiores de 18 anos</h4><p>O FireLove é uma rede social liberal para casais e solteiros +18. Todas as pessoas do perfil (a pessoa solteira ou as duas pessoas do casal) precisam ter 18 anos ou mais. Perfis com sinais de menores de idade são excluídos. No cadastro pedimos o CPF e a data de nascimento do titular da conta: menores de 18 não podem se cadastrar, e cada CPF vale para uma conta só.</p>' +
      '<h4>2. Consentimento e respeito</h4><p>Perfil de casal: os dois concordam em participar. Respeite os limites de todos — casais e solteiros. "Não" encerra a conversa. Assédio, ofensa e pressão levam a banimento.</p>' +
      '<h4>3. Fotos, vídeos e lives (conteúdo adulto)</h4><p>Nudez e sexo <b>são permitidos quando o conteúdo é de vocês</b>: só aparecem as pessoas donas do perfil, todas com 18 anos ou mais e de acordo em aparecer. Vale para postagens, chat e lives. As fotos do perfil (as que aparecem no Explorar) continuam sem nudez.</p>' +
      '<p><b>Proibido:</b> conteúdo de outras pessoas ou de terceiros; pornografia profissional ou baixada da internet; qualquer imagem sem o consentimento de todos que aparecem; e qualquer coisa com menores de idade.</p>' +
      '<p>Divulgar foto, vídeo ou registro íntimo de alguém sem consentimento é crime (art. 218-C do Código Penal). Leva ao banimento da conta e do CPF, e a administração pode remover o conteúdo e colaborar com as autoridades.</p>' +
      '<p><b>🧒 Proibido imagens de crianças ou menores de 18 anos</b> — em fotos, vídeos, áudios, chat e lives, mesmo vestidos, de rosto coberto ou sendo filhos de vocês. Qualquer perfil pode denunciar (🧒 Menor de idade) e a administração analisa com prioridade. Quem publicar imagens de menores tem a conta e o CPF banidos.</p>' +
      (FL.filtros.numeros ? '<h4>4. Proibido números e contatos</h4><p>Não é permitido escrever números (telefone, WhatsApp, valores, códigos) em textos, comentários, bio e conversas — nem por extenso, separados por símbolos ou em emoji. O FireLove bloqueia automaticamente e registra as tentativas.</p>'
        : '<h4>4. Contatos e segurança</h4><p>Cuidado ao passar telefone, endereço e dados pessoais: compartilhem só com quem vocês confiam. Nunca enviem dinheiro, códigos ou senhas. Golpes e pedidos de dinheiro podem ser denunciados e levam a banimento.</p>') +
      '<h4>5. Prints e gravações de tela</h4><p>O FireLove não bloqueia prints nem gravação de tela. Fotos e vídeos saem com a marca d\'água do FireLove e o @ de quem postou. Respeitem a privacidade: espalhar fora do app fotos, vídeos ou conversas de outro perfil sem autorização é proibido (pode ser crime, art. 218-C do Código Penal) e leva ao banimento depois da denúncia.</p>' +
      '<h4>6. CPF e privacidade (LGPD)</h4><p><b>CPF e data de nascimento:</b> pedimos para confirmar a maioridade e para a segurança da comunidade (evitar contas falsas, contas repetidas e a volta de quem foi banido). O CPF fica guardado de forma protegida: só vocês e a administração do FireLove têm acesso, ele não aparece no perfil e não é compartilhado com ninguém. Base legal: LGPD art. 7º, II e IX (proteção de menores e prevenção a fraudes). Ao excluir a conta, o CPF é apagado — exceto de contas banidas, em que o CPF fica na lista de bloqueio.</p>' +
      '<p><b>Sem reconhecimento facial:</b> o FireLove não faz selfie nem reconhecimento do rosto no cadastro ou no login. Suas fotos ficam privadas e só são vistas por perfis aprovados e logados. Conversas (textos, fotos, vídeos e áudios) só são lidas pelos dois perfis da conversa; a administração só olha uma conversa quando ela é denunciada.</p>' +
      '<h4>7. Planos</h4><p>Free: postar fotos, comentar, curtir todo mundo e seguir. Premium: tudo do Free + postar vídeos, conversar no privado com qualquer perfil, ver quem curtiu e quem segue vocês, transmitir e assistir lives, estrela dourada ★. Pagamento por PIX; o Premium vale pelo período do plano, a contar da confirmação.</p>' +
      '<h4>8. Banimento</h4><p>Contas banidas não podem entrar de novo, e o e-mail banido não pode criar nova conta.</p>' +
      '<h4>9. Excluir a conta</h4><p>A qualquer momento em Perfil → "Excluir minha conta". Perfil, fotos, vídeos, postagens, curtidas e conversas são apagados.</p></div>';
  }
  function verTermos() { modal(termosHTML() + '<button class="b" data-fechar>Entendi</button>', { titulo: 'Termos de uso e privacidade' }); }

  /* ================= LOGIN / CADASTRO ================= */
  function telaLogin() {
    document.body.classList.remove('comtabs'); window.FL_TELA = 'login';
    app('<div class="hero"><div class="logo">' + LOGO + '<h1>FireLove</h1><p>Rede social liberal para casais e solteiros +18</p></div>' +
      (CONV_DE ? '<div class="card" style="text-align:center;margin-bottom:10px">🎁 <b>@' + U.esc(CONV_DE) + '</b> te convidou pro FireLove! Toque em <b>Criar conta</b>.</div>' : '') + '<div class="card"><label>E-mail</label><input id="le" type="email" autocomplete="username"><label>Senha</label><input id="ls" type="password" autocomplete="current-password">' +
      '<button class="b" id="lent">Entrar</button><button class="b b2" id="lcad">Criar conta</button></div>' +
      '<button class="lnk cl" id="lter">Termos de uso e privacidade</button><p class="mu sm" style="color:#fff;opacity:.85;text-align:center">Somente para maiores de 18 anos. Esqueceu a senha? Fale com a administração do FireLove.</p>' +
      (IOS && !navigator.standalone ? '<p class="mu sm dica-ios">📲 No iPhone: toque em Compartilhar › <b>Adicionar à Tela de Início</b> para usar como app.</p>' : '') + '</div>');
    U.$('#lent').onclick = function () {
      var e = U.$('#le').value.trim(), s = U.$('#ls').value;
      if (!e || !s) return toast('Digite e-mail e senha.');
      carregando(true, 'Entrando...');
      sb.auth.signInWithPassword({ email: e, password: s }).then(function (r) {
        carregando(false); if (r.error) return aviso(FL.erro(r.error)); iniciar();
      }).catch(function (x) { carregando(false); aviso(FL.erro(x)); });
    };
    U.$('#ls').onkeydown = function (ev) { if (ev.key === 'Enter') U.$('#lent').click(); };
    U.$('#lcad').onclick = function () { telaCadastro(); };
    U.$('#lter').onclick = verTermos;
    window.voltarTela = function () { return false; };
  }

  /* 1.6: um formulário para casal E solteiro. Tipo de perfil (casal: 2 pessoas; solteiro: 1), orientação e "Busca". */
  function chipsHTML(lista, sel, nome) { return '<div class="wrap" data-grupo="' + nome + '">' + lista.map(function (d) { return '<button type="button" class="chip' + ((sel || []).indexOf(d) >= 0 ? ' on' : '') + '" data-v="' + U.esc(d) + '">' + U.esc(d) + '</button>'; }).join('') + '</div>'; }
  function camposTipo(c) {
    return '<label>Tipo de perfil</label><div class="wrap tipos" id="f_tipo">' + FL.TIPOS.map(function (t) { return '<button type="button" class="chip' + (c.tipo === t[0] ? ' on' : '') + '" data-t="' + t[0] + '">' + t[3] + ' ' + U.esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<label>Orientação</label><select id="f_ori"><option value="">Escolha…</option>' + FL.ORIENTACOES.map(function (o) { return '<option' + (c.orientacao === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>' +
      '<label>Busca (toque para escolher, pode ser mais de um)</label>' + chipsHTML(FL.BUSCA, c.busca, 'busca');
  }
  function ligarTipo(el, aoMudar) {
    U.$$('#f_tipo [data-t]', el).forEach(function (b) { b.onclick = function () { U.$$('#f_tipo [data-t]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); if (aoMudar) aoMudar(b.dataset.t); }; });
    U.$$('[data-grupo="busca"] .chip', el).forEach(function (b) { b.onclick = function () { b.classList.toggle('on'); }; });
  }
  function lerTipo(el) {
    var t = U.$('#f_tipo .chip.on', el), o = U.$('#f_ori', el).value, bu = U.$$('[data-grupo="busca"] .chip.on', el).map(function (b) { return b.dataset.v; });
    if (!t) throw new Error('Escolha o tipo de perfil.');
    if (!o) throw new Error('Escolha a orientação.');
    if (!bu.length) throw new Error('Escolha quem você busca (pelo menos uma opção).');
    return { tipo: t.dataset.t, orientacao: o, busca: bu, tipo_ok: true };
  }
  function formCasal(c, novo) {
    c = c || {};
    var ch = function (lista, sel, nome) { return chipsHTML(lista, sel, nome); };
    return (novo ? '<label>E-mail</label><input id="f_email" type="email" autocomplete="username"><label>Senha (mínimo 6 caracteres)</label><input id="f_senha" type="password" autocomplete="new-password">' + camposCPF() : '') +
      camposTipo(c) +
      '<label>Nome do perfil (como aparece no FireLove)</label><input id="f_apelido" maxlength="40" placeholder="Ex.: Casal Sol e Lua, Lobo Manauara" value="' + U.esc(c.apelido) + '">' +
      '<div class="row"><div><label id="f_l1">Nome/apelido' + (FL.ehCasal(c) ? ' 1' : '') + '</label><input id="f_n1" maxlength="40" value="' + U.esc(c.nome1) + '"></div><div style="flex:0 0 90px"><label>Idade</label><input id="f_i1" type="number" min="18" max="110" inputmode="numeric" value="' + U.esc(c.idade1) + '"></div></div>' +
      '<div class="row" id="f_p2"' + (FL.ehCasal(c) ? '' : ' hidden') + '><div><label>Nome/apelido 2</label><input id="f_n2" maxlength="40" value="' + U.esc(c.nome2) + '"></div><div style="flex:0 0 90px"><label>Idade</label><input id="f_i2" type="number" min="18" max="110" inputmode="numeric" value="' + U.esc(c.idade2) + '"></div></div>' +
      '<div class="row"><div><label>Cidade</label><input id="f_cid" maxlength="60" value="' + U.esc(c.cidade) + '"></div><div style="flex:0 0 96px"><label>UF</label><select id="f_uf"><option value=""></option>' + UFS.map(function (u) { return '<option' + (c.uf === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></div></div>' +
      '<label>Sobre o perfil</label><textarea id="f_bio" maxlength="1500" placeholder="Conte um pouco sobre você (ou sobre o casal)">' + U.esc(c.bio) + '</textarea>' +
      '<label>Desejos (toque para escolher)</label>' + ch(FL.DESEJOS, c.desejos, 'desejos') +
      '<label>Outros desejos (texto livre)</label><textarea id="f_dtxt" maxlength="800">' + U.esc(c.desejos_txt) + '</textarea>' +
      '<label>Fotos do perfil (1 a 6, sem nudez)</label><div class="miniat" id="f_fotos"></div>' +
      '<div class="row" style="margin-top:8px"><button type="button" class="s" id="f_cam">📷 Tirar foto</button><button type="button" class="s" id="f_gal">🖼️ Galeria</button></div>';
  }
  /* mostra/esconde a 2ª pessoa conforme o tipo */
  function ligarFormTipo(el) {
    ligarTipo(el, function (t) {
      var casal = /^casal/.test(t);
      U.$('#f_p2', el).hidden = !casal; U.$('#f_l1', el).textContent = 'Nome/apelido' + (casal ? ' 1' : '');
    });
  }
  /* 1.3 — Confere foto: OCR anti-números. Se achar números, BORRA as áreas (tesseract, no aparelho), mostra o
     resultado e usa a versão borrada; se mesmo borrando ainda der para ler, recusa como antes.
     Resolve o Blob que pode ser enviado, ou null. editar=true oferece "Editar mais" na prévia. */
  function fotoLimpa(blob, onde, editar, acc) {
    return fotoLimpa0(blob, onde, editar, acc).then(function (f) { if (f && acc && !f.flIdade) f.flIdade = acc; return f; });
  }
  function fotoLimpa0(blob, onde, editar, acc) {
    carregando(true, 'Verificando a foto (números escritos são borrados)...');
    return FL.borrarNumeros(blob).then(function (r) {
      carregando(false);
      if (!r.tem) return blob;
      if (!r.ok) {
        sb.rpc('fl_log_hit', { p_onde: 'foto-' + onde, p_trecho: '[imagem com números]' }).then(function () {});
        aviso('Encontramos números escritos nesta imagem e não deu para borrar tudo. Fotos com números, telefones ou contatos não são permitidas. Escolha outra foto.', '🚫 Foto recusada');
        return null;
      }
      sb.rpc('fl_log_hit', { p_onde: 'foto-' + onde, p_trecho: '[números borrados automaticamente]' }).then(function () {});
      return new Promise(function (res) {
        var u = URL.createObjectURL(r.blob), escolha = null, maisEd = false;
        var m = modal('<p class="dlg-msg" style="margin-top:0">🔒 <b>Borramos números encontrados na foto.</b> Telefones e contatos não são permitidos no FireLove. Confira como ficou:</p>' +
          '<div class="prev-borr"><img id="pbimg" src="' + u + '" alt=""></div>' +
          '<button class="b" id="pbok">Usar esta foto</button>' + (editar ? '<button class="b b2" id="pbed">✏️ Editar mais</button>' : '') +
          '<button class="lnk" id="pbno" style="display:block;margin:4px auto 0">Cancelar</button>',
          { titulo: 'Foto ajustada', fixo: true, aoFechar: function () { URL.revokeObjectURL(u); res(maisEd ? prepararFoto(r.blob, onde, acc) : escolha); } });
        U.$('#pbok', m.el).onclick = function () { escolha = r.blob; m.fechar(); };
        U.$('#pbno', m.el).onclick = function () { m.fechar(); };
        if (editar) U.$('#pbed', m.el).onclick = function () { maisEd = true; m.fechar(); };
      });
    }, function (e) { carregando(false); aviso('Não consegui verificar a imagem agora (' + FL.erro(e) + '). Tente de novo.'); return null; });
  }
  /* 1.3 — Foto para postar/enviar: editor (pincel, figurinhas, cobrir rosto) -> borra números -> Blob final ou null.
     A foto original nunca sai do aparelho: só o JPEG exportado é enviado. */
  function prepararFoto(blob, onde, antes) {
    if (!blob) return Promise.resolve(null);
    if (!FL.filtros.fotos) return window.Editor ? Editor.abrir(blob) : Promise.resolve(blob);   /* 1.5: filtro de fotos desligado: só o editor (opcional) */
    /* 1.4: a idade é conferida na foto ORIGINAL antes do editor (cobrir o rosto com figurinha não engana) e de novo na final */
    return verIdade(blob, onde).then(function (r1) {
      if (!r1) return null;
      var acc = FL.piorIdade(antes, r1);
      if (!acc.orig) acc.orig = blob;   /* original (antes do editor): só sobe se a foto for para revisão e tiver sido editada */
      var ed = window.Editor ? Editor.abrir(blob) : Promise.resolve(blob);
      return ed.then(function (b) {
        if (!b) return null;
        return (b === blob ? Promise.resolve(r1) : verIdade(b, onde)).then(function (r2) {
          if (!r2) return null;
          return fotoLimpa(b, onde, !!window.Editor, FL.piorIdade(acc, r2));
        });
      });
    });
  }
  /* 1.4 — proibido fotos de crianças/menores: estima a idade dos rostos no aparelho.
     Resolve o resultado {status:'ok'|'revisao', idade} ou null (recusada e avisada). */
  function bloquearMenor(onde, r, live) {
    sb.rpc('fl_log_hit', { p_onde: 'idade-' + onde, p_trecho: '[menor de idade ' + (live ? 'na live' : 'na foto') + ': idade estimada ' + (r && r.idade != null ? Math.round(r.idade) : '?') + ' anos]' }).then(function () {});
    if (!live) aviso(FL.MSG_MENOR + '\n\nO FireLove é só para adultos: imagens com crianças ou adolescentes são recusadas, e insistir leva ao banimento da conta.', '🚫 Foto recusada');
  }
  function verIdade(fonte, onde) {
    carregando(true, 'Verificando a foto...');
    return FL.checarIdade(fonte).then(function (r) {
      carregando(false);
      if (r.status === 'bloqueio') { bloquearMenor(onde, r); return null; }
      return r;
    });
  }
  window.FL_APP_IDADE = { bloquearMenor: bloquearMenor };
  function subirOriginal(ri, final) {
    if (!ri || !ri.orig || ri.orig === final) return Promise.resolve(null);
    var p = S.me.id + '/' + FL.nomeArq('jpg');
    return sb.storage.from('fl-revisao').upload(p, ri.orig, { contentType: ri.orig.type || 'image/jpeg', upsert: false })
      .then(function (r) { return r.error ? null : p; }, function () { return null; });
  }
  function avisoRevisao(oque) {
    aviso('Não deu para confirmar com certeza que todos na imagem são adultos, então ' + oque + ' foi para a revisão da administração.\n\nAté ser aprovada, só vocês veem (aparece como "Aguardando revisão"). ' + FL.MSG_MENOR, '⏳ Aguardando revisão');
  }
  function ligarForm(el, fotosAtuais) {
    U.$$('[data-grupo="desejos"] .chip', el).forEach(function (b) { b.onclick = function () { b.classList.toggle('on'); }; });
    if (U.$('#f_tipo', el)) ligarFormTipo(el);
    var st = { atuais: (fotosAtuais || []).slice(), removidas: [], novas: [] };
    function desenhar() {
      var h = st.atuais.map(function (p, i) { return '<div class="m"><img data-foto="' + U.esc(p) + '"><button data-ra="' + i + '">✕</button></div>'; }).join('') +
        st.novas.map(function (n, i) { return '<div class="m"><img src="' + n.url + '"><button data-rn="' + i + '">✕</button></div>'; }).join('');
      U.$('#f_fotos', el).innerHTML = h || '<span class="mu sm">Nenhuma foto ainda.</span>';
      FL.preencher(U.$('#f_fotos', el));
      U.$$('[data-ra]', el).forEach(function (b) { b.onclick = function () { st.removidas.push(st.atuais.splice(+b.dataset.ra, 1)[0]); desenhar(); }; });
      U.$$('[data-rn]', el).forEach(function (b) { b.onclick = function () { st.novas.splice(+b.dataset.rn, 1); desenhar(); }; });
    }
    function addBlobs(blobs) {
      var vagas = 6 - st.atuais.length - st.novas.length;
      if (blobs.length > vagas) toast('Máximo de 6 fotos.');
      blobs = blobs.slice(0, Math.max(0, vagas));
      var p = Promise.resolve();
      blobs.forEach(function (b) {
        p = p.then(function () {
          return (FL.filtros.fotos ? verIdade(b, 'perfil').then(function (r) { return r ? fotoLimpa(b, 'perfil', false, r) : null; }) : Promise.resolve(b))
            .then(function (f) { if (f) st.novas.push({ blob: f, url: URL.createObjectURL(f), idade: f.flIdade }); });
        });
      });
      return p.then(desenhar);
    }
    U.$('#f_cam', el).onclick = function () { FL.tirarFoto(false).then(function (b) { if (b) addBlobs([b]); }); };
    U.$('#f_gal', el).onclick = function () {
      escolherFoto(false, true).then(function (fs) { return Promise.all(fs.slice(0, 6).map(function (f) { return FL.reduzir(f); })); }).then(addBlobs).catch(function (e) { aviso(FL.erro(e)); });
    };
    desenhar();
    return st;
  }
  function lerForm(el) {
    var g = function (id) { return (U.$('#' + id, el) || {}).value || ''; };
    var chips = function (n) { return U.$$('[data-grupo="' + n + '"] .chip.on', el).map(function (b) { return b.dataset.v; }); };
    var tp = lerTipo(el), casal = /^casal/.test(tp.tipo);
    var d = {
      apelido: g('f_apelido').trim(), nome1: g('f_n1').trim(), idade1: parseInt(g('f_i1'), 10), nome2: casal ? g('f_n2').trim() : null, idade2: casal ? parseInt(g('f_i2'), 10) : null,
      cidade: g('f_cid').trim(), uf: g('f_uf'), bio: g('f_bio').trim(), desejos: chips('desejos'), desejos_txt: g('f_dtxt').trim(),
      tipo: tp.tipo, orientacao: tp.orientacao, busca: tp.busca, tipo_ok: true
    };
    if (d.apelido.length < 2) throw new Error('Digite o nome do perfil.');
    if (casal && (!d.nome1 || !d.nome2)) throw new Error('Digite o nome ou apelido dos dois.');
    if (!casal && !d.nome1) throw new Error('Digite seu nome ou apelido.');
    if (!FL.idadeOk(d.idade1) || (casal && !FL.idadeOk(d.idade2))) throw new Error(casal ? 'Os dois precisam ter 18 anos ou mais.' : 'É preciso ter 18 anos ou mais.');
    if (!d.cidade || !d.uf) throw new Error('Informe cidade e UF.');
    var txt = [d.apelido, d.nome1, d.nome2 || '', d.cidade, d.bio, d.desejos_txt].join(' \n ');
    if (FL.filtros.numeros && Filtro.temNumero(txt)) { sb.rpc('fl_log_hit', { p_onde: 'perfil', p_trecho: txt.slice(0, 300) }).then(function () {}); throw new Error(Filtro.MSG); }
    return d;
  }
  function salvarFotos(dono, st) {
    return Promise.all(st.novas.map(function (n) { return FL.enviarFoto('perfil', dono, n.blob); })).then(function (novos) {
      /* 1.4: foto com idade duvidosa -> vai para a Revisão do ADM (denúncia automática com a foto) */
      var revs = [];
      st.novas.forEach(function (n, i) {
        if (n.idade && n.idade.status === 'revisao') revs.push({ reporter: dono, target: dono, contexto: 'idade-auto', motivo: 'Pode ser menor de idade', midia: novos[i],
          detalhe: 'Verificação automática de idade na foto do perfil' + (n.idade.idade != null ? ' (idade estimada: ' + Math.round(n.idade.idade) + ' anos)' : ' (não deu para estimar)') + '.' });
      });
      if (revs.length) sb.from('fl_reports').insert(revs).then(function () {});
      return FL.apagarArquivos(st.removidas).then(function () { return st.atuais.concat(novos); });
    });
  }
  /* ================= 1.5: CPF + data de nascimento (substitui a selfie de idade) =================
     CPF do titular da conta (um dos dois), único por conta (constraint no banco), 18+ pela data de nascimento.
     Gravado só pela RPC fl_set_cpf (tabela fl_cpf: só o dono e o ADM leem). CPF banido não cadastra.
     Obs.: não há forma gratuita de confirmar na Receita que o CPF é da pessoa nem a data de nascimento. */
  var LGPD_CPF = '<p class="mu sm lgpd">🔒 <b>Por que pedimos o CPF (LGPD):</b> para confirmar a maioridade (18+) e para a segurança de todos — evitar contas falsas, contas repetidas e a volta de quem foi banido. Só vocês e a administração do FireLove têm acesso ao CPF; ele não aparece no perfil e <b>não é compartilhado</b> com ninguém. Base legal: LGPD art. 7º, II e IX.</p>';
  function camposCPF(pre) {
    return '<div class="row"><div><label>CPF do titular da conta</label><input id="f_cpf" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="000.000.000-00"></div>' +
      '<div style="flex:0 0 150px"><label>Data de nascimento</label><input id="f_nasc" inputmode="numeric" autocomplete="bday" maxlength="10" placeholder="DD/MM/AAAA"></div></div>' +
      '<p class="mu sm" style="margin-top:4px">Casal: o CPF de um dos dois. Cada CPF vale para uma conta só.</p>' + (pre === false ? '' : LGPD_CPF);
  }
  function mascaraCPF(v) {
    var d = String(v || '').replace(/\D/g, '').slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  }
  function mascaraData(v) {
    var d = String(v || '').replace(/\D/g, '').slice(0, 8);
    return d.replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');
  }
  function ligarCPF(el) {
    var c = U.$('#f_cpf', el), n = U.$('#f_nasc', el);
    if (c) c.oninput = function () { c.value = mascaraCPF(c.value); };
    if (n) n.oninput = function () { n.value = mascaraData(n.value); };
  }
  /* valida no aparelho (o banco confere tudo de novo). Resolve {cpf, nasc:'AAAA-MM-DD'} ou lança Error com a mensagem */
  function lerCPF(el) {
    var cpf = (U.$('#f_cpf', el).value || '').replace(/\D/g, ''), dt = (U.$('#f_nasc', el).value || '').trim();
    if (!cpf) throw new Error('Digite o CPF do titular da conta.');
    if (!FL.cpfValido(cpf)) throw new Error('CPF inválido. Confira os números.');
    var m = dt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) throw new Error('Digite a data de nascimento no formato DD/MM/AAAA.');
    var dd = +m[1], mm = +m[2], aa = +m[3], d = new Date(aa, mm - 1, dd);
    if (d.getFullYear() !== aa || d.getMonth() !== mm - 1 || d.getDate() !== dd || aa < 1900 || d > new Date()) throw new Error('Data de nascimento inválida.');
    if (FL.idadeEm(aa, mm, dd) < 18) throw new Error('O FireLove é só para maiores de 18 anos.');
    return { cpf: cpf, nasc: m[3] + '-' + m[2] + '-' + m[1] };
  }
  function gravarCPF(v) {
    return sb.rpc('fl_set_cpf', { p_cpf: v.cpf, p_nasc: v.nasc }).then(function (r) { if (r.error) throw r.error; return true; });
  }
  /* conta sem CPF (antiga, criada pelo ADM ou cadastro interrompido): pede antes de continuar */
  function telaCPF() {
    document.body.classList.remove('comtabs'); window.FL_TELA = 'cpf';
    app('<header><h1>Confirme seus dados</h1></header><main><div class="card" id="cpc"><div style="font-size:46px;text-align:center">🪪</div>' +
      '<h3 style="text-align:center">Falta só o CPF</h3><p>Para continuar usando o FireLove, informem o <b>CPF</b> e a <b>data de nascimento</b> do titular da conta (no casal, de um dos dois). É para confirmar a maioridade e manter a comunidade segura.</p>' +
      camposCPF() + '<button class="b" id="cpok">Continuar</button><button class="b b2" id="cpsa">Sair</button><p class="mu sm" id="cpmsg" style="color:#e0281e"></p></div></main>');
    var el = U.$('#cpc'); ligarCPF(el);
    U.$('#cpsa').onclick = sair;
    window.voltarTela = function () { return false; };
    U.$('#cpok').onclick = function () {
      var v; try { v = lerCPF(el); } catch (e) { U.$('#cpmsg').textContent = e.message; return aviso(e.message); }
      carregando(true, 'Salvando...');
      gravarCPF(v).then(function () { carregando(false); toast('Dados confirmados ✓'); iniciar(); })
        .catch(function (e) { carregando(false); var t = FL.erro(e); U.$('#cpmsg').textContent = t; aviso(t); });
    };
  }

  function telaCadastro() {
    document.body.classList.remove('comtabs'); window.FL_TELA = 'cadastro';
    app('<header><button id="cv">‹ Voltar</button><h1>Criar conta</h1></header><main><div class="card" id="cf">' + formCasal({}, true) +
      '<label style="display:flex;align-items:flex-start;gap:4px;color:var(--tx);margin-top:16px"><input type="checkbox" id="f_18"><span>Tenho 18 anos ou mais (no casal, os dois têm) e concordo com os <a href="#" id="f_ter">termos</a>.</span></label>' +
      '<button class="b" id="f_ok">Criar conta</button></div></main>');
    var el = U.$('#cf'), st = ligarForm(el, []); ligarCPF(el);
    U.$('#f_ter').onclick = function (e) { e.preventDefault(); verTermos(); };
    U.$('#cv').onclick = telaLogin;
    window.voltarTela = function () { telaLogin(); return true; };
    U.$('#f_ok').onclick = function () {
      var d, cpf, email = U.$('#f_email').value.trim().toLowerCase(), senha = U.$('#f_senha').value;
      try { cpf = lerCPF(el); d = lerForm(el); } catch (e) { return aviso(e.message); }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return aviso('Digite um e-mail válido.');
      if (senha.length < 6) return aviso('A senha precisa ter pelo menos 6 caracteres.');
      if (!st.novas.length) return aviso('Adicione pelo menos uma foto do perfil.');
      if (!U.$('#f_18').checked) return aviso('Para continuar, confirme que tem 18 anos ou mais e concorda com os termos.');
      carregando(true, 'Conferindo...');
      sb.rpc('fl_email_banido', { p_email: email }).then(function (r) {
        carregando(false);
        if (r.data === true) throw new Error('FL_EMAIL_BANIDO');
        /* 1.5.1: sem selfie/reconhecimento facial. A aprovação vem do servidor: CPF válido + 18+ (fl_set_cpf / fl_profiles_guard). */
        carregando(true, 'Criando a conta...');
        return sb.auth.signUp({ email: email, password: senha }).then(function (r) {
          if (r.error) throw r.error;
          if (!r.data.session) throw new Error('Conta criada. Confirme pelo e-mail e depois entre.');
          var uid = r.data.user.id; d.id = uid; S.user = r.data.user;
          /* 1.5: CPF primeiro. Se o CPF já existe/está banido, a conta recém-criada é apagada e nada fica guardado. */
          return gravarCPF(cpf).catch(function (e) {
            return sb.rpc('fl_delete_my_account').then(function () { return sb.auth.signOut(); }, function () {}).then(function () { S.user = null; throw e; });
          }).then(function () {
            return sb.from('fl_profiles').insert(d).then(function (x) { if (x.error) throw x.error; return salvarFotos(uid, st); })
              .then(function (fotos) { return sb.from('fl_profiles').update({ fotos: fotos }).eq('id', uid); });
          });
        }).then(function () { carregando(false); toast('Conta criada!'); iniciar(); });
      }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
    };
  }

  /* ================= INÍCIO ================= */
  function carregarMe() {
    return sb.from('fl_profiles').select('*').eq('id', S.user.id).maybeSingle().then(function (r) { if (r.error) throw r.error; S.me = r.data; return r.data; });
  }
  function iniciar() {
    carregando(true, 'Carregando...');
    sb.auth.getSession().then(function (r) {
      var ses = r.data && r.data.session;
      if (!ses) { carregando(false); return telaLogin(); }
      S.user = ses.user; sb._uid = ses.user.id;
      return Promise.all([carregarMe(), sb.from('fl_settings').select('*').eq('id', 1).maybeSingle(), sb.from('fl_cpf').select('user_id').eq('user_id', ses.user.id).maybeSingle()]).then(function (rs) {
        S.cfg = rs[1].data || {}; FL.CFG = S.cfg; try { if (window.Live && Live.setIce) Live.setIce(S.cfg.live_ice); } catch (e) {}   /* 1.8.6 */ FL.setFiltros(S.cfg); FL.espConfig(S.me, S.cfg);   /* 1.7.5: marca de quem está vendo */
        carregando(false);
        if (S.me && (S.me.status === 'bloqueado' || S.me.idade_status === 'menor')) return telaBloqueado();
        if (!rs[2].error && !rs[2].data) return telaCPF();                            /* 1.5: conta sem CPF -> pede antes de continuar */
        if (!S.me) return telaCompletar();
        if (!S.me.tipo_ok && !SafeLS.getItem('fl-tipo-pulou-' + S.me.id)) return telaConfirmarTipo();   /* 1.6: contas antigas confirmam tipo/busca (pode pular) */
        entrarApp();
      });
    }).catch(function (e) { carregando(false); app('<main><div class="card"><p>' + U.esc(FL.erro(e)) + '</p><button class="b" id="rt">Tentar de novo</button><button class="b b2" id="sa">Sair</button></div></main>'); U.$('#rt').onclick = iniciar; U.$('#sa').onclick = sair; });
  }
  function entrarApp() {
    window.voltarTela = voltarApp;   /* 1.7: login/CPF/tipo trocavam o voltar; religa sempre ao entrar */
    sb.rpc('fl_limpar').then(function () {}, function () {});   /* 1.7: limpa temporários vencidos (o cron também faz a cada 5 min) */
    ouvirMensagens();
    registrarConvite();   /* 1.9.4 */
    abrirAba(S.tab || 'feed');
    suporteAoAbrir();
    ping();
    contarNotif(); if (!S.notifIv) S.notifIv = setInterval(function () { contarNotif(); conferirConvites(); }, 60000);   /* 1.7.7: avisos de @; 1.8: convites de live */
    ouvirConvites(); conferirConvites();
    iniciarAvisos();   /* 1.8.6 */
    conferirLive();
    if (!S.liveIv) {
      S.liveIv = setInterval(function () { if (document.visibilityState !== 'hidden') conferirLive(); }, 30000);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') conferirLive(); });
    }
  }
  /* 1.9.2: bolinha do botão "Live" do cabeçalho — VERDE (pulsando) quando existe live ativa que este perfil pode ver, vermelha quando não.
     RPC fl_live_agora (security invoker = RLS de sempre: lives só para Premium/ADM, bloqueio nos 2 sentidos, banido/não aprovado fora;
     a minha não conta; live "presa" não conta: o dono precisa ter sido visto nos últimos 150 s). A cada 30 s com o app na tela,
     ao voltar para o app e ao abrir a tela Lives. */
  function conferirLive() {
    if (!S.me) return Promise.resolve(false);
    var eu = S.me.id;
    return sb.rpc('fl_live_agora').then(function (r) {
      if (!S.me || S.me.id !== eu) return false;
      var on = !r.error && r.data === true;
      S.liveOn = on;
      var b = U.$('#hl');
      if (b) { b.classList.toggle('on', on); b.title = on ? 'Tem live ao vivo agora' : 'Lives (nenhuma ao vivo agora)'; b.setAttribute('aria-label', on ? 'Lives — tem live ao vivo agora' : 'Lives — nenhuma ao vivo agora'); }
      return on;
    }, function () { return S.liveOn; });
  }
  /* 1.6: "Online agora" / visto por último */
  function ping() {
    var vai = function () { if (S.me && document.visibilityState !== 'hidden') sb.rpc('fl_ping').then(function () {}, function () {}); };
    vai();
    if (S.pingT) return;
    S.pingT = setInterval(vai, 60000);   /* 1.8: a cada 60 s com o app na tela (o banco grava no máx. 1 a cada 45 s); online = últimos ~2 min */
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') vai(); });
  }
  /* 1.6: o FireLove agora é para casais e solteiros. Contas antigas (todas eram casal) confirmam o tipo, a orientação e quem buscam. */
  function telaConfirmarTipo() {
    document.body.classList.remove('comtabs'); window.FL_TELA = 'tipo';
    var c = S.me;
    app('<header><h1>Confirme seu perfil</h1></header><main><div class="card" id="tpc"><div style="font-size:42px;text-align:center">🔥</div>' +
      '<h3 style="text-align:center">Novidade: o FireLove agora é para casais e solteiros</h3><p class="mu">Confirme o tipo do seu perfil e quem você busca. Isso aparece no seu perfil e ajuda nos filtros.</p>' +
      camposTipo({ tipo: c.tipo || 'casal_mf', orientacao: c.orientacao, busca: c.busca }) +
      '<p class="mu sm" id="tp_aviso" hidden>Perfil de solteiro mostra uma pessoa só (a 1ª pessoa do perfil atual).</p>' +
      '<button class="b" id="tpok">Confirmar</button><button class="b b2" id="tppu">Agora não</button></div></main>');
    var el = U.$('#tpc');
    ligarTipo(el, function (t) { U.$('#tp_aviso').hidden = /^casal/.test(t); });
    window.voltarTela = function () { return false; };
    U.$('#tppu').onclick = function () { SafeLS.setItem('fl-tipo-pulou-' + c.id, '1'); entrarApp(); };
    U.$('#tpok').onclick = function () {
      var d; try { d = lerTipo(el); } catch (e) { return aviso(e.message); }
      carregando(true, 'Salvando...');
      sb.from('fl_profiles').update(d).eq('id', c.id).then(function (r) {
        carregando(false); if (r.error) return aviso(FL.erro(r.error));
        return carregarMe().then(function () { toast('Perfil confirmado ✓'); entrarApp(); });
      });
    };
  }
  /* 1.8: print/gravação liberados — o aviso de print do iPhone/navegador saiu */
  function telaCompletar() {
    app('<header><h1>Complete o perfil</h1><button id="sa">Sair</button></header><main><div class="card" id="cf"><p class="mu">Falta o perfil desta conta.</p>' + formCasal({}, false) +
      '<label style="display:flex;gap:4px;color:var(--tx);margin-top:16px"><input type="checkbox" id="f_18"><span>Tenho 18 anos ou mais (no casal, os dois têm) e concordo com os <a href="#" id="f_ter">termos</a>.</span></label><button class="b" id="f_ok">Salvar perfil</button></div></main>');
    var el = U.$('#cf'), st = ligarForm(el, []);
    U.$('#sa').onclick = sair; U.$('#f_ter').onclick = function (e) { e.preventDefault(); verTermos(); };
    U.$('#f_ok').onclick = function () {
      var d; try { d = lerForm(el); } catch (e) { return aviso(e.message); }
      if (!st.novas.length) return aviso('Adicione pelo menos uma foto do perfil.');
      if (!U.$('#f_18').checked) return aviso('Confirme que tem 18 anos ou mais e concorda com os termos.');
      d.id = S.user.id; carregando(true, 'Salvando...');
      sb.from('fl_profiles').insert(d).then(function (x) { if (x.error) throw x.error; return salvarFotos(d.id, st); })
        .then(function (f) { return sb.from('fl_profiles').update({ fotos: f }).eq('id', d.id); })
        .then(function () { carregando(false); iniciar(); })
        .catch(function (e) { carregando(false); aviso(FL.erro(e)); });
    };
  }
  function telaBloqueado() {
    app('<div class="hero"><div class="logo"><div class="ic">🔒</div><h1>Conta bloqueada</h1><p>Esta conta foi bloqueada/banida pela administração do FireLove.</p></div><div class="card"><button class="b" id="sa">Sair</button></div></div>');
    U.$('#sa').onclick = sair;
  }
  function sair() {
    pararChat(); if (S.canal) { try { sb.removeChannel(S.canal); } catch (e) {} S.canal = null; }
    if (S.canalAv) { try { sb.removeChannel(S.canalAv); } catch (e) {} S.canalAv = null; }
    (window.FLAvisos ? FLAvisos.sair(sb) : Promise.resolve()).then(function () {}, function () {}).then(function () { return sb.auth.signOut(); }).finally(function () { S.me = null; S.user = null; sb._uid = null; S.tab = 'feed'; telaLogin(); });
  }

  /* ================= ESTRUTURA COM ABAS ================= */
  var ABAS = [['feed', '🔥', 'Feed'], ['explorar', '✨', 'Explorar'], ['curtidas', '❤️', 'Curtidas'], ['conversas', '💬', 'Conversas'], ['perfil', '👤', 'Perfil']];
  function casca(titulo, corpo, opts) {
    opts = opts || {};
    document.body.classList.toggle('comtabs', !opts.semAbas);
    var prem = FL.isPremium(S.me);
    app('<header>' + (opts.voltar ? '<button id="hv" class="hv" type="button" aria-label="Voltar">‹</button>' : '') + '<h1>' + U.esc(titulo) + '</h1>' +
      (opts.semNotif || !S.me ? '' : '<button id="hn" class="hn" title="Avisos" aria-label="Avisos">🔔' + (S.notifN ? '<span class="bd">' + (S.notifN > 99 ? '99+' : S.notifN) + '</span>' : '') + '</button>') +
      (opts.semLive ? '' : '<button id="hl" class="live-btn' + (S.liveOn ? ' on' : '') + '" title="' + (S.liveOn ? 'Tem live ao vivo agora' : 'Lives (nenhuma ao vivo agora)') + '" aria-label="' + (S.liveOn ? 'Lives — tem live ao vivo agora' : 'Lives — nenhuma ao vivo agora') + '"><span class="ldot" aria-hidden="true"></span>Live</button>') +
      (opts.semPremium ? '' : '<button id="hp" class="' + (prem ? '' : 'ouro') + '">' + (prem ? '★' : '👑 Premium') + '</button>') + '</header>' +
      '<main id="mn">' + (S.me && S.me.status === 'pendente' && !opts.semAviso ? bannerPendente() : '') + corpo + '</main>' +
      (opts.semAbas ? '' : '<nav class="tabs">' + ABAS.map(function (a) { return '<button data-aba="' + a[0] + '" class="' + (S.tab === a[0] && !opts.voltar ? 'on' : '') + '"><b>' + a[1] + '</b>' + a[2] + (a[0] === 'conversas' && S.naoLidas ? '<span class="bd">' + S.naoLidas + '</span>' : '') + '</button>'; }).join('') + '</nav>'));
    U.$$('[data-aba]').forEach(function (b) { b.onclick = function () { S.pilha = []; abrirAba(b.dataset.aba); }; });
    if (U.$('#hp')) U.$('#hp').onclick = function () { telaPremium(); };
    if (U.$('#hl')) U.$('#hl').onclick = function () { irPara(telaLives); };
    if (U.$('#hn')) U.$('#hn').onclick = function () { irPara(telaNotif); };
    if (U.$('#hv')) {
      var hv = U.$('#hv'), tq = 0;
      hv.onclick = function (e) { if (e) e.preventDefault(); if (Date.now() - tq < 700) return; voltarTopo(); };
      /* 1.7 (só iPhone/iPad): com o teclado aberto no chat o Safari pode gastar o 1º toque só para fechar o teclado/rolar
         e não entregar o "click"; aqui o toque na seta já volta (e o click que vier depois é ignorado). Android segue igual. */
      if (IOS && !NATIVE) hv.addEventListener('touchend', function (e) {
        e.preventDefault(); tq = Date.now();
        try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (er) {}
        voltarTopo();
      });
    }
    window.FL_TELA = titulo;
    return U.$('#mn');
  }
  function bannerPendente() {
    return '<div class="banner">⏳ Seu perfil está em análise pela administração. Enquanto isso, completem o perfil e postem; os outros perfis aparecem depois da aprovação.</div>';
  }
  function irPara(fn) { S.pilha.push(S.atual); S.atual = fn; fn(); histPush(); }
  /* 1.7: voltar dentro do app. Antes, a tela de login (e as de CPF/tipo) trocavam window.voltarTela por "return false" e,
     depois de entrar sem recarregar a página, a seta ‹ do topo não fazia nada (no iPhone parecia travado no chat).
     Agora entrarApp() sempre religa voltarApp. */
  function voltarApp() {
    pararChat();
    if (S.pilha.length) { S.atual = S.pilha.pop(); if (typeof S.atual !== 'function') S.atual = abaFeed; S.atual(); return true; }
    if (S.tab !== 'feed' && S.me) { abrirAba('feed'); return true; }
    return false;
  }
  window.voltarTela = voltarApp;
  /* 1.7: gesto/botão Voltar do navegador e do iPhone (Safari e app na tela inicial): cada tela aberta com irPara
     ganha uma entrada no histórico (mesma URL); "popstate" volta uma tela. No APK o Voltar já é nativo (sem histórico). */
  var HIST = { n: 0, ignorar: 0 };
  function histPush() {
    if (NATIVE || !window.history || !history.pushState) return;
    try { history.pushState({ fl: ++HIST.n }, ''); } catch (e) {}
  }
  function histVoltou() {   /* a seta ‹ voltou pelo app: consome a entrada do histórico sem voltar de novo */
    if (NATIVE || HIST.n <= 0) return;
    HIST.n--; HIST.ignorar++;
    try { history.back(); } catch (e) { HIST.ignorar--; }
  }
  if (!NATIVE) window.addEventListener('popstate', function () {
    if (HIST.ignorar > 0) { HIST.ignorar--; return; }
    if (HIST.n > 0) HIST.n--;
    if (!S.me) return;
    var tinhaModal = MODAIS.length > 0;
    var ok = window.voltar();
    if (tinhaModal && ok) histPush();   /* fechou só a janela de cima: a tela continua, guarda de novo a entrada */
  });
  function voltarTopo() {   /* seta ‹ do cabeçalho */
    var antes = S.pilha.length;
    if (window.voltar() && S.pilha.length < antes) histVoltou();
  }
  function abrirAba(t) {
    pararChat(); S.tab = t;
    var f = { feed: abaFeed, explorar: abaExplorar, curtidas: abaCurtidas, conversas: abaConversas, perfil: abaPerfil }[t] || abaFeed;
    S.atual = f; f();
  }
  function travado(acao) {
    var txt = { chamar: 'Conversar no privado é exclusivo do Premium.', responder: 'Usar as conversas é exclusivo do Premium.', ver_curtidas: 'Ver quem curtiu vocês é exclusivo do Premium.', seguidores: 'Ver quem segue vocês é exclusivo do Premium.', video: 'Postar vídeos é exclusivo do Premium.', live: 'Lives (transmitir e assistir) são exclusivas do Premium.' }[acao];
    if (S.me.status === 'pendente') return aviso('Seu perfil ainda está em análise. Assim que for aprovado, vocês poderão usar tudo.');
    telaPremium(txt);
  }
  function nomes(c) { return FL.pessoas(c); }
  function avatar0(c, cls) { return c && c.fotos && c.fotos[0] ? '<img class="' + (cls || 'av') + '" data-foto="' + U.esc(c.fotos[0]) + '">' : '<div class="' + (cls || 'av') + ' semfoto"></div>'; }
  /* 1.8: bolinha verde no canto inferior direito da foto quando o perfil está online (precisa de visto_em no select) */
  function avatar(c, cls) { var d = c && c.id !== (S.me && S.me.id) ? FL.onDot(c) : ''; return d ? '<span class="avw' + (/mini/.test(cls || '') ? ' mini' : '') + '">' + avatar0(c, cls) + d + '</span>' : avatar0(c, cls); }

  /* ================= FEED ================= */
  var SEL_POST = 'id,user_id,oficial,texto,midia,midias,thumb,tipo,visibilidade,revisao,created_at,expira_em,autor:fl_profiles!fl_posts_user_id_fkey(id,apelido,fotos,premium_until,status,tipo,cidade,uf,visto_em),fl_comments(count),fl_post_likes(count),fl_mencoes!fl_mencoes_post_id_fkey(token,alvo,comment_id)';
  /* 1.6: abas "Principal" (feed de sempre) e "Fotos" (grade de todas as fotos que o perfil pode ver) */
  function abasPF(id, nFotos) {
    var a = S[id] || 'principal';
    return '<div class="ptabs" id="' + id + '"><button data-pt="principal" class="' + (a === 'principal' ? 'on' : '') + '">Principal</button>' +
      '<button data-pt="fotos" class="' + (a === 'fotos' ? 'on' : '') + '">Fotos' + (nFotos === undefined ? '' : ' <span class="nf">' + (nFotos === null ? '…' : nFotos) + '</span>') + '</button></div>';
  }
  function ligarAbasPF(id, mostrar) {
    U.$$('#' + id + ' [data-pt]').forEach(function (b) {
      b.onclick = function () { S[id] = b.dataset.pt; U.$$('#' + id + ' [data-pt]').forEach(function (x) { x.classList.toggle('on', x === b); }); mostrar(b.dataset.pt); };
    });
    mostrar(S[id] || 'principal');
  }
  /* 1.7.7: feed com 3 abas — Seguindo | Para você (padrão) | Todos. "Principal | Fotos" agora só no perfil. */
  var FEED_ABAS = [['seguindo', 'Seguindo'], ['paravoce', 'Para você'], ['todos', 'Todos']];
  function abaFeed() {
    var a = S.feedAba || 'paravoce';
    var mn = casca('FireLove', '<div class="ptabs ftabs" id="feedAbas">' + FEED_ABAS.map(function (x) { return '<button data-fa3="' + x[0] + '" class="' + (a === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card compor" id="cmp">' + avatar(S.me) + '<div class="falso">No que você está pensando?</div><button class="s" id="cfo">📷</button></div><div id="fd"><div class="vazio"><span class="spin"></span></div></div>');
    U.$('#cmp').onclick = function () { novaPostagem(); };
    FL.preencher(U.$('#cmp'));
    U.$$('[data-fa3]').forEach(function (b) {
      b.onclick = function () {
        S.feedAba = b.dataset.fa3; U.$$('[data-fa3]').forEach(function (x) { x.classList.toggle('on', x === b); });
        U.$('#fd').innerHTML = '<div class="vazio"><span class="spin"></span></div>'; carregarFeed(U.$('#fd'), null, null, S.feedAba);
      };
    });
    carregarFeed(U.$('#fd'), null, null, a);
  }
  /* ---------- grade de fotos (feed ou de um perfil) ----------
     Só postagens tipo foto que o RLS deixa ver (aprovados, sem bloqueio, "só quem eu sigo" respeitado), mais novas primeiro.
     Paginação por cursor (created_at), 30 por vez, rolagem infinita; miniatura (thumb) quando existe. */
  var GRADE_LOTE = 30;
  function consultaFotos(doCasal) {   /* 1.7.7: no perfil a aba Fotos mostra fotos E vídeos */
    var q = sb.from('fl_posts').select(SEL_POST).in('tipo', doCasal ? ['foto', 'video'] : ['foto']).not('midia', 'is', null).or('revisao.is.null,revisao.neq.rejeitada');
    return doCasal ? q.eq('user_id', doCasal) : q;
  }
  function contarFotos(doCasal) {
    return sb.from('fl_posts').select('id', { count: 'exact', head: true }).in('tipo', ['foto', 'video']).eq('user_id', doCasal).not('midia', 'is', null).or('revisao.is.null,revisao.neq.rejeitada')
      .then(function (r) { return r.error ? null : r.count; });
  }
  function gradeFotos(el, doCasal) {
    var g = { itens: [], fim: false, carregando: null, el: el, doCasal: doCasal };
    el.innerHTML = '<div class="gfotos"></div><div class="gfim"><span class="spin"></span></div>';
    var box = U.$('.gfotos', el), fim = U.$('.gfim', el);
    g.mais = function () {
      if (g.fim) return Promise.resolve();
      if (g.carregando) return g.carregando;
      var q = consultaFotos(doCasal).order('created_at', { ascending: false }).limit(GRADE_LOTE);
      var ult = g.itens[g.itens.length - 1]; if (ult) q = q.lt('created_at', ult.created_at);
      g.carregando = q.then(function (r) {
        g.carregando = null;
        if (r.error) throw r.error;
        var l = (r.data || []).filter(function (p) { return p.autor; });
        if ((r.data || []).length < GRADE_LOTE) g.fim = true;
        var base = g.itens.length;
        g.itens = g.itens.concat(l);
        var h = l.map(function (p, k) { return '<button class="gf" data-gi="' + (base + k) + '" aria-label="Foto de ' + U.esc(p.autor.apelido) + '">' + (p.tipo === 'video' ? '<video data-video="' + U.esc(p.midia) + '" muted playsinline preload="metadata"></video><span class="gf-vid">▶</span>' : '<img loading="lazy" decoding="async" alt="" data-foto="' + U.esc(p.thumb || p.midia) + '">') + FL.espHtml(p.autor.id) + (p.midias && p.midias.length > 1 ? '<span class="gf-multi" title="' + p.midias.length + ' fotos/vídeos" aria-label="' + p.midias.length + ' fotos e vídeos"><i></i></span>' : '') + (p.expira_em ? '<span class="gf-tmp">⏱ ' + FL.resta(p.expira_em) + '</span>' : '') + '</button>'; }).join('');
        box.insertAdjacentHTML('beforeend', h);
        U.$$('.gf:not([data-l])', box).forEach(function (b) { b.dataset.l = '1'; b.onclick = function () { verFotoGrade(g, +b.dataset.gi); }; });
        FL.preencher(box);
        fim.innerHTML = g.fim ? (g.itens.length ? '' : '<div class="vazio">' + (doCasal ? 'Nenhuma foto ainda.' : (S.me.status === 'aprovado' ? 'Nenhuma foto ainda. 📷' : 'As fotos aparecem quando o seu perfil for aprovado.')) + '</div>') : '<button class="s" id="gmais">Carregar mais</button>';
        var bm = U.$('#gmais', fim); if (bm) bm.onclick = function () { g.mais(); };
        if (g.obs && !g.fim) { g.obs.unobserve(fim); g.obs.observe(fim); }   /* o sentinela pode continuar na tela: observar de novo dispara outra checagem */
      }).catch(function (e) { g.carregando = null; fim.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
      return g.carregando;
    };
    if (window.IntersectionObserver) {
      g.obs = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; }) && document.body.contains(el) && !el.hidden) g.mais(); }, { rootMargin: '600px 0px' });
      g.obs.observe(fim);
    }
    g.mais();
    return g;
  }
  /* visualizador da grade (aba Fotos do perfil).
     1.9.2 (pedido do dono): abre IGUAL A UM POST DO FEED — o mesmo cartão (postCard + ligarPosts): foto inteira, botão de reagir
     (❤️ / segurar = barra; número = Ver curtidas) e "💬 N comentários"; os comentários só abrem ao tocar nesse botão (embaixo, como no feed).
     Tocar na foto = tela cheia do feed (FL.verFoto / FL.verMidias). ‹ › no topo, setas do teclado ou arrastar a mídia para os lados troca
     de post; ✕ / Esc / Voltar do Android fecha. */
  function verFotoGrade(g, i) {
    var v = document.createElement('div'); v.className = 'fv fv-feed';
    document.body.appendChild(v);
    var tecla = function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (MODAIS[MODAIS.length - 1] !== m || document.querySelector('.visor')) return;   /* outra janela (menu, Curtidas, tela cheia) por cima */
      if (e.key === 'ArrowRight') ir(1); else if (e.key === 'ArrowLeft') ir(-1); else if (e.key === 'Escape') m.fechar();
    };
    var m = { el: v, fechar: function () { if (v.parentNode) v.parentNode.removeChild(v); document.removeEventListener('keydown', tecla); var k = MODAIS.indexOf(m); if (k >= 0) MODAIS.splice(k, 1); } };
    MODAIS.push(m);
    document.addEventListener('keydown', tecla);
    function ir(d) {
      var n = i + d;
      if (n < 0) return;
      if (n >= g.itens.length) { if (g.fim) return; return g.mais().then(function () { if (n < g.itens.length) { i = n; desenhar(); } }); }
      i = n; desenhar();
    }
    function desenhar() {
      var p = g.itens[i], nl = (p.fl_post_likes[0] || {}).count || 0;
      rxSemear('post', p.id, nl);
      v.innerHTML = '<div class="fv-top"><button class="fv-x" aria-label="Fechar">✕</button><b class="fv-tt">Fotos</b>' +
        '<button class="fv-a fv-p" aria-label="Anterior"' + (i > 0 ? '' : ' disabled') + '>‹</button><span class="fv-n">' + (i + 1) + (g.fim ? '/' + g.itens.length : '') + '</span>' +
        '<button class="fv-a fv-s" aria-label="Próxima"' + (i < g.itens.length - 1 || !g.fim ? '' : ' disabled') + '>›</button></div>' +
        '<div class="fv-corpo">' + postCard(p) + '</div>' + (v.dataset.espAv ? '' : FL.espAvisoHtml(p.autor.id));
      if (FL.espAtivo(p.autor.id)) v.dataset.espAv = '1';
      v.scrollTop = 0;
      FL.preencher(v);
      ligarPosts(v, [p], null, function () { m.fechar(); if (g.obs) g.obs.disconnect(); gradeFotos(g.el, g.doCasal); });   /* apagou pelo ⋯: refaz a grade */
      U.$('.fv-x', v).onclick = m.fechar;
      U.$('.fv-p', v).onclick = function () { ir(-1); };
      U.$('.fv-s', v).onclick = function () { ir(1); };
      if (!RXC.post[p.id] || !RXC.post[p.id].ok) { var pid0 = p.id; rxResumo([pid0]).then(function () { rxSync('post', pid0); }).catch(function () {}); }
      /* arrastar a mídia para os lados = outro post (no carrossel, só depois do último/antes do 1º item) */
      var im = U.$('.post .pmid, .post .car, .post .esp-box, .post .wm-v', v); if (!im) return;
      var x0 = null, y0 = 0, cv = null, sl0 = 0;
      im.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; cv = e.target.closest && e.target.closest('.car-v'); sl0 = cv ? cv.scrollLeft : 0; }, { passive: true });
      im.addEventListener('touchend', function (e) {
        if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
        if (!(Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3)) return;
        if (cv && (dx < 0 ? sl0 < cv.scrollWidth - cv.clientWidth - 4 : sl0 > 4)) return;
        e.preventDefault();   /* não vira "toque" (não abre a tela cheia) */
        ir(dx < 0 ? 1 : -1);
      });
      var nx = g.itens[i + 1]; if (nx) FL.urls([nx.midia]);   /* pré-carrega a próxima */
    }
    desenhar();
    return m;
  }
  /* 1.9.2: fecha visualizadores/janelas abertos antes de abrir um perfil (no feed não há nenhum: não muda nada) */
  function fecharModais() { for (var k = 0; k < 8 && MODAIS.length; k++) { var n0 = MODAIS.length; try { MODAIS[MODAIS.length - 1].fechar(); } catch (er) {} if (MODAIS.length === n0) MODAIS.pop(); } }
  /* lista de posts (feed geral ou de um casal) */
  /* modo: 'todos' (padrão, mais recentes) | 'seguindo' (só quem eu sigo) | 'paravoce' (RPC fl_feed_para_voce) | 'post:<id>' (1 postagem) */
  function carregarFeed(el, doCasal, lim, modo) {
    lim = lim || S.feedLim; modo = doCasal ? 'todos' : (modo || 'todos');
    var meu = el.flReq = (el.flReq || 0) + 1;   /* 1.8.8: trocar de aba durante o carregamento — a resposta antiga não sobrescreve a nova */
    var base = sb.from('fl_posts').select(SEL_POST), ordem = null, prep;
    if (/^post:/.test(modo)) prep = Promise.resolve(base.eq('id', modo.slice(5)));
    else if (modo === 'seguindo') prep = sb.from('fl_follows').select('followed').eq('follower', S.me.id).limit(2000).then(function (r) {
      var ids = (r.data || []).map(function (x) { return x.followed; });
      if (!ids.length) return null;
      return base.in('user_id', ids).order('created_at', { ascending: false }).limit(lim);
    });
    else if (modo === 'paravoce') prep = sb.rpc('fl_feed_para_voce', { p_lim: lim, p_off: 0 }).then(function (r) {
      if (r.error) throw r.error;
      ordem = (r.data || []).map(function (x) { return typeof x === 'string' ? x : (x.fl_feed_para_voce || x.id); });
      return ordem.length ? base.in('id', ordem) : null;
    });
    else { var q = base.order('created_at', { ascending: false }).limit(lim); if (doCasal) q = q.eq('user_id', doCasal); prep = Promise.resolve(q); }
    prep.then(function (q) { return q ? q : { data: [] }; }).then(function (r) {
      if (el.flReq !== meu) return;
      if (r.error) throw r.error;
      var ps = (r.data || []).filter(function (p) { if (p.oficial) p.autor = admAutor(); return p.autor; });   /* 1.8.9: postagem oficial do ADM (só aparece em Todos/post aberto) */
      if (ordem) { var pos = {}; ordem.forEach(function (id, k) { pos[id] = k; }); ps.sort(function (a, b) { return pos[a.id] - pos[b.id]; }); }
      if (!ps.length) {
        el.innerHTML = '<div class="vazio">' + (doCasal ? 'Nenhuma postagem ainda.' : /^post:/.test(modo) ? 'Esta postagem não está mais disponível.' : S.me.status !== 'aprovado' ? 'O feed aparece quando o perfil for aprovado. Vocês já podem postar.' :
          modo === 'seguindo' ? 'Nada aqui ainda. Siga perfis para ver as postagens deles nesta aba — veja sugestões em <b>Para você</b>.' : 'Nada no feed ainda. Seja o primeiro a postar! 🔥') + '</div>';
        return;
      }
      return rxCarregarPosts(ps).then(function () {
        if (el.flReq !== meu) return;
        var curti = {}; ps.forEach(function (p) { curti[p.id] = rxEst('post', p.id).m; });
        el.innerHTML = ps.map(function (p) { return postCard(p, curti[p.id]); }).join('') + (ps.length >= lim && !/^post:/.test(modo) ? '<button class="b b2" id="mais">Carregar mais</button>' : '');
        FL.preencher(el);
        ligarPosts(el, ps, curti, function () { carregarFeed(el, doCasal, lim, modo); });
        if (U.$('#mais', el)) U.$('#mais', el).onclick = function () { carregarFeed(el, doCasal, lim + 20, modo); };
      });
    }).catch(function (e) { if (el.flReq === meu) el.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }
  /* ================= 1.7.7: MARCAR PESSOAS COM @ =================
     Texto guarda "@Apelido_Com_Underscore". O servidor (gatilho fl_mencionar) resolve, filtra (bloqueio, banido, quem não vê o post)
     e grava fl_mencoes (link) + fl_notificacoes (aviso). Aqui: o link (só para menções gravadas) e as sugestões ao digitar "@". */
  function tokenApelido(ap) { return String(ap || '').trim().replace(/\s+/g, '_'); }
  function mencoesHtml(txt, mens) {
    var mapa = {}; (mens || []).forEach(function (m) { mapa[String(m.token).toLowerCase()] = m.alvo; });
    var out = '', i = 0, rx = /@([^\s@]+)/g, m;
    txt = String(txt || '');
    while ((m = rx.exec(txt))) {
      var tok = m[1], base = tok.replace(/[.,!?;:)\]}"'…]+$/, ''), resto = tok.slice(base.length), alvo = mapa[base.toLowerCase()];
      out += U.esc(txt.slice(i, m.index));
      out += alvo ? '<a href="#" class="mencao" data-perfil="' + U.esc(alvo) + '">@' + U.esc(base) + '</a>' + U.esc(resto) : U.esc(m[0]);
      i = m.index + m[0].length;
    }
    return out + U.esc(txt.slice(i));
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.mencao[data-perfil]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    var id = a.dataset.perfil;
    for (var k = 0; k < 6 && MODAIS.length; k++) { var n0 = MODAIS.length; try { MODAIS[MODAIS.length - 1].fechar(); } catch (er) {} if (MODAIS.length === n0) MODAIS.pop(); }   /* fecha visualizador/janelas por cima */
    if (id === S.me.id) { S.pilha = []; abrirAba('perfil'); } else irPara(function () { verCasal(id); });
  }, true);
  /* 1.9.0: tocar na FOTO ou no NOME de quem comentou abre o perfil (mesma tela de sempre; fecha visualizador/janelas por cima,
     a seta ‹ volta). Comentário OFICIAL do ADM não tem link. Bloqueio/banido: verCasal mostra "Este perfil não está disponível." (RLS). */
  function abrirPerfilCom(e) {
    var a = e.target.closest && e.target.closest('[data-perfil-com]'); if (!a) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); e.stopPropagation();
    var id = a.dataset.perfilCom; if (!id) return;
    for (var k = 0; k < 6 && MODAIS.length; k++) { var n0 = MODAIS.length; try { MODAIS[MODAIS.length - 1].fechar(); } catch (er) {} if (MODAIS.length === n0) MODAIS.pop(); }
    if (id === S.me.id) { S.pilha = []; abrirAba('perfil'); } else irPara(function () { verCasal(id); });
  }
  document.addEventListener('click', abrirPerfilCom, true);
  document.addEventListener('keydown', abrirPerfilCom, true);
  /* 1.8.8: VER QUEM CURTIU uma postagem. O coração continua curtindo/descurtindo; o NÚMERO (.lkn[data-qc]) — no feed, na Postagem,
     no visualizador da aba Fotos e o botão "Ver curtidas" da tela cheia — abre a lista. Todos que veem o post (Free e Premium).
     RPC fl_quem_curtiu (security definer): confere se eu vejo o post (mesma regra do RLS) e tira bloqueio (2 sentidos) e banidos. */
  function abrirQC(e) {
    var b = e.target.closest && e.target.closest('.lkn[data-qc]'); if (!b) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); e.stopPropagation();
    verCurtidas(b.dataset.qc);
  }
  document.addEventListener('click', abrirQC, true);
  document.addEventListener('keydown', abrirQC, true);
  /* ================= 1.9.0: REAÇÕES (estilo Facebook/WhatsApp) =================
     Toque rápido no coração = ❤️ Amei / tirar (igual à curtida de sempre). SEGURAR ~450 ms (celular) ou passar o mouse / botão direito
     (PC) abre a barra: deslizar o dedo escolhe, soltar confirma; tocar na reação que já é a sua tira; outra troca. Posts (feed 3 abas,
     Postagem, visualizador da aba Fotos, tela cheia) e comentários/respostas, inclusive postagem/comentário OFICIAL. Servidor: RPC
     fl_reagir / fl_reagir_com (RLS de sempre + bloqueio), fl_reacoes_resumo (contagem por reação + a minha). Chaves em FL.REACOES. */
  var RXC = { post: {}, com: {} };   /* id -> { m: minha reação | null, c: { chave: n }, ok: veio do servidor } */
  function rxEst(kind, id) { return RXC[kind][id] || (RXC[kind][id] = { m: null, c: {} }); }
  function rxSemear(kind, id, total, minha) {   /* só o total (sem resumo): conta como ❤️ */
    var e = RXC[kind][id]; if (e && e.ok) return e;
    e = { m: minha || (e && e.m) || null, c: {} }; if (total) e.c.amei = total; if (e.m && !total) e.c[e.m] = 1;
    return (RXC[kind][id] = e);
  }
  function rxResumo(posts, coms) {
    posts = posts && posts.length ? posts : null; coms = coms && coms.length ? coms : null;
    if (!posts && !coms) return Promise.resolve();
    return sb.rpc('fl_reacoes_resumo', { p_posts: posts || [], p_coms: coms || [] }).then(function (r) {
      if (r.error) throw r.error;
      var d = r.data || {};
      (posts || []).forEach(function (id) { RXC.post[id] = { m: (d.minhas_posts || {})[id] || null, c: (d.posts || {})[id] || {}, ok: true }; });
      (coms || []).forEach(function (id) { RXC.com[id] = { m: (d.minhas_coms || {})[id] || null, c: (d.coms || {})[id] || {}, ok: true }; });
    });
  }
  function rxCarregarPosts(ps) {
    var ids = ps.map(function (p) { return p.id; });
    return rxResumo(ids).catch(function () {   /* servidor sem 1.9.0: só ❤️ */
      return sb.from('fl_post_likes').select('post_id').eq('user_id', S.me.id).in('post_id', ids).then(function (rl) {
        var eu = {}; (rl.data || []).forEach(function (x) { eu[x.post_id] = 'amei'; });
        ps.forEach(function (p) { delete RXC.post[p.id]; rxSemear('post', p.id, (p.fl_post_likes[0] || {}).count || 0, eu[p.id]); });
      });
    });
  }
  function rxCarregarComs(l) {
    var ids = l.map(function (c) { return c.id; });
    return rxResumo(null, ids).catch(function () {
      return (ids.length ? sb.from('fl_comment_likes').select('comment_id').eq('user_id', S.me.id).in('comment_id', ids) : Promise.resolve({ data: [] })).then(function (rk) {
        var eu = {}; (rk.data || []).forEach(function (x) { eu[x.comment_id] = 'amei'; });
        l.forEach(function (c) { delete RXC.com[c.id]; rxSemear('com', c.id, (c.fl_comment_likes && c.fl_comment_likes[0] || {}).count || 0, eu[c.id]); });
      });
    });
  }
  function rxTopHtml(c) { return FL.rxTop(c).map(function (k) { return FL.rxIcone(k, 'mini'); }).join(''); }
  function rxMeHtml(m) { return m ? FL.rxIcone(m) : '<span class="rx-ic rx-vazio" aria-hidden="true">🤍</span>'; }
  function rxRotulo(e, oque) { return e.m ? 'Sua reação: ' + FL.rx(e.m).l + '. Toque para tirar; segure para trocar' : 'Curtir ' + oque + ' (segure para escolher uma reação)'; }
  function rxPostInner(id, e, semN) {
    return '<span class="rx-me">' + rxMeHtml(e.m) + '</span>' + (semN ? '' : '<span class="rx-top">' + rxTopHtml(e.c) + '</span><span class="lkn" data-qc="' + id + '" role="button" tabindex="0" aria-label="Ver quem curtiu">' + FL.rxTotal(e.c) + '</span>');
  }
  function rxComInner(e) { var n = FL.rxTotal(e.c); return '<i class="rx-me">' + rxMeHtml(e.m) + '</i><span class="rx-cn">' + (n ? '<span class="rx-top">' + rxTopHtml(e.c) + '</span><b>' + n + '</b>' : '') + '</span>'; }
  function rxBtnPost(id, attrs, cls, semN) {
    var e = rxEst('post', id);
    return '<button type="button" ' + (attrs || '') + ' data-rx-post="' + id + '" class="rx-b' + (e.m ? ' on' : '') + (cls ? ' ' + cls : '') + '" aria-pressed="' + !!e.m + '" title="' + U.esc(rxRotulo(e, 'a postagem')) + '">' + rxPostInner(id, e, semN) + '</button>';
  }
  function rxBtnCom(id) {
    var e = rxEst('com', id);
    return '<button type="button" class="clk rx-b' + (e.m ? ' on' : '') + '" data-cl="' + id + '" data-rx-com="' + id + '" aria-pressed="' + !!e.m + '" aria-label="' + U.esc(rxRotulo(e, 'o comentário')) + '">' + rxComInner(e) + '</button>';
  }
  function rxChipInner(e) { var n = FL.rxTotal(e.c); return (n ? '<span class="rx-top">' + rxTopHtml(e.c) + '</span>' : '❤️') + ' ' + n + ' · Ver curtidas'; }
  function rxSync(kind, id, pop) {
    var e = rxEst(kind, id), sel = kind === 'post' ? '[data-rx-post="' + id + '"]' : '[data-rx-com="' + id + '"]';
    U.$$(sel).forEach(function (b) {
      b.classList.toggle('on', !!e.m); b.setAttribute('aria-pressed', String(!!e.m));
      if (kind === 'post') b.title = rxRotulo(e, 'a postagem'); else b.setAttribute('aria-label', rxRotulo(e, 'o comentário'));
      b.innerHTML = kind === 'post' ? rxPostInner(id, e, b.classList.contains('rx-semn')) : rxComInner(e);
      if (pop) { var me = U.$('.rx-me', b); if (me) { me.classList.add('pop'); setTimeout(function () { me.classList.remove('pop'); }, 450); } }
    });
    if (kind === 'post') U.$$('.visor-lk[data-qc="' + id + '"]').forEach(function (c) { c.innerHTML = rxChipInner(e); });
  }
  var RX_FILA = {};
  function rxAplicar(kind, id, nova) {
    if (!S.me || S.me.status !== 'aprovado') return aviso('Curtir fica liberado quando o perfil for aprovado.');
    var e = rxEst(kind, id); nova = nova || null;
    if (nova === e.m) return;
    var antes = { m: e.m, c: JSON.parse(JSON.stringify(e.c)) };
    if (e.m) { e.c[e.m] = Math.max(0, (e.c[e.m] || 0) - 1); if (!e.c[e.m]) delete e.c[e.m]; }
    if (nova) e.c[nova] = (e.c[nova] || 0) + 1;
    e.m = nova; rxSync(kind, id, true);
    var ch = kind + ':' + id, seq = ((RX_FILA[ch] || {}).seq || 0) + 1;
    var ant = (RX_FILA[ch] || {}).p || Promise.resolve();
    var p = ant.then(function () {   /* em fila: toques rápidos chegam ao banco na ordem */
      return kind === 'post' ? sb.rpc('fl_reagir', { p_post: id, p_reacao: nova }) : sb.rpc('fl_reagir_com', { p_com: id, p_reacao: nova });
    }).then(function (r) {
      if (r.error) { if (RX_FILA[ch].seq === seq) { e.m = antes.m; e.c = antes.c; rxSync(kind, id); } aviso(FL.erro(r.error)); return; }
      if (RX_FILA[ch].seq !== seq) return;   /* outro toque já está a caminho */
      var d = r.data || {}; e.m = d.minha || null; e.c = d.contagem || {}; e.ok = true; rxSync(kind, id);
    }, function () {});
    RX_FILA[ch] = { seq: seq, p: p };
  }
  /* barra de reações */
  var RXB = null, RXP = null, RX_SEM_CLIQUE = 0, RX_HOV = null, RX_SAI = null;
  function rxBtnDe(t) { return t && t.closest ? t.closest('[data-rx-post],[data-rx-com]') : null; }
  function rxFechar() {
    if (!RXB) return; var b = RXB.bar; RXB = null;
    b.classList.add('saindo'); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 130);
  }
  function rxAbrir(btn, modo) {
    rxFechar(); clearTimeout(RX_HOV); clearTimeout(RX_SAI);
    var kind = btn.dataset.rxPost ? 'post' : 'com', id = btn.dataset.rxPost || btn.dataset.rxCom, e = rxEst(kind, id);
    var bar = document.createElement('div'); bar.className = 'rx-bar'; bar.setAttribute('role', 'menu'); bar.setAttribute('aria-label', 'Reações');
    bar.innerHTML = FL.REACOES.map(function (r, i) {   /* 1.9.1: 18 reações em 2 linhas (grade de 9; r.f = 2 = 2ª linha) */
      return '<button type="button" class="rx-i' + (r.f === 2 ? ' rx-l2' : '') + (e.m === r.k ? ' atual' : '') + '" data-k="' + r.k + '" role="menuitem" aria-label="' + r.l + '" style="animation-delay:' + (i * 14) + 'ms">' + FL.rxIcone(r.k) + '<em>' + r.l + '</em></button>';
    }).join('');
    document.body.appendChild(bar);
    var rb = btn.getBoundingClientRect(), bw = bar.offsetWidth, bh = bar.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var x = Math.min(Math.max(6, rb.left + Math.min(rb.width, 60) / 2 - 30), vw - bw - 6); if (x < 6) x = 6;
    var y = rb.top - bh - 12; if (y < 60) y = Math.min(rb.bottom + 12, vh - bh - 8);
    bar.style.left = x + 'px'; bar.style.top = y + 'px';
    RXB = { bar: bar, btn: btn, kind: kind, id: id, modo: modo, sel: null, top: rb.top };
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (er) {}
  }
  function rxMarcar(x, y) {
    var o = RXB; if (!o) return; var br = o.bar.getBoundingClientRect(), k = null;
    /* 1.9.1: 2 linhas — na coluna do dedo, a linha mais perto na vertical (acima da barra = 1ª, abaixo = 2ª). Posição sem o
       "crescer" (offset*), senão o ícone escolhido invade a coluna vizinha */
    if (y > br.top - 80 && y < br.bottom + 40) {
      var bd = 1e9;
      U.$$('.rx-i', o.bar).forEach(function (b) {
        var l = br.left + o.bar.clientLeft + b.offsetLeft - o.bar.scrollLeft, t = br.top + o.bar.clientTop + b.offsetTop, w = b.offsetWidth, h = b.offsetHeight;
        if (x >= l - 1.5 && x < l + w + 1.5) { var dy = Math.abs(y - (t + h / 2)); if (dy < bd) { bd = dy; k = b.dataset.k; } }
      });
    }
    if (k !== o.sel) {
      o.sel = k; U.$$('.rx-i', o.bar).forEach(function (b) { b.classList.toggle('sel', b.dataset.k === k); });
      try { if (k && navigator.vibrate) navigator.vibrate(5); } catch (er) {}
    }
    o.bar.classList.toggle('escolhendo', !!k);
  }
  function RXP_MOVEU(p) { return !!p.moveu; }
  function rxEscolher(k) {
    var o = RXB; if (!o) return; var e = rxEst(o.kind, o.id);
    rxFechar(); rxAplicar(o.kind, o.id, e.m === k ? null : k);
  }
  document.addEventListener('pointerdown', function (ev) {
    var btn = rxBtnDe(ev.target), naBarra = ev.target.closest && ev.target.closest('.rx-bar');
    if (RXB && !naBarra && btn !== RXB.btn) rxFechar();
    clearTimeout(RX_HOV);
    if (!btn || naBarra || (ev.button && ev.button > 0) || (ev.target.closest && ev.target.closest('.lkn'))) return;
    if (RXP) clearTimeout(RXP.tm);
    var p = RXP = { btn: btn, x0: ev.clientX, y0: ev.clientY, aberto: false };
    p.tm = setTimeout(function () { if (RXP !== p) return; p.aberto = true; rxAbrir(btn, 'segurar'); }, 450);
  }, true);
  document.addEventListener('pointermove', function (ev) {
    if (!RXP) return;
    if (!RXP.aberto) { if (Math.abs(ev.clientX - RXP.x0) > 10 || Math.abs(ev.clientY - RXP.y0) > 10) { clearTimeout(RXP.tm); RXP = null; } return; }
    RXP.moveu = true; rxMarcar(ev.clientX, ev.clientY);
  }, true);
  document.addEventListener('pointerup', function (ev) {
    if (!RXP) return; clearTimeout(RXP.tm);
    var p = RXP; RXP = null;
    if (!p.aberto) return;   /* toque rápido: o click cuida */
    RX_SEM_CLIQUE = Date.now();
    if (RXB) { if (RXP_MOVEU(p)) rxMarcar(ev.clientX, ev.clientY); if (RXB.sel) rxEscolher(RXB.sel); else RXB.modo = 'toque'; }   /* soltou fora: a barra fica para tocar */
  }, true);
  document.addEventListener('pointercancel', function () { if (!RXP) return; clearTimeout(RXP.tm); if (RXP.aberto) { RX_SEM_CLIQUE = Date.now(); if (RXB) RXB.modo = 'toque'; } RXP = null; }, true);
  document.addEventListener('touchmove', function (ev) { if (RXP && RXP.aberto && ev.cancelable) ev.preventDefault(); }, { passive: false, capture: true });   /* deslizando na barra: a tela não rola */
  document.addEventListener('contextmenu', function (ev) {
    var btn = rxBtnDe(ev.target), naBarra = ev.target.closest && ev.target.closest('.rx-bar');
    if (!btn && !naBarra) return;
    ev.preventDefault();
    if (naBarra || (RXP && RXP.aberto) || (RXB && RXB.btn === btn)) return;
    if (RXP) { clearTimeout(RXP.tm); RXP = null; }
    RX_SEM_CLIQUE = Date.now();
    rxAbrir(btn, 'toque');   /* PC: botão direito; Android: o toque longo também chega aqui */
  }, true);
  document.addEventListener('click', function (ev) {
    var it = ev.target.closest && ev.target.closest('.rx-bar .rx-i');
    if (it) { ev.preventDefault(); ev.stopPropagation(); rxEscolher(it.dataset.k); return; }
    var btn = rxBtnDe(ev.target); if (!btn) return;
    if (ev.target.closest('.lkn')) return;   /* número = lista de quem curtiu (abrirQC) */
    ev.preventDefault(); ev.stopPropagation();
    if (Date.now() - RX_SEM_CLIQUE < 700) return;
    var kind = btn.dataset.rxPost ? 'post' : 'com', id = btn.dataset.rxPost || btn.dataset.rxCom, e = rxEst(kind, id);
    rxFechar();
    rxAplicar(kind, id, e.m ? null : 'amei');
  }, true);
  document.addEventListener('pointerover', function (ev) {   /* PC: passar o mouse abre a barra */
    if (ev.pointerType !== 'mouse') return;
    var btn = rxBtnDe(ev.target), naBarra = ev.target.closest && ev.target.closest('.rx-bar');
    if (btn || naBarra) clearTimeout(RX_SAI);
    if (!btn || RXB || RXP || (ev.target.closest && ev.target.closest('.lkn'))) return;
    clearTimeout(RX_HOV);
    RX_HOV = setTimeout(function () { if (!RXB && !RXP && btn.matches(':hover') && document.body.contains(btn)) rxAbrir(btn, 'mouse'); }, 650);
  });
  document.addEventListener('pointerout', function (ev) {
    if (ev.pointerType !== 'mouse') return;
    var de = rxBtnDe(ev.target) || (ev.target.closest && ev.target.closest('.rx-bar')); if (!de) return;
    var rt = ev.relatedTarget, para = rt && rt.closest && (rxBtnDe(rt) || rt.closest('.rx-bar'));
    if (para) return;
    clearTimeout(RX_HOV);
    if (RXB && RXB.modo === 'mouse') RX_SAI = setTimeout(rxFechar, 450);
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && RXB) { ev.stopPropagation(); rxFechar(); } }, true);
  window.addEventListener('scroll', function () {   /* rolou de verdade (o botão saiu do lugar) = fecha */
    if (!RXB || RXP) return;
    var t = RXB.btn.getBoundingClientRect().top; if (!document.body.contains(RXB.btn) || Math.abs(t - RXB.top) > 40) rxFechar();
  }, true);
  window.FLRX = {
    visor: function (post) {   /* tela cheia: botão de reagir + "top 3 · N · Ver curtidas" */
      if (!RXC.post[post] || !RXC.post[post].ok) {
        var c = document.querySelector('.lkn[data-qc="' + String(post).replace(/"/g, '') + '"]'); rxSemear('post', post, c ? (+c.textContent || 0) : 0);
        rxResumo([post]).then(function () { rxSync('post', post); }).catch(function () {});
      }
      return '<div class="visor-rx">' + rxBtnPost(post, '', 'rx-semn visor-rxb', true) + '<button type="button" class="visor-lk lkn" data-qc="' + U.esc(post) + '" aria-label="Ver quem curtiu">' + rxChipInner(rxEst('post', post)) + '</button></div>';
    }
  };
  function verCurtidas(post) {
    var POR = 50, off = 0, lista = [], filtro = null, cont = null, req = 0;   /* 1.9.0: reação de cada pessoa + filtro por reação */
    var m = modal('<div class="qc-chips" id="qcch"></div><div id="qcl"><div class="vazio"><span class="spin"></span></div></div>', { titulo: 'Curtidas' });
    m.el.classList.add('folha'); m.el.setAttribute('data-quem-curtiu', post);
    var box = U.$('#qcl', m.el), chips = U.$('#qcch', m.el);
    function linha(c) {
      return '<div class="conv qc-i" data-id="' + U.esc(c.id) + '" data-rx="' + U.esc(c.reacao || 'amei') + '" role="button" tabindex="0">' + avatar(c) + '<div class="t"><b>' + U.esc(c.apelido) + FL.estrela(c) + '</b><span>' + FL.linhaTipo(c) + '</span></div><i class="qc-h">' + FL.rxIcone(c.reacao || 'amei') + '</i></div>';
    }
    function desenharChips() {
      if (!cont) { chips.innerHTML = ''; return; }
      var ks = FL.rxTop(cont, 20), tot = FL.rxTotal(cont);
      chips.innerHTML = tot ? '<button type="button" class="qc-chip' + (filtro ? '' : ' on') + '" data-f="">Todos <b>' + tot + '</b></button>' + ks.map(function (k) {
        return '<button type="button" class="qc-chip' + (filtro === k ? ' on' : '') + '" data-f="' + k + '" aria-label="' + FL.rx(k).l + ': ' + cont[k] + '">' + FL.rxIcone(k) + ' <b>' + cont[k] + '</b></button>';
      }).join('') : '';
      U.$$('.qc-chip', chips).forEach(function (b) {
        b.onclick = function () { var f = b.dataset.f || null; if (f === filtro) return; filtro = f; off = 0; lista = []; desenharChips(); box.innerHTML = '<div class="vazio"><span class="spin"></span></div>'; buscar(); };
      });
    }
    function desenhar(mais) {
      box.innerHTML = lista.length ? '<div class="qc-lst">' + lista.map(linha).join('') + '</div>' + (mais ? '<button class="b b2" id="qcmais">Ver mais</button>' : '')
        : '<div class="vazio qc-vazio">Ninguém curtiu ainda.</div>';
      FL.preencher(box);
      U.$$('.qc-i', box).forEach(function (d) {
        d.onclick = d.onkeydown = function (ev) {
          if (ev.type === 'keydown' && ev.key !== 'Enter') return;
          var id = d.dataset.id;
          for (var k = 0; k < 8 && MODAIS.length; k++) { var n0 = MODAIS.length; try { MODAIS[MODAIS.length - 1].fechar(); } catch (er) {} if (MODAIS.length === n0) MODAIS.pop(); }   /* fecha a lista e o visualizador por baixo */
          if (id === S.me.id) { S.pilha = []; abrirAba('perfil'); } else irPara(function () { verCasal(id); });
        };
      });
      if (U.$('#qcmais', box)) U.$('#qcmais', box).onclick = function () { this.disabled = true; this.innerHTML = '<span class="spin"></span>'; buscar(); };
    }
    function buscar() {
      var meu = ++req, arg = { p_post: post, p_limit: POR, p_offset: off }; if (filtro) arg.p_reacao = filtro;
      sb.rpc('fl_quem_curtiu', arg).then(function (r) {
        if (r.error) throw r.error;
        if (meu !== req) return;
        var d = r.data || {}, l = d.lista || [];
        off += l.length; lista = lista.concat(l);
        if (d.contagem) { cont = d.contagem; desenharChips(); }
        if (document.body.contains(m.el)) desenhar(!!d.mais);
      }).catch(function (e) { if (meu === req && document.body.contains(m.el)) box.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
    }
    buscar();
    return m;
  }
  function escLike(t) { return String(t).replace(/[\\%_*]/g, function (c) { return '\\' + c; }); }
  function ligarMencao(inp) {
    if (!inp || inp.dataset.mencao) return; inp.dataset.mencao = '1';
    var box = document.createElement('div'); box.className = 'msug'; box.hidden = true;
    var ancora = inp.closest('.cin') || inp; ancora.parentNode.insertBefore(box, ancora.nextSibling);
    var tm = null, seq = 0, atual = null;
    function achar() {
      var p = inp.selectionStart == null ? inp.value.length : inp.selectionStart, antes = inp.value.slice(0, p);
      var m = /(^|[\s(])@([^\s@]{0,30})$/.exec(antes);
      return m ? { ini: p - m[2].length - 1, fim: p, termo: m[2] } : null;
    }
    function fechar() { box.hidden = true; box.innerHTML = ''; atual = null; }
    function buscar() {
      var a = achar(); if (!a) return fechar();
      atual = a; var meu = ++seq, termo = a.termo.replace(/_/g, ' ').trim();
      var q = sb.from('fl_profiles').select('id,apelido,fotos,cidade,uf,premium_until,status').neq('id', S.me.id).eq('status', 'aprovado');
      var pr = termo ? q.ilike('apelido', '%' + escLike(termo) + '%').order('apelido').limit(6)
        : sb.from('fl_follows').select('followed').eq('follower', S.me.id).limit(50).then(function (r) {
          var ids = (r.data || []).map(function (x) { return x.followed; });
          return ids.length ? q.in('id', ids).order('apelido').limit(6) : q.order('created_at', { ascending: false }).limit(6);
        });
      Promise.resolve(pr).then(function (r) {
        if (meu !== seq) return;
        var l = (r && r.data) || [];
        if (termo) { var t = termo.toLowerCase(); l.sort(function (x, y) { return (x.apelido.toLowerCase().indexOf(t) === 0 ? 0 : 1) - (y.apelido.toLowerCase().indexOf(t) === 0 ? 0 : 1); }); }
        if (!l.length) { box.innerHTML = '<div class="msug-vazio">Nenhum perfil encontrado</div>'; box.hidden = false; return; }
        box.innerHTML = l.map(function (c) { return '<button type="button" class="msug-i" data-ap="' + U.esc(c.apelido) + '">' + avatar(c, 'av mini') + '<span><b>@' + U.esc(tokenApelido(c.apelido)) + '</b><small>' + U.esc([c.cidade, c.uf].filter(Boolean).join('/')) + '</small></span></button>'; }).join('');
        box.hidden = false; FL.preencher(box);
        U.$$('.msug-i', box).forEach(function (b) {
          b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); });   /* não fecha o teclado */
          b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
          b.onclick = function () {
            var a2 = atual || achar(); if (!a2) return fechar();
            var ins = '@' + tokenApelido(b.dataset.ap) + ' ', v = inp.value;
            inp.value = v.slice(0, a2.ini) + ins + v.slice(a2.fim);
            var pos = a2.ini + ins.length;
            try { inp.focus({ preventScroll: true }); inp.setSelectionRange(pos, pos); } catch (er) {}
            fechar();
            try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) {}
          };
        });
      }).catch(function () { fechar(); });
    }
    function agendar() { clearTimeout(tm); if (!achar()) return fechar(); tm = setTimeout(buscar, 160); }
    inp.addEventListener('input', agendar);
    inp.addEventListener('keyup', function (e) { if (/Arrow|Home|End/.test(e.key)) agendar(); });
    inp.addEventListener('click', agendar);
    inp.addEventListener('blur', function () { setTimeout(fechar, 250); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !box.hidden) { e.stopPropagation(); fechar(); } });
  }
  /* ---- avisos (notificações) ----
     1.7.7: @menções; 1.8: respostas; 1.8.6: TODOS os avisos — mensagem, curtida (foto/vídeo/post), curtida no comentário, comentário
     no post, resposta, menção, novo seguidor, curtida no perfil. O banco cria (gatilhos), agrupa (qtd: várias mensagens/comentários
     da mesma pessoa = 1 aviso), não repete curtida/seguir (curtir-descurtir-curtir = 1 aviso), não avisa a si mesmo nem com bloqueio
     e respeita os tipos desligados (ADM e usuário). Free não vê QUEM curtiu o perfil / seguiu (se não for mútuo) / mandou mensagem
     (regra do Premium): o aviso chega sem nome (anonimo). Sino = não lidos; tocar abre o lugar e marca como lido. */
  var AV_SEL = 'id,tipo,qtd,anonimo,oficial,reacao,post_id,comment_id,lida_em,created_at,de_id,de:fl_profiles!fl_notificacoes_de_id_fkey(id,apelido,fotos,premium_until,status,visto_em),post:fl_posts(tipo,midias)';
  var AV_TIPOS = [['mensagem', '💬', 'Mensagens novas no chat'], ['curtida', '❤️', 'Curtidas nas suas fotos, vídeos e postagens'], ['comentario', '💭', 'Comentários nas suas postagens'],
    ['curtida_com', '👍', 'Curtidas nos seus comentários'], ['resposta', '↩️', 'Respostas aos seus comentários'], ['mencao', '@', 'Quando marcarem vocês com @'],
    ['seguidor', '👥', 'Novos seguidores'], ['curtida_perfil', '💘', 'Curtidas no perfil (aba Curtidas)']];
  function avGrupo(t) { return t === 'mencao_com' ? 'mencao' : t; }
  function textoAviso(n) {
    var de = n.oficial ? admNome() : n.anonimo || !n.de ? null : n.de.apelido, q = n.qtd || 1, pt = n.post || {};
    var oque = pt.midias && pt.midias.length > 1 ? 'sua postagem' : pt.tipo === 'foto' ? 'sua foto' : pt.tipo === 'video' ? 'seu vídeo' : 'sua postagem';
    switch (n.tipo) {
      case 'mensagem': return de ? de + ' enviou ' + (q > 1 ? q + ' mensagens' : 'uma mensagem') : 'Você recebeu ' + (q > 1 ? q + ' mensagens' : 'uma mensagem') + ' no privado 🔒';
      case 'curtida': return (de || 'Alguém') + (rxAv(n) ? ' reagiu com ' + rxAv(n) + (oque === 'seu vídeo' ? ' ao seu vídeo' : ' à ' + oque) : ' curtiu ' + oque);   /* 1.9.0 */
      case 'curtida_com': return (de || 'Alguém') + (rxAv(n) ? ' reagiu com ' + rxAv(n) + ' ao seu comentário' : ' curtiu seu comentário');
      case 'comentario': return (de || 'Alguém') + (q > 1 ? ' fez ' + q + ' comentários em ' : ' comentou em ') + oque;
      case 'resposta': return (de || 'Alguém') + ' respondeu ao seu comentário';
      case 'mencao': return (de || 'Alguém') + ' marcou vocês numa postagem';
      case 'mencao_com': return (de || 'Alguém') + ' marcou vocês num comentário';
      case 'seguidor': return de ? de + ' começou a seguir vocês' : 'Um perfil começou a seguir vocês 🔒';
      case 'curtida_perfil': return de ? de + ' curtiu vocês' : 'Um perfil curtiu vocês 🔒';
      case 'premio': return '🎁 Vocês ganharam ' + mesesTxt(q) + ' de Premium pelos convites!';   /* 1.9.4 */
    }
    return (de || 'FireLove') + ': novo aviso';
  }
  /* 1.9.0: reação no aviso — emoji nativo = o emoji; figurinha = o nome ("reagiu com Pau duro"); amei = "curtiu" (texto de sempre) */
  function mesesTxt(n) { return ['meses', 'um mês', 'dois meses', 'três meses', 'quatro meses', 'cinco meses', 'seis meses', 'sete meses', 'oito meses', 'nove meses', 'dez meses', 'onze meses', 'doze meses'][n] || 'meses'; }
  function rxAv(n) { var k = n && n.reacao; if (!k || k === 'amei' || (n.tipo !== 'curtida' && n.tipo !== 'curtida_com')) return ''; var r = FL.rx(k); return r.img ? r.l : r.e; }
  function iconeAvisoHtml(n) { return n.reacao && (n.tipo === 'curtida' || n.tipo === 'curtida_com') ? FL.rxIcone(n.reacao, 'mini') : iconeAviso(n.tipo); }
  function iconeAviso(t) { return { mensagem: '💬', curtida: '❤️', curtida_com: '👍', comentario: '💭', resposta: '↩️', mencao: '@', mencao_com: '@', seguidor: '👥', curtida_perfil: '💘', premio: '🎁' }[t] || '🔔'; }
  function contarNotif() {
    if (!S.me) return Promise.resolve(0);
    return sb.from('fl_notificacoes').select('id', { count: 'exact', head: true }).eq('user_id', S.me.id).is('lida_em', null).then(function (r) {
      var n = r.count || 0, antes = S.notifN;
      S.notifN = n; badgeNotif();
      if (antes != null && n > antes && !S.avRT) toast('🔔 Novo aviso. Toque no sino para ver.');
      return n;
    }, function () { return 0; });
  }
  function badgeNotif() {
    try { if (window.FLAvisos) FLAvisos.badge((S.notifN || 0)); } catch (e) {}
    var b = U.$('#hn'); if (!b) return;
    var s = U.$('.bd', b);
    if (S.notifN) { if (!s) { s = document.createElement('span'); s.className = 'bd'; b.appendChild(s); } s.textContent = S.notifN > 99 ? '99+' : S.notifN; } else if (s) s.parentNode.removeChild(s);
  }
  /* abrir o lugar do aviso (e marcar como lido) */
  function irAviso(n) {
    if (!n.lida_em) { n.lida_em = new Date().toISOString(); sb.rpc('fl_notif_lidas', { p_ids: [n.id] }).then(function () { contarNotif(); }); }
    var de = !n.anonimo && n.de && n.de.id;
    if (n.tipo === 'premio') { carregarMe().then(function () { S.pilha = []; abrirAba('perfil'); }); return; }
    if (n.tipo === 'mensagem') { if (de && FL.isPremium(S.me)) irPara(function () { abrirChat(de); }); else { S.pilha = []; abrirAba('conversas'); } return; }
    if (n.tipo === 'seguidor') { if (de) irPara(function () { verCasal(de); }); else irPara(function () { listaSeguir('seguidores'); }); return; }
    if (n.tipo === 'curtida_perfil') { if (de) irPara(function () { verCasal(de); }); else { S.pilha = []; abrirAba('curtidas'); } return; }
    if (n.post_id) { S.focoCom = n.comment_id || null; irPara(function () { telaPost(n.post_id, n.tipo !== 'curtida' && n.tipo !== 'mencao'); }); }
  }
  function abrirAvisoId(id) {
    if (!id || !S.me) return;
    sb.from('fl_notificacoes').select(AV_SEL).eq('id', id).maybeSingle().then(function (r) { if (r.data) irAviso(r.data); else irPara(telaNotif); });
  }
  function telaNotif() {
    var mn = casca('Avisos', '<div id="avtopo"></div><div class="row av-acoes"><button class="s" id="avtodas">✓ Marcar todas como lidas</button><button class="s" id="avcfg">⚙️ Ajustes</button></div><div class="card" id="nlst"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true, semNotif: true });
    cardPermissao(U.$('#avtopo'));
    U.$('#avcfg', mn).onclick = function () { irPara(telaAvisosCfg); };
    U.$('#avtodas', mn).onclick = function () {
      sb.rpc('fl_notif_lidas', { p_ids: null }).then(function () { S.notifN = 0; badgeNotif(); U.$$('.notif.nova', mn).forEach(function (d) { d.classList.remove('nova'); }); toast('Todos os avisos marcados como lidos.'); });
    };
    sb.from('fl_notificacoes').select(AV_SEL).eq('user_id', S.me.id).order('created_at', { ascending: false }).limit(80).then(function (r) {
      var el = U.$('#nlst'); if (!el) return;
      var l = (r.data || []).filter(function (n) { return n.anonimo || n.oficial || n.de; });   /* 1.8.8: oficial (ADM) não tem perfil. de sumiu = bloqueio/banido/conta apagada */
      if (!l.length) { el.innerHTML = '<div class="vazio">Nenhum aviso por enquanto. Mensagens, curtidas, comentários, respostas, marcações e novos seguidores aparecem aqui.</div>'; return; }
      el.innerHTML = l.map(function (n, k) {
        var av = n.oficial ? admAvatar('av') : n.anonimo || !n.de ? '<div class="av av-anon">' + iconeAviso(n.tipo) + '</div>' : avatar(n.de);
        return '<div class="conv notif' + (n.lida_em ? '' : ' nova') + '" data-k="' + k + '">' + av + '<div class="t"><b class="av-txt">' + U.esc(textoAviso(n)) + '</b><span>' + iconeAvisoHtml(n) + ' ' + U.quando(n.created_at) + '</span></div>' + (n.lida_em ? '' : '<i class="av-ponto" aria-label="não lido"></i>') + '</div>';
      }).join('');
      FL.preencher(el);
      U.$$('[data-k]', el).forEach(function (d) { d.onclick = function () { var n = l[+d.dataset.k]; d.classList.remove('nova'); var p = U.$('.av-ponto', d); if (p) p.remove(); irAviso(n); }; });
    });
  }
  /* cartão para ligar o aviso no celular (pedido amigável; a permissão só é pedida no toque) */
  function cardPermissao(box) {
    if (!box || !window.FLAvisos) return;
    var A = FLAvisos, sit = A.situacao(), perm = A.permissao(), cfg = S.avCfg || {};
    if (sit === 'apk') { box.innerHTML = '<div class="card av-perm"><b>📱 No app Android</b><p class="mu sm">Os avisos aparecem aqui no sino, com contador e vibração com o app aberto. O aviso na barra do celular com o app fechado precisa de uma versão nova do APK. Quem usa pelo navegador (Chrome) já recebe.</p></div>'; return; }
    if (sit === 'ios-instalar') { box.innerHTML = '<div class="card av-perm"><b>📱 Avisos no iPhone</b><p class="mu sm">No iPhone (iOS 16.4 ou mais novo), os avisos no celular funcionam com o FireLove na Tela de Início: toque em Compartilhar <b>⬆️</b> → <b>Adicionar à Tela de Início</b>, abra pelo ícone e ative aqui.</p></div>'; return; }
    if (sit !== 'ok') { box.innerHTML = ''; return; }
    if (perm === 'granted' && cfg.celular !== false) { box.innerHTML = ''; return; }
    if (perm === 'denied') { box.innerHTML = '<div class="card av-perm"><b>🔕 Avisos no celular bloqueados</b><p class="mu sm">O navegador está bloqueando as notificações do FireLove. Para liberar: toque no cadeado 🔒 ao lado do endereço → Permissões → Notificações → Permitir.</p></div>'; return; }
    box.innerHTML = '<div class="card av-perm"><b>🔔 Receber avisos no celular?</b><p class="mu sm">Mensagens, curtidas, comentários e novos seguidores aparecem na tela do celular, mesmo com o FireLove fechado. Você escolhe quais em ⚙️ Ajustes.</p><button class="b" id="avlig">Ativar avisos</button></div>';
    U.$('#avlig', box).onclick = function () { ligarCelular(true).then(function () { cardPermissao(box); }); };
  }
  function ligarCelular(liga) {
    var A = window.FLAvisos; if (!A) return Promise.resolve();
    S.avCfg = S.avCfg || { off: [], celular: true }; S.avCfg.celular = liga;
    var grava = sb.from('fl_notif_cfg').upsert({ user_id: S.me.id, off: S.avCfg.off || [], celular: liga, updated_at: new Date().toISOString() });
    if (!liga) return grava.then(function () { return A.desligarPush(sb); }).then(function () { toast('Avisos no celular desligados.'); });
    return grava.then(function () { return A.ativar(sb); }).then(function (r) {
      try { SafeLS.setItem('fl-av-pediu', '1'); } catch (e) {}
      if (r.perm === 'granted') toast(r.push ? '🔔 Avisos ativados! Chegam mesmo com o FireLove fechado.' : '🔔 Avisos ativados com o FireLove aberto ou em segundo plano.');
      else if (r.perm === 'denied') aviso('O navegador bloqueou as notificações. Para liberar: cadeado 🔒 ao lado do endereço → Notificações → Permitir.');
      return r;
    });
  }
  function telaAvisosCfg() {
    var cfg = S.avCfg || { off: [], celular: true }, glob = S.cfg || {}, goff = glob.avisos_off || [];
    var A = window.FLAvisos, sit = A ? A.situacao() : 'nao';
    var mn = casca('Ajustes de avisos', '<div class="card"><h3>🔔 O que avisar</h3><p class="mu sm">Desligado = não aparece no sino nem no celular.</p>' +
      AV_TIPOS.map(function (t) {
        var bloq = goff.indexOf(t[0]) >= 0;
        return '<label class="av-sw' + (bloq ? ' off' : '') + '"><span>' + t[1] + ' ' + U.esc(t[2]) + (bloq ? ' <small>(desligado pela administração)</small>' : '') + '</span><input type="checkbox" data-t="' + t[0] + '"' + (bloq ? ' disabled' : (cfg.off || []).indexOf(t[0]) < 0 ? ' checked' : '') + '></label>';
      }).join('') + '</div>' +
      '<div class="card"><h3>📱 Aviso no celular</h3>' + (glob.avisos_celular === false ? '<p class="mu sm">Desligado pela administração no momento.</p>' :
        sit === 'ok' ? '<label class="av-sw"><span>Mostrar na tela do celular/computador</span><input type="checkbox" id="avcel"' + (cfg.celular !== false && A.permissao() === 'granted' ? ' checked' : '') + '></label><p class="mu sm" id="avst"></p><button class="s" id="avtes">Mostrar um aviso de teste</button>' : '<div id="avtopo2"></div>') + '</div>', { voltar: true, semNotif: true });
    U.$$('[data-t]', mn).forEach(function (c) {
      c.onchange = function () {
        var off = (cfg.off || []).filter(function (x) { return x !== c.dataset.t; }); if (!c.checked) off.push(c.dataset.t);
        cfg.off = off; S.avCfg = cfg;
        sb.from('fl_notif_cfg').upsert({ user_id: S.me.id, off: off, celular: cfg.celular !== false, updated_at: new Date().toISOString() }).then(function (r) { if (r.error) { c.checked = !c.checked; return aviso(FL.erro(r.error)); } toast(c.checked ? 'Aviso ligado.' : 'Aviso desligado.'); });
      };
    });
    if (U.$('#avtopo2', mn)) cardPermissao(U.$('#avtopo2', mn));
    var st = U.$('#avst', mn);
    var mostra = function () {
      if (!st) return;
      var perm = A.permissao();
      A.inscricao().then(function (s) {
        st.textContent = perm === 'denied' ? '🔕 Bloqueado no navegador: cadeado 🔒 ao lado do endereço → Notificações → Permitir.' : perm !== 'granted' || cfg.celular === false ? 'Desligado.' :
          s ? '✅ Ligado, inclusive com o FireLove fechado.' : '✅ Ligado com o FireLove aberto ou em segundo plano.';
      });
    };
    mostra();
    if (U.$('#avcel', mn)) U.$('#avcel', mn).onchange = function () { var c = this; ligarCelular(c.checked).then(function () { cfg = S.avCfg; c.checked = cfg.celular !== false && A.permissao() === 'granted'; mostra(); }); };
    if (U.$('#avtes', mn)) U.$('#avtes', mn).onclick = function () {
      if (A.permissao() !== 'granted') return aviso('Ative o aviso no celular primeiro.');
      A.mostrar('FireLove', '🔔 Assim chega um aviso no seu celular.', 'fl-teste', null).then(function (ok) { if (!ok) aviso('Não foi possível mostrar o aviso neste aparelho.'); });
    };
  }
  /* tempo real: aviso novo/atualizado (Realtime em fl_notificacoes, RLS = só o dono) */
  var AV_VISTOS = {};
  function novoAviso(id, deFora) {
    if (!id || !S.me) return;
    var k = id + ':' + Math.floor(Date.now() / 8000);
    if (AV_VISTOS[k]) return; AV_VISTOS[k] = 1;
    contarNotif();
    sb.from('fl_notificacoes').select(AV_SEL).eq('id', id).maybeSingle().then(function (r) {
      var n = r.data; if (!n || n.lida_em || (!n.anonimo && !n.oficial && !n.de)) return;
      var tx = textoAviso(n), visivel = document.visibilityState === 'visible';
      if (U.$('#nlst') && visivel && !deFora) telaNotif();
      if (visivel) {
        if (n.tipo === 'mensagem' && (S.chatCom === n.de_id || (!n.anonimo && FL.isPremium(S.me)))) return;   /* o chat já avisa ("💬 Nova mensagem") */
        if (NATIVE && FLNative.alerta) try { FLNative.alerta(); } catch (e) {}
        toast(iconeAviso(n.tipo) + ' ' + tx);
        return;
      }
      /* app em segundo plano: notificação do sistema (se não tiver Web Push, que já entrega sozinho) */
      var A = window.FLAvisos, cfg = S.avCfg || {};
      if (A && !A.pushAtivo && cfg.celular !== false && (S.cfg || {}).avisos_celular !== false) A.mostrar('FireLove', tx, 'fl-' + n.id, n.id);
    });
  }
  function ouvirAvisos() {
    if (S.canalAv || !S.me) return;
    try {
      S.canalAv = sb.channel('fl-av-' + S.me.id).on('postgres_changes', { event: '*', schema: 'public', table: 'fl_notificacoes', filter: 'user_id=eq.' + S.me.id }, function (p) {
        var n = p.new || {};
        if (p.eventType === 'DELETE' || n.lida_em) return contarNotif();
        if (p.eventType === 'UPDATE' && (n.tipo === 'curtida' || n.tipo === 'curtida_com')) { if (U.$('#nlst') && document.visibilityState === 'visible') telaNotif(); return; }   /* 1.9.0: trocou a reação = só atualiza o texto (sem aviso novo) */
        novoAviso(n.id);
      }).subscribe(function (st) { S.avRT = st === 'SUBSCRIBED'; });
    } catch (e) {}
  }
  function iniciarAvisos() {
    ouvirAvisos();
    sb.from('fl_notif_cfg').select('off,celular').eq('user_id', S.me.id).maybeSingle().then(function (r) {
      S.avCfg = r.data || { off: [], celular: true };
      var A = window.FLAvisos; if (!A) return;
      A.aoAbrir = abrirAvisoId;
      var quer = S.avCfg.celular !== false && (S.cfg || {}).avisos_celular !== false && (S.cfg || {}).avisos_push !== false;
      A.iniciar(function (m) {
        if (m.fl === 'abrir') abrirAvisoId(m.id);
        else if (m.fl === 'aviso' && m.d) novoAviso(m.d.id, true);
      }).then(function () { return A.sincronizar(sb, quer); }).then(function () {
        /* pedido amigável, 1 vez por aparelho, alguns segundos depois de entrar */
        if (A.situacao() !== 'ok' || A.permissao() !== 'default' || S.avCfg.celular === false || (S.cfg || {}).avisos_celular === false) return;
        if (SafeLS.getItem('fl-av-pediu')) return;
        setTimeout(function () {
          if (!S.me || MODAIS.length || A.permissao() !== 'default') return;
          SafeLS.setItem('fl-av-pediu', '1');
          dlgMarca({ titulo: 'Receber avisos?', msg: 'Quer ver no celular quando chegar mensagem, curtida, comentário ou novo seguidor? Dá para escolher quais depois, no sino 🔔 › ⚙️ Ajustes.', ok: 'Ativar avisos', cancelar: 'Agora não' }).then(function (ok) { if (ok) ligarCelular(true); });
        }, 8000);
      });
    });
    var h = /#aviso=(\d+)/.exec(location.hash || '');
    if (h) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} setTimeout(function () { abrirAvisoId(+h[1]); }, 400); }
  }
  function telaPost(id, abrirCom) {
    casca('Postagem', '<div id="tpp"><div class="vazio"><span class="spin"></span></div></div>', { voltar: true });
    var el = U.$('#tpp');
    carregarFeed(el, null, 1, 'post:' + id);
    if (abrirCom) { var t = 0, iv = setInterval(function () { var b = U.$('[data-com="' + id + '"]', el); if (b || ++t > 40) { clearInterval(iv); if (b && !U.$('#cm_' + id, el).innerHTML) b.click(); } }, 150); }
  }
  /* 1.7: vídeo não recebe marca queimada (recodificar no aparelho é pesado); mostra logo + "@perfil" por cima no visualizador */
  function videoMarcado(html, apelido, dono, cls) {
    var esp = FL.espHtml(dono);   /* 1.7.5: + @ de quem está vendo (se não for o dono) */
    if (!FL.marcaOn(S.cfg) && !esp) return html;
    return '<div class="wm-v' + (esp ? ' esp-box' : '') + (cls ? ' ' + cls : '') + '">' + html + (FL.marcaOn(S.cfg) ? FL.marcaVideoHtml(apelido) : '') + esp + (esp ? '<button class="esp-full" aria-label="Tela cheia">⛶</button>' : '') + '</div>';   /* 1.7.1: com a logo */
  }
  /* 1.7.5: foto de outro perfil -> caixa com a marca do espectador por cima (o toque passa: pointer-events none) */
  function fotoEsp(html, dono, cls) {
    var esp = FL.espHtml(dono);
    return esp ? '<div class="esp-box' + (cls ? ' ' + cls : '') + '">' + html + esp + '</div>' : html;
  }
  /* 1.8.5: post com várias fotos/vídeos -> carrossel (deslizar, bolinhas, "2/5"); cada foto já tem a marca d'água queimada,
     cada vídeo ganha a marca por cima (como sempre) e a marca do espectador vale por item. Toque na foto = tela cheia deslizando. */
  function carrosselPost(p, ms, cls) {
    var a = p.autor;
    if (p.oficial) return FL.carHtml(ms.map(function (x, k) {   /* 1.8.9: oficial = sem marca de usuário */
      return x.t === 'video' ? '<video data-video="' + U.esc(x.p) + '" controls playsinline preload="metadata" class="car-m"></video>' : '<img class="car-m" alt="" data-foto="' + U.esc(x.p) + '" data-car-ver="' + k + '">';
    }), { cls: cls || 'pm' });
    return FL.carHtml(ms.map(function (x, k) {
      return x.t === 'video' ? videoMarcado('<video data-video="' + U.esc(x.p) + '" controls playsinline preload="metadata" class="car-m"></video>', a.apelido, a.id)
        : fotoEsp('<img class="car-m" alt="" data-foto="' + U.esc(x.p) + '" data-car-ver="' + k + '">', a.id);
    }), { cls: cls || 'pm' });
  }
  function ligarVerCarrossel(el, p) {
    U.$$('.car', el).forEach(function (car) { car.flVer = function (k) { FL.verMidias(FL.midiasDe(p), k, p.oficial ? null : p.autor && p.autor.id, p.oficial ? false : p.autor && p.autor.apelido, p.id); }; });
  }
  function arquivosPost(p) { return [p.midia, p.thumb].concat(FL.midiasDe(p).map(function (x) { return x.p; })); }
  function postCard(p, euCurti) {
    if (p.oficial) return postCardOficial(p, euCurti);
    var a = p.autor, nc = (p.fl_comments[0] || {}).count || 0, nl = (p.fl_post_likes[0] || {}).count || 0;
    var rev = p.revisao === 'pendente' ? '<div class="rev-tag">⏳ <b>Aguardando revisão</b> — só vocês veem esta postagem até a administração aprovar.</div>'
      : p.revisao === 'rejeitada' ? '<div class="rev-tag e">🚫 <b>Não aprovada</b> — a administração recusou esta imagem (fotos de crianças ou menores de idade são proibidas). Só vocês veem este aviso.</div>' : '';
    var ms = FL.midiasDe(p);
    var midia = !p.midia || p.revisao === 'rejeitada' ? '' : ms.length > 1 ? carrosselPost(p, ms) : p.tipo === 'video' ? videoMarcado('<video data-video="' + U.esc(p.midia) + '" controls playsinline preload="metadata" class="pmid"></video>', a.apelido, a.id, FL.espAtivo(a.id) ? 'pm' : '') : fotoEsp('<img class="pmid" data-foto="' + U.esc(p.midia) + '" data-ver="' + U.esc(p.midia) + '" data-esp="' + U.esc(a.id) + '" data-qc="' + p.id + '">', a.id, 'pm');
    if (p.expira_em) rev = '<div class="tmp-tag" data-exp="' + U.esc(p.expira_em) + '">⏱ Temporária · some em ' + FL.resta(p.expira_em) + '</div>' + rev;
    return '<div class="card post" data-p="' + p.id + '"><div class="ph" data-autor="' + a.id + '">' + avatar(a) + '<div class="t"><b>' + U.esc(a.apelido) + FL.estrela(a) + '</b><span class="ptipo">' + FL.linhaTipo(a) + '</span><span class="mu sm">' + U.quando(p.created_at) + ' · ' + (p.visibilidade === 'seguidos' ? (p.user_id === S.me.id ? '👥 Só quem eu sigo' : '👥 Restrito') : '🌎 Todos') + '</span></div>' +
      '<button class="s menu" data-menu="' + p.id + '">⋯</button></div>' + rev + (p.texto ? '<p class="ptx">' + mencoesHtml(p.texto, (p.fl_mencoes || []).filter(function (m) { return !m.comment_id; })) + '</p>' : '') + midia +
      '<div class="pacoes">' + rxBtnPost(p.id, 'data-like="' + p.id + '"') + '<button data-com="' + p.id + '">💬 <span>' + nc + '</span> comentário' + (nc === 1 ? '' : 's') + '</button></div><div class="coms" id="cm_' + p.id + '"></div></div>';
  }
  /* 1.8.9: POSTAGEM OFICIAL do ADM (aba Todos). Identidade "transparente": nome/foto oficiais (Ajustes do ADM), nome azul + ✔ OFICIAL,
     nada abre perfil/seguir/chat/denúncia (sem data-autor e sem ⋯). Mídia sem marca d'água de @ (o ADM não grava marca). Curtir,
     ver quem curtiu, comentar e responder iguais aos posts dos perfis. */
  function postCardOficial(p, euCurti) {
    var nc = (p.fl_comments[0] || {}).count || 0, nl = (p.fl_post_likes[0] || {}).count || 0, ms = FL.midiasDe(p);
    var midia = !p.midia ? '' : ms.length > 1 ? carrosselPost(p, ms) : p.tipo === 'video' ? '<video data-video="' + U.esc(p.midia) + '" controls playsinline preload="metadata" class="pmid"></video>' : '<img class="pmid" data-foto="' + U.esc(p.midia) + '" data-ver="' + U.esc(p.midia) + '" data-qc="' + p.id + '">';
    return '<div class="card post post-of" data-p="' + p.id + '"><div class="ph ph-of">' + admAvatar('av') + '<div class="t"><b class="nome-of">' + U.esc(admNome()) + ' ' + SELO_OF + '</b><span class="ptipo">Postagem oficial do FireLove</span><span class="mu sm">' + U.quando(p.created_at) + ' · 🌎 Todos</span></div></div>' +
      (p.texto ? '<p class="ptx">' + mencoesHtml(p.texto, (p.fl_mencoes || []).filter(function (m) { return !m.comment_id; })) + '</p>' : '') + midia +
      '<div class="pacoes">' + rxBtnPost(p.id, 'data-like="' + p.id + '"') + '<button data-com="' + p.id + '">💬 <span>' + nc + '</span> comentário' + (nc === 1 ? '' : 's') + '</button></div><div class="coms" id="cm_' + p.id + '"></div></div>';
  }
  function ligarPosts(el, ps, curti, recarregar) {
    var por = function (id) { return ps.filter(function (x) { return x.id === id; })[0]; };
    U.$$('.post[data-p]', el).forEach(function (pc) { var p = por(pc.dataset.p); if (p) ligarVerCarrossel(pc, p); });
    U.$$('[data-autor]', el).forEach(function (d) { d.onclick = function (e) { if (e.target.closest('[data-menu]')) return; var id = d.dataset.autor; fecharModais(); if (id === S.me.id) { S.pilha = []; abrirAba('perfil'); } else irPara(function () { verCasal(id); }); }; });
    /* 1.9.0: curtir/reagir ([data-like]) = controle global de reações (rxAplicar) */
    U.$$('[data-com]', el).forEach(function (b) { b.onclick = function () { var box = U.$('#cm_' + b.dataset.com, el); if (box.innerHTML) box.innerHTML = ''; else abrirComentarios(box, por(b.dataset.com), function (n) { U.$('span', b).textContent = n; }); }; });
    U.$$('[data-menu]', el).forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var p = por(b.dataset.menu), meu = p.user_id === S.me.id;
        var m = modal(meu ? '<button class="b b3" id="pm1">🗑️ Apagar postagem</button>' : '<button class="b b2" id="pm2">👤 Ver perfil</button><button class="b b3" id="pm4">🧒 Denunciar: menor de idade</button><button class="b b3" id="pm3">⚠️ Denunciar postagem</button>', { titulo: 'Postagem' });
        if (meu) U.$('#pm1', m.el).onclick = function () {
          m.fechar(); dlg('Apagar esta postagem?', 'Apagar', true).then(function (ok) {
            if (!ok) return;
            sb.from('fl_posts').delete().eq('id', p.id).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); FL.apagarArquivos(arquivosPost(p)); toast('Postagem apagada.'); recarregar(); });
          });
        };
        else {
          U.$('#pm2', m.el).onclick = function () { m.fechar(); fecharModais(); irPara(function () { verCasal(p.user_id); }); };
          U.$('#pm3', m.el).onclick = function () { m.fechar(); denunciar(p.autor, 'post', p.id); };
          U.$('#pm4', m.el).onclick = function () { m.fechar(); denunciar(p.autor, 'post', p.id, FL.MOTIVO_MENOR); };
        }
      };
    });
  }
  /* 1.8.8: identidade OFICIAL do ADM nos comentários e avisos (nome/foto de ADM › Ajustes; foto padrão adm-avatar.jpg vem com o app).
     Não é um perfil: nome e foto não têm link (nada abre perfil). */
  var SELO_OF = '<span class="selo-of mini" title="Conta oficial do FireLove">✔ OFICIAL</span>';
  function admNome() { var n = ((S.cfg || {}).adm_nome || '').trim(); return n || 'FireLove Suporte'; }
  function admFoto() { var f = (S.cfg || {}).adm_foto; return f && /^https:\/\//.test(f) ? f : 'adm-avatar.jpg'; }
  function admAutor() { return { id: null, apelido: admNome(), fotos: [], oficial: true }; }
  function admAvatar(cls) { return '<img class="' + (cls || 'av') + ' av-of" alt="" src="' + U.esc(admFoto()) + '" onerror="this.onerror=null;this.src=\'adm-avatar.jpg\'">'; }
  /* 1.8: comentários com RESPOSTAS (1 nível). "Responder" abre o campo com "@Apelido " do autor; a resposta fica encadeada abaixo do
     comentário principal (resposta de resposta também vai para o principal). O servidor (fl_comments_resposta) confere post/bloqueio e
     avisa o autor pelo sino (tipo 'resposta'; se o @ já gerou menção, o aviso vira "respondeu"). Números: máscara de sempre (1.7.6). */
  function abrirComentarios(box, p, atualizarN, foco) {
    box.innerHTML = '<span class="spin"></span>';
    if (!foco && S.focoCom) { foco = S.focoCom; S.focoCom = null; }   /* 1.8.6: aberto por um aviso -> destaca o comentário */
    sb.from('fl_comments').select('id,user_id,texto,created_at,parent_id,oficial,autor:fl_profiles!fl_comments_user_id_fkey(id,apelido,fotos,premium_until,status,visto_em),fl_mencoes!fl_mencoes_comment_id_fkey(token,alvo),fl_comment_likes(count)').eq('post_id', p.id).order('created_at').limit(300).then(function (r) {
      var l = (r.data || []).filter(function (c) { if (c.oficial) c.autor = admAutor(); return c.autor; });   /* 1.8.8: comentário oficial do ADM */
      /* 1.8.6: curtidas nos comentários — as minhas numa 2ª consulta (contagem vem junto) */
      return rxCarregarComs(l).then(function () { return { l: l, minhas: {} }; });   /* 1.9.0: reações (contagem por reação + a minha) */
    }).then(function (o) {
      var l = o.l, minhas = o.minhas;
      atualizarN(l.length);
      var vis = {}; l.forEach(function (c) { vis[c.id] = c; });
      var filhos = {}, topo = [];
      l.forEach(function (c) { if (c.parent_id && vis[c.parent_id]) (filhos[c.parent_id] = filhos[c.parent_id] || []).push(c); else topo.push(c); });
      var ok = S.me.status === 'aprovado';
      var um = function (c, resp) {
        var pode = c.user_id === S.me.id || p.user_id === S.me.id;
        return '<div class="com' + (resp ? ' resp' : '') + (c.oficial ? ' com-of' : '') + '" data-cid="' + c.id + '">' + (c.oficial ? admAvatar('av mini') : '<span class="com-au" data-perfil-com="' + U.esc(c.user_id) + '" role="link" tabindex="0" aria-label="Ver perfil de ' + U.esc(c.autor.apelido) + '">' + avatar(c.autor, 'av mini') + '</span>') + '<div class="cb">' + (c.oficial ? '<b>' + U.esc(c.autor.apelido) + ' ' + SELO_OF + '</b> ' : '<b class="com-nome" data-perfil-com="' + U.esc(c.user_id) + '" role="link" tabindex="0">' + U.esc(c.autor.apelido) + FL.estrela(c.autor) + '</b> ') + mencoesHtml(c.texto, c.fl_mencoes) + '<div class="mu sm">' + U.quando(c.created_at) +
          (ok ? ' · <a href="#" class="cresp" data-rc="' + c.id + '">Responder</a>' : '') + (pode ? ' · <a href="#" data-dc="' + c.id + '">apagar</a>' : '') + '</div></div>' +
          rxBtnCom(c.id) + '</div>';
      };
      box.innerHTML = topo.map(function (c) {
        var fs = filhos[c.id] || [];
        return um(c, false) + (fs.length ? '<div class="com-resps">' + fs.map(function (f) { return um(f, true); }).join('') + '</div>' : '');
      }).join('') + (ok ? '<div class="cresp-faixa" hidden><span></span><button type="button" class="lnk" aria-label="Cancelar resposta">✕</button></div><div class="row cin"><input placeholder="Escreva um comentário… (@ para marcar)" maxlength="1000" autocapitalize="sentences"><button class="s p">Enviar</button></div>' : '<p class="mu sm">Comentar fica liberado quando o perfil for aprovado.</p>');
      FL.preencher(box);
      U.$$('[data-dc]', box).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); sb.from('fl_comments').delete().eq('id', a.dataset.dc).then(function () { abrirComentarios(box, p, atualizarN); }); }; });
      /* 1.9.0: ❤️/reação no comentário = controle global de reações (rxAplicar; servidor recusa bloqueio) */
      var inp = U.$('.cin input', box), bt = U.$('.cin button', box), fx = U.$('.cresp-faixa', box);
      if (!inp) return;
      ligarMencao(inp);   /* 1.7.7 */
      var pai = null;
      var cancelar = function () { pai = null; fx.hidden = true; inp.placeholder = 'Escreva um comentário… (@ para marcar)'; };
      U.$('button', fx).onclick = function () { var tk = pai && !pai.of ? '@' + tokenApelido(pai.ap) + ' ' : ''; if (tk && inp.value.indexOf(tk) === 0) inp.value = inp.value.slice(tk.length); cancelar(); inp.focus(); };
      var responder = function (cid) {
        var c = vis[cid]; if (!c) return;
        var top = c.parent_id && vis[c.parent_id] ? c.parent_id : c.id;
        pai = { id: top, ap: c.autor.apelido, of: !!c.oficial };
        U.$('span', fx).textContent = '↩ Respondendo a ' + c.autor.apelido; fx.hidden = false;
        var tk = c.user_id === S.me.id || c.oficial ? '' : '@' + tokenApelido(c.autor.apelido) + ' ';   /* 1.8.8: oficial não tem @ (não é perfil) */
        var resto = inp.value.replace(/^@\S+\s/, '');
        inp.value = tk + resto; inp.placeholder = 'Escreva a resposta…';
        try { inp.focus({ preventScroll: true }); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (er) { inp.focus(); }
        try { inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (er) {}
      };
      U.$$('[data-rc]', box).forEach(function (a) { a.addEventListener('pointerdown', function (e) { e.preventDefault(); }); a.onclick = function (e) { e.preventDefault(); responder(a.dataset.rc); }; });
      var env = function () {
        var t = inp.value.trim(); if (!t) return;
        if (!FL.textoOk(t, 'comentario')) return;
        bt.disabled = true;
        var row = { post_id: p.id, user_id: S.me.id, texto: t }; if (pai) row.parent_id = pai.id;
        sb.from('fl_comments').insert(row).select('id').single().then(function (x) {
          bt.disabled = false; if (x.error) return aviso(FL.erro(x.error));
          abrirComentarios(box, p, atualizarN, x.data && x.data.id);
        });
      };
      bt.onclick = env; inp.onkeydown = function (e) { if (e.key === 'Enter') env(); };
      if (foco) { var fe = U.$('[data-cid="' + foco + '"]', box); if (fe) { try { fe.scrollIntoView({ block: 'center' }); } catch (er) {} fe.classList.add('pisca'); setTimeout(function () { fe.classList.remove('pisca'); }, 1600); } }
    });
  }
  /* 1.8.5: até 10 fotos/vídeos por postagem (carrossel). Escolher várias de uma vez na galeria; ✕ remove, ‹ › mudam a ordem,
     ✏️ abre o editor de foto (opcional por item; com 1 foto escolhida ele abre sozinho, como antes); "+ Adicionar" põe mais.
     Cada foto sai com a marca d'água (@perfil + logo) queimada; vídeos seguem as regras de sempre (60 s com corte rápido, Premium,
     50 MB cada); a postagem inteira tem teto de 100 MB (FL.POST_MAX_B = fl_post_max_bytes no banco) por causa do 1 GB grátis.
     1 mídia = post comum (midias NULL), igual aos antigos. */
  function novaPostagem() {
    var itens = [], prem = FL.isPremium(S.me), MAX = FL.POST_MAX_ITENS;
    var m = modal('<textarea id="nt" maxlength="2000" placeholder="O que vocês querem contar? Use @ para marcar alguém."></textarea><div id="nf" style="margin-top:8px"></div>' +
      '<div class="row" style="margin-top:8px"><button class="s" id="n1">📷 Câmera</button><button class="s" id="n2">🖼️ Fotos</button><button class="s" id="n3">🎬 Vídeo' + (prem ? '' : ' 🔒') + '</button></div>' +
      '<p class="mu sm" id="nqt">Até ' + MAX + ' fotos' + (prem ? ' e vídeos' : '') + ' por postagem: escolha várias de uma vez.</p>' +
      '<label>Quem pode ver</label><div class="seg"><button class="on" data-vis="todos">🌎 Todos</button><button data-vis="seguidos">👥 Só quem eu sigo</button></div>' +
      /* 1.7.1: sem caixinha; uma fileira de chips, nenhum marcado = postagem fixa. Tocar marca; tocar de novo desmarca. */
      '<div class="tmp-row" id="nth"><span class="tmp-lbl">⏱ Some em:</span><button type="button" class="chip" data-th="1">1 h</button><button type="button" class="chip" data-th="6">6 h</button><button type="button" class="chip" data-th="24">24 h</button><button type="button" class="chip" data-th="168">7 dias</button></div>' +
      '<p class="mu sm tmp-dica" id="nthd">Sem marcar, a foto fica fixa.</p>' +
      (FL.marcaOn(S.cfg) ? '<p class="mu sm">🔏 As fotos saem com a marca d\'água <b>@' + U.esc(String(S.me.apelido || '').trim().replace(/\s+/g, '_')) + '</b> · FireLove (contra vazamento).</p>' : '') +
      '<p class="mu sm">Só conteúdo de vocês, todos 18+ e de acordo. <b>Proibido menores de idade</b> e conteúdo de outras pessoas. Ao escolher a foto, dá para pintar, pôr figurinhas e cobrir rostos antes de publicar.</p><button class="b" id="np">Publicar</button>', { titulo: 'Nova postagem' });
    ligarMencao(U.$('#nt', m.el));   /* 1.7.7: @ para marcar */
    var vis = 'todos', th = null;   /* null = fixa (sem expira_em no servidor) */
    U.$$('[data-th]', m.el).forEach(function (b) { b.onclick = function () {
      th = th === +b.dataset.th ? null : +b.dataset.th;
      U.$$('[data-th]', m.el).forEach(function (x) { x.classList.toggle('on', th !== null && +x.dataset.th === th); x.setAttribute('aria-pressed', String(th !== null && +x.dataset.th === th)); });
      U.$('#nthd', m.el).textContent = th === null ? 'Sem marcar, a foto fica fixa.' : 'Some sozinha do feed, do perfil e de Fotos em ' + (th === 168 ? '7 dias' : th + ' h') + '. Toque de novo para deixar fixa.';
    }; });
    U.$$('[data-vis]', m.el).forEach(function (b) { b.onclick = function () { vis = b.dataset.vis; U.$$('[data-vis]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    var mb = function (b) { return (b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',') + ' MB'; };
    var total = function () { return itens.reduce(function (s, x) { return s + ((x.blob && x.blob.size) || 0); }, 0); };
    var mostra = function () {
      var nf = U.$('#nf', m.el);
      if (!itens.length) { nf.innerHTML = ''; return; }
      var n = itens.length, varios = n > 1;
      nf.innerHTML = '<div class="miniat nl">' + itens.map(function (x, k) {
        return '<div class="m" data-k="' + k + '">' + (x.tipo === 'video' ? '<video src="' + x.url + '" muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover;border-radius:10px"></video><span class="nvid">▶</span>' : '<img src="' + x.url + '" alt="">' + (window.Editor ? '<button class="ed-edit" data-ed="' + k + '"' + (k === 0 ? ' id="ned"' : '') + ' aria-label="Editar foto ' + (k + 1) + '">✏️</button>' : '')) +
          '<button class="nrm" data-rm="' + k + '"' + (k === 0 ? ' id="nx"' : '') + ' aria-label="Tirar ' + (k + 1) + '">✕</button>' +
          (varios ? '<span class="nk">' + (k + 1) + '</span><div class="nord"><button type="button" data-mv="' + k + ':-1" aria-label="Mover para a esquerda"' + (k === 0 ? ' disabled' : '') + '>‹</button><button type="button" data-mv="' + k + ':1" aria-label="Mover para a direita"' + (k === n - 1 ? ' disabled' : '') + '>›</button></div>' : '') + '</div>';
      }).join('') + (n < MAX ? '<button type="button" class="m madd" id="nadd" aria-label="Adicionar foto ou vídeo">＋<small>Adicionar</small></button>' : '') + '</div>' +
        '<p class="mu sm" id="ncont">' + n + '/' + MAX + (varios ? ' · a 1ª aparece primeiro; use ‹ › para mudar a ordem' : '') + (total() > 5242880 ? ' · ' + mb(total()) + ' de ' + mb(FL.POST_MAX_B) : '') + '</p>' +
        itens.filter(function (x) { return x.tipo === 'video'; }).map(avisoCorteHtml).filter(Boolean).slice(0, 1).join('');
      U.$$('[data-rm]', m.el).forEach(function (b) { b.onclick = function () { itens.splice(+b.dataset.rm, 1); mostra(); }; });
      U.$$('[data-mv]', m.el).forEach(function (b) { b.onclick = function () {
        var p = b.dataset.mv.split(':'), k = +p[0], j = k + +p[1]; if (j < 0 || j >= itens.length) return;
        var t = itens[k]; itens[k] = itens[j]; itens[j] = t; mostra();
      }; });
      U.$$('[data-ed]', m.el).forEach(function (b) { b.onclick = function () {
        var atual = itens[+b.dataset.ed];
        prepararFoto(atual.blob, 'post', atual.blob.flIdade).then(function (f) { var k = itens.indexOf(atual); if (f && k >= 0) { itens[k] = { tipo: 'foto', blob: f, url: URL.createObjectURL(f) }; mostra(); } });
      }; });
      if (U.$('#nadd', m.el)) U.$('#nadd', m.el).onclick = function () { U.$('#n2', m.el).click(); };
    };
    var ehVideo = function (f) { return /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name || ''); };
    var cabe = function () { if (itens.length < MAX) return true; toast('Máximo de ' + MAX + ' fotos/vídeos por postagem.'); return false; };
    /* foto já reduzida -> editor (se pediu) ou só os filtros do ADM (se ligados) -> entra na lista */
    var addFoto = function (b, editar) {
      if (!b) return Promise.resolve();
      var pr = editar ? prepararFoto(b, 'post') : FL.filtros.fotos ? verIdade(b, 'post').then(function (r) { return r ? fotoLimpa(b, 'post', false, r) : null; }) : Promise.resolve(b);
      return pr.then(function (f) { if (f && itens.length < MAX) { itens.push({ tipo: 'foto', blob: f, url: URL.createObjectURL(f) }); mostra(); } });
    };
    var addArquivos = function (fs) {
      fs = fs || []; if (!fs.length || !cabe()) return Promise.resolve();
      var vagas = MAX - itens.length;
      if (fs.length > vagas) aviso('O máximo é ' + MAX + ' fotos/vídeos por postagem. Entraram só ' + (vagas === 1 ? 'a primeira' : 'as ' + vagas + ' primeiras') + '.');
      fs = fs.slice(0, vagas);
      var semVideo = !prem && fs.some(ehVideo); if (semVideo) { fs = fs.filter(function (f) { return !ehVideo(f); }); toast('Vídeos são do Premium: entraram só as fotos.'); }
      var editar = fs.length === 1 && !ehVideo(fs[0]), nFotos = fs.filter(function (f) { return !ehVideo(f); }).length, feitas = 0;
      var p = Promise.resolve();
      fs.forEach(function (f) {
        p = p.then(function () {
          if (ehVideo(f)) return validarVideo(f, 'post').then(function (v) { if (v && itens.length < MAX) { itens.push(v); mostra(); } });
          feitas++; if (nFotos > 1) carregando(true, 'Preparando fotos (' + feitas + ' de ' + nFotos + ')...');
          return FL.reduzir(f).then(function (b) { if (nFotos > 1) carregando(false); return addFoto(b, editar); }, function (e) { carregando(false); toast(FL.erro(e)); });
        });
      });
      return p.then(function () { carregando(false); mostra(); }).catch(function (e) { carregando(false); aviso(FL.erro(e)); mostra(); });
    };
    U.$('#n1', m.el).onclick = function () { if (cabe()) FL.tirarFoto(false).then(function (b) { return addFoto(b, true); }); };
    U.$('#n2', m.el).onclick = function () { if (cabe()) escolherFoto(false, true, prem).then(addArquivos).catch(function (e) { aviso(FL.erro(e)); }); };
    U.$('#n3', m.el).onclick = function () {
      if (!prem) { m.fechar(); return travado('video'); }
      if (cabe()) escolherFoto(false, true, true).then(addArquivos).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
    };
    U.$('#np', m.el).onclick = function () {
      var bt = this, t = U.$('#nt', m.el).value.trim(); if (!t && !itens.length) return toast('Escreva algo ou escolha uma foto.');
      if (t && !FL.textoOk(t, 'post')) return;
      /* 1.7.3: vídeo > 60 s que o corte rápido não conseguiu: corta agora em tempo real (precisa ser no toque) e publica */
      var gr = itens.filter(function (x) { return x.gravar; })[0];
      if (gr) return gravarCorteUI(gr).then(function (v) { if (v && itens.indexOf(gr) >= 0 && document.body.contains(bt)) bt.click(); });
      if (total() > FL.POST_MAX_B) return aviso('A postagem passou de ' + mb(FL.POST_MAX_B) + ' somando as fotos e vídeos (' + mb(total()) + '). Tire algum vídeo ou publique em outra postagem.');
      var lista = itens.slice(), n = lista.length, rev = lista.filter(function (x) { return FL.filtros.fotos && (x.idade || x.blob.flIdade || { status: 'revisao' }).status !== 'ok' || (FL.filtros.fotos && x.motivoRev); });
      var pend = FL.filtros.fotos && rev.length > 0, r0 = rev[0], ri = r0 ? (r0.idade || r0.blob.flIdade || { status: 'revisao', idade: null }) : null;
      var temVid = lista.some(function (x) { return x.tipo === 'video'; });
      carregando(true, n > 1 ? 'Enviando 1 de ' + n + '...' : temVid ? 'Enviando o vídeo...' : 'Publicando...');
      var orig = null, temp = th || null, subidos = [], caminhos = [], thumb = null;
      var envia = function (k) {
        if (k >= n) return Promise.resolve();
        var x = lista[k];
        if (n > 1) carregando(true, 'Enviando ' + (k + 1) + ' de ' + n + (x.tipo === 'video' ? ' (vídeo)' : '') + '...');
        /* 1.7: marca d'água "@perfil" queimada em CADA foto antes do envio (a miniatura sai da 1ª foto já marcada) */
        return (x.tipo === 'foto' && FL.marcaOn(S.cfg) ? FL.marcaDagua(x.blob, S.me.apelido) : Promise.resolve(x.blob)).then(function (b) {
          return FL.enviar('posts', S.me.id, b, x.ext || 'jpg', x.ctype || 'image/jpeg').then(function (pth) {
            subidos.push(pth); caminhos.push({ p: pth, t: x.tipo });
            if (k !== 0 || x.tipo !== 'foto') return;
            /* 1.6: miniatura para a grade "Fotos" (falhou? a grade usa a foto grande) */
            return FL.miniatura(b).then(function (tb) { return tb ? FL.enviar('posts', S.me.id, tb, 'jpg', 'image/jpeg') : null; }).catch(function () { return null; }).then(function (t2) { if (t2) { thumb = t2; subidos.push(t2); } });
          });
        }).then(function () { return envia(k + 1); });
      };
      (pend && r0.tipo === 'foto' ? subirOriginal(ri, r0.blob) : Promise.resolve(null)).then(function (o) { orig = o; return envia(0); }).then(function () {
        var c0 = caminhos[0] || null;
        return sb.from('fl_posts').insert({ user_id: S.me.id, texto: t || null, midia: c0 && c0.p, midias: n > 1 ? caminhos : null, thumb: thumb, tipo: c0 ? c0.t : null, visibilidade: vis, revisao: pend ? 'pendente' : 'ok', verif: temVid ? 2 : null, revisao_motivo: r0 && r0.motivoRev || null, idade_est: ri && ri.idade != null ? ri.idade : null, revisao_orig: orig, temp_horas: temp }).then(function (r) { if (r.error) throw r.error; });
      }).then(function () { carregando(false); m.fechar(); if (pend) avisoRevisao('a postagem', r0 && r0.motivoRev); else toast(temp ? 'Publicado! ⏱ Some em ' + (temp === 168 ? '7 dias' : temp + ' h') + '.' : 'Publicado! 🔥'); S.pilha = []; S.feedAba = 'todos'; abrirAba('feed'); })   /* 1.7.7: "Para você" não mostra os meus; abre Todos (o post novo no topo) */
        .catch(function (e) { carregando(false); if (subidos.length) FL.apagarArquivos(subidos); aviso(FL.erro(e)); });
    };
  }

  /* Vídeo (feed e chat, mesmas regras): até 50 MB e 60 s. 1.5: sem checagem de fala (vosk removido).
     1.7.3: mais de 60 s NÃO é mais recusado: fica com os primeiros 60 s (FL.cortarVideo: corte rápido sem recodificar,
     MP4/MOV; se não der, marca gravar=true e o plano B FL.gravarCorte roda no toque de Postar/Enviar; aparelho sem
     gravação -> mensagem antiga). Até 60 s: caminho de sempre. Aviso na tela: "O máximo é 60 segundos. Pode postar...".
     Só com o "Filtro de fotos" ligado no ADM: números escritos (OCR em 4 quadros) -> recusa; criança/menor nos quadros
     -> recusa (dúvida -> revisão). Resolve {tipo:'video',...} ou null. */
  function validarVideo(f, onde) {
    carregando(true, 'Lendo o vídeo...');
    return FL.infoVideo(f).then(function (info) {
      var longo = info.dur > FL.VIDEO_MAX_S + 0.5;
      if (!longo && f.size > FL.VIDEO_MAX_B) { carregando(false); FL.soltarVideo(info, true); aviso('Vídeo grande demais (máximo 50 MB). Grave um vídeo mais curto.'); return null; }
      var ext = (f.name.match(/\.(mp4|mov|m4v|webm)$/i) || [0, /webm/.test(f.type) ? 'webm' : /quicktime/.test(f.type) ? 'mov' : 'mp4'])[1].toLowerCase(); if (ext === 'm4v') ext = 'mp4';
      var tipo = ext === 'mov' ? 'video/quicktime' : ext === 'webm' ? 'video/webm' : 'video/mp4';
      if (longo) FL.soltarVideo(info);   /* libera o decodificador antes de abrir o cortado */
      var corte = !longo ? Promise.resolve(null) : (carregando(true, 'Cortando para os primeiros ' + FL.VIDEO_MAX_S + ' s...'), FL.cortarVideo(f));
      return corte.then(function (c) {
        var extra = {}, blob = f;
        if (longo && c) {   /* corte rápido deu certo */
          URL.revokeObjectURL(info.url); info = c.info; blob = c.blob;
          extra = { cortado: true, durCorte: Math.round(c.dur), msCorte: c.ms, bytesAntes: c.antes };
          try { console.log('[corte] ' + c.ms + ' ms, ' + (c.antes / 1048576).toFixed(1) + ' MB -> ' + (c.depois / 1048576).toFixed(1) + ' MB, ' + c.dur.toFixed(1) + ' s'); } catch (e) {}
        } else if (longo) {   /* plano B no toque de Postar/Enviar (ou mensagem antiga) */
          if (!FL.mimeGravacao()) { carregando(false); FL.soltarVideo(info, true); aviso('O vídeo pode ter no máximo ' + FL.VIDEO_MAX_S + ' segundos.'); return null; }
          extra = { gravar: true }; try { info.v.src = info.url; } catch (e) {}   /* volta o original (filtros/prévia) */
        }
        var pronto = function (ri) { var o = { tipo: 'video', blob: blob, url: info.url, ext: ext, ctype: tipo, idade: ri, motivoRev: ri.status !== 'ok' ? 'idade incerta' : null }; for (var k in extra) o[k] = extra[k]; return o; };
        if (!FL.filtros.fotos) { carregando(false); return pronto({ status: 'ok', idade: null }); }
        carregando(true, 'Verificando o vídeo...');
        var inf2 = extra.gravar ? { v: info.v, url: info.url, dur: Math.min(info.dur, FL.VIDEO_MAX_S), w: info.w, h: info.h } : info;
        return FL.videoTemNumero(inf2).then(function (tem) {
          if (tem) { carregando(false); sb.rpc('fl_log_hit', { p_onde: 'video-' + onde, p_trecho: '[vídeo com números escritos]' }).then(function () {}); aviso('Encontramos números escritos neste vídeo. Vídeos com números/contatos não são permitidos.', '🚫 Vídeo recusado'); return null; }
          return FL.videoIdade(inf2).then(function (ri) {
            carregando(false);
            if (ri.status === 'bloqueio') { bloquearMenor('video-' + onde, ri); return null; }
            return pronto(ri);
          });
        });
      });
    }).catch(function (e) { carregando(false); aviso(FL.erro(e)); return null; });
  }
  /* texto do aviso de corte (prévia do feed e do chat) */
  function avisoCorteHtml(v) {
    if (!v || (!v.cortado && !v.gravar)) return '';
    var s = v.cortado ? v.durCorte : FL.VIDEO_MAX_S;
    return '<p class="aviso-corte" id="avcorte">✂️ O máximo é ' + FL.VIDEO_MAX_S + ' segundos. Pode postar: o vídeo será cortado nos primeiros ' + s + ' s' +
      (v.cortado && s < FL.VIDEO_MAX_S - 1 ? ' (limite de 50 MB)' : '') + '.' + (v.gravar ? '<br><span class="mu sm">Ao enviar, o corte leva cerca de 1 minuto: deixe a tela ligada.</span>' : '') + '</p>';
  }
  /* plano B (tempo real) com barra de progresso e Cancelar. TEM que ser chamado direto no toque (som no iPhone).
     Resolve o vídeo já cortado (mesmo objeto, blob/ext/ctype trocados) ou null se cancelou/falhou. */
  function gravarCorteUI(v) {
    var m = modal('<p class="dlg-msg">Preparando vídeo (cortando para ' + FL.VIDEO_MAX_S + ' s)…</p><div class="barra-corte"><i id="bcp"></i></div><p class="mu sm" id="bct">0%</p><p class="mu sm">Leva o tempo do trecho (até 1 min). Deixe a tela ligada e o app aberto.</p><button class="b b2" id="bcx">Cancelar</button>', { fixo: true, titulo: 'Preparando vídeo' });
    var g = FL.gravarCorte(v.blob, FL.VIDEO_MAX_S, function (fr) { var p = Math.round(fr * 100), b = U.$('#bcp', m.el); if (b) { b.style.width = p + '%'; U.$('#bct', m.el).textContent = p + '%'; } });
    if (!g) { m.fechar(); aviso('O vídeo pode ter no máximo ' + FL.VIDEO_MAX_S + ' segundos.'); return Promise.resolve(null); }
    U.$('#bcx', m.el).onclick = function () { g.cancelar(); };
    U.$('[data-fechar]', m.el).onclick = function () { g.cancelar(); };
    return g.p.then(function (r) {
      m.fechar(); v.blob = r.blob; v.ext = r.ext; v.ctype = r.ctype; v.gravar = false; v.cortado = true; v.durCorte = Math.round(r.dur); return v;
    }, function (e) { m.fechar(); if (!e || !e.cancelado) aviso(FL.erro(e)); else toast('Envio cancelado.'); return null; });
  }
  /* ================= EXPLORAR ================= */
  function abaExplorar() {
    casca('Explorar', '<div class="card"><div class="row"><input id="fc" placeholder="Filtrar por cidade" value="' + U.esc(S.filtro.cidade) + '"><select id="fu" style="flex:0 0 90px"><option value="">UF</option>' + UFS.map(function (u) { return '<option' + (S.filtro.uf === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select><button class="s p" id="fb" style="flex:0 0 auto">Buscar</button></div><div class="wrap ftipo" style="margin-top:10px">' + FL.GRUPOS.map(function (g) { return '<button class="chip' + ((S.filtro.tipo || '') === g[0] ? ' on' : '') + '" data-ft="' + g[0] + '">' + g[1] + '</button>'; }).join('') + '</div></div><div id="lst"><div class="vazio"><span class="spin"></span></div></div>');
    U.$('#fb').onclick = function () { S.filtro = { cidade: U.$('#fc').value.trim(), uf: U.$('#fu').value, tipo: S.filtro.tipo || '' }; abaExplorar(); };
    U.$$('[data-ft]').forEach(function (b) { b.onclick = function () { S.filtro = { cidade: U.$('#fc').value.trim(), uf: U.$('#fu').value, tipo: b.dataset.ft }; abaExplorar(); }; });
    U.$('#fc').onkeydown = function (e) { if (e.key === 'Enter') U.$('#fb').click(); };
    if (S.me.status !== 'aprovado') { U.$('#lst').innerHTML = '<div class="vazio">Os perfis aparecem aqui quando o seu perfil for aprovado. 🔥</div>'; return; }
    var q = sb.from('fl_profiles').select('id,apelido,nome1,idade1,nome2,idade2,cidade,uf,desejos,fotos,premium_until,status,tipo,visto_em').eq('status', 'aprovado').neq('id', S.me.id).order('created_at', { ascending: false }).limit(80);
    if (S.filtro.cidade) q = q.ilike('cidade', '%' + S.filtro.cidade.replace(/[%_,()]/g, '') + '%');
    if (S.filtro.uf) q = q.eq('uf', S.filtro.uf);
    q = FL.filtrarTipo(q, S.filtro.tipo);
    var tk = S.expTk = (S.expTk || 0) + 1;   /* 1.6: só a busca mais recente desenha (troca rápida de filtro) */
    q.then(function (r) {
      if (tk !== S.expTk || !U.$('#lst')) return;
      if (r.error) throw r.error;
      var l = r.data || [];
      U.$('#lst').innerHTML = l.length ? '<div class="grade">' + l.map(function (c) {
        return '<div class="cc" data-id="' + c.id + '">' + '<div class="cc-fw">' + (c.fotos && c.fotos[0] ? fotoEsp('<img class="ft" data-foto="' + U.esc(c.fotos[0]) + '">', c.id) : '<div class="ft semfoto"></div>') + (FL.estaOnline(c) ? '<i class="on-dot cc-on" title="Online agora"></i>' : '') + '</div>' +
          (FL.isPremium(c) ? '<span class="tag ouro pr">★</span>' : '') + '<div class="inf"><b>' + U.esc(c.apelido) + '</b><span class="ctipo">' + FL.tipoInfo(c.tipo).ic + ' ' + U.esc(FL.tipoInfo(c.tipo).nome) + '</span><span class="mu sm">' + nomes(c) + '</span><br><span class="mu sm">📍 ' + U.esc(c.cidade) + '/' + U.esc(c.uf) + '</span></div></div>';
      }).join('') + '</div>' : '<div class="vazio">Nenhum perfil encontrado' + (S.filtro.cidade || S.filtro.uf || S.filtro.tipo ? ' com esse filtro.' : ' ainda.') + '</div>';
      FL.preencher(U.$('#lst'));
      U.$$('.cc').forEach(function (d) { d.onclick = function () { irPara(function () { verCasal(d.dataset.id); }); }; });
    }).catch(function (e) { if (U.$('#lst')) U.$('#lst').innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }

  /* ================= PERFIL DE OUTRO CASAL ================= */
  /* 1.6: cabeçalho do perfil (como no d4swing): visualizações · seguindo · seguidores; tipo, cidade, idades, busca, desde, online */
  function numCurto(n) { n = n || 0; return n >= 1e6 ? (Math.round(n / 1e5) / 10 + ' mi').replace('.', ',') : n >= 1000 ? (Math.floor(n / 100) / 10 + ' mil').replace('.', ',').replace(',0 ', ' ') : String(n); }
  function perfilTopo(c, fi, vis) {
    var t = FL.tipoInfo(c.tipo), on = FL.online(c);
    return '<div class="pstats"><div data-st="visitas"><b id="pvis">' + (vis == null ? '…' : numCurto(vis)) + '</b><span>visualizações</span></div><div data-st="seguindo"><b id="pseg">' + numCurto(fi.seguindo) + '</b><span>seguindo</span></div><div data-st="seguidores"><b id="psdr">' + numCurto(fi.seguidores) + '</b><span>seguidores</span></div></div>' +
      '<div class="pinfo"><div><span class="pt-ic">' + t.ic + '</span> <span data-tipo="' + t.id + '">' + U.esc(t.nome) + '</span><span>🏠 ' + U.esc(c.cidade) + '/' + U.esc(c.uf) + '</span></div>' +
      '<div><span>🎂 ' + FL.idades(c) + '</span>' + (c.orientacao ? '<span>💞 ' + U.esc(c.orientacao) + '</span>' : '') + '</div>' +
      (c.busca && c.busca.length ? '<div>🔍 Busca ' + c.busca.map(U.esc).join(', ') + '</div>' : '') +
      '<div><span>📅 ' + FL.desde(c.created_at) + '</span>' + (on ? '<span class="' + (/^Online/.test(on) ? 'onl' : '') + '">' + (/^Online/.test(on) ? '🟢 ' : '🕘 ') + on + '</span>' : '') + '</div></div>';
  }
  function bioHTML(c) { return c.bio ? '<p class="bio clamp" id="pbio">' + U.esc(c.bio) + '</p><button class="lnk vmais" id="pvm" hidden>ver mais</button>' : ''; }
  function ligarBio(el) {
    var b = U.$('#pbio', el), v = U.$('#pvm', el); if (!b || !v) return;
    if (b.scrollHeight > b.clientHeight + 2) v.hidden = false;
    v.onclick = function () { var ab = b.classList.toggle('clamp'); v.textContent = ab ? 'ver mais' : 'ver menos'; };
  }
  /* abas do perfil: Principal (postagens) | Fotos N (grade) */
  function abasPerfil(el, uid, chave) {
    S[chave] = 'principal';
    el.innerHTML = abasPF(chave, null) + '<div id="' + chave + '_p"><span class="spin"></span></div><div id="' + chave + '_f" hidden></div>';
    contarFotos(uid).then(function (n) { var e = U.$('#' + chave + ' .nf'); if (e) e.textContent = n == null ? '' : n; });
    var feito = {};
    ligarAbasPF(chave, function (t) {
      U.$('#' + chave + '_p').hidden = t !== 'principal'; U.$('#' + chave + '_f').hidden = t !== 'fotos';
      if (feito[t]) return; feito[t] = 1;
      if (t === 'principal') carregarFeed(U.$('#' + chave + '_p'), uid, 30); else gradeFotos(U.$('#' + chave + '_f'), uid);
    });
  }
  function verCasal(id) {
    var mn = casca('Perfil', '<div class="vazio"><span class="spin"></span></div>', { voltar: true });
    Promise.all([
      sb.from('fl_profiles').select('*').eq('id', id).maybeSingle(),
      sb.from('fl_likes').select('from_id,to_id').or('and(from_id.eq.' + S.me.id + ',to_id.eq.' + id + '),and(from_id.eq.' + id + ',to_id.eq.' + S.me.id + ')'),
      sb.rpc('fl_follow_info', { p_user: id }),
      sb.rpc('fl_ver_perfil', { p_user: id })
    ]).then(function (rs) {
      var c = rs[0].data; if (!c) { mn.innerHTML = '<div class="vazio">Este perfil não está disponível.</div>'; return; }
      var lk = rs[1].data || [], euCurti = lk.some(function (l) { return l.from_id === S.me.id; }), curtiu = lk.some(function (l) { return l.from_id === id; });
      var fi = rs[2].data || {}, prem = FL.isPremium(S.me);
      mn.innerHTML = (c.fotos.length ? '<div class="fotos">' + c.fotos.map(function (f) { return fotoEsp('<img data-foto="' + U.esc(f) + '" data-ver="' + U.esc(f) + '" data-esp="' + U.esc(c.id) + '">', c.id); }).join('') + '</div>' : '') +
        '<div class="card"><div class="between"><div class="pnome">' + avatar(c) + '<h3>' + U.esc(c.apelido) + FL.estrela(c) + '</h3></div>' + (FL.isPremium(c) ? '<span class="tag ouro">★ Premium</span>' : '') + '</div>' +
        '<div class="mu sm">' + nomes(c) + (fi.me_segue ? ' · <span class="tag g">segue vocês</span>' : '') + '</div>' + perfilTopo(c, fi, rs[3].data) +
        (euCurti && curtiu && prem ? '<p><span class="tag ok">🎉 Vocês deram match</span></p>' : '') +
        '<div class="acoes"><button class="b ' + (fi.eu_sigo ? 'b2' : '') + '" id="bs" style="margin:0">' + (fi.eu_sigo ? '✓ Seguindo' : '➕ Seguir') + '</button>' +
        '<button class="b ' + (euCurti ? 'b2' : '') + '" id="bc" style="margin:0">' + (euCurti ? '💔 Descurtir' : '❤️ Curtir') + '</button>' +
        '<button class="b" id="bm" style="margin:0">💬 Chamar' + (prem ? '' : '<span class="lock">🔒</span>') + '</button></div>' +
        bioHTML(c) +
        (c.desejos.length ? '<label>Desejos</label><div class="wrap">' + c.desejos.map(function (d) { return '<span class="tag">' + U.esc(d) + '</span>'; }).join('') + '</div>' : '') +
        (c.desejos_txt ? '<p class="mu" style="white-space:pre-wrap">' + U.esc(c.desejos_txt) + '</p>' : '') +
        '<div class="wrap" style="margin-top:14px"><button class="s" id="bb">🚫 Bloquear</button><button class="s r" id="bd">⚠️ Denunciar</button><button class="s r" id="bdm">🧒 Menor de idade</button></div></div>' +
        '<div id="pc"></div>';
      FL.preencher(mn); ligarBio(mn);
      abasPerfil(U.$('#pc'), id, 'pfAba');
      U.$('#bs').onclick = function () {
        if (S.me.status !== 'aprovado') return aviso('Seguir fica liberado quando o perfil for aprovado.');
        var op = fi.eu_sigo ? sb.from('fl_follows').delete().eq('follower', S.me.id).eq('followed', id) : sb.from('fl_follows').insert({ follower: S.me.id, followed: id });
        op.then(function (r) { if (r.error) return aviso(FL.erro(r.error)); toast(fi.eu_sigo ? 'Deixou de seguir.' : 'Seguindo! Este perfil agora também vê o que vocês postarem como "Só quem eu sigo".'); verCasal(id); });
      };
      U.$('#bc').onclick = function () {
        if (S.me.status !== 'aprovado') return travado('curtir');
        var op = euCurti ? sb.from('fl_likes').delete().eq('from_id', S.me.id).eq('to_id', id) : sb.from('fl_likes').insert({ from_id: S.me.id, to_id: id });
        op.then(function (r) {
          if (r.error) throw r.error;
          if (!euCurti && curtiu && prem) {
            dlg('🎉 Deu match! Vocês e ' + c.apelido + ' se curtiram.', 'Chamar agora', false, 'Depois').then(function (ok) { if (ok) irPara(function () { abrirChat(id); }); else verCasal(id); });
          } else { toast(euCurti ? 'Curtida removida.' : 'Curtido! ❤️'); verCasal(id); }
        }).catch(function (e) { aviso(FL.erro(e)); });
      };
      U.$('#bm').onclick = function () { if (!prem) return travado('chamar'); irPara(function () { abrirChat(id); }); };
      U.$('#bb').onclick = function () { bloquear(c); };
      U.$('#bd').onclick = function () { denunciar(c, 'perfil', null); };
      U.$('#bdm').onclick = function () { denunciar(c, 'perfil', null, FL.MOTIVO_MENOR); };
    }).catch(function (e) { mn.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }
  function bloquear(c) {
    dlg('Bloquear ' + c.apelido + '? Vocês não vão mais se ver, nem trocar mensagens.', 'Bloquear', true).then(function (ok) {
      if (!ok) return;
      sb.from('fl_blocks').insert({ blocker: S.me.id, blocked: c.id }).then(function (r) {
        if (r.error && !/duplicate/i.test(r.error.message)) return aviso(FL.erro(r.error));
        toast('Perfil bloqueado.'); S.pilha = []; abrirAba('feed');
      });
    });
  }
  function denunciar(c, contexto, ref, motivo) {
    var m = modal('<p class="mu">Denunciar <b>' + U.esc(c.apelido) + '</b>. A administração vai analisar.</p>' + (motivo === FL.MOTIVO_MENOR ? '<p class="rev-tag e" style="margin:0 0 8px">🧒 Imagens de crianças ou menores de 18 anos são proibidas. A denúncia vai com prioridade para a administração.</p>' : '') + '<label>Motivo</label><select id="dm">' + FL.MOTIVOS.map(function (x) { return '<option' + (x === motivo ? ' selected' : '') + '>' + U.esc(x) + '</option>'; }).join('') + '</select><label>Detalhes (opcional)</label><textarea id="dd" maxlength="1000"></textarea>' +
      '<label style="display:flex;gap:4px;color:var(--tx)"><input type="checkbox" id="dbq"' + (contexto === 'post' ? '' : ' checked') + '><span>Bloquear este perfil também</span></label><button class="b b3" id="denv">Enviar denúncia</button>', { titulo: 'Denunciar' });
    U.$('#denv', m.el).onclick = function () {
      var bq = U.$('#dbq', m.el).checked;
      sb.from('fl_reports').insert({ reporter: S.me.id, target: c.id, contexto: contexto, ref_id: ref, motivo: U.$('#dm', m.el).value, detalhe: U.$('#dd', m.el).value.trim() || null }).then(function (r) {
        if (r.error) throw r.error;
        return bq ? sb.from('fl_blocks').insert({ blocker: S.me.id, blocked: c.id }) : null;
      }).then(function () { m.fechar(); toast('Denúncia enviada. Obrigado!'); if (bq) { S.pilha = []; abrirAba('feed'); } }).catch(function (e) { aviso(FL.erro(e)); });
    };
  }

  /* ================= CURTIDAS / MATCHES ================= */
  function abaCurtidas() {
    var mn = casca('Curtidas', '<div class="vazio"><span class="spin"></span></div>');
    var prem = FL.isPremium(S.me);
    Promise.all([sb.from('fl_likes').select('from_id,to_id,created_at').or('from_id.eq.' + S.me.id + ',to_id.eq.' + S.me.id).order('created_at', { ascending: false }), sb.rpc('fl_likes_recebidas')]).then(function (rr) {
      var r = rr[0]; if (r.error) throw r.error;
      var l = r.data || [], euCurti = {}, meCurtiram = {};
      l.forEach(function (x) { if (x.from_id === S.me.id) euCurti[x.to_id] = 1; else meCurtiram[x.from_id] = 1; });
      var ids = Object.keys(euCurti).concat(Object.keys(meCurtiram)).filter(function (v, i, a) { return a.indexOf(v) === i; });
      return (ids.length ? sb.from('fl_profiles').select('id,apelido,nome1,idade1,nome2,idade2,cidade,uf,fotos,status,premium_until,tipo').in('id', ids) : Promise.resolve({ data: [] })).then(function (rc) {
        var mp = {}; (rc.data || []).forEach(function (c) { mp[c.id] = c; });
        var item = function (id) { var c = mp[id]; if (!c) return ''; return '<div class="conv" data-id="' + id + '">' + avatar(c) + '<div class="t"><b>' + U.esc(c.apelido) + FL.estrela(c) + '</b><span>' + nomes(c) + ' · ' + U.esc(c.cidade) + '</span></div></div>'; };
        var matches = Object.keys(euCurti).filter(function (id) { return meCurtiram[id] && mp[id]; });
        var recebidas = Object.keys(meCurtiram).filter(function (id) { return mp[id]; });
        var h = '';
        if (prem) {
          h += '<div class="card"><h3>🎉 Matches</h3>' + (matches.length ? matches.map(item).join('') : '<p class="mu">Quando um perfil que vocês curtiram curtir de volta, aparece aqui.</p>') + '</div>';
          h += '<div class="card"><h3>❤️ Curtiram vocês</h3>' + (recebidas.length ? recebidas.map(item).join('') : '<p class="mu">Ninguém ainda. Capriche nas fotos e na bio!</p>') + '</div>';
        } else {
          var n = rr[1].data || 0;
          h += '<div class="card" style="text-align:center"><div class="big">' + n + '</div><p>' + (n === 1 ? 'perfil curtiu' : 'perfis curtiram') + ' vocês 🔒</p><button class="b bo" id="vp">👑 Ver quem curtiu com o Premium</button></div>';
        }
        var ec = Object.keys(euCurti).filter(function (i) { return mp[i]; });
        h += '<div class="card"><h3>Vocês curtiram</h3>' + (ec.length ? ec.map(item).join('') : '<p class="mu">Toque em ❤️ Curtir em um perfil.</p>') + '</div>';
        mn.innerHTML = (S.me.status === 'pendente' ? bannerPendente() : '') + h;
        FL.preencher(mn);
        if (U.$('#vp')) U.$('#vp').onclick = function () { travado('ver_curtidas'); };
        U.$$('.conv', mn).forEach(function (d) { d.onclick = function () { irPara(function () { verCasal(d.dataset.id); }); }; });
      });
    }).catch(function (e) { mn.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }

  /* ================= CONVERSAS (só Premium) ================= */
  function badge() {
    var t = U.$('[data-aba="conversas"]'); if (!t) return; var b = U.$('.bd', t);
    if (S.naoLidas) { if (!b) { b = document.createElement('span'); b.className = 'bd'; t.appendChild(b); } b.textContent = S.naoLidas; } else if (b) b.parentNode.removeChild(b);
  }
  function contarNaoLidas() {
    if (!S.me) return;
    Promise.all([sb.rpc('fl_unread_count'), contarSuporte()]).then(function (rs) { S.naoLidas = (rs[0].data || 0) + (S.supNaoLidas || 0); badge(); });
    contarNotif();   /* 1.7.7 */
  }
  /* ================= FIRELOVE SUPORTE (1.4): mensagens oficiais do ADM =================
     Só o ADM escreve como Suporte (banco: RLS + gatilho). Aparece fixo no topo de Conversas (Free e Premium) e em Perfil.
     Mensagem nova abre um aviso ao abrir o app até tocarem "Li e entendi". */
  var SELO = '<span class="selo-of">✔ OFICIAL</span>';
  function contarSuporte() {
    return sb.from('fl_support_msgs').select('id', { count: 'exact', head: true }).eq('user_id', S.me.id).eq('de_adm', true).is('lida_em', null)
      .then(function (r) { S.supNaoLidas = r.count || 0; return S.supNaoLidas; }, function () { return 0; });
  }
  function cardSuporte() {
    return '<div class="card conv sup-card" id="supc"><div class="av sup-av">🔥</div><div class="t"><b>FireLove Suporte ' + SELO + '</b><span>Mensagens oficiais da administração</span></div>' +
      (S.supNaoLidas ? '<span class="nlida">' + S.supNaoLidas + '</span>' : '') + '</div>';
  }
  function ligarCardSuporte(el) { var c = U.$('#supc', el); if (c) c.onclick = function () { irPara(abrirSuporte); }; }
  function marcarLidas(ids) {
    if (!ids.length) return Promise.resolve();
    return sb.rpc('fl_suporte_li', { p_ids: ids }).then(function () { return contarNaoLidas(); });
  }
  function suporteAoAbrir() {
    sb.from('fl_support_msgs').select('id,texto,created_at').eq('user_id', S.me.id).eq('de_adm', true).is('lida_em', null).order('created_at').limit(10).then(function (r) {
      var l = r.data || []; if (!l.length) return;
      var m = modal('<div class="sup-pop"><div class="sup-h"><span class="sup-av">🔥</span><b>FireLove Suporte</b> ' + SELO + '</div>' +
        l.map(function (x) { return '<div class="sup-msg"><p>' + U.esc(x.texto) + '</p><span class="mu sm">' + U.dataHora(x.created_at) + '</span></div>'; }).join('') +
        '<button class="b" id="supli">✓ Li e entendi</button><button class="lnk" id="supre" style="display:block;margin:6px auto 0">Responder ao Suporte</button></div>', { fixo: true });
      U.$('#supli', m.el).onclick = function () { marcarLidas(l.map(function (x) { return x.id; })).then(function () { m.fechar(); toast('Obrigado! Confirmação registrada.'); }); };
      U.$('#supre', m.el).onclick = function () { marcarLidas(l.map(function (x) { return x.id; })).then(function () { m.fechar(); irPara(abrirSuporte); }); };
    });
  }
  function abrirSuporte() {
    pararChat();
    var mn = casca('FireLove Suporte', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semAbas: true, semAviso: true, semLive: true });
    var bar = document.createElement('div'); bar.className = 'envio';
    bar.innerHTML = '<textarea id="st" placeholder="Responder ao Suporte" maxlength="2000"></textarea><button id="se">➤</button>';
    document.body.appendChild(bar);
    function carregar() {
      sb.from('fl_support_msgs').select('*').eq('user_id', S.me.id).order('created_at').limit(300).then(function (r) {
        if (!U.$('#ch') && !mn.isConnected) return;
        var l = r.data || [];
        mn.innerHTML = '<div class="card sup-info">' + SELO + ' <span class="sm">Este é o único canal oficial da administração do FireLove. Nenhum perfil consegue escrever aqui como Suporte.</span></div><div class="chat" id="ch">' +
          (l.length ? l.map(function (x) {
            return '<div class="bal' + (x.de_adm ? ' sup' : ' eu') + '">' + (x.de_adm ? '<b class="sup-de">🔥 FireLove Suporte ' + SELO + '</b>' : '') + U.esc(x.texto) + '<small>' + U.dataHora(x.created_at) + (x.de_adm && x.lida_em ? ' · ✓ lida' : '') + '</small></div>';
          }).join('') : '<div class="vazio">Nenhuma mensagem do Suporte ainda.<br><span class="sm">Se precisarem, escrevam aqui.</span></div>') + '</div>';
        window.scrollTo(0, document.body.scrollHeight);
        marcarLidas(l.filter(function (x) { return x.de_adm && !x.lida_em; }).map(function (x) { return x.id; }));
      });
    }
    U.$('#se').onclick = function () {
      var t = U.$('#st').value.trim(); if (!t) return;
      if (!FL.textoOk(t, 'suporte')) return;
      U.$('#se').disabled = true;
      sb.from('fl_support_msgs').insert({ user_id: S.me.id, de_adm: false, texto: t }).then(function (r) {
        U.$('#se').disabled = false;
        if (r.error) return aviso(FL.erro(r.error));
        U.$('#st').value = ''; toast('Enviado ao Suporte.'); carregar();
      });
    };
    carregar();
  }
  function ouvirMensagens() {
    contarNaoLidas();
    if (S.canal) return;
    try {
      S.canal = sb.channel('fl-msg-' + S.me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fl_messages', filter: 'to_id=eq.' + S.me.id }, function (p) {
        var m = p.new;
        if (S.chatCom === m.from_id) return carregarChat();
        contarNaoLidas();
        if (NATIVE && FLNative.alerta) try { FLNative.alerta(); } catch (e) {}
        toast('💬 Nova mensagem');
        if (S.tab === 'conversas' && !S.pilha.length) abaConversas();
      }).subscribe();
    } catch (e) {}
    setInterval(contarNaoLidas, 60000);
  }
  function abaConversas() {
    if (!FL.isPremium(S.me)) {
      var mn0 = casca('Conversas', cardSuporte() + '<div class="card" style="text-align:center"><div style="font-size:46px">💬🔒</div><h3>Conversas são exclusivas do Premium</h3>' +
        (S.naoLidas ? '<p><b>Vocês têm ' + S.naoLidas + ' mensage' + (S.naoLidas === 1 ? 'm' : 'ns') + ' esperando.</b></p>' : '') +
        '<p class="mu">Na conta Free vocês postam fotos, comentam, curtem e seguem. Para chamar e responder perfis no privado, assinem o Premium.</p><button class="b bo" id="vp">👑 Ver planos Premium</button></div>');
      U.$('#vp', mn0).onclick = function () { travado('responder'); }; ligarCardSuporte(mn0);
      return;
    }
    var mn = casca('Conversas', '<div class="vazio"><span class="spin"></span></div>');
    sb.from('fl_messages').select('id,from_id,to_id,texto,foto,midia_tipo,audio,lida,created_at,temporaria,apagada_em').or('from_id.eq.' + S.me.id + ',to_id.eq.' + S.me.id).order('created_at', { ascending: false }).limit(500).then(function (r) {
      if (r.error) throw r.error;
      var por = {}, ordem = [];
      (r.data || []).forEach(function (m) { var o = m.from_id === S.me.id ? m.to_id : m.from_id; if (!por[o]) { por[o] = { ult: m, n: 0 }; ordem.push(o); } if (m.to_id === S.me.id && !m.lida) por[o].n++; });
      return (ordem.length ? sb.from('fl_profiles').select('id,apelido,fotos,premium_until,status,visto_em').in('id', ordem) : Promise.resolve({ data: [] })).then(function (rc) {
        var mp = {}; (rc.data || []).forEach(function (c) { mp[c.id] = c; });
        var vis = ordem.filter(function (o) { return mp[o]; });
        mn.innerHTML = cardSuporte() + (vis.length ? '<div class="card">' + vis.map(function (o) {
          var c = mp[o], u = por[o].ult;
          return '<div class="conv" data-id="' + o + '">' + avatar(c) + '<div class="t"><b>' + U.esc(c.apelido) + FL.estrela(c) + '</b><span>' + (u.from_id === S.me.id ? 'Vocês: ' : '') + (u.apagada_em ? '🚫 Mensagem apagada' : u.texto ? U.esc(u.texto) : u.audio ? '🎤 Áudio' : u.temporaria ? '⏱ ' + (u.midia_tipo === 'video' ? 'Vídeo' : 'Foto') + ' temporária' : u.midia_tipo === 'video' ? '🎬 Vídeo' : '📷 Foto') + '</span></div><div style="text-align:right"><span class="mu sm">' + U.quando(u.created_at) + '</span>' + (por[o].n ? '<br><span class="nlida">' + por[o].n + '</span>' : '') + '</div></div>';
        }).join('') + '</div>' : '<div class="vazio">Nenhuma conversa ainda.<br>Abra um perfil e toque em 💬 Chamar.</div>');
        FL.preencher(mn); ligarCardSuporte(mn);
        U.$$('.conv[data-id]', mn).forEach(function (d) { d.onclick = function () { irPara(function () { abrirChat(d.dataset.id); }); }; });
      });
    }).catch(function (e) { mn.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }
  function pararChat() { if (S.poll) clearInterval(S.poll); S.poll = null; S.chatCom = null; ultimoChat = '';   /* 1.7: sem isso, reabrir a MESMA conversa deixava o chat vazio */ if (S.grav) { S.grav.cancelar(); S.grav = null; } if (window.FLAudio) FLAudio.pararTudo(); S.resp = null; document.body.classList.remove('com-resp'); var b = U.$('.envio'); if (b) b.remove(); }
  function abrirChat(id) {
    pararChat();
    if (!FL.isPremium(S.me)) return travado('chamar');
    var mn = casca('Conversa', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semAbas: true, semAviso: true, semLive: true });
    sb.from('fl_profiles').select('id,apelido,fotos,premium_until,status,visto_em').eq('id', id).maybeSingle().then(function (r) {
      var c = r.data;
      if (!c) { mn.innerHTML = '<div class="vazio">Este perfil não está disponível.</div>'; return; }
      S.chatCom = id; S.citadas = {}; S.resp = null;
      chatTopo(c);
      var hb = document.createElement('button'); hb.textContent = '⋯'; U.$('header').appendChild(hb);
      hb.onclick = function () {
        var m = modal('<button class="b b2" id="o1">👤 Ver perfil</button><button class="b b2" id="o2">🚫 Bloquear</button><button class="b b3" id="o3">⚠️ Denunciar conversa</button>', { titulo: c.apelido });
        U.$('#o1', m.el).onclick = function () { m.fechar(); pararChat(); irPara(function () { verCasal(id); }); };
        U.$('#o2', m.el).onclick = function () { m.fechar(); bloquear(c); };
        U.$('#o3', m.el).onclick = function () { m.fechar(); denunciar(c, 'chat', null); };
      };
      if (U.$('#hp')) U.$('#hp').remove();
      mn.innerHTML = '<div class="chat" id="ch"></div>';
      var bar = document.createElement('div'); bar.className = 'envio';
      bar.innerHTML = '<button class="cam" id="cf">📷</button><textarea id="ct" placeholder="Mensagem" maxlength="2000"></textarea><button class="mic" id="cm" aria-label="Gravar áudio">🎤</button><button id="ce">➤</button>';
      document.body.appendChild(bar);
      /* 1.5: áudio estilo WhatsApp — segure o 🎤 (toque rápido = grava sem segurar) */
      if (window.FLAudio) S.grav = FLAudio.ligar({ barra: bar, botao: U.$('#cm'), enviar: function (blob, ms, tipo) {
        toast('Enviando áudio…');
        var rp = S.resp;
        FLAudio.enviar(sb, S.me.id, id, blob, ms, tipo, rp).then(function () { if (S.resp === rp) cancelarResposta(); carregarChat(); }).catch(function (e) { erroResposta(e); });
      } });
      else U.$('#cm').remove();
      U.$('#ce').onclick = function () {
        var t = U.$('#ct').value.trim(); if (t && !FL.textoOk(t, 'chat')) return;
        /* número picado em várias mensagens: as minhas nesta conversa nos últimos 2 min (o banco confere de novo) */
        var rec = (S.chatMsgs || []).filter(function (m) { return m.from_id === S.me.id && m.texto && Date.now() - new Date(m.created_at).getTime() < Filtro.JANELA_MS; }).map(function (m) { return m.texto; });
        if (t && FL.filtros.numeros && Filtro.picado(rec, t)) { sb.rpc('fl_log_hit', { p_onde: 'chat-picado', p_trecho: rec.concat([t]).join(' | ').slice(0, 300) }).then(function () {}); return aviso(Filtro.MSG, '🚫 Números proibidos'); }
        enviar(t, null);
      };
      U.$('#cf').onclick = function () {
        var m = modal('<button class="b b2" id="x1">📷 Câmera</button><button class="b b2" id="x2">🖼️ Galeria</button><button class="b b2" id="x3">🎬 Vídeo</button><p class="mu sm">Depois de escolher aparece a prévia com a opção <b>⏱ Temporária</b> (a pessoa vê uma vez e some). Só conteúdo de vocês, todos 18+ e de acordo. Proibido menores e conteúdo de outras pessoas. Dá para pintar, pôr figurinhas e cobrir rostos. Vídeo até ' + FL.VIDEO_MAX_S + ' s.</p>', { titulo: 'Enviar foto ou vídeo' });
        var go = function (b) {
          if (!b) return;
          prepararFoto(b, 'chat').then(function (f) { if (f) previaChat({ tipo: 'foto', blob: f }); }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
        };
        U.$('#x1', m.el).onclick = function () { m.fechar(); FL.tirarFoto(false).then(go); };
        U.$('#x2', m.el).onclick = function () { m.fechar(); escolherFoto(false).then(function (fs) { if (fs[0]) return FL.reduzir(fs[0]).then(go); }); };
        U.$('#x3', m.el).onclick = function () {
          m.fechar();
          escolherFoto(false, false, true).then(function (fs) {
            var f = fs[0]; if (!f) return;
            if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm)$/i.test(f.name)) return FL.reduzir(f).then(go);
            return validarVideo(f, 'chat').then(function (v) { if (v) previaChat({ tipo: 'video', v: v }); });
          }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
        };
      };
      ligarMenuMsgs(U.$('#ch'));
      carregarChat();
      S.poll = setInterval(carregarChat, 8000);
    });
  }
  /* 1.8.2: topo do chat como no d4swing: foto redonda, apelido + ★ e, embaixo, "Online agora" / "Hoje, 21:40" / "Ontem, 21:40" / "Segunda-feira, 21:40" / "05/11/2026, 21:40" */
  function chatTopo(c) {
    var h = U.$('header'), h1 = U.$('h1', h); if (!h || !h1) return;
    var w = document.createElement('div'); w.className = 'chat-tit'; w.id = 'chtit';
    w.innerHTML = avatar0(c, 'av ch-av') + '<div class="ch-tx"><div class="ch-nm"><span class="ch-ap">' + U.esc(c.apelido) + '</span>' + FL.estrela(c) + '</div><div class="chat-on" id="chon"></div></div>';
    h1.parentNode.replaceChild(w, h1);
    var t = document.createElement('h1'); t.hidden = true; t.textContent = c.apelido; w.appendChild(t);   /* outras partes ainda procuram header h1 */
    FL.preencher(w);
    w.onclick = function () { pararChat(); irPara(function () { verCasal(c.id); }); };
    chatOnline(c);
  }
  function chatOnline(c) {
    var e = U.$('#chon'); if (!e) return;
    var on = FL.estaOnline(c);
    e.classList.toggle('on', on);
    e.innerHTML = on ? '<i class="on-dot"></i> Online agora' : U.esc(FL.vistoUltimo(c));
    if (S.chatOnT) clearTimeout(S.chatOnT);
    S.chatOnT = setTimeout(function () { if (S.chatCom !== c.id) return; sb.from('fl_profiles').select('id,visto_em').eq('id', c.id).maybeSingle().then(function (r) { if (r.data && S.chatCom === c.id) chatOnline(r.data); }); }, 60000);
  }
  function enviar(txt, foto, idade, orig, vid) {
    if (!txt && !foto) return;
    var id = S.chatCom, pend = FL.filtros.fotos && !!foto && (!idade || idade.status !== 'ok' || !!(vid && vid.motivoRev)), rp = S.resp;
    var ins = { from_id: S.me.id, to_id: id, texto: txt || null, foto: foto || null, midia_tipo: foto ? (vid ? 'video' : 'foto') : null, verif: vid ? 2 : null, revisao_motivo: vid && vid.motivoRev || null, revisao: pend ? 'pendente' : 'ok', idade_est: idade && idade.idade != null ? idade.idade : null, revisao_orig: orig || null };
    if (rp) ins.reply_to = rp;   /* 1.7.8: resposta a uma mensagem */
    sb.from('fl_messages').insert(ins).then(function (r) {
      if (r.error) { if (foto) FL.apagarArquivos([foto]); if (/FL_NUMERO_PROIBIDO/.test(r.error.message || '') && txt) sb.rpc('fl_log_hit', { p_onde: 'chat-servidor', p_trecho: txt.slice(0, 300) }).then(function () {}); throw r.error; }
      if (pend) avisoRevisao(vid ? 'o vídeo' : 'a foto', vid && vid.motivoRev);
      if (U.$('#ct') && txt) U.$('#ct').value = '';
      if (rp && S.resp === rp) cancelarResposta();
      carregarChat();
    }).catch(function (e) { erroResposta(e); });
  }
  /* 1.7: prévia antes de enviar no chat, com "⏱ Temporária (some depois de ver)". Igual no iPhone, Android e PC
     (antes não existia foto temporária no FireLove — não era só o iPhone). */
  function previaChat(md) {
    var url = URL.createObjectURL(md.tipo === 'video' ? md.v.blob : md.blob);
    var m = modal('<div class="prev-ch">' + (md.tipo === 'video' ? '<video src="' + url + '" controls playsinline muted></video>' : '<img src="' + url + '" alt="">') + '</div>' + (md.tipo === 'video' ? avisoCorteHtml(md.v) : '') +
      '<label class="tmp-sw"><input type="checkbox" id="pctmp"><span><b>⏱ Temporária</b> (some depois de ver)<br><span class="mu sm">A pessoa abre uma vez só; depois o arquivo é apagado do servidor.</span></span></label>' +
      (md.tipo === 'foto' && FL.marcaOn(S.cfg) ? '<p class="mu sm">🔏 A foto vai com a marca d\'água <b>@' + U.esc(String(S.me.apelido || '').trim().replace(/\s+/g, '_')) + '</b>.</p>' : '') +
      '<div class="row"><button class="s" id="pcx">Cancelar</button><button class="s p" id="pcok"><b>Enviar ➤</b></button></div>', { titulo: md.tipo === 'video' ? 'Enviar vídeo' : 'Enviar foto', aoFechar: function () { setTimeout(function () { URL.revokeObjectURL(url); }, 1000); } });
    U.$('#pcx', m.el).onclick = function () { m.fechar(); };
    U.$('#pcok', m.el).onclick = function () {
      var temp = U.$('#pctmp', m.el).checked; m.fechar();
      /* 1.7.3: plano B do corte (tempo real) começa aqui, dentro do toque */
      if (md.tipo === 'video' && md.v.gravar) return gravarCorteUI(md.v).then(function (v) { if (v) enviarMidiaChat(md, temp); });
      enviarMidiaChat(md, temp);
    };
  }
  function enviarMidiaChat(md, temp) {
    var id = S.chatCom; if (!id) return;
    carregando(true, md.tipo === 'video' ? 'Enviando o vídeo...' : 'Enviando foto...');
    var pronto = md.tipo === 'foto' && FL.marcaOn(S.cfg) ? FL.marcaDagua(md.blob, S.me.apelido) : Promise.resolve(md.blob);
    pronto.then(function (b) {
      if (temp) {
        var blob = md.tipo === 'video' ? md.v.blob : b;
        return FL.enviar('tmp', S.me.id, blob, md.tipo === 'video' ? md.v.ext : 'jpg', md.tipo === 'video' ? md.v.ctype : 'image/jpeg').then(function (p) {
          var rp = S.resp, arg = { p_to: id, p_path: p, p_tipo: md.tipo }; if (rp) arg.p_reply = rp;
          return sb.rpc('fl_enviar_temp', arg).then(function (r) {
            carregando(false);
            if (r.error) { FL.apagarArquivos([p]); throw r.error; }
            if (rp && S.resp === rp) cancelarResposta();
            toast('⏱ Enviada como temporária'); carregarChat();
          });
        });
      }
      if (md.tipo === 'video') return FL.enviar('chat', S.me.id, md.v.blob, md.v.ext, md.v.ctype).then(function (p) { carregando(false); enviar('', p, md.v.idade, null, md.v); });
      var ri = md.blob.flIdade || { status: FL.filtros.fotos ? 'revisao' : 'ok', idade: null };
      return (ri.status !== 'ok' ? subirOriginal(ri, b) : Promise.resolve(null)).then(function (orig) {
        return FL.enviarFoto('chat', S.me.id, b).then(function (p) { carregando(false); enviar('', p, ri, orig); });
      });
    }).catch(function (e) { carregando(false); erroResposta(e); });
  }
  /* 1.7: abrir mídia temporária (uma vez). O servidor marca "aberta" e só libera o arquivo por 3 min; ao fechar, apaga. */
  function abrirTemp(mid) {
    carregando(true, 'Abrindo...');
    sb.rpc('fl_abrir_temp', { p_id: mid }).then(function (r) {
      if (r.error) throw r.error;
      var info = r.data || {};
      return sb.storage.from(FL_CFG.bucket).createSignedUrl(info.path, 120).then(function (u) {
        carregando(false);
        if (u.error || !u.data) throw u.error || new Error('Não consegui abrir.');
        var v = document.createElement('div'); v.className = 'visor tmp-visor';
        var wm = FL.marcaOn(S.cfg) && info.tipo === 'video', dono = S.chatCom, esp = FL.espAtivo(dono);   /* 1.7.5: quem abre a temporária é sempre quem recebe */
        v.innerHTML = '<button class="visor-x" aria-label="Fechar">✕</button><div class="tmp-aviso">⏱ Temporária — ao fechar, some</div><div class="visor-c">' +
          (info.tipo === 'video' ? '<div class="wm-v' + (esp ? ' esp-box' : '') + '">' + '<video src="' + u.data.signedUrl + '" autoplay playsinline controls controlslist="nodownload"></video>' + (wm ? FL.marcaVideoHtml(U.$('header h1') ? U.$('header h1').textContent : '') : '') + (esp ? FL.espHtml(dono) + '<button class="esp-full" aria-label="Tela cheia">⛶</button>' : '') + '</div>'
            : '<img src="' + u.data.signedUrl + '" alt="">') + '</div>' + FL.espHtml(dono, 'tela') + FL.espAvisoHtml(dono);
        document.body.appendChild(v); FL.espProteger(v);
        var fechado = false;
        var m = { el: v, fechar: function () {
          if (fechado) return; fechado = true;
          if (v.parentNode) v.parentNode.removeChild(v); var i = MODAIS.indexOf(m); if (i >= 0) MODAIS.splice(i, 1);
          sb.rpc('fl_fechar_temp', { p_id: mid }).then(function () { carregarChat(); }, function () {});
        } };
        MODAIS.push(m);
        U.$('.visor-x', v).onclick = m.fechar;
        v.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      });
    }).catch(function (e) { carregando(false); aviso(/FL_TEMP_VISTA/.test((e && e.message) || '') ? 'Esta mídia temporária já foi aberta.' : FL.erro(e)); carregarChat(); });
  }
  /* 1.7: menu da mensagem — segurar (celular), clicar com o botão direito (PC) ou tocar no ⌄ da bolha (iPhone) */
  function menuMsg(mid) {
    var msg = (S.chatMsgs || []).filter(function (x) { return x.id === mid; })[0]; if (!msg) return;
    var minha = msg.from_id === S.me.id;
    var m = modal((!msg.apagada_em ? '<button class="b b2" id="mr">↩️ Responder</button>' : '') + (minha && !msg.apagada_em ? '<button class="b b3" id="mt">🗑️ Apagar para todos</button>' : '') + '<button class="b b2" id="mm">🙈 Apagar para mim</button>' +
      (msg.texto && !msg.apagada_em ? '<button class="b b2" id="mc">📋 Copiar texto</button>' : '') + '<button class="b b2" data-fechar>Cancelar</button>', { titulo: 'Mensagem' });
    var apagar = function (todos) {
      sb.rpc('fl_apagar_msg', { p_id: mid, p_todos: todos }).then(function (r) {
        if (r.error) return aviso(FL.erro(r.error));
        toast(todos ? 'Mensagem apagada para todos.' : 'Mensagem apagada para você.'); carregarChat();
      });
    };
    if (U.$('#mt', m.el)) U.$('#mt', m.el).onclick = function () { m.fechar(); dlg('Apagar para todos? A mensagem some para os dois (fica "Mensagem apagada") e a foto, vídeo ou áudio é apagado do servidor.', 'Apagar para todos', true).then(function (ok) { if (ok) apagar(true); }); };
    U.$('#mm', m.el).onclick = function () { m.fechar(); apagar(false); };
    if (U.$('#mr', m.el)) U.$('#mr', m.el).onclick = function () { m.fechar(); iniciarResposta(mid); };
    if (U.$('#mc', m.el)) U.$('#mc', m.el).onclick = function () { m.fechar(); copiar(msg.texto, 'Texto copiado.'); };
  }
  function ligarMenuMsgs(ch) {
    if (!ch || ch.dataset.menu) return; ch.dataset.menu = '1';
    var t = null, x0 = 0, y0 = 0, disparou = false, arr = null, dx = 0, horiz = null;
    var parar = function () { if (t) clearTimeout(t); t = null; };
    ch.addEventListener('touchstart', function (e) {
      var b = e.target.closest('.bal[data-mid]'); if (!b || e.target.closest('.aud, video, .bal-m, .tmp-abrir')) return;
      var p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; disparou = false; parar();
      arr = b.classList.contains('apagada') ? null : b; dx = 0; horiz = null;
      t = setTimeout(function () { t = null; disparou = true; if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {} menuMsg(b.dataset.mid); }, 550);
    }, { passive: true });
    ch.addEventListener('touchmove', function (e) {
      var p = e.touches[0], mx = p.clientX - x0, my = p.clientY - y0;
      if (Math.abs(mx) > 10 || Math.abs(my) > 10) parar();
      /* 1.7.8: arrastar a bolha para a direita = Responder (como no WhatsApp) */
      if (!arr || disparou) return;
      if (horiz === null && (Math.abs(mx) > 12 || Math.abs(my) > 12)) horiz = Math.abs(mx) > Math.abs(my) * 1.5 && mx > 0;
      if (!horiz) return;
      dx = Math.max(0, Math.min(mx, 90)); arr.style.transform = 'translateX(' + dx + 'px)'; arr.classList.toggle('arr-ok', dx > 60);
    }, { passive: true });
    var soltar = function () { if (!arr) return; var b = arr, ok = horiz && dx > 60; arr = null; b.style.transform = ''; b.classList.remove('arr-ok'); if (ok) { if (navigator.vibrate) try { navigator.vibrate(10); } catch (er) {} iniciarResposta(b.dataset.mid); } };
    ch.addEventListener('touchend', function (e) { parar(); soltar(); if (disparou) { e.preventDefault(); disparou = false; } });
    ch.addEventListener('touchcancel', function () { parar(); soltar(); });
    ch.addEventListener('contextmenu', function (e) { var b = e.target.closest('.bal[data-mid]'); if (!b) return; e.preventDefault(); if (!disparou) menuMsg(b.dataset.mid); });
    ch.addEventListener('click', function (e) {
      var bm = e.target.closest('.bal-m'); if (bm) { e.stopPropagation(); return menuMsg(bm.dataset.mm); }
      var br = e.target.closest('.bal-r'); if (br) { e.stopPropagation(); return iniciarResposta(br.dataset.mr); }
      var ci = e.target.closest('.cit'); if (ci) { e.stopPropagation(); e.preventDefault(); return irParaCitada(ci.dataset.cit); }
      var tb = e.target.closest('.tmp-abrir'); if (tb) { e.stopPropagation(); return abrirTemp(tb.dataset.tmp); }
    }, true);
  }
  /* ================= 1.7.8: RESPONDER UMA MENSAGEM =================
     Segurar a bolha (celular) / botão direito ou ↩ ao passar o mouse (PC) / arrastar a bolha para a direita -> "Responder".
     Faixa acima do campo com o trecho (✕ cancela). A resposta grava reply_to; o bloco citado mostra autor + trecho
     (lido da original pelo RLS — nada é copiado). Apagada, temporária (view-once), em revisão para quem recebe ou sumida
     do banco = "Mensagem indisponível". Tocar no bloco rola até a original e destaca. */
  function msgPorId(mid) {
    var l = S.chatMsgs || [];
    for (var i = 0; i < l.length; i++) if (l[i].id === mid) return l[i];
    return S.citadas && S.citadas[mid] || null;
  }
  function autorMsg(o) { return o.from_id === S.me.id ? 'Você' : (U.$('header h1') ? U.$('header h1').textContent : ''); }
  /* resumo da mensagem citada; null = indisponível (nunca mostra nada de temporária) */
  function resumoMsg(o, faixa) {
    if (!o || o.apagada_em) return null;
    if (o.temporaria) return faixa ? '⏱ ' + (o.midia_tipo === 'video' ? 'Vídeo temporário' : 'Foto temporária') : null;
    if (o.to_id === S.me.id && o.revisao !== 'ok') return null;
    var t = o.texto ? String(o.texto).replace(/\s+/g, ' ').trim() : '';
    if (t.length > 110) t = t.slice(0, 110) + '…';
    var ic = o.audio ? '🎤 Áudio' : o.foto ? (o.midia_tipo === 'video' ? '🎬 Vídeo' : '📷 Foto') : '';
    return ic && t ? ic + ' · ' + t : ic || t || null;
  }
  function citacaoHtml(m) {
    if (!m.reply_to && !m.eh_resposta) return '';
    var o = m.reply_to ? msgPorId(m.reply_to) : null, r = resumoMsg(o);
    if (r === null) return '<div class="cit ind" data-cit="' + U.esc(m.reply_to || '') + '"><i>🚫 Mensagem indisponível</i></div>';
    return '<div class="cit' + (o.from_id === S.me.id ? ' de-mim' : '') + '" data-cit="' + U.esc(o.id) + '"><b>' + U.esc(autorMsg(o)) + '</b><span>' + U.esc(r) + '</span></div>';
  }
  function iniciarResposta(mid) {
    var o = msgPorId(mid), bar = U.$('.envio');
    if (!o || o.apagada_em || !bar) return;
    S.resp = mid; document.body.classList.add('com-resp');
    var f = U.$('.resp-faixa', bar);
    if (!f) { f = document.createElement('div'); f.className = 'resp-faixa'; bar.insertBefore(f, bar.firstChild); }
    var r = resumoMsg(o, true);
    f.innerHTML = '<div class="rf-t"><b>↩ Respondendo a ' + U.esc(autorMsg(o)) + '</b><span>' + U.esc(r === null ? 'Mensagem indisponível' : r) + '</span></div><button class="rf-x" aria-label="Cancelar resposta">✕</button>';
    U.$('.rf-x', f).onclick = function (e) { e.preventDefault(); cancelarResposta(); };
    var ta = U.$('#ct'); if (ta) try { ta.focus(); } catch (e) {}
  }
  function cancelarResposta() { S.resp = null; document.body.classList.remove('com-resp'); var f = U.$('.envio .resp-faixa'); if (f) f.remove(); }
  function erroResposta(e) {
    if (/FL_RESPOSTA/.test((e && e.message) || '')) { cancelarResposta(); return aviso('A mensagem que você estava respondendo não está mais disponível. Envie de novo sem citar.'); }
    aviso(FL.erro(e));
  }
  function irParaCitada(mid) {
    var b = mid && U.$('#ch .bal[data-mid="' + mid + '"]');
    if (!b) return toast(mid && msgPorId(mid) && resumoMsg(msgPorId(mid)) !== null ? 'A mensagem original é antiga e não está carregada.' : 'Mensagem indisponível.');
    try { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { b.scrollIntoView(); }
    b.classList.remove('pisca'); void b.offsetWidth; b.classList.add('pisca');
    setTimeout(function () { b.classList.remove('pisca'); }, 1600);
  }
  /* 1.8: "Visualizada" (com hora) nas mensagens que EU enviei — só Premium vê (o banco só entrega fl_messages a Premium: ms_sel) */
  function statusMsg(m) {
    if (m.from_id !== S.me.id || !FL.isPremium(S.me) || m.apagada_em) return '';
    if (m.temporaria) return '';   /* temporária já mostra "✓ Aberta <hora>" */
    if (m.lida_em) return ' <span class="vis-ok" title="Visualizada">✓✓ Visualizada ' + U.hora(m.lida_em) + '</span>';
    if (m.lida) return ' <span class="vis-ok">✓✓ Visualizada</span>';
    return ' <span class="vis-env">✓ Enviada</span>';
  }
  function balMsg(m) {
    var eu = m.from_id === S.me.id, menu = '<button class="bal-m" data-mm="' + m.id + '" aria-label="Opções da mensagem">⌄</button>';
    if (!m.apagada_em) menu += '<button class="bal-r" data-mr="' + m.id + '" aria-label="Responder" title="Responder">↩</button>';   /* 1.7.8: PC, ao passar o mouse */
    var cit = citacaoHtml(m);
    if (m.apagada_em) return '<div class="bal apagada' + (eu ? ' eu' : '') + '" data-mid="' + m.id + '">' + menu + '<i>🚫 ' + (eu ? 'Você apagou esta mensagem' : 'Mensagem apagada') + '</i><small>' + U.dataHora(m.created_at) + '</small></div>';
    if (m.temporaria) {
      var oq = m.midia_tipo === 'video' ? 'Vídeo temporário' : 'Foto temporária', venceu = Date.now() - new Date(m.created_at).getTime() > 14 * 86400000;
      var corpo = eu ? '<div class="tmp-b">⏱ ' + oq + '<br><span class="sm">' + (m.vista_em ? '✓ Aberta ' + U.dataHora(m.vista_em) : venceu ? 'Expirou sem ser aberta' : 'Ainda não aberta') + '</span></div>'
        : (!m.vista_em && !venceu ? '<button class="tmp-abrir" data-tmp="' + m.id + '">⏱ Toque para ver<br><b>' + oq + '</b><br><span class="sm">Só dá para ver uma vez</span></button>'
          : '<div class="tmp-b">⏱ ' + oq + '<br><span class="sm">' + (m.vista_em ? 'Aberta' : 'Expirou') + '</span></div>');
      return '<div class="bal' + (eu ? ' eu' : '') + '" data-mid="' + m.id + '">' + menu + cit + corpo + '<small>' + U.dataHora(m.created_at) + '</small></div>';
    }
    var ehVid = m.midia_tipo === 'video', outro = U.$('header h1') ? U.$('header h1').textContent : '';
    var fot = !m.foto ? '' : m.revisao === 'rejeitada' ? '<span class="rev-tag e">🚫 ' + (ehVid ? 'Vídeo recusado' : 'Foto recusada') + ' pela administração</span>'
      : (ehVid ? videoMarcado('<video data-video="' + U.esc(m.foto) + '" controls playsinline preload="metadata" style="max-width:100%;border-radius:10px"></video>', eu ? S.me.apelido : outro, m.from_id) : fotoEsp('<img data-foto="' + U.esc(m.foto) + '" data-ver="' + U.esc(m.foto) + '" data-esp="' + U.esc(m.from_id) + '">', m.from_id)) + (m.revisao === 'pendente' ? '<span class="rev-tag">⏳ Aguardando revisão — o outro casal só vê depois de aprovado</span>' : '');
    var aud = m.audio && window.FLAudio ? FLAudio.bolha(m.audio, m.audio_ms) : '';
    return '<div class="bal' + (eu ? ' eu' : '') + (aud ? ' com-aud' : '') + '" data-mid="' + m.id + '">' + menu + cit + fot + aud + (m.texto ? U.esc(m.texto) : '') + '<small>' + U.dataHora(m.created_at) + statusMsg(m) + '</small></div>';
  }
  var ultimoChat = '';
  function carregarChat() {
    var id = S.chatCom; if (!id || !U.$('#ch')) return;
    sb.from('fl_messages').select('*').or('and(from_id.eq.' + S.me.id + ',to_id.eq.' + id + '),and(from_id.eq.' + id + ',to_id.eq.' + S.me.id + ')').order('created_at', { ascending: true }).limit(300).then(function (r) {
      if (r.error || !U.$('#ch') || S.chatCom !== id) return;
      S.chatMsgs = r.data || [];
      /* 1.7.8: citadas fora da lista carregada (antigas, ou escondidas para mim) — busca uma vez pelo RLS; sem acesso = indisponível */
      var tem = {}; S.chatMsgs.forEach(function (m) { tem[m.id] = 1; });
      var falta = S.chatMsgs.filter(function (m) { return m.reply_to && !tem[m.reply_to] && !(m.reply_to in S.citadas); }).map(function (m) { return m.reply_to; });
      if (falta.length) {
        return sb.from('fl_messages').select('id,from_id,to_id,texto,foto,midia_tipo,audio,temporaria,apagada_em,revisao').in('id', falta).then(function (rc) {
          falta.forEach(function (f) { S.citadas[f] = null; });
          (rc.data || []).forEach(function (o) { S.citadas[o.id] = o; });
          ultimoChat = ''; carregarChat();
        });
      }
      var l = r.data || [], chave = id + ':' + l.length + ':' + (l.length ? l[l.length - 1].id : '') + ':' + l.map(function (m) { return (m.revisao === 'ok' ? '' : m.revisao[0]) + (m.apagada_em ? 'x' : '') + (m.vista_em ? 'v' : '') + (m.lida ? 'l' : ''); }).join('');
      if (chave !== ultimoChat && !(window.FLAudio && FLAudio.ocupado())) {   /* não redesenha no meio de um áudio tocando */
        ultimoChat = chave;
        U.$('#ch').innerHTML = l.length ? l.map(function (m) {
          return balMsg(m);
        }).join('') : '<div class="vazio">Digam oi! 👋<br><span class="sm">Sejam gentis e respeitem os limites do outro perfil.' + (FL.filtros.numeros ? ' Números e contatos são bloqueados.' : '') + '</span></div>';
        FL.preencher(U.$('#ch')).then(function () { window.scrollTo(0, document.body.scrollHeight); });
        if (window.FLAudio) FLAudio.preencher(sb, U.$('#ch'));
        window.scrollTo(0, document.body.scrollHeight);
      }
      var nl = l.filter(function (m) { return m.to_id === S.me.id && !m.lida; }).map(function (m) { return m.id; });
      if (nl.length && document.visibilityState !== 'hidden') sb.from('fl_messages').update({ lida: true }).in('id', nl).then(contarNaoLidas);   /* 1.8: só marca (Visualizada) com o chat na tela */
    });
  }

  /* ================= LIVES (só Premium) ================= */
  /* 1.8: dono da live convida quem está online (Premium, sem bloqueio) para entrar AO VIVO junto (até 4) */
  function convidarLive(lm) {
    var live = lm.live; if (!live) return;
    var md = modal('<p class="mu sm" style="margin-top:0">Perfis <b>online agora</b> que podem ver lives (Premium). Quem segue vocês aparece primeiro. Até ' + Live.MAX_CONVIDADOS + ' ao vivo junto com vocês.</p><div id="lcl"><div class="vazio"><span class="spin"></span></div></div>', { titulo: '👥 Chamar para a live', aoFechar: function () { clearInterval(iv); Live.aoMudarPalco = null; } });
    var iv = null;
    function carregar() {
      sb.rpc('fl_online_convidaveis', { p_live: live.id }).then(function (r) {
        var el = U.$('#lcl', md.el); if (!el) return;
        if (r.error) { el.innerHTML = '<div class="vazio">' + U.esc(FL.erro(r.error)) + '</div>'; return; }
        var no = lm.palco(), l = r.data || [];
        if (!l.length) { el.innerHTML = '<div class="vazio">Ninguém que pode ver lives está online agora. A lista atualiza sozinha.</div>'; return; }
        el.innerHTML = l.map(function (c) {
          var st = no.indexOf(c.id) >= 0 ? 'palco' : c.convite;
          var bt = st === 'palco' ? '<span class="st">● Ao vivo</span><button class="s r" data-lrm="' + c.id + '">Remover</button>'
            : st === 'pendente' ? '<span class="st" style="color:#a86b00">Aguardando…</span>'
              : st === 'aceito' ? '<span class="st">Entrando…</span>'
                : '<button class="s p" data-lcv="' + c.id + '">' + (st === 'recusado' ? 'Chamar de novo' : 'Convidar') + '</button>';
          return '<div class="lconv">' + avatar(c) + '<div class="t"><b>' + U.esc(c.apelido) + FL.estrela(c) + '</b><span>' + (c.me_segue ? 'segue vocês' : c.eu_sigo ? 'vocês seguem' : U.esc(FL.tipoInfo(c.tipo).nome)) + (st === 'recusado' ? ' · recusou' : '') + '</span></div>' + bt + '</div>';
        }).join('');
        FL.preencher(el);
        U.$$('[data-lcv]', el).forEach(function (b) {
          b.onclick = function () {
            if (lm.palco().length >= Live.MAX_CONVIDADOS + 1) return aviso('A live já tem ' + Live.MAX_CONVIDADOS + ' convidados ao vivo (máximo).');
            b.disabled = true;
            sb.rpc('fl_live_convidar', { p_live: live.id, p_user: b.dataset.lcv }).then(function (x) { if (x.error) { b.disabled = false; return aviso(FL.erro(x.error)); } toast('Convite enviado. Aparece para a pessoa com Aceitar/Recusar.'); carregar(); });
          };
        });
        U.$$('[data-lrm]', el).forEach(function (b) { b.onclick = function () { lm.remover(b.dataset.lrm); }; });
      });
    }
    carregar(); iv = setInterval(carregar, 8000);
    Live.aoMudarPalco = carregar;
  }
  /* convidado: recebe o convite (Realtime; o sino de 60 s confere também) */
  var convVistos = {};
  function ouvirConvites() {
    if (S.canalConv || !S.me) return;
    try {
      S.canalConv = sb.channel('fl-conv-' + S.me.id).on('postgres_changes', { event: '*', schema: 'public', table: 'fl_live_convites', filter: 'convidado_id=eq.' + S.me.id }, function (p) { if (p.new) mostrarConvite(p.new); }).subscribe();
    } catch (e) {}
  }
  function conferirConvites() {
    if (!S.me || !FL.isPremium(S.me)) return;
    sb.from('fl_live_convites').select('*').eq('convidado_id', S.me.id).eq('status', 'pendente').gt('updated_at', new Date(Date.now() - 150000).toISOString()).limit(3).then(function (r) { (r.data || []).forEach(mostrarConvite); });
  }
  function mostrarConvite(c) {
    if (!c || c.status !== 'pendente' || convVistos[c.id + c.updated_at]) return;
    if (Date.now() - new Date(c.updated_at).getTime() > 170000) return;
    convVistos[c.id + c.updated_at] = 1;
    Promise.all([sb.from('fl_lives').select('id,user_id,titulo,status,started_at').eq('id', c.live_id).maybeSingle(), sb.from('fl_profiles').select('id,apelido,fotos,premium_until,status').eq('id', c.host_id).maybeSingle()]).then(function (rs) {
      var lv = rs[0].data, h = rs[1].data; if (!lv || !h || lv.status !== 'ao_vivo') return;
      if (NATIVE && FLNative.alerta) try { FLNative.alerta(); } catch (e) {}
      dlgMarca({ titulo: 'Convite para a live', msg: h.apelido + ' chamou você para entrar AO VIVO junto na live' + (lv.titulo ? ' "' + lv.titulo + '"' : '') + '. Sua câmera e seu microfone aparecem para quem estiver assistindo.', ok: 'Aceitar', cancelar: 'Recusar', fixo: true }).then(function (ok) {
        sb.rpc('fl_live_responder', { p_conv: c.id, p_aceitar: ok }).then(function (x) {
          if (x.error) return ok ? aviso(FL.erro(x.error)) : null;
          if (!ok) return;
          Live.convidado(sb, S.me, lv, h, c.id, { marca: FL.marcaOn(S.cfg) });
        });
      });
    });
  }
  function telaLives() {
    var prem = FL.isPremium(S.me);
    var mn = casca('Lives', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semLive: true });
    if (!prem) {
      mn.innerHTML = '<div class="card" style="text-align:center"><div style="font-size:46px">🔴</div><h3>Lives são exclusivas do Premium</h3><p class="mu">Só perfis Premium podem transmitir e assistir lives ao vivo.</p><button class="b bo" id="vp">👑 Ver planos</button></div>';
      U.$('#vp').onclick = function () { travado('live'); };
      return;
    }
    conferirLive();
    sb.from('fl_lives').select('id,user_id,titulo,started_at,autor:fl_profiles!fl_lives_user_id_fkey(id,apelido,fotos,premium_until,status,visto_em)').eq('status', 'ao_vivo').order('started_at', { ascending: false }).limit(50).then(function (r) {
      var l = (r.data || []).filter(function (x) { return x.autor && x.user_id !== S.me.id; });
      mn.innerHTML = '<div class="card"><button class="b" id="li" style="margin-top:0">🔴 Iniciar minha live</button><button class="b b2" id="lm">🎭 Máscara (prévia)</button><p class="mu sm">O vídeo vai direto do seu aparelho (sem servidor pago); a partir do 7º espectador quem assiste repassa para os próximos: até ' + (S.cfg.live_max || 6) + ' espectadores por live. Dá para chamar até ' + Live.MAX_CONVIDADOS + ' perfis online para entrar ao vivo junto (👥). Use Wi-Fi. Só conteúdo de vocês, todos 18+ e de acordo. Proibido menores e conteúdo de outras pessoas.</p></div>' +
        '<h3 class="sec">Ao vivo agora</h3>' + (l.length ? l.map(function (x) {
          return '<div class="card conv" data-live="' + x.id + '">' + avatar(x.autor) + '<div class="t"><b>' + U.esc(x.autor.apelido) + FL.estrela(x.autor) + '</b><span>' + U.esc(x.titulo || 'Ao vivo') + ' · desde ' + U.hora(x.started_at) + '</span></div><span class="live-badge">● AO VIVO</span></div>';
        }).join('') : '<div class="vazio">Nenhuma live agora.</div>') + '<button class="b b2" id="lr">↻ Atualizar</button>';
      FL.preencher(mn);
      U.$('#lr').onclick = telaLives;
      var lb = U.$('#lm'); if (lb) { if (!window.FLMascara) lb.remove(); else lb.onclick = function () { FLMascara.previa(function () { U.$('#li').onclick(); }); }; }   /* 1.9.3 */
      U.$('#li').onclick = function () {
        perguntar('Iniciar live', [{ id: 't', rotulo: 'Título (opcional)', ph: 'Ex.: Bate-papo de sábado' }], 'Começar').then(function (v) {
          if (!v) return; var t = (v.t || '').trim();
          if (t && !FL.textoOk(t, 'live-titulo')) return;
          Live.transmitir(sb, S.me, t, S.cfg.live_max || 6, { marca: FL.marcaOn(S.cfg), convidar: convidarLive });
        });
      };
      U.$$('[data-live]', mn).forEach(function (d) { d.onclick = function () { var x = l.filter(function (y) { return y.id === d.dataset.live; })[0]; Live.assistir(sb, S.me, x, x.autor, { marca: FL.marcaOn(S.cfg), esp: FL.espAtivo(x.user_id) ? x.user_id : null, repassar: true }); }; });
    });
  }

  /* ================= MEU PERFIL ================= */
  function abaPerfil() {
    var c = S.me, prem = FL.isPremium(c);
    var st = { pendente: '<span class="tag w">⏳ Em análise</span>', aprovado: '<span class="tag ok">✓ Aprovado</span>', bloqueado: '<span class="tag e">Bloqueado</span>' }[c.status];
    var mn = casca('Meu perfil', (c.fotos.length ? '<div class="fotos">' + c.fotos.map(function (f) { return '<img data-foto="' + U.esc(f) + '" data-ver="' + U.esc(f) + '">'; }).join('') + '</div>' : '<div class="banner i">Adicionem fotos do casal (sem nudez).</div>') +
      '<div class="card"><div class="between"><h3>' + U.esc(c.apelido) + FL.estrela(c) + '</h3>' + st + '</div><div class="mu sm">' + nomes(c) + '</div><div id="fi">' + perfilTopo(c, {}, c.visualizacoes) + '</div>' +
      '<p>' + (prem ? '<span class="tag ouro">★ Premium até ' + U.data(c.premium_until) + '</span>' : '<span class="tag g">Conta Free</span>') + '</p>' +
      bioHTML(c) +
      '<div class="row" style="margin-top:12px"><button class="s" id="pe">✏️ Editar perfil</button><button class="s p" id="pn">➕ Postar</button></div>' +
      '<div class="row" style="margin-top:8px"><button class="s" id="psg">👥 Seguidores</button><button class="s" id="psq">➡️ Seguindo</button></div></div>' +
      '<div id="mp"></div><div id="convbox"></div>' +
      '<div class="card"><h3>Ajustes</h3>' +
      '<button class="b bo" id="a1">👑 ' + (prem ? 'Renovar Premium' : 'Planos Premium') + '</button>' +
      '<button class="b b2" id="a2">🧾 Meus pagamentos</button><button class="b b2" id="a3">🚫 Perfis bloqueados</button><button class="b b2" id="a4">📄 Termos de uso e privacidade</button><button class="b b2" id="a8">🔥 FireLove Suporte' + (S.supNaoLidas ? ' <span class="nlida">' + S.supNaoLidas + '</span>' : '') + '</button>' +
      '<button class="b b2" id="a5">Sair</button><button class="b b3" id="a6">Excluir minha conta</button><p class="mu sm" style="text-align:center">' + U.esc(S.user.email) + '</p>' +
      '<p class="mu sm" style="text-align:center;opacity:.7">FireLove ' + U.esc(FL_CFG.versao) + '</p></div>');
    FL.preencher(mn);
    ligarBio(mn);
    Promise.all([sb.rpc('fl_follow_info', { p_user: c.id }), sb.rpc('fl_ver_perfil', { p_user: c.id })]).then(function (rs) { var e = U.$('#fi'); if (e) e.innerHTML = perfilTopo(c, rs[0].data || {}, rs[1].data != null ? rs[1].data : c.visualizacoes); });
    abasPerfil(U.$('#mp'), c.id, 'meuAba');
    cardConvite(U.$('#convbox'));
    U.$('#pe').onclick = function () { irPara(editarPerfil); };
    U.$('#pn').onclick = novaPostagem;
    U.$('#psg').onclick = function () { irPara(function () { listaSeguir('seguidores'); }); };   /* 1.8.2: Free vê os mútuos */
    U.$('#psq').onclick = function () { irPara(function () { listaSeguir('seguindo'); }); };
    /* 1.8.2: tocar nos contadores do próprio perfil (visualizações = quem visitou, só Premium) */
    U.$('#fi').classList.add('pst-meu');
    U.$('#fi').onclick = function (ev) {
      var d = ev.target.closest && ev.target.closest('[data-st]'); if (!d) return;
      var t = d.dataset.st;
      irPara(function () { if (t === 'visitas') telaVisitantes(); else listaSeguir(t); });
    };
    U.$('#a1').onclick = function () { telaPremium(); };
    U.$('#a2').onclick = function () { irPara(meusPagamentos); };
    U.$('#a3').onclick = function () { irPara(bloqueados); };
    U.$('#a4').onclick = verTermos;
    U.$('#a8').onclick = function () { irPara(abrirSuporte); };
    U.$('#a5').onclick = function () { dlgMarca({ titulo: 'Sair da conta', msg: 'Tem certeza que quer sair do FireLove?', ok: 'Sair', cancelar: 'Cancelar' }).then(function (ok) { if (ok) sair(); }); };   /* 1.7.3: caixa bonita */
    U.$('#a6').onclick = excluirConta;
  }
  /* 1.8.2: selo "Vocês seguem" / "Segue vocês" / "🔁 Seguem um ao outro" */
  function seloSeguir(x) {
    if (x.eu_sigo && x.me_segue) return '<span class="selo mut" title="Vocês se seguem">🔁 Seguem um ao outro</span>';
    if (x.eu_sigo) return '<span class="selo eu">✓ Vocês seguem</span>';
    if (x.me_segue) return '<span class="selo ele">Segue vocês</span>';
    return '';
  }
  function linhaPessoa(c, extra) {
    return '<div class="conv" data-id="' + c.id + '">' + avatar(c) + '<div class="t"><b>' + U.esc(c.apelido) + FL.estrela(c) + '</b><span>' + nomes(c) + ' · ' + U.esc(c.cidade) + '</span>' +
      (extra || '') + '<div class="selos">' + seloSeguir(c) + '</div></div></div>';
  }
  function ligarPessoas(mn) { FL.preencher(mn); U.$$('.conv', mn).forEach(function (d) { d.onclick = function () { irPara(function () { verCasal(d.dataset.id); }); }; }); }
  function listaSeguir(tipo) {
    var mn = casca(tipo === 'seguidores' ? 'Seguidores' : 'Seguindo', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semAviso: true });
    sb.rpc('fl_lista_seguir', { p_tipo: tipo }).then(function (r) {
      if (r.error) throw r.error;
      var d = r.data || {}, l = d.lista || [], oc = d.ocultos || 0;
      var mais = oc ? '<div class="card seg-oc" id="segoc"><b>+' + oc + ' ' + (oc === 1 ? 'perfil segue' : 'perfis seguem') + ' vocês</b><p class="mu sm">Na conta Free aparecem só os seguidores que vocês também seguem. Virem Premium para ver todos.</p><button class="b bo" id="segpr">👑 Ver planos Premium</button></div>' : '';
      mn.innerHTML = mais + (l.length ? '<div class="card">' + l.map(function (c) { return linhaPessoa(c); }).join('') + '</div>'
        : oc ? '' : '<div class="vazio">' + (tipo === 'seguidores' ? 'Ninguém segue vocês ainda.' : 'Vocês ainda não seguem ninguém.') + '</div>');
      ligarPessoas(mn);
      if (U.$('#segpr', mn)) U.$('#segpr', mn).onclick = function () { telaPremium('Ver todos os seguidores é exclusivo do Premium.'); };
    }).catch(function (e) { mn.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }
  /* 1.8.2: quem visitou o perfil (só Premium; o servidor recusa Free sem devolver dados) */
  function telaVisitantes() {
    var mn = casca('Visitas', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semAviso: true });
    if (!FL.isPremium(S.me)) {
      mn.innerHTML = '<div class="card vis-free" id="visfree"><div class="vis-cad">🔒</div><h3>Quem visitou o perfil de vocês</h3><p class="mu">Ver quem visitou o perfil (com foto, apelido e quando visitou) é exclusivo do Premium.</p><button class="b bo" id="vispr">👑 Virar Premium</button></div>';
      U.$('#vispr', mn).onclick = function () { telaPremium('Ver quem visitou o perfil é exclusivo do Premium.'); };
      return;
    }
    sb.rpc('fl_meus_visitantes', { p_lim: 200, p_off: 0 }).then(function (r) {
      if (r.error) throw r.error;
      var l = r.data || [];
      mn.innerHTML = l.length ? '<div class="card" id="vislst"><p class="mu sm">Mais recentes primeiro. Cada perfil aparece uma vez, com a última visita.</p>' + l.map(function (c) { return linhaPessoa(c, '<span class="vis-q">👁️ visitou ' + quandoVisita(c.visitou_em) + '</span>'); }).join('') + '</div>'
        : '<div class="vazio">Ninguém visitou o perfil de vocês ainda.</div>';
      ligarPessoas(mn);
    }).catch(function (e) { mn.innerHTML = '<div class="vazio">' + U.esc(FL.erro(e)) + '</div>'; });
  }
  function quandoVisita(d) { var q = U.quando(d); return q === 'agora' ? 'agora' : /\//.test(q) ? 'em ' + q : 'há ' + q; }
  function editarPerfil() {
    casca('Editar perfil', '<div class="card" id="cf">' + formCasal(S.me, false) + '<button class="b" id="f_ok">Salvar</button></div>', { voltar: true, semAviso: true });
    var el = U.$('#cf'), st = ligarForm(el, S.me.fotos);
    U.$('#f_ok').onclick = function () {
      var d; try { d = lerForm(el); } catch (e) { return aviso(e.message); }
      if (!st.atuais.length && !st.novas.length) return aviso('Mantenham pelo menos uma foto.');
      carregando(true, 'Salvando...');
      salvarFotos(S.me.id, st).then(function (f) { d.fotos = f; return sb.from('fl_profiles').update(d).eq('id', S.me.id).select().single(); })
        .then(function (r) { if (r.error) throw r.error; S.me = r.data; carregando(false); toast('Perfil salvo!'); S.pilha = []; abrirAba('perfil'); })
        .catch(function (e) { carregando(false); aviso(FL.erro(e)); });
    };
  }
  function bloqueados() {
    var mn = casca('Perfis bloqueados', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semAviso: true });
    sb.from('fl_blocks').select('blocked,created_at').eq('blocker', S.me.id).then(function (r) {
      var l = r.data || [];
      mn.innerHTML = l.length ? '<div class="card"><p class="mu sm">Por segurança, o nome de quem vocês bloquearam não aparece. Desbloquear faz vocês voltarem a se ver.</p>' + l.map(function (b) { return '<div class="between" style="padding:8px 0;border-top:1px solid var(--bd)"><span>Casal bloqueado em ' + U.data(b.created_at) + '</span><button class="s" data-ub="' + b.blocked + '">Desbloquear</button></div>'; }).join('') + '</div>' : '<div class="vazio">Nenhum casal bloqueado.</div>';
      U.$$('[data-ub]', mn).forEach(function (b) { b.onclick = function () { dlg('Desbloquear este perfil?', 'Desbloquear').then(function (ok) { if (ok) sb.from('fl_blocks').delete().eq('blocker', S.me.id).eq('blocked', b.dataset.ub).then(function () { toast('Desbloqueado.'); bloqueados(); }); }); }; });
    });
  }
  function excluirConta() {
    dlg('Excluir a conta?\n\nPerfil, fotos, vídeos, postagens, curtidas e conversas serão apagados para sempre. O Premium restante é perdido.', 'Excluir tudo', true).then(function (ok) {
      if (!ok) return;
      return dlg('Tem certeza? Não dá para desfazer.', 'Sim, excluir', true).then(function (ok2) {
        if (!ok2) return;
        carregando(true, 'Excluindo...');
        FL.apagarPastas(S.me.id).then(function () { return sb.rpc('fl_delete_my_account'); }).then(function (r) {
          if (r.error) throw r.error; carregando(false); return sb.auth.signOut().catch(function () {});
        }).then(function () { S.me = null; aviso('Conta excluída. Obrigado por usar o FireLove.'); telaLogin(); }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
      });
    });
  }

  /* ================= PREMIUM / PIX ================= */
  /* 1.9.4: CONVIDE AMIGOS — link pessoal + progresso da promoção (conta só depois que o convidado é aprovado) */
  function cardConvite(box) {
    if (!box) return;
    sb.rpc('fl_meu_convite_link').then(function (r) {
      if (r.error || !r.data || !box.isConnected) return;
      var d = r.data, quem = (S.me && S.me.apelido) || '', url = d.slug ? 'https://www.firelove.com.br/' + d.slug : 'https://www.firelove.com.br/app/?convite=' + d.codigo + (quem ? '&de=' + encodeURIComponent(quem) : '');   /* 1.9.6: firelove.com.br/<nome> */   /* 1.9.5: link sempre no domínio firelove.com.br + nome de quem convida */
      var msg = 'Vem pro FireLove 🔥 a rede social liberal para casais e solteiros +18. Crie sua conta pelo meu convite: ' + url;
      var pct = d.ativo ? Math.round(100 * d.progresso / d.meta) : 0;
      box.innerHTML = '<div class="card conv-card"><h3>🎁 Convide amigos</h3>' +
        (d.ativo ? '<p style="margin:4px 0">Convide e ganhe <b>' + mesesTxt(d.meses) + ' de Premium</b> a cada <b>' + d.meta + ' convites</b> aprovados.</p>' +
          '<div class="conv-prog"><i style="width:' + pct + '%"></i></div><p class="mu sm" id="convpg" style="margin:4px 0 0"><b>' + d.progresso + ' de ' + d.meta + ' convites</b>' +
          (d.aguardando ? ' · ' + d.aguardando + ' aguardando aprovação' : '') + (d.pendente ? ' · prêmio em análise' : '') + (d.ganhos ? ' · 🎁 já ganharam ' + d.ganhos + 'x' : '') + '</p>'
          : '<p class="mu sm" style="margin:4px 0">Chame amigos para o FireLove com o seu link pessoal.</p>') +
        '<div class="cc-txt" id="convurl" style="margin-top:8px">' + U.esc(url) + '</div>' +
        '<div class="row" style="margin-top:8px"><button class="s" id="convcp">📋 Copiar</button><button class="s p" id="convsh">💬 Compartilhar</button></div>' +
        '<p class="mu sm" style="margin:6px 0 0">O convite conta quando a conta nova é aprovada. Contas falsas, banidas ou da mesma pessoa não contam.</p></div>';
      U.$('#convcp', box).onclick = function () { copiar(url, 'Link do convite copiado!'); };
      U.$('#convsh', box).onclick = function () {
        if (navigator.share && !NATIVE) return navigator.share({ title: 'FireLove', text: msg }).catch(function () {});
        abrirLink('https://wa.me/?text=' + encodeURIComponent(msg));
      };
    });
  }
  function telaPremium(motivo) {
    S.pilha.push(S.atual); S.atual = function () { telaPremium(motivo); };
    var prem = FL.isPremium(S.me);
    var mn = casca('Premium', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semPremium: true, semAviso: true, semLive: true });
    sb.from('fl_plans').select('*').eq('ativo', true).order('ordem').then(function (r) {
      var pl = r.data || [];
      mn.innerHTML = (motivo ? '<div class="banner i">🔒 ' + U.esc(motivo) + '</div>' : '') +
        '<div class="card" style="text-align:center"><div style="font-size:42px">👑</div><h3>FireLove Premium</h3>' +
        (prem ? '<p><span class="tag ouro">Ativo até ' + U.data(S.me.premium_until) + ' (' + FL.diasRestantes(S.me) + ' dias)</span></p><p class="mu sm">Renovando agora, os dias são somados ao que falta.</p>' : '') +
        '<p style="text-align:left;line-height:1.7">💬 Conversar no privado com qualquer perfil<br>🎬 Postar vídeos (além de fotos)<br>🔴 Transmitir e assistir lives<br>👥 Ver quem segue vocês<br>❤️ Ver quem curtiu vocês e os matches<br><span class="estrela">★</span> Estrela dourada no nome</p><p class="mu sm" style="text-align:left">Na conta Free vocês postam fotos, comentam, curtem e seguem.</p></div>' +
        (pl.length ? pl.map(function (p) {
          var mes = p.preco / (p.dias / 30), eco = p.dias > 31 && pl[0] ? Math.round((1 - mes / (pl[0].preco / (pl[0].dias / 30))) * 100) : 0;
          return '<div class="plano' + (p.dias >= 360 ? ' dest' : '') + '" data-pl="' + U.esc(p.id) + '"><div><b>' + U.esc(p.nome) + '</b><br><span class="mu sm">' + p.dias + ' dias' + (eco > 0 ? ' · economize ' + eco + '%' : '') + '</span></div><div class="p">' + U.money(p.preco) + (p.dias > 31 ? '<small>' + U.money(mes) + '/mês</small>' : '') + '</div></div>';
        }).join('') : '<div class="vazio">Nenhum plano disponível agora.</div>') +
        (pl.length ? '<div class="card cupom-card"><b>🏷️ Cupom de desconto</b><div class="row" style="margin-top:6px"><input id="cupin" data-num autocomplete="off" autocapitalize="characters" placeholder="Digite o cupom" style="flex:1;text-transform:uppercase"><button class="s p" id="cupok">Aplicar</button></div><p class="mu sm" id="cupmsg" style="margin:6px 0 0"></p></div>' : '') +
        '<p class="mu sm" style="text-align:center">Pagamento por PIX. Sem renovação automática.</p>';
      var cupom = null;   /* 1.9.4: um cupom por compra; o servidor recalcula o preço ao gerar o PIX */
      var precos = function (res) {
        U.$$('[data-pl]', mn).forEach(function (d) {
          var p = pl.filter(function (x) { return x.id === d.dataset.pl; })[0], k = res && res[p.id], el = U.$('.p', d);
          var base = U.money(p.preco) + (p.dias > 31 ? '<small>' + U.money(p.preco / (p.dias / 30)) + '/mês</small>' : '');
          el.innerHTML = k && k.ok ? '<s class="mu sm">' + U.money(k.original) + '</s><br>' + U.money(k.valor) + '<small>cupom ' + U.esc(k.codigo) + '</small>' : base;
        });
      };
      if (U.$('#cupok', mn)) U.$('#cupok', mn).onclick = function () {
        var c = (U.$('#cupin', mn).value || '').trim().toUpperCase(), msgEl = U.$('#cupmsg', mn);
        if (!c) { cupom = null; precos(null); msgEl.textContent = ''; return; }
        msgEl.textContent = 'Conferindo...';
        Promise.all(pl.map(function (p) { return sb.rpc('fl_cupom_validar', { p_codigo: c, p_plan: p.id }); })).then(function (rs) {
          var res = {}, ok = false, msg = '';
          rs.forEach(function (r, i) { var k = r.data || {}; res[pl[i].id] = k; if (k.ok) ok = true; else msg = k.msg || (r.error && FL.erro(r.error)) || 'Cupom inválido.'; });
          if (!ok) { cupom = null; precos(null); msgEl.innerHTML = '<span style="color:var(--er,#e55)">❌ ' + U.esc(msg) + '</span>'; return; }
          cupom = c; precos(res);
          var k0 = res[pl[0].id];
          msgEl.innerHTML = '✅ Cupom <b>' + U.esc(c) + '</b> aplicado: ' + (k0.tipo === 'pct' ? k0.off + '% de desconto' : U.money(k0.off) + ' de desconto') + '. Escolha o plano.';
        });
      };
      U.$$('[data-pl]', mn).forEach(function (d) { d.onclick = function () { pagar(pl.filter(function (p) { return p.id === d.dataset.pl; })[0], cupom); }; });
    });
  }
  function pagar(plano, cupom) {
    if (S.me.status === 'pendente') aviso('Vocês podem pagar agora, mas o Premium só funciona depois que o perfil for aprovado.');
    carregando(true, 'Gerando o PIX...');
    sb.from('fl_settings').select('*').eq('id', 1).single().then(function (rs) {
      var cfg = rs.data || {};
      var pc = { tipo: cfg.pix_tipo, chave: cfg.pix_chave, nome: cfg.pix_nome, cidade: cfg.pix_cidade };
      if (!Pix.ok(pc)) { carregando(false); return aviso('O pagamento ainda não está disponível. Tente mais tarde.'); }
      var args = { p_plan: plano.id, p_metodo: 'pix_manual' }; if (cupom) args.p_cupom = cupom;
      return sb.rpc('fl_create_order', args).then(function (r) {
        if (r.error) throw r.error;
        var o = r.data;
        if (o.status === 'pago') { carregando(false); return carregarMe().then(function () { aviso('Cupom de 100% aplicado! O Premium está ativo até ' + U.data(S.me.premium_until) + '. Aproveitem! 🔥', '👑 Premium liberado'); S.pilha = []; abrirAba('perfil'); }); }
        var cc = Pix.copiaECola(pc, Number(o.valor), o.txid);
        sb.rpc('fl_save_copia_cola', { p_id: o.id, p_cc: cc }).then(function () {});
        carregando(false);
        telaPix({ id: o.id, valor: o.valor, plano_nome: o.plano_nome, txid: o.txid, copia_cola: cc, recebedor: pc.nome, status: 'pendente', cupom: o.cupom, desconto: o.desconto, original: o.original });
      });
    }).catch(function (e) { carregando(false); aviso(FL.erro(e)); });
  }
  function qrImg(txt) { try { var q = qrcode(0, 'M'); q.addData(txt); q.make(); return q.createDataURL(6, 2); } catch (e) { return ''; } }
  function telaPix(o) {
    var src = qrImg(o.copia_cola), tm;
    var m = modal('<p style="margin:0">Plano <b>' + U.esc(o.plano_nome) + '</b> · <b>' + U.money(o.valor) + '</b></p>' + (o.cupom ? '<p class="mu sm" style="margin:2px 0 0">🏷️ Cupom ' + U.esc(o.cupom) + ': <s>' + U.money(o.original) + '</s> − ' + U.money(o.desconto) + '</p>' : '') + (o.recebedor ? '<p class="mu sm" style="margin:4px 0 0">Recebedor: ' + U.esc(o.recebedor) + '</p>' : '') +
      '<div class="qr">' + (src ? '<img src="' + src + '" alt="QR Code PIX">' : '') + '</div>' +
      '<p class="mu sm" style="margin:0 0 6px">Abra o app do seu banco → PIX → <b>Pix Copia e Cola</b> (ou leia o QR Code):</p><div class="cc-txt">' + U.esc(o.copia_cola) + '</div>' +
      '<button class="b" id="pcp">📋 Copiar código PIX</button>' +
      '<button class="b b2" id="pja">✅ Já paguei</button><p class="mu sm" id="pst" style="text-align:center">Depois de pagar, toque em "Já paguei". O Premium é liberado assim que o pagamento for conferido.</p>' +
      '<div id="pcomp"></div><p class="mu sm" style="text-align:center">Código do pedido: ' + U.esc(o.txid) + '</p>', { titulo: 'Pagar com PIX', aoFechar: function () { clearInterval(tm); } });
    U.$('#pcp', m.el).onclick = function () { copiar(o.copia_cola, 'Código PIX copiado!'); };
    U.$('#pja', m.el).onclick = function () {
      sb.rpc('fl_informar_pago', { p_id: o.id }).then(function (r) {
        if (r.error) return aviso(FL.erro(r.error));
        U.$('#pja', m.el).remove(); U.$('#pst', m.el).innerHTML = '⏳ Recebemos o aviso. Assim que o pagamento for conferido, o Premium é liberado (vocês podem fechar esta tela).';
        o.status = 'aguardando'; blocoComprovante(U.$('#pcomp', m.el), o);
      });
    };
    if (o.status === 'aguardando') { U.$('#pja', m.el).remove(); U.$('#pst', m.el).innerHTML = '⏳ Vocês já avisaram o pagamento. Assim que for conferido, o Premium é liberado.'; blocoComprovante(U.$('#pcomp', m.el), o); }
    var n = 0;
    tm = setInterval(function () {
      n++;
      sb.from('fl_payments').select('status').eq('id', o.id).maybeSingle().then(function (r) {
        if (r.data && r.data.status === 'pago') {
          clearInterval(tm); m.fechar();
          carregarMe().then(function () { aviso('Pagamento confirmado! O Premium está ativo até ' + U.data(S.me.premium_until) + '. Aproveitem! 🔥', '👑 Premium liberado'); S.pilha = []; abrirAba(S.tab); });
        }
      });
      if (n > 360) clearInterval(tm);
    }, 5000);
  }
  /* ---------- Comprovante: anexar ao pedido + mandar no WhatsApp do FireLove ----------
     O número vem de fl_settings.whatsapp (configurado pelo ADM; não passa pelo filtro de números porque não é
     conteúdo de usuário). Celular: share sheet com a imagem (Web Share API) / no APK direto para o WhatsApp;
     sem suporte: abre https://wa.me/<número>?text=<mensagem> e o casal anexa a imagem na conversa. */
  function msgComprovante(o) {
    return 'Olá! Segue o comprovante do PIX do FireLove.\nPerfil: ' + (S.me && S.me.apelido || '') + '\nPlano: ' + o.plano_nome + '\nValor: ' + U.money(o.valor) + (o.cupom ? '\nCupom: ' + o.cupom : '') + '\nPedido: ' + o.txid;
  }
  function linkWhats(num, o) { return 'https://wa.me/' + num + '?text=' + encodeURIComponent(msgComprovante(o)); }
  function abrirLink(url) {
    if (NATIVE && FLNative.abrir) { try { FLNative.abrir(url); return; } catch (e) {} }
    var w = window.open(url, '_blank'); if (!w) location.href = url;
  }
  function blobBase64(b) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = function () { rej(new Error('Não consegui ler o arquivo.')); }; r.readAsDataURL(b); }); }
  function blocoComprovante(el, o) {
    if (!el) return;
    el.innerHTML = '<div class="vazio"><span class="spin"></span></div>';
    sb.from('fl_settings').select('whatsapp').eq('id', 1).maybeSingle().then(function (r) {
      var num = r.data && r.data.whatsapp && /^[0-9]{10,15}$/.test(r.data.whatsapp) ? r.data.whatsapp : null, arq = null;
      el.innerHTML = '<div class="card" style="margin:10px 0 0;text-align:center"><b>🧾 Comprovante</b>' +
        '<p class="mu sm" style="margin:6px 0">' + (num ? 'Mandem o print/foto do comprovante do banco no WhatsApp do FireLove para agilizar a liberação.' : 'Anexem o print/foto do comprovante do banco para agilizar a liberação.') + '</p>' +
        '<input type="file" id="cfa" accept="image/*,application/pdf" style="display:none">' +
        '<button class="b b2" id="cesc">' + (num ? '📲 Enviar comprovante no WhatsApp' : '📎 Anexar comprovante') + '</button>' +
        '<div id="cok" class="mu sm"></div><button class="b" id="cenv" style="display:none">📤 Enviar agora no WhatsApp</button>' +
        (num ? '<button class="lnk" id="cwa" style="color:var(--c)">Abrir só a conversa no WhatsApp (sem imagem)</button>' : '') + '</div>';
      var fi = U.$('#cfa', el);
      U.$('#cesc', el).onclick = function () { fi.value = ''; fi.click(); };
      if (num) U.$('#cwa', el).onclick = function () { abrirLink(linkWhats(num, o)); };
      fi.onchange = function () {
        var f = fi.files && fi.files[0]; if (!f) return;
        if (f.size > 15 * 1024 * 1024) return aviso('Arquivo grande demais. Use um print da tela do comprovante.');
        var pdf = f.type === 'application/pdf';
        U.$('#cok', el).innerHTML = '<span class="spin"></span> Preparando...';
        (pdf ? Promise.resolve(f) : FL.reduzir(f, 1600, 0.85)).then(function (b) {
          if (pdf && b.size > 6 * 1024 * 1024) throw new Error('PDF grande demais (máximo 6 MB). Mande um print da tela.');
          arq = new File([b], 'comprovante-' + o.txid + (pdf ? '.pdf' : '.jpg'), { type: pdf ? 'application/pdf' : 'image/jpeg' });
          U.$('#cok', el).innerHTML = '<span class="spin"></span> Anexando ao pedido...';
          if (num) { U.$('#cenv', el).style.display = ''; U.$('#cesc', el).textContent = '🔁 Escolher outro comprovante'; }
          var path = S.me.id + '/' + o.id + '-' + Date.now().toString(36) + (pdf ? '.pdf' : '.jpg');
          return sb.storage.from('fl-comprovantes').upload(path, arq, { contentType: arq.type, upsert: false }).then(function (u) {
            if (u.error) throw u.error;
            return sb.rpc('fl_set_comprovante', { p_id: o.id, p_path: path });
          }).then(function (x) {
            if (x.error) throw x.error;
            U.$('#cok', el).innerHTML = '✅ Comprovante anexado ao pedido.' + (num ? ' Agora toque em "Enviar agora no WhatsApp".' : '');
          });
        }).catch(function (e) { U.$('#cok', el).innerHTML = '⚠️ ' + U.esc(FL.erro(e)) + (arq && num ? ' (dá para enviar no WhatsApp mesmo assim)' : ''); });
      };
      if (num) U.$('#cenv', el).onclick = function () {
        if (!arq) return toast('Escolha o comprovante primeiro.');
        var txt = msgComprovante(o);
        if (NATIVE && FLNative.compartilharArquivo) {
          blobBase64(arq).then(function (b64) { if (!FLNative.compartilharArquivo(b64, arq.type, num, txt)) abrirLink(linkWhats(num, o)); });
          return;
        }
        var dados = { files: [arq], text: txt };
        if (navigator.canShare && navigator.share && navigator.canShare({ files: [arq] })) {
          navigator.share(dados).then(function () {}, function (e) {
            if (e && e.name === 'AbortError') return;
            aviso('Não deu para compartilhar a imagem daqui. Vamos abrir a conversa: anexe o comprovante (📎) no WhatsApp.').then(function () { abrirLink(linkWhats(num, o)); });
          });
          toast('Escolha o WhatsApp e a conversa do FireLove (+' + num + ').');
          return;
        }
        abrirLink(linkWhats(num, o));
        toast('Abrimos a conversa do FireLove. Anexe o comprovante (📎) no WhatsApp.');
      };
    });
  }
  function meusPagamentos() {
    var mn = casca('Meus pagamentos', '<div class="vazio"><span class="spin"></span></div>', { voltar: true, semAviso: true });
    sb.from('fl_payments').select('*').eq('user_id', S.me.id).order('created_at', { ascending: false }).limit(50).then(function (r) {
      var l = r.data || [], tg = { pendente: 'w', aguardando: 'w', pago: 'ok', cancelado: 'g', estornado: 'e' }, nm = { pendente: 'Aguardando pagamento', aguardando: 'Em conferência', pago: 'Pago', cancelado: 'Cancelado', estornado: 'Estornado' };
      mn.innerHTML = l.length ? l.map(function (p) {
        return '<div class="card"><div class="between"><b>' + U.esc(p.plano_nome) + ' · ' + U.money(p.valor) + '</b><span class="tag ' + tg[p.status] + '">' + nm[p.status] + '</span></div><div class="mu sm">' + U.dataHora(p.created_at) + ' · pedido ' + U.esc(p.txid) + '</div>' +
          (p.status === 'pendente' && p.copia_cola ? '<button class="s" data-cc="' + U.esc(p.id) + '" style="margin-top:8px">Ver código PIX</button>' : '') +
          (p.status === 'aguardando' ? (p.comprovante ? '<div class="mu sm">📎 Comprovante anexado</div>' : '') + '<button class="s" data-cp="' + U.esc(p.id) + '" style="margin-top:8px">📲 Enviar comprovante</button>' : '') + '</div>';
      }).join('') : '<div class="vazio">Nenhum pagamento ainda.</div>';
      U.$$('[data-cc]', mn).forEach(function (b) { b.onclick = function () { var p = l.filter(function (x) { return x.id === b.dataset.cc; })[0]; telaPix({ id: p.id, valor: p.valor, plano_nome: p.plano_nome, txid: p.txid, copia_cola: p.copia_cola, status: p.status }); }; });
      U.$$('[data-cp]', mn).forEach(function (b) { b.onclick = function () {
        var p = l.filter(function (x) { return x.id === b.dataset.cp; })[0];
        var m = modal('<p style="margin:0">Plano <b>' + U.esc(p.plano_nome) + '</b> · <b>' + U.money(p.valor) + '</b></p><p class="mu sm">Pedido ' + U.esc(p.txid) + '</p><div id="pcomp"></div>', { titulo: 'Comprovante do PIX', aoFechar: function () { meusPagamentos(); } });
        blocoComprovante(U.$('#pcomp', m.el), p);
      }; });
    });
  }

  /* ================= PARTIDA ================= */
  sb.auth.onAuthStateChange(function (ev) {
    if (ev === 'SIGNED_OUT' && S.me) { S.me = null; telaLogin(); }
    if (ev === 'PASSWORD_RECOVERY') setTimeout(novaSenha, 300);
  });
  function novaSenha() {
    perguntar('Criar nova senha', [{ id: 'a', rotulo: 'Nova senha (mínimo 8)', tipo: 'password' }, { id: 'b', rotulo: 'Repetir', tipo: 'password' }], 'Salvar').then(function (v) {
      if (!v) return; if (v.a.length < 8) return aviso('Use pelo menos 8 caracteres.').then(novaSenha); if (v.a !== v.b) return aviso('As senhas não conferem.').then(novaSenha);
      sb.auth.updateUser({ password: v.a }).then(function (x) { if (x.error) return aviso(FL.erro(x.error)); toast('Senha salva!'); iniciar(); });
    });
  }
  window.FL_APP = { S: S, iniciar: iniciar, conferirLive: conferirLive };
  iniciar();
})();
/* APK: avisa o atualizador que esta versão do app abriu sem erro (senão ele volta para a versão instalada) */
/* 1.8 (APK versionCode 4+): Voltar no Android sem tela para voltar -> o shell chama window.flPerguntarSair(). Mostra a caixa da marca
   (dlgMarca) e, se confirmar, FLNative.sair() fecha o app. Sem a ponte nova (APK antigo/navegador) devolve false e o shell usa a caixa nativa. */
window.flPerguntarSair = function () {
  try { if (!window.FLNative || typeof FLNative.sair !== 'function') return false; } catch (e) { return false; }
  if (document.querySelector('.ov-marca')) return true;   /* já aberta */
  dlgMarca({ titulo: 'Sair do aplicativo', msg: 'Você quer mesmo sair do FireLove?', ok: 'Sair', cancelar: 'Cancelar' }).then(function (ok) { if (ok) try { FLNative.sair(); } catch (e) {} });
  return true;
};
try { if (window.FLNative && FLNative.pronto) FLNative.pronto(); } catch (e) {}
