/* ==========================================================
   store.js — vitrine: hero, catálogo, janela do produto
   ========================================================== */
(function (global) {
  'use strict';
  var S = global.Shop, $ = S.$, $$ = S.$$, esc = S.esc, money = S.money, ic = S.ic, Cart = S.Cart, FX = S.FX;

  S.injectSprite();

  var products = [], byId = {}, settings = S.mergeSettings({}), loaded = false, hashHandled = false;
  var state = { q: '', cat: 'todos', sort: 'relevancia' };
  var imgCache = {};
  var modalRoot, modalFocus, m = null;

  /* ---------- helpers ---------- */
  function norm(p) {
    var price = Number(p.price) || 0;
    return {
      id: p.id, name: String(p.name || 'Produto'), category: String(p.category || 'Geral'), price: price,
      promoPrice: (p.promoPrice != null && p.promoPrice !== '' && Number(p.promoPrice) > 0) ? Number(p.promoPrice) : null,
      stock: (p.stock == null || p.stock === '') ? null : Number(p.stock),
      options: Array.isArray(p.options) ? p.options.filter(Boolean) : [],
      description: String(p.description || ''), details: String(p.details || ''), thumb: p.thumb || '', imageCount: p.imageCount || 0,
      featured: !!p.featured, active: p.active !== false, createdAt: p.createdAt || 0
    };
  }
  function isNew(p) { return p.createdAt && Date.now() - p.createdAt < 6 * 86400000; }
  function soldOut(p) { return S.stockOf(p) <= 0; }
  function rel(a, b) {
    var sa = soldOut(a) ? 1 : 0, sb = soldOut(b) ? 1 : 0;
    if (sa !== sb) return sa - sb;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.createdAt - a.createdAt;
  }
  function categories() {
    var c = {};
    products.forEach(function (p) { c[p.category] = (c[p.category] || 0) + 1; });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a] || a.localeCompare(b, 'pt-BR'); }).map(function (k) { return { name: k, n: c[k] }; });
  }
  function visible() {
    var q = S.plain(state.q.trim());
    var l = products.filter(function (p) {
      return (state.cat === 'todos' || (state.cat === '__ofertas' ? S.discountPct(p) > 0 : p.category === state.cat)) &&
        (!q || S.plain(p.name + ' ' + p.category + ' ' + p.description).indexOf(q) > -1);
    });
    var sorts = {
      relevancia: rel,
      menor: function (a, b) { return S.effectivePrice(a) - S.effectivePrice(b); },
      maior: function (a, b) { return S.effectivePrice(b) - S.effectivePrice(a); },
      novos: function (a, b) { return b.createdAt - a.createdAt; },
      az: function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); }
    };
    return l.sort(sorts[state.sort] || rel);
  }
  function priceHtml(p, tag) {
    var eff = S.effectivePrice(p);
    return '<b class="num">' + money(eff) + '</b>' + (eff < p.price ? '<s class="num">' + money(p.price) + '</s>' : '');
  }

  /* ---------- configurações da loja ---------- */
  function applySettings() {
    var s = settings;
    S.applyTheme(s);
    document.title = s.storeName + ' — loja online';
    var md = $('meta[name="description"]'); if (md) md.setAttribute('content', s.heroSubtitle);
    var ogt = $('meta[property="og:title"]'); if (ogt) ogt.setAttribute('content', s.storeName);
    var ogd = $('meta[property="og:description"]'); if (ogd) ogd.setAttribute('content', s.heroSubtitle);

    $$('.js-store-name').forEach(function (n) { n.textContent = s.storeName; });
    $('#logoMark').textContent = (s.storeName.trim().charAt(0) || 'L').toUpperCase();

    var an = $('#announce'); an.hidden = !s.announcement; an.textContent = s.announcement;

    $('#heroTitle').textContent = s.heroTitle;
    $('#heroSub').textContent = s.heroSubtitle;
    var alt = $('#heroAlt'), ig = s.instagram ? 'https://instagram.com/' + s.instagram : '';
    if (s.whatsapp) { alt.hidden = false; alt.innerHTML = ic('whatsapp') + 'Falar no WhatsApp'; alt.href = S.waLink(s.whatsapp, 'Olá! Vim pelo site e gostaria de ajuda.'); }
    else if (ig) { alt.hidden = false; alt.innerHTML = ic('instagram') + 'Ver no Instagram'; alt.href = ig; }
    else alt.hidden = true;
    var note = $('#heroNote');
    if (s.hours) { note.hidden = false; note.innerHTML = ic('clock') + '<span>' + esc(s.hours).replace(/\n/g, ' · ') + '</span>'; }
    else if (s.instagram) { note.hidden = false; note.innerHTML = ic('instagram') + '<span>@' + esc(s.instagram) + '</span>'; }
    else note.hidden = true;

    $('#aboutText').textContent = s.about;
    var facts = [];
    if (s.hours) facts.push(['Horário', esc(s.hours)]);
    if (s.address) facts.push(['Endereço', '<a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address) + '" target="_blank" rel="noopener">' + esc(s.address) + '</a>']);
    if (s.whatsapp) facts.push(['WhatsApp', '<a href="' + S.waLink(s.whatsapp) + '" target="_blank" rel="noopener">' + esc(S.formatPhone(s.whatsapp)) + '</a>']);
    if (s.instagram) facts.push(['Instagram', '<a href="' + ig + '" target="_blank" rel="noopener">@' + esc(s.instagram) + '</a>']);
    $('#facts').innerHTML = facts.map(function (f) { return '<div class="fact"><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>'; }).join('');
    $('#facts').hidden = !facts.length;

    var links = [];
    if (s.instagram) links.push('<a href="' + ig + '" target="_blank" rel="noopener">' + ic('instagram') + '@' + esc(s.instagram) + '</a>');
    if (s.whatsapp) links.push('<a href="' + S.waLink(s.whatsapp) + '" target="_blank" rel="noopener">' + ic('whatsapp') + 'WhatsApp</a>');
    $('#footLinks').innerHTML = links.join('');
    $('#year').textContent = new Date().getFullYear();

    renderTrust();
    renderHero(); renderState(); Cart.refresh();
    if (m) renderModalSoft();
  }

  /* ---------- faixa de confiança (só mostra o que a loja configurou) ---------- */
  function renderTrust() {
    var s = settings, items = [], pays = [];
    if (s.deliveryNote) items.push(['truck', 'Retirada ou entrega', s.deliveryNote]);
    if (s.payments.pix) pays.push('Pix'); if (s.payments.card) pays.push('cartão'); if (s.payments.cash) pays.push('dinheiro');
    if (pays.length) {
      var t = pays.join(', ').replace(/, ([^,]*)$/, ' e $1');
      items.push(['card', t.charAt(0).toUpperCase() + t.slice(1), 'Você escolhe a forma de pagamento ao fechar o pedido.']);
    }
    if (s.whatsapp) items.push(['whatsapp', 'Atendimento no WhatsApp', 'Tire dúvidas e confirme o pedido direto com a loja.']);
    if (Number(s.freeShippingFrom) > 0) items.push(['tag', 'Frete grátis', 'Em pedidos a partir de ' + money(s.freeShippingFrom) + '.']);
    if (s.hours && items.length < 4) items.push(['clock', 'Horário de atendimento', String(s.hours).replace(/\n/g, ' · ')]);
    var box = $('#trust'); items = items.slice(0, 4);
    box.hidden = !items.length;
    $('#trustList').innerHTML = items.map(function (i) {
      return '<li>' + ic(i[0]) + '<div><strong>' + esc(i[1]) + '</strong><span>' + esc(i[2]) + '</span></div></li>';
    }).join('');
  }

  /* ---------- hero: etiquetas penduradas ---------- */
  var TAGPOS = [
    { x: '0%', len: '34px', r: '-5deg', d: '.05s', cls: '' },
    { x: '34%', len: '140px', r: '3deg', d: '.28s', cls: 'is-accent' },
    { x: '68%', len: '62px', r: '-2.5deg', d: '.5s', cls: '' }
  ];
  function renderHero() {
    var pick = products.slice().sort(rel).slice(0, 3), html = '';
    var fillers = ['Novidades', 'Promoções', 'Em breve'];
    for (var i = 0; i < 3; i++) {
      var pos = TAGPOS[i], p = pick[i];
      var style = '--x:' + pos.x + ';--len:' + pos.len + ';--r:' + pos.r + ';--d:' + pos.d;
      if (p) {
        html += '<button type="button" class="tag t' + (i + 1) + ' ' + pos.cls + '" style="' + style + '" data-open="' + esc(p.id) + '" aria-label="Ver ' + esc(p.name) + ', ' + money(S.effectivePrice(p)) + '">' +
          '<span class="tag-body"><img src="' + esc(S.thumbOf(p)) + '" alt=""><span class="tag-name">' + esc(p.name) + '</span><span class="tag-price">' + priceHtml(p) + '</span></span></button>';
      } else {
        html += '<div class="tag is-static t' + (i + 1) + ' ' + pos.cls + '" style="' + style + '" aria-hidden="true">' +
          '<span class="tag-body"><img src="' + S.placeholder(fillers[i], fillers[i]) + '" alt=""><span class="tag-name">' + fillers[i] + '</span><span class="tag-price"><b>R$ --</b></span></span></div>';
      }
    }
    $('#hang').innerHTML = html;
  }

  /* ---------- catálogo ---------- */
  function renderTabs() {
    var cats = categories(), tabs = $('#tabs');
    var offers = products.filter(function (p) { return S.discountPct(p) > 0; }).length;
    tabs.hidden = cats.length < 2 && !offers;
    if (state.cat === '__ofertas' && !offers) state.cat = 'todos';
    if (state.cat !== 'todos' && state.cat !== '__ofertas' && !cats.some(function (c) { return c.name === state.cat; })) state.cat = 'todos';
    function tab(key, label, n, cls) {
      return '<button type="button" class="tab' + (cls ? ' ' + cls : '') + '" role="tab" data-cat="' + esc(key) + '" aria-selected="' + (state.cat === key) + '">' + label + '<sup>' + n + '</sup></button>';
    }
    tabs.innerHTML = tab('todos', 'Todos', products.length) +
      (offers ? tab('__ofertas', ic('fire') + 'Ofertas', offers, 'is-offers') : '') +
      cats.map(function (c) { return tab(c.name, esc(c.name), c.n); }).join('');
  }

  function cellHtml(p) {
    var eff = S.effectivePrice(p), disc = S.discountPct(p), sold = soldOut(p), flags = [];
    var left = S.stockOf(p), note = '';
    if (disc) flags.push('<span class="flag promo">-' + disc + '%</span>');
    if (p.featured && flags.length < 2) flags.push('<span class="flag star">Destaque</span>');
    if (isNew(p) && flags.length < 2) flags.push('<span class="flag new">Novo</span>');
    if (!sold && isFinite(left) && left <= 5) note = '<span class="cell-note low">Restam ' + left + (left === 1 ? ' unidade' : ' unidades') + '</span>';
    else if (disc) note = '<span class="cell-note save">Você economiza ' + money(p.price - eff) + '</span>';
    var btn = sold ? '<button type="button" class="btn btn-primary" disabled>Esgotado</button>' :
      (p.options.length ? '<button type="button" class="btn btn-primary" data-open="' + esc(p.id) + '">Escolher opção</button>' :
        '<button type="button" class="btn btn-primary" data-add="' + esc(p.id) + '">' + ic('plus') + '<span>Adicionar</span></button>');
    return '<article class="cell' + (sold ? ' is-soldout' : '') + '" data-id="' + esc(p.id) + '">' +
      '<button type="button" class="cell-media" data-open="' + esc(p.id) + '" aria-label="Ver detalhes de ' + esc(p.name) + '">' +
      '<img src="' + esc(S.thumbOf(p)) + '" alt="" loading="lazy" decoding="async">' +
      '<span class="flags">' + flags.join('') + '</span>' +
      (sold ? '<span class="soldout-veil">Esgotado</span>' : '<span class="peek">Ver detalhes</span>') + '</button>' +
      '<div class="cell-body"><span class="cell-cat">' + esc(p.category) + '</span>' +
      '<h3 class="cell-title"><button type="button" data-open="' + esc(p.id) + '">' + esc(p.name) + '</button></h3>' +
      '<div class="cell-price' + (disc ? ' is-promo' : '') + '">' + priceHtml(p) + '</div>' + (note || '') +
      '<div class="cell-buy">' + btn + '</div></div></article>';
  }

  function renderGrid() {
    var grid = $('#grid'), wrap = $('#gridWrap'), st = $('#state');
    if (!loaded) {
      wrap.classList.remove('is-empty'); st.hidden = true;
      grid.innerHTML = new Array(8 + 1).join('<div class="skel" aria-hidden="true"></div>');
      $('#resultInfo').textContent = '';
      return;
    }
    renderTabs();
    var list = visible();
    $('#resultInfo').textContent = list.length === products.length ? products.length + (products.length === 1 ? ' produto' : ' produtos') : list.length + ' de ' + products.length;
    grid.innerHTML = list.map(cellHtml).join('');
    renderState(list);
  }

  function renderState(list) {
    var st = $('#state'), wrap = $('#gridWrap');
    if (!loaded) return;
    list = list || visible();
    $('#toolbar').hidden = !products.length;
    if (!products.length) {
      wrap.classList.add('is-empty'); st.hidden = false;
      st.innerHTML = '<h3 class="display">Vitrine em montagem</h3><p>Os produtos ainda estão sendo cadastrados.' + (settings.instagram ? ' Enquanto isso, veja as novidades no Instagram da loja.' : '') + '</p>' +
        (settings.instagram ? '<a class="btn btn-primary" href="https://instagram.com/' + esc(settings.instagram) + '" target="_blank" rel="noopener">' + ic('instagram') + 'Abrir o Instagram</a>' : '');
    } else if (!list.length) {
      wrap.classList.add('is-empty'); st.hidden = false;
      st.innerHTML = '<h3 class="display">Nada encontrado</h3><p>Nenhum produto combina com essa busca. Tente outra palavra ou veja todos os produtos.</p><button type="button" class="btn btn-primary" id="clearFilters">Ver todos os produtos</button>';
    } else { wrap.classList.remove('is-empty'); st.hidden = true; }
  }

  function renderAll() {
    byId = {}; products.forEach(function (p) { byId[p.id] = p; });
    renderGrid(); renderHero();
  }

  /* ---------- janela do produto ---------- */
  function ensureModal() {
    if (modalRoot) return;
    modalRoot = document.createElement('div');
    modalRoot.className = 'modal-root'; modalRoot.id = 'modalRoot';
    modalRoot.innerHTML = '<div class="backdrop" data-mclose></div><div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="mTitle" tabindex="-1" id="mCard"></div>';
    document.body.appendChild(modalRoot);
    modalRoot.addEventListener('click', onModalClick);
    modalRoot.addEventListener('pointermove', function (e) {
      var mm = e.target.closest && e.target.closest('#mMain'); if (!mm) return;
      var r = mm.getBoundingClientRect();
      mm.style.setProperty('--zx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      mm.style.setProperty('--zy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    });
  }
  function goImg(i) {
    var n = m.imgs.length; if (n < 2) return;
    m.idx = (i + n) % n;
    var img = $('#mImg', modalRoot); img.src = m.imgs[m.idx]; FX.restart(img, 'swap');
    $$('.m-thumbs button', modalRoot).forEach(function (b, k) { b.setAttribute('aria-current', k === m.idx); });
    var c = $('#mCount', modalRoot); if (c) c.textContent = (m.idx + 1) + ' / ' + n;
  }

  function parseDetails(txt) {
    return String(txt || '').split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var i = l.indexOf(':');
      if (i > 0 && i <= 28 && i < l.length - 1) return { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() };
      return { k: '', v: l };
    });
  }
  function related(p) {
    var ok = function (x) { return x.id !== p.id && !soldOut(x); };
    var same = products.filter(function (x) { return ok(x) && x.category === p.category; }).sort(rel);
    var other = products.filter(function (x) { return ok(x) && x.category !== p.category; }).sort(rel);
    return same.concat(other).slice(0, 4);
  }
  function relatedHtml(p) {
    var l = related(p); if (!l.length) return '';
    return '<section class="m-related" aria-label="Veja também"><h3 class="display">Veja também</h3><div class="rel-grid">' + l.map(function (x) {
      return '<button type="button" class="rel" data-rel="' + esc(x.id) + '"><img src="' + esc(S.thumbOf(x)) + '" alt="" loading="lazy"><span class="rel-name">' + esc(x.name) + '</span><b class="num">' + money(S.effectivePrice(x)) + '</b></button>';
    }).join('') + '</div></section>';
  }

  function modalHtml() {
    var p = m.p, eff = S.effectivePrice(p), disc = S.discountPct(p), sold = soldOut(p);
    var left = S.stockOf(p) - Cart.qtyOf(p.id), hasPhoto = !!(p.thumb || p.imageCount > 0), many = m.imgs.length > 1;
    var thumbs = many ? '<div class="m-thumbs">' + m.imgs.map(function (src, i) {
      return '<button type="button" data-img="' + i + '" aria-label="Foto ' + (i + 1) + '" aria-current="' + (i === m.idx) + '"><img src="' + esc(src) + '" alt=""></button>';
    }).join('') + '</div>' : '';
    var nav = many ? '<button type="button" class="m-nav prev" data-nav="-1" aria-label="Foto anterior">' + ic('chevl') + '</button>' +
      '<button type="button" class="m-nav next" data-nav="1" aria-label="Próxima foto">' + ic('chev') + '</button>' +
      '<span class="m-count num" id="mCount">' + (m.idx + 1) + ' / ' + m.imgs.length + '</span>' : '';
    var det = parseDetails(p.details);
    var specs = det.length ? '<div><span class="opts-label">Detalhes</span><dl class="m-specs">' + det.map(function (d) {
      return d.k ? '<div><dt>' + esc(d.k) + '</dt><dd>' + esc(d.v) + '</dd></div>' : '<div class="plain"><dd>' + esc(d.v) + '</dd></div>';
    }).join('') + '</dl></div>' : '';
    var wa = settings.whatsapp ? '<a class="btn btn-ghost" href="' + S.waLink(settings.whatsapp, 'Olá! Tenho uma dúvida sobre: ' + p.name) + '" target="_blank" rel="noopener">' + ic('whatsapp') + '<span>Perguntar no WhatsApp</span></a>' : '';
    return '<button type="button" class="icon-btn modal-x" data-mclose aria-label="Fechar">' + ic('x') + '</button>' +
      '<div class="m-gallery"><div class="m-main' + (hasPhoto ? ' can-zoom' : '') + '" id="mMain"><img id="mImg" src="' + esc(m.imgs[m.idx]) + '" alt="' + esc(p.name) + '">' + nav +
      (hasPhoto ? '<span class="m-zoomhint">' + ic('zoom') + 'Passe o mouse para ampliar</span>' : '') + '</div>' + thumbs + '</div>' +
      '<div class="m-info"><span class="cell-cat">' + esc(p.category) + '</span>' +
      '<h2 id="mTitle" class="display">' + esc(p.name) + '</h2>' +
      '<div class="m-price">' + priceHtml(p) + (disc ? '<span class="save">-' + disc + '%</span>' : '') + '</div>' +
      (disc ? '<p class="m-saving">Você economiza ' + money(p.price - eff) + '</p>' : '') +
      (p.description ? '<p class="m-desc">' + esc(p.description) + '</p>' : '') +
      specs +
      (p.options.length ? '<div><span class="opts-label" id="optLabel">Escolha uma opção</span><div class="pills" id="pills" role="radiogroup" aria-labelledby="optLabel">' +
        p.options.map(function (o) { return '<button type="button" class="pill" role="radio" aria-checked="' + (m.option === o) + '" data-opt="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div></div>' : '') +
      (!sold && isFinite(left) && left > 0 && left <= 5 ? '<p class="m-stock">Restam só ' + left + (left === 1 ? ' unidade' : ' unidades') + '.</p>' : '') +
      '<div class="m-buy">' +
      (sold ? '<button type="button" class="btn btn-primary btn-lg" disabled>Esgotado</button>' :
        '<div class="qty big" role="group" aria-label="Quantidade"><button type="button" data-q="-1" aria-label="Diminuir">' + ic('minus') + '</button><output id="mQty">' + m.qty + '</output><button type="button" data-q="1" aria-label="Aumentar">' + ic('plus') + '</button></div>' +
        '<button type="button" class="btn btn-primary btn-lg" id="mAdd">' + ic('bag') + '<span>Adicionar ao carrinho</span></button>') +
      '</div>' +
      '<div class="m-meta">' + wa + '<button type="button" class="btn btn-ghost" id="mShare">' + ic('share') + '<span>Compartilhar</span></button></div>' +
      (settings.deliveryNote ? '<p class="m-assure">' + ic('truck') + '<span>' + esc(settings.deliveryNote) + '</span></p>' : '') + '</div>' +
      relatedHtml(p);
  }
  function renderModal() { $('#mCard', modalRoot).innerHTML = modalHtml(); }
  // atualização que preserva a foto/opção escolhida (quando os dados mudam com a janela aberta)
  function renderModalSoft() {
    var p = byId[m.p.id];
    if (!p) return closeModal();
    m.p = p; renderModal();
  }

  function openProduct(id) {
    var p = byId[id]; if (!p) return;
    ensureModal();
    if (!m) modalFocus = document.activeElement;
    var cached = imgCache[id];
    m = { p: p, option: '', qty: 1, idx: 0, imgs: cached && cached.length ? cached : [S.thumbOf(p)] };
    renderModal();
    var mc = $('#mCard', modalRoot); if (mc) mc.scrollTop = 0;
    document.documentElement.classList.add('lock');
    modalRoot.classList.add('open');
    try { history.replaceState(null, '', location.pathname + location.search + '#p=' + encodeURIComponent(id)); } catch (e) { }
    setTimeout(function () { var c = $('#mCard', modalRoot); if (c) c.focus({ preventScroll: true }); }, 60);
    if (!cached && p.imageCount > 0) {
      S.Data.getImages(id).then(function (imgs) {
        imgs = (imgs || []).filter(Boolean); imgCache[id] = imgs;
        if (m && m.p.id === id && imgs.length) { m.imgs = imgs; m.idx = 0; renderModal(); }
      }).catch(function () { });
    }
  }
  function closeModal() {
    if (!modalRoot || !m) return;
    modalRoot.classList.remove('open'); m = null;
    if (!Cart.isOpen()) document.documentElement.classList.remove('lock');
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    if (modalFocus && modalFocus.focus) { try { modalFocus.focus({ preventScroll: true }); } catch (e) { } }
  }

  function onModalClick(e) {
    var t = e.target;
    if (t.closest('[data-mclose]')) return closeModal();
    var im = t.closest('[data-img]');
    if (im) { goImg(+im.getAttribute('data-img')); return; }
    var nv = t.closest('[data-nav]');
    if (nv) { goImg(m.idx + (+nv.getAttribute('data-nav'))); return; }
    var rl = t.closest('[data-rel]');
    if (rl) { openProduct(rl.getAttribute('data-rel')); return; }
    var op = t.closest('[data-opt]');
    if (op) { m.option = op.getAttribute('data-opt'); $$('.pill', modalRoot).forEach(function (b) { b.setAttribute('aria-checked', b === op); }); return; }
    var q = t.closest('[data-q]');
    if (q) {
      var max = Math.max(1, S.stockOf(m.p) - Cart.qtyOf(m.p.id));
      m.qty = Math.min(max, Math.max(1, m.qty + (+q.getAttribute('data-q'))));
      $('#mQty', modalRoot).textContent = m.qty; return;
    }
    if (t.closest('#mShare')) {
      var url = location.href.split('#')[0] + '#p=' + encodeURIComponent(m.p.id);
      var done = function () { S.toast({ title: 'Link copiado', text: 'Cole onde quiser compartilhar.' }); };
      if (navigator.share) { navigator.share({ title: m.p.name, text: m.p.name + ' — ' + money(S.effectivePrice(m.p)), url: url }).catch(function () { }); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { }); else done();
      return;
    }
    var add = t.closest('#mAdd');
    if (add) {
      if (m.p.options.length && !m.option) {
        var pills = $('#pills', modalRoot); FX.restart(pills, 'shake');
        return S.toast({ type: 'error', title: 'Escolha uma opção', text: 'Selecione ' + (m.p.options.length > 1 ? 'uma das opções' : 'a opção') + ' antes de adicionar.' });
      }
      var rect = $('#mMain', modalRoot).getBoundingClientRect();
      var ok = Cart.add(m.p, { option: m.option, qty: m.qty, btn: add, fromRect: rect, src: m.imgs[m.idx] });
      if (ok) setTimeout(closeModal, 700);
    }
  }

  /* ---------- eventos da página ---------- */
  function bindPage() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var add = t.closest('[data-add]');
      if (add) {
        var p = byId[add.getAttribute('data-add')]; if (!p) return;
        var img = add.closest('.cell').querySelector('.cell-media img');
        Cart.add(p, { btn: add, fromRect: img.getBoundingClientRect(), src: img.currentSrc || img.src });
        return;
      }
      var op = t.closest('[data-open]');
      if (op && !t.closest('#modalRoot')) { openProduct(op.getAttribute('data-open')); return; }
      var tab = t.closest('.tab');
      if (tab) { state.cat = tab.getAttribute('data-cat'); renderGrid(); return; }
      if (t.closest('#clearFilters')) { state.q = ''; state.cat = 'todos'; $('#q').value = ''; renderGrid(); return; }
      if (t.closest('#demoClose')) { $('#demoBar').hidden = true; }
    });
    $('#q').addEventListener('input', S.debounce(function (e) { state.q = e.target.value; renderGrid(); }, 160));
    $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; renderGrid(); });
    document.addEventListener('keydown', function (e) {
      if (m && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { goImg(m.idx + (e.key === 'ArrowRight' ? 1 : -1)); return; }
      if (e.key !== 'Escape') return;
      if (m) closeModal(); else if (Cart.isOpen()) Cart.close();
    });
    var hd = $('#siteHeader');
    function onScroll() { hd.classList.toggle('is-stuck', window.scrollY > 6); }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    $('#year').textContent = new Date().getFullYear();
  }

  function openFromHash() {
    if (hashHandled || !loaded) return;
    var mt = /^#p=(.+)$/.exec(location.hash);
    if (mt) { var id = decodeURIComponent(mt[1]); if (byId[id]) { hashHandled = true; openProduct(id); } }
  }

  function showFatal(err) {
    loaded = true;
    $('#toolbar').hidden = true; $('#tabs').hidden = true;
    $('#gridWrap').classList.add('is-empty');
    var st = $('#state'); st.hidden = false;
    st.innerHTML = '<h3 class="display">Não deu para carregar a vitrine</h3><p>' + esc(S.humanError(err)) + ' Atualize a página para tentar de novo.</p><button type="button" class="btn btn-primary" onclick="location.reload()">Atualizar a página</button>';
    $('#resultInfo').textContent = '';
    $('#grid').innerHTML = '';
  }

  /* ---------- início ---------- */
  bindPage();
  renderGrid();
  if (S.Data.mode === 'demo') $('#demoBar').hidden = false;

  Cart.init({ getProduct: function (id) { return byId[id]; }, getSettings: function () { return settings; } });
  S.Data.init().then(function () {
    S.Data.subscribeSettings(function (s) { settings = s; applySettings(); }, function () { });
    S.Data.subscribeProducts(function (list) {
      products = list.map(norm).filter(function (p) { return p.active; });
      loaded = true;
      renderAll();
      Cart.sync();
      if (m) renderModalSoft();
      openFromHash();
    }, showFatal);
  }).catch(showFatal);
})(window);
