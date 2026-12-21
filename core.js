/* ==========================================================
   core.js — funções comuns + camada de dados
   - Com Firebase configurado: usa Firestore (produtos) e Auth (login do dono)
   - Sem Firebase (config.js com "COLE_AQUI"): MODO DEMONSTRAÇÃO, salvo no navegador
   ========================================================== */
(function (global) {
  'use strict';

  var CFG = global.SHOP_CONFIG || {};
  var FB = CFG.firebase || {};
  var FB_VERSION = '10.14.1';
  var configured = !!(FB.apiKey && FB.projectId && !/COLE_AQUI/i.test(FB.apiKey + FB.projectId));

  /* ---------------- utilidades ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  function money(n) { return brl.format(Number(n) || 0); }

  // aceita "12,90", "R$ 1.299,90", "12.9", "1.500"
  function parsePrice(v) {
    if (typeof v === 'number') return v;
    var s = String(v == null ? '' : v).replace(/[^\d.,-]/g, '').trim();
    if (!s) return NaN;
    if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = parseFloat(s);
    return isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }
  function priceInput(n) { return (n == null || n === '') ? '' : Number(n).toFixed(2).replace('.', ','); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function plain(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function reduced() { return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  function effectivePrice(p) {
    return (p.promoPrice != null && p.promoPrice > 0 && p.promoPrice < p.price) ? p.promoPrice : p.price;
  }
  function discountPct(p) {
    return effectivePrice(p) < p.price ? Math.round((1 - effectivePrice(p) / p.price) * 100) : 0;
  }
  function stockOf(p) { return (p.stock == null || p.stock === '') ? Infinity : Number(p.stock); }

  function hue(str) { var h = 0; str = String(str || ''); for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360; return h; }
  // imagem de reserva (quando o produto ainda não tem foto): pictograma da categoria
  var PICTO = {
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
    drop: '<path d="M12 3s6.5 6.6 6.5 11.2A6.5 6.5 0 0 1 5.5 14.2C5.5 9.6 12 3 12 3z"/><path d="M9 14.6a3 3 0 0 0 2.4 2.6"/>',
    roller: '<rect x="4" y="3" width="14" height="6" rx="1.2"/><path d="M18 6h2v5h-8v3"/><rect x="10" y="14" width="4" height="7" rx="1"/>',
    wrench: '<g transform="rotate(40 12 12)"><rect x="10.4" y="8" width="3.2" height="14" rx="1.1"/><path d="M5 3h14v5H5z"/><path d="M8.5 3v5"/></g>',
    boot: '<path d="M6 3h7v7l6.3 2.5a1.7 1.7 0 0 1 1.1 1.6V19H4z"/><path d="M6 8h4M4 15.5h16"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>'
  };
  function pictoKey(name, cat) {
    var t = plain((cat || '') + ' ' + (name || ''));
    if (/moto|pneu|aro |roda|camara|freio/.test(t + ' ')) return 'wheel';
    if (/hidr|agua|bomba|cano|mangueira|tubo|pvc|torneira|registro|caixa d/.test(t)) return 'drop';
    if (/tinta|piso|ceram|pintura|rolo|verniz|revest/.test(t)) return 'roller';
    if (/ferrament|martelo|chave|furadeira|serra|alicate|parafus/.test(t)) return 'wrench';
    if (/calcad|bota|sapato|tenis|chinelo|sandalia/.test(t)) return 'boot';
    return 'box';
  }
  function placeholder(name, cat) {
    var k = pictoKey(name, cat);
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 600'>" +
      "<rect width='600' height='600' fill='#edeff4'/>" +
      "<circle cx='300' cy='292' r='186' fill='#e1e4ec'/>" +
      "<g transform='translate(168 160) scale(11)' fill='none' stroke='#8d94ad' stroke-width='1.05' stroke-linecap='round' stroke-linejoin='round'>" + PICTO[k] + "</g>" +
      "<text x='300' y='548' font-family='Arial,Helvetica,sans-serif' font-weight='700' font-size='24' text-anchor='middle' fill='#8d94ad' letter-spacing='.5'>Foto em breve</text></svg>";
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }
  function thumbOf(p) { return p.thumb || placeholder(p.name, p.category); }

  /* ---------------- ícones (sprite) ---------------- */
  var ICONS = {
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M10 11v6M14 11v6"/>',
    whatsapp: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.7-5.4A8.4 8.4 0 1 1 21 11.5z"/><path d="M9 9.5c.3 2 2.5 4.2 4.8 4.8l1.3-1.3-1.9-1-.8.7c-.8-.4-1.6-1.2-2-2l.7-.8-1-1.9z"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".7" fill="currentColor"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="M17.9 17.9A10.5 10.5 0 0 1 12 19c-6.4 0-10-7-10-7a18 18 0 0 1 5.1-5.9M9.9 4.2A9.7 9.7 0 0 1 12 4c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.2M1 1l22 22"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    store: '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 20v-6h6v6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    star: '<path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z"/>',
    package: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.2"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    truck: '<path d="M1 6h13v10H1zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    zoom: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6M11 8v6"/>',
    chev: '<path d="m9 6 6 6-6 6"/>',
    chevl: '<path d="m15 6-6 6 6 6"/>',
    fire: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.2 1 2 2 2 0-3-.5-5 1-8z"/>'
  };
  function ic(name, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
  }
  function injectSprite() {
    if (document.getElementById('sprite')) return;
    var s = '<svg id="sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden">';
    Object.keys(ICONS).forEach(function (k) { s += '<symbol id="i-' + k + '" viewBox="0 0 24 24">' + ICONS[k] + '</symbol>'; });
    s += '</svg>';
    document.body.insertAdjacentHTML('afterbegin', s);
  }

  /* ---------------- avisos ---------------- */
  function toast(o) {
    if (typeof o === 'string') o = { text: o };
    var host = document.getElementById('toasts');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toasts'; host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    var dur = o.duration || (o.action ? 4200 : 3200);
    var el = document.createElement('div');
    el.className = 'toast' + (o.type ? ' ' + o.type : '');
    el.style.setProperty('--dur', dur + 'ms');
    el.innerHTML = (o.img ? '<img src="' + esc(o.img) + '" alt="">' : '') +
      '<div class="toast-body">' + (o.title ? '<strong>' + esc(o.title) + '</strong>' : '') + (o.text ? '<span>' + esc(o.text) + '</span>' : '') + '</div>' +
      (o.action ? '<button type="button" class="toast-act">' + esc(o.action.label) + '</button>' : '') +
      '<i class="toast-bar"></i>';
    host.appendChild(el);
    while (host.children.length > 3) host.removeChild(host.firstChild);
    var closed = false;
    function close() {
      if (closed) return; closed = true;
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 260);
    }
    if (o.action) el.querySelector('.toast-act').addEventListener('click', function () { close(); o.action.fn && o.action.fn(); });
    setTimeout(close, dur);
    return el;
  }

  /* ---------------- links ---------------- */
  function normalizeWhatsapp(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.length === 10 || d.length === 11) d = '55' + d;
    return d;
  }
  function waLink(number, text) {
    return 'https://wa.me/' + (number || '') + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function normalizeInstagram(v) {
    var s = String(v || '').trim();
    var m = /instagram\.com\/([^/?#\s]+)/i.exec(s);
    if (m) s = m[1];
    return s.replace(/^@/, '').replace(/[^\w.]/g, '');
  }
  function formatPhone(d) {
    d = String(d || '').replace(/\D/g, '');
    if (d.indexOf('55') === 0 && d.length > 11) d = d.slice(2);
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return d;
  }

  /* ---------------- configurações padrão da loja ---------------- */
  var DEFAULTS = {
    storeName: 'Joceone Brandão',
    heroTitle: 'Para a obra, para a casa e para a moto',
    heroSubtitle: 'Veja os produtos da loja, monte o carrinho e envie o pedido direto pelo WhatsApp. A equipe confirma tudo com você.',
    announcement: 'Venha fechar o pacote! Monte o carrinho aqui e finalize pelo WhatsApp.',
    whatsapp: '',
    instagram: 'brandaojoceone',
    address: '',
    hours: '',
    about: 'Pneus e peças para moto, hidráulica, tintas, ferramentas e muito mais. Aqui você vê os produtos com foto e preço atualizados. Escolheu? Adicione ao carrinho e envie o pedido pelo WhatsApp. A gente confirma tudo com você e combina a retirada ou a entrega.',
    brand: '#d23c08',
    accent: '#ffd60a',
    freeShippingFrom: 0,
    deliveryNote: 'Retirada na loja ou entrega combinada pelo WhatsApp.',
    payments: { pix: true, card: true, cash: true }
  };
  function mergeSettings(s) {
    s = s || {};
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) { out[k] = (s[k] === undefined || s[k] === null) ? DEFAULTS[k] : s[k]; });
    out.payments = Object.assign({}, DEFAULTS.payments, s.payments || {});
    return out;
  }
  function hexToRgb(hex) {
    var m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(String(hex || '').trim());
    if (!m) return null;
    var h = m[1]; if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function onColor(hex, fallback) {
    var c = hexToRgb(hex); if (!c) return fallback;
    var lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
    return lum > 0.6 ? '#101428' : '#ffffff';
  }
  function applyTheme(s) {
    var root = document.documentElement.style;
    var brand = hexToRgb(s.brand) ? s.brand : DEFAULTS.brand;
    var accent = hexToRgb(s.accent) ? s.accent : DEFAULTS.accent;
    root.setProperty('--brand', brand);
    root.setProperty('--on-brand', onColor(brand, '#fff'));
    root.setProperty('--accent', accent);
    root.setProperty('--on-accent', onColor(accent, '#101428'));
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', brand);
  }

  /* ---------------- armazenamento local (modo demonstração) ---------------- */
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); }
      catch (e) { throw new Error('O armazenamento deste navegador está cheio. Use fotos menores ou conecte o Firebase.'); }
    },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  var K = { products: 'lb_demo_products', images: 'lb_demo_images', settings: 'lb_demo_settings', auth: 'lb_demo_auth' };

  function seedProducts() {
    var day = 86400000, now = Date.now();
    var raw = [
      ['Pneu traseiro de moto 90/90-18', 'Moto', 189.9, null, null, [], true, 'Pneu para moto de rua. Consulte a compatibilidade com a sua moto antes de comprar.', 'Medida: 90/90-18\nUso: Rua\nPosição: Traseiro'],
      ['Aro de moto cromado 18"', 'Moto', 159.9, null, null, [], false, 'Aro cromado de 18 polegadas. Pergunte pela furação da sua moto.', 'Aro: 18 polegadas\nAcabamento: Cromado'],
      ['Mangueira de jardim 1/2" (rolo de 20 m)', 'Hidráulica', 89.9, 74.9, null, [], true, 'Mangueira reforçada para jardim e lavagem. Acompanha engate.', 'Diâmetro: 1/2 polegada\nComprimento: 20 metros\nAcompanha: Engate'],
      ['Cano PVC 50 mm (barra de 6 m)', 'Hidráulica', 64.9, null, null, [], false, 'Barra de 6 metros para água fria e esgoto. Peça também as conexões.', 'Diâmetro: 50 mm\nComprimento: 6 metros'],
      ['Bomba d\'água periférica 1/2 cv', 'Bombas', 349.9, null, null, [], true, 'Para caixa d\'água, poço e irrigação.', 'Potência: 1/2 cv\nTipo: Periférica'],
      ['Tinta acrílica 18 L', 'Tintas e pisos', 279.9, null, null, ['Branco', 'Gelo', 'Palha'], false, 'Rende bem e cobre rápido. Para paredes internas e externas.', 'Volume: 18 litros\nAplicação: Interna e externa'],
      ['Martelo de unha', 'Ferramentas', 34.9, null, 3, [], false, 'Cabo emborrachado e cabeça forjada.', 'Cabo: Emborrachado\nCabeça: Forjada'],
      ['Bota de segurança', 'Calçados', 99.9, 89.9, null, ['38', '39', '40', '41', '42', '43', '44'], false, 'Bico reforçado e solado antiderrapante.', 'Bico: Reforçado\nSolado: Antiderrapante']
    ];
    return raw.map(function (r, i) {
      return {
        id: 'demo' + (i + 1), name: r[0], category: r[1], price: r[2], promoPrice: r[3], stock: r[4],
        options: r[5], description: r[7], details: r[8] || '', thumb: '', imageCount: 0, featured: r[6], active: true,
        createdAt: now - i * 4 * day, updatedAt: now
      };
    });
  }

  /* ---------------- camada de dados ---------------- */
  var db = null, fbAuth = null;
  var demoListeners = [];
  function demoNotify() { demoListeners.slice().forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  global.addEventListener('storage', function (e) { if (e.key && e.key.indexOf('lb_demo_') === 0) demoNotify(); });

  function demoProducts() {
    var p = LS.get(K.products, null);
    if (!p) { p = seedProducts(); try { LS.set(K.products, p); } catch (e) { } }
    return p;
  }

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Não foi possível carregar o Firebase. Verifique a internet.')); };
      document.head.appendChild(s);
    });
  }

  var Data = {
    mode: configured ? 'firebase' : 'demo',
    _init: null,

    init: function (opts) {
      opts = opts || {};
      if (this._init) return this._init;
      if (!configured) { this._init = Promise.resolve(); return this._init; }
      var base = 'https://www.gstatic.com/firebasejs/' + FB_VERSION + '/';
      this._init = loadScript(base + 'firebase-app-compat.js').then(function () {
        var jobs = [loadScript(base + 'firebase-firestore-compat.js')];
        if (opts.auth) jobs.push(loadScript(base + 'firebase-auth-compat.js'));
        return Promise.all(jobs);
      }).then(function () {
        if (!global.firebase.apps.length) global.firebase.initializeApp(FB);
        db = global.firebase.firestore();
        if (opts.auth) fbAuth = global.firebase.auth();
      });
      return this._init;
    },

    subscribeProducts: function (cb, onError, opts) {
      opts = opts || {};
      if (!configured) {
        var fn = function () {
          var l = demoProducts().slice();
          if (!opts.all) l = l.filter(function (p) { return p.active !== false; });
          cb(l);
        };
        demoListeners.push(fn); fn();
        return function () { demoListeners = demoListeners.filter(function (f) { return f !== fn; }); };
      }
      var q = db.collection('products');
      if (!opts.all) q = q.where('active', '==', true);
      return q.onSnapshot(function (snap) {
        cb(snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }));
      }, onError || function (e) { console.error(e); });
    },

    subscribeSettings: function (cb, onError) {
      if (!configured) {
        var fn = function () { cb(mergeSettings(LS.get(K.settings, {}))); };
        demoListeners.push(fn); fn();
        return function () { demoListeners = demoListeners.filter(function (f) { return f !== fn; }); };
      }
      return db.collection('settings').doc('store').onSnapshot(function (snap) {
        cb(mergeSettings(snap.exists ? snap.data() : {}));
      }, onError || function (e) { console.error(e); });
    },

    // devolve as fotos grandes do produto (ficam em outra coleção para a vitrine carregar rápido)
    getImages: function (id) {
      if (!configured) return Promise.resolve((LS.get(K.images, {})[id]) || []);
      return db.collection('productImages').doc(id).get().then(function (s) { return s.exists ? (s.data().images || []) : []; });
    },

    newId: function () { return configured ? db.collection('products').doc().id : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); },

    saveProduct: function (product, images) {
      var id = product.id || this.newId();
      var data = Object.assign({}, product); delete data.id;
      data.updatedAt = Date.now();
      if (!data.createdAt) data.createdAt = Date.now();
      if (!configured) {
        var list = demoProducts().slice();
        var i = list.findIndex(function (p) { return p.id === id; });
        var rec = Object.assign({ id: id }, data);
        if (i > -1) list[i] = rec; else list.unshift(rec);
        if (images) { var all = LS.get(K.images, {}); all[id] = images; LS.set(K.images, all); }
        LS.set(K.products, list);
        demoNotify();
        return Promise.resolve(id);
      }
      var batch = db.batch();
      batch.set(db.collection('products').doc(id), data);
      if (images) batch.set(db.collection('productImages').doc(id), { images: images });
      return batch.commit().then(function () { return id; });
    },

    updateProduct: function (id, fields) {
      fields = Object.assign({}, fields, { updatedAt: Date.now() });
      if (!configured) {
        var list = demoProducts().slice();
        var i = list.findIndex(function (p) { return p.id === id; });
        if (i > -1) list[i] = Object.assign({}, list[i], fields);
        LS.set(K.products, list); demoNotify();
        return Promise.resolve();
      }
      return db.collection('products').doc(id).update(fields);
    },

    deleteProduct: function (id) {
      if (!configured) {
        LS.set(K.products, demoProducts().filter(function (p) { return p.id !== id; }));
        var all = LS.get(K.images, {}); delete all[id]; LS.set(K.images, all);
        demoNotify(); return Promise.resolve();
      }
      var batch = db.batch();
      batch.delete(db.collection('products').doc(id));
      batch.delete(db.collection('productImages').doc(id));
      return batch.commit();
    },

    saveSettings: function (obj) {
      if (!configured) { LS.set(K.settings, obj); demoNotify(); return Promise.resolve(); }
      return db.collection('settings').doc('store').set(obj);
    },

    resetDemo: function () {
      [K.products, K.images, K.settings].forEach(LS.del); demoNotify();
    },

    auth: {
      demoUser: { email: 'demo@loja.com', password: 'demo123' },
      _l: [],
      onChange: function (cb) {
        if (!configured) {
          var fn = function () { cb(LS.get(K.auth, false) ? { email: 'demo@loja.com', uid: 'demo' } : null); };
          this._l.push(fn); fn(); return;
        }
        fbAuth.onAuthStateChanged(function (u) { cb(u ? { email: u.email, uid: u.uid } : null); });
      },
      login: function (email, pw) {
        if (!configured) {
          var self = this;
          if (String(email).trim().toLowerCase() === this.demoUser.email && pw === this.demoUser.password) {
            LS.set(K.auth, true); self._l.forEach(function (f) { f(); }); return Promise.resolve();
          }
          return Promise.reject({ code: 'auth/invalid-credential' });
        }
        return fbAuth.signInWithEmailAndPassword(String(email).trim(), pw);
      },
      logout: function () {
        if (!configured) { LS.del(K.auth); this._l.forEach(function (f) { f(); }); return Promise.resolve(); }
        return fbAuth.signOut();
      },
      reset: function (email) {
        if (!configured) return Promise.reject({ code: 'demo' });
        return fbAuth.sendPasswordResetEmail(String(email).trim());
      }
    }
  };

  function humanError(e) {
    var c = (e && e.code) || '';
    var map = {
      'auth/invalid-credential': 'E-mail ou senha incorretos.',
      'auth/wrong-password': 'E-mail ou senha incorretos.',
      'auth/user-not-found': 'E-mail ou senha incorretos.',
      'auth/invalid-email': 'Digite um e-mail válido.',
      'auth/missing-password': 'Digite a senha.',
      'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.',
      'auth/user-disabled': 'Esta conta foi desativada no Firebase.',
      'auth/network-request-failed': 'Sem conexão com a internet.',
      'permission-denied': 'Sem permissão. Confira se o UID do dono está correto em firestore.rules.',
      'unavailable': 'Sem conexão com o servidor. Tente de novo.',
      'demo': 'No modo demonstração não há envio de e-mail.'
    };
    return map[c] || (e && e.message) || 'Algo deu errado. Tente de novo.';
  }

  global.Shop = {
    $: $, $$: $$, esc: esc, money: money, parsePrice: parsePrice, priceInput: priceInput, debounce: debounce, plain: plain,
    reduced: reduced, effectivePrice: effectivePrice, discountPct: discountPct, stockOf: stockOf,
    placeholder: placeholder, thumbOf: thumbOf, ic: ic, toast: toast, injectSprite: injectSprite,
    waLink: waLink, normalizeWhatsapp: normalizeWhatsapp, normalizeInstagram: normalizeInstagram, formatPhone: formatPhone,
    DEFAULTS: DEFAULTS, mergeSettings: mergeSettings, applyTheme: applyTheme, onColor: onColor,
    Data: Data, humanError: humanError, LS: LS
  };
})(window);
