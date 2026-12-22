/* ==========================================================
   admin.js — painel do lojista: login, produtos, preços, configurações
   ========================================================== */
(function (global) {
  'use strict';
  var S = global.Shop, $ = S.$, $$ = S.$$, esc = S.esc, money = S.money, ic = S.ic, Data = S.Data;
  S.injectSprite();

  var products = [], settings = S.mergeSettings({}), subs = [], started = false, gotSettings = false;
  var filter = { q: '', f: 'todos' };
  var sheet = null, sheetRoot = null, dirtyList = false, settingsDirty = false;
  var PRESETS = [
    ['Laranja e amarelo', '#d23c08', '#ffd60a'],
    ['Azul e amarelo', '#1c2fd0', '#ffd60a'],
    ['Preto e laranja', '#17181c', '#ff6a13'],
    ['Verde e amarelo', '#0b6b3a', '#ffd60a'],
    ['Vinho e rosa', '#7a1233', '#ffb3c7'],
    ['Roxo e limão', '#4a1fb8', '#c8f31d']
  ];

  function byId(id) { return products.filter(function (p) { return p.id === id; })[0]; }
  function norm(p) {
    return {
      id: p.id, name: String(p.name || ''), category: String(p.category || ''), price: Number(p.price) || 0,
      promoPrice: (p.promoPrice != null && p.promoPrice !== '' && Number(p.promoPrice) > 0) ? Number(p.promoPrice) : null,
      stock: (p.stock == null || p.stock === '') ? null : Number(p.stock),
      options: Array.isArray(p.options) ? p.options : [], description: String(p.description || ''), details: String(p.details || ''),
      thumb: p.thumb || '', imageCount: p.imageCount || 0, featured: !!p.featured, active: p.active !== false, createdAt: p.createdAt || 0
    };
  }
  function toastErr(e) { S.toast({ type: 'error', title: 'Não foi possível salvar', text: S.humanError(e) }); }

  /* =========================================================
     Início e login
     ========================================================= */
  function boot() {
    Data.init({ auth: true }).then(function () { Data.auth.onChange(onUser); }).catch(function (e) {
      $('.spinner', $('#boot')).hidden = true;
      $('#bootText').innerHTML = esc(S.humanError(e)) + '<br><br><button type="button" class="btn btn-primary" onclick="location.reload()">Tentar de novo</button>';
    });
  }

  var me = null;
  function onUser(u) {
    $('#boot').hidden = true;
    me = u;
    if (u) {
      $('#loginView').hidden = true; $('#appView').hidden = false;
      $('#demoNotice').hidden = Data.mode !== 'demo';
      startApp();
    } else {
      stopApp();
      $('#appView').hidden = true; $('#loginView').hidden = false;
      $('#demoHint').hidden = Data.mode !== 'demo';
    }
  }

  function startApp() {
    if (started) return; started = true;
    subs.push(Data.subscribeSettings(function (s) {
      settings = s; S.applyTheme(s);
      $('#aMark').textContent = (s.storeName.trim().charAt(0) || 'L').toUpperCase();
      document.title = 'Painel · ' + s.storeName;
      if (!gotSettings || !settingsDirty) { gotSettings = true; renderSettings(); }
      renderChecklist();
    }, onDataError));
    subs.push(Data.subscribeProducts(function (list) {
      $('#deniedNotice').hidden = true;
      products = list.map(norm).sort(function (a, b) { return b.createdAt - a.createdAt; });
      renderProducts();
    }, onDataError, { all: true }));
  }
  function stopApp() {
    subs.forEach(function (u) { try { u && u(); } catch (e) { } });
    subs = []; started = false; products = []; gotSettings = false; settingsDirty = false;
    closeSheet(true);
  }
  function onDataError(e) {
    var n = $('#deniedNotice'); n.hidden = false;
    var box = $('#deniedUid'); box.hidden = true;
    if (e && e.code === 'permission-denied') {
      $('#deniedText').textContent = 'Você entrou, mas o banco ainda não reconhece esta conta como a dona da loja. No Firebase, abra Firestore Database > Regras, troque COLE_AQUI_O_UID_DO_DONO pelo código abaixo (mantenha as aspas) e clique em Publicar. Depois atualize esta página.';
      if (me && me.uid) { $('#uidValue').textContent = me.uid; box.hidden = false; }
    } else {
      $('#deniedText').textContent = S.humanError(e);
    }
  }

  function bindLogin() {
    $('#loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var email = $('#lEmail').value.trim(), pw = $('#lPass').value, err = $('#lError'), btn = $('#lSubmit');
      err.hidden = true;
      if (!email || !pw) { err.textContent = 'Digite o e-mail e a senha.'; err.hidden = false; return; }
      btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Entrando';
      Data.auth.login(email, pw).catch(function (er) { err.textContent = S.humanError(er); err.hidden = false; })
        .then(function () { btn.disabled = false; btn.textContent = 'Entrar'; });
    });
    $('#passToggle').addEventListener('click', function () {
      var i = $('#lPass'), show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      this.setAttribute('aria-label', show ? 'Esconder senha' : 'Mostrar senha');
      this.querySelector('use').setAttribute('href', show ? '#i-eye-off' : '#i-eye');
    });
    $('#forgot').addEventListener('click', function () {
      var email = $('#lEmail').value.trim(), err = $('#lError');
      if (!email) { err.textContent = 'Digite seu e-mail acima e toque de novo em “Esqueci minha senha”.'; err.hidden = false; $('#lEmail').focus(); return; }
      Data.auth.reset(email).then(function () { err.hidden = true; S.toast({ title: 'E-mail enviado', text: 'Abra o e-mail para criar uma senha nova.' }); })
        .catch(function (er) { err.textContent = S.humanError(er); err.hidden = false; });
    });
    $('#fillDemo').addEventListener('click', function () { $('#lEmail').value = Data.auth.demoUser.email; $('#lPass').value = Data.auth.demoUser.password; $('#lSubmit').focus(); });
    $('#logout').addEventListener('click', function () { Data.auth.logout(); });
    $('#copyUid').addEventListener('click', function () {
      var v = $('#uidValue').textContent;
      var ok = function () { S.toast({ title: 'UID copiado', text: 'Cole nas regras do Firestore.' }); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok, function () { });
      else { var r = document.createRange(); r.selectNodeContents($('#uidValue')); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
    });
    $('#resetDemo').addEventListener('click', function () {
      confirmBox({ title: 'Restaurar os exemplos?', text: 'Os produtos e configurações de demonstração voltam ao início.', ok: 'Restaurar' }).then(function (y) { if (y) { Data.resetDemo(); settingsDirty = false; S.toast({ title: 'Exemplos restaurados' }); } });
    });
    $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); }); });
  }

  function switchTab(t) {
    $$('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === t); });
    $('#paneProducts').hidden = t !== 'products'; $('#paneSettings').hidden = t !== 'settings';
    if (t === 'settings' && !settingsDirty) renderSettings();
    window.scrollTo({ top: 0 });
  }

  /* =========================================================
     Produtos
     ========================================================= */
  function renderProducts() { renderStats(); renderChecklist(); renderList(); }

  function renderStats() {
    var vis = products.filter(function (p) { return p.active; }).length,
      promo = products.filter(function (p) { return S.discountPct(p) > 0; }).length,
      out = products.filter(function (p) { return S.stockOf(p) <= 0; }).length;
    function st(n, l) { return '<div class="stat"><b class="num">' + n + '</b><span>' + l + '</span></div>'; }
    $('#stats').innerHTML = st(products.length, 'Produtos') + st(vis, 'Visíveis na loja') + st(promo, 'Em promoção') + st(out, 'Esgotados');
  }

  function renderChecklist() {
    var el = $('#checklist');
    var items = [
      { ok: !!settings.whatsapp, t: 'Informar o WhatsApp da loja', hint: 'É para onde chegam os pedidos.', go: 'settings', b: 'Informar' },
      { ok: products.length > 0, t: 'Cadastrar o primeiro produto', go: 'new', b: 'Cadastrar' },
      { ok: products.length > 0 && products.every(function (p) { return !!p.thumb; }), t: 'Colocar foto em todos os produtos', go: 'photos', b: 'Ver sem foto' }
    ];
    if (items.every(function (i) { return i.ok; })) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="check"><h2 class="display">Primeiros passos</h2><ul>' + items.map(function (i) {
      return '<li class="' + (i.ok ? 'done' : '') + '"><i class="dot">' + ic('check') + '</i><span>' + i.t + '</span>' + (i.ok ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-go="' + i.go + '">' + i.b + '</button>') + '</li>';
    }).join('') + '</ul></div>';
  }

  function filtered() {
    var q = S.plain(filter.q.trim());
    return products.filter(function (p) {
      if (q && S.plain(p.name + ' ' + p.category).indexOf(q) < 0) return false;
      switch (filter.f) {
        case 'visiveis': return p.active;
        case 'ocultos': return !p.active;
        case 'esgotados': return S.stockOf(p) <= 0;
        case 'promo': return S.discountPct(p) > 0;
        case 'semfoto': return !p.thumb;
      }
      return true;
    });
  }

  function rowHtml(p) {
    var disc = S.discountPct(p);
    return '<article class="prow' + (p.active ? '' : ' is-hidden') + '" data-id="' + esc(p.id) + '">' +
      '<img class="p-thumb" src="' + esc(S.thumbOf(p)) + '" alt="" data-edit>' +
      '<div class="p-main"><h3><button type="button" data-edit>' + esc(p.name) + '</button></h3><div class="meta"><span>' + esc(p.category) + '</span>' +
      (disc ? '<span class="mini promo">Promoção ' + money(p.promoPrice) + '</span>' : '') +
      (p.featured ? '<span class="mini star">Destaque</span>' : '') +
      (S.stockOf(p) <= 0 ? '<span class="mini out">Esgotado</span>' : '') + '</div></div>' +
      '<label class="pf pf-price"><span>Preço</span><div class="money"><i>R$</i><input class="input" data-f="price" inputmode="decimal" value="' + S.priceInput(p.price) + '" aria-label="Preço de ' + esc(p.name) + '"></div></label>' +
      '<label class="pf pf-stock"><span>Estoque</span><input class="input" data-f="stock" inputmode="numeric" placeholder="Livre" value="' + (p.stock == null ? '' : p.stock) + '" aria-label="Estoque de ' + esc(p.name) + '"></label>' +
      '<div class="pf pf-vis"><label class="switch"><input type="checkbox" data-f="active"' + (p.active ? ' checked' : '') + '><i></i><span>Visível</span></label></div>' +
      '<div class="p-actions"><button type="button" class="icon-btn" data-edit aria-label="Editar ' + esc(p.name) + '">' + ic('edit') + '</button>' +
      '<button type="button" class="icon-btn danger" data-del aria-label="Excluir ' + esc(p.name) + '">' + ic('trash') + '</button></div></article>';
  }

  function textInputFocused() {
    var ae = document.activeElement;
    return !!(ae && ae.closest && ae.closest('#plist') && ae.tagName === 'INPUT' && ae.type !== 'checkbox');
  }
  function renderList(force) {
    if (!force && textInputFocused()) { dirtyList = true; return; }
    dirtyList = false;
    var ae = document.activeElement, keep = null;
    if (ae && ae.closest && ae.closest('.prow') && ae.dataset && ae.dataset.f) keep = { id: ae.closest('.prow').dataset.id, f: ae.dataset.f };
    var list = filtered(), box = $('#plist');
    if (!products.length) {
      box.innerHTML = '<div class="plist-empty"><h3 class="display">Nenhum produto ainda</h3><p>Cadastre o primeiro produto com foto, nome e preço. Ele aparece na loja na hora.</p><button type="button" class="btn btn-primary" data-go="new">' + ic('plus') + 'Cadastrar produto</button></div>';
    } else if (!list.length) {
      box.innerHTML = '<div class="plist-empty"><h3 class="display">Nada encontrado</h3><p>Nenhum produto combina com a busca ou o filtro.</p></div>';
    } else box.innerHTML = list.map(rowHtml).join('');
    if (keep) { var n = box.querySelector('.prow[data-id="' + keep.id + '"] [data-f="' + keep.f + '"]'); if (n) n.focus(); }
  }

  function quickSave(id, fields, msg) {
    var p = byId(id);
    return Data.updateProduct(id, fields).then(function () { S.toast({ title: msg, text: p ? p.name : '' }); })
      .catch(function (e) { toastErr(e); renderList(true); });
  }

  function bindProducts() {
    var box = $('#plist');
    box.addEventListener('change', function (e) {
      var row = e.target.closest('.prow'); if (!row) return;
      var id = row.dataset.id, p = byId(id), f = e.target.dataset.f; if (!p) return;
      if (f === 'price') {
        var v = S.parsePrice(e.target.value);
        if (isNaN(v) || v <= 0) { S.toast({ type: 'error', title: 'Preço inválido', text: 'Digite um valor como 49,90.' }); e.target.value = S.priceInput(p.price); return; }
        e.target.value = S.priceInput(v);
        var fields = { price: v }, extra = '';
        if (p.promoPrice != null && p.promoPrice >= v) { fields.promoPrice = null; extra = ' O preço promocional foi removido.'; }
        if (v === p.price) return;
        quickSave(id, fields, 'Preço salvo' + extra);
      } else if (f === 'stock') {
        var raw = e.target.value.trim(), n = raw === '' ? null : parseInt(raw, 10);
        if (raw !== '' && (isNaN(n) || n < 0)) { S.toast({ type: 'error', title: 'Estoque inválido', text: 'Digite um número inteiro ou deixe em branco.' }); e.target.value = p.stock == null ? '' : p.stock; return; }
        if (n === p.stock) return;
        quickSave(id, { stock: n }, n === 0 ? 'Marcado como esgotado' : 'Estoque salvo');
      } else if (f === 'active') {
        quickSave(id, { active: e.target.checked }, e.target.checked ? 'Produto visível na loja' : 'Produto escondido da loja');
      }
    });
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') e.target.blur(); });
    box.addEventListener('click', function (e) {
      var row = e.target.closest('.prow');
      if (e.target.closest('[data-go="new"]')) return openSheet();
      if (!row) return;
      if (e.target.closest('[data-del]')) {
        var p = byId(row.dataset.id); if (!p) return;
        confirmBox({ title: 'Excluir produto?', text: '“' + p.name + '” sai da loja e não dá para desfazer. Se for só por um tempo, use o botão Visível.', ok: 'Excluir', danger: true })
          .then(function (y) { if (y) Data.deleteProduct(p.id).then(function () { S.toast({ title: 'Produto excluído', text: p.name }); }).catch(toastErr); });
      } else if (e.target.closest('[data-edit]')) openSheet(row.dataset.id);
    });
    box.addEventListener('focusout', function () {
      setTimeout(function () { if (dirtyList && !textInputFocused()) renderList(true); }, 60);
    });
    $('#pq').addEventListener('input', S.debounce(function (e) { filter.q = e.target.value; renderList(true); }, 140));
    $('#pf').addEventListener('change', function (e) { filter.f = e.target.value; renderList(true); });
    $('#newProduct').addEventListener('click', function () { openSheet(); });
    $('#exportCsv').addEventListener('click', exportCsv);
    $('#checklist').addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]'); if (!g) return;
      var k = g.getAttribute('data-go');
      if (k === 'settings') { switchTab('settings'); var w = $('#sWhats'); if (w) w.focus(); }
      else if (k === 'new') openSheet();
      else if (k === 'photos') { filter.f = 'semfoto'; $('#pf').value = 'semfoto'; renderList(true); }
    });
  }

  function exportCsv() {
    var rows = [['Nome', 'Categoria', 'Preço', 'Preço promocional', 'Estoque', 'Visível', 'Destaque']];
    products.forEach(function (p) {
      rows.push([p.name, p.category, S.priceInput(p.price), S.priceInput(p.promoPrice), p.stock == null ? '' : p.stock, p.active ? 'sim' : 'não', p.featured ? 'sim' : 'não']);
    });
    var csv = '\ufeff' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'produtos.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* =========================================================
     Editor de produto (gaveta)
     ========================================================= */
  function fileToDataURL(file, max, q) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Não foi possível ler esta imagem. Use JPG ou PNG.')); };
      img.src = url;
    });
  }
  function makeThumb(dataUrl) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        var max = 480, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () { rej(new Error('Foto inválida.')); };
      img.src = dataUrl;
    });
  }

  function ensureSheet() {
    if (sheetRoot) return;
    sheetRoot = document.createElement('div');
    sheetRoot.className = 'drawer-root'; sheetRoot.id = 'sheetRoot';
    sheetRoot.innerHTML =
      '<div class="backdrop" data-sclose></div>' +
      '<aside class="drawer wide" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1">' +
      '<header class="drawer-head"><h2 id="sheetTitle" class="display">Produto</h2><button type="button" class="icon-btn" data-sclose aria-label="Fechar">' + ic('x') + '</button></header>' +
      '<form id="pform" class="drawer-body form" novalidate>' +
      '<div><span class="legend" id="phLabel">Fotos <span class="hint">(até 4. A primeira é a capa)</span></span><div class="photos" id="photos" style="margin-top:8px"></div>' +
      '<div class="url-add"><input class="input" id="urlIn" inputmode="url" placeholder="Ou cole o link de uma foto (https://…)" aria-label="Link de uma foto"><button type="button" class="btn btn-ghost" id="urlAdd">Adicionar</button></div></div>' +
      '<div class="field"><label for="pName">Nome do produto</label><input class="input" id="pName" maxlength="90" autocomplete="off" placeholder="Ex.: Pneu traseiro 90/90-18"><span class="error-text" data-err="pName" hidden></span></div>' +
      '<div class="field"><label for="pCat">Categoria</label><input class="input" id="pCat" list="catList" maxlength="40" autocomplete="off" placeholder="Ex.: Moto, Hidráulica, Ferramentas"><datalist id="catList"></datalist><span class="error-text" data-err="pCat" hidden></span></div>' +
      '<div class="row2"><div class="field"><label for="pPrice">Preço</label><div class="money"><i>R$</i><input class="input" id="pPrice" inputmode="decimal" placeholder="0,00"></div><span class="error-text" data-err="pPrice" hidden></span></div>' +
      '<div class="field"><label for="pPromo">Preço promocional</label><div class="money"><i>R$</i><input class="input" id="pPromo" inputmode="decimal" placeholder="Opcional"></div><span class="error-text" data-err="pPromo" hidden></span></div></div>' +
      '<div class="field"><label for="pStock">Estoque</label><input class="input" id="pStock" inputmode="numeric" placeholder="Deixe em branco se não controla"><span class="hint">Com 0, o produto aparece como esgotado.</span><span class="error-text" data-err="pStock" hidden></span></div>' +
      '<div class="field"><label for="pOpts">Opções do produto</label><input class="input" id="pOpts" autocomplete="off" placeholder="Ex.: 38, 39, 40  ou  Branco, Gelo, Palha"><span class="hint">Tamanho, cor ou medida. Separe por vírgula. O cliente escolhe uma antes de adicionar.</span></div>' +
      '<div class="field"><label for="pDesc">Descrição</label><textarea class="textarea" id="pDesc" maxlength="1500" placeholder="Para que serve, como usar, o que acompanha…"></textarea></div>' +
      '<div class="field"><label for="pDet">Detalhes técnicos <span class="muted">(opcional)</span></label><textarea class="textarea" id="pDet" maxlength="900" placeholder="Uma linha para cada detalhe. Exemplo:&#10;Marca: Pirelli&#10;Medida: 90/90-18&#10;Garantia: 3 meses"></textarea><span class="hint">Aparece como tabela na página do produto. Use o formato Nome: valor.</span></div>' +
      '<div class="field"><label class="switch"><input type="checkbox" id="pActive" checked><i></i><span>Mostrar na loja</span></label>' +
      '<label class="switch" style="margin-top:10px"><input type="checkbox" id="pFeat"><i></i><span>Destacar na vitrine e na capa</span></label></div>' +
      '</form>' +
      '<footer class="drawer-foot two"><button type="button" class="btn btn-ghost btn-lg" data-sclose>Cancelar</button><button type="submit" form="pform" class="btn btn-primary btn-lg" id="pSave">Salvar produto</button></footer>' +
      '</aside>';
    document.body.appendChild(sheetRoot);

    sheetRoot.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-sclose]')) return closeSheet();
      var rm = t.closest('[data-rm]');
      if (rm) { sheet.images.splice(+rm.getAttribute('data-rm'), 1); return renderPhotos(); }
      var cv = t.closest('[data-cover]');
      if (cv) { var i = +cv.getAttribute('data-cover'); sheet.images.unshift(sheet.images.splice(i, 1)[0]); return renderPhotos(); }
      if (t.closest('#urlAdd')) addUrl();
    });
    sheetRoot.addEventListener('change', function (e) { if (e.target.id === 'pFile') addFiles(e.target.files, e.target); });
    sheetRoot.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'urlIn') { e.preventDefault(); addUrl(); } });
    $('#pform', sheetRoot).addEventListener('submit', function (e) { e.preventDefault(); saveProduct(); });
    $('#pform', sheetRoot).addEventListener('input', function (e) { clearErr(e.target.id); });
  }

  function setErr(id, msg) {
    var s = $('[data-err="' + id + '"]', sheetRoot), i = $('#' + id, sheetRoot);
    if (s) { s.textContent = msg; s.hidden = false; }
    if (i) i.classList.add('is-invalid');
  }
  function clearErr(id) {
    var s = $('[data-err="' + id + '"]', sheetRoot), i = $('#' + id, sheetRoot);
    if (s) s.hidden = true; if (i) i.classList.remove('is-invalid');
  }

  function openSheet(id) {
    ensureSheet();
    var p = id ? byId(id) : null;
    sheet = { id: id || null, p: p, images: [], busy: false, saving: false };
    $('#sheetTitle', sheetRoot).textContent = p ? 'Editar produto' : 'Novo produto';
    var cats = {}; products.forEach(function (x) { if (x.category) cats[x.category] = 1; });
    $('#catList', sheetRoot).innerHTML = Object.keys(cats).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('');
    $('#pName', sheetRoot).value = p ? p.name : '';
    $('#pCat', sheetRoot).value = p ? p.category : (filter.f === 'todos' && products[0] ? products[0].category : '');
    $('#pPrice', sheetRoot).value = p ? S.priceInput(p.price) : '';
    $('#pPromo', sheetRoot).value = p ? S.priceInput(p.promoPrice) : '';
    $('#pStock', sheetRoot).value = p && p.stock != null ? p.stock : '';
    $('#pOpts', sheetRoot).value = p ? p.options.join(', ') : '';
    $('#pDesc', sheetRoot).value = p ? p.description : '';
    $('#pDet', sheetRoot).value = p ? p.details : '';
    $('#pActive', sheetRoot).checked = p ? p.active : true;
    $('#pFeat', sheetRoot).checked = p ? p.featured : false;
    $('#urlIn', sheetRoot).value = '';
    $$('.error-text[data-err]', sheetRoot).forEach(function (n) { n.hidden = true; });
    $$('.is-invalid', sheetRoot).forEach(function (n) { n.classList.remove('is-invalid'); });
    $('#pSave', sheetRoot).disabled = false; $('#pSave', sheetRoot).textContent = 'Salvar produto';

    if (p && p.imageCount > 0) {
      sheet.busy = true;
      Data.getImages(p.id).then(function (imgs) {
        if (!sheet || sheet.id !== p.id) return;
        sheet.images = (imgs && imgs.length ? imgs : (p.thumb ? [p.thumb] : [])).slice(0, 4);
      }).catch(function () { if (sheet && sheet.id === p.id && p.thumb) sheet.images = [p.thumb]; })
        .then(function () { if (sheet && sheet.id === p.id) { sheet.busy = false; renderPhotos(); } });
    } else if (p && p.thumb) sheet.images = [p.thumb];
    renderPhotos();

    document.documentElement.classList.add('lock');
    sheetRoot.classList.add('open');
    setTimeout(function () { var n = $('#pName', sheetRoot); if (n && !p) n.focus({ preventScroll: true }); }, 420);
  }
  function closeSheet(silent) {
    if (!sheetRoot) return;
    sheetRoot.classList.remove('open'); sheet = null;
    document.documentElement.classList.remove('lock');
  }

  function renderPhotos() {
    var box = $('#photos', sheetRoot), imgs = sheet.images;
    var html = imgs.map(function (src, i) {
      return '<div class="ph"><img src="' + esc(src) + '" alt="Foto ' + (i + 1) + '">' + (i === 0 ? '<span class="cover">Capa</span>' : '<button type="button" class="ph-star" data-cover="' + i + '" aria-label="Tornar capa">' + ic('star') + '</button>') +
        '<button type="button" class="ph-x" data-rm="' + i + '" aria-label="Remover foto ' + (i + 1) + '">' + ic('x') + '</button></div>';
    }).join('');
    if (sheet.busy) html += '<div class="ph-add" aria-busy="true"><span class="spinner"></span><span>Carregando</span></div>';
    else if (imgs.length < 4) html += '<label class="ph-add">' + ic('image') + '<span>Adicionar foto</span><input type="file" id="pFile" accept="image/*" multiple></label>';
    box.innerHTML = html;
  }

  function addFiles(files, input) {
    var room = 4 - sheet.images.length, list = Array.prototype.slice.call(files || [], 0, room);
    if (!list.length) return;
    var snap = sheet; sheet.busy = true; renderPhotos();
    Promise.all(list.map(function (f) { return fileToDataURL(f, 900, 0.78); })).then(function (urls) {
      if (sheet !== snap) return; snap.images = snap.images.concat(urls).slice(0, 4);
    }).catch(function (e) { S.toast({ type: 'error', title: 'Foto não adicionada', text: e.message }); })
      .then(function () { if (sheet === snap) { snap.busy = false; renderPhotos(); } });
    if (input) input.value = '';
  }
  function addUrl() {
    var v = $('#urlIn', sheetRoot).value.trim();
    if (!/^https?:\/\/\S+$/i.test(v)) return S.toast({ type: 'error', title: 'Link inválido', text: 'Cole um endereço que comece com https://' });
    if (sheet.images.length >= 4) return S.toast({ type: 'error', title: 'Limite de fotos', text: 'Cada produto aceita até 4 fotos.' });
    sheet.images.push(v); $('#urlIn', sheetRoot).value = ''; renderPhotos();
  }

  function saveProduct() {
    if (!sheet || sheet.saving) return;
    if (sheet.busy) return S.toast({ title: 'Aguarde', text: 'As fotos ainda estão sendo preparadas.' });
    var name = $('#pName', sheetRoot).value.trim(), cat = $('#pCat', sheetRoot).value.trim();
    var price = S.parsePrice($('#pPrice', sheetRoot).value), promoRaw = $('#pPromo', sheetRoot).value.trim(), promo = promoRaw ? S.parsePrice(promoRaw) : null;
    var stockRaw = $('#pStock', sheetRoot).value.trim(), stock = stockRaw === '' ? null : parseInt(stockRaw, 10);
    var ok = true, first = null;
    function bad(id, msg) { setErr(id, msg); ok = false; if (!first) first = id; }
    if (!name) bad('pName', 'Digite o nome do produto.');
    if (!cat) bad('pCat', 'Digite a categoria. Ex.: Ferramentas.');
    if (isNaN(price) || price <= 0) bad('pPrice', 'Digite o preço. Ex.: 49,90');
    if (promoRaw && (isNaN(promo) || promo <= 0)) bad('pPromo', 'Digite um preço válido.');
    else if (promoRaw && !isNaN(price) && promo >= price) bad('pPromo', 'O preço promocional precisa ser menor que o preço.');
    if (stockRaw !== '' && (isNaN(stock) || stock < 0 || String(stock) !== stockRaw)) bad('pStock', 'Digite um número inteiro, de 0 para cima.');
    if (!ok) { $('#' + first, sheetRoot).focus(); return; }

    var opts = [];
    $('#pOpts', sheetRoot).value.split(/[,;\n]+/).forEach(function (o) { o = o.trim().slice(0, 30); if (o && opts.indexOf(o) < 0) opts.push(o); });
    var imgs = sheet.images.slice(), snap = sheet, btn = $('#pSave', sheetRoot);
    snap.saving = true; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Salvando';

    var thumbP = !imgs.length ? Promise.resolve('') : (/^data:/.test(imgs[0]) ? makeThumb(imgs[0]) : Promise.resolve(imgs[0]));
    thumbP.then(function (thumb) {
      if (JSON.stringify(imgs).length > 900000) throw new Error('As fotos ficaram grandes demais. Remova uma foto e tente de novo.');
      var prod = {
        name: name, category: cat, price: price, promoPrice: promo, stock: stock, options: opts,
        description: $('#pDesc', sheetRoot).value.trim(), details: $('#pDet', sheetRoot).value.trim(), featured: $('#pFeat', sheetRoot).checked, active: $('#pActive', sheetRoot).checked,
        thumb: thumb, imageCount: imgs.length, createdAt: (snap.p && snap.p.createdAt) || Date.now()
      };
      if (snap.id) prod.id = snap.id;
      return Data.saveProduct(prod, imgs);
    }).then(function () {
      S.toast({ title: 'Produto salvo', text: name });
      if (sheet === snap) closeSheet();
    }).catch(function (e) {
      toastErr(e);
      snap.saving = false; btn.disabled = false; btn.textContent = 'Salvar produto';
    });
  }

  /* =========================================================
     Configurações
     ========================================================= */
  function renderSettings() {
    var s = settings, form = $('#settingsForm');
    var url = new URL('./', location.href).href;
    form.innerHTML =
      '<div class="s-grid">' +
      '<section class="panel"><h2 class="display">Link da sua loja</h2><p class="muted">Mande este link para seus clientes e coloque na bio do Instagram.</p>' +
      '<div class="linkbox"><span id="storeUrl">' + esc(url) + '</span><button type="button" class="btn btn-ghost btn-sm" id="copyUrl">' + ic('copy') + 'Copiar</button></div></section>' +

      '<section class="panel"><h2 class="display">Dados da loja</h2>' +
      '<div class="field"><label for="sName">Nome da loja</label><input class="input" id="sName" maxlength="40" value="' + esc(s.storeName) + '"><span class="error-text" data-e="sName" hidden>Digite o nome da loja.</span></div>' +
      '<div class="field"><label for="sWhats">WhatsApp para receber pedidos</label><input class="input" id="sWhats" inputmode="tel" placeholder="82 99999-9999" value="' + esc(s.whatsapp ? S.formatPhone(s.whatsapp) : '') + '"><span class="hint">Com DDD. Os pedidos do carrinho chegam neste número.</span><span class="error-text" data-e="sWhats" hidden>Digite o número com DDD. Ex.: 82 99999-9999</span></div>' +
      '<div class="field"><label for="sInsta">Instagram</label><input class="input" id="sInsta" autocapitalize="off" placeholder="brandaojoceone" value="' + esc(s.instagram) + '"><span class="hint">Só o nome de usuário, sem o @.</span></div>' +
      '<div class="field"><label for="sAddr">Endereço</label><input class="input" id="sAddr" maxlength="140" placeholder="Rua, número, bairro, cidade" value="' + esc(s.address) + '"></div>' +
      '<div class="field"><label for="sHours">Horário de atendimento</label><textarea class="textarea" id="sHours" rows="2" maxlength="160" placeholder="Seg a sáb, 7h às 18h">' + esc(s.hours) + '</textarea></div></section>' +

      '<section class="panel"><h2 class="display">Textos da página</h2>' +
      '<div class="field"><label for="sTitle">Título principal</label><input class="input" id="sTitle" maxlength="70" value="' + esc(s.heroTitle) + '"></div>' +
      '<div class="field"><label for="sSub">Frase abaixo do título</label><textarea class="textarea" id="sSub" rows="2" maxlength="180">' + esc(s.heroSubtitle) + '</textarea></div>' +
      '<div class="field"><label for="sAnn">Aviso no topo do site</label><input class="input" id="sAnn" maxlength="120" value="' + esc(s.announcement) + '"><span class="hint">Promoções, horários especiais. Deixe em branco para esconder.</span></div>' +
      '<div class="field"><label for="sAbout">Sobre a loja</label><textarea class="textarea" id="sAbout" rows="4" maxlength="700">' + esc(s.about) + '</textarea></div></section>' +

      '<section class="panel"><h2 class="display">Pedido, entrega e pagamento</h2>' +
      '<div class="field"><label for="sDel">Aviso sobre entrega</label><input class="input" id="sDel" maxlength="140" value="' + esc(s.deliveryNote) + '"><span class="hint">Aparece quando o cliente finaliza o pedido.</span></div>' +
      '<div class="field"><label for="sFree">Frete grátis a partir de</label><div class="money" style="max-width:240px"><i>R$</i><input class="input" id="sFree" inputmode="decimal" placeholder="Deixe em branco para não usar" value="' + (s.freeShippingFrom ? S.priceInput(s.freeShippingFrom) : '') + '"></div><span class="hint">Mostra uma barra de progresso no carrinho.</span></div>' +
      '<fieldset class="plain-set"><legend class="legend">Formas de pagamento oferecidas</legend><div class="chk">' +
      '<label class="switch"><input type="checkbox" id="sPix"' + (s.payments.pix ? ' checked' : '') + '><i></i><span>Pix</span></label>' +
      '<label class="switch"><input type="checkbox" id="sCard"' + (s.payments.card ? ' checked' : '') + '><i></i><span>Cartão</span></label>' +
      '<label class="switch"><input type="checkbox" id="sCash"' + (s.payments.cash ? ' checked' : '') + '><i></i><span>Dinheiro</span></label></div></fieldset></section>' +

      '<section class="panel"><h2 class="display">Cores</h2><p class="muted">Escolha um par pronto ou ajuste as cores. A cor principal pinta o topo e os botões. A de destaque pinta as etiquetas de preço.</p>' +
      '<div class="presets" id="presets">' + PRESETS.map(function (p, i) {
        return '<button type="button" class="preset" data-p="' + i + '" aria-pressed="false" aria-label="' + p[0] + '"><span class="sw"><i style="background:' + p[1] + '"></i><i style="background:' + p[2] + '"></i></span>' + p[0] + '</button>';
      }).join('') + '</div>' +
      '<div class="colors"><label>Cor principal<input type="color" id="sBrand" value="' + esc(s.brand) + '"></label><label>Cor de destaque<input type="color" id="sAccent" value="' + esc(s.accent) + '"></label></div></section>' +
      '</div>' +
      '<div class="save-bar"><span class="muted" id="dirtyMsg" hidden>Há alterações que ainda não foram salvas.</span><button type="submit" class="btn btn-primary btn-lg" id="sSave">Salvar configurações</button></div>';
    settingsDirty = false;
    markPreset();
  }

  function markPreset() {
    var b = ($('#sBrand') || {}).value, a = ($('#sAccent') || {}).value;
    $$('.preset').forEach(function (n) { var p = PRESETS[+n.getAttribute('data-p')]; n.setAttribute('aria-pressed', !!(b && a && p[1].toLowerCase() === b.toLowerCase() && p[2].toLowerCase() === a.toLowerCase())); });
  }

  function bindSettings() {
    var form = $('#settingsForm');
    function dirty() { settingsDirty = true; var m = $('#dirtyMsg'); if (m) m.hidden = false; }
    form.addEventListener('input', function (e) {
      dirty();
      if (e.target.id === 'sBrand' || e.target.id === 'sAccent') { S.applyTheme({ brand: $('#sBrand').value, accent: $('#sAccent').value }); markPreset(); }
      var er = $('[data-e="' + e.target.id + '"]'); if (er) { er.hidden = true; e.target.classList.remove('is-invalid'); }
    });
    form.addEventListener('click', function (e) {
      var pr = e.target.closest('[data-p]');
      if (pr) { var p = PRESETS[+pr.getAttribute('data-p')]; $('#sBrand').value = p[1]; $('#sAccent').value = p[2]; S.applyTheme({ brand: p[1], accent: p[2] }); markPreset(); dirty(); return; }
      if (e.target.closest('#copyUrl')) {
        var u = $('#storeUrl').textContent;
        var ok = function () { S.toast({ title: 'Link copiado', text: 'Cole no Instagram ou no WhatsApp.' }); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, ok); else ok();
      }
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); saveSettings(); });
  }

  function saveSettings() {
    var name = $('#sName').value.trim(), whatsRaw = $('#sWhats').value.trim(), whats = S.normalizeWhatsapp(whatsRaw);
    var ok = true, first = null;
    function bad(id) { var er = $('[data-e="' + id + '"]'); if (er) er.hidden = false; $('#' + id).classList.add('is-invalid'); ok = false; if (!first) first = id; }
    if (!name) bad('sName');
    if (whatsRaw && (whats.length < 12 || whats.length > 13)) bad('sWhats');
    if (!ok) { $('#' + first).focus(); return; }
    var free = S.parsePrice($('#sFree').value);
    var out = {
      storeName: name, whatsapp: whats, instagram: S.normalizeInstagram($('#sInsta').value),
      address: $('#sAddr').value.trim(), hours: $('#sHours').value.trim(),
      heroTitle: $('#sTitle').value.trim() || S.DEFAULTS.heroTitle, heroSubtitle: $('#sSub').value.trim(),
      announcement: $('#sAnn').value.trim(), about: $('#sAbout').value.trim(),
      deliveryNote: $('#sDel').value.trim(), freeShippingFrom: isNaN(free) ? 0 : free,
      payments: { pix: $('#sPix').checked, card: $('#sCard').checked, cash: $('#sCash').checked },
      brand: $('#sBrand').value, accent: $('#sAccent').value
    };
    var btn = $('#sSave'); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>Salvando';
    Data.saveSettings(out).then(function () {
      settingsDirty = false; var m = $('#dirtyMsg'); if (m) m.hidden = true;
      S.toast({ title: 'Configurações salvas', text: 'A loja já está com as mudanças.' });
    }).catch(toastErr).then(function () { btn.disabled = false; btn.textContent = 'Salvar configurações'; });
  }

  /* =========================================================
     Confirmação
     ========================================================= */
  function confirmBox(o) {
    return new Promise(function (resolve) {
      var root = document.createElement('div');
      root.className = 'modal-root';
      root.innerHTML = '<div class="backdrop"></div><div class="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="cfT" tabindex="-1">' +
        '<h3 class="display" id="cfT">' + esc(o.title) + '</h3><p class="muted">' + esc(o.text || '') + '</p>' +
        '<div class="row"><button type="button" class="btn btn-ghost" data-n>Cancelar</button><button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-y>' + esc(o.ok || 'Confirmar') + '</button></div></div>';
      document.body.appendChild(root);
      requestAnimationFrame(function () { root.classList.add('open'); var y = root.querySelector('[data-y]'); y && y.focus(); });
      function done(v) {
        document.removeEventListener('keydown', onKey, true);
        root.classList.remove('open'); setTimeout(function () { root.remove(); }, 380); resolve(v);
      }
      function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); done(false); } }
      document.addEventListener('keydown', onKey, true);
      root.addEventListener('click', function (e) {
        if (e.target.closest('[data-y]')) done(true);
        else if (e.target.closest('[data-n]') || e.target.classList.contains('backdrop')) done(false);
      });
    });
  }

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet) closeSheet(); });

  bindLogin(); bindProducts(); bindSettings();
  boot();
})(window);
