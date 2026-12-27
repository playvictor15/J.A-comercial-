/* ==========================================================
   cart.js — carrinho, gaveta lateral e envio do pedido (WhatsApp)
   ========================================================== */
(function (global) {
  'use strict';
  var S = global.Shop, FX = S.FX, $ = S.$, esc = S.esc, money = S.money, ic = S.ic;

  var KEY = 'lb_cart_v1', CUSTOMER_KEY = 'lb_customer_v1';
  var items = load();
  var ctx = { getProduct: function () { return null; }, getSettings: function () { return S.DEFAULTS; }, ready: false };
  var view = 'cart'; // cart | checkout | done
  var root, lastFocus, lastNewKey = null, lastWaUrl = '', lastMessage = '', warnedMissing = false;

  /* ---------- estado ---------- */
  function load() { try { var v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { } }
  function keyOf(id, option) { return id + '|' + (option || ''); }

  function lines() {
    return items.map(function (it) {
      var p = ctx.ready ? ctx.getProduct(it.id) : (ctx.getProduct(it.id) || null);
      var src = p || it.snap || {};
      var price = Number(src.price) || 0;
      var unit = S.effectivePrice({ price: price, promoPrice: src.promoPrice });
      return {
        it: it, p: p, name: src.name || 'Produto', option: it.option, qty: it.qty,
        unit: unit, orig: price, thumb: src.thumb || S.placeholder(src.name, src.category),
        missing: ctx.ready && !p
      };
    });
  }
  function count() { return items.reduce(function (a, i) { return a + i.qty; }, 0); }
  function total() { return lines().reduce(function (a, l) { return a + (l.missing ? 0 : l.unit * l.qty); }, 0); }
  function qtyOfProduct(id) { return items.filter(function (i) { return i.id === id; }).reduce(function (a, i) { return a + i.qty; }, 0); }

  /* ---------- cabeçalho (botão do carrinho) ---------- */
  function renderHeader(animate) {
    var n = count(), badge = $('#cartBadge'), tot = $('#cartTotal'), btn = $('#cartBtn');
    if (!badge) return;
    badge.hidden = n === 0;
    badge.textContent = n;
    if (animate && n > 0) FX.restart(badge, 'pop');
    var t = total();
    if (animate) FX.tween(tot, t, money); else { tot.dataset.v = t; tot.textContent = money(t); }
    if (btn) btn.setAttribute('aria-label', n ? 'Abrir carrinho, ' + n + (n === 1 ? ' item' : ' itens') + ', total ' + money(t) : 'Abrir carrinho, vazio');
  }

  /* ---------- adicionar ---------- */
  function markAdded(btn) {
    if (!btn) return;
    clearTimeout(btn._t);
    if (btn._html == null) btn._html = btn.innerHTML;
    btn.classList.add('is-done');
    btn.innerHTML = ic('check', 'check') + '<span>Adicionado</span>';
    btn._t = setTimeout(function () { btn.classList.remove('is-done'); btn.innerHTML = btn._html; btn._html = null; }, 1700);
  }

  function add(p, o) {
    o = o || {};
    var qty = Math.max(1, o.qty || 1), option = o.option || '';
    var max = S.stockOf(p), have = qtyOfProduct(p.id);
    if (have + qty > max) {
      var left = max - have;
      if (left <= 0) { S.toast({ type: 'error', title: p.name, text: 'Você já colocou no carrinho todas as unidades em estoque.' }); return false; }
      qty = left;
      S.toast({ title: 'Estoque limitado', text: 'Só temos ' + max + (max === 1 ? ' unidade' : ' unidades') + ' de ' + p.name + '.' });
    }
    var k = keyOf(p.id, option);
    var cur = items.filter(function (i) { return i.key === k; })[0];
    if (cur) cur.qty += qty;
    else items.push({ key: k, id: p.id, option: option, qty: qty, snap: { name: p.name, price: p.price, promoPrice: p.promoPrice, thumb: p.thumb || '', category: p.category } });
    save();
    lastNewKey = k;

    var cartIcon = $('.cart-ic', $('#cartBtn'));
    var src = o.src || S.thumbOf(p);
    if (o.btn) {
      var br = o.btn.getBoundingClientRect();
      FX.burst(br.left + br.width / 2, br.top + br.height / 2, 18);
      markAdded(o.btn);
    }
    S.toast({ img: src, title: p.name, text: 'Adicionado ao carrinho', action: { label: 'Ver carrinho', fn: open } });
    FX.flyToCart(src, o.fromRect, cartIcon).then(function () {
      renderHeader(true);
      FX.restart(cartIcon, 'bump');
      FX.floatText(cartIcon, '+' + qty);
      if (root && root.classList.contains('open')) renderCart(false);
    });
    return true;
  }

  function setQty(k, q) {
    var it = items.filter(function (i) { return i.key === k; })[0]; if (!it) return;
    var p = ctx.getProduct(it.id);
    if (p) {
      var others = qtyOfProduct(it.id) - it.qty, max = S.stockOf(p);
      if (q + others > max) { q = Math.max(1, max - others); S.toast({ title: 'Estoque limitado', text: 'Só temos ' + max + (max === 1 ? ' unidade' : ' unidades') + ' de ' + p.name + '.' }); }
    }
    it.qty = Math.max(1, q);
    save(); renderHeader(false); renderCart(false);
  }
  function removeLine(k) {
    var li = root && root.querySelector('.line[data-key="' + (global.CSS && CSS.escape ? CSS.escape(k) : k) + '"]');
    function go() { items = items.filter(function (i) { return i.key !== k; }); save(); renderHeader(false); renderCart(false); }
    if (li && !S.reduced()) { li.classList.add('leaving'); setTimeout(go, 300); } else go();
  }
  function clear() { items = []; save(); renderHeader(false); }

  /* ---------- gaveta ---------- */
  function ensureRoot() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'drawer-root'; root.id = 'cartRoot';
    root.innerHTML =
      '<div class="backdrop" data-close></div>' +
      '<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle" tabindex="-1">' +
      '<header class="drawer-head">' +
      '<button type="button" class="icon-btn" id="drawerBack" hidden aria-label="Voltar ao carrinho">' + ic('back') + '</button>' +
      '<h2 id="drawerTitle" class="display">Carrinho <span class="count" id="drawerCount" hidden></span></h2>' +
      '<button type="button" class="icon-btn" data-close aria-label="Fechar carrinho">' + ic('x') + '</button>' +
      '</header>' +
      '<div class="ship" id="shipBar" hidden></div>' +
      '<div class="drawer-body" id="drawerBody"></div>' +
      '<footer class="drawer-foot" id="drawerFoot">' +
      '<div class="total-row"><span>Total</span><strong id="totalVal" class="num">R$ 0,00</strong></div>' +
      '<button type="button" class="btn btn-primary btn-lg btn-block" id="drawerAction"></button>' +
      '<button type="button" class="link-btn danger" id="drawerClear">Esvaziar carrinho</button>' +
      '</footer></aside>';
    document.body.appendChild(root);

    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-close]')) return close();
      if (t.closest('#drawerBack')) { view = 'cart'; return render(true); }
      if (t.closest('#drawerClear')) { if (global.confirm('Tirar todos os produtos do carrinho?')) { clear(); render(false); } return; }
      if (t.closest('#drawerAction')) {
        if (view === 'cart') { view = 'checkout'; render(false); }
        else if (view === 'checkout') { var f = $('#checkoutForm', root); if (f) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); }
        return;
      }
      var a = t.closest('[data-act]'); if (!a) return;
      var k = a.getAttribute('data-key'), act = a.getAttribute('data-act');
      if (act === 'inc' || act === 'dec') {
        var it = items.filter(function (i) { return i.key === k; })[0];
        if (!it) return;
        if (act === 'dec' && it.qty <= 1) return removeLine(k);
        setQty(k, it.qty + (act === 'inc' ? 1 : -1));
        var again = root.querySelector('[data-act="' + act + '"][data-key="' + k.replace(/"/g, '\\"') + '"]'); if (again) again.focus();
      } else if (act === 'rm') removeLine(k);
      else if (act === 'browse') close();
      else if (act === 'copy') copyOrder();
      else if (act === 'finish') { clear(); view = 'cart'; close(); }
    });
    root.addEventListener('submit', function (e) { if (e.target.id === 'checkoutForm') { e.preventDefault(); submitOrder(e.target); } });
    root.addEventListener('change', function (e) {
      if (e.target.name === 'mode') { var show = e.target.value === 'entrega'; $('#addrField', root).hidden = !show; }
      if (e.target.name === 'pay') { var f = $('#changeField', root); if (f) f.hidden = e.target.value !== 'dinheiro'; }
    });
  }

  function open() {
    ensureRoot();
    if (view === 'done') view = 'cart';
    lastFocus = document.activeElement;
    render(true);
    document.documentElement.classList.add('lock');
    root.classList.add('open');
    setTimeout(function () { var d = $('.drawer', root); if (d) d.focus({ preventScroll: true }); }, 60);
  }
  function close() {
    if (!root) return;
    root.classList.remove('open');
    document.documentElement.classList.remove('lock');
    if (view === 'done') view = 'cart';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { } }
  }
  function isOpen() { return !!(root && root.classList.contains('open')); }

  function render(animate) {
    ensureRoot();
    var title = $('#drawerTitle', root), back = $('#drawerBack', root), count_ = $('#drawerCount', root);
    back.hidden = view !== 'checkout';
    title.firstChild.nodeValue = view === 'checkout' ? 'Finalizar pedido ' : (view === 'done' ? 'Pedido ' : 'Carrinho ');
    var n = count();
    count_.hidden = !(view === 'cart' && n > 0); count_.textContent = n;
    if (view === 'cart') renderCart(animate);
    else if (view === 'checkout') renderCheckout();
    else renderDone();
    renderShip();
  }

  function renderShip() {
    var bar = $('#shipBar', root), s = ctx.getSettings(), min = Number(s.freeShippingFrom) || 0, t = total();
    if (view !== 'cart' || !min || !items.length) { bar.hidden = true; return; }
    bar.hidden = false;
    var ok = t >= min;
    bar.className = 'ship' + (ok ? ' ok' : '');
    bar.innerHTML = ok ? 'Você ganhou frete grátis neste pedido.' : 'Faltam <b class="num">' + money(min - t) + '</b> para o frete grátis.' +
      '<div class="bar"><i style="width:' + Math.min(100, Math.round(t / min * 100)) + '%"></i></div>';
  }

  function lineHtml(l, i) {
    var isNew = l.it.key === lastNewKey;
    return '<li class="line' + (isNew ? ' new' : '') + '" data-key="' + esc(l.it.key) + '" style="--i:' + i + '">' +
      '<img src="' + esc(l.thumb) + '" alt="">' +
      '<div><h3>' + esc(l.name) + '</h3>' + (l.option ? '<p class="opt">' + esc(l.option) + '</p>' : '') +
      (l.missing ? '<p class="opt" style="color:var(--promo)">Indisponível</p>' :
        '<p class="lp num"><span>' + money(l.unit) + '</span>' + (l.unit < l.orig ? '<s>' + money(l.orig) + '</s>' : '') + '</p>') + '</div>' +
      '<div class="line-side">' +
      '<div class="qty" role="group" aria-label="Quantidade de ' + esc(l.name) + '">' +
      '<button type="button" data-act="dec" data-key="' + esc(l.it.key) + '" aria-label="Diminuir">' + ic('minus') + '</button>' +
      '<output>' + l.qty + '</output>' +
      '<button type="button" data-act="inc" data-key="' + esc(l.it.key) + '" aria-label="Aumentar">' + ic('plus') + '</button></div>' +
      '<button type="button" class="link-btn danger" data-act="rm" data-key="' + esc(l.it.key) + '">Remover</button>' +
      '</div></li>';
  }

  function renderCart(animate) {
    var body = $('#drawerBody', root), foot = $('#drawerFoot', root), ls = lines();
    var scroll = body.scrollTop;
    body.classList.toggle('enter', !!animate);
    $('#drawerCount', root).textContent = count(); $('#drawerCount', root).hidden = !(view === 'cart' && count() > 0);
    if (!ls.length) {
      body.innerHTML = '<div class="empty-cart">' + ic('bag') + '<h3 class="display">Carrinho vazio</h3><p>Escolha um produto na vitrine e ele aparece aqui.</p>' +
        '<button type="button" class="btn btn-primary" data-act="browse">Ver produtos</button></div>';
      foot.hidden = true; renderShip(); return;
    }
    foot.hidden = false;
    body.innerHTML = '<ul>' + ls.map(lineHtml).join('') + '</ul>';
    body.scrollTop = scroll;
    $('#drawerAction', root).textContent = 'Finalizar pedido';
    $('#drawerClear', root).hidden = false;
    FX.tween($('#totalVal', root), total(), money);
    renderShip();
    lastNewKey = null;
  }

  function customer() { try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}'); } catch (e) { return {}; } }

  function renderCheckout() {
    var body = $('#drawerBody', root), foot = $('#drawerFoot', root), s = ctx.getSettings(), c = customer();
    var pays = [];
    if (s.payments.pix) pays.push(['pix', 'Pix']);
    if (s.payments.card) pays.push(['cartao', 'Cartão']);
    if (s.payments.cash) pays.push(['dinheiro', 'Dinheiro']);
    var mode = c.mode === 'entrega' ? 'entrega' : 'retirada';
    var pay = pays.some(function (p) { return p[0] === c.pay; }) ? c.pay : (pays[0] && pays[0][0]);
    body.classList.remove('enter');
    body.innerHTML =
      '<form id="checkoutForm" class="co" novalidate>' +
      '<div class="field"><label for="coName">Seu nome</label><input class="input" id="coName" name="name" autocomplete="name" placeholder="Como podemos te chamar?" value="' + esc(c.name || '') + '" required><span class="error-text" id="errName" hidden>Digite seu nome para a loja saber quem fez o pedido.</span></div>' +
      '<fieldset class="seg"><legend class="legend">Como você prefere receber?</legend><div class="seg-row">' +
      '<label><input type="radio" name="mode" value="retirada"' + (mode === 'retirada' ? ' checked' : '') + '><span>Retirar na loja</span></label>' +
      '<label><input type="radio" name="mode" value="entrega"' + (mode === 'entrega' ? ' checked' : '') + '><span>Receber em casa</span></label></div></fieldset>' +
      '<div class="field" id="addrField"' + (mode === 'entrega' ? '' : ' hidden') + '><label for="coAddr">Endereço de entrega</label><textarea class="textarea" id="coAddr" name="address" rows="2" placeholder="Rua, número, bairro e ponto de referência">' + esc(c.address || '') + '</textarea><span class="error-text" id="errAddr" hidden>Digite o endereço para a entrega.</span></div>' +
      (s.deliveryNote ? '<p class="hint">' + esc(s.deliveryNote) + '</p>' : '') +
      (pays.length ? '<fieldset class="seg"><legend class="legend">Como vai pagar?</legend><div class="seg-row">' +
        pays.map(function (p) { return '<label><input type="radio" name="pay" value="' + p[0] + '"' + (p[0] === pay ? ' checked' : '') + '><span>' + p[1] + '</span></label>'; }).join('') + '</div></fieldset>' +
        '<div class="field" id="changeField"' + (pay === 'dinheiro' ? '' : ' hidden') + '><label for="coChange">Precisa de troco? Para quanto?</label><input class="input" id="coChange" name="change" inputmode="decimal" placeholder="Opcional"></div>' : '') +
      '<div class="field"><label for="coNote">Observações</label><textarea class="textarea" id="coNote" name="note" rows="2" placeholder="Opcional"></textarea></div>' +
      '<div class="receipt"><h4 class="display">Resumo do pedido</h4><ul>' +
      lines().filter(function (l) { return !l.missing; }).map(function (l) {
        return '<li><span>' + l.qty + 'x ' + esc(l.name) + (l.option ? ' (' + esc(l.option) + ')' : '') + '</span><span>' + money(l.unit * l.qty) + '</span></li>';
      }).join('') + '</ul><div class="sum"><span>Total</span><span class="num">' + money(total()) + '</span></div></div>' +
      '</form>';
    foot.hidden = false;
    $('#drawerAction', root).innerHTML = ic('whatsapp') + 'Enviar pedido no WhatsApp';
    $('#drawerAction', root).classList.remove('btn-primary'); $('#drawerAction', root).classList.add('btn-wa');
    $('#drawerClear', root).hidden = true;
    var tv = $('#totalVal', root); tv.dataset.v = total(); tv.textContent = money(total());
    setTimeout(function () { var n = $('#coName', root); if (n && !n.value) n.focus({ preventScroll: true }); }, 380);
  }

  function buildMessage(f) {
    var s = ctx.getSettings(), out = [];
    out.push('*Novo pedido — ' + s.storeName + '*', '');
    out.push('*Cliente:* ' + f.name);
    out.push('*Recebimento:* ' + (f.mode === 'entrega' ? 'Entrega em ' + f.address : 'Retirada na loja'));
    if (f.pay) out.push('*Pagamento:* ' + ({ pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' }[f.pay]) + (f.pay === 'dinheiro' && f.change ? ' (troco para ' + f.change + ')' : ''));
    out.push('', '*Itens*');
    lines().filter(function (l) { return !l.missing; }).forEach(function (l) {
      out.push('• ' + l.qty + 'x ' + l.name + (l.option ? ' (' + l.option + ')' : '') + ' — ' + money(l.unit * l.qty));
    });
    out.push('', '*Total: ' + money(total()) + '*');
    if (f.note) out.push('', 'Obs.: ' + f.note);
    return out.join('\n');
  }

  function submitOrder(form) {
    var fd = new FormData(form), s = ctx.getSettings();
    var f = {
      name: String(fd.get('name') || '').trim(), mode: fd.get('mode') || 'retirada', address: String(fd.get('address') || '').trim(),
      pay: fd.get('pay') || '', change: String(fd.get('change') || '').trim(), note: String(fd.get('note') || '').trim()
    };
    var okName = !!f.name, okAddr = f.mode !== 'entrega' || !!f.address;
    $('#errName', root).hidden = okName; $('#coName', root).classList.toggle('is-invalid', !okName);
    var ea = $('#errAddr', root); if (ea) { ea.hidden = okAddr; $('#coAddr', root).classList.toggle('is-invalid', !okAddr); }
    if (!okName) return $('#coName', root).focus();
    if (!okAddr) return $('#coAddr', root).focus();
    try { localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ name: f.name, mode: f.mode, address: f.address, pay: f.pay })); } catch (e) { }

    lastMessage = buildMessage(f);
    lastWaUrl = S.waLink(s.whatsapp, lastMessage);
    var w = null; try { w = global.open(lastWaUrl, '_blank'); if (w) w.opener = null; } catch (e) { }
    view = 'done'; render(false);
    FX.confetti();
  }

  function renderDone() {
    var body = $('#drawerBody', root);
    $('#drawerFoot', root).hidden = true;
    body.classList.remove('enter');
    body.innerHTML = '<div class="done">' +
      '<svg class="big" viewBox="0 0 96 96" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="ring" cx="48" cy="48" r="30" stroke="var(--ok)"/><path class="tick" d="M36 49l9 9 17-19" stroke="var(--ok)"/></svg>' +
      '<h3 class="display">Pedido pronto</h3>' +
      '<p>O WhatsApp abriu com o resumo do pedido. Toque em enviar para a loja receber.</p>' +
      '<div class="row">' +
      '<a class="btn btn-wa btn-lg" href="' + esc(lastWaUrl) + '" target="_blank" rel="noopener">' + ic('whatsapp') + 'Abrir o WhatsApp de novo</a>' +
      '<button type="button" class="btn btn-ghost" data-act="copy">' + ic('copy') + 'Copiar pedido</button>' +
      '<button type="button" class="btn btn-primary" data-act="finish">Concluir e limpar carrinho</button>' +
      '</div></div>';
  }

  function copyOrder() {
    function ok() { S.toast({ title: 'Pedido copiado', text: 'Cole na conversa com a loja.' }); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lastMessage).then(ok, function () { S.toast({ type: 'error', text: 'Não foi possível copiar.' }); });
    else { var ta = document.createElement('textarea'); ta.value = lastMessage; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { } ta.remove(); }
  }

  /* ---------- integração com a vitrine ---------- */
  function init(c) {
    ctx.getProduct = c.getProduct; ctx.getSettings = c.getSettings;
    var btn = $('#cartBtn'); if (btn) btn.addEventListener('click', open);
    renderHeader(false);
  }
  // chamado quando o catálogo (re)carrega: remove itens que saíram do ar e ajusta estoque
  function sync() {
    ctx.ready = true;
    var removed = 0, seen = {};
    items = items.filter(function (it) {
      var p = ctx.getProduct(it.id);
      if (!p) { removed++; return false; }
      if (p.options && p.options.length && p.options.indexOf(it.option) === -1) { removed++; return false; }
      var max = S.stockOf(p), used = seen[it.id] || 0;
      if (max <= 0 || used >= max) { removed++; return false; }
      it.qty = Math.min(it.qty, max - used); seen[it.id] = used + it.qty;
      it.snap = { name: p.name, price: p.price, promoPrice: p.promoPrice, thumb: p.thumb || '', category: p.category };
      return true;
    });
    save(); renderHeader(false);
    if (removed && !warnedMissing) { warnedMissing = true; S.toast({ title: 'Carrinho atualizado', text: 'Tiramos os itens que não estão mais disponíveis.' }); }
    if (isOpen()) render(false);
  }
  function refresh() { renderHeader(false); if (isOpen()) render(false); }

  global.Shop.Cart = { init: init, add: add, open: open, close: close, isOpen: isOpen, sync: sync, refresh: refresh, count: count, qtyOf: qtyOfProduct };
})(window);
